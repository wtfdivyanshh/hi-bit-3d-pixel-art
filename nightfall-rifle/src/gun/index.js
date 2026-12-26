// Nightfall: a heavy black and gold rifle in three dimensions, drawn as pixel art or as a cartoon, in front of a dark wall.
// Drag turns it, a click or Space fires, holding keeps firing, the wheel zooms.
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
import { AURA } from './aura.js';
import { createFlames, tongue, veil, wind, wisp } from './flames.js';
import { BACK, BORE, HIP, GLASS, MUZZLE, PARENT, PORT, TRIGGER, casing, forge } from './model.js';

const PIXEL = 2, LENS = 17, VIEW = 8.4, LENGTH = 17, TURN = 0.24, ROUND = Math.PI / TURN, START = -0.95; // art pixel in CSS pixels; field of view; units in the height of the window, and at least in its width; how fast it turns by itself; seconds from one great light to the next
const softly = Fn(({ depthTexture, shadowCoord, shadow }) => { let sum = float(0); for (let i = 0; i < 16; i++) { const a = i * 2.39996, r = (Math.sqrt((i + 0.5) / 16) * 6) / 2048; sum = sum.add(texture(depthTexture, shadowCoord.xy.add(vec2(Math.cos(a) * r, Math.sin(a) * r))).compare(shadowCoord.z)); } return sum.div(16); }); // sixteen fixed looks round the place: a wide, even edge that never sparkles
const TAU = Math.PI * 2, V = (x = 0, y = 0, z = 0) => new THREE.Vector3(x, y, z), rand = (a, b) => a + Math.random() * (b - a);
const spring = (t) => (t <= 0 ? 0 : 1 - Math.exp(-4.2 * t) * Math.cos(5.5 * t)), ease = (u) => u * u * u * (u * (u * 6 - 15) + 10);
// what is worn. groups: what comes with it; far: from where; tip: about which point it grows
const KIT = [
  { id: 'scope', name: 'Scope (S)', key: 's', icon: 'scope', groups: ['scope'], far: [0, 2.6], tip: [0, 1.4, 0], spot: [0.3, 1.3, 0.4] },
  { id: 'muzzle', name: 'Engraved muzzle (M)', key: 'm', icon: 'muzzle', groups: ['muzzle'], far: [2.6, 0], tip: [6.0, 0.6, 0], spot: [6.0, 0.9, 0.7] },
  { id: 'casket', name: 'Engraved side box (E)', key: 'e', icon: 'casket', groups: ['casket'], far: [0, 0, -2.6], tip: [0.7, 0.4, -0.6], spot: [0.7, 0.9, -0.7] },
  { id: 'fire', name: 'Violet fire (F)', key: 'f', icon: 'fire', groups: [] },
  { id: 'bipod', name: 'Fold the legs (B)', key: 'b', icon: 'legs', groups: [] }, // folds instead of leaving, see `legs`
], COMES = 0.45, GOES = 0.28, gap = (u) => (u > 0.74 ? 0.07 * (1 - ((u - 0.74) / 0.26) ** 2.2) : 0.07 + 0.93 * ((0.74 - u) / 0.74) ** 2); // shoots up to a hand's breadth from its place and is pushed home

// Taken apart: how far each piece goes from its place, or from its place on what holds it (PARENT), and when it sets off; it comes back in the reverse order
const APART = Object.entries({
  mag: [0.1, -1.5, 0, 0], foot: [0.1, -0.45, 0, 0.5], scope: [0.2, 1.35, 0, 0.06], turret: [0, 0.6, 0, 0.5], dial: [0, 0, 0.8, 0.54], eye: [-1.0, 0, 0, 0.44], lens: [1.0, 0, 0, 0.5], rail: [0, 0.75, 0, 0.16], bolt: [-0.4, 0.1, 1.5, 0.22], charger: [0, 0, 0.7, 0.6], coil: [-1.2, 1.35, 0, 0.32],
  plateR: [-0.2, 0, 1.1, 0.26], plateL: [-0.2, 0, -1.1, 0.26], wheel: [1.7, -0.75, 0.6, 0.4], casket: [4.0, 2.4, 0.4, 0.3, { flip: true }], collar: [0.9, 0, 0, 0.3], barrels: [2.1, 0.45, 0, 0.36], band: [2.6, 1.4, 0, 0.46], muzzle: [3.4, 0.2, 0, 0.12], rack: [1.4, -0.9, 0, 0.28], tube: [1.4, -0.1, 0, 0.52],
  mount: [0.1, -1.25, 0, 0.36], legR: [0.9, -1.35, 0.3, 0.42], legL: [2.4, -1.35, -0.3, 0.46], grip: [-0.7, -1.0, 0, 0.38], trigger: [0.1, -0.85, 0, 0.5], stock: [-1.7, 0, 0, 0.18], cheek: [0, 0.75, 0, 0.5], pad: [-0.8, 0, 0, 0.54],
  ...Object.fromEntries(Array.from({ length: 5 }, (_, i) => [`round${i}`, [-6.4 + i * 1.15, -3.1 - 0.2 * Math.sin(i * 2.1), 0, 0.5 + i * 0.07, { from: [0.3, -0.6] }]])),
}).map(([name, [x, y, z, wait, more = {}]]) => ({ name, x, y, z, wait, small: /round|wheel|trigger|turret|dial|band|lens|charger|foot/.test(name) ? 0.75 : 0.25, ...more })), ONE = 0.55, WHOLE = Math.max(...APART.map((a) => a.wait)) + ONE, DRIVEN = new Set(['mag', 'scope', 'muzzle', 'casket', 'legR', 'legL', 'bolt', 'trigger', 'barrels', 'band']), INSIDE = /^(round|coil)/, KIN = Object.fromEntries(KIT.flatMap((k) => (k.groups || []).map((g) => [g, k.id])));

// Where it burns: tongues along the barrels, the stock and the magazine, ribbons round the barrels and long ones that stream back from the muzzle, the scope and the stock
const FIRE = [
  ...Array.from({ length: 22 }, (_, i) => { const u = i / 21, x = 1.9 + u * 4.0; return tongue(V(x, 1.1 + 0.05 * Math.sin(i * 7), 0.22 * Math.sin(i * 5)), V(-0.75 - 0.5 * Math.sin(i * 3.1) ** 2, 0.75 + 0.65 * Math.sin(i * 2.3 + 1) ** 2, 0.2 * Math.sin(i * 4)), { wide: 0.19 + 0.09 * Math.sin(i * 1.7) ** 2 }); }),
  ...Array.from({ length: 13 }, (_, i) => { const u = i / 12; return tongue(V(-6.3 + u * 3.1, 0.95 + 0.15 * Math.sin(u * 3), 0.16 * Math.sin(i * 5)), V(-1.0 - 0.4 * Math.sin(i * 2.7) ** 2, 0.5 + 0.5 * Math.sin(i * 1.9) ** 2, 0), { wide: 0.18 + 0.08 * Math.sin(i * 1.3) ** 2 }); }),
  ...Array.from({ length: 9 }, (_, i) => { const a = (i / 9) * TAU; return tongue(V(7.2, 0.62 + Math.cos(a) * 0.74, Math.sin(a) * 0.74), V(-0.9, Math.cos(a) * 0.62 + 0.15, Math.sin(a) * 0.6), { wide: 0.2 }); }),
  ...Array.from({ length: 6 }, (_, i) => tongue(V(-0.3 + i * 0.24, -1.95, 0.1 * Math.sin(i * 5)), V(-0.5, -0.45 - 0.3 * Math.sin(i * 2) ** 2, 0), { wide: 0.15 })),
  wind(7.3, 0.4, 0.55, 0.95, 1.9, { wide: 0.26, loose: 1.1 }), wind(7.6, 1.6, 0.5, 1.05, 1.4, { wide: 0.17, kind: 'white', fast: 1.3, loose: 1.4 }),
  ...veil(V(6.9, 1.2, 0), V(-9.0, 2.6, 0.4), { curl: 0.8, wide: 0.46 }), ...veil(V(5.0, 1.0, -0.4), V(-10.2, 3.5, -0.9), { curl: 0.95, wide: 0.36, kind: 'white', waves: 1.3 }), ...veil(V(2.1, 2.3, -0.2), V(-7.2, 1.7, -0.5), { curl: 0.7, wide: 0.32 }),
  ...veil(V(-5.7, 0.7, 0), V(-4.3, 2.9, 0.3), { curl: 0.85, wide: 0.48 }), ...veil(V(-6.2, -0.4, 0.1), V(-3.8, -0.9, -0.4), { curl: 0.7, wide: 0.32, kind: 'white', waves: 1.1 }), ...veil(V(-2.2, -1.7, 0), V(-5.5, -1.2, 0.5), { curl: 0.7, wide: 0.34 }), ...veil(V(0.8, -2.0, 0), V(-4.3, -1.3, -0.3), { curl: 0.6, wide: 0.24, kind: 'white' }), ...veil(V(7.0, -0.2, 0), V(-6.4, -2.6, 0.6), { curl: 0.75, wide: 0.32 }),
  ...Array.from({ length: 16 }, (_, i) => wisp(V(-6 + i * 0.85, 1.1 + 0.4 * Math.sin(i * 3), 0.3 * Math.sin(i * 7)), V(-0.8, 0.9 + 0.4 * Math.sin(i * 5), 0.2 * Math.sin(i * 2)), {})),
];

