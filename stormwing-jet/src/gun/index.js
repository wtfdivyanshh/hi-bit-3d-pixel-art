// Stormwing: a fighter jet in three dimensions over a moving sky, drawn as pixel art or as a cartoon.
// Drag turns it, a click or Space fires a missile, holding keeps firing, R rolls, the wheel zooms.
import * as THREE from 'three/webgpu';
import { Fn, float, texture, vec2 } from 'three/tsl';
import { paintBackdrop } from '../stage.js';
import { STUDIO } from '../studio.js';
import { clamp, smooth } from '../forge.js';
import { LIGHT, createLights, createLook, ID } from './look.js';
import { createGlow, WALL_Z } from './glow.js';
import { createPost } from './post.js';
import { createWave } from './wave.js';
import { createToon } from './toon.js';
import { createDots, createKit, createSwitch, createViews } from '../switch.js';
import { THEMES } from './themes.js';
import { REST, SPILL, reached } from './spill.js';
import { HEAT } from './heat.js';
import { createSound } from './sound.js';
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js';
import { AURA } from './aura.js';
import { createFlames, stream, tongue, wisp } from './flames.js';
import { BACK, BORE, MUZZLE, NOZZLE, PARENT, RACK, forge } from './model.js';

const PIXEL = 2, LENS = 17, VIEW = 9.2, LENGTH = 16.6, TURN = 0.24, ROUND = Math.PI / TURN, START = -0.75; // art pixel in CSS pixels; field of view; units in the height of the window, and at least in its width; how fast it turns by itself; seconds from one great light to the next
const softly = Fn(({ depthTexture, shadowCoord, shadow }) => { let sum = float(0); for (let i = 0; i < 16; i++) { const a = i * 2.39996, r = (Math.sqrt((i + 0.5) / 16) * 6) / 2048; sum = sum.add(texture(depthTexture, shadowCoord.xy.add(vec2(Math.cos(a) * r, Math.sin(a) * r))).compare(shadowCoord.z)); } return sum.div(16); }); // sixteen fixed looks round the place: a wide, even edge that never sparkles
const TAU = Math.PI * 2, V = (x = 0, y = 0, z = 0) => new THREE.Vector3(x, y, z), rand = (a, b) => a + Math.random() * (b - a);
const spring = (t) => (t <= 0 ? 0 : 1 - Math.exp(-4.2 * t) * Math.cos(5.5 * t)), ease = (u) => u * u * u * (u * (u * 6 - 15) + 10);
// what is carried. groups: what comes with it; far: from where; tip: about which point it grows
const KIT = [
  { id: 'fire', name: 'Afterburner (F)', key: 'f', icon: 'fire', groups: [] },
  { id: 'rack', name: 'Missiles (M)', key: 'm', icon: 'missile', groups: RACK.map((_, i) => `m${i}`), far: [0, -2.6], tip: [-1, -0.3, 0], tips: RACK, spot: [-1.2, 0.1, 3.7] },
  { id: 'tanks', name: 'Fuel tanks (X)', key: 'x', icon: 'tank', groups: ['tankL', 'tankR'], far: [0, -2.6], tip: [-0.5, -0.7, 0], tips: { tankL: [-0.5, -0.7, -2.2], tankR: [-0.5, -0.7, 2.2] }, spot: [1.0, -0.6, 2.2] },
  { id: 'mates', name: 'Wingmen (W)', key: 'w', icon: 'trio', groups: [], spot: [3.2, 1.1, 0] },
  { id: 'gear', name: 'Landing gear (G)', key: 'g', icon: 'wheel', groups: ['gear'], far: [0, -1.6], tip: [0, -0.4, 0], spot: [4, -1.2, 0], out: true }, // begins in the air
], COMES = 0.45, GOES = 0.28, gap = (u) => (u > 0.74 ? 0.07 * (1 - ((u - 0.74) / 0.26) ** 2.2) : 0.07 + 0.93 * ((0.74 - u) / 0.74) ** 2); // shoots up to a hand's breadth from its place and is pushed home
// Taken apart: how far each piece goes from its place, or from its place on what holds it (PARENT), and when it sets off; it comes back in the reverse order
const APART = Object.entries({
  nose: [1.7, 0.1, 0, 0], canopy: [0.7, 1.9, 0, 0.06], seat: [0.6, 0.95, 0, 0.12], sideR: [0.3, -0.5, 1.0, 0.2], sideL: [0.3, -0.5, -1.0, 0.2], wingR: [-0.1, -0.1, 2.0, 0.26], wingL: [-0.1, -0.1, -2.0, 0.26], finR: [-1.0, 1.5, 0.7, 0.34], finL: [-1.0, 1.5, -0.7, 0.34], tailR: [-1.7, 0, 1.3, 0.4], tailL: [-1.7, 0, -1.3, 0.4], engR: [-2.0, 0.1, 0.25, 0.46], engL: [-2.0, 0.1, -0.25, 0.46], tankR: [0.7, -1.1, 0, 0.3], tankL: [0.7, -1.1, 0, 0.3],
  ...Object.fromEntries(RACK.map(([, , z], i) => [`m${i}`, [i < 2 ? 0.9 : 1.2, i < 2 ? 0.2 : -0.7, Math.sign(z) * (i < 2 ? 0.8 : 0.35), 0.44 + i * 0.03]])), gear: [0, -1.2, 0, 0.1],
}).map(([name, [x, y, z, wait, more = {}]]) => ({ name, x, y, z, wait, small: /^m|seat|tank/.test(name) ? 0.75 : 0.25, ...more })), ONE = 0.55, WHOLE = Math.max(...APART.map((a) => a.wait)) + ONE, DRIVEN = new Set(KIT.flatMap((k) => k.groups)), INSIDE = /^none/, KIN = Object.fromEntries(KIT.flatMap((k) => (k.groups || []).map((g) => [g, k.id])));
// Where it burns: a mane of tongues along the back of the blade, highest over its first half, small ones at the edge; ribbons round blade and grip; long ones that stream from the pommel, the guard and the point
const bank = { at: () => 0 }; // how far it had rolled some seconds ago
const vapour = (z, wide, long, k) => ({ n: 60, kind: 'white', wide, group: 'tips', make(u, t, s, o) { const a = bank.at(u * 0.55), c = Math.cos(a), e = Math.sin(a), y = 0.02 + Math.sin(u * 9 - t * 4 + s * 20) * 0.05 * u; o.set(-2.95 - u * long, y * c - z * e * k, y * e + z * c * k); return (1 - u) ** 0.7 * 0.9; } }); // the line of vapour a wing tip leaves: straight in level flight, a screw in a roll
const FIRE = [1, -1].flatMap((s) => { const [x, y, z0] = NOZZLE, z = z0 * s; return [
  ...Array.from({ length: 11 }, (_, i) => { const a = (i / 11) * TAU; return { ...tongue(V(x + 0.1, y + Math.cos(a) * 0.27, z + Math.sin(a) * 0.27), V(-2.5 - 0.7 * Math.sin(i * 2.3) ** 2, Math.cos(a) * 0.05, Math.sin(a) * 0.05), { wide: 0.21, sway: 0.13, fast: 1.7, group: 'jet' }), kind: i % 2 ? 'white' : 'tongue' }; }),
  ...Array.from({ length: 5 }, (_, i) => { const a = (i / 5) * TAU + 0.4; return { ...tongue(V(x + 0.15, y + Math.cos(a) * 0.1, z + Math.sin(a) * 0.1), V(-1.9 - 0.3 * i, 0, 0), { wide: 0.2, sway: 0.06, fast: 2.2, group: 'jet' }), kind: 'white' }; }),
  ...[[0.42, -2.3, 'tongue'], [0.33, -2.9, 'white'], [0.2, -3.9, 'white']].map(([wide, long, kind], i) => ({ n: 26, kind, wide, group: 'jet', make(u, t, s2, o) { const beat = 1 + 0.07 * Math.sin(t * 23 + i * 2) + 0.05 * Math.sin(t * 37 + s); o.set(x + 0.2 + long * u * beat, y + Math.sin(u * 7 - t * 9 + i) * 0.03 * u, z + 0.03 * Math.sin(u * 6 - t * 8) * u); return (0.8 + 0.3 * Math.sin(Math.PI * Math.min(1, u * 2.2))) * (1 - u) ** 0.8 * (1 + 0.16 * Math.cos(u * 26 - t * 3)); } })), // the solid heart of the flame, with the knots a jet has
  stream(V(x - 0.4, y, z), V(-6.2, 0.2, 0.2 * s), { curl: 0.34, wide: 0.3, waves: 1.5, fast: 2.6, group: 'jet' }), stream(V(x - 0.6, y + 0.1, z), V(-7.4, 0.5, 0.5 * s), { curl: 0.5, wide: 0.2, waves: 1.9, fast: 2.3, group: 'jet' }), stream(V(x - 0.5, y - 0.1, z), V(-5.4, -0.3, 0.3 * s), { curl: 0.42, wide: 0.12, kind: 'white', waves: 2.2, fast: 2.9, group: 'jet' }),
  ...Array.from({ length: 7 }, (_, i) => wisp(V(x - 2 - i * 0.4, y + 0.1 * Math.sin(i * 3), z), V(-3.4, 0.3 * Math.sin(i * 5), 0.4 * Math.sin(i * 2)), { wide: 0.1, group: 'jet' })),
  vapour(4.82 * s, 0.055, 6, 1), vapour(4.7 * s, 0.03, 4.4, 1),
]; });
// the two that fly beside it: place in the formation, size; and their smaller fire
const MATES = [1, -1].map((s) => ({ at: V(-1.3, 0.2, 6.7 * s), s, size: 0.43 })), MATEFIRE = [1, -1].flatMap((s) => { const [x, y, z0] = NOZZLE, z = z0 * s; return [
  ...Array.from({ length: 5 }, (_, i) => { const a = (i / 5) * TAU; return { ...tongue(V(x + 0.1, y + Math.cos(a) * 0.24, z + Math.sin(a) * 0.24), V(-3.4 - 0.4 * i, 0, 0), { wide: 0.16, sway: 0.16, fast: 1.8 }), kind: i % 2 ? 'white' : 'tongue' }; }),
  stream(V(x - 0.4, y, z), V(-7, 0.3, 0.3 * s), { curl: 0.4, wide: 0.17, waves: 1.5, fast: 2.6 }), vapour(4.82 * s, 0.045, 6, 1),
]; }).map((o) => ({ ...o, group: o.group === 'tips' ? 'tips' : 'jet' }));
// tracers of the nose gun
FIRE.push(...Array.from({ length: 14 }, (_, i) => ({ n: 5, kind: 'white', wide: 0.12, group: 'guns', make(u, t, s, o) { const k = (t * 1.35 + i / 14) % 1; o.set(6.2 + k * 34 + u * 2.4, -0.42, (i % 2 ? 0.2 : -0.2) * (1 + k)); return Math.sin(Math.PI * (0.15 + 0.7 * u)); } })));

