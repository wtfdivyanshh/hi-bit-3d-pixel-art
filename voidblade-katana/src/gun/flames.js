// The violet fire: ribbons that stream and curl, ribbons that wind round something, tongues that lick off an edge, and wisps that tear loose. Flat strips with a black heart and white hot rims, moved here point by point and coloured by `flame` in look.js.
// Everything is worked out in the space of the thing it burns on, then bent by the way that thing is turned.
import * as THREE from 'three/webgpu';
import { ID } from './look.js';

const TAU = Math.PI * 2, V = (x = 0, y = 0, z = 0) => new THREE.Vector3(x, y, z), fract = (x) => x - Math.floor(x), hash = (i) => fract(Math.sin(i * 127.1 + 3.7) * 43758.5453), smooth = (a, b, x) => { const k = Math.min(1, Math.max(0, (x - a) / (b - a))); return k * k * (3 - 2 * k); };
const KIND = { dark: 0, white: 1, tongue: 2 };

// a ribbon that starts at `from` and streams along `flow`; curl: how far it swings out; wide: its broadest place; seed: ribbons of one seed swing together, `off` sets one beside the others
export const stream = (from, flow, { curl = 0.6, wide = 0.2, kind = 'dark', waves = 1.4, fast = 1, group = 'main', seed, off = 0 } = {}) => ({ n: 76, kind, wide, group, seed, make(u, t, s, o) {
  const a = s * 40, k = u ** 0.75, w = waves * TAU, swing = curl * k; t = t * fast - off * 0.22;
  o.set(from.x + flow.x * u, from.y + flow.y * u, from.z + flow.z * u);
  o.y += Math.sin(u * w - t * 1.5 + a) * swing + Math.sin(u * w * 2.1 - t * 2.3 + a * 2) * swing * 0.24 * u + off * 0.34 * Math.sin(u * 6 + a) * k; o.x += Math.cos(u * w - t * 1.5 + a) * swing * 0.62 + off * 0.2 * u; o.z += Math.sin(u * w * 0.8 - t * 1.1 + a * 3) * swing * 0.7;
  return 1.85 * u ** 0.5 * (1 - u) ** 0.85 * (0.72 + 0.28 * Math.sin(u * 9 - t * 1.2 + a * 5));
} });
let veils = 0;
// a broad ribbon with thin ones beside it, like strokes of one brush
export const veil = (from, flow, o = {}) => { const seed = hash(++veils + 40), wide = o.wide ?? 0.4, other = o.kind === 'white' ? 'dark' : 'white'; return [stream(from, flow, { ...o, seed }), stream(from, flow, { ...o, seed, off: 1, wide: wide * 0.3, kind: other }), stream(from, flow, { ...o, seed, off: -1.15, wide: wide * 0.42 }), stream(from, flow.clone().multiplyScalar(0.86), { ...o, seed, off: 2.1, wide: wide * 0.13, kind: 'white' })]; };
// a ribbon that winds round a line along x, from x0 to x1, and lets go of it at its end
export const wind = (x0, x1, y, r, turns, { wide = 0.13, kind = 'dark', fast = 1, loose = 1.2, z = 0, group = 'main' } = {}) => ({ n: 80, kind, wide, group, make(u, t, s, o) {
  const a = s * TAU + turns * TAU * u - t * 0.9 * fast, off = smooth(0.7, 1, u), q = (typeof r === 'function' ? r(u) : r) * (1 + 0.1 * Math.sin(u * 19 + t * 2)) + off * loose;
  o.set(x0 + (x1 - x0) * u, y + Math.cos(a) * q + off * 0.4, z + Math.sin(a) * q); return Math.sin(Math.PI * Math.min(1, u * 0.95 + 0.025)) ** 0.5 * (0.7 + 0.3 * Math.sin(u * 13 - t * 2 + s * 30));
} });
// a tongue of fire that stands on `at` and leans along `lean`
export const tongue = (at, lean, { wide = 0.16, sway = 0.25, fast = 1, group = 'main' } = {}) => ({ n: 12, kind: 'tongue', wide, group, make(u, t, s, o) {
  const a = s * 50, beat = fract(t * (0.55 + s * 0.35) * fast + s * 9), long = (0.55 + 0.45 * Math.sin(t * 3.1 * fast + a)) * 0.45 + 0.35 + 0.5 * beat, bend = Math.sin(u * 3.4 - t * 3.6 * fast + a) * sway * u;
  o.set(at.x + lean.x * u * long + bend * 0.7, at.y + lean.y * u * long + bend * (Math.abs(lean.y) > Math.abs(lean.x) ? 0.2 : 0.8), at.z + lean.z * u * long + Math.cos(u * 3 - t * 2.2 + a) * sway * 0.4 * u);
  return (u < 0.22 ? 0.72 + u * 1.27 : (1 - (u - 0.22) / 0.78) ** 0.85) * (1 - 0.35 * smooth(0.75, 1, beat));
} });
// a wisp that has torn loose: it rises along `lean`, thins and is gone
export const wisp = (at, lean, { wide = 0.09, group = 'main' } = {}) => ({ n: 10, kind: 'white', wide, group, make(u, t, s, o) {
  const beat = fract(t * (0.32 + s * 0.2) + s * 7), far = beat * 1.5 + u * 0.32, a = s * 60; o.set(at.x + lean.x * far + Math.sin(far * 4 + a) * 0.22, at.y + lean.y * far + Math.cos(far * 3 + a) * 0.16, at.z + lean.z * far + Math.sin(a) * 0.3); return Math.sin(Math.PI * u) * Math.sin(Math.PI * beat);
} });

