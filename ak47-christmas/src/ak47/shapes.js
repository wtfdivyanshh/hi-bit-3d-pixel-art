// Shape helpers: parts with their number, outlines with thickness, turned pieces, springs.
import * as THREE from 'three/webgpu';
import { mergeGeometries, toCreasedNormals } from 'three/addons/utils/BufferGeometryUtils.js';
import { ID } from './look.js';

const TAU = Math.PI * 2;
let part = 0;
export class Parts {
  constructor() { this.kinds = {}; }
  next() { part++; return this; }
  add(kind, geo, ramp, { bias = 0, aux = null, crease = 0.6 } = {}) {
    let g = geo.index ? geo.toNonIndexed() : geo.clone(); const p = g.attributes.position, uv = g.attributes.uv, n = p.count, A = new Float32Array(n * 3), O = new Float32Array(n * 3), v = new THREE.Vector3();
    for (let i = 0; i < n; i++) { v.fromBufferAttribute(p, i); O.set([ID[ramp], bias, part % 97], i * 3); A.set(aux ? aux(v, uv ? uv.getX(i) : 0, uv ? uv.getY(i) : 0) : [v.x, v.y, v.z], i * 3); }
    for (const k of Object.keys(g.attributes)) if (k !== 'position') g.deleteAttribute(k);
    g = toCreasedNormals(g, crease); g.setAttribute('aux', new THREE.BufferAttribute(A, 3)); g.setAttribute('tone', new THREE.BufferAttribute(O, 3)); (this.kinds[kind] ||= []).push(g); return this;
  }
  finish() { return Object.entries(this.kinds).map(([kind, list]) => [kind, mergeGeometries(list)]); }
}

// a closed outline from points [x, y, rounding]
function outline(pts, path = new THREE.Shape()) {
  const n = pts.length, V = pts.map(([x, y]) => new THREE.Vector2(x, y));
  pts.forEach(([, , r = 0], i) => {
    const p = V[i], a = V[(i + n - 1) % n], b = V[(i + 1) % n], go = (q) => (i ? path.lineTo(q.x, q.y) : path.moveTo(q.x, q.y));
    if (!r) return go(p); const A = a.clone().sub(p), B = b.clone().sub(p); go(p.clone().addScaledVector(A.normalize(), r)); const e = p.clone().addScaledVector(B.normalize(), r); path.quadraticCurveTo(p.x, p.y, e.x, e.y);
  });
  path.closePath(); return path;
}
const winding = (pts) => { let s = 0; pts.forEach(([x, y], i) => { const [u, v] = pts[(i + 1) % pts.length]; s += x * v - u * y; }); return s; };
// an outline in x and y with a thickness from z0 to z1 and its edges broken by b
export function slab(pts, z0, z1, { b = 0.03, holes = [], curve = 5, soft = 1 } = {}) {
  if (z0 > z1) [z0, z1] = [z1, z0]; const s = outline(winding(pts) < 0 ? [...pts].reverse() : pts); for (const h of holes) s.holes.push(outline(winding(h) > 0 ? [...h].reverse() : h, new THREE.Path()));
  return new THREE.ExtrudeGeometry(s, { depth: z1 - z0 - b * 2, bevelEnabled: b > 0, bevelThickness: b, bevelSize: b, bevelOffset: -b, bevelSegments: soft, curveSegments: curve }).translate(0, 0, z0 + b);
}
export const across = (pts, x0, x1, o) => slab(pts, x0, x1, o).rotateY(Math.PI / 2); // the same with the outline in z and y, from x0 to x1
export const box = (x0, x1, y0, y1, z0, z1, b = 0.02) => slab([[x0, y0], [x1, y0], [x1, y1], [x0, y1]], z0, z1, { b });
export const disc = (x, y, r, z0, z1, { b = 0.02, n = 18 } = {}) => slab(Array.from({ length: n }, (_, i) => [x + Math.cos((i / n) * TAU) * r, y + Math.sin((i / n) * TAU) * r]), z0, z1, { b });
// turned on a lathe round a line along x: [x, radius]
export const turned = (list, y, { z = 0, n = 26 } = {}) => new THREE.LatheGeometry(list.map(([x, r]) => new THREE.Vector2(Math.max(r, 1e-4), x)), n).rotateZ(-Math.PI / 2).translate(0, y, z);
// a spring from one place to another, both [x, y]
export const coil = ([x0, y0], [x1, y1], r, turns, wire) => { const l = Math.hypot(x1 - x0, y1 - y0), a = Math.atan2(y1 - y0, x1 - x0), pts = Array.from({ length: turns * 10 + 1 }, (_, i) => new THREE.Vector3((i / (turns * 10)) * l, Math.cos((i / 10) * TAU) * r, Math.sin((i / 10) * TAU) * r)); return new THREE.TubeGeometry(new THREE.CatmullRomCurve3(pts), turns * 12, wire, 5).rotateZ(a).translate(x0, y0, 0); };