export default function create({ still = false, solo = false } = {}) {
  const renderer = new THREE.WebGPURenderer({ antialias: false, alpha: true, forceWebGL: !new URLSearchParams(location.search).has('webgpu'), powerPreference: 'high-performance' });
  const cv = renderer.domElement; cv.className = 'flat turn'; cv.setAttribute('role', 'img'); cv.setAttribute('aria-label', 'A fighter jet in pixel art in 3D, white and violet, flying over a sea of clouds. Drag to turn it, click it or press Space to fire a missile, hold to keep firing, press R to roll and E for flares, scroll to zoom.' + (solo ? '' : ' Escape for the menu.'));
  renderer.toneMapping = THREE.NoToneMapping; renderer.shadowMap.enabled = true; renderer.shadowMap.type = THREE.PCFShadowMap; document.body.append(cv);

  const scene = new THREE.Scene(), camera = new THREE.PerspectiveCamera(LENS, 1, 14, 150), sun = new THREE.DirectionalLight('#fff', 1);
  sun.castShadow = true; sun.shadow.mapSize.set(2048, 2048); Object.assign(sun.shadow.camera, { left: -10.5, right: 10.5, top: 10.5, bottom: -10.5, near: 1, far: 32 }); sun.shadow.bias = -0.0013; sun.shadow.normalBias = 0.018; sun.shadow.filterNode = softly; sun.position.copy(LIGHT).multiplyScalar(14); scene.add(sun, sun.target);
  const U = createLights(), look = createLook(sun, U), shapes = forge(), shell = shapes.m0.map(([kind, geo]) => [kind, geo.clone().translate(-RACK[0][0], -RACK[0][1], -RACK[0][2])]), CASES = 44, glow = createGlow(), G = glow.G, wave = createWave(G);
  // one gun for each look, built from the same named groups, so that both move alike
  const assemble = (home, make) => { const sword = new THREE.Group(), body = new THREE.Group(), groups = {}; for (const name of Object.keys(shapes)) { groups[name] = new THREE.Group(); groups[name].userData.piece = true; make(name, groups[name]); for (const m of groups[name].children) m.matrixAutoUpdate = false; } for (const name of Object.keys(shapes)) (groups[PARENT[name]] || body).add(groups[name]); sword.add(body); home.add(sword); return { sword, body, groups }; };
  const solid = (m) => { m.castShadow = m.receiveShadow = true; m.frustumCulled = false; return m; };
  const { sword, body, groups } = assemble(scene, (name, g) => { for (const [kind, geo] of shapes[name]) g.add(solid(new THREE.Mesh(geo, look.kinds[kind]))); });
  const cases = shell.map(([kind, geo]) => { const m = solid(new THREE.InstancedMesh(geo, look.kinds[kind], CASES)); m.instanceMatrix.setUsage(THREE.DynamicDrawUsage); scene.add(m); return m; });
  const toon = createToon(U, softly, assemble, shapes, shell, CASES), others = [toon], all = [{ sword, body, groups, cases }, toon];
  toon.scene.add(glow.set(null, false));
  // the small ones: all parts of one kind in one piece
  const small = {}; for (const [name, list] of Object.entries(shapes)) if (!/^(gear|seat)$/.test(name)) for (const [kind, geo] of list) (small[kind] ||= []).push(geo); const smallGeo = Object.entries(small).map(([kind, list]) => [kind, mergeGeometries(list)]);
  const mates = MATES.map((o) => ({ ...o, pos: V(), fire: createFlames(MATEFIRE), jets: [look, toon].map((l, n) => { const g = new THREE.Group(); for (const [kind, geo] of smallGeo) { g.add(solid(new THREE.Mesh(geo, n ? toon.kindOf(kind) : look.kinds[kind]))); } g.scale.setScalar(o.size); (n ? toon.scene : scene).add(g); return g; }) }));
  for (const m of mates) m.fires = [look.kinds.flame, toon.kindOf('flame')].map((k, n) => { const g = new THREE.Mesh(m.fire.geo, k); g.frustumCulled = false; (n ? toon.scene : scene).add(g); return g; });
  const flames = createFlames(FIRE), fires = [look.kinds.flame, toon.kindOf('flame')].map((m, i) => { const g = new THREE.Mesh(flames.geo, m); g.frustumCulled = false; (i ? toon.scene : scene).add(g); return g; });
  
  const lights3 = new THREE.Scene(), layer = { G, scene: lights3, fill(hide) { lights3.add(glow.set(hide)); } };

  // ---- what it wears. Each: wanted or not, and how far it has come
  const on = Object.fromEntries(KIT.map((k) => [k.id, { want: false, u: 0 }])), here = (id) => ease(on[id].u); let kit = null;
  const sound = createSound('stormwing-sound'), say = (name, ...rest) => { if (!held && !still && warm <= 0) sound.play(name, ...rest); };
  const fit = (id, want, now = still) => { if (!now && want !== on[id].want) say(want ? 'come' : 'off'); on[id].want = want; if (now) on[id].u = want ? 1 : 0; kit?.show(id, want); };
  const kick = { a: 0, v: 0, back: 0, w: 0, up: 0, l: 0 }, wink = { t: 9, at: V(), on: 'hull' }, spark = (on, x, y, z) => { wink.t = 0; wink.on = on; wink.at.set(x, y, z); }; // the gun gives way to a shot, and a little when a part snaps in
  const about = (g, z, p) => { const c = Math.cos(z), s = Math.sin(z); g.rotation.z = z; g.position.x += p.x - (p.x * c - p.y * s); g.position.y += p.y - (p.x * s + p.y * c); };
  let warm = 3; // the first pictures, not yet seen, show every part, so that nothing has to be prepared when it is first used
  function dress(dt) {
    warm--;
    for (const k of KIT) {
      const s = on[k.id], was = s.u; s.u = s.want ? Math.min(1, s.u + dt / COMES) : Math.max(0, s.u - dt / GOES); if (k.id === 'fire') { if (s.want && !was && s.u) { flames.burst(1.2); say('blaze'); } continue; } 
      if (s.want && was < 0.985 && s.u >= 0.985 && dt) { kick.v += 0.6; kick.l += 1.1; spark('hull', ...k.spot); say(k.id === 'rack' || k.id === 'gear' ? 'magIn' : 'fit'); }
      const g0 = gap(s.u), size = Math.max(0.01, smooth(0, 0.5, s.u)); for (const o of all) k.groups.forEach((n) => { const g = o.groups[n], c = (k.tips && (k.tips[n] || k.tips[+n[1]])) || k.tip; g.visible = s.u > 0.02 || warm > 0; g.scale.setScalar(size); g.position.set(k.far[0] * g0 + c[0] * (1 - size), k.far[1] * g0 + c[1] * (1 - size), c[2] * (1 - size)); });
    }
  }
  // ---- a cut: it is drawn back, whips round and comes home; its point leaves an arc of fire that opens, flies on and breaks up
  const puffs = [], A = V(), B = V(), C = V(), Q = new THREE.Quaternion(), Q2 = new THREE.Quaternion(), DIR = V();
  const world = (out, x, y, z) => others[0].body.localToWorld(out.set(x, y, z)), heading = (out, x, y, z) => out.set(x, y, z).applyQuaternion(sword.quaternion); // the true place, not the one on the grid of the art pixels
  // ---- a volley: two missiles from the big jet and one from each small one. They fly on curved ways of their own, and each way is a formula, so the trail is only the same formula a little earlier. A roll goes once round the nose
  const cutting = { t: 9, n: 0 }, flown = RACK.map(() => 9), flying = [], roll3 = { t: 9, way: 1 }, ROLL = 1.25, LIT = 0.12, AWAY = 1.15; let guns = 0, wide = 0, joined = 0;
  const rolled = (t) => (t <= 0 || t >= ROLL ? 0 : roll3.way * TAU * ease(t / ROLL)); bank.at = (ago) => { const now = rolled(roll3.t), t = roll3.t - ago; return (t <= 0 ? 0 : rolled(t) || (t >= ROLL ? roll3.way * TAU : 0)) - (now || (roll3.t >= ROLL ? roll3.way * TAU : 0)); };
  const spray = { by: null, wait: 0, next: 0 }, feeds = () => !apart.want && apart.p === 0 && !still && on.rack.want;
  const barrel = () => { if (apart.p > 0) return takeApart(false); if (roll3.t < ROLL || still) return; roll3.t = 0; roll3.way = -roll3.way; if (on.fire.want) { flames.burst(1.1); for (const m of mates) m.fire.burst(0.8); } say('roll'); };
  const launch = (matrix, x, y, z, size, side) => { if (flying.length >= CASES) flying.shift(); flying.push({ t: 0, size, side, from: V(x, y, z).applyMatrix4(matrix), quat: new THREE.Quaternion().setFromRotationMatrix(new THREE.Matrix4().extractRotation(matrix)), swing: rand(0.35, 1.1), lift: rand(-0.7, 0.9), beat: rand(3.5, 6), phase: rand(0, TAU) }); };
  function fire() {
    if (apart.p > 0) return takeApart(false); if (!on.rack.want) return fit('rack', true); if (cutting.t < 0.1 || !post || on.rack.u < 1) return; cutting.t = 0; const pair = (cutting.n++ % 3) * 2;
    for (const i of [pair, pair + 1]) { flown[i] = 0; launch(toon.body.matrixWorld, ...RACK[i], 1, Math.sign(RACK[i][2])); }
    if (joined > 0.8) for (const m of mates) { const [x, y, z] = RACK[(cutting.n % 3) * 2 + (cutting.n % 2)]; launch(m.jets[1].matrixWorld, x, y, z, m.size * 1.15, m.s); }
    kick.w += 0.7; kick.v += cutting.n % 2 ? 0.35 : -0.35; G.muzzle.value.copy(world(A, 1, -0.4, 0)); wave.fire(0.35); say('launch', { gain: 0.5, choke: true, pan: cutting.n % 2 ? 0.35 : -0.35 });
  }
  // burning lights thrown out to both sides, like wings of fire
  const flares = () => {
    if (apart.p > 0) return takeApart(false); if (still) return; say('flare'); const throwOut = (matrix, size, many) => { DIR.set(1, 0, 0).transformDirection(matrix); for (const s of [1, -1]) for (let i = 0; i < many; i++) { const k = (i + 0.5) / many, v = V(-3 - 7 * k, 7.5 - 9 * k + rand(-0.4, 0.4), (6 + 9 * Math.sin(k * 2.6)) * s).multiplyScalar(size).applyQuaternion(pose); puffs.push({ p: V(-2.4, -0.3, 0.9 * s).applyMatrix4(matrix), v, age: -k * 0.35, life: rand(1.1, 1.8), size: 0.13 * size ** 0.5, seed: 0, flare: true }); } };
    throwOut(toon.body.matrixWorld, 1, 14); if (joined > 0.8) for (const m of mates) throwOut(m.jets[1].matrixWorld, 0.55, 6);
  };
  const way = (o, t, out) => { const q = Math.max(0, t - LIT), go = 4 * q + 25 * q * q, w = smooth(0, 0.5, q); return out.set(go, -0.45 * smooth(0, LIT, t) + (Math.sin(q * o.beat + o.phase) - Math.sin(o.phase)) * 0.5 * w + o.lift * q * 1.6, o.side * o.swing * q * 2.2 + Math.cos(q * o.beat + o.phase) * 0.45 * w).multiplyScalar(0.55 + 0.45 * o.size).applyQuaternion(o.quat).add(o.from); };
  const M4 = new THREE.Matrix4(), SC = V();
  function shoot(dt) {
    if (spray.by && !feeds()) spray.by = null; if (spray.by && (spray.wait -= dt) <= 0) { fire(); spray.wait = 0.15; }
    cutting.t += dt; roll3.t += dt; guns += ((spray.by || cutting.t < 0.25 ? 1 : 0) - guns) * (1 - Math.exp(-dt * 14)); if (guns < 0.02) guns = 0;
    if (dt) { const n = Math.ceil(dt / 0.004), h = dt / n; for (let i = 0; i < n; i++) { kick.v += (-90 * kick.a - 11 * kick.v) * h; kick.a += kick.v * h; kick.w += (-170 * kick.back - 19 * kick.w) * h; kick.back += kick.w * h; kick.l += (-210 * kick.up - 17 * kick.l) * h; kick.up += kick.l * h; } }
    flown.forEach((was, i) => { const t = (flown[i] += dt); if (t > 0.6) return; const k = smooth(0.32, 0.6, t); for (const o of all) { const g = o.groups[`m${i}`]; g.visible = k > 0 || warm > 0; g.position.y -= 0.7 * (1 - k); } }); // the next one comes up into the empty place
    for (let i = flying.length - 1; i >= 0; i--) if ((flying[i].t += dt) > AWAY) flying.splice(i, 1);
    all.forEach((o, n) => { for (const mesh of o.cases) { for (let i = 0; i < CASES; i++) { const f = flying[i]; if (!f) { mesh.setMatrixAt(i, M4.makeScale(0, 0, 0)); continue; } way(f, f.t, A); way(f, f.t + 0.02, B).sub(A); if (f.t < LIT) Q.copy(f.quat); else Q.setFromUnitVectors(X, B.normalize()); if (!n) A.add(G.shift.value); mesh.setMatrixAt(i, M4.compose(A, Q, SC.setScalar(f.size))); } mesh.count = warm > 0 ? CASES : Math.max(1, flying.length); mesh.instanceMatrix.needsUpdate = true; } });
    for (const f of flying) if (f.t > LIT) { // its flame, and the square pixels it leaves behind
      B.set(-1.05 * f.size, 0, 0).applyQuaternion(f.quat); glow.puff(way(f, f.t, A).add(B), 0.5 * f.size, 0, 3, 4, 1.2);
      for (let j = 0; j < 17; j++) { const back = 0.008 + j * 0.017, t = f.t - back; if (t < LIT) break; const k = j / 17, h = Math.sin(f.phase * 91 + Math.floor(t * 60) * 12.9) * 0.5; way(f, t, A).add(B); A.x += h * 0.14 * k; A.y += Math.cos(h * 40) * 0.12 * k; glow.puff(A, (0.12 - 0.07 * k + 0.03 * h) * (0.4 + 0.6 * f.size), k * 0.95, 0, 6, 1 - k * 0.7); }
    }
    if (guns > 0.3) { glow.puff(world(A, 6.1, -0.42, 0), 0.6 + 0.25 * Math.sin(time * 90), 0, 3, 4, 0.9 * guns); }
    G.flash.value = 0; look.U.flash.value = 0;
    if (puffs.length > 260) puffs.splice(0, puffs.length - 260);
    for (let i = puffs.length - 1; i >= 0; i--) {
      const p = puffs[i]; p.age += dt; if (p.age < 0) continue; const k = p.age / p.life; if (k >= 1) { puffs.splice(i, 1); continue; }
      if (p.flare) { p.v.multiplyScalar(Math.exp(-dt * 1.1)); p.v.y -= dt * 1.7; p.p.addScaledVector(p.v, dt); const e = (1 - k * k) * (0.8 + 0.2 * Math.sin(p.age * 60 + i)); glow.puff(p.p, p.size * 4, 0, 3, 4, 0.42 * e); glow.puff(p.p, p.size * (1 - 0.4 * k), 0, 0, 6, 1); for (let j = 1; j < 13; j++) { const b = j * 0.035; if (p.age < b) break; A.copy(p.p).addScaledVector(p.v, -b); A.y -= 0.85 * b * b; glow.puff(A, p.size * (0.85 - j * 0.055), j / 13, 0, 6, 1 - j / 15); } continue; }
      p.v.multiplyScalar(Math.exp(-dt * 1.2)); if (p.ember && !p.jet) p.v.x += Math.sin(p.age * 17 + p.life * 40) * dt * 5; p.p.addScaledVector(p.v, dt); glow.puff(p.p, p.size * (1 - k * 0.6), k, p.seed, p.chip ? 6 : p.ember === true ? 2 : 1, 1 - k * k);
    }
  }
  // the small ones keep their place, each with a little life of its own; they come from behind, and give way when something is looked at closely or taken apart
  function escort(dt, t, mainRoll) {
    const jump = held || !dt, e = (k) => (jump ? 1 : 1 - Math.exp(-dt * k)); joined += ((on.mates.want ? 1 : 0) - joined) * e(2.4); wide += ((view >= 0 || apart.want ? 1 : 0) - wide) * e(3.2); mates.forEach((m, i) => {
      const seen = joined > 0.01 || warm > 0, far = (1 - joined) ** 1.3; m.pos.set(m.at.x - far * 26 - wide * 9 + Math.sin(t * 0.8 + i * 2.1) * 0.22, m.at.y + Math.sin(t * 1.15 + i * 2.6) * 0.16 - far * 2, m.at.z * (1 + wide * 1.5 + far * 0.5) + Math.sin(t * 0.7 + i) * 0.12).sub(C.set(0.6, 0.1, 0)).applyQuaternion(pose).add(toon.sword.position);
      m.jets.forEach((g, n) => { g.visible = seen; g.position.copy(m.pos); if (!n) g.position.add(G.shift.value); g.quaternion.copy(pose).multiply(Q.setFromAxisAngle(X, mainRoll + Math.sin(t * 1.3 + i * 3) * 0.07 + m.s * far * 0.8)); g.updateMatrixWorld(true); }); m.seen = seen;
    });
  }
  // ---- taken apart and put together again, one after the other
  const apart = { want: false, p: 0, u: 0 }; let whole = false;
  const takeApart = (want) => { if (want === apart.want) return; apart.want = want; kit?.press('apart', want); if (want && tZoom > 1.05) { leave(1.3); tZoom = 1; tPan.set(0, 0); view = -1; undo?.mark(-1); } if (still) apart.p = want ? 1 : 0; };
  function spread(dt, t) {
    const was = apart.p; apart.p = clamp(apart.p + (apart.want ? dt : -dt) / WHOLE); apart.u = ease(clamp(apart.p * 1.9)); /* the view makes room before the pieces arrive */ if (was > 0 && !apart.p && dt) { kick.v += 1.2; kick.l += 1.8; say('fit'); spark('hull', 1.2, 0.9, 0); }
    const open = apart.p > 0 || warm > 0; if (!open && !was && whole) return; whole = !open; // nothing to add to where they are
    APART.forEach(({ name, x, y, z, wait, from, face, small }, i) => {
      if (INSIDE.test(name)) { for (const o of all) o.groups[name].visible = open; if (!open) return; }
      const s = clamp((apart.p * WHOLE - wait) / ONE), q = s - 1, k = s ? 1 + 2.1 * q * q * q + 1.1 * q * q : 0, old = clamp((was * WHOLE - wait) / ONE), [fx, fy] = from || [0, 0], float = still ? 0 : Math.sin(t * 1.2 + i * 1.9) * s * 0.035; // bursts out of its place, goes a little too far and settles
      const kin = on[KIN[name]]; if (!held && !old !== !s && (!kin || kin.want)) sound.tick(s ? 'part' : 'home', 1 - small); // only of what is on
      for (const o of all) { const g = o.groups[name]; if (!DRIVEN.has(name)) g.position.set(0, 0, 0); if (from) { g.visible = s > 0 || warm > 0; g.rotation.set(0, 0, s * (1.2 + i) + t * 0.4 * s); g.scale.setScalar(1 + 0.6 * s); } g.position.x += fx + (x - fx) * k; g.position.y += fy + (y - fy) * k + float; g.position.z += z * k; if (face) g.rotation.y = 1.25 * clamp(k); /* the guard shows its face */ }
    });
  }
  // the afterburner: it dies down when the jet is taken apart, flares up in a roll, and throws square pixels behind it
  const spin3 = V(), mid = V(); let nextSpark = 0;
  const burn = (dt) => {
    const much = ease(on.fire.u) * (1 - apart.u); spin3.lerp(turn, dt ? 1 - Math.exp(-dt * 6) : 1); if (free) spin3.y += (TURN * 1.2 - spin3.y) * 0.3; const rolling = roll3.t < ROLL + 0.5 ? 1 : 0.5; U.burn.value = flames.step(dt, toon.body.matrixWorld, mid.copy(toon.sword.position), spin3, { jet: much, guns, tips: (1 - apart.u) * rolling }); for (const m of mates) { m.fire.step(dt, m.jets[1].matrixWorld, mid.copy(m.pos), A.set(0, 0, 0), { jet: ease(on.fire.u), tips: rolling }, m.size); m.fires[0].position.copy(G.shift.value); for (const g of m.fires) g.visible = m.seen; } fires[0].position.copy(G.shift.value); for (const f of fires) f.visible = apart.u < 0.99 || warm > 0;
    if (much > 0.5 && !still && (nextSpark -= dt * (1 + flames.surge * 3)) <= 0) { nextSpark = 0.022; const s = Math.random() < 0.5 ? 1 : -1; heading(DIR, -1, 0, 0); puffs.push({ p: world(V(), NOZZLE[0] - rand(1.5, 5), rand(-0.3, 0.4), NOZZLE[2] * s + rand(-0.3, 0.3)), v: DIR.clone().multiplyScalar(rand(4, 8)).add(V(rand(-0.6, 0.6), rand(-0.5, 0.7), rand(-0.5, 0.5))), age: 0, life: rand(0.4, 1.1), size: rand(0.03, 0.085), seed: 0, spark: true, ember: 1, jet: true, chip: true }); }
  };
  // the light of the engines, and the lamps at the wing tips
  function halos() { const k = ease(on.fire.u) * (1 - apart.u), beat = time % 1.4 < 0.12 ? 1 : 0; for (const s of [1, -1]) { glow.puff(world(A, NOZZLE[0] - 0.3, NOZZLE[1], NOZZLE[2] * s), 1.5 + flames.surge * 0.5, 0, 3, 4, 0.75 * k); for (const m of mates) if (m.seen) glow.puff(A.set(NOZZLE[0] - 0.3, 0, NOZZLE[2] * s).applyMatrix4(m.jets[1].matrixWorld), 0.8, 0, 3, 4, 0.6 * ease(on.fire.u)); if (apart.p === 0) glow.puff(world(A, -1.0, 0.08, 4.95 * s), 0.3, 0, 3, 4, beat); } glow.end(); }
  // where the muzzle is, and what of the wall is seen
  function shineOn(t) {
    heading(DIR, 1, 0, 0); world(A, MUZZLE, BORE, 0); G.muzzle.value.copy(A); G.ahead.value.copy(DIR); G.time.value = still ? 20 : t;
    G.shift.value.set(sword.position.x - toon.sword.position.x, sword.position.y - toon.sword.position.y, 0); G.unit.value = unit; toon.line.value = clamp(0.0085 * fitH / 8.4 / (zoom * room) ** 0.75 * 2, 0.004, 0.03);
    const wide = (2 * Math.tan((LENS * Math.PI) / 360) * (camera.position.z - WALL_Z)) / camera.zoom; post.U.window.value.set(camera.position.x, camera.position.y, wide * camera.aspect, wide);
  }

  // ---- hand
  const rest = new THREE.Quaternion(), pose = new THREE.Quaternion(), goal = new THREE.Quaternion(), aim = new THREE.Quaternion(), turn = V(), pan = new THREE.Vector2(), tPan = new THREE.Vector2(), fingers = new Map(), X = V(1), Y = V(0, 1), Z = V(0, 0, 1);
  let zoom = 1, tZoom = 1, free = !still, roll = START, clock = 9, lift = 0, room = 1, hold = 'home', view = -1, trip = null, pinch = null, w = 1, h = 1, unit = 0.01, fitH = VIEW, tap = null;
  const spin = (r) => Q.setFromAxisAngle(Y, r - Math.sin(r * 2) * 0.3 - 0.62 * Math.cos(r)); // lingers where it is seen from the front and the side, to the left and to the right
  const lay = () => { const a = innerWidth / innerHeight; rest.setFromAxisAngle(X, 0.52); fitH = Math.max(VIEW, LENGTH / a); };
  const push = (dx, dy) => { goal.premultiply(Q.setFromAxisAngle(Y, dx)).premultiply(Q.setFromAxisAngle(X, dy)).normalize(); }; // turns freely, the way the hand goes
  const point = (x, y) => [((x / innerWidth) * 2 - 1) * (fitH / 2) * (innerWidth / innerHeight), (1 - (y / innerHeight) * 2) * (fitH / 2)];
  const zoomBy = (k, x, y) => { settle(); const was = tZoom; tZoom = clamp(tZoom * k, 0.7, 7 / room); const [a, b] = point(x, y), e = (1 / tZoom - 1 / was) / room; if (tZoom > 1) { tPan.x += a * e; tPan.y += b * e; } if (tZoom <= 1) tPan.set(0, 0); else if (k < 1) tPan.multiplyScalar(clamp((tZoom - 1) / Math.max(was - 1, 1e-3))); tPan.clampScalar(-8, 8); };
  // A trip to another view: turn, size and place set off and arrive together, softly, and a long way leads a little further out
  const leave = (time) => { trip = still ? null : { u: 0, time, pose: pose.clone(), far: 1 / zoom, pan: pan.clone(), speed: 0 }; turn.set(0, 0, 0); };
  const travel = (dt, target) => { const o = trip; o.u = Math.min(1, o.u + dt / o.time); const u = o.u, k = ease(u); o.speed = 16 * u * u * (1 - u) ** 2; pose.slerpQuaternions(o.pose, target, k); zoom = 1 / (o.far + (1 / tZoom - o.far) * k + Math.sin(Math.PI * k) * Math.min(0.3, (o.pan.distanceTo(tPan) * room * 0.3) / fitH)); pan.lerpVectors(o.pan, tPan, k); if (u === 1) trip = null; };
  const settle = () => { view = -1; undo?.mark(-1); if (!trip) return; trip = null; tZoom = zoom; tPan.copy(pan); if (!free) goal.copy(pose); }; // a hand on the gun ends it where it is
  const grab = () => { settle(); free = false; goal.copy(pose); };
  // The gun has weight: a spring without overshoot pulls it after the hand, and when let go it keeps the speed it had, slowly runs out and stops softly.
  const PULL = { hand: 10, step: 6, home: 3.4 }, AX = V(), DQ = new THREE.Quaternion();
  const steer = (dt, target) => {
    const n = Math.max(1, Math.ceil(dt / 0.004)), h = dt / n, k = PULL[hold];
    for (let i = 0; i < n; i++) {
      if (k) { DQ.copy(pose).invert().premultiply(target); if (DQ.w < 0) DQ.set(-DQ.x, -DQ.y, -DQ.z, -DQ.w); AX.set(DQ.x, DQ.y, DQ.z); const l = AX.length(), an = 2 * Math.atan2(l, DQ.w); if (l > 1e-7) AX.multiplyScalar(an / l); turn.addScaledVector(AX, k * k * h).multiplyScalar(1 / (1 + 2 * k * h)); }
      else turn.multiplyScalar(Math.exp(-h * 2.2));
      const v = turn.length(); if (v > 1e-5) pose.premultiply(DQ.setFromAxisAngle(AX.copy(turn).divideScalar(v), v * h)).normalize();
    }
  };
  // a press that does not move is a shot and leaves the gun as it lies; the hand takes hold as soon as it moves
  const down = (e) => { if (e.button > 2) return; show.t = -1; if (spray.by === 'show') spray.by = null; cv.setPointerCapture(e.pointerId); fingers.set(e.pointerId, { x: e.clientX, y: e.clientY, b: e.button }); pinch = null; tap = fingers.size === 1 && !e.button ? { x: e.clientX, y: e.clientY } : null; if (tap && feeds()) Object.assign(spray, { by: 'hand', wait: 0.17, next: 0 }); if (!tap) { grab(); hold = 'hand'; cv.classList.add('dragging'); } };
  const moveTo = (e) => {
    const f = fingers.get(e.pointerId); if (!f) return; if (tap) { if (Math.hypot(e.clientX - tap.x, e.clientY - tap.y) < 5) return; tap = null; if (spray.by === 'hand' && spray.wait > 0) spray.by = null; /* moved before it began: it only turns */ grab(); hold = 'hand'; cv.classList.add('dragging'); }
    const dx = e.clientX - f.x, dy = e.clientY - f.y; f.x = e.clientX; f.y = e.clientY; const u = fitH / innerHeight / tZoom / room;
    if (fingers.size === 2) { const [a, b] = [...fingers.values()], d = Math.hypot(a.x - b.x, a.y - b.y), mx = (a.x + b.x) / 2, my = (a.y + b.y) / 2; if (pinch) { zoomBy(d / pinch.d, mx, my); if (tZoom > 1) { tPan.x += (mx - pinch.x) * u; tPan.y -= (my - pinch.y) * u; } } pinch = { d, x: mx, y: my }; return; }
    if (f.b) { settle(); tPan.x += dx * u; tPan.y -= dy * u; tPan.clampScalar(-8, 8); return; } // right or middle button shifts it
    const k = 2.4 / Math.min(innerWidth, innerHeight) / Math.max(1, tZoom ** 0.5), wide = clamp(innerWidth / innerHeight, 1, 1.8); push(dx * k, dy * k * wide); // the same share of the window turns it equally far both ways
  };
  const up = (e) => { if (!fingers.delete(e.pointerId)) return; pinch = null; const sprayed = spray.by === 'hand' && spray.wait <= 0; if (spray.by === 'hand' && !fingers.size) spray.by = null; if (tap) { tap = null; if (e.type === 'pointerup' && !sprayed) fire(); return; } if (!fingers.size) { hold = 'glide'; turn.clampLength(0, 2.6); cv.classList.remove('dragging'); } };
  const home = () => { settle(); undo?.mark(0); hold = 'home'; tZoom = 1; tPan.set(0, 0); roll = 0.6; free = !still; goal.copy(rest); };
  const hush = () => { sound.set(!sound.on); kit?.press('sound', sound.on); };
  const again = () => { takeApart(false); home(); leave(0.95); roll = START; view = -1; undo?.mark(0); say('turn'); }; // place, turn and size glide back together, by the shortest way and without a show; the great light comes soon after
  // Views chosen beforehand. turn: to the side, tipped, leaning; at: the place that comes to the middle; span: how many units are seen round it
  const SHOTS = [
    { name: 'Cockpit', icon: 'canopy', turn: [-0.75, 0.42, 0.04], at: () => [3.6, 0.45, 0], span: 4.6 },
    { name: 'Wing', icon: 'casket', turn: [0.1, 0.95, 0], at: () => [-0.9, 0.1, 2.75], span: 5.8 },
    { name: 'Engines', icon: 'nozzle', turn: [1.0, 0.34, 0], at: () => [-5.6, 0.5, 0], span: 6.2 },
    { name: 'Missiles', icon: 'missile', turn: [-0.62, -0.12, 0.02], at: () => [-0.6, -0.3, 3.4], span: 4.8 },
  ];
  const centre = V(1.2, 0.3, 0), frameShot = ({ turn: [side, tip, lean], at, span }) => {
    free = false; hold = 'home'; goal.setFromAxisAngle(X, tip).multiply(Q.setFromAxisAngle(Y, side)).multiply(Q.setFromAxisAngle(Z, lean));
    tZoom = clamp(Math.min(fitH, fitH * (innerWidth / innerHeight)) / room / span, 0.7, 7 / room); A.set(...at()).sub(middle(C)).applyQuaternion(goal); tPan.set(-A.x, -A.y - lift);
  };
  const go = (n) => { leave(0.6); view = n; undo?.mark(n + 1); frameShot(SHOTS[n]); say('turn'); if (!still) clock = ROUND - 0.35; }; // the great light runs as it arrives
  cv.addEventListener('pointerdown', down); cv.addEventListener('pointermove', moveTo); cv.addEventListener('pointerup', up); cv.addEventListener('pointercancel', up); cv.addEventListener('contextmenu', (e) => e.preventDefault());
  cv.addEventListener('wheel', (e) => { e.preventDefault(); zoomBy(Math.exp(-e.deltaY * (e.deltaMode ? 0.036 : 0.0013)), e.clientX, e.clientY); }, { passive: false });
  const letGo = (e) => { if (spray.by && (e.type === 'blur' || (e.key === ' ' && spray.by === 'key'))) spray.by = null; }, bye = () => { stopped = true; renderer.setAnimationLoop(null); renderer.backend.device?.destroy(); }; // bye: a page that goes gives the graphics card back at once
  const key = (e) => {
    if (e.ctrlKey || e.metaKey || e.altKey) return; const k = e.key.toLowerCase(), part = KIT.find((p) => p.key === k);
    if (k === ' ') { if (e.target?.tagName === 'BUTTON' && e.target.matches(':focus-visible')) return; e.preventDefault(); if (e.repeat) return; fire(); if (feeds()) Object.assign(spray, { by: 'key', wait: 0.17, next: 0 }); return; } if (e.repeat && k.length === 1) return;
    if (k === 'r') return barrel(); if (k === 'e') return flares(); if (k === 'p') return perform(); if (k === '0' || k === 'home') return again(); if (k === 'd') return takeApart(!apart.want); if (k === 'v') return hush(); if (k === 't') return dots.next(); if (part) return fit(part.id, !on[part.id].want); if (SHOTS[+k - 1]) return go(+k - 1);
    const s = { arrowleft: [-0.22, 0], arrowright: [0.22, 0], arrowup: [0, -0.22], arrowdown: [0, 0.22] }[k]; if (s) { e.preventDefault(); if (hold !== 'step') grab(); hold = 'step'; push(...s); }
  };

  // ---- lights on the metal. They start slowly and shoot away; the faster one is, the longer its tail.
  const dash = (u, c, from, time, a, b, power, tail = 0.09) => { const x = (c - from) / time; if (x < 0 || x > 1) return u.value.set(-99, 1, 0); const speed = ((b - a) * power * x ** (power - 1)) / time; return u.value.set(a + (b - a) * x ** power, 0.35 + speed * tail, smooth(0, 0.1, x)); };
  const lights = (c) => {
    dash(U.sweep, c, 0, 1.75, -9 - 3 * apart.u, 13 + 4 * apart.u, 2); dash(U.edge, c, 6.9, 1.4, -8, 9, 2, 0.12);
  };
  const flare = (c, from, time) => { const x = (c - from) / time; return x < 0 || x > 1 ? 0 : x < 0.22 ? smooth(0, 0.22, x) : (1 - (x - 0.22) / 0.78) ** 1.6; }; // bursts out, dies away
  const star = (i, p, size, holder = 'guard') => { if (size < 0.5) return post.U.stars.array[i].set(-99, -99, 0, 0); groups[holder].localToWorld(p).project(camera); post.U.stars.array[i].set((p.x * 0.5 + 0.5) * w, (0.5 - p.y * 0.5) * h, Math.round(size), 30 + size * 3); };
  const stars = (c) => {
    const big = clamp(zoom * room, 1, 2.2) * (h / 540);
    star(0, A.set(7.7, -0.16, 0), (flare(c, 1.5, 0.95) * 13 + flare(c, 8, 0.8) * 9) * big, 'nose'); // each star sits on its part and goes where that goes
    star(1, A.set(3.2, 1.1, 0.12), (flare(c, 1.0, 0.8) * 9 + flare(c, 7.6, 0.8) * 7) * big, 'canopy');
    star(2, A.set(-4.6, 2.8, 1.95), (flare(c, 0.45, 0.8) * 10 + flare(c, 9.9, 0.9) * 8) * big, 'finR');
    star(3, wink.at.y === 9 ? A.set(0, 0, 0) : A.copy(wink.at), flare(wink.t, 0, 0.5) * 11 * big, wink.on); // a part has snapped in
  };

  // ---- picture
  let lean = 0, firm = 0, place = [0, 0], post = null, stopped = false, time = still ? 3 : 0, last = 0, fresh = true, held = false;
  function resize(fixed = null) {
    const dpr = fixed ? 1 : window.devicePixelRatio || 1, W = fixed || Math.max(1, Math.round(innerWidth * dpr)), H = fixed || Math.max(1, Math.round(innerHeight * dpr)), px = fixed ? 1 : Math.max(1, Math.min(Math.round(PIXEL * dpr), Math.floor(Math.min(W * 1.15, H) / 300)));
    w = Math.ceil(W / px); h = Math.ceil(H / px); renderer.setPixelRatio(1); renderer.setSize(w * px, h * px, false); cv.style.width = `${(w * px) / dpr}px`; cv.style.height = `${(h * px) / dpr}px`; const was = rest.clone(); lay(); if (free || goal.angleTo(was) < 1e-4) goal.copy(rest); if (view >= 0) frameShot(SHOTS[view]);
    camera.aspect = w / h; camera.userData.far = fitH / 2 / Math.tan((LENS * Math.PI) / 360); post.size(w, h, px); post.backdrop(paintBackdrop(w, h, THEMES[dye.to].wall));
  }
  // ---- the looks. A line of light runs from the back to the muzzle and leaves another one behind it.
  const CHANGE = 1.1; let since = CHANGE;
  // Another colour: the old coat burns off, see spill.js, while the wall fades over. One asked for during a change waits for it, and the change hurries
  const dye = { to: 0, k: 1, next: null, end: 9 }, ROOT = document.documentElement.style, UI = ['--mark-is', '--rim-is', '--lit-is'], SPREAD = 0.8, FROM = -0.7;
  const air = [V(), V(), V()], hexed = (h) => { const c = new THREE.Color(h); return [c.r, c.g, c.b]; }, hue = V(...THEMES[0].aura), colour = (n, now = false) => {
    const t = THEMES[n], at = now || still, was = THEMES[dye.to]; t.ui.forEach((c, i) => ROOT.setProperty(UI[i], c)); if (dye.k < 1 && !at) { dye.next = n; return; } dye.next = null; if (n === dye.to && !at) return;
    dye.was = was; dye.to = n; dye.k = at ? 1 : 0; post.backdrop(paintBackdrop(w, h, t.wall), !at); post.dye(t.ramps);

    SPILL.film.value.set(at ? (t.film ? 1 : 0) : SPILL.film.value.y, t.film ? 1 : 0); SPILL.rayWas.value.copy(SPILL.ray.value); SPILL.ray.value.set(...t.ray); hue.set(...(t.aura || THEMES[0].aura)); air.forEach((v, i) => v.set(...hexed(t.wall.cloud[i]))); if (at) { AURA.value.copy(hue); air.forEach((v, i) => post.U.air[i].value.copy(v)); } const g = new THREE.Color(t.burn || t.dot); SPILL.glow.value.set(g.r, g.g, g.b); SPILL.reach.value = at ? REST : FROM; SPILL.wall.value = at ? 1 : 0; if (!at) { SPILL.seed.value = rand(0, 50); dye.end = apart.p > 0.05 ? 13 : 9; say('come'); }
  };
  // embers fly off where the fire stands: places on the slide, the frame and the grip, tried at random
  const embers = (r, dt) => { if (apart.p > 0.05) return; for (let i = 0; i < dt * 900; i++) { const part = Math.random(), x = rand(-6, 6.6), y = rand(-0.4, 0.8); if (Math.abs(reached(x, y) - r) > 0.45 || Math.random() < 0.55) continue; puffs.push({ p: world(V(), x, y, part < 0.5 ? rand(-0.6, 0.6) : rand(-4, 4) * (x < 0.5 && x > -3)), v: V(rand(-1.2, 1.2) + (x - 0.35) * 0.4, rand(0.6, 3.2), rand(-1, 1.5)), age: 0, life: rand(0.3, 0.85), size: rand(0.02, 0.05), seed: 0, spark: true, ember: true }); } };
  const spill = (dt) => {
    AURA.value.lerp(hue, 1 - Math.exp(-dt * 6)); air.forEach((v, i) => post.U.air[i].value.lerp(v, 1 - Math.exp(-dt * 6)));
    if (dye.k >= 1) return; const t = THEMES[dye.to]; dye.k = Math.min(1, dye.k + (dt / SPREAD) * (dye.next === null ? 1 : 2.5)); const r = FROM + (dye.end - FROM) * (0.7 * dye.k + 0.3 * dye.k * dye.k); embers(r, dt); SPILL.reach.value = dye.k === 1 ? REST : r; SPILL.wall.value = smooth(0, 1, dye.k);
    if (dye.k === 1) { if (dye.next !== null) colour(dye.next); }
  };
  const style = (to, now = false) => { const L = post.U.look.value; if (to === L.y && !now) return; L.x = now ? to : L.y; L.y = to; since = now || still ? CHANGE : 0; };
  function change(dt) {
    since = Math.min(CHANGE, since + dt); const k = since / CHANGE, L = post.U.look.value, at = (x) => { body.localToWorld(A.set(x, 0.4, 0)).project(camera); return [(A.x * 0.5 + 0.5) * w, (0.5 - A.y * 0.5) * h]; }, [x0, y0] = at(BACK - 0.3), [x1, y1] = at(MUZZLE + 0.3);
    if (k >= 1) L.x = L.y; L.z = k >= 1 ? 9 : -0.12 + 1.3 * k * k * (3 - 2 * k); post.U.axis.value.set(x0, y0, x1 - x0, y1 - y0); post.seen.forEach((_, n) => { post.seen[n] = L.x === n || L.y === n; });
  }
  const middle = (out) => out.set((BACK + MUZZLE) / 2 + 0.9 * apart.u, 0.1 + 0.3 * apart.u, 0); // turns round the middle of what is there
  let knob = null, dots = null, undo = null; const EDGES = [[BACK, 0.4], [BACK, -0.4], [MUZZLE, -0.1], [-1, 0, 4.9], [-1, 0, -4.9], [-3, 0, 4.9], [-3, 0, -4.9], [-4.9, 2.8, 1.9], [-4.9, 2.8, -1.9], [-6.2, 0, 3], [-6.2, 0, -3], [0, -1.1], [3, 1.1]];
  function draw(dt) {
    const age = time - 0.15; wink.t += dt; dress(dt);
    if (free) { roll += dt * TURN; clock = (((roll + 1.9 * TURN) % Math.PI) + Math.PI) % Math.PI / TURN; } else clock = (clock + (still ? 0 : dt)) % ROUND; // turns slowly, lingering on both faces, until somebody takes hold of it
    const target = free ? aim.copy(goal).multiply(spin(roll)) : aim.copy(goal); if (fresh || held) { pose.copy(target); turn.set(0, 0, 0); } else if (trip) travel(dt, target); else steer(dt, target);
    const e = held ? 1 : trip ? 0 : 1 - Math.exp(-dt * 7.5); zoom = 1 / (1 / zoom + (1 / tZoom - 1 / zoom) * e); pan.lerp(tPan, e); // both on the same curve: what lies under the pointer stays there all the way
    unit = fitH / h / (zoom * room); const come = still || held ? 1 : spring(age), beatOf = (time / STUDIO.hover.period) * TAU, sway = still ? 0 : (Math.sin(beatOf) * 0.15 + Math.sin(beatOf * 0.5 + 1) * 0.05) / Math.sqrt(Math.max(1, zoom)), drift = still ? 0 : (Math.sin(beatOf * 0.5) * 0.06) / Math.sqrt(Math.max(1, zoom)), snap = (v) => Math.round(v / unit) * unit;
    glow.begin(); glow.puff(A.set(0, 0, 0), 0, 0, 0, false, 0); spread(dt, time); shoot(dt); sword.quaternion.copy(pose); if (!still) lean += (clamp((free ? 0.5 : turn.y) * -0.22, -0.4, 0.4) - lean) * (held ? 1 : 1 - Math.exp(-dt * 3)); { const a = rolled(roll3.t) + kick.a * 0.6 + (still ? 0 : (view >= 0 || held ? 0 : lean) + Math.sin(time * 0.9) * 0.035); sword.quaternion.multiply(Q.setFromAxisAngle(X, a)); if (!still) sword.quaternion.multiply(Q.setFromAxisAngle(Z, Math.sin(time * 0.63) * 0.02)); } heading(DIR, 1, 0, 0); middle(centre);
    const high = sway + lift - (1 - come) * 2.2 - DIR.y * kick.back + kick.up, aside = drift - DIR.x * kick.back; for (const o of all) o.body.position.copy(centre).negate();
    // The sword is drawn on the grid of the art pixels; what is left over goes to post.js, which moves the finished picture of it. So it floats without a step.
    const x = (aside + pan.x) / unit, y = (high + pan.y) / unit, gx = Math.round(x), gy = Math.round(y), px = Math.round(pan.x / unit), py = Math.round(pan.y / unit);
    sword.position.set((gx - px) * unit, (gy - py) * unit, 0);
    // At rest it glides between the screen pixels. While the hand turns, zooms or moves it (not while it turns by itself), it keeps to whole ones, so that every pixel stays sharp in motion.
    const busy = smooth(0.03, 0.16, (free ? 0 : turn.length() * Math.max(1, zoom)) + (trip ? Math.max(0, trip.speed - 0.1) : Math.abs(Math.log(tZoom / zoom)) * 8 + (tPan.distanceTo(pan) / unit) * 0.2)), whole = (v) => v + (Math.round(v * fine) / fine - v) * firm, fine = post.U.fine.value; firm = held ? 0 : firm + (busy - firm) * (1 - Math.exp(-dt * (busy > firm ? 90 : 5)));
    for (const o of others) { o.sword.position.set(sword.position.x + (x - gx) * unit, sword.position.y + (y - gy) * unit, 0); o.sword.quaternion.copy(sword.quaternion); } // it has smooth edges and needs no grid
    post.U.off.value.set(whole(x - gx), whole(gy - y)); place = [(gx + post.U.off.value.x) * fine, (gy - post.U.off.value.y) * fine];
    camera.zoom = zoom * room; camera.position.set(-snap(pan.x), -snap(pan.y), camera.userData.far); camera.near = 14; camera.updateProjectionMatrix(); camera.updateMatrixWorld(); all.forEach((o, n) => { if (n < 2) o.sword.updateMatrixWorld(true); }); escort(dt, time, rolled(roll3.t) + (view >= 0 || held || still ? 0 : lean)); SPILL.toGun.value.copy(others[0].body.matrixWorld).invert(); SPILL.fromView.value.multiplyMatrices(SPILL.toGun.value, camera.matrixWorld); SPILL.lens.value.set(1 / camera.projectionMatrix.elements[0], 1 / camera.projectionMatrix.elements[5]); // all[1] also tells where things are, see `world`
    lights(clock); shineOn(time); burn(dt); halos();
    // whichever way it is held, the whole of it stays in the middle of the window
    let lo = 1e9, hi = -1e9; const see = (px, py, z = 0) => { A.set(px, py, z).sub(centre).applyQuaternion(pose); const v = A.y * (1 + A.z / 40); lo = Math.min(lo, v); hi = Math.max(hi, v); }; EDGES.forEach((p) => see(...p)); { const k = joined * (1 - wide); if (k > 0.05) for (const m of MATES) see(m.at.x, 0, 4.9 * m.s + (m.at.z + 1.2 * m.s - 4.9 * m.s) * k); } see(-8.6, 0.1); if (apart.u) { const q = apart.u; for (const s of [1, -1]) { see(-2, 0, (4.9 + 3 * q) * s); see(-5.9 - q, 2.8 + 1.6 * q, 2.6 * s); see(-7.6, 0, (3 + 1.4 * q) * s); } see(9.3 * q, 0); }
    if (tZoom < 1.3) { const slow = fresh || held ? 0.5 : 1 - Math.exp(-dt * (apart.p > 0 ? 9 : 2.6)), spare = post.U.cut.value ? 0 : (78 / innerHeight) * fitH, long = MUZZLE - BACK + apart.u * 4.4 + 3.2 * joined * (1 - wide), wider = 1 + 0.06 * smooth(0, 0.3, roll3.t) * (1 - smooth(0.8, 1.5, roll3.t)), want = (1 / wider) * Math.min(1, (fitH * 0.95 - spare) / (hi - lo + 0.6), (fitH * camera.aspect * 0.93) / (long + 0.6)), up = clamp((spare - (fitH - (hi - lo) * room) / 2) / room, 0, spare / 2 / room); lift += (-(lo + hi) / 2 + up - lift) * slow; room += (want - room) * (want < room ? (fresh || held ? 0.5 : 1 - Math.exp(-dt * 9)) : slow); }
    fresh = false; U.close.value = zoom * room > 1.8 ? 1 : 0;
    spill(dt); change(dt); stars(clock); post.U.time.value = still ? 20 : time; { heading(DIR, 1, 0, 0); const f = post.U.fly.value, v = still ? 0 : dt * (1 + 0.5 * here('fire') + 0.5 * flames.surge); f.x += DIR.x * v; f.y -= DIR.z * v; f.z += DIR.x * v * 90; f.w -= DIR.y * v * 60; }
    const near = clamp(zoom * room, 0.6, 4); post.U.drop.value.set(10 * near, 17 * near).multiplyScalar(h / 540).multiplyScalar(1 + sway * 0.6); post.U.soft.value = near * (h / 540); post.U.show.value = clamp(age);
    wave.step(dt); if (!blind) post.render();
  }
  // ---- the show: the bare gun puts itself together, fires, comes apart and changes its coat. Key P plays it, a hand on the gun ends it
  const face = (side, tip = 0, time = 1.1) => { free = false; hold = 'home'; view = -1; undo?.mark(0); tZoom = 1; tPan.set(0, 0); leave(time); goal.setFromAxisAngle(X, 0.52 + tip).multiply(Q.setFromAxisAngle(Y, side)); };
  const volley = (yes) => { if (yes) Object.assign(spray, { by: 'show', wait: 0 }); else if (spray.by === 'show') spray.by = null; };
  let blind = false; const show = { t: -1, n: 0, list: [
    [0, () => { home(); colour(0, true); dots.show(0); for (const id of ['fire', 'rack', 'tanks', 'mates']) fit(id, false, true); joined = 0; fit('gear', true, true); flown.fill(9); flying.length = 0; cutting.t = roll3.t = 9; roll3.way = 1; takeApart(false); roll = -0.55; }],
    [1.1, () => fit('gear', false)], [1.8, () => fit('fire', true)], [2.5, () => { fit('tanks', true); fit('rack', true); }], [3.1, () => { fit('mates', true); clock = ROUND - 0.05; }], [4.7, () => barrel()], [5.5, () => flares()], [6.3, () => volley(true)], [7.6, () => volley(false)],
    [8.0, () => go(0)], [9.6, () => go(1)], [11.3, () => go(2)], [12.9, () => { again(); face(-0.72, -0.1, 0.95); }], [13.7, () => volley(true)], [15.4, () => flares()], [17.0, () => volley(false)],
    [17.3, () => face(-0.35, 0.28)], [18.2, () => takeApart(true)], [20.7, () => takeApart(false)], [21.9, () => face(-2.45, 0, 1.3)], [23.0, () => volley(true)], [24.6, () => flares()], [26.2, () => volley(false)], [26.6, () => { clock = ROUND - 0.3; barrel(); }],
    [27.8, () => { free = true; roll = START; leave(1.2); }], [28.6, () => volley(true)], [29.3, () => { barrel(); flares(); }], [30.6, () => volley(false)], [32, () => { show.t = -1; }],
  ] };
  const perform = () => { Object.assign(show, { t: 0, n: 0 }); kit?.press('show', true); }, direct = (dt) => { if (show.t < 0) { if (show.n) { show.n = 0; kit?.press('show', false); } return; } show.t += dt; while (show.t >= 0 && show.n < show.list.length && show.list[show.n][0] <= show.t) show.list[show.n++][1](); };
  function frame(now) { const dt = Math.min((now - (last || now)) / 1000, 0.05); last = now; time += dt; direct(dt); draw(dt); }
  const wake = () => { if (post) resize(); };
  (async () => {
    await renderer.init(); if (stopped) return renderer.dispose(); post = createPost(renderer, scene, camera, layer, others.map((o) => o.scene), wave); toon.dye(post.ramps); resize();
    knob = createSwitch('stormwing-look', ['Pixel', 'Toon'], style, 'amber'); style(knob.value, true); dots = createDots('stormwing-skin', THEMES, colour); colour(dots.value, true); undo = createViews(again, SHOTS, go, 'amber', '0');
    kit = createKit('stormwing-kit-2', KIT, KIT.filter((k) => !k.out).map((k) => k.id), (id, want) => fit(id, want), [{ id: 'apart', name: 'Take apart (D)', icon: 'apart', act: () => takeApart(!apart.want) }, { id: 'roll', name: 'Barrel roll (R)', icon: 'roll', act: () => barrel() }, { id: 'flares', name: 'Flares (E)', icon: 'flare', act: () => flares() }, { id: 'show', name: 'Play the show (P)', icon: 'play', act: () => perform() }, { id: 'sound', name: 'Sound (V)', icon: 'sound', act: () => hush(), on: sound.on }], 'amber'); for (const id of kit.value) fit(id, true, true); pose.copy(goal);
    draw(0); draw(0); draw(0); await renderer.backend.device?.queue.onSubmittedWorkDone(); if (stopped) return; // the very first time all shaders are built here, which takes seconds: it appears when that is done instead of freezing on its way in
    addEventListener('resize', wake); addEventListener('keydown', key); addEventListener('keyup', letGo); addEventListener('blur', letGo); addEventListener('pagehide', bye); renderer.setAnimationLoop(frame); requestAnimationFrame(() => cv.classList.add('ready'));
    window.__flat = {
      // the show frame by frame, for a film: `log` gets every sound with its moment
      reel(log = []) { renderer.setAnimationLoop(null); let seed = 7; Math.random = () => { seed = (seed * 16807) % 2147483647; return seed / 2147483647; }; held = false; warm = 0; time = 0; perform(); sound.play = (name, o) => log.push([show.t, name, o]); sound.late = (name, w, o) => log.push([show.t + w, name, o]); sound.tick = (name) => log.push([show.t, name, { gain: 0.8 }]); return log; },
      step(dt, see = true) { renderer._nodes.nodeFrame.update(); time += dt; direct(dt); blind = !see; draw(dt); blind = false; },
      barrel, flares, theme: (n) => { colour(n, true); dots.show(n); }, spread(n, t) { colour(n); held = false; for (let i = 0; i < 20; i++) spill(t / 20); held = true; renderer._nodes.nodeFrame.update(); draw(0.0001); }, style: (n, now = true) => { style(n, now); knob.show(n); }, fire, wear(list, open = false) { apart.want = open; apart.p = open ? 1 : 0; kit.press('apart', open); for (const k of KIT) { on[k.id].want = false; on[k.id].u = 0; kit.show(k.id, false); } for (const id of list) fit(id, true, true); },
      // the reset, a view, a part or the change of magazines, `t` seconds after it began
      play(what, t) { this.at(4); held = false; what === 'reset' ? again() : what === 'apart' ? takeApart(!apart.want) : on[what] ? fit(what, !on[what].want) : go(what); const n = Math.max(1, Math.round(t / 0.01)); for (let i = 0; i < n; i++) { renderer._nodes.nodeFrame.update(); time += t / n; draw(t / n); } },
      // one of the views; after: seconds since a shot
      shot(n, when = 5, after = null) { this.at(4, [0, 0, 0]); frameShot(SHOTS[n]); clock = when; pan.copy(tPan); for (let i = 0; i < 3; i++) { renderer._nodes.nodeFrame.update(); draw(0.0001); } if (after !== null) this.after(after); },
      after(t) { held = false; const n = Math.round(t / 0.02); for (let i = 0; i < n; i++) { if (i % 8 === 0) fire(); renderer._nodes.nodeFrame.update(); time += 0.02; draw(0.02); } },
      state: () => ({ eye: camera.position.z, t: performance.now(), apart: apart.p, high: others[0].sword.position.y, side: others[0].sword.position.x, place, turn: turn.length(), pose: pose.toArray(), zoom, room, lift, kick: kick.a, fired: cutting.n, flying: flying.length, joined, roll: roll3.t, puffs: puffs.length, theme: dye.to, on: Object.fromEntries(Object.entries(on).map(([k, s]) => [k, +s.u.toFixed(2)])) }),
      // stops at one moment. pose: turn right, turn up, lean, zoom, shift x, shift y, and the clock of the lights (0 to 13; 5 is quiet)
      at(t, p = null) { renderer.setAnimationLoop(null); held = true; if (p) { const [a = 0, b = 0, c = 0, z = 1, x = 0, y = 0, when = 5] = p; free = false; clock = (when - Math.min(t, 0.5) + ROUND) % ROUND; goal.copy(rest).multiply(spin(0)); push(a, b); goal.multiply(Q.setFromAxisAngle(Z, c)); tZoom = z; tPan.set(x, y); } else { free = true; goal.copy(rest); tZoom = 1; tPan.set(0, 0); } roll = START + t * TURN; puffs.length = 0; cutting.t = roll3.t = 9; flown.fill(9); flying.length = 0; guns = 0; fresh = true; time = Math.max(0, t - 0.5); const n = Math.round((t - time) / 0.033); if (free) roll -= (t - time) * TURN; for (let i = 0; i < n; i++) { renderer._nodes.nodeFrame.update(); time += (t - (time)) / (n - i); draw(i === n - 1 ? 0.0001 : 0.033); } },
      async time(n = 120) { renderer.setAnimationLoop(null); const q = renderer.backend.device?.queue, a = performance.now(); for (let i = 0; i < n; i++) { renderer._nodes.nodeFrame.update(); time += 1 / 60; draw(1 / 60); if (i % 10 === 9) await q?.onSubmittedWorkDone(); } return (performance.now() - a) / n; },
      async cover(size) { renderer.setAnimationLoop(null); removeEventListener('resize', wake); resize(360); fitH = 14.6; camera.userData.far = fitH / 2 / Math.tan((LENS * Math.PI) / 360); post.U.cut.value = 1; style(0, true); colour(0, true); this.wear(KIT.map((k) => k.id)); this.at(4, [-0.2, 0.1, 0]); const out = Object.assign(document.createElement('canvas'), { width: size, height: size }), g = out.getContext('2d'); g.imageSmoothingEnabled = false; renderer._nodes.nodeFrame.update(); draw(0); g.drawImage(cv, 0, 0, size, size); return out.toDataURL('image/webp', 0.94); },
    };
  })();
  return { stop() { stopped = true; sound.stop(); knob?.remove(); dots?.remove(); UI.forEach((n) => ROOT.removeProperty(n)); undo?.remove(); kit?.remove(); removeEventListener('resize', wake); removeEventListener('keydown', key); removeEventListener('keyup', letGo); removeEventListener('blur', letGo); removeEventListener('pagehide', bye); renderer.setAnimationLoop(null); cv.classList.remove('ready'); setTimeout(() => { cv.remove(); for (const s of [scene, lights3, ...others.map((o) => o.scene)]) s.traverse((o) => o.geometry?.dispose()); if (post) renderer.dispose(); }, 400); } };
}
