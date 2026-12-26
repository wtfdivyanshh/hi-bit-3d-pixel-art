// The Christmas AK-47: x along the barrel (muzzle at +x), y up, z to its right hand side. Built in named groups that move on their own.
import * as THREE from 'three/webgpu';
import { Parts, across, box, coil, disc, slab, turned } from './shapes.js';

const TAU = Math.PI * 2, V = (x = 0, y = 0, z = 0) => new THREE.Vector3(x, y, z);
export const BORE = 0.72, MUZZLE = 6.78, BACK = -6.3, PORT = V(0.75, 0.9, 0.5), TRIGGER = V(-0.45, -0.22, 0), HOOK = V(-5.1, -0.98, 0), HATPIN = V(5.72, 1.42, 0);

// what is held by what: these go wherever their holder goes
export const PARENT = { snowStock: 'stock', bow: 'stock', plate: 'stock', bell: 'stock', snowCover: 'cover', snowHand: 'handU', brake: 'barrel', sightF: 'barrel', rod: 'barrel', leaf: 'sightR', charger: 'bolt', hat: 'sightF', foot: 'mag', footCandy: 'candy', holly: 'receiver' };
export const RIVETS = [[-1.95, 0.34], [-1.95, -0.02], [1.72, 0.3], [1.72, -0.02], [0.2, -0.1]];

// The curve of the magazine: from its lips down and forward to its foot, `s` along it and `c` across, front positive
const TOP = [0.98, 0.1], LONG = 3.35, A0 = -1.62, A1 = -0.92, steps = 48, LINE = [];
{ let x = TOP[0], y = TOP[1]; for (let i = 0; i <= steps; i++) { const a = A0 + (A1 - A0) * (i / steps) ** 1.05; LINE.push([x, y, a]); x += (Math.cos(a) * LONG) / steps; y += (Math.sin(a) * LONG) / steps; } }
export const onMag = (s, c = 0) => { const k = Math.min(steps, Math.max(0, (s / LONG) * steps)), i = Math.min(steps - 1, Math.floor(k)), f = k - i, [x0, y0, a0] = LINE[i], [x1, y1, a1] = LINE[i + 1], a = a0 + (a1 - a0) * f; return [x0 + (x1 - x0) * f - Math.sin(a) * c, y0 + (y1 - y0) * f + Math.cos(a) * c, a]; };
const alongMag = (v) => { let best = 1e9, s = 0, c = 0; for (let i = 0; i <= steps; i++) { const [x, y, a] = LINE[i], dx = v.x - x, dy = v.y - y, d = dx * dx + dy * dy; if (d < best) { best = d; s = (i / steps) * LONG + dx * Math.cos(a) + dy * Math.sin(a); c = -dx * Math.sin(a) + dy * Math.cos(a); } } return [s, c, v.z]; };
const strip = (s0, s1, c0, c1, n = 14) => [...Array.from({ length: n + 1 }, (_, i) => onMag(s0 + ((s1 - s0) * i) / n, c1).slice(0, 2)), ...Array.from({ length: n + 1 }, (_, i) => onMag(s1 - ((s1 - s0) * i) / n, c0).slice(0, 2))];

// the candy cane: a rounded section drawn along the curve, close enough that its stripes run clean. uv.y: how far along
function cane(long, half, thick) {
  const N = 64, M = 32, pos = [], uv = [], idx = [], bow = (v) => Math.sign(v) * Math.abs(v) ** 0.55; for (let i = 0; i <= N; i++) for (let j = 0; j <= M; j++) { const t = (j / M) * TAU, [x, y] = onMag((i / N) * long, bow(Math.cos(t)) * half); pos.push(x, y, bow(Math.sin(t)) * thick); uv.push(j / M, i / N); }
  for (let i = 0; i < N; i++) for (let j = 0; j < M; j++) { const a = i * (M + 1) + j, b = a + M + 1; idx.push(a, b, a + 1, b, b + 1, a + 1); } const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3)); g.setAttribute('uv', new THREE.Float32BufferAttribute(uv, 2)); g.setIndex(idx); return g;
}