export function createFlames(list) {
  const total = list.reduce((n, f) => n + f.n + 1, 0), quads = list.reduce((n, f) => n + f.n, 0), pos = new Float32Array(total * 6), aux = new Float32Array(total * 6), tone = new Float32Array(total * 6), flow = new Float32Array(total * 6), nor = new Float32Array(total * 6), idx = new Uint32Array(quads * 6);
  let k = 0, q = 0; list.forEach((f, i) => { f.seed ??= hash(i + 1); for (let j = 0; j <= f.n; j++) { for (const v of [-1, 1]) { const at = k * 3; aux.set([j / f.n, v, f.seed * 8], at); tone.set([ID.flame, 0, 90 + (i % 7)], at); flow.set([1, KIND[f.kind], f.n / 12], at); nor.set([0, 0, 1], at); k++; } if (j < f.n) { const a = k - 2; idx.set([a, a + 1, a + 2, a + 2, a + 1, a + 3], q); q += 6; } } });
  const geo = new THREE.BufferGeometry(), P = new THREE.BufferAttribute(pos, 3).setUsage(THREE.DynamicDrawUsage), F = new THREE.BufferAttribute(flow, 3).setUsage(THREE.DynamicDrawUsage); geo.setAttribute('position', P); geo.setAttribute('aux', new THREE.BufferAttribute(aux, 3)); geo.setAttribute('tone', new THREE.BufferAttribute(tone, 3)); geo.setAttribute('flow', F); geo.setAttribute('normal', new THREE.BufferAttribute(nor, 3)); geo.setIndex(new THREE.BufferAttribute(idx, 1));
  const line = Array.from({ length: 96 }, () => V()), wide = new Float32Array(96), d = V(), s = V(), lag = V(), r = V(), eye = V(0, 0, 1); let time = 7, surge = 0;
  return {
    geo, get surge() { return surge; }, burst(k) { surge = Math.min(1.6, surge + k); },
    // matrix: from the thing to the world; middle: what it turns round; turn: how fast it is turned; much: by name of the group, 0 to 1
    step(dt, matrix, middle, turn, much, grow = 1) {
      surge *= Math.exp(-dt * 3.2); time += dt * (1 + surge * 2.2); let at = 0;
      for (const f of list) {
        const m = (much[f.group] ?? 1), big = 1 + surge * 0.55;
        for (let j = 0; j <= f.n; j++) { const u = j / f.n, p = line[j]; wide[j] = f.make(u * (0.25 + 0.75 * m), time, f.seed, p) * f.wide * m * big * grow; p.applyMatrix4(matrix); r.copy(p).sub(middle); lag.crossVectors(turn, r).multiplyScalar(-0.16 * u ** 1.4).clampLength(0, 1.8); p.add(lag); }
        for (let j = 0; j <= f.n; j++, at += 2) {
          const u = j / f.n, p = line[j]; d.subVectors(line[Math.min(f.n, j + 1)], line[Math.max(0, j - 1)]); s.crossVectors(d, eye); const l = s.length(); if (l > 1e-5) s.divideScalar(l); else s.set(0, 1, 0);
          const tw = f.kind === 'tongue' ? 0.2 : Math.sin(u * 5.2 - time * 0.8 + f.seed * 30) * 1.35, c = Math.cos(tw), e = Math.sin(tw), w = wide[j] * Math.max(0.42, c), z = wide[j] * e * 0.7;
          for (const v of [-1, 1]) { const i = (at + (v > 0 ? 1 : 0)) * 3; pos[i] = p.x + s.x * w * v; pos[i + 1] = p.y + s.y * w * v; pos[i + 2] = p.z + z * v; flow[i] = Math.sin(tw); }
        }
      }
      P.needsUpdate = F.needsUpdate = true; return time;
    },
  };
}

