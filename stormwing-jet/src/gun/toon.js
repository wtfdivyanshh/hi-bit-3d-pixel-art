// The second look: the same model with smooth edges in screen pixels, clean steps of colour and an ink line round every shape.
import * as THREE from 'three/webgpu';
import { Fn, cameraProjectionMatrix, clamp, float, floor, fwidth, mix, modelViewMatrix, normalize, attribute, positionGeometry, positionWorld, smoothstep, texture, vec2, vec3, vec4, uniform } from 'three/tsl';
import { mergeVertices } from 'three/addons/utils/BufferGeometryUtils.js';
import { LIGHT, RAMPS, createLook } from './look.js';
import { SPILL, burnt, fired } from './spill.js';
import { glowing, heat } from './heat.js';

const ROWS = Object.keys(RAMPS).length;
// one direction for each place, the mean of all faces that meet there, so that the line never tears at an edge
const swell = (geo) => {
  const p = geo.attributes.position, n = geo.attributes.normal, sum = new Map(), key = (i) => `${Math.round(p.getX(i) * 2e3)},${Math.round(p.getY(i) * 2e3)},${Math.round(p.getZ(i) * 2e3)}`, out = new Float32Array(p.count * 3);
  for (let i = 0; i < p.count; i++) { const k = key(i), s = sum.get(k) || [0, 0, 0]; s[0] += n.getX(i); s[1] += n.getY(i); s[2] += n.getZ(i); sum.set(k, s); }
  for (let i = 0; i < p.count; i++) { const s = sum.get(key(i)), l = Math.hypot(...s) || 1; out.set(s.map((v) => v / l), i * 3); }
  const g = new THREE.BufferGeometry(); g.setAttribute('position', p); g.setAttribute('swell', new THREE.BufferAttribute(out, 3)); return mergeVertices(g);
};
export function createToon(U, softly, assemble, shapes, shell, count) {
  const scene = new THREE.Scene(), sun = new THREE.DirectionalLight('#fff', 1), ramps = texture(new THREE.DataTexture(new Uint8Array(8 * ROWS * 2 * 4), 8, ROWS * 2)), line = uniform(0.02);
  sun.castShadow = true; sun.shadow.mapSize.set(2048, 2048); Object.assign(sun.shadow.camera, { left: -10.5, right: 10.5, top: 10.5, bottom: -10.5, near: 1, far: 32 }); sun.shadow.bias = -0.0013; sun.shadow.normalBias = 0.018; sun.shadow.filterNode = softly; sun.position.copy(LIGHT).multiplyScalar(14); scene.add(sun, sun.target);
  const pick = (i, id, now) => ramps.sample(vec2(i.add(0.5).div(8), id.add(now.oneMinus().mul(ROWS)).add(0.5).div(ROWS * 2))).rgb;
  const look = createLook(sun, U, (v, id) => {
    const at = SPILL.toGun.mul(vec4(positionWorld, 1)).xyz, b = burnt(at).toVar(), k = clamp(v.mul(7), 0.5, 6.49).toVar(), i = floor(k).toVar(), f = smoothstep(float(1).sub(fwidth(k).mul(1.4).clamp(0.05, 0.5)), 1, k.sub(i)), row = floor(id.add(0.5));
    return fired(glowing(mix(pick(i, row, b.x), pick(i.add(1).min(6), row, b.x), f), heat(at)), b);
  });
  const ink = new THREE.NodeMaterial(); ink.side = THREE.BackSide; ink.vertexNode = Fn(() => { const p = modelViewMatrix.mul(vec4(positionGeometry, 1)), n = normalize(modelViewMatrix.mul(vec4(attribute('swell', 'vec3'), 0)).xyz); return cameraProjectionMatrix.mul(vec4(p.xyz.add(n.mul(line)), 1)); })(); ink.fragmentNode = vec4(vec3(0.012, 0.008, 0.02), 1);
  const solid = (m, cast = true) => { m.castShadow = m.receiveShadow = cast; m.frustumCulled = false; return m; };
  const gun = assemble(scene, (name, g) => { for (const [kind, geo] of shapes[name]) { g.add(solid(new THREE.Mesh(geo, look.kinds[kind]))); if (kind !== 'flat') g.add(solid(new THREE.Mesh(swell(geo), ink), false)); } });
  const cases = shell.map(([kind, geo]) => { const m = solid(new THREE.InstancedMesh(geo, look.kinds[kind], count)); m.instanceMatrix.setUsage(THREE.DynamicDrawUsage); scene.add(m); return m; });
  return { scene, cases, line, kindOf: (k) => look.kinds[k], dye(map) { ramps.value = map; }, ...gun };
}
