// Stormwing: a fighter jet. x to the nose, y up, z to its right hand side. Built in named groups that move on their own.
import * as THREE from 'three/webgpu';
import { Parts, box, disc, slab, turned } from './shapes.js';
import { letters } from '../font.js';
import { NAME } from '../my.js';

const TAU = Math.PI * 2, mix = (a, b, t) => a + (b - a) * t;
export const MUZZLE = 7.6, BACK = -6.4, BORE = -0.1, NOZZLE = [-6.3, -0.02, 0.64], HINGE = [1.3, 0.62];
// the missiles: place of the middle, and the wing that carries each
export const RACK = [[-1.95, 0.0, 4.93], [-1.95, 0.0, -4.93], [-1.0, -0.46, 3.72], [-1.0, -0.46, -3.72], [-0.75, -0.5, 3.02], [-0.75, -0.5, -3.02]];
export const PARENT = { ...Object.fromEntries(RACK.map(([, , z], i) => [`m${i}`, z > 0 ? 'wingR' : 'wingL'])), tankR: 'wingR', tankL: 'wingL' };

// sections of a body: [x, middle in y, up, down, half width, how square]; between them everything runs softly
const at = (list, x) => { let i = 0; while (i < list.length - 2 && (list[0][0] < list.at(-1)[0] ? x > list[i + 1][0] : x < list[i + 1][0])) i++; const a = list[i], b = list[i + 1], t = Math.min(1, Math.max(0, (x - a[0]) / (b[0] - a[0]))), p = list[i - 1] || a, q = list[i + 2] || b, h = b[0] - a[0]; return a.map((v, k) => { if (!k) return x; const m0 = i ? ((b[k] - p[k]) / (b[0] - p[0])) * h : b[k] - v, m1 = list[i + 2] ? ((q[k] - v) / (q[0] - a[0])) * h : b[k] - v, t2 = t * t, t3 = t2 * t; return (2 * t3 - 3 * t2 + 1) * v + (t3 - 2 * t2 + t) * m0 + (3 * t2 - 2 * t3) * b[k] + (t3 - t2) * m1; }); };
function loft(list, x0, x1, { n = 30, m = 28, caps = true } = {}) {
  const pos = [], idx = [], [lo, hi] = x0 < x1 ? [x0, x1] : [x1, x0];
  for (let i = 0; i <= n; i++) { const [x, y, u, d, w, p] = at(list, mix(lo, hi, i / n)); for (let j = 0; j <= m; j++) { const a = -(j / m) * TAU, c = Math.cos(a), s = Math.sin(a), e = 2 / p; pos.push(x, y + Math.sign(c) * Math.abs(c) ** e * Math.max(0.004, c > 0 ? u : d), Math.sign(s) * Math.abs(s) ** e * Math.max(0.004, w)); } }
  for (let i = 0; i < n; i++) for (let j = 0; j < m; j++) { const a = i * (m + 1) + j, b = a + m + 1; idx.push(a, a + 1, b, b, a + 1, b + 1); }
  if (caps) for (const [i, f] of [[0, 1], [n, 0]]) { const c = pos.length / 3, y = at(list, i ? hi : lo)[1]; pos.push(i ? hi : lo, y, 0); for (let j = 0; j < m; j++) { const a = i * (m + 1) + j; f ? idx.push(c, a + 1, a) : idx.push(c, a, a + 1); } }
  const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3)); g.setIndex(idx); return g;
}
// A wing from a root to a tip, both { x0: front, x1: back, z, y, t: thickness }. `y(x, z)`: its upper face
function foil(a, b, s = 1) {
  const N = 16, M = 10, pos = [], idx = [], f = (u) => Math.min(1, u / 0.22) ** 0.55 * Math.min(1, (1 - u) / 0.7) ** 0.9, put = (u, v, up) => pos.push(mix(mix(a.x0, a.x1, u), mix(b.x0, b.x1, u), v), mix(a.y, b.y, v) + up * mix(a.t, b.t, v) * 0.5 * f(u), mix(a.z, b.z, v) * s);
  for (const up of [1, -1]) for (let i = 0; i <= M; i++) for (let j = 0; j <= N; j++) put((j / N) ** 1.3, i / M, up);
  const W = N + 1, H = (M + 1) * W, tri = (p, q, r) => (s > 0 ? idx.push(p, q, r) : idx.push(p, r, q));
  for (let i = 0; i < M; i++) for (let j = 0; j < N; j++) { const p = i * W + j; tri(p, p + 1, p + W); tri(p + 1, p + W + 1, p + W); tri(H + p, H + p + W, H + p + 1); tri(H + p + 1, H + p + W, H + p + W + 1); }
  for (let j = 0; j < N; j++) { const p = M * W + j; tri(p, p + 1, H + p); tri(p + 1, H + p + 1, H + p); tri(j, H + j, j + 1); tri(j + 1, H + j, H + j + 1); }
  const geo = new THREE.BufferGeometry(); geo.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3)); geo.setIndex(idx);
  const y = (x, z) => { const v = (Math.abs(z) - a.z) / (b.z - a.z), l = mix(a.x0, b.x0, v), r = mix(a.x1, b.x1, v), u = Math.min(1, Math.max(0, (l - x) / (l - r))); return mix(a.y, b.y, v) + mix(a.t, b.t, v) * 0.5 * f(u); };
  // a painted patch, u from the front to the back and v from the root to the tip, on the upper face or below
  const patch = (u0, u1, v0, v1, lift = 0.012, up = 1) => { const n = 10, m = 8, p = [], q = []; for (let i = 0; i <= m; i++) for (let j = 0; j <= n; j++) { const u = mix(u0, u1, j / n), v = mix(v0, v1, i / m), e = pos.length; put(u, v, up); const [X, Y, Z] = pos.splice(e, 3); p.push(X, Y + lift * up, Z); } for (let i = 0; i < m; i++) for (let j = 0; j < n; j++) { const k = i * (n + 1) + j, d = k + n + 1; (s * up > 0 ? [k, k + 1, d, k + 1, d + 1, d] : [k, d, k + 1, k + 1, d, d + 1]).forEach((x) => q.push(x)); } const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(p, 3)); g.setIndex(q); return g; };
  return { geo, y, patch };
}
// an outline [x, z] laid flat, from y0 to y1
const flat = (pts, y0, y1, o) => slab(pts, -y1, -y0, o).rotateX(Math.PI / 2);
const starry = (cx, cz, r, turn = 0, inner = 0.42) => Array.from({ length: 10 }, (_, i) => { const a = (i / 10) * TAU + turn, q = i % 2 ? r * inner : r; return [cx + Math.cos(a) * q, cz + Math.sin(a) * q]; });