// The arc a cut leaves in the air. place(k, reach, out): where the point of the blade that lies `reach` along it was, k from 0 to 1 through the swing
export function createArc() {
  const N = 40, n = (N + 1) * 2, geo = new THREE.BufferGeometry(), set = (name, make) => { const a = new THREE.BufferAttribute(new Float32Array(Array.from({ length: n }, (_, i) => make(i >> 1, i % 2 ? 1 : -1)).flat()), 3).setUsage(THREE.DynamicDrawUsage); geo.setAttribute(name, a); return a; };
  const P = set('position', () => [0, 0, -50]), U = set('aux', (i, v) => [i / N, v, 2.4]), F = set('flow', () => [0, 1, 6]); set('tone', () => [ID.flame, 0.05, 80]); set('normal', () => [0, 0, 1]); geo.setIndex(Array.from({ length: N }, (_, i) => [i * 2, i * 2 + 1, i * 2 + 2, i * 2 + 2, i * 2 + 1, i * 2 + 3]).flat());
  const a = V(), b = V(), LIFE = 0.75; let gone = true;
  return { geo, step(t, long, place, much) {
    const seen = t > 0 && t < LIFE && much > 0.3; if (!seen) { if (!gone) { P.array.fill(0); P.needsUpdate = true; gone = true; } return; } gone = false;
    const head = Math.min(1, t / long), old = Math.max(0, t - long * 0.6) / (LIFE - long * 0.6), out = 1 + 0.4 * old;
    for (let i = 0; i <= N; i++) { const k = (i / N) * head, thick = Math.sin(Math.PI * Math.min(1, (i / N) * 0.93 + 0.02)) ** 0.7 * (1 - old * 0.8); place(k, 7.4 * out, a); place(k, (7.4 - 2.3 * thick) * out, b); P.setXYZ(i * 2, b.x, b.y, b.z); P.setXYZ(i * 2 + 1, a.x, a.y, a.z); const u = Math.min(1.02, 0.5 * (1 - i / N) + old * 0.75); U.setX(i * 2, u); U.setX(i * 2 + 1, u); F.setY(i * 2, i % 1); F.setY(i * 2 + 1, i % 1); }
    P.needsUpdate = U.needsUpdate = F.needsUpdate = true;
  } };
}