const FONT = { A: '111101111101101', C: '111100100100111', E: '111100110100111', G: '111100101101111', H: '101101111101101', I: '111010010010111', N: '111101101101101', T: '111010010010010', U: '101101101101111', Y: '101101010010010' };
const write = (P, text, cx, cy, z, cell, s, ramp, bias) => { P.next(); const wide = text.length * 4 - 1; [...text].forEach((ch, k) => [...FONT[ch]].forEach((on, i) => { if (on === '1') P.add('flat', new THREE.BoxGeometry(cell, cell, 0.03).translate(cx + ((k * 4 + (i % 3)) - wide / 2 + 0.5) * cell * s, cy + (2 - Math.floor(i / 3)) * cell, z * s), ramp, { bias }); })); };

// snow lying on an edge: a soft cushion along a line, thick here and thin there, with drips over its sides
const rnd = (i) => { const q = Math.sin(i * 127.1 + 11.7) * 43758.5; return q - Math.floor(q); };
function drift(P, line, wide, high, seed, drips = 8) {
  const N = 40, M = 12, pos = [], idx = [], at = (u) => { const k = u * (line.length - 1), i = Math.min(line.length - 2, Math.floor(k)), f = k - i; return [line[i][0] + (line[i + 1][0] - line[i][0]) * f, line[i][1] + (line[i + 1][1] - line[i][1]) * f]; };
  for (let i = 0; i <= N; i++) { const u = i / N, [x, y] = at(u), end = Math.sqrt(Math.max(0, 1 - Math.abs(u * 2 - 1) ** 7)), lump = 0.78 + 0.2 * Math.sin(u * 17 + seed) + 0.14 * Math.sin(u * 41 + seed * 3); for (let j = 0; j <= M; j++) { const a = (j / M) * TAU, up = Math.sin(a), over = 0.1 * Math.sin(u * 29 + seed + (Math.cos(a) > 0 ? 0 : 2)); pos.push(x, y + (up > 0 ? up * high * lump : up * (0.1 + over * 0.6)) * end, Math.cos(a) * (wide + over * 0.4) * end); } }
  for (let i = 0; i < N; i++) for (let j = 0; j < M; j++) { const a = i * (M + 1) + j, b = a + M + 1; idx.push(a, b, a + 1, b, b + 1, a + 1); }
  const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3)); g.setIndex(idx); P.next().add('snow', g, 'snow', { bias: 0.14, crease: 1.4 });
  for (let i = 0; i < drips; i++) { const [x, y] = at(0.06 + (0.88 * (i + rnd(i + seed) * 0.7)) / drips), long = 0.16 + rnd(i * 3 + seed) * 0.34, s = i % 2 ? 1 : -1; P.add('snow', new THREE.ConeGeometry(0.065, long, 6).rotateX(Math.PI).translate(x, y - long / 2 - 0.02, (wide - 0.02) * s), 'snow', { bias: 0.04, crease: 1.2 }); }
}

// the string of lights: a line wound round the gun, and the places of its bulbs
const PATH = [];
for (let i = 0; i <= 150; i++) { const u = i / 150, x = 5.0 - 5.6 * u, a = u * TAU * 3.85 + 3.4, [cy, ry, rz] = x > 4.3 ? [0.72, 0.24, 0.24] : x > 1.95 ? [0.76, 0.8, 0.58] : [0.44, 0.92, 0.66], sag = 0.05 * Math.sin(u * 61); PATH.push(V(x, cy + Math.sin(a) * ry + sag, Math.cos(a) * rz)); }
export const STRING = new THREE.CatmullRomCurve3(PATH), COLOURS = ['red', 'gold', 'green', 'blue'];
export const BULBS = Array.from({ length: 23 }, (_, i) => { const p = STRING.getPointAt((i + 0.5) / 23), mid = V(p.x, p.x > 1.95 ? 0.76 : 0.44, 0), out = p.clone().sub(mid).normalize(); return { p: p.clone().addScaledVector(out, 0.14), out, colour: i % 4 }; });