const HULL = [[7.2, -0.16, 0.01, 0.01, 0.01, 2], [6.7, -0.13, 0.15, 0.15, 0.15, 2], [6.0, -0.07, 0.29, 0.29, 0.29, 2], [5.2, -0.01, 0.42, 0.41, 0.4, 2], [4.4, 0.03, 0.5, 0.5, 0.48, 2.1], [3.2, 0.05, 0.54, 0.58, 0.56, 2.3], [2.0, 0.05, 0.56, 0.6, 0.66, 2.5], [0.8, 0.04, 0.56, 0.6, 0.84, 2.7], [-0.8, 0.02, 0.54, 0.58, 1.1, 2.9], [-2.4, 0.0, 0.5, 0.54, 1.22, 3], [-3.8, 0.0, 0.42, 0.48, 1.16, 3], [-4.9, 0.0, 0.26, 0.34, 0.86, 2.8], [-5.5, 0.0, 0.1, 0.14, 0.4, 2.4]];
const SPINE = [[2.2, 0.5, 0.42, 0.1, 0.36, 2], [1.2, 0.5, 0.36, 0.1, 0.36, 2], [-0.4, 0.46, 0.27, 0.1, 0.36, 2], [-2.4, 0.42, 0.16, 0.1, 0.34, 2], [-4.2, 0.32, 0.08, 0.1, 0.24, 2], [-5.0, 0.2, 0.04, 0.05, 0.1, 2]];
const HOOD = [[4.75, 0.4, 0.05, 0.05, 0.1, 2], [4.4, 0.43, 0.26, 0.08, 0.27, 2], [3.8, 0.47, 0.5, 0.08, 0.36, 2], [3.1, 0.5, 0.62, 0.08, 0.4, 2], [2.4, 0.5, 0.6, 0.08, 0.4, 2], [1.7, 0.5, 0.45, 0.08, 0.37, 2], [1.25, 0.5, 0.33, 0.08, 0.34, 2]];

