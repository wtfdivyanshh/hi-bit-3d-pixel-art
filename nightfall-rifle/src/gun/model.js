// Nightfall: a heavy black and gold rifle. x along the barrels (muzzle at +x), y up, z to its right hand side. Built in named groups that move on their own.
import * as THREE from 'three/webgpu';
import { Parts, across, box, coil, disc, slab, turned } from './shapes.js';

const TAU = Math.PI * 2, V = (x = 0, y = 0, z = 0) => new THREE.Vector3(x, y, z);
export const BORE = 0.62, MUZZLE = 7.95, BACK = -6.4, SIGHT = 2.02, PORT = V(-0.5, 0.82, 0.55), TRIGGER = V(-1.0, -0.22, 0), HIP = V(3.4, -0.62, 0), GLASS = V(1.86, SIGHT, 0);
// what is held by what: these go wherever their holder goes
export const PARENT = { lens: 'scope', turret: 'scope', dial: 'scope', eye: 'scope', foot: 'mag', charger: 'bolt', cheek: 'stock', pad: 'stock', tube: 'rack' };

// ---- gold scrollwork: lines on a flat drawing (s, t), laid onto a surface by `map(s, t, height)` as round ridges that swell and taper
const curl = (cx, cy, r, a0, turns, dir = 1, n = 26) => Array.from({ length: n + 1 }, (_, i) => { const u = i / n, a = a0 + dir * turns * TAU * u, q = r * (1 - u) ** 0.8 + 0.03; return [cx + Math.cos(a) * q, cy + Math.sin(a) * q]; });
function vine(P, map, pts, wide, high = 0.7, even = false) {
  const c = new THREE.CatmullRomCurve3(pts.map(([x, y]) => V(x, y, 0))), N = Math.max(8, Math.round(c.getLength() / 0.045)), M = 5, pos = [], idx = [], e = 1e-3, o = map(0, 0, 0), a = map(e, 0, 0), b = map(0, e, 0), h = map(0, 0, e), hand = a.sub(o).cross(b.sub(o)).dot(h.sub(o)) > 0;
  for (let i = 0; i <= N; i++) { const u = i / N, p = c.getPointAt(u), d = c.getTangentAt(u), r = wide * (even ? 1 : 0.35 + 0.75 * Math.sin(Math.PI * Math.min(1, u * 0.9 + 0.08)) ** 0.8); for (let j = 0; j <= M; j++) { const k = (j / M) * Math.PI, q = map(p.x - d.y * Math.cos(k) * r, p.y + d.x * Math.cos(k) * r, Math.sin(k) * r * high); pos.push(q.x, q.y, q.z); } }
  for (let i = 0; i < N; i++) for (let j = 0; j < M; j++) { const p = i * (M + 1) + j, q = p + M + 1; if (hand) idx.push(p, p + 1, q, q, p + 1, q + 1); else idx.push(p, q, p + 1, q, q + 1, p + 1); }
  const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3)); g.setIndex(idx); P.add('metal', g, 'gold', { bias: 0.08, crease: 1.2 });
}
const pearl = (P, map, s, t, r) => { const p = map(s, t, 0); P.add('metal', new THREE.SphereGeometry(r, 10, 8).translate(p.x, p.y, p.z), 'gold', { bias: 0.14, crease: 1.5 }); };
// one ornament, l long and w wide round its middle: two scrolls that answer each other, with leaves
function ornament(P, map, l, w, k = 1) {
  P.next(); const r = Math.min(l * 0.27, w * 0.3), wide = 0.062 * k;
  for (const d of [1, -1]) {
    const m = (s, t, h) => map(s * d, t * d, h), at = (pts) => pts;
    vine(P, m, at([[l * 0.47, w * 0.44], [l * 0.2, w * 0.47], ...curl(-l * 0.2, w * 0.14, r, Math.PI * 0.42, 1.25, 1)]), wide);
    vine(P, m, at([[l * 0.12, w * 0.46], [l * 0.3, w * 0.28], [l * 0.42, w * 0.2], [l * 0.47, w * 0.04]]), wide * 1.15); vine(P, m, at([[l * 0.0, w * 0.44], [l * 0.1, w * 0.26], [l * 0.24, w * 0.12]]), wide * 0.9);
    vine(P, m, at([[-l * 0.32, w * 0.42], [-l * 0.44, w * 0.32], [-l * 0.47, w * 0.12]]), wide * 0.95); pearl(P, m, -l * 0.2, w * 0.14, 0.075 * k); pearl(P, m, l * 0.44, w * 0.32, 0.05 * k);
  }
}
const face = (x, y, z, s, a = 0) => { const c = Math.cos(a), n = Math.sin(a); return (u, v, h) => V(x + u * c - v * n, y + u * n + v * c, (z + h) * s); };
const frame = (P, map, pts, r = 0.03) => { for (let i = 0; i < pts.length; i++) { const a = pts[i], b = pts[(i + 1) % pts.length]; vine(P, map, [a, [(a[0] + b[0]) / 2, (a[1] + b[1]) / 2], b], r, 0.8, true); } };