export function forge() {
  const G = {}, on = (name) => (G[name] ||= new Parts()), both = (f) => { f(1); f(-1); }; let P;
  const flute = (v, u) => [u, v.x, 1]; // where on a turned part

  // ---- receiver: a stamped box with its dimple, rivets, engraving
  P = on('receiver'); P.next().add('coat', slab([[-2.3, 0.62], [-2.3, -0.12, 0.08], [-2.1, -0.26, 0.08], [1.86, -0.26, 0.05], [1.98, -0.12], [1.98, 0.62]], -0.44, 0.44, { b: 0.05 }), 'gun');
  P.next().add('flat', box(-2.0, 1.4, 0.61, 0.635, -0.33, 0.33, 0.004), 'rubber', { bias: 0.05 });
  both((s) => { P.next().add('coat', slab([[-2.26, 0.5], [-2.26, 0.62], [1.94, 0.62], [1.94, 0.5]], 0.43 * s, 0.475 * s, { b: 0.012 }), 'gun', { bias: 0.1 }); P.next().add('coat', slab([[0.52, 0.1, 0.05], [0.56, 0.24, 0.05], [1.36, 0.24, 0.05], [1.4, 0.1, 0.05]], 0.43 * s, 0.452 * s, { b: 0.008 }), 'gun', { bias: -0.12 }); P.next().add('metal', slab([[1.42, 0.44], [1.42, -0.2], [1.96, -0.2], [1.96, 0.44]], 0.42 * s, 0.47 * s, { b: 0.02 }), 'gun', { bias: 0.05 }); });
  write(P, 'NAUGHTY', -1.08, -0.06, 0.45, 0.054, 1, 'gold', 0.72); write(P, 'NICE', -1.0, 0.02, 0.45, 0.07, -1, 'gold', 0.72);
  RIVETS.forEach(([x, y]) => both((s) => P.next().add('metal', disc(x, y, 0.062, 0.45 * s, 0.5 * s, { n: 10, b: 0.016 }), 'steel', { bias: -0.04 })));
  P.next().add('matte', slab([[-1.5, -0.22], [-1.5, -0.3], [-1.32, -0.34], [-1.18, -0.86, 0.1], [0.02, -0.92, 0.12], [0.2, -0.3], [0.42, -0.3], [0.42, -0.22]], -0.13, 0.13, { b: 0.025, holes: [[[-1.22, -0.36, 0.06], [-1.1, -0.8, 0.08], [-0.04, -0.85, 0.1], [0.1, -0.36, 0.06]]] }), 'gun', { bias: 0.08 }); // trigger guard
  P.next().add('metal', slab([[0.28, -0.24], [0.3, -0.56, 0.05], [0.42, -0.6, 0.04], [0.44, -0.24]], -0.16, 0.16), 'steel', { bias: -0.12 }); // magazine catch
  P = on('selector'); P.next().add('metal', slab([[-1.74, 0.3, 0.05], [-1.7, 0.46, 0.05], [0.12, 0.42, 0.04], [0.3, 0.33], [0.3, 0.27], [0.1, 0.3], [-1.42, 0.24, 0.05]], 0.465, 0.52, { b: 0.012 }), 'steel', { bias: -0.02 }); P.next().add('metal', disc(-1.6, 0.36, 0.13, 0.48, 0.57, { b: 0.02 }), 'steel', { bias: 0.02 }); P.next().add('metal', box(0.14, 0.3, 0.27, 0.35, 0.5, 0.63), 'steel', { bias: 0.04 });

  // ---- dust cover with its ribs; the bolt that shows in its cut, on the right
  P = on('cover'); const roof = (g = 0) => [[-0.42 - g, 0.6], [-0.42 - g, 0.86], [-0.34 - g, 1.04 + g], [-0.18, 1.15 + g], [0.18, 1.15 + g], [0.34 + g, 1.04 + g], [0.42 + g, 0.86], [0.42 + g, 0.6]];
  P.next().add('coat', across(roof(), -2.24, 0.24, { b: 0.03 }), 'gun', { bias: 0.04 }); P.next().add('coat', across([[-0.42, 0.98], [-0.32, 1.05], [-0.18, 1.15], [0.18, 1.15], [0.34, 1.04], [0.42, 0.86], [0.42, 0.6], [0.34, 0.6], [0.32, 0.9], [-0.42, 0.9]], 0.2, 1.4, { b: 0.012 }), 'gun', { bias: 0.04 });
  for (let i = 0; i < 6; i++) P.next().add('coat', across(roof(0.035), -1.86 + i * 0.36, -1.72 + i * 0.36, { b: 0.03 }), 'gun', { bias: 0.1 });
  P.next().add('metal', slab([[-2.32, 0.6], [-2.36, 0.84, 0.05], [-2.24, 0.98], [-2.18, 0.6]], -0.22, 0.22), 'steel', { bias: -0.05 });
  P = on('bolt'); P.next().add('metal', slab([[-1.0, 0.64], [-1.0, 0.9], [1.3, 0.96], [1.36, 0.64]], -0.29, 0.31, { b: 0.05 }), 'steel', { bias: 0.02 }); P.next().add('metal', turned([[1.2, 0], [1.2, 0.17], [3.7, 0.12], [3.76, 0]], 1.16, { n: 14 }), 'steel', { aux: flute });
  P = on('charger'); P.next().add('metal', slab([[0.96, 0.72], [0.96, 0.92], [1.22, 0.92], [1.22, 0.72]], 0.28, 0.6), 'steel', { bias: 0.04 }); P.next().add('metal', turned([[-0.12, 0], [-0.11, 0.1], [0.3, 0.09], [0.36, 0.13], [0.42, 0.1], [0.44, 0]], 0, { n: 12 }).rotateY(-Math.PI / 2 + 0.25).translate(1.09, 0.82, 0.6), 'steel', { bias: 0.1 });
  P = on('coil'); P.next().add('metal', coil([-2.1, 0.92], [-0.9, 0.92], 0.13, 12, 0.026), 'gold', { bias: 0.05 }); P.next().add('metal', turned([[-2.2, 0], [-2.2, 0.06], [-0.7, 0.06], [-0.7, 0]], 0.92, { n: 10 }), 'steel');

  // ---- sight block, gas tube, barrel and all that sits on it
  P = on('sightR'); P.next().add('coat', slab([[1.36, 0.5], [1.36, 1.2], [1.5, 1.34], [2.02, 1.34], [2.16, 1.22], [2.16, 0.5]], -0.36, 0.36, { b: 0.06 }), 'gun', { bias: 0.08 });
  P = on('leaf'); P.next().add('metal', slab([[0.98, 1.44], [0.98, 1.5], [1.98, 1.42], [2.02, 1.32]], -0.13, 0.13, { b: 0.015 }), 'steel'); both((s) => P.next().add('metal', slab([[0.96, 1.42], [0.96, 1.66], [1.08, 1.66], [1.1, 1.42]], 0.05 * s, 0.16 * s, { b: 0.01 }), 'gun', { bias: 0.1 })); P.next().add('knurl', box(1.4, 1.62, 1.38, 1.52, -0.21, 0.21), 'steel', { aux: (v) => [v.x, v.z, 0] });
  P = on('barrel'); P.next().add('metal', turned([[1.9, 0], [1.9, 0.24], [2.4, 0.24], [2.5, 0.165], [6.3, 0.15], [6.3, 0]], BORE), 'gun', { bias: 0.12, aux: flute });
  P.next().add('coat', slab([[4.22, 0.5], [4.22, 0.94], [4.02, 1.02], [4.02, 1.32], [4.24, 1.32], [4.62, 0.94], [4.7, 0.94], [4.7, 0.5]], -0.23, 0.23, { b: 0.05 }), 'gun', { bias: 0.1 }); P.next().add('metal', turned([[3.9, 0.12], [3.9, 0.24], [4.06, 0.24], [4.06, 0.12]], 1.17), 'steel', { aux: flute });
  P = on('sightF'); P.next().add('coat', slab([[5.42, 0.46], [5.42, 0.96], [5.58, 1.36], [5.86, 1.36], [6.02, 0.96], [6.02, 0.46]], -0.2, 0.2, { b: 0.05 }), 'gun', { bias: 0.1 }); both((s) => P.next().add('metal', slab([[5.54, 1.3], [5.52, 1.76, 0.06], [5.92, 1.76, 0.06], [5.9, 1.3]], 0.13 * s, 0.22 * s, { b: 0.02 }), 'gun', { bias: 0.14 })); P.next().add('metal', slab([[5.69, 1.3], [5.69, 1.66], [5.75, 1.66], [5.75, 1.3]], -0.03, 0.03, { b: 0.01 }), 'steel', { bias: 0.2 });
  P = on('brake'); P.next().add('knurl', turned([[6.16, 0.16], [6.16, 0.22], [6.3, 0.22], [6.3, 0.16]], BORE), 'gold', { aux: flute }); P.next().add('metal', slab([[6.3, 0.5], [6.3, 0.94], [6.56, 0.94], [6.8, 0.5]], -0.2, 0.2, { b: 0.07 }), 'steel', { bias: -0.06 }); P.next().add('flat', disc(0, BORE, 0.12, -0.02, 0.02, { b: 0.004 }).rotateY(Math.PI / 2).rotateZ(0.5).translate(7.0, 0.05, 0), 'rubber');
  P = on('rod'); P.next().add('metal', turned([[3.7, 0], [3.7, 0.045], [6.0, 0.045], [6.06, 0.075], [6.16, 0.07], [6.18, 0]], 0.4, { n: 10 }), 'steel', { bias: 0.02 });

  // ---- the wood
  const wood = { b: 0.13, soft: 3, curve: 8 };
  P = on('handL'); P.next().add('wood', slab([[2.06, 0.86], [2.06, 0.12, 0.12], [2.5, 0.0, 0.2], [3.5, 0.04, 0.2], [4.0, 0.2, 0.1], [4.0, 0.86]], -0.45, 0.45, wood), 'wood', { bias: 0.02 }); both((s) => P.next().add('wood', slab([[2.44, 0.36, 0.07], [2.44, 0.54, 0.07], [3.68, 0.54, 0.07], [3.68, 0.36, 0.07]], 0.43 * s, 0.475 * s, { b: 0.015 }), 'wood', { bias: -0.2 })); P.next().add('metal', slab([[3.96, 0.12], [3.96, 0.9], [4.1, 0.9], [4.1, 0.16]], -0.4, 0.4, { b: 0.05 }), 'gold', { bias: -0.02 });
  P = on('handU'); P.next().add('wood', slab([[2.2, 0.94], [2.2, 1.36, 0.1], [3.82, 1.36, 0.1], [3.82, 0.94]], -0.34, 0.34, { ...wood, b: 0.1 }), 'wood', { bias: 0.06 }); P.next().add('metal', slab([[3.8, 0.96], [3.8, 1.34], [3.9, 1.34], [3.9, 0.96]], -0.3, 0.3, { b: 0.03 }), 'gold');
  P = on('stock'); P.next().add('wood', slab([[-2.2, 0.56], [-2.2, -0.16], [-2.7, -0.26, 0.3], [-3.5, -0.34, 0.5], [-6.12, -1.24, 0.08], [-6.2, 0.28, 0.08], [-3.4, 0.54, 0.6]], -0.36, 0.36, { b: 0.16, soft: 3, curve: 10 }), 'wood'); P.next().add('metal', slab([[-2.34, 0.62], [-2.34, -0.2], [-2.18, -0.2], [-2.18, 0.62]], -0.4, 0.4, { b: 0.04 }), 'gold', { bias: -0.04 }); P.next().add('metal', slab([[-5.3, -0.92], [-5.24, -1.08, 0.04], [-4.96, -0.98, 0.04], [-4.9, -0.78]], -0.07, 0.07), 'steel');
  P = on('plate'); P.next().add('metal', slab([[-6.14, -1.24, 0.06], [-6.3, -1.2, 0.06], [-6.34, 0.24, 0.06], [-6.18, 0.3, 0.06]], -0.33, 0.33, { b: 0.04 }), 'steel', { bias: -0.05 }); for (const y of [-0.9, -0.05]) P.next().add('metal', turned([[-6.4, 0], [-6.39, 0.07], [-6.32, 0.08]], y, { n: 10 }), 'gold');
  P = on('grip'); P.next().add('wood', slab([[-2.0, -0.2], [-1.38, -0.2], [-1.42, -0.7, 0.3], [-1.86, -1.72, 0.14], [-2.4, -1.62, 0.14], [-2.12, -0.8, 0.3]], -0.3, 0.3, { b: 0.12, soft: 3, curve: 8 }), 'wood', { bias: 0.02 }); both((s) => { for (let i = 0; i < 5; i++) P.next().add('wood', slab([[-1.98 - i * 0.075, -0.72 - i * 0.18], [-1.56 - i * 0.075, -0.66 - i * 0.18], [-1.58 - i * 0.075, -0.71 - i * 0.18], [-2.0 - i * 0.075, -0.77 - i * 0.18]], 0.29 * s, 0.315 * s, { b: 0.005 }), 'wood', { bias: -0.24 }); });
  P = on('trigger'); P.next().add('metal', slab([[-0.6, -0.12], [-0.3, -0.12], [-0.34, -0.42, 0.12], [-0.12, -0.72, 0.05], [-0.24, -0.78, 0.05], [-0.54, -0.46, 0.14]], -0.08, 0.08, { b: 0.025 }), 'gold');

  // ---- magazines: pressed steel, or the candy cane it always wanted to be
  const flat3 = { b: 0.07 };
  P = on('mag'); P.next().add('coat', slab(strip(0, 3.2, -0.5, 0.5), -0.27, 0.27, flat3), 'gun', { bias: 0.02 }); both((s) => { for (const c of [-0.26, 0, 0.26]) P.next().add('coat', slab(strip(0.62, 3.02, c - 0.05, c + 0.05), 0.26 * s, 0.31 * s, { b: 0.018 }), 'gun', { bias: 0.12 }); }); P.next().add('coat', slab(strip(0.5, 3.1, -0.56, -0.48), -0.1, 0.1), 'gun', { bias: 0.08 });
  P = on('candy'); P.next().add('candy', cane(3.2, 0.5, 0.34), 'snow', { aux: (v, a, s) => { const [, c] = alongMag(v); return [s * 3.2, c, v.z]; }, crease: 1.2 });
  P = on('foot'); P.next().add('metal', slab(strip(3.16, 3.34, -0.58, 0.57, 3), -0.32, 0.32, { b: 0.04 }), 'gun', { bias: 0.16 }); P = on('footCandy'); P.next().add('metal', slab(strip(3.14, 3.34, -0.58, 0.57, 3), -0.38, 0.38, { b: 0.05 }), 'gold', { bias: 0.02 });
  for (const n of ['mag', 'candy']) { P = on(n); for (let i = 0; i < 2; i++) sweet(P, onMag(-0.02 + i * 0.2)[0], onMag(-0.02 + i * 0.2)[1], i ? -0.08 : 0.07); }

  // ---- Christmas
  drift(on('snowStock'), [[-6.1, 0.3], [-5.0, 0.4], [-4.0, 0.49]], 0.3, 0.3, 1, 9); drift(on('snowCover'), [[-2.1, 1.15], [-0.9, 1.17], [0.35, 1.15]], 0.3, 0.27, 4, 9); drift(on('snowHand'), [[2.28, 1.35], [3.0, 1.36], [3.78, 1.35]], 0.29, 0.22, 9, 6);
  P = on('bow'); P.next().add('cloth', slab([[-3.62, 0.6], [-3.62, -0.44], [-3.28, -0.4], [-3.28, 0.6]], -0.4, 0.4, { b: 0.14, soft: 3 }), 'red'); both((s) => { // a ribbon round the wood, a bow on either face
    for (const d of [1, -1]) { P.next().add('cloth', new THREE.TorusGeometry(0.2, 0.085, 8, 16).scale(1.35, 0.85, 1).rotateZ(0.4 * d).translate(-3.45 + 0.29 * d, 0.2, 0.46 * s), 'red', { bias: 0.08, crease: 1.5 }); P.next().add('cloth', slab([[-3.45, 0.14], [-3.45 + 0.2 * d, -0.42], [-3.45 + 0.32 * d, -0.3], [-3.45 + 0.44 * d, -0.4], [-3.45 + 0.14 * d, 0.16]], 0.42 * s, 0.47 * s, { b: 0.01 }), 'red', { bias: -0.02 }); }
    P.next().add('cloth', new THREE.SphereGeometry(0.12, 10, 8).translate(-3.45, 0.18, 0.5 * s), 'red', { bias: 0.14, crease: 1.5 }); });
  P = on('holly'); both((s) => { const leaf = (a, x, y) => { const pts = [[0, 0]], t = [[0.12, 0.1], [0.17, 0.05], [0.26, 0.14], [0.31, 0.07], [0.4, 0.1], [0.52, 0]]; pts.push(...t, ...[...t].slice(0, -1).reverse().map(([u, v]) => [u, -v])); P.next().add('leaf', slab(pts, -0.018, 0.018, { b: 0.008 }).rotateZ(a).translate(x, y, 0.53 * s), 'green', { bias: 0.04 }); P.next().add('leaf', box(0.04, 0.44, -0.012, 0.012, 0.015 * s, 0.03 * s, 0.002).rotateZ(a).translate(x, y, 0.53 * s), 'green', { bias: 0.24 }); }; leaf(0.35, 1.66, 0.42); leaf(2.7, 1.62, 0.42); leaf(-1.4, 1.66, 0.38); for (const [x, y] of [[1.58, 0.46], [1.74, 0.46], [1.66, 0.32]]) P.next().add('metal', new THREE.SphereGeometry(0.085, 10, 8).translate(x, y, 0.58 * s), 'red', { bias: 0.12, crease: 1.5 }); });
  P = on('hat'); { const { x, y } = HATPIN, N = 16, M = 14, pos = [], idx = []; // a cone that bends over and droops at its tip
    const spine = (u) => [x - 0.08 * u - 1.0 * u ** 2.6, y + 1.3 * u - 0.85 * u ** 3.2], wide = (u) => 0.43 * (1 - u) ** 0.8 + 0.05; for (let i = 0; i <= M; i++) { const u = i / M, [a, b] = spine(u), [c, d] = spine(Math.min(1, u + 0.02)), [e, f] = spine(Math.max(0, u - 0.02)), l = Math.hypot(c - e, d - f), nx = -(d - f) / l, ny = (c - e) / l, fold = 1 + 0.07 * Math.sin(u * 22); for (let j = 0; j <= N; j++) { const t = (j / N) * TAU, r = wide(u) * fold; pos.push(a + nx * Math.cos(t) * r, b + ny * Math.cos(t) * r, Math.sin(t) * r); } }
    for (let i = 0; i < M; i++) for (let j = 0; j < N; j++) { const a = i * (N + 1) + j, b = a + N + 1; idx.push(a, a + 1, b, b, a + 1, b + 1); } const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3)); g.setIndex(idx); P.next().add('cloth', g, 'red', { crease: 1.4 });
    P.next().add('fur', new THREE.TorusGeometry(0.42, 0.14, 10, 20).rotateX(Math.PI / 2).translate(x, y + 0.02, 0), 'snow', { bias: 0.1, crease: 1.5 }); const [px, py] = spine(1); P.next().add('fur', new THREE.SphereGeometry(0.2, 12, 10).translate(px, py - 0.06, 0), 'snow', { bias: 0.14, crease: 1.5 }); }
  P = on('bell'); P.next().add('cloth', new THREE.TubeGeometry(new THREE.LineCurve3(V(HOOK.x, HOOK.y, 0), V(HOOK.x, HOOK.y - 0.42, 0)), 2, 0.035, 6), 'red'); for (const [dx, dz, dy] of [[-0.17, 0.06, 0], [0.18, -0.06, -0.16]]) { const c = V(HOOK.x + dx, HOOK.y - 0.62 + dy, dz); P.next().add('metal', new THREE.SphereGeometry(0.21, 16, 12).translate(c.x, c.y, c.z), 'gold', { bias: 0.06, crease: 1.5 }); P.next().add('metal', new THREE.TorusGeometry(0.21, 0.028, 6, 18).rotateX(Math.PI / 2).translate(c.x, c.y, c.z), 'gold', { bias: -0.16, crease: 1.5 }); both((s) => P.next().add('flat', box(c.x - 0.022, c.x + 0.022, c.y - 0.17, c.y - 0.05, c.z + 0.15 * s, c.z + 0.2 * s, 0.004), 'rubber')); }
  both((s) => { for (const d of [1, -1]) P.next().add('cloth', new THREE.TorusGeometry(0.1, 0.042, 6, 12).scale(1.3, 0.8, 1).rotateZ(0.5 * d).translate(HOOK.x + 0.14 * d, HOOK.y - 0.36, 0.05 * s), 'red', { bias: 0.1, crease: 1.5 }); });
  P = on('lights'); P.next().add('matte', new THREE.TubeGeometry(STRING, 320, 0.03, 5), 'green', { bias: -0.04, crease: 1.4 }); BULBS.forEach(({ p, out, colour }, i) => { const q = new THREE.Quaternion().setFromUnitVectors(V(0, 1, 0), out); P.next().add('bulb', new THREE.SphereGeometry(0.095, 10, 8).scale(1, 1.4, 1).applyQuaternion(q).translate(p.x, p.y, p.z), COLOURS[colour], { aux: () => [i, 0, 0], crease: 1.5 }); const f = p.clone().addScaledVector(out, -0.11); P.next().add('matte', new THREE.CylinderGeometry(0.06, 0.06, 0.09, 7).applyQuaternion(q).translate(f.x, f.y, f.z), 'green', { bias: 0.08 }); });
  for (let i = 0; i < 5; i++) sweet(on('sweet' + i), 0, 0, 0);
  return Object.fromEntries(Object.entries(G).map(([k, p]) => [k, p.finish()]));
}
// a wrapped peppermint: what it is loaded with, and what flies out of it
function sweet(P, x, y, z) {
  P.next().add('swirl', turned([[-0.09, 0], [-0.09, 0.1], [-0.05, 0.16], [0.05, 0.16], [0.09, 0.1], [0.09, 0]], 0, { n: 16 }).rotateY(Math.PI / 2).translate(x, y, z), 'snow', { aux: (v) => [Math.atan2(v.y - y, v.x - x) / TAU, Math.hypot(v.x - x, v.y - y), 0], bias: 0.06 });
  for (const d of [1, -1]) P.next().add('cloth', new THREE.ConeGeometry(0.12, 0.17, 6).rotateZ((Math.PI / 2) * d).translate(x + 0.24 * d, y, z), 'red', { bias: 0.12 });
}
export function casing() { const P = new Parts(); sweet(P, 0, 0, 0); return P.finish(); }
