// Voidblade: a katana that burns. x along the blade (its point at +x), y up, the edge looks down, z to its right hand side. Built in named groups that move on their own.
import * as THREE from 'three/webgpu';
import { Parts, across, box, disc, slab, turned } from './shapes.js';

const TAU = Math.PI * 2, V = (x = 0, y = 0, z = 0) => new THREE.Vector3(x, y, z);
// the whole sword lies on one long, shallow curve
export const arc = (x) => 0.0135 * (x - 0.4) ** 2, tilt = (x) => Math.atan(0.027 * (x - 0.4));
export const TIP = 7.3, MUZZLE = TIP, BACK = -4.75, BORE = arc(TIP), WIDE = 0.3, KNOT = V(-0.62, -0.42, 0);
export const PARENT = { gem: 'pommel' };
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

// a skin over sections along the curve. at(x): ring of [y, z] round the line there; aux: [how far along in units, across, side]
function loft(xs, ring, across01) {
  const pos = [], aux = [], idx = []; let M = 0; xs.forEach((x) => { const r = ring(x), a = tilt(x), c = Math.cos(a), s = Math.sin(a); M = r.length; r.forEach(([y, z], j) => { pos.push(x - y * s, arc(x) + y * c, z); aux.push(x, across01(j, M, y, z, x), 0); }); });
  for (let i = 0; i < xs.length - 1; i++) for (let j = 0; j < M - 1; j++) { const a = i * M + j, b = a + M; idx.push(a, a + 1, b, b, a + 1, b + 1); }
  const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3)); g.setAttribute('uv', new THREE.Float32BufferAttribute(aux.filter((_, i) => i % 3 !== 2), 2)); g.setIndex(idx); return g;
}
const range = (a, b, n) => Array.from({ length: n + 1 }, (_, i) => a + ((b - a) * i) / n);
const oval = (ry, rz, n = 20) => Array.from({ length: n + 1 }, (_, j) => { const a = -(j / n) * TAU; return [Math.cos(a) * ry, Math.sin(a) * rz]; });
const lay = (g, x) => g.rotateZ(tilt(x)).translate(x, arc(x), 0); // sets something built round the origin onto the curve