// the maker's name, in square letters
const FONT = { A: '111101111101101', D: '110101101101110', H: '101101111101101', I: '111010010010111', N: '10011101101110011001', S: '111100111001111', V: '101101101101010', Y: '101101010010010' }, NAME = 'DIVYANSH';
const write = (P, text, cx, cy, z, cell, s, ramp, bias, kind = 'flat') => { P.next(); const wides = [...text].map((ch) => FONT[ch].length / 5), wide = wides.reduce((a, b) => a + b + 1, -1); let left = 0; [...text].forEach((ch, k) => { const w = wides[k]; [...FONT[ch]].forEach((on, i) => { if (on === '1') P.add(kind, new THREE.BoxGeometry(cell, cell, 0.03).translate(cx + (left + (i % w) - wide / 2 + 0.5) * cell * s, cy + (2 - Math.floor(i / w)) * cell, z * s), ramp, { bias }); }); left += w + 1; }); };

export function forge() {
  const G = {}, on = (name) => (G[name] ||= new Parts()), both = (f) => { f(1); f(-1); }, flute = (v, u) => [u, v.x, 1]; let P;
  const ring = (list, y, kind, ramp, o = {}, z = 0, n = 26) => P.next().add(kind, turned(list, y, { z, n }), ramp, { aux: flute, ...o });
  const bolt = (x, y, z, r, s, ramp = 'steel') => { P.next().add('metal', disc(x, y, r, z * s, (z + 0.07) * s, { n: 10, b: 0.02 }), ramp, { bias: 0.02 }); P.add('flat', box(x - r * 0.6, x + r * 0.6, y - 0.016, y + 0.016, (z + 0.07) * s, (z + 0.078) * s, 0.002), 'rubber'); };

  // ---- receiver: a block of black steel under plates
  P = on('receiver'); P.next().add('coat', slab([[-2.45, 0.94, 0.1], [-2.45, 0.1, 0.05], [-2.1, -0.24, 0.05], [1.2, -0.24, 0.05], [1.5, -0.02], [1.5, 1.02], [-2.2, 1.02]], -0.46, 0.46, { b: 0.06 }), 'gun');
  P.next().add('flat', box(-1.35, 0.35, 0.66, 0.94, 0.45, 0.475, 0.004), 'rubber', { bias: 0.02 });
  P.next().add('coat', slab([[-0.5, -0.2], [-0.5, -0.5, 0.05], [-0.34, -0.56], [0.94, -0.5], [1.06, -0.2]], -0.38, 0.38, { b: 0.05 }), 'gun', { bias: 0.06 }); // the well of the magazine
  P.next().add('matte', slab([[-1.75, -0.2], [-1.62, -0.36], [-1.5, -0.92, 0.12], [-0.7, -0.98, 0.14], [-0.46, -0.36], [-0.46, -0.2]], -0.13, 0.13, { b: 0.025, holes: [[[-1.46, -0.34, 0.06], [-1.38, -0.82, 0.1], [-0.76, -0.87, 0.12], [-0.58, -0.34, 0.06]]] }), 'gun', { bias: 0.12 });
  for (const x of [-2.2, 1.28]) both((s) => bolt(x, 0.78, 0.46, 0.08, s));
  // the side plates, stepped, with oval windows and a row of gold studs
  for (const [name, s] of [['plateR', 1], ['plateL', -1]]) {
    P = on(name); const hole = (x) => [[x - 0.13, 0.2, 0.1], [x + 0.03, 0.2, 0.1], [x + 0.13, 0.5, 0.1], [x - 0.03, 0.5, 0.1]];
    P.next().add('coat', slab([[-2.3, 0.6], [-2.3, 0.2, 0.05], [-1.95, -0.14, 0.05], [0.18, -0.14], [0.32, 0.0], [1.4, 0.0, 0.05], [1.4, 0.6, 0.04]], 0.45 * s, 0.58 * s, { b: 0.03, holes: [hole(0.62), hole(1.02)] }), 'gun', { bias: 0.1 });
    P.next().add('metal', slab([[-2.18, 0.5], [-2.18, 0.26], [0.22, 0.26], [0.36, 0.5]], 0.57 * s, 0.64 * s, { b: 0.02 }), 'steel', { bias: -0.12 }); for (const x of [0.62, 1.02]) P.next().add('flat', slab(hole(x), 0.44 * s, 0.48 * s, { b: 0.004 }), 'rubber');
    for (let i = 0; i < 4; i++) { const x = -1.78 + i * 0.52; P.next().add('metal', turned([[0.58, 0.2], [0.68, 0.2], [0.7, 0.17], [0.7, 0.13], [0.78, 0.13], [0.8, 0.1], [0.8, 0]], 0, { n: 16 }).rotateY(-Math.PI / 2 * s).translate(x, 0.38, 0), 'gold', { bias: 0.06 }); P.next().add('flat', disc(x, 0.38, 0.045, 0.795 * s, 0.81 * s, { n: 8, b: 0.003 }), 'rubber', { bias: 0.04 }); }
    bolt(1.26, 0.1, 0.58, 0.06, s); bolt(-1.7, -0.02, 0.58, 0.06, s);
  }
  // the big gold wheel on the right side
  P = on('wheel'); P.next().add('metal', turned([[0.56, 0], [0.56, 0.3], [0.68, 0.32], [0.72, 0.29], [0.72, 0.25], [0.92, 0.25], [0.96, 0.22], [0.96, 0.15], [0.9, 0.14], [0.9, 0]], 0, { n: 20 }).rotateY(-Math.PI / 2).translate(-0.02, 0.0, 0), 'gold', { bias: 0.02 }); P.next().add('metal', disc(-0.02, 0, 0.13, 0.86, 1.0, { n: 12 }), 'steel', { bias: 0.1 });
  // the engraved casket on the left
  P = on('casket'); P.next().add('coat', slab([[0.06, 0.02], [0.06, 0.88], [1.34, 0.88], [1.34, 0.02]], -1.0, -0.56, { b: 0.05 }), 'gun', { bias: 0.1 }); P.next().add('metal', box(0.14, 1.26, 0.1, 0.8, -1.03, -0.98, 0.012), 'gold', { bias: -0.24 }); frame(P.next(), face(0.7, 0.45, 1.03, -1), [[-0.55, -0.34], [0.55, -0.34], [0.55, 0.34], [-0.55, 0.34]], 0.04); ornament(P, face(0.7, 0.45, 1.03, -1), 0.96, 0.56, 0.62);
  { const lid = (u, v, h) => V(0.7 + u, 0.88 + h, -0.78 + v); P.next().add('metal', box(0.14, 1.26, 0.87, 0.895, -0.95, -0.61, 0.006), 'gold', { bias: -0.2 }); for (const x of [-0.3, 0.25]) vine(P, lid, curl(x, 0, 0.14, 0, 1.2), 0.03); }

  // ---- bolt, seen in its window; spring behind it
  P = on('bolt'); P.next().add('metal', box(-1.3, 1.0, 0.68, 0.92, -0.2, 0.5, 0.04), 'steel', { bias: 0.06 }); for (let i = 0; i < 4; i++) P.next().add('metal', box(-1.2 + i * 0.12, -1.14 + i * 0.12, 0.7, 0.9, 0.49, 0.52, 0.006), 'gun');
  P = on('charger'); P.next().add('metal', turned([[0.4, 0], [0.4, 0.07], [0.86, 0.06], [0.9, 0.12], [1.0, 0.16], [1.1, 0.12], [1.14, 0]], 0, { n: 14 }).rotateY(-Math.PI / 2 + 0.2).translate(0.1, 0.8, 0), 'gold', { bias: 0.1 });
  P = on('coil'); P.next().add('metal', coil([-2.3, 0.6], [-0.9, 0.6], 0.15, 12, 0.03), 'gold', { bias: 0.05 }); P.next().add('metal', turned([[-2.35, 0], [-2.35, 0.07], [-0.7, 0.07], [-0.7, 0]], 0.6, { n: 10 }), 'steel');

  // ---- toothed rail on top, with its gold clamps
  P = on('rail'); P.next().add('coat', across([[-0.2, 1.0], [-0.2, 1.1], [-0.27, 1.14], [-0.27, 1.17], [0.27, 1.17], [0.27, 1.14], [0.2, 1.1], [0.2, 1.0]], -2.3, 2.1, { b: 0.01 }), 'gun', { bias: 0.02 });
  for (let i = 0; i < 21; i++) P.next().add('metal', across([[-0.28, 1.14], [-0.22, 1.25], [0.22, 1.25], [0.28, 1.14]], -2.26 + i * 0.205, -2.15 + i * 0.205, { b: 0.012 }), 'gun', { bias: 0.14 });
  P.next().add('coat', slab([[1.46, 0.96], [1.46, 1.12], [2.12, 1.12], [2.12, 1.0]], -0.2, 0.2), 'gun');

  // ---- the great collar and the cluster of barrels
  P = on('collar'); ring([[1.38, 0.5], [1.38, 0.68], [1.46, 0.72], [1.98, 0.72], [2.06, 0.66], [2.06, 0.54], [1.9, 0.52]], BORE, 'metal', 'steel', { bias: -0.06 }); ring([[1.62, 0.7], [1.62, 0.76], [1.78, 0.76], [1.78, 0.7]], BORE, 'metal', 'gold'); P.next().add('flat', disc(0, 0, 0.54, -0.02, 0.02, { b: 0.004 }).rotateY(Math.PI / 2).translate(1.94, BORE, 0), 'rubber');
  P = on('barrels'); for (let i = 0; i < 4; i++) { const a = (i / 4) * TAU + TAU / 8; ring([[1.7, 0], [1.7, 0.225], [6.3, 0.225], [6.3, 0]], BORE + Math.sin(a) * 0.27, 'metal', 'steel', { bias: -0.02 }, Math.cos(a) * 0.27, 20); } ring([[1.7, 0], [1.7, 0.12], [6.3, 0.12], [6.3, 0]], BORE, 'matte', 'rubber');
  P = on('band'); ring([[3.94, 0.44], [3.94, 0.54], [4.0, 0.57], [4.14, 0.57], [4.2, 0.54], [4.2, 0.44]], BORE, 'metal', 'gold', { bias: 0.02 });

  // ---- the drum at the muzzle: black, overgrown with gold
  P = on('muzzle'); const R = 0.72, on3 = (t0) => (s, t, h) => { const a = t0 + t / R; return V(5.72 + s, BORE + Math.cos(a) * (R + h), Math.sin(a) * (R + h)); };
  ring([[4.86, 0.5], [4.86, 0.74], [4.92, 0.79], [5.08, 0.79], [5.14, 0.74]], BORE, 'metal', 'gold', { bias: 0.04 }, 0, 32); ring([[5.1, 0.73], [5.1, R], [6.3, R], [6.3, 0.66]], BORE, 'coat', 'plate', {}, 0, 32); ring([[4.88, 0.72], [4.88, 0]], BORE, 'metal', 'gun');
  for (let i = 0; i < 4; i++) ornament(P, on3((i * TAU) / 4), 1.1, 1.1, 1.05); for (let i = 0; i < 4; i++) { P.next(); pearl(P, on3((i + 0.5) * TAU / 4), 0.2, 0, 0.08); pearl(P, on3((i + 0.5) * TAU / 4), -0.24, 0, 0.065); }
  ring([[6.26, 0.7], [6.28, 0.78], [6.38, 0.78], [6.42, 0.74]], BORE, 'metal', 'gold', { bias: 0.02 }, 0, 32);
  ring([[6.4, 0.7], [6.4, 0.75], [6.84, 0.75], [6.95, 0.68], [6.95, 0.55], [6.9, 0.5], [6.6, 0.46], [6.6, 0.42], [6.3, 0.42]], BORE, 'metal', 'steel', { bias: -0.1 }, 0, 32); P.next().add('flat', disc(0, 0, 0.44, -0.02, 0.02, { b: 0.004 }).rotateY(Math.PI / 2).translate(6.42, BORE, 0), 'rubber', { bias: -0.05 });
  // the lower jaw, with the mouths of the small tubes
  P.next().add('coat', across([[-0.62, 0.32], [-0.56, -0.3, 0.2], [-0.3, -0.72, 0.2], [0.3, -0.72, 0.2], [0.56, -0.3, 0.2], [0.62, 0.32]], 6.32, 6.84, { b: 0.05 }), 'gun', { bias: 0.08 });
  const mouth = (y, z, r) => { ring([[6.8, r + 0.07], [6.9, r + 0.06], [6.9, r], [6.7, r]], y, 'metal', 'steel', { bias: 0.02 }, z, 16); P.next().add('flat', disc(0, 0, r, -0.01, 0.01, { b: 0.003, n: 12 }).rotateY(Math.PI / 2).translate(6.862, y, z), 'rubber', { bias: -0.05 }); }; mouth(-0.38, 0, 0.17); mouth(-0.22, 0.36, 0.08); mouth(-0.22, -0.36, 0.08); for (const z of [-0.26, 0.26]) P.next().add('metal', new THREE.SphereGeometry(0.05, 8, 6).translate(6.86, -0.52, z), 'gold', { bias: 0.1 });

  // ---- the rack under the barrels: teeth on both sides and below, a gold sleeve, then the lower tube
  P = on('rack'); P.next().add('coat', box(1.3, 5.3, -0.44, -0.02, -0.2, 0.2, 0.03), 'gun'); for (let i = 0; i < 20; i++) P.next().add('metal', slab([[1.5 + i * 0.185, -0.52], [1.5 + i * 0.185, -0.08], [1.6 + i * 0.185, -0.08], [1.6 + i * 0.185, -0.52]], -0.3, 0.3, { b: 0.02 }), 'gun', { bias: 0.16 }); both((s) => P.next().add('metal', box(1.36, 5.26, -0.08, -0.02, 0.2 * s, 0.29 * s, 0.012), 'steel'));
  P = on('tube'); ring([[4.24, 0], [4.24, 0.3], [4.32, 0.34], [4.4, 0.3], [4.66, 0.3], [4.74, 0.34], [4.82, 0.3], [4.82, 0]], -0.3, 'metal', 'gold', { bias: 0.04 }, 0, 20); ring([[4.8, 0], [4.8, 0.24], [6.4, 0.24], [6.4, 0]], -0.3, 'metal', 'steel', { bias: -0.08 }, 0, 20);

  // ---- the scope
  P = on('scope'); const S = SIGHT; ring([[-1.7, 0.3], [-1.6, 0.29], [0.62, 0.29], [0.86, 0.38], [1.06, 0.58], [1.16, 0.62], [1.16, 0.69], [1.3, 0.69], [1.3, 0.63], [1.4, 0.63], [1.4, 0.69], [1.54, 0.69], [1.54, 0.64], [1.86, 0.66], [2.12, 0.74], [2.24, 0.74], [2.27, 0.69], [2.24, 0.62], [1.8, 0.57]], S, 'metal', 'steel', { bias: -0.04 }, 0, 32);
  for (const x of [-1.15, 0.34]) { ring([[x - 0.16, 0.28], [x - 0.16, 0.37], [x + 0.16, 0.37], [x + 0.16, 0.28]], S, 'coat', 'gun', { bias: 0.14 }); P.next().add('coat', slab([[x - 0.2, 1.2], [x - 0.15, S - 0.24], [x + 0.15, S - 0.24], [x + 0.2, 1.2]], -0.26, 0.26, { b: 0.04 }), 'gun', { bias: 0.1 }); both((s) => { P.next().add('metal', disc(x, 1.32, 0.11, 0.24 * s, 0.42 * s, { n: 12 }), 'gold', { bias: 0.06 }); bolt(x, S, 0.35, 0.06, s, 'gold'); }); }
  P.next().add('metal', new THREE.BoxGeometry(0.62, 0.62, 0.62).translate(-0.4, S, 0), 'gun', { bias: 0.1, crease: 0.4 }); ring([[-0.02, 0.29], [0.0, 0.33], [0.08, 0.33], [0.1, 0.29]], S, 'metal', 'gold');
  P = on('eye'); ring([[-2.42, 0.32], [-2.5, 0.4], [-2.44, 0.44], [-2.0, 0.43], [-1.94, 0.38], [-1.64, 0.31]], S, 'metal', 'gun', { bias: 0.1 }); ring([[-2.0, 0.42], [-1.98, 0.46], [-1.88, 0.46], [-1.86, 0.4]], S, 'metal', 'gold'); P.next().add('lens', disc(0, 0, 0.36, -0.01, 0.01, { b: 0.003, n: 24 }).rotateY(Math.PI / 2).translate(-2.36, S, 0), 'blue', { aux: (v) => [v.z, v.y - S, 0.36] });
  P = on('lens'); P.next().add('lens', disc(0, 0, 0.62, -0.01, 0.01, { b: 0.003, n: 32 }).rotateY(Math.PI / 2).translate(GLASS.x + 0.12, S, 0), 'blue', { aux: (v) => [v.z, v.y - S, 0.62] });
  const knob = (turn) => { const k = (list, kind, ramp, o = {}) => P.next().add(kind, turn(turned(list, 0, { n: 22 })), ramp, o); k([[0.28, 0.22], [0.36, 0.22], [0.36, 0.28], [0.44, 0.31], [0.44, 0.27]], 'metal', 'gold', { bias: -0.04 }); for (let i = 0; i < 16; i++) { const a = (i / 16) * TAU; P.add('metal', turn(new THREE.BoxGeometry(0.24, 0.05, 0.05).rotateX(a).translate(0.56, Math.cos(a) * 0.265, Math.sin(a) * 0.265)), 'gold', { bias: 0.16 }); } k([[0.42, 0.25], [0.68, 0.25], [0.7, 0.3], [0.76, 0.29], [0.78, 0.24]], 'metal', 'gold', { bias: 0.02 }); P.next().add('gem', turn(turned([[0.76, 0.24], [0.8, 0.2], [0.82, 0]], 0, { n: 20 })), 'blue', { bias: 0.1 }); };
  P = on('turret'); knob((g) => g.rotateZ(Math.PI / 2).translate(-0.4, S, 0)); P = on('dial'); knob((g) => g.scale(0.92, 0.82, 0.82).rotateY(-Math.PI / 2).translate(-0.4, S, 0)); 

  // ---- grip, trigger, magazine
  P = on('grip'); P.next().add('grip', slab([[-2.2, -0.16], [-1.52, -0.2], [-1.56, -0.7, 0.3], [-1.92, -1.8, 0.14], [-2.58, -1.66, 0.14], [-2.26, -0.8, 0.3]], -0.3, 0.3, { b: 0.12, soft: 3, curve: 8 }), 'rubber', { bias: 0.1 }); P.next().add('metal', slab([[-1.88, -1.7], [-1.94, -1.92, 0.05], [-2.66, -1.76, 0.05], [-2.56, -1.56]], -0.33, 0.33, { b: 0.05 }), 'gold'); both((s) => { P.next(); vine(P, face(-2.02, -0.78, 0.3, s, 0.25), curl(0, 0, 0.17, 0, 1.2, 1), 0.04); vine(P, face(-2.02, -0.78, 0.3, s, 0.25), [[0.17, 0.02], [0.12, -0.3], [-0.08, -0.6]], 0.045); });
  P = on('trigger'); P.next().add('metal', slab([[-1.16, -0.14], [-0.86, -0.14], [-0.9, -0.44, 0.12], [-0.68, -0.76, 0.05], [-0.8, -0.82, 0.05], [-1.1, -0.48, 0.14]], -0.08, 0.08, { b: 0.025 }), 'gold');
  P = on('mag'); P.next().add('coat', slab([[-0.34, -0.1], [-0.28, -1.9, 0.05], [0.98, -1.76, 0.05], [0.9, -0.1]], -0.3, 0.3, { b: 0.06 }), 'gun', { bias: 0.08 }); both((s) => { P.next().add('coat', slab([[-0.18, -0.66], [-0.14, -1.72], [0.82, -1.62], [0.78, -0.66]], 0.29 * s, 0.33 * s, { b: 0.01 }), 'plate', { bias: -0.02 }); frame(P.next(), face(0, 0, 0.32, s), [[-0.18, -0.66], [-0.14, -1.72], [0.82, -1.62], [0.78, -0.66]], 0.032); ornament(P, face(0.32, -1.16, 0.32, s, Math.PI / 2 + 0.04), 0.9, 0.84, 0.72); });
  for (let i = 0; i < 2; i++) shell(P, 0.2, 0.02 - i * 0.24, i ? -0.06 : 0.06, 0.8); P = on('foot'); P.next().add('metal', slab([[-0.38, -1.84], [-0.36, -2.06, 0.05], [1.08, -1.9, 0.05], [1.04, -1.7]], -0.36, 0.36, { b: 0.05 }), 'gold', { bias: 0.02 });

  // ---- stock: an open frame with claws
  P = on('stock'); P.next().add('coat', slab([[-2.3, 0.86], [-2.3, 0.06], [-3.1, -0.16, 0.2], [-4.3, -0.72, 0.2], [-4.62, -1.2], [-4.86, -0.94], [-5.3, -1.1], [-5.5, -1.5], [-5.86, -1.32, 0.05], [-6.0, 0.86, 0.1], [-5.6, 0.94]], -0.26, 0.26, { b: 0.08, soft: 2, holes: [[[-3.2, 0.42, 0.1], [-3.5, 0.06, 0.1], [-5.1, -0.58, 0.15], [-5.3, 0.38, 0.15]]] }), 'gun', { bias: 0.05 }); P.next().add('metal', turned([[-5.4, 0.13], [-3.0, 0.13]], 0.1, { n: 12 }).rotateZ(0.2).translate(0.02, 0.42, 0), 'gold', { bias: -0.04 });
  P.next().add('metal', box(-2.52, -2.3, 0.02, 0.92, -0.34, 0.34, 0.05), 'gold', { bias: -0.02 }); both((s) => { P.next(); vine(P, face(0, 0, 0.255, s), [[-2.7, 0.1], [-3.3, -0.06], [-4.1, -0.44], [-4.75, -0.8], [-5.5, -1.05]], 0.05); vine(P, face(0, 0, 0.255, s), curl(-5.62, -0.4, 0.2, 1.4, 1.2, -1), 0.045); vine(P, face(0, 0, 0.255, s), [[-5.5, -0.2], [-5.66, 0.2], [-5.6, 0.6]], 0.05); bolt(-2.95, 0.2, 0.25, 0.07, s, 'gold'); });
  P = on('cheek'); P.next().add('grip', slab([[-5.5, 0.84], [-5.5, 1.12, 0.12], [-3.3, 1.2, 0.2], [-2.9, 0.84]], -0.3, 0.3, { b: 0.1, soft: 3 }), 'plate', { bias: 0.08 }); both((s) => write(P, NAME, -4.35, 1.0, 0.305, 0.052, s, 'mark', 0.7)); P = on('pad'); P.next().add('grip', slab([[-5.96, -1.4, 0.05], [-6.34, -1.3, 0.1], [-6.42, 0.8, 0.12], [-6.0, 0.98, 0.05]], -0.32, 0.32, { b: 0.07, soft: 2 }), 'rubber', { bias: 0.1 }); P.next().add('metal', slab([[-5.86, -1.38], [-5.98, -1.4], [-6.06, 0.96], [-5.92, 0.96]], -0.34, 0.34, { b: 0.03 }), 'gold');

  // ---- the two legs, built hanging straight down from their joint
  P = on('mount'); P.next().add('coat', box(3.1, 3.7, -0.78, -0.44, -0.3, 0.3, 0.06), 'gun', { bias: 0.1 }); both((s) => P.next().add('metal', disc(HIP.x, HIP.y, 0.17, 0.28 * s, 0.5 * s, { n: 14 }), 'gold', { bias: 0.04 }));
  for (const [name, s] of [['legR', 1], ['legL', -1]]) {
    P = on(name); const { x, y } = HIP, z = 0.38 * s, rod = (list, kind, ramp, o) => P.next().add(kind, turned(list, 0, { n: 14 }).rotateZ(-Math.PI / 2).translate(x, y, z), ramp, o);
    P.next().add('coat', slab([[x - 0.15, y + 0.12, 0.06], [x - 0.13, y - 1.14], [x + 0.13, y - 1.14], [x + 0.15, y + 0.12, 0.06]], z - 0.1, z + 0.1, { b: 0.03 }), 'plate', { bias: 0.02 }); P.next(); for (const t of [1, -1]) { const m = (u, v, h) => V(x + u, y - 0.62 + v, z + (0.1 + h) * t); vine(P, m, curl(0, 0.2, 0.09, 1.57, 1, 1), 0.03); vine(P, m, [[-0.08, 0.1], [0.07, -0.08], [-0.06, -0.26], [0.02, -0.44]], 0.034); }
    rod([[1.1, 0], [1.1, 0.17], [1.26, 0.17], [1.26, 0]], 'metal', 'gold', { bias: 0.04 }); rod([[1.24, 0], [1.24, 0.09], [2.0, 0.09], [2.0, 0]], 'metal', 'steel', { bias: 0.04 }); for (let i = 0; i < 4; i++) rod([[1.4 + i * 0.13, 0.08], [1.4 + i * 0.13, 0.12], [1.46 + i * 0.13, 0.12], [1.46 + i * 0.13, 0.08]], 'metal', 'gun', { bias: 0.1 });
    P.next().add('metal', slab([[x - 0.12, y - 1.94], [x - 0.34, y - 2.3], [x - 0.1, y - 2.2], [x, y - 2.38], [x + 0.1, y - 2.2], [x + 0.34, y - 2.3], [x + 0.12, y - 1.94]], z - 0.12, z + 0.12, { b: 0.03 }), 'gun', { bias: 0.14 });
  }
  for (let i = 0; i < 5; i++) shell(on('round' + i), 0, 0, 0, 0.8);
  for (const n of ['muzzle', 'tube']) for (const list of Object.values(G[n].kinds)) for (const g of list) g.translate(1, 0, 0); // drawn for shorter barrels
  return Object.fromEntries(Object.entries(G).map(([k, p]) => [k, p.finish()]));
}
// a cartridge as long as a hand
function shell(P, x, y, z, k = 1, empty = false) {
  const go = (l) => turned(l.map(([a, r]) => [a * k, r * k]), 0, { n: 14 }).translate(x, y, z); P.next().add('metal', go([[-0.5, 0], [-0.5, 0.13], [-0.45, 0.13], [-0.44, 0.1], [-0.4, 0.13], [0.14, 0.12], [0.24, 0.08], [0.38, 0.08], [0.38, empty ? 0.05 : 0]]), 'gold', { bias: 0.06 });
  if (!empty) P.next().add('metal', go([[0.36, 0.07], [0.56, 0.06], [0.76, 0]]), 'steel', { bias: 0.06 });
}
export function casing() { const P = new Parts(); shell(P, 0, 0, 0, 0.8, true); return P.finish(); }