export default function create({ still = false, solo = false } = {}) {
  const renderer = new THREE.WebGPURenderer({ antialias: false, alpha: true, forceWebGL: !new URLSearchParams(location.search).has('webgpu'), powerPreference: 'high-performance' });
  const cv = renderer.domElement; cv.className = 'flat turn'; cv.setAttribute('role', 'img'); cv.setAttribute('aria-label', 'A pixel art rifle in 3D, black steel overgrown with gold, with a large scope with blue glass. Drag to turn it, click it or press Space to fire, hold to keep firing, scroll to zoom.' + (solo ? '' : ' Escape for the menu.'));
  renderer.toneMapping = THREE.NoToneMapping; renderer.shadowMap.enabled = true; renderer.shadowMap.type = THREE.PCFShadowMap; document.body.append(cv);

  const scene = new THREE.Scene(), camera = new THREE.PerspectiveCamera(LENS, 1, 14, 150), sun = new THREE.DirectionalLight('#fff', 1);
  sun.castShadow = true; sun.shadow.mapSize.set(2048, 2048); Object.assign(sun.shadow.camera, { left: -8.6, right: 8.6, top: 8.6, bottom: -8.6, near: 1, far: 30 }); sun.shadow.bias = -0.0013; sun.shadow.normalBias = 0.018; sun.shadow.filterNode = softly; sun.position.copy(LIGHT).multiplyScalar(14); scene.add(sun, sun.target);
  const U = createLights(), look = createLook(sun, U), shapes = forge(), shell = casing(), CASES = 16, glow = createGlow(), G = glow.G, wave = createWave(G);
  // one gun for each look, built from the same named groups, so that both move alike
  const assemble = (home, make) => { const sword = new THREE.Group(), body = new THREE.Group(), groups = {}; for (const name of Object.keys(shapes)) { groups[name] = new THREE.Group(); groups[name].userData.piece = true; make(name, groups[name]); for (const m of groups[name].children) m.matrixAutoUpdate = false; } for (const name of Object.keys(shapes)) (groups[PARENT[name]] || body).add(groups[name]); sword.add(body); home.add(sword); return { sword, body, groups }; };
  const solid = (m) => { m.castShadow = m.receiveShadow = true; m.frustumCulled = false; return m; };
  const { sword, body, groups } = assemble(scene, (name, g) => { for (const [kind, geo] of shapes[name]) g.add(solid(new THREE.Mesh(geo, look.kinds[kind]))); });
  const cases = shell.map(([kind, geo]) => { const m = solid(new THREE.InstancedMesh(geo, look.kinds[kind], CASES)); m.instanceMatrix.setUsage(THREE.DynamicDrawUsage); scene.add(m); return m; });
  const toon = createToon(U, softly, assemble, shapes, shell, CASES), others = [toon], all = [{ sword, body, groups, cases }, toon];
  toon.scene.add(glow.set(null, false));
  const flames = createFlames(FIRE), fires = [look.kinds.flame, toon.kindOf('flame')].map((m, i) => { const g = new THREE.Mesh(flames.geo, m); g.frustumCulled = false; (i ? toon.scene : scene).add(g); return g; });
  // The round in flight. Always drawn, if only as nothing, so that the first shot does not wait for it
  const ball = new THREE.SphereGeometry(0.1, 8, 6).scale(3.2, 1, 1).toNonIndexed(); { const n = ball.attributes.position.count; ball.setAttribute('aux', new THREE.BufferAttribute(new Float32Array(n * 3), 3)); ball.setAttribute('tone', new THREE.BufferAttribute(new Float32Array(n * 3).map((_, i) => [ID.gold, 0.3, 96][i % 3]), 3)); }
  const slugs = [toon.kindOf('metal'), look.kinds.metal].reverse().map((m, i) => { const g = new THREE.Mesh(ball, m); g.frustumCulled = false; g.matrixAutoUpdate = false; g.matrix.makeScale(1e-5, 1e-5, 1e-5); (i ? toon.scene : scene).add(g); return g; });
  // A second magazine: for a reload the empty one falls while the full one, which looks the same, comes up
  for (const o of all) { o.spare = {}; for (const k of ['mag']) { const g = o.groups[k].clone(); o.groups[k].parent.add(g); o.spare[k] = g; } }
  const lights3 = new THREE.Scene(), layer = { G, scene: lights3, fill(hide) { lights3.add(glow.set(hide)); } };

  // ---- what it wears. Each: wanted or not, and how far it has come
  const on = Object.fromEntries(KIT.map((k) => [k.id, { want: false, u: 0 }])), here = (id) => ease(on[id].u); let kit = null;
  const sound = createSound('nightfall-sound'), say = (name, ...rest) => { if (!held && !still && warm <= 0) sound.play(name, ...rest); };
  const fit = (id, want, now = still) => { if (!now && want !== on[id].want) say(want ? 'come' : 'off'); on[id].want = want; if (now) on[id].u = want ? 1 : 0; kit?.show(id, want); };
  // Changing the magazine: the old one falls, the new one is brought from below and in front, hooked in at its front and rocked home; then the bolt is drawn
  const swap = { t: 99, tilt: 0, pop: 9 }, COME = 0.5, HOME = 1.05, rack = { t: 9 };
  const kick = { a: 0, v: 0, back: 0, w: 0, up: 0, l: 0 }, wink = { t: 9, at: V(), on: 'receiver' }, spark = (on, x, y, z) => { wink.t = 0; wink.on = on; wink.at.set(x, y, z); }; // the gun gives way to a shot, and a little when a part snaps in
  const about = (g, z, p) => { const c = Math.cos(z), s = Math.sin(z); g.rotation.z = z; g.position.x += p.x - (p.x * c - p.y * s); g.position.y += p.y - (p.x * s + p.y * c); };
  let warm = 3; // the first pictures, not yet seen, show every part, so that nothing has to be prepared when it is first used
  function dress(dt) {
    warm--;
    for (const k of KIT) {
      const s = on[k.id], was = s.u; s.u = s.want ? Math.min(1, s.u + dt / COMES) : Math.max(0, s.u - dt / GOES); if (k.id === 'fire') { if (s.want && !was && s.u) { flames.burst(1.2); say('blaze'); } continue; } if (k.id === 'bipod') { if (dt && was !== s.u && (s.u === 0 || s.u === 1)) { kick.l += s.u ? 1.6 : -1.2; say('magIn'); } continue; }
      if (s.want && was < 0.985 && s.u >= 0.985 && dt) { kick.v += 0.6; kick.l += k.far[1] > 0 ? -1.3 : 1.3; spark('receiver', ...k.spot); say('fit'); }
      const g0 = gap(s.u), size = Math.max(0.01, smooth(0, 0.5, s.u)); for (const o of all) k.groups.forEach((n) => { const g = o.groups[n]; g.visible = s.u > 0.02 || warm > 0; g.scale.setScalar(size); g.position.set(k.far[0] * g0 + k.tip[0] * (1 - size), k.far[1] * g0 + k.tip[1] * (1 - size), (k.far[2] || 0) * g0 + k.tip[2] * (1 - size)); });
    }
    for (const o of all) for (const d of [1, -1]) { const g = o.groups[d > 0 ? 'legR' : 'legL'], u = here('bipod'); g.quaternion.copy(Q.setFromAxisAngle(Z, 0.16 + (1 - u) * 1.41)).multiply(Q.setFromAxisAngle(X, -0.3 * d * u)); A.copy(HIP).setZ(0.38 * d); g.position.copy(A).sub(B.copy(A).applyQuaternion(g.quaternion)); } // spread and set down, or folded forward under the barrels
    const was = swap.t; swap.t = Math.min(99, swap.t + dt); const t = swap.t; swap.tilt = smooth(0, 0.3, t) * (1 - smooth(HOME + 0.05, HOME + 0.55, t));
    if (was < HOME && t >= HOME) { say('magIn'); kick.v += 2.2; kick.l += 4; rack.t = -0.2; spark('receiver', 0.9, -0.3, 0.4); } if (was < 0.05 && t >= 0.05) say('magOut'); if (was < HOME - 0.2 && t >= HOME - 0.2) say('magAt');
    const name = 'mag', fall = Math.max(0, t - 0.05), way = 1 - smooth(COME, HOME - 0.12, t), rock = 1 - smooth(HOME - 0.16, HOME, t);
    for (const o of all) {
      const g = o.groups[name], old = o.spare.mag;
      g.visible = t > COME - 0.1 || warm > 0; g.position.set(1.8 * way, -0.35 * Math.min(1, rock * 1.6) - 4.4 * way, 0); about(g, 0.3 * rock, { x: 0.9, y: 0 });
      old.visible = t < 1.2 || warm > 0; const s = Math.min(fall * 5, 0.55), free = Math.max(0, fall - 0.11); old.position.set(0.1 * s, -s, 0); old.rotation.set(0, 0, 0); if (free) { A.set(1.6 * free, -1.5 * free - 13 * free * free, 0).applyQuaternion(Q.copy(sword.quaternion).invert()); old.position.add(A); about(old, free * 2.4, { x: 0.3, y: -1 }); }
    }
  }
  // ---- a shot: trigger, flash, slide back and forward again, a case in the air, smoke
  // The trigger: the finger first presses the small safety blade flush and takes up the slack (while the button is down), then it breaks and hits its stop at once. It stays back until the slide has come home, comes forward to where it catches again, waits a moment and goes all the way out.
  const finger = { on: 0, from: 0, now: 0 }, squeeze = (s) => { const { from } = finger; if (s < 0.018) return from + (1 - from) * (s / 0.018); if (s < 0.17) return 1; if (s < 0.27) return 1 - 0.5 * smooth(0.17, 0.215, s); const u = (s - 0.27) / 0.055; return u > 9 ? 0 : 0.5 * Math.exp(-u) * Math.cos(u * 1.5); };
  const slide = { a: 0, v: 0 }, shot = { t: 9, loud: 1 }, shells = [], puffs = [], A = V(), B = V(), C = V(), Q = new THREE.Quaternion(), M = new THREE.Matrix4(), S = V(1, 1, 1), NONE = V(), DIR = V(), AT = V();
  const slug = { far: 99, fast: 0, at: V(), dir: V(), q: new THREE.Quaternion() }; // seen for about a tenth of a second: slower than a real one, or there would be nothing to see
  const world = (out, x, y, z) => others[0].body.localToWorld(out.set(x, y, z)), heading = (out, x, y, z) => out.set(x, y, z).applyQuaternion(sword.quaternion); // the true place, not the one on the grid of the art pixels
  // A press that lasts keeps firing, and the gun may be turned meanwhile. Not with reduced motion: it flashes eleven times a second
  const spray = { by: null, wait: 0, next: 0 }, feeds = () => swap.t > 1.5 && !apart.want && apart.p === 0 && !still, crumb = (p, v, size) => puffs.push({ p, v, age: 0, life: rand(0.35, 0.9), size: rand(size * 0.6, size * 1.5), seed: rand(0, 90), spark: true, flake: true });
  const tip = () => (on.muzzle.u > 0.5 ? MUZZLE : 6.3);
  function fire(auto = false) {
    if (apart.p > 0) return takeApart(false); if (swap.t < HOME + 0.3) return say('lamp'); /* no magazine: only a click */ if (shot.t < (auto ? 0.05 : 0.13) || !post) return; shot.quick = auto; warmth.now = Math.min(1, warmth.now + 0.036); shot.n = auto ? shot.n + 1 : 0; const k = auto ? 0.6 : 1.15; const quiet = 0, mouth = tip(); say('shot', auto ? { gain: 0.8 } : undefined); if (!held && shot.n % 3 === 0) sound.late('shell', rand(0.42, 0.55), { gain: 1.1 }); finger.from = Math.min(0.5, Math.max(0, finger.now)); shot.t = 0; shot.loud = 1 - 0.8 * quiet; G.seed.value = Math.random() * 60; G.size.value = 1 - 0.62 * quiet; if (!still || held) wave.fire((1 - 0.6 * quiet) * (auto ? 0.6 : 1));
    kick.v += (3.1 - quiet * 1.1) * k * (auto ? rand(0.7, 1.3) : 1); kick.w += (5 - quiet * 1.6) * k; world(AT, mouth, BORE, 0); heading(DIR, 1, 0, 0); if (!still || held) { slug.far = 0; slug.fast = 30 * (auto ? 1.8 : 1); slug.at.copy(AT); slug.dir.copy(DIR); slug.q.copy(sword.quaternion); }
    for (let i = 0; i < (auto ? 2 : 7); i++) puffs.push({ p: AT.clone().addScaledVector(DIR, 0.1 + i * 0.12), v: DIR.clone().multiplyScalar(rand(0.6, 2.4)).add(A.set(rand(-0.3, 0.3), rand(0, 0.5), rand(-0.3, 0.3))), age: 0, life: rand(0.7, 1.5), size: rand(0.16, 0.3), seed: rand(0, 90), spark: false });
    for (let i = 0; i < 9 * (1 - quiet * 0.7) * (auto ? 0.6 : 1); i++) puffs.push({ p: AT.clone(), v: DIR.clone().multiplyScalar(rand(5, 13)).add(A.set(rand(-2.4, 2.4), rand(-1.6, 2.6), rand(-2.4, 2.4))), age: 0, life: rand(0.14, 0.4), size: rand(0.02, 0.045), seed: 0, spark: true });
    slide.v -= 9 * k; flames.burst(0.75 * k);
    if (shells.length >= CASES) shells.shift(); shells.push({ p: V(), v: V(), q: sword.quaternion.clone(), axis: V(rand(-0.4, 0.4), rand(-1, 1), rand(-1, -0.5)).normalize(), spin: rand(11, 19), age: -0.05 });
  }
  // A round that meets the wall breaks a piece out of it
  // The lens is so long that a round flying at the viewer would hardly grow before it is cut off. So it is seen from an eye that stands much closer: it swells, slides out of the picture and is past
  const toEye = (p) => { const D = camera.position.z - 13.6, k = p.z > 0 ? D / Math.max(0.8, D - p.z) : 1; p.x = camera.position.x + (p.x - camera.position.x) * k; p.y = camera.position.y + (p.y - camera.position.y) * k; if (p.z > 0) p.z *= 0.35; toEye.k = k; return p; }; toEye.k = toEye.big = 1;
  const pierce = (p, dir) => {
    sound.late('hit', 0.02); C.set(dir.x, dir.y, -dir.z);
    for (let i = 0; i < 22; i++) crumb(p.clone(), A.set(rand(-1, 1), rand(-1, 1), 0).normalize().multiplyScalar(rand(0.6, 5.5)).add(B.set(0, 0.8, rand(0.2, 2.6))).addScaledVector(C, 0.8).clone(), 0.07);
    for (let i = 0; i < 5; i++) puffs.push({ p: p.clone(), v: V(rand(-1, 1), rand(-0.4, 1), rand(0.2, 1)), age: 0, life: rand(0.5, 1), size: rand(0.2, 0.36), seed: rand(0, 90), spark: false });
  };
  function reload() { if (apart.p > 0) return takeApart(false); if (still || !post || swap.t < 1.9) return; swap.t = 0; }
  // Every shot warms the barrel a little: about ten in a row before it shows, thirty until it is as hot as it gets, and some six seconds to cool down again. Really hot it wears a crown: tiny stars that pop up and go out round the muzzle, before and behind it, each in its place
  const STARS = 16, DUST = Array.from({ length: 28 }, () => ({ t: 1, life: 1, big: 0, p: V(), q: new THREE.Quaternion() })), E = new THREE.Euler(), warmth = { now: 0, smoke: 0, pop: 0, crown: 0 }, tipAt = V();
  const cool = (dt) => {
    warmth.now *= Math.exp(-dt * (shot.t < 0.3 ? 0.05 : 0.36)); if (warmth.now < 0.004) warmth.now = 0; const much = apart.p > 0 ? 0 : smooth(0.2, 1, warmth.now); HEAT.much.value += (much - HEAT.much.value) * (1 - Math.exp(-dt * 9)); HEAT.time.value += dt; HEAT.tip.value = tip(); HEAT.wide.value = on.muzzle.u > 0.5 ? 0.8 : 0.5; wave.simmer(still ? 0 : smooth(0.15, 0.8, much));
    warmth.crown = clamp(warmth.crown + (much > 0.62 ? dt / 0.6 : much < 0.4 ? -dt / 0.9 : 0)); if (still || apart.p > 0 || much < 0.1) return; world(tipAt, HEAT.tip.value + 0.02, BORE, 0);
    if (shot.t > 0.25 && (warmth.smoke -= dt * (0.4 + much)) <= 0) { warmth.smoke = 0.09; puffs.push({ p: tipAt.clone().add(A.set(rand(-0.1, 0.1), rand(0, 0.15), 0)), v: V(rand(-0.15, 0.15), rand(0.8, 1.5), rand(-0.1, 0.1)), age: 0, life: rand(0.8, 1.4), size: rand(0.07, 0.14), seed: rand(0, 90), spark: false }); }
    if (much > 0.35 && (warmth.pop -= dt * much) <= 0) { warmth.pop = rand(0.03, 0.13); puffs.push({ p: world(V(), HEAT.tip.value - rand(0, 0.35), BORE + rand(-0.2, 0.3), rand(-0.3, 0.3)), v: V(rand(-0.8, 0.8), rand(0.6, 1.8), rand(-0.4, 0.9)), age: 0, life: rand(0.2, 0.45), size: rand(0.012, 0.024), seed: 0, spark: true }); } // it crackles
  };
  const crown = (dt) => {
    if (warmth.crown <= 0 || still || apart.p > 0) return;
    for (const [i, d] of DUST.entries()) {
      d.t += dt / d.life; if (d.t >= 1) { const a = rand(0, 6.28), c = rand(-1, 1), e = Math.sqrt(1 - c * c); d.t = -rand(0, 0.7); d.life = rand(0.11, 0.24); d.big = i < STARS ? rand(0.022, 0.05) : rand(0.009, 0.014); d.p.set(e * Math.cos(a), c, e * Math.sin(a)).multiplyScalar(rand(0.36, 0.8)); d.q.setFromEuler(E.set(rand(-0.5, 0.5), rand(-0.6, 0.6), rand(-0.3, 0.3))); }
      if (d.t < 0) continue; const pop = (d.t < 0.28 ? 1.25 * smooth(0, 0.28, d.t) : 1.25 * (1 - smooth(0.35, 1, d.t))) * warmth.crown; B.copy(tipAt).add(d.p); if (i >= STARS) { glow.puff(B, d.big, 0, 0, true, pop); continue; } // the rest is only a speck
      glow.gem(B, d.big * pop, d.q, 1.1); if (d.t < 0.45) glow.puff(B, d.big * 1.9 * pop, 0.2, 0.8, 3, 0.8 * pop);
    }
  };
  function shoot(dt, t) {
    cool(dt);
    if (spray.by && !feeds()) spray.by = null; if (spray.by && (spray.wait -= dt) <= 0) { if ((spray.next -= dt) <= 0) { spray.next = Math.max(0, spray.next + 0.17); fire(true); } }
    shot.t += dt; const pulled = rack.t; rack.t += dt; if (pulled < 0 && rack.t >= 0) say('back'); if (pulled < 0.25 && rack.t >= 0.25) say('forth'); if (pulled < 0.3 && rack.t >= 0.3 && dt) { kick.v -= 1.5; kick.w -= 2.6; spark('bolt', 1.1, 0.9, 0.6); } // the bolt snaps forward
    const s = shot.t, hand = 0.92 * smooth(0, 0.19, rack.t) * (1 - smooth(0.25, 0.3, rack.t)), open = Math.max(hand, s < 0.045 ? smooth(0, 0.045, s) : 1 - (shot.quick ? smooth(0.05, 0.088, s) : smooth(0.075, 0.2, s))), press = (tap || spray.by) && apart.p === 0 && !fresh ? 1 : 0, burst = Math.max(0, 1 - s / 0.085);
    finger.on += (press - finger.on) * (1 - Math.exp(-dt * (press ? 26 : 14))); finger.now = Math.max(squeeze(s), finger.on * (spray.by && spray.wait <= 0 ? 1 : 0.42)); const pull = finger.now;
    for (const o of all) { o.groups.bolt.position.set(-0.75 * open, 0, 0); for (const n of ['barrels', 'band', 'muzzle']) { if (n !== 'muzzle') o.groups[n].position.set(0, 0, 0); o.groups[n].position.x += slide.a; } const g = o.groups.trigger; g.position.set(0, 0, 0); about(g, -0.42 * pull, TRIGGER); }
    G.flash.value = burst * (0.45 + 0.55 * shot.loud); look.U.flash.value = Math.max(burst * burst * shot.loud, HEAT.much.value ** 2 * 0.07); // a hot barrel lights the gun too
    // recoil: a heavy spring that comes back without a second swing
    if (dt) { const n = Math.ceil(dt / 0.004), h = dt / n; for (let i = 0; i < n; i++) { kick.v += (-150 * kick.a - 17 * kick.v) * h; kick.a += kick.v * h; slide.v += (-420 * slide.a - 26 * slide.v) * h; slide.a = Math.min(0, slide.a + slide.v * h); kick.w += (-170 * kick.back - 19 * kick.w) * h; kick.back += kick.w * h; kick.l += (-210 * kick.up - 17 * kick.l) * h; kick.up += kick.l * h; } }
    for (let i = shells.length - 1; i >= 0; i--) { const c = shells[i]; const was = c.age; c.age += dt; if (c.age < 0) continue; if (was < 0) { world(c.p, PORT.x, PORT.y, PORT.z); heading(c.v, rand(-1.6, -0.8), rand(5, 6.2), rand(4, 5.4)); c.q.copy(sword.quaternion); } /* leaves the port when it stands open */ c.v.y -= 15 * dt; c.p.addScaledVector(c.v, dt); c.q.premultiply(Q.setFromAxisAngle(c.axis, c.spin * dt)); if (c.p.y < -14) shells.splice(i, 1); }
    for (const o of all) for (const m of o.cases) { let n = 0; for (const c of shells) if (c.age >= 0) m.setMatrixAt(n++, M.compose(c.p, c.q, S)); if (!n) m.setMatrixAt(n++, M.compose(A.set(0, 0, 0), Q.identity(), NONE)); /* never none at all: the first one would make the picture wait */ m.count = n; m.instanceMatrix.needsUpdate = true; }
    let flies = slug.far < 70; if (flies) { slug.far += slug.fast * dt; A.copy(slug.at).addScaledVector(slug.dir, slug.far); if (A.z <= WALL_Z) { A.copy(slug.at).addScaledVector(slug.dir, (WALL_Z - slug.at.z) / slug.dir.z); A.z += 0.05; pierce(A, slug.dir); flies = false; } else if (A.z > camera.position.z - 14.6) flies = false; if (!flies) slug.far = 99; } // it ends in the wall, far away, or past the eye: towards the eye it grows until it has gone by
    toEye(A.copy(slug.at).addScaledVector(slug.dir, slug.far));
    G.streak.value = flies ? 0.9 * (0.45 + 0.55 * shot.loud) * Math.max(0.4, 1 - slug.far / 40) : 0; if (flies) { const near = toEye.k; G.nose.value.copy(A); toEye.big = near; G.tail.value.copy(slug.at).addScaledVector(slug.dir, Math.max(0, slug.far - 1.7)); toEye(G.tail.value); }
    slugs.forEach((g, i) => { if (flies) { g.matrix.compose(i ? A : B.copy(A).add(G.shift.value), slug.q, C.setScalar(toEye.big)); } else g.matrix.makeScale(1e-5, 1e-5, 1e-5); g.matrixWorldNeedsUpdate = true; });
    glow.begin(); glow.puff(A.set(0, 0, 0), 0, 0, 0, false, 0); crown(dt);
    if (puffs.length > 149 - DUST.length) puffs.splice(0, puffs.length - 149 + DUST.length);
    for (let i = puffs.length - 1; i >= 0; i--) { const p = puffs[i]; p.age += dt; const k = p.age / p.life; if (k >= 1) { puffs.splice(i, 1); continue; } p.v.multiplyScalar(Math.exp(-dt * (p.spark ? 3 : 3.4))); p.v.y += dt * (p.flake ? -4.5 : p.ember ? 3 : p.spark ? -6 : 0.9); if (p.ember) p.v.x += Math.sin(p.age * 17 + p.life * 40) * dt * 9; p.p.addScaledVector(p.v, dt); glow.puff(p.p, p.spark ? p.size * (1 - k * 0.6) : p.size * (1 + k * 3.2), k, p.seed, p.flake ? 5 : p.chip ? 6 : p.ember === true ? 2 : p.spark, p.spark ? 1 - k * k : (1 - k) ** 1.5 * smooth(0, 0.08, k)); }
  }
  // ---- taken apart and put together again, one after the other
  const apart = { want: false, p: 0, u: 0 }; let whole = false;
  const takeApart = (want) => { if (want === apart.want) return; apart.want = want; kit?.press('apart', want); if (want && tZoom > 1.05) { leave(1.3); tZoom = 1; tPan.set(0, 0); view = -1; undo?.mark(-1); } if (still) apart.p = want ? 1 : 0; };
  function spread(dt, t) {
    const was = apart.p, pop = smooth(0, 0.16, swap.pop); swap.pop += dt; apart.p = clamp(apart.p + (apart.want ? dt : -dt) / WHOLE); apart.u = ease(clamp(apart.p * 1.9)); /* the view makes room before the pieces arrive */ if (was > 0 && !apart.p && dt) { kick.v += 1.2; kick.l += 1.8; rack.t = -0.12; spark('receiver', -2, 0.6, 0.46); }
    const open = apart.p > 0 || warm > 0; if (!open && !was && swap.pop > 0.3 && whole) { all.forEach((o) => { o.groups.mag.scale.setScalar(1); }); return; } whole = !open; // nothing to add to where they are
    APART.forEach(({ name, x, y, z, wait, from, flip, small }, i) => {
      if (INSIDE.test(name)) { for (const o of all) o.groups[name].visible = open; if (!open) return; }
      const s = clamp((apart.p * WHOLE - wait) / ONE), q = s - 1, k = s ? 1 + 2.1 * q * q * q + 1.1 * q * q : 0, old = clamp((was * WHOLE - wait) / ONE), [fx, fy] = from || [0, 0], float = still ? 0 : Math.sin(t * 1.2 + i * 1.9) * s * 0.035; // bursts out of its place, goes a little too far and settles
      const kin = on[KIN[name]]; if (!held && !old !== !s && (!kin || kin.want)) sound.tick(s ? 'part' : 'home', 1 - small); // only of what is on
      for (const o of all) { const g = o.groups[name]; if (!DRIVEN.has(name)) g.position.set(0, 0, 0); if (from) { g.visible = s > 0 || warm > 0; g.rotation.set(0, 0, s * (1.2 + i) + t * 0.4 * s); g.scale.setScalar(1 + 0.6 * s); } if (name === 'mag') g.scale.setScalar(Math.max(0.01, pop)); g.position.x += fx + (x - fx) * k; g.position.y += fy + (y - fy) * k + float; g.position.z += z * k; if (flip) { const a = Math.PI * clamp(k), c = Math.cos(a), n = Math.sin(a), px = 0.7, pz = -0.78; g.rotation.y = a; g.position.x += px - (px * c + pz * n); g.position.z += pz - (-px * n + pz * c); } }
    });
  }
  // the fire: it dies down when the gun is taken apart, flares up with every shot, and throws sparks
  const spin3 = V(), mid = V(); let nextSpark = 0;
  const burn = (dt) => {
    const much = ease(on.fire.u) * (1 - apart.u); spin3.lerp(turn, dt ? 1 - Math.exp(-dt * 6) : 1); if (free) spin3.y += (TURN * 1.2 - spin3.y) * 0.3; U.burn.value = flames.step(dt, toon.body.matrixWorld, mid.copy(toon.sword.position), spin3, { main: much }); fires[0].position.copy(G.shift.value); for (const f of fires) f.visible = much > 0.01 || warm > 0;
    if (much > 0.5 && !still && (nextSpark -= dt * (1 + flames.surge * 5)) <= 0) { nextSpark = rand(0.03, 0.09); puffs.push({ p: world(V(), rand(-6.6, 7.4), rand(-0.6, 1.6), rand(-0.6, 0.6)), v: V(rand(-1.6, 0.3), rand(0.4, 2.2), rand(-0.5, 0.9)), age: 0, life: rand(0.5, 1.4), size: rand(0.03, 0.075), seed: 0, spark: true, ember: 1, chip: Math.random() < 0.6 }); }
  };
  // the glass of the scope catches the light when it looks at the viewer
  function halos() { const k = on.scope.u > 0.98 ? smooth(0.1, 0.9, heading(DIR, 1, 0, 0).z) : 0; if (k > 0.02) glow.puff(toon.groups.lens.localToWorld(A.copy(GLASS).setX(GLASS.x + 0.35)), 1.5, 0, THEMES[dye.to].glass, 4, 0.42 * k); glow.end(); }
  // where the muzzle is, and what of the wall is seen
  function shineOn(t) {
    heading(DIR, 1, 0, 0); world(A, tip(), BORE, 0); G.muzzle.value.copy(A); G.ahead.value.copy(DIR); G.time.value = still ? 20 : t;
    G.shift.value.set(sword.position.x - toon.sword.position.x, sword.position.y - toon.sword.position.y, 0); G.unit.value = unit; toon.line.value = clamp(0.0085 * fitH / 8.4 / (zoom * room) ** 0.75 * 2, 0.004, 0.03);
    const wide = (2 * Math.tan((LENS * Math.PI) / 360) * (camera.position.z - WALL_Z)) / camera.zoom; post.U.window.value.set(camera.position.x, camera.position.y, wide * camera.aspect, wide);
  }

  // ---- hand
  const rest = new THREE.Quaternion(), pose = new THREE.Quaternion(), goal = new THREE.Quaternion(), aim = new THREE.Quaternion(), turn = V(), pan = new THREE.Vector2(), tPan = new THREE.Vector2(), fingers = new Map(), X = V(1), Y = V(0, 1), Z = V(0, 0, 1), LIE = new THREE.Quaternion().setFromAxisAngle(Z, 0.1);
  let zoom = 1, tZoom = 1, free = !still, roll = START, clock = 9, lift = 0, room = 1, hold = 'home', view = -1, trip = null, pinch = null, w = 1, h = 1, unit = 0.01, fitH = VIEW, tap = null;
  const spin = (r) => Q.setFromAxisAngle(Y, r - Math.sin(r * 2) * 0.43 - 0.46).multiply(LIE); // lingers where a broad face is seen a little from the front
  const lay = () => { const a = innerWidth / innerHeight; rest.setFromAxisAngle(X, 0.17); fitH = Math.max(VIEW, LENGTH / a); };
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
    { name: 'Face to face', icon: 'aim', turn: [-2.08, 0.42, 0], at: () => [1.4, -0.35, 0], span: 9.6 },
    { name: 'Muzzle', icon: 'muzzle', turn: [-0.8, 0.2, 0.04], at: () => [6.3, 0.3, 0], span: 4.8 },
    { name: 'Scope', icon: 'scope', turn: [-0.95, 0.24, 0.02], at: () => [0.4, 1.7, 0], span: 4.6 },
    { name: 'Side box', icon: 'casket', turn: [2.75, 0.24, 0.04], at: () => [0.3, 0.5, -0.6], span: 4.4 },
    { name: 'Stock', icon: 'slide', turn: [0.5, 0.18, 0.02], at: () => [-4.1, 0, 0], span: 5 },
  ];
  const centre = V(0.3, 0, 0), frameShot = ({ turn: [side, tip, lean], at, span }) => {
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
    if (k === 'p') return perform(); if (k === 'r') return reload(); if (k === '0' || k === 'home') return again(); if (k === 'd') return takeApart(!apart.want); if (k === 'v') return hush(); if (k === 't') return dots.next(); if (part) return fit(part.id, !on[part.id].want); if (SHOTS[+k - 1]) return go(+k - 1);
    const s = { arrowleft: [-0.22, 0], arrowright: [0.22, 0], arrowup: [0, -0.22], arrowdown: [0, 0.22] }[k]; if (s) { e.preventDefault(); if (hold !== 'step') grab(); hold = 'step'; push(...s); }
  };

  // ---- lights on the metal. They start slowly and shoot away; the faster one is, the longer its tail.
  const dash = (u, c, from, time, a, b, power, tail = 0.09) => { const x = (c - from) / time; if (x < 0 || x > 1) return u.value.set(-99, 1, 0); const speed = ((b - a) * power * x ** (power - 1)) / time; return u.value.set(a + (b - a) * x ** power, 0.35 + speed * tail, smooth(0, 0.1, x)); };
  const lights = (c) => {
    dash(U.sweep, c, 0, 1.75, -8 - 3 * apart.u, 13 + 4 * apart.u, 2);
    if (c < 4) dash(U.edge, c, 0.7, 1, -3, 5.6, 1.9, 0.12); else dash(U.edge, c, 6.9, 1.3, -3, 5.6, 2.1, 0.12);
    if (c < 4) dash(U.ring, c, 0.9, 0.9, -0.3, 7.6, 1.5, 0.12); else dash(U.ring, c, 7.9, 1.2, -0.3, 7.6, 1.6, 0.12);
    if (c < 4) dash(U.charm, c, 0.1, 0.9, -7, 7, 1.4, 0.1); else dash(U.charm, c, 9.6, 1.1, -7, 7, 1.4, 0.1);
  };
  const flare = (c, from, time) => { const x = (c - from) / time; return x < 0 || x > 1 ? 0 : x < 0.22 ? smooth(0, 0.22, x) : (1 - (x - 0.22) / 0.78) ** 1.6; }; // bursts out, dies away
  const star = (i, p, size, holder = 'receiver') => { if (size < 0.5) return post.U.stars.array[i].set(-99, -99, 0, 0); groups[holder].localToWorld(p).project(camera); post.U.stars.array[i].set((p.x * 0.5 + 0.5) * w, (0.5 - p.y * 0.5) * h, Math.round(size), 30 + size * 3); };
  const stars = (c) => {
    const e = U.edge.value, big = clamp(zoom * room, 1, 2.2) * (h / 540), side = DIR.set(0, 0, 1).applyQuaternion(sword.quaternion).z > 0 ? 1 : -1;
    star(0, A.set(7.35, 1.3, 0.3 * side), (flare(c, 1.5, 0.95) * 13 + flare(c, 8, 0.8) * 9) * big * on.muzzle.u, 'muzzle'); // each star sits on its part and goes where that goes
    star(1, A.set(e.x, 1.22, 0.2 * side), e.x > -2.2 && e.x < 2 ? (4 + Math.sin(e.x * 5) * 1.6) * big : 0, 'rail');
    star(2, A.set(-0.4, 2.7, 0.15 * side), on.scope.want ? (flare(c, 0.9, 0.8) * 10 + flare(c, 9.9, 0.9) * 7) * big : 0, 'turret');
    star(3, A.copy(wink.at).setZ(wink.at.z * side), flare(wink.t, 0, 0.5) * 11 * big, wink.on); // a part has snapped in
  };

  // ---- picture
  let firm = 0, place = [0, 0], post = null, stopped = false, time = still ? 3 : 0, last = 0, fresh = true, held = false;
  function resize(fixed = null) {
    const dpr = fixed ? 1 : window.devicePixelRatio || 1, W = fixed || Math.max(1, Math.round(innerWidth * dpr)), H = fixed || Math.max(1, Math.round(innerHeight * dpr)), px = fixed ? 1 : Math.max(1, Math.min(Math.round(PIXEL * dpr), Math.floor(Math.min(W * 1.15, H) / 300)));
    w = Math.ceil(W / px); h = Math.ceil(H / px); renderer.setPixelRatio(1); renderer.setSize(w * px, h * px, false); cv.style.width = `${(w * px) / dpr}px`; cv.style.height = `${(h * px) / dpr}px`; const was = rest.clone(); lay(); if (free || goal.angleTo(was) < 1e-4) goal.copy(rest); if (view >= 0) frameShot(SHOTS[view]);
    camera.aspect = w / h; camera.userData.far = fitH / 2 / Math.tan((LENS * Math.PI) / 360); post.size(w, h, px); post.backdrop(paintBackdrop(w, h, THEMES[dye.to].wall));
  }
  // ---- the looks. A line of light runs from the back to the muzzle and leaves another one behind it.
  const CHANGE = 1.1; let since = CHANGE;
  // Another colour: the old coat burns off, see spill.js, while the wall fades over. One asked for during a change waits for it, and the change hurries
  const dye = { to: 0, k: 1, next: null, end: 9 }, ROOT = document.documentElement.style, UI = ['--mark-is', '--rim-is', '--lit-is'], SPREAD = 0.8, FROM = -0.7;
  const hue = V(...THEMES[0].aura), colour = (n, now = false) => {
    const t = THEMES[n], at = now || still, was = THEMES[dye.to]; t.ui.forEach((c, i) => ROOT.setProperty(UI[i], c)); if (dye.k < 1 && !at) { dye.next = n; return; } dye.next = null; if (n === dye.to && !at) return;
    dye.was = was; dye.to = n; dye.k = at ? 1 : 0; post.backdrop(paintBackdrop(w, h, t.wall), !at); post.dye(t.ramps);

    SPILL.film.value.set(at ? (t.film ? 1 : 0) : SPILL.film.value.y, t.film ? 1 : 0); SPILL.rayWas.value.copy(SPILL.ray.value); SPILL.ray.value.set(...t.ray); hue.set(...(t.aura || THEMES[0].aura)); if (at) AURA.value.copy(hue); const g = new THREE.Color(t.burn || t.dot); SPILL.glow.value.set(g.r, g.g, g.b); SPILL.reach.value = at ? REST : FROM; SPILL.wall.value = at ? 1 : 0; if (!at) { SPILL.seed.value = rand(0, 50); dye.end = apart.p > 0.05 ? 13 : 9; say('come'); }
  };
  // embers fly off where the fire stands: places on the slide, the frame and the grip, tried at random
  const embers = (r, dt) => { if (apart.p > 0.05) return; for (let i = 0; i < dt * 900; i++) { const part = Math.random(), x = part < 0.75 ? rand(-6.2, 6.6) : rand(0.8, 2.4), y = part < 0.75 ? rand(-0.2, 1.1) : rand(-3, 0); if (Math.abs(reached(x, y) - r) > 0.45 || Math.random() < 0.55) continue; puffs.push({ p: world(V(), x, y, rand(-0.5, 0.5)), v: V(rand(-1.2, 1.2) + (x - 0.35) * 0.4, rand(0.6, 3.2), rand(-1, 1.5)), age: 0, life: rand(0.3, 0.85), size: rand(0.02, 0.05), seed: 0, spark: true, ember: true }); } };
  const spill = (dt) => {
    AURA.value.lerp(hue, 1 - Math.exp(-dt * 6));
    if (dye.k >= 1) return; const t = THEMES[dye.to]; dye.k = Math.min(1, dye.k + (dt / SPREAD) * (dye.next === null ? 1 : 2.5)); const r = FROM + (dye.end - FROM) * (0.7 * dye.k + 0.3 * dye.k * dye.k); embers(r, dt); SPILL.reach.value = dye.k === 1 ? REST : r; SPILL.wall.value = smooth(0, 1, dye.k);
    if (dye.k === 1) { if (dye.next !== null) colour(dye.next); }
  };
  const style = (to, now = false) => { const L = post.U.look.value; if (to === L.y && !now) return; L.x = now ? to : L.y; L.y = to; since = now || still ? CHANGE : 0; };
  function change(dt) {
    since = Math.min(CHANGE, since + dt); const k = since / CHANGE, L = post.U.look.value, at = (x) => { body.localToWorld(A.set(x, 0.4, 0)).project(camera); return [(A.x * 0.5 + 0.5) * w, (0.5 - A.y * 0.5) * h]; }, [x0, y0] = at(BACK - 0.3), [x1, y1] = at(MUZZLE + 0.3);
    if (k >= 1) L.x = L.y; L.z = k >= 1 ? 9 : -0.12 + 1.3 * k * k * (3 - 2 * k); post.U.axis.value.set(x0, y0, x1 - x0, y1 - y0); post.seen.forEach((_, n) => { post.seen[n] = L.x === n || L.y === n; });
  }
  const middle = (out) => out.set((BACK + MUZZLE) / 2 + 0.9 * apart.u, 0.1 + 0.25 * here('scope') * (1 - apart.u) - 0.3 * apart.u, 0); // turns round the middle of what is there
  let knob = null, dots = null, undo = null; const EDGES = [[BACK, 0.9], [BACK, -1.4], [MUZZLE, 1.4], [MUZZLE, -0.8], [0.4, -2.1], [-2.6, -1.9]];
  function draw(dt) {
    const age = time - 0.15; wink.t += dt; dress(dt);
    if (free) { roll += dt * TURN; clock = (((roll + 1.9 * TURN) % Math.PI) + Math.PI) % Math.PI / TURN; } else clock = (clock + (still ? 0 : dt)) % ROUND; // turns slowly, lingering on both faces, until somebody takes hold of it
    const target = free ? aim.copy(goal).multiply(spin(roll)) : aim.copy(goal); if (fresh || held) { pose.copy(target); turn.set(0, 0, 0); } else if (trip) travel(dt, target); else steer(dt, target);
    const e = held ? 1 : trip ? 0 : 1 - Math.exp(-dt * 7.5); zoom = 1 / (1 / zoom + (1 / tZoom - 1 / zoom) * e); pan.lerp(tPan, e); // both on the same curve: what lies under the pointer stays there all the way
    unit = fitH / h / (zoom * room); const come = still || held ? 1 : spring(age), beatOf = (time / STUDIO.hover.period) * TAU, sway = still ? 0 : (Math.sin(beatOf) * 0.15 + Math.sin(beatOf * 0.5 + 1) * 0.05) / Math.sqrt(Math.max(1, zoom)), drift = still ? 0 : (Math.sin(beatOf * 0.5) * 0.06) / Math.sqrt(Math.max(1, zoom)), snap = (v) => Math.round(v / unit) * unit;
    shoot(dt, time); spread(dt, time); sword.quaternion.copy(pose); if (kick.a || swap.tilt) sword.quaternion.multiply(Q.setFromAxisAngle(Z, kick.a + swap.tilt * 0.2)).multiply(Q.setFromAxisAngle(X, swap.tilt * -0.3)); heading(DIR, 1, 0, 0); middle(centre);
    const high = sway + lift - (1 - come) * 2.2 - DIR.y * kick.back + kick.up + swap.tilt * 0.5, aside = drift - DIR.x * kick.back; for (const o of all) o.body.position.copy(centre).negate();
    // The gun is drawn on the grid of the art pixels; what is left over goes to post.js, which moves the finished picture of it. So it floats without a step.
    const x = (aside + pan.x) / unit, y = (high + pan.y) / unit, gx = Math.round(x), gy = Math.round(y), px = Math.round(pan.x / unit), py = Math.round(pan.y / unit);
    sword.position.set((gx - px) * unit, (gy - py) * unit, 0);
    // At rest it glides between the screen pixels. While the hand turns, zooms or moves it (not while it turns by itself), it keeps to whole ones, so that every pixel stays sharp in motion.
    const busy = smooth(0.03, 0.16, (free ? 0 : turn.length() * Math.max(1, zoom)) + (trip ? Math.max(0, trip.speed - 0.1) : Math.abs(Math.log(tZoom / zoom)) * 8 + (tPan.distanceTo(pan) / unit) * 0.2)), whole = (v) => v + (Math.round(v * fine) / fine - v) * firm, fine = post.U.fine.value; firm = held ? 0 : firm + (busy - firm) * (1 - Math.exp(-dt * (busy > firm ? 90 : 5)));
    for (const o of others) { o.sword.position.set(sword.position.x + (x - gx) * unit, sword.position.y + (y - gy) * unit, 0); o.sword.quaternion.copy(sword.quaternion); } // it has smooth edges and needs no grid
    post.U.off.value.set(whole(x - gx), whole(gy - y)); place = [(gx + post.U.off.value.x) * fine, (gy - post.U.off.value.y) * fine];
    camera.zoom = zoom * room; camera.position.set(-snap(pan.x), -snap(pan.y), camera.userData.far); camera.near = 14; camera.updateProjectionMatrix(); camera.updateMatrixWorld(); all.forEach((o, n) => { if (n < 2) o.sword.updateMatrixWorld(true); }); SPILL.toGun.value.copy(others[0].body.matrixWorld).invert(); SPILL.fromView.value.multiplyMatrices(SPILL.toGun.value, camera.matrixWorld); SPILL.lens.value.set(1 / camera.projectionMatrix.elements[0], 1 / camera.projectionMatrix.elements[5]); // all[1] also tells where things are, see `world`
    lights(clock); shineOn(time); burn(dt); halos();
    // whichever way it is held, the whole of it stays in the middle of the window, also with a long magazine or a silencer on
    let lo = 1e9, hi = -1e9; const see = (px, py, z = 0) => { A.set(px, py, z).sub(centre).applyQuaternion(pose); const v = A.y * (1 + A.z / 40); lo = Math.min(lo, v); hi = Math.max(hi, v); }; EDGES.forEach(([a, b]) => see(a, b)); see(-0.4, 1.2 + 1.6 * here('scope')); see(3.7, -0.8 - 2.2 * here('bipod')); if (apart.u) { const q = apart.u; see(-9.1 * q, -1.6 * q); see(11.4 * q, 1.6 * q); see(0, 4.9 * q); see(-4, -3.7 * q); see(4, -4.7 * q); }
    if (tZoom < 1.3) { const slow = fresh || held ? 0.5 : 1 - Math.exp(-dt * (apart.p > 0 ? 9 : swap.tilt > 0 ? 7 : 2.6)), spare = post.U.cut.value ? 0 : (78 / innerHeight) * fitH, long = MUZZLE - BACK + apart.u * 6.6, want = (1 - 0.2 * swap.tilt) * Math.min(1, (fitH * 0.95 - spare) / (hi - lo + 0.6), (fitH * camera.aspect * 0.9) / (long + 0.6)), up = clamp((spare - (fitH - (hi - lo) * room) / 2) / room, 0, spare / 2 / room); lift += (-(lo + hi) / 2 + up - lift) * slow; room += (want - room) * (want < room ? (fresh || held ? 0.5 : 1 - Math.exp(-dt * 9)) : slow); }
    fresh = false; U.close.value = zoom * room > 1.8 ? 1 : 0;
    spill(dt); change(dt); stars(clock); post.U.time.value = still ? 20 : time;
    const near = clamp(zoom * room, 0.6, 4); post.U.drop.value.set(10 * near, 17 * near).multiplyScalar(h / 540).multiplyScalar(1 + sway * 0.6); post.U.soft.value = near * (h / 540); post.U.show.value = clamp(age);
    wave.step(dt); if (!blind) post.render();
  }
  // ---- the show: the bare gun puts itself together, fires, comes apart and changes its coat. Key P plays it, a hand on the gun ends it
  let blind = false; const show = { t: -1, n: 0, list: [
    [0, () => { home(); colour(0, true); dots.show(0); for (const k of KIT) fit(k.id, false, true); swap.t = 99; rack.t = 9; takeApart(false); roll = -0.35; }],
    [1.3, () => fit('muzzle', true)], [2.1, () => fit('scope', true)], [2.7, () => fit('bipod', true)], [3.2, () => fit('casket', true)], [4.0, () => fit('fire', true)], [4.9, () => { clock = ROUND - 0.05; }],
    [6.4, () => go(0)], [9.0, () => go(1)], [10.8, () => fire()], [12.0, () => go(2)], [14.0, () => { again(); free = false; goal.setFromAxisAngle(X, 0.12).multiply(Q.setFromAxisAngle(Y, 0.42)); }], [15.0, () => Object.assign(spray, { by: 'show', wait: 0, next: 0 })], [17.0, () => { spray.by = null; }],
    [17.9, () => takeApart(true)], [21.3, () => takeApart(false)], [23.2, () => { colour(1); dots.show(1); }], [24.6, () => { colour(3); dots.show(3); }], [26.0, () => { colour(0); dots.show(0); clock = ROUND - 0.3; }], [29.2, () => { free = true; roll = START; leave(1.2); }], [32, () => { show.t = -1; }],
  ] };
  const perform = () => { Object.assign(show, { t: 0, n: 0 }); kit?.press('show', true); }, direct = (dt) => { if (show.t < 0) { if (show.n) { show.n = 0; kit?.press('show', false); } return; } show.t += dt; while (show.t >= 0 && show.n < show.list.length && show.list[show.n][0] <= show.t) show.list[show.n++][1](); };
  function frame(now) { const dt = Math.min((now - (last || now)) / 1000, 0.05); last = now; time += dt; direct(dt); draw(dt); }
  const wake = () => { if (post) resize(); };
  (async () => {
    await renderer.init(); if (stopped) return renderer.dispose(); post = createPost(renderer, scene, camera, layer, others.map((o) => o.scene), wave); toon.dye(post.ramps); resize();
    knob = createSwitch('nightfall-look', ['Pixel', 'Toon'], style, 'amber'); style(knob.value, true); dots = createDots('nightfall-skin', THEMES, colour); colour(dots.value, true); undo = createViews(again, SHOTS, go, 'amber', '0');
    kit = createKit('nightfall-kit', KIT, KIT.map((k) => k.id), (id, want) => fit(id, want), [{ id: 'apart', name: 'Take apart (D)', icon: 'apart', act: () => takeApart(!apart.want) }, { id: 'show', name: 'Play the show (P)', icon: 'play', act: () => perform() }, { id: 'sound', name: 'Sound (V)', icon: 'sound', act: () => hush(), on: sound.on }], 'amber'); for (const id of kit.value) fit(id, true, true); pose.copy(goal);
    draw(0); draw(0); draw(0); await renderer.backend.device?.queue.onSubmittedWorkDone(); if (stopped) return; // the very first time all shaders are built here, which takes seconds: it appears when that is done instead of freezing on its way in
    addEventListener('resize', wake); addEventListener('keydown', key); addEventListener('keyup', letGo); addEventListener('blur', letGo); addEventListener('pagehide', bye); renderer.setAnimationLoop(frame); requestAnimationFrame(() => cv.classList.add('ready'));
    window.__flat = {
      // the show frame by frame, for a film: `log` gets every sound with its moment
      reel(log = []) { renderer.setAnimationLoop(null); let seed = 7; Math.random = () => { seed = (seed * 16807) % 2147483647; return seed / 2147483647; }; held = false; warm = 0; time = 0; perform(); sound.play = (name, o) => log.push([show.t, name, o]); sound.late = (name, w, o) => log.push([show.t + w, name, o]); sound.tick = (name) => log.push([show.t, name, { gain: 0.8 }]); return log; },
      step(dt, see = true) { renderer._nodes.nodeFrame.update(); time += dt; direct(dt); blind = !see; draw(dt); blind = false; },
      theme: (n) => { colour(n, true); dots.show(n); }, spread(n, t) { colour(n); held = false; for (let i = 0; i < 20; i++) spill(t / 20); held = true; renderer._nodes.nodeFrame.update(); draw(0.0001); }, style: (n, now = true) => { style(n, now); knob.show(n); }, fire, wear(list, open = false) { swap.t = 99; apart.want = open; apart.p = open ? 1 : 0; kit.press('apart', open); for (const k of KIT) { on[k.id].want = false; on[k.id].u = 0; kit.show(k.id, false); } for (const id of list) fit(id, true, true); },
      // the reset, a view, a part or the change of magazines, `t` seconds after it began
      play(what, t) { this.at(4); held = false; what === 'reset' ? again() : what === 'reload' ? reload() : what === 'apart' ? takeApart(!apart.want) : on[what] ? fit(what, !on[what].want) : go(what); const n = Math.max(1, Math.round(t / 0.01)); for (let i = 0; i < n; i++) { renderer._nodes.nodeFrame.update(); time += t / n; draw(t / n); } },
      // one of the views; after: seconds since a shot
      shot(n, when = 5, after = null) { this.at(4, [0, 0, 0]); frameShot(SHOTS[n]); clock = when; pan.copy(tPan); for (let i = 0; i < 3; i++) { renderer._nodes.nodeFrame.update(); draw(0.0001); } if (after !== null) this.after(after); },
      hot(k) { held = false; for (let i = 0; i < 90; i++) { warmth.now = k; shot.t = 0.2; renderer._nodes.nodeFrame.update(); draw(0.016); } held = true; },
      after(t) { shot.t = 9; fire(); const n = Math.max(1, Math.round(t / 0.01)); for (let i = 0; i < n; i++) { renderer._nodes.nodeFrame.update(); draw(t / n); } },
      state: () => ({ eye: camera.position.z, slug: slug.far, dir: slug.dir.toArray(), t: performance.now(), apart: apart.p, swap: swap.t, high: others[0].sword.position.y, side: others[0].sword.position.x, place, turn: turn.length(), pose: pose.toArray(), zoom, room, lift, kick: kick.a, open: groups.bolt.position.x, shells: shells.length, puffs: puffs.length, heat: +HEAT.much.value.toFixed(2), crown: +warmth.crown.toFixed(2), theme: dye.to, on: Object.fromEntries(Object.entries(on).map(([k, s]) => [k, +s.u.toFixed(2)])) }),
      // stops at one moment. pose: turn right, turn up, lean, zoom, shift x, shift y, and the clock of the lights (0 to 13; 5 is quiet)
      at(t, p = null) { renderer.setAnimationLoop(null); held = true; if (p) { const [a = 0, b = 0, c = 0, z = 1, x = 0, y = 0, when = 5] = p; free = false; clock = (when - Math.min(t, 0.5) + ROUND) % ROUND; goal.copy(rest).multiply(spin(0)); push(a, b); goal.multiply(Q.setFromAxisAngle(Z, c)); tZoom = z; tPan.set(x, y); } else { free = true; goal.copy(rest); tZoom = 1; tPan.set(0, 0); } roll = START + t * TURN; shells.length = puffs.length = 0; fresh = true; time = Math.max(0, t - 0.5); const n = Math.round((t - time) / 0.033); if (free) roll -= (t - time) * TURN; for (let i = 0; i < n; i++) { renderer._nodes.nodeFrame.update(); time += (t - (time)) / (n - i); draw(i === n - 1 ? 0.0001 : 0.033); } },
      async time(n = 120) { renderer.setAnimationLoop(null); const q = renderer.backend.device?.queue, a = performance.now(); for (let i = 0; i < n; i++) { renderer._nodes.nodeFrame.update(); time += 1 / 60; draw(1 / 60); if (i % 10 === 9) await q?.onSubmittedWorkDone(); } return (performance.now() - a) / n; },
      async cover(size) { renderer.setAnimationLoop(null); removeEventListener('resize', wake); resize(360); fitH = 14.6; camera.userData.far = fitH / 2 / Math.tan((LENS * Math.PI) / 360); post.U.cut.value = 1; style(0, true); colour(0, true); this.wear(KIT.map((k) => k.id)); this.at(4, [0.05, 0.02, 0.42]); const out = Object.assign(document.createElement('canvas'), { width: size, height: size }), g = out.getContext('2d'); g.imageSmoothingEnabled = false; renderer._nodes.nodeFrame.update(); draw(0); g.drawImage(cv, 0, 0, size, size); return out.toDataURL('image/webp', 0.94); },
    };
  })();
  return { stop() { stopped = true; sound.stop(); knob?.remove(); dots?.remove(); UI.forEach((n) => ROOT.removeProperty(n)); undo?.remove(); kit?.remove(); removeEventListener('resize', wake); removeEventListener('keydown', key); removeEventListener('keyup', letGo); removeEventListener('blur', letGo); removeEventListener('pagehide', bye); renderer.setAnimationLoop(null); cv.classList.remove('ready'); setTimeout(() => { cv.remove(); for (const s of [scene, lights3, ...others.map((o) => o.scene)]) s.traverse((o) => o.geometry?.dispose()); if (post) renderer.dispose(); }, 400); } };
}