export function forge() {
  const G = {}, on = (name) => (G[name] ||= new Parts()), both = (f) => { f(1, 'R'); f(-1, 'L'); }; let P;
  // ---- the nose with its probe
  P = on('nose'); P.next().add('skin', loft(HULL, 5.3, 7.2, { n: 18 }), 'plate', { bias: 0.02, crease: 1 }); P.next().add('metal', turned([[7.12, 0.05], [7.3, 0.03], [7.72, 0.016], [7.74, 0]], -0.16, { n: 10 }), 'steel'); P.next().add('coat', loft(HULL.map((r) => [r[0], r[1], r[2] + 0.014, r[3] + 0.014, r[4] + 0.014, r[5]]), 5.3, 5.46, { n: 2 }), 'gold', { bias: 0.1, crease: 1 });
  // ---- the hull, the spine, the well of the cockpit
  P = on('hull'); P.next().add('skin', loft(HULL, -5.5, 5.3, { n: 60, m: 36 }), 'gun', { crease: 1 }); P.next().add('skin', loft(SPINE, -5, 1.3, { n: 30, m: 18 }), 'gun', { bias: 0.04, crease: 1 });
  P.next().add('matte', loft(HOOD.map((r) => [r[0], r[1] + 0.02, 0.03, 0.05, r[4] * 0.92, 2]), 1.3, 4.6, { n: 14, m: 18 }), 'rubber', { bias: -0.1 });
  P.next().add('coat', flat([[-1.4, -0.09], [0.9, -0.09], [1.15, 0], [0.9, 0.09], [-1.4, 0.09]], 0.7, 0.76, { b: 0.01 }).rotateZ(0.075), 'gold', { bias: 0.1 }); // stripe along the spine
  for (const x of [0.2, -0.35]) P.next().add('flat', flat([[x, 0.42], [x + 0.32, 0.42], [x + 0.26, 0.6], [x - 0.06, 0.6]], 0.44, 0.56, { b: 0.005 }), 'rubber').add('flat', flat([[x, -0.42], [x + 0.32, -0.42], [x + 0.26, -0.6], [x - 0.06, -0.6]], 0.44, 0.56, { b: 0.005 }), 'rubber');
  P.next().add('coat', slab([[2.0, -0.5], [1.2, -0.56], [0.7, -0.98], [0.95, -1.0], [1.7, -0.6]], -0.02, 0.02, { b: 0.008 }), 'plate'); // blade aerial
  // ---- where the wing grows out of the hull, and the intakes under it
  both((s, n) => {
    P = on(`side${n}`); P.next().add('skin', flat([[4.35, 0.4], [3.7, 0.62], [2.8, 0.86], [1.9, 1.02], [1.3, 1.2], [0.8, 1.5], [-2.6, 1.42], [-2.6, 0.6], [2.6, 0.4]].map(([x, z]) => [x, z * s]), 0.08, 0.2, { b: 0.04 }), 'gun', { bias: 0.02 });
    P.next().add('coat', flat([[4.38, 0.38], [3.72, 0.63], [2.82, 0.88], [1.92, 1.05], [1.9, 0.95], [2.8, 0.78], [3.68, 0.54]].map(([x, z]) => [x, z * s]), 0.2, 0.235, { b: 0.01 }), 'gold', { bias: 0.08 });
    P.next().add('skin', slab([[1.75, 0.06, 0.02], [1.35, -0.62, 0.08], [0.9, -0.7, 0.1], [-2.9, -0.6, 0.2], [-3.3, 0.02, 0.05]], 0.66 * s, 1.36 * s, { b: 0.09, soft: 3 }), 'gun', { bias: -0.02 });
    P.next().add('flat', slab([[1.79, -0.04], [1.46, -0.58], [1.36, -0.58], [1.69, -0.04]], 0.77 * s, 1.26 * s, { b: 0.01 }), 'rubber', { bias: -0.05 });
    P.next().add('coat', slab([[1.84, 0.06], [1.44, -0.66], [1.24, -0.66], [1.6, 0.06]], 1.3 * s, 1.39 * s, { b: 0.015 }), 'gold', { bias: 0.08 });
  });
  // ---- glass, its hoops, and who sits under it
  P = on('canopy'); P.next().add('glass', loft(HOOD, 1.25, 4.75, { n: 26, m: 28 }), 'blue', { crease: 1.4 }); const hoop = (x0, x1, k = 0.022) => P.next().add('coat', loft(HOOD.map((r) => [r[0], r[1], r[2] + k, r[3], r[4] + k, r[5]]), x0, x1, { n: 3, m: 28 }), 'plate', { bias: 0.05, crease: 1 }); hoop(3.72, 3.86); hoop(1.24, 1.42); P.next().add('coat', loft(HOOD.map((r) => [r[0], r[1] - 0.02, 0.05, 0.05, r[4] + 0.03, 2.4]), 1.25, 4.72, { n: 22, m: 24 }), 'plate', { bias: 0.05, crease: 1 });
  P = on('seat'); P.next().add('grip', slab([[2.0, 0.42], [2.2, 0.96, 0.08], [2.42, 0.96, 0.05], [2.4, 0.56, 0.05], [2.95, 0.5, 0.05], [2.95, 0.4]], -0.17, 0.17, { b: 0.03 }), 'rubber', { bias: 0.1 }); P.next().add('metal', new THREE.SphereGeometry(0.145, 16, 12).translate(2.62, 0.86, 0), 'pale', { bias: 0.1, crease: 1.4 }); P.next().add('gem', new THREE.SphereGeometry(0.12, 14, 10).scale(1, 0.72, 1).translate(2.67, 0.86, 0), 'blue', { crease: 1.4 }); P.next().add('matte', new THREE.CapsuleGeometry(0.14, 0.2, 4, 12).scale(1, 1, 1.25).translate(2.6, 0.58, 0), 'gold'); P.next().add('coat', box(3.2, 3.45, 0.42, 0.66, -0.2, 0.2), 'rubber', { bias: 0.1 }); P.next().add('gem', box(3.17, 3.2, 0.48, 0.62, -0.15, 0.15, 0.005), 'blue');
  // ---- wings
  both((s, n) => {
    P = on(`wing${n}`); const W = foil({ x0: 0.85, x1: -2.65, z: 1.3, y: 0.13, t: 0.24 }, { x0: -1.35, x1: -2.8, z: 4.8, y: 0.0, t: 0.09 }, s);
    P.next().add('skin', W.geo, 'gun', { crease: 0.7 }); P.next().add('coat', W.patch(0.0, 0.07, 0.0, 1), 'gold', { bias: 0.08 }); P.next().add('coat', W.patch(0.0, 0.07, 0.0, 1, 0.012, -1), 'gold', { bias: 0.08 });
    P.next().add('skin', W.patch(0.8, 0.995, 0.03, 0.52, 0.016), 'plate', { bias: 0.02 }); P.next().add('skin', W.patch(0.8, 0.995, 0.55, 0.93, 0.016), 'plate', { bias: 0.05 }); P.next().add('coat', W.patch(0.07, 0.8, 0.93, 0.99), 'gold', { bias: 0.06 });
    const lay = (pts, lift, thick = 0.02) => { const g = flat(pts, 0, thick, { b: 0.004 }), p = g.attributes.position; for (let i = 0; i < p.count; i++) p.setY(i, p.getY(i) + W.y(p.getX(i), p.getZ(i)) + lift); return g; };
    P.next().add('coat', lay(starry(-1.62, 3.72 * s, 0.4, s > 0 ? Math.PI / 2 : -Math.PI / 2), 0.004), 'mark', { bias: 0.3 });
    // the owner's name, read from the side the wing is on
    const { cells, wide } = letters(NAME), c = Math.min(0.1, 2.75 / wide), X = -1.0, ZZ = 2.1; if (cells.length) P.next(); for (const [i, j] of cells) { const x = X + (i - wide / 2 + 0.5) * c * s, z = (ZZ + (j - 2) * c) * s; P.add('flat', new THREE.BoxGeometry(c, 0.03, c).translate(x, W.y(x, z) + 0.012, z), 'mark', { bias: 0.7 }); }
    // rail at the tip, pylons
    P.next().add('coat', slab([[-0.95, 0.07], [-0.8, 0], [-0.95, -0.07], [-2.95, -0.07], [-2.95, 0.07]], 4.76 * s, 4.86 * s, { b: 0.02 }), 'plate'); for (const [z, x0, x1, y] of [[3.72, -0.55, -1.75, -0.36], [3.02, -0.2, -1.5, -0.4], [2.2, 0.2, -1.8, -0.36]]) P.next().add('coat', slab([[x0 - 0.35, 0.06], [x0, y], [x1, y], [x1 - 0.2, 0.06]], (z - 0.05) * s, (z + 0.05) * s, { b: 0.02 }), 'plate');
    P = on(`tank${n}`); P.next().add('skin', turned([[1.55, 0], [1.42, 0.08], [1.1, 0.2], [0.6, 0.3], [0, 0.35], [-1.2, 0.35], [-2.0, 0.24], [-2.6, 0.07], [-2.7, 0]], -0.72, { z: 2.2 * s, n: 22 }), 'gun', { crease: 1 }); P.next().add('coat', turned([[0.72, 0.29], [0.7, 0.305], [0.42, 0.335], [0.4, 0.32]], -0.72, { z: 2.2 * s, n: 22 }), 'gold', { bias: 0.1 }); for (const a of [0.8, -0.8, 2.34, -2.34]) P.next().add('coat', slab([[-1.9, 0.2], [-2.35, 0.46], [-2.6, 0.46], [-2.5, 0.08]], -0.015, 0.015, { b: 0.006 }).rotateX(a).translate(0, -0.72, 2.2 * s), 'plate');
    // ---- fins and tail planes
    P = on(`fin${n}`); const F = foil({ x0: -2.45, x1: -4.75, z: 0, y: 0, t: 0.15 }, { x0: -4.25, x1: -5.2, z: 2.65, y: 0, t: 0.06 }), up = (g) => g.rotateX(-Math.PI / 2 + 0.36 * s).translate(0, 0.3, 0.98 * s); P.next().add('skin', up(F.geo), 'gun', { crease: 0.7 });
    for (const k of [1, -1]) { P.next().add('coat', up(F.patch(0, 1, 0.86, 0.99, 0.012, k)), 'gold', { bias: 0.08 }); P.next().add('coat', up(F.patch(0, 0.09, 0.02, 0.86, 0.012, k)), 'gold', { bias: 0.04 }); P.next().add('skin', up(F.patch(0.72, 0.995, 0.1, 0.62, 0.014, k)), 'plate', { bias: 0.03 }); const g = flat(starry(-4.0, 1.25, 0.3, 0.3), 0, 0.016, { b: 0.003 }), p = g.attributes.position; for (let i = 0; i < p.count; i++) p.setY(i, (F.y(p.getX(i), p.getZ(i)) + 0.004 + p.getY(i)) * k); if (k < 0) { const q = p.array; for (let i = 0; i < q.length; i += 9) for (let j = 0; j < 3; j++) [q[i + 3 + j], q[i + 6 + j]] = [q[i + 6 + j], q[i + 3 + j]]; } P.next().add('coat', up(g), 'mark', { bias: 0.3 }); }
    P = on(`tail${n}`); const T = foil({ x0: -4.0, x1: -5.75, z: 1.2, y: -0.02, t: 0.13 }, { x0: -5.4, x1: -6.25, z: 3.05, y: -0.08, t: 0.05 }, s); P.next().add('skin', T.geo, 'gun', { crease: 0.7 }); P.next().add('coat', T.patch(0, 0.09, 0, 1), 'gold', { bias: 0.08 }); P.next().add('coat', T.patch(0.09, 1, 0.88, 0.99), 'gold', { bias: 0.06 });
    // ---- an engine: casing, rings, petals, and the fire far inside
    P = on(`eng${n}`); const y = NOZZLE[1], z = NOZZLE[2] * s; P.next().add('skin', turned([[-2.9, 0.3], [-3.3, 0.5], [-4.2, 0.56], [-5.25, 0.54], [-5.25, 0.42]], y, { z, n: 26 }), 'gun', { crease: 0.9 }); P.next().add('metal', turned([[-5.2, 0.5], [-5.2, 0.56], [-5.36, 0.56], [-5.36, 0.5]], y, { z, n: 26 }), 'gold', { bias: 0.1 });
    for (let i = 0; i < 14; i++) { const a = (i / 14) * TAU; P.next().add('metal', slab([[-5.34, 0.44], [-5.34, 0.54], [-5.8, 0.52], [-6.3, 0.42], [-6.3, 0.38], [-5.8, 0.46]], -0.095, 0.095, { b: 0.012 }).rotateX(a).translate(0, y, z), 'steel', { bias: i % 2 ? 0 : -0.06 }); }
    P.next().add('flat', turned([[-5.3, 0.45], [-6.2, 0.38]], y, { z, n: 22 }), 'rubber'); P.next().add('gem', turned([[-5.62, 0], [-5.66, 0.25], [-5.6, 0.4]], y, { z, n: 22 }), 'flame', { bias: 0.25 });
  });
  // ---- six missiles
  RACK.forEach(([x, y, z], i) => { P = on(`m${i}`); P.next().add('metal', turned([[0.72, 0.085], [-1.0, 0.085], [-1.02, 0.05], [-1.02, 0]], y, { z, n: 14 }).translate(x, 0, 0), 'pale', { bias: 0.06, crease: 0.9 }); P.next().add('coat', turned([[1.06, 0], [1.0, 0.04], [0.72, 0.09]], y, { z, n: 14 }).translate(x, 0, 0), 'gold', { crease: 1.2, bias: 0.04 }); for (const q of [0.35, -0.55]) P.next().add('coat', turned([[q, 0.086], [q - 0.01, 0.096], [q - 0.09, 0.096], [q - 0.1, 0.086]], y, { z, n: 14 }).translate(x, 0, 0), 'gold', { bias: 0.1 }); for (let k = 0; k < 4; k++) { const a = (k / 4) * TAU + 0.785; P.next().add('coat', slab([[-0.68, 0.07], [-0.9, 0.27], [-1.02, 0.27], [-1.0, 0.07]], -0.012, 0.012, { b: 0.004 }).rotateX(a).translate(x, y, z), 'plate'); P.add('coat', slab([[0.62, 0.07], [0.45, 0.2], [0.38, 0.2], [0.42, 0.07]], -0.012, 0.012, { b: 0.004 }).rotateX(a).translate(x, y, z), 'plate'); } });
  // ---- landing gear
  P = on('gear'); const wheel = (x, y, z, r, w) => { P.next().add('grip', disc(x, y, r, z - w / 2, z + w / 2, { b: 0.03, n: 20 }), 'rubber', { bias: 0.08 }); P.next().add('metal', disc(x, y, r * 0.5, z - w / 2 - 0.02, z + w / 2 + 0.02, { n: 14 }), 'steel'); }, leg = (x0, y0, z0, x1, y1, z1, r) => { const a = new THREE.Vector3(x0, y0, z0), b = new THREE.Vector3(x1, y1, z1), g = new THREE.CylinderGeometry(r, r, a.distanceTo(b), 10).applyQuaternion(new THREE.Quaternion().setFromUnitVectors(new THREE.Vector3(0, 1, 0), b.clone().sub(a).normalize())).translate((x0 + x1) / 2, (y0 + y1) / 2, (z0 + z1) / 2); P.next().add('metal', g, 'steel', { crease: 1 }); };
  leg(3.9, -0.4, 0, 4.0, -1.45, 0, 0.055); leg(3.4, -0.45, 0, 3.97, -1.1, 0, 0.035); wheel(4.0, -1.5, 0.11, 0.2, 0.1); wheel(4.0, -1.5, -0.11, 0.2, 0.1); P.next().add('coat', slab([[4.5, -0.42], [4.4, -0.85], [3.6, -0.85], [3.5, -0.45]], 0.26, 0.3, { b: 0.01 }), 'gun');
  both((s) => { leg(-1.3, -0.5, 1.0 * s, -1.5, -1.4, 1.45 * s, 0.07); leg(-0.7, -0.55, 0.9 * s, -1.45, -1.15, 1.35 * s, 0.04); wheel(-1.55, -1.42, 1.58 * s, 0.3, 0.18); P.next().add('coat', slab([[-0.7, -0.55], [-0.85, -1.0], [-1.9, -1.0], [-2.0, -0.55]], 0.72 * s, 0.76 * s, { b: 0.01 }), 'gun'); });
  return Object.fromEntries(Object.entries(G).map(([k, p]) => [k, p.finish()]));
}