export function forge() {
  const G = {}, on = (name) => (G[name] ||= new Parts()), both = (f) => { f(1); f(-1); }; let P;
  // ---- the blade: a back, a ridge, two hollow faces and the edge; the point sweeps up to the back
  const end = (x) => Math.min(1, Math.max(0, (TIP - x) / 0.95)) ** 0.62, body = (x) => { const k = end(x), top = 0.21, low = top - 0.52 * k; return [[top, 0.045], [top - 0.15 * k, 0.085 * Math.min(1, k * 1.4)], [low, 0.004], [low, -0.004], [top - 0.15 * k, -0.085 * Math.min(1, k * 1.4)], [top, -0.045], [top, 0.045]]; };
  P = on('blade'); const skin = loft([...range(0.1, 6.3, 60), ...range(6.35, TIP, 22)], body, (j) => [0, 0.29, 1, 1, 0.29, 0, 0][j]); P.next().add('blade', skin, 'blade', { aux: (v, u, w) => [u, w, v.z], crease: 0.5 });
  P = on('name'); { const c0 = 1.72; both((s) => { const Q = new Parts(); write(Q, NAME, 0, 0, 0.074, 0.052, s, 'mark', 0.9); for (const [kind, list] of Object.entries(Q.kinds)) for (const g of list) { const p = g.attributes.position; for (let i = 0; i < p.count; i++) { const x = c0 + p.getX(i); p.setXYZ(i, x - (p.getY(i) + 0.005) * Math.sin(tilt(x)), arc(x) + p.getY(i) - 0.005, p.getZ(i)); } (P.kinds[kind] ||= []).push(g); } }); }
  // ---- collar and guard
  P = on('collar'); P.next().add('metal', loft(range(0.08, 0.5, 3), (x) => [[0.25, 0.09], [0.06, 0.13], [-0.35, 0.05], [-0.35, -0.05], [0.06, -0.13], [0.25, -0.09], [0.25, 0.09]], () => 0), 'gold', { bias: 0.05 });
  P = on('guard'); { const lobes = Array.from({ length: 64 }, (_, i) => { const a = (i / 64) * TAU, r = 0.98 + 0.1 * Math.cos(a * 4) + 0.035 * Math.cos(a * 12); return [Math.sin(a) * r * 0.86, Math.cos(a) * r]; }), eye = (a) => Array.from({ length: 12 }, (_, i) => { const t = (i / 12) * TAU, u = 0.66 + Math.cos(t) * 0.17, w = Math.sin(t) * 0.24; return [(Math.sin(a) * u + Math.cos(a) * w) * 0.86, Math.cos(a) * u - Math.sin(a) * w]; });
    P.next().add('coat', across(lobes, -0.06, 0.06, { b: 0.025, holes: [0.785, 2.356, 3.927, 5.498].map(eye) }), 'gun', { bias: 0.08 }); P.next(); for (const d of [1, -1]) { const m = (s, t, h) => V((0.055 + h) * d, s, t); for (let i = 0; i < 4; i++) { const a = (i / 4) * TAU, c = Math.cos(a), n = Math.sin(a), q = (pts) => pts.map(([x, y]) => [x * c - y * n, (x * n + y * c) * 0.86]); vine(P, m, q([[0.36, 0], [0.52, 0.06], ...curl(0.74, 0.02, 0.13, 2.6, 1, -1)]), 0.035); pearl(P, m, ...q([[0.74, 0.02]])[0], 0.05); } vine(P, m, range(0, 1, 32).map((u) => { const a = u * TAU, r = 0.94 + 0.1 * Math.cos(a * 4); return [Math.cos(a) * r, Math.sin(a) * r * 0.86]; }), 0.04, 0.7, true); } }
  P = on('washers'); for (const x of [-0.14, 0.09]) P.next().add('metal', new THREE.CylinderGeometry(0.4, 0.4, 0.05, 28).rotateZ(Math.PI / 2).scale(1, 1, 0.72).translate(x, 0, 0), 'gold', { bias: 0.1, crease: 0.5 });
  // ---- the long grip in its braid
  P = on('grip'); P.next().add('braid', loft(range(-4.35, -0.42, 50), (x) => oval(0.265 - 0.025 * Math.sin(((x + 0.42) / -3.93) * Math.PI), 0.19), (j, M) => j / (M - 1)), 'rubber', { aux: (v, x, a) => [x, a, 0], crease: 1.2 });
  P = on('ferrule'); P.next().add('metal', loft(range(-0.48, -0.16, 2), () => oval(0.31, 0.225), () => 0), 'gun', { bias: 0.14, crease: 1 }); for (const x of [-0.46, -0.19]) P.next().add('metal', new THREE.TorusGeometry(0.3, 0.035, 8, 28).rotateY(Math.PI / 2).scale(1, 1, 0.74).translate(x, arc(x), 0), 'gold', { bias: 0.08, crease: 1.4 });
  P = on('charms'); both((s) => { for (const x of [-1.5, -3.3]) { P.next(); const m = (u, v, h) => V(x + u, arc(x) + v, (0.18 + h) * s); vine(P, m, curl(-0.12, 0, 0.12, 0, 1.2), 0.035); vine(P, m, curl(0.14, 0, 0.12, Math.PI, 1.2), 0.035); pearl(P, m, 0.01, 0, 0.055); } });
  P = on('pommel'); P.next().add('metal', lay(turned([[-0.36, 0], [-0.36, 0.2], [-0.3, 0.29], [0.0, 0.31], [0.04, 0.27], [0.04, 0]], 0, { n: 24 }).scale(1, 1, 0.74), -4.36), 'gun', { bias: 0.12 }); for (const d of [-0.28, 0.0]) P.next().add('metal', lay(new THREE.TorusGeometry(0.29, 0.035, 8, 28).rotateY(Math.PI / 2).scale(1, 1, 0.74).translate(d, 0, 0), -4.36), 'gold', { bias: 0.08, crease: 1.4 });
  P = on('gem'); P.next().add('gem', lay(new THREE.OctahedronGeometry(0.17, 0).scale(1.3, 1, 0.8).translate(-0.42, 0, 0), -4.36), 'blue', { bias: 0.12, crease: 0.2 });
  // ---- anemones tied under the guard
  P = on('flowers'); const flower = (cx, cy, cz, r, n, ramp, heart, face, spin = 0) => { const q = new THREE.Quaternion().setFromUnitVectors(V(0, 0, 1), V(...face).normalize()), put = (g) => g.applyQuaternion(q).translate(cx, cy, cz); for (const [ring, size, up] of [[0, 1, 0], [1, 0.66, 0.06]]) for (let i = 0; i < n; i++) { const a = (i / n) * TAU + spin + ring * 0.4, g = new THREE.SphereGeometry(0.5, 10, 6).scale(1, 0.72, 0.13), p = g.attributes.position; for (let k = 0; k < p.count; k++) p.setZ(k, p.getZ(k) + p.getX(k) ** 2 * 0.5 + p.getX(k) * 0.22); P.next().add('petal', put(g.scale(r * size, r * size, r * size).translate(r * 0.52 * size, 0, up).rotateZ(a)), ramp, { crease: 1.4, aux: (v) => [Math.hypot(v.x - cx, v.y - cy, v.z - cz) / r, i, 0] }); } P.next().add('metal', put(new THREE.SphereGeometry(r * 0.17, 10, 8).translate(0, 0, 0.13 * r + 0.05)), heart, { bias: 0.1, crease: 1.4 }); for (let i = 0; i < 9; i++) { const a = (i / 9) * TAU; P.add('metal', put(new THREE.SphereGeometry(r * 0.05, 6, 4).translate(Math.cos(a) * r * 0.27, Math.sin(a) * r * 0.27, 0.12 * r + 0.04)), heart, { bias: 0.2, crease: 1.4 }); } };
  const { x, y } = KNOT; flower(x, y - 0.12, 0.34, 0.5, 6, 'plum', 'gold', [0.1, -0.1, 1]); flower(x - 0.62, y + 0.0, 0.26, 0.4, 6, 'pale', 'gold', [-0.35, -0.1, 1], 0.3); flower(x - 0.34, y - 0.62, 0.22, 0.36, 6, 'plum', 'gold', [-0.1, -0.5, 1], 0.7); flower(x + 0.1, y - 0.1, -0.34, 0.46, 6, 'pale', 'gold', [0.1, -0.1, -1]); flower(x - 0.55, y - 0.2, -0.28, 0.4, 6, 'plum', 'gold', [-0.3, -0.2, -1], 0.5);
  for (const [a, b, c] of [[-0.05, -0.75, 0.12], [-0.75, -0.62, 0.05], [0.4, -0.5, 0.1]]) P.next().add('leaf', slab([[0, 0], [0.16, 0.12], [0.42, 0.1], [0.62, 0], [0.42, -0.1], [0.16, -0.12]], -0.02, 0.02, { b: 0.01 }).rotateZ(-1.2 - b * 0.8 + a).translate(x + a, y + b * 0.7, c), 'plum', { bias: -0.1 });
  // ---- the scabbard: black lacquer with silver rings
  P = on('saya'); const cover = (t) => (t > 7.35 ? Math.sqrt(Math.max(0.05, 1 - ((t - 7.35) / 0.33) ** 2)) : 1); P.next().add('lacquer', loft([...range(0.2, 7.3, 40), ...range(7.38, 7.67, 6)], (t) => oval(0.4 * cover(t), 0.22 * cover(t)).map(([a, b]) => [a - 0.05, b]), (j, M) => j / (M - 1)), 'plate', { aux: (v, t, a) => [t, a, 0], crease: 1.2, bias: 0.04 });
  for (const t of [0.26, 1.7, 2.3, 6.9, 7.3]) P.next().add('metal', loft([t - 0.06, t - 0.045, t + 0.045, t + 0.06], (q) => oval(Math.abs(q - t) > 0.05 ? 0.4 : 0.44, Math.abs(q - t) > 0.05 ? 0.22 : 0.26).map(([a, b]) => [a - 0.05, b]), () => 0), 'gold', { bias: 0.06, crease: 0.7 });
  both((s) => { P.next(); const m = (u, v, h) => V(4.4 + u, arc(4.4 + u) - 0.05 + v, (0.205 + h) * s); vine(P, m, [[-1.8, -0.12], [-1.1, 0.14], [-0.3, -0.12], [0.5, 0.14], [1.3, -0.12], [2.0, 0.08]], 0.045); for (const [a, b, d] of [[-1.1, -0.08, 1], [-0.3, 0.1, -1], [0.5, -0.08, 1], [1.3, 0.1, -1]]) vine(P, m, curl(a, b, 0.13, 1.5 * d, 1.1, d), 0.03); });
  return Object.fromEntries(Object.entries(G).map(([k, p]) => [k, p.finish()]));
}
