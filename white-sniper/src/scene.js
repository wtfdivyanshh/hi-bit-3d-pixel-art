// Everything together: light, camera, hands on the page, what she does, and the show.
import * as THREE from 'three/webgpu';
import { THEMES, U, fade, wear } from './look.js';
import { createPost } from './post.js';
import { F as Gas, createReal, loadFire } from './real.js';
import { createGirl, loadGirl } from './girl.js';
import { createFx } from './fx.js';
import { paint } from './paint.js';
import { createSound } from './sound.js';
import { createDots, createKit, createSwitch, createViews } from './switch.js';
import { TAU, V, clamp, lerp, rnd, smooth } from './shapes.js';

const HOME = { yaw: 0.06, pitch: -0.12, dist: 3.7, at: [0.05, 1.03, 0], fov: 41 }, EVERY = 0.125, AIM = 0.62, SHOW = 31; // EVERY: seconds from shot to shot
const key4 = (list, u) => { const n = list.length - 1, x = clamp(u) * n, i = Math.min(n - 1, Math.floor(x)), f = x - i, g = (k) => list[clamp(k, 0, n)], [a, b, c, d] = [g(i - 1), g(i), g(i + 1), g(i + 2)]; return V(...['x', 'y', 'z'].map((k) => 0.5 * (2 * b[k] + (c[k] - a[k]) * f + (2 * a[k] - 5 * b[k] + 4 * c[k] - d[k]) * f * f + (3 * b[k] - a[k] - 3 * c[k] + d[k]) * f ** 3))); };

export default async function create({ still = false } = {}) {
  const cv = document.createElement('canvas'); document.body.append(cv); cv.setAttribute('aria-label', 'A machine girl with pale pink hair, white armour and a white cape holds a rifle longer than she is tall. Hold to fire, drag to turn.'); cv.setAttribute('role', 'img');
  const renderer = new THREE.WebGPURenderer({ canvas: cv, antialias: false }), scene = new THREE.Scene(), camera = new THREE.PerspectiveCamera(41, 1, 0.05, 40); renderer.shadowMap.enabled = true; renderer.shadowMap.type = THREE.BasicShadowMap; wear(0, true);
  await renderer.init(); const [G, gas] = await Promise.all([loadGirl(), loadFire()]), pics = paint(), real = createReal(scene, pics), girl = createGirl(scene, real, G), fx = createFx(scene, real), post = createPost(renderer, scene, camera, gas), Q = post.Q, sound = createSound('sniper-sound');
  { const g = new THREE.PlaneGeometry(4, 4); g.rotateX(-Math.PI / 2); const o = real.put(g, real.M.floor, false); o.renderOrder = 1; o.receiveShadow = true; }

  // ---- size: square art pixels, always a whole number of real ones
  const size = () => { const dpr = devicePixelRatio || 1, W = Math.max(1, Math.round(innerWidth * dpr)), H = Math.max(1, Math.round(innerHeight * dpr)), px = Math.max(1, Math.min(Math.round(H / 500), Math.floor(W / 330))), w = Math.ceil(W / px), h = Math.ceil(H / px), s = Math.max(1, Math.min(px, Math.floor(Math.sqrt(2.4e6 / (w * h))))); renderer.setPixelRatio(1); renderer.setSize(w * s, h * s, false); cv.style.width = `${(w * px) / dpr}px`; cv.style.height = `${(h * px) / dpr}px`; camera.aspect = w / h; post.size(w, h, s); };
  const tall = () => clamp((1.25 - camera.aspect) / 0.8), lens = (fov) => (Math.atan(Math.tan((fov * Math.PI) / 360) * Math.min(1.5, Math.max(1, 1.12 / camera.aspect))) * 360) / Math.PI;

  // ---- what happens
  let time = 0, clock = 0, blind = false, turnTo = 0, turnV = 0, breeze = 1, heat = 0; const show = { t: -1, i: 0 }, aim = { on: false, t: 0, idle: 0 }, gun = { held: false, tap: 0, next: 0, last: 99, run: 0, x: 0, v: 0, jx: 0, jy: 0 }, gust = { v: 0, from: V() }, blink = { next: 3, t: 9 }, tremor = { v: 0 }, apart = { want: 0, v: 0 }, on = { cape: true, scope: true, wind: true }, tmp = V(), lid = { v: 0.10 };
  // a light wind from her right, in slow gusts; every shot pushes hair and cape back
  const wind = (x, y, z, o) => { const s = breeze, g = 0.75 + 0.45 * Math.sin(time * 0.9 - x * 0.8) + 0.25 * Math.sin(time * 2.3 + y * 2 - x * 2), h = 0.35 + Math.min(1, Math.max(0, y)); o.set(1.9 * g * h * s, 0.35 * Math.sin(time * 2.6 + x * 3 + z * 2) * s, (-0.5 + 0.7 * Math.sin(time * 1.4 + y * 3 + x)) * h * s); if (gust.v > 0.01) { const dx = x - gust.from.x, dy = y - gust.from.y, dz = z - gust.from.z, k = gust.v / (dx * dx + dy * dy + dz * dz + 0.5); o.x += dx * k; o.y += dy * k; o.z += dz * k; } };
  const shake = (v) => { tremor.v = Math.max(tremor.v, still ? 0 : v); }, turned = (y) => { let d = (y - girl.yaw) % TAU; if (d > Math.PI) d -= TAU; if (d < -Math.PI) d += TAU; return girl.yaw + d; }, turnY = () => (show.t >= 0 ? 0 : cam.yaw - HOME.yaw);
  const raise = () => { aim.idle = 0; if (apart.want) takeApart(false); if (aim.on) return; aim.on = true; aim.t = 0; turnTo = turned((show.t >= 0 ? HOME.yaw : cam.yaw) + AIM); girl.to('aim', 0.46); sound.play('servo', { gain: 0.5 }); sound.play('cloth', { gain: 0.45 }); };
  const lower = () => { if (!aim.on) return; aim.on = false; turnTo = turned(0); girl.to('stand', 0.95); sound.play('servo', { gain: 0.35 }); sound.play('cloth', { gain: 0.3 }); };
  const at = (x, y, z) => V(x, y, z).applyMatrix4(girl.gunM), dir = (x, y, z) => V(x, y, z).transformDirection(girl.gunM);
  const shoot = () => {
    gun.last = 0; gun.run++; heat = Math.min(1, heat + 0.030); gun.v += 17 * (gun.run < 2 ? 1.35 : 1); gun.jx = rnd(-1, 1); gun.jy = rnd(-0.5, 1); Gas.frame.value = 0; gun.frame = rnd(0, 34); gun.roll = rnd(0, TAU); const m = girl.muzzle.clone(), d = girl.aimed.clone(), up = dir(0, 1, 0), side = dir(0, 0, 1); shake(0.42 + 0.12 * heat); gust.from.copy(m); gust.v = 15;
    fx.burst(m.clone().addScaledVector(d, 0.07), rnd(0.30, 0.42) * (gun.run % 3 ? 1 : 1.25), rnd(0.85, 1.1)); fx.burst(m.clone().addScaledVector(d, 0.24), rnd(0.20, 0.30), 0.8);
    for (const s of [1, -1]) for (let i = 0; i < 3; i++) fx.puff({ p: m.clone().addScaledVector(d, -0.05).addScaledVector(side, s * 0.04), v: side.clone().multiplyScalar(s * rnd(1.6, 3.6)).addScaledVector(up, rnd(-0.3, 1)).addScaledVector(d, rnd(-0.6, 0.5)), size: rnd(0.030, 0.055), life: rnd(0.35, 0.8), thick: 0.34, hot: 0.8, grow: 3.4, drag: 5 });
    for (let i = 0; i < 4; i++) fx.puff({ p: m.clone().addScaledVector(d, rnd(0.1, 0.5)), v: d.clone().multiplyScalar(rnd(1.5, 5)).add(V(rnd(-0.4, 0.4), rnd(-0.1, 0.6), rnd(-0.4, 0.4))), size: rnd(0.045, 0.085), life: rnd(0.6, 1.5), thick: 0.30, hot: 0.6, grow: 2.8, drag: 3.6 });
    for (let i = 0; i < 26; i++) { const k = rnd(0, 1); fx.spark({ p: m.clone(), v: d.clone().multiplyScalar(rnd(3, 15)).addScaledVector(side, rnd(-1, 1) * 3 * k).addScaledVector(up, rnd(-0.8, 1.2) * 3 * k), life: rnd(0.08, 0.45), size: rnd(0.0016, 0.0042), drag: 3 }); }
    fx.eject(at(-0.10, 0.024, 0.045), dir(rnd(-0.25, -0.05), rnd(0.75, 1.1), rnd(0.8, 1.1)).multiplyScalar(rnd(2.2, 2.9)), V(rnd(-9, 9), rnd(-5, 5), rnd(-14, 14)), new THREE.Quaternion().setFromUnitVectors(V(0, 1, 0), d)); fx.puff({ p: at(-0.10, 0.03, 0.05), v: dir(-0.1, 0.6, 1).multiplyScalar(0.9), size: 0.020, life: 0.5, thick: 0.28, grow: 3 });
    sound.play('auto', { gain: 0.85, choke: true, pan: 0.15 });
  };
  const takeApart = (want) => { if (want) { gun.held = false; if (aim.on) lower(); } apart.want = want ? 1 : 0; kit?.press('apart', want); sound.play(want ? 'open' : 'close', { gain: 0.8 }); if (!want) setTimeout(() => show.t < 0 && sound.play('fit', { gain: 0.6 }), 620); };
  const act = (dt) => {
    const film = show.t >= 0; breeze += ((on.wind ? 1 : 0.04) - breeze) * Math.min(1, dt * 1.6); fade(dt);
    // the rifle fires by itself as long as it is held; a tap gives one shot
    if (gun.held || gun.tap) raise(); if (aim.on) { aim.t += dt; aim.idle += dt; if (!gun.held && !gun.tap && !film && aim.idle > 1.5) lower(); } gun.last += dt; gun.next -= dt; if (!gun.held && gun.last > 0.3) { if (gun.run > 5) { sound.play('hiss', { gain: 0.5 }); } gun.run = 0; }
    if (aim.on && aim.t > 0.50 && (gun.held || gun.tap) && dt) { if (gun.next < -dt) gun.next = 0; if (gun.next <= 0) { shoot(); gun.next += EVERY; if (gun.tap) gun.tap--; } aim.idle = 0; }
    for (let i = 0, n = Math.max(1, Math.ceil(dt / 0.006)), h = dt / n; i < n; i++) { gun.v += (-gun.x * 340 - gun.v * 26) * h; gun.x += gun.v * h; } girl.recoil = clamp(gun.x, -0.12, 1.2); girl.bolt = clamp(gun.last / (EVERY * 0.95)); if (gun.last > 1) girl.bolt = 1; const busy = Math.exp(-gun.last * 9); girl.pitch = 0.012 * gun.jy * busy; girl.turn = gun.jx * 0.006 * busy;
    if (!gun.held || gun.last > 0.3) heat = Math.max(0, heat - dt * 0.17); U.heat.value = heat;
    { const k = 80, c = 15; turnV += ((turnTo - girl.yaw) * k - turnV * c) * Math.min(dt, 0.03); girl.yaw += turnV * dt; }
    apart.v += (apart.want - apart.v) * (dt ? 1 - Math.exp(-dt * (apart.want ? 4.2 : 6.5)) : 1); if (Math.abs(apart.want - apart.v) < 0.002) apart.v = apart.want; U.apart.value = apart.v; girl.calmHair = apart.v > 0.1 ? 0.4 : aim.on ? 0.5 : 1;
    // fire at the muzzle: its light on face and armour, and the volume of flame
    const f = gun.last, burn = f < 1 ? Math.exp(-f * 21) : 0; U.fireAt.value.copy(girl.muzzle).addScaledVector(girl.aimed, 0.12); U.fire.value = burn * 0.95; tmp.copy(U.fireAt.value).project(camera); Q.burst.value.set(tmp.x * 0.5 + 0.5, 0.5 - tmp.y * 0.5, burn); Gas.on.value = f < 0.30 ? 1 : 0; { const x = Gas.x.value.copy(girl.aimed), s = V(0, 1, 0).cross(x).normalize(), u = V().crossVectors(x, s), r = gun.roll || 0; Gas.head.value = f * 26 + 0.12; Gas.tail.value = f > 0.05 ? (f - 0.05) * 6 : -1; Gas.frame.value = ((gun.frame || 0) + f * 60) % 34; Gas.size.value.set(0.92, 0.40, 0.40); Gas.at.value.copy(girl.muzzle).addScaledVector(x, -0.03); Gas.z.value.copy(s).multiplyScalar(Math.cos(r)).addScaledVector(u, Math.sin(r)); Gas.y.value.crossVectors(Gas.z.value, x).normalize(); Gas.power.value = 1.9; }
    // after a long burst smoke climbs from the muzzle and off the barrel
    if (dt && heat > 0.06 && f > 0.16 && apart.v < 0.1) { if (Math.random() < dt * 34) fx.puff({ p: girl.muzzle.clone().addScaledVector(girl.aimed, -0.02), v: V(rnd(-0.05, 0.05), rnd(0.15, 0.3), rnd(-0.05, 0.05)).addScaledVector(girl.aimed, 0.10), size: rnd(0.014, 0.022), life: rnd(1.4, 2.6), thick: 0.16 + 0.22 * heat, grow: 3.4, drag: 0.7, rise: 0.34 }); if (Math.random() < dt * 22 * heat) fx.puff({ p: at(rnd(0.7, 1.5), 0.045, rnd(-0.02, 0.02)), v: V(0, rnd(0.1, 0.25), 0), size: rnd(0.012, 0.02), life: rnd(0.9, 1.7), thick: 0.13 + 0.12 * heat, grow: 3, drag: 0.8, rise: 0.3 }); }
    gust.v *= Math.exp(-dt * 7); tremor.v *= Math.exp(-dt * 7);
    blink.next -= dt; blink.t += dt; if (blink.next < 0) { blink.next = rnd(2.4, 5.5); blink.t = 0; } const bl = show.stare ? 0 : smooth(0, 0.07, blink.t) * (1 - smooth(0.12, 0.27, blink.t)); lid.v = lerp(lid.v, aim.on ? 0.34 + 0.16 * busy : 0.27, dt ? 1 - Math.exp(-dt * 12) : 1); girl.shut = Math.round(lerp(lid.v, 1, bl) * 200) / 200; girl.gaze = [0.0011 * Math.sin(time * 0.31), aim.on ? -0.0012 : 0.0003]; U.lens.value = 1 + 0.10 * Math.sin(time * 2.1) + heat * 1.9 + burn * 0.8;
  };

  // ---- the camera: it floats a little; turned by the visitor or sent to a view
  const cam = { yaw: HOME.yaw, pitch: HOME.pitch, dist: HOME.dist, fov: HOME.fov, at: V(...HOME.at), aim: 0 }, to = { yaw: HOME.yaw, pitch: HOME.pitch, dist: HOME.dist, fov: HOME.fov }, spin = { x: 0, y: 0 }; let view = 0, follow = null, blend = 1; const fromAt = V();
  const SHOTS = [
    { name: 'Her face', icon: 'face', at: () => girl.face.clone().add(V(0, 0.012, -0.03)), yaw: () => girl.yaw + (aim.on ? -0.80 : 0.30), pitch: 0.0, dist: 0.80, fov: 32 },
    { name: 'The rifle', icon: 'gun', at: () => at(-0.18, 0.03, 0), yaw: () => girl.yaw + (aim.on ? -1.45 : -0.05), pitch: 0.04, dist: 1.35, fov: 44 },
    { name: 'The cape', icon: 'cape', at: () => girl.place.clone().add(V(0, 0.98, 0)), yaw: () => girl.yaw + 3.75, pitch: 0.04, dist: 3.1, fov: 40 },
  ];
  const go = (i) => { show.t = -1; view = i; const s = i < 0 ? HOME : SHOTS[i], y = typeof s.yaw === 'function' ? s.yaw() : s.yaw; follow = i < 0 ? null : s.at; to.yaw = y + Math.round((cam.yaw - y) / TAU) * TAU; to.pitch = s.pitch; to.dist = s.dist; to.fov = s.fov; spin.x = spin.y = 0; fromAt.copy(cam.at); blend = 0; views?.mark(i + 1); sound.play('turn', { gain: 0.3 }); };
  const wave = (a, b) => Math.sin(clock * a + b) * 0.55 + Math.sin(clock * a * 2.13 + b * 1.7) * 0.28 + Math.sin(clock * a * 4.7 + b * 2.9) * 0.12;
  const float1 = (k, near = 1) => { const t = tremor.v, f = camera.fov / 45; camera.position.x += wave(0.8, 0) * 0.008 * k * near + wave(41, 5) * 0.016 * t * near; camera.position.y += wave(1.0, 2) * 0.007 * k * near + wave(47, 1) * 0.022 * t * near; camera.rotateX((wave(0.9, 7) * 0.0022 * k + wave(43, 3) * 0.011 * t) * f); camera.rotateY((wave(0.7, 9) * 0.0024 * k + wave(37, 8) * 0.010 * t) * f); camera.rotateZ(wave(33, 2) * 0.009 * t); };
  const place = (dt) => {
    const e = dt ? 1 - Math.exp(-dt * 5) : 1, t = tall(); to.yaw += spin.x * dt; to.pitch = clamp(to.pitch + spin.y * dt, -0.28, 1.25); spin.x *= Math.exp(-dt * 3); spin.y *= Math.exp(-dt * 3); for (const k of ['yaw', 'pitch', 'dist', 'fov']) cam[k] += (to[k] - cam[k]) * e; blend = Math.min(1, blend + dt * 1.1); cam.aim += ((aim.on ? 1 : 0) - cam.aim) * (dt ? 1 - Math.exp(-dt * 3.4) : 1);
    // while she aims the picture moves with the rifle and draws back, so that muzzle and flame stay in it
    const mid = girl.place.clone().add(V(0, 0, 0)).addScaledVector(V(Math.sin(turnTo), 0, Math.cos(turnTo)), 0.55), home = V(...HOME.at).add(V(0, 0.02 * t, 0)); home.x = lerp(home.x, mid.x, cam.aim); home.z = lerp(home.z, mid.z * 0.5, cam.aim); const aimAt = follow ? follow() : home; cam.at.lerpVectors(fromAt, aimAt, dt ? smooth(0, 1, blend) : 1); const p = cam.pitch, y = cam.yaw, dist = cam.dist * (1 + (follow ? 0 : 0.06 * t + cam.aim * (0.10 + 0.42 * t)) + apart.v * (follow ? 0.5 : 0.12)), c = Math.cos(p);
    camera.position.set(cam.at.x + Math.sin(y) * c * dist, Math.max(0.06, cam.at.y + Math.sin(p) * dist), cam.at.z + Math.cos(y) * c * dist); camera.up.set(0, 1, 0); camera.fov = lens(cam.fov); camera.lookAt(cam.at); float1(still ? 0 : 1, clamp(dist / 3, 0.25, 1.5));
  };

  // ---- the show: [from second, to second, camera(u from 0 to 1)], and what happens at which second
  const put = (p, a, fov, roll = 0) => { camera.position.copy(p); camera.position.y = Math.max(0.05, camera.position.y); camera.up.set(Math.sin(roll), Math.cos(roll), 0); camera.fov = lens(fov); camera.lookAt(a); }, round = (p, yaw, d, h) => p.clone().add(V(Math.sin(yaw) * d, h, Math.cos(yaw) * d)), F = () => girl.face, B = (x, y, z) => V(x, y, z).applyMatrix4(girl.chestM), S = (u) => smooth(0, 1, u);
  const REEL = [
    [0, 4.6, (u) => { const y = lerp(-0.85, 0.50, S(u)); put(round(V(0.03, 1.06, 0), y, lerp(3.9, 3.35, S(u)), lerp(-0.45, 0.0, u)), V(0.08, 1.10, 0), 42); }],
    [4.6, 7.6, (u) => { const f = F(); put(round(f, lerp(0.75, 0.16, S(u)), lerp(0.66, 0.52, S(u)), lerp(0.05, -0.005, u)), f.clone().add(V(0, 0.012, -0.03)), 34); }],
    [7.6, 9.4, (u) => { const f = F(); put(round(f, lerp(-0.55, -1.15, S(u)), 0.62, lerp(0.10, 0.20, u)), f.clone().add(V(0, 0.045, -0.04)), 34, 0.06); }],
    [9.4, 12.0, (u) => { const s = S(u); put(key4([B(0.62, 1.36, 0.62), B(0.72, 1.10, 0.66), V(0.75, 0.62, 0.72), V(0.72, 0.28, 0.72)], s), key4([B(0.03, 1.33, 0), B(0.03, 1.08, 0), V(0.10, 0.66, 0.0), V(0.12, 0.24, 0.0)], s), 42, lerp(-0.10, 0.06, s)); }],
    [12.0, 15.0, (u) => { const s = S(u); put(key4([at(-0.72, 0.10, 0.60), at(-0.40, 0.10, 0.58), at(0.12, 0.18, 0.56), at(0.80, 0.12, 0.62)], s), key4([at(-0.58, 0, 0), at(-0.38, 0.01, 0), at(0.10, 0.05, 0), at(0.95, 0.02, 0)], s), 44, lerp(-0.22, 0.16, s)); }],
    [15.0, 16.6, (u) => { put(round(V(0, 1.0, 0), lerp(3.35, 4.15, S(u)), 3.0, 0.12), V(0, 1.0, 0), 39); }],
    [16.6, 19.4, (u) => { const s = S(u); put(round(V(0.62, 1.12, 0.20), lerp(0.25, -0.02, s), lerp(3.55, 3.25, s), lerp(-0.35, -0.12, s)), V(0.62, 1.12, 0.10), 41); }],
    [19.4, 21.0, (u) => { const f = F(); put(round(f, girl.yaw + lerp(-1.05, -0.60, u), 0.64, -0.03), f.clone().addScaledVector(girl.aimed, 0.05), 37, 0.05); }],
    [21.0, 22.6, (u) => { put(at(lerp(0.75, 1.0, u), 0.16, 0.75), at(lerp(1.35, 1.45, u), 0.0, 0), 47, lerp(-0.12, 0.02, u)); }],
    [22.6, 24.4, (u) => { put(round(V(0.5, 1.0, 0.1), lerp(-0.35, -0.12, u), lerp(3.2, 3.0, u), -0.55), V(0.55, 1.16, 0.1), 43, lerp(0.09, 0.02, u)); }],
    [24.4, 28.2, (u) => { const s = S(u); put(round(V(0.03, 1.08, 0), lerp(0.62, -0.32, s), lerp(3.7, 4.35, Math.sin(s * 3.14)), 0.05), V(0.05, 1.17, 0), 42); }],
    [28.2, SHOW + 1, (u) => { const s = S(u * 1.1); put(round(V(0.05, 1.05, 0), lerp(-0.32, 0.06, s), lerp(3.7, 3.5, s), 0), V(0.06, 1.10, 0), 41); }],
  ];
  const BEATS = [[4.7, () => sound.play('turn', { gain: 0.3 })], [6.3, () => { blink.t = 0; blink.next = 9; }], [9.4, () => sound.play('servo', { gain: 0.25 })], [12.1, () => sound.play('turn', { gain: 0.3 })], [15.0, () => { gust.from.set(-1.2, 1, 0.4); gust.v = 26; sound.play('cloth', { gain: 0.6 }); }], [16.7, raise], [17.35, () => { gun.held = true; }], [22.9, () => { gun.held = false; }], [24.3, () => { lower(); }], [25.3, () => takeApart(true)], [27.1, () => takeApart(false)], [27.75, () => sound.play('fit', { gain: 0.8 })]];
  const calm = () => { gun.held = false; gun.tap = 0; gun.x = gun.v = 0; gun.last = 99; gun.run = 0; heat = 0; aim.on = false; apart.want = apart.v = 0; cam.aim = 0; gust.v = tremor.v = 0; blink.next = 3; blink.t = 9; fx.clear(); girl.to('stand', 0); girl.yaw = turnTo = turnV = 0; kit?.press('apart', false); };
  const play = () => { calm(); show.t = 0; show.i = 0; follow = null; girl.fresh(); kit?.press('show', true); }, finish = () => { if (show.t < 0) return; show.t = -1; gun.held = false; kit?.press('show', false); Object.assign(cam, { yaw: HOME.yaw, pitch: HOME.pitch, dist: HOME.dist, fov: HOME.fov }); cam.at.set(...HOME.at); go(-1); };

  // ---- one picture
  let slow = 0; const draw = (dt) => {
    clock += dt; time += dt; if (show.t >= 0) { show.t += dt; while (show.i < BEATS.length && BEATS[show.i][0] <= show.t) BEATS[show.i++][1](); if (show.t > SHOW) finish(); }
    act(dt); girl.step(dt, time, wind); fx.step(dt, wind, (n, p) => { if (n < 3) sound.play('shell', { gain: (n ? 0.16 : 0.34) * rnd(0.7, 1), pan: clamp(p.x * 0.4, -0.7, 0.7) }); });
    if (show.t >= 0) { const r = REEL.find(([a, b]) => show.t >= a && show.t < b) || REEL.at(-1); r[2](clamp((show.t - r[0]) / (r[1] - r[0]))); float1(0.7, 0.8); } else place(dt);
    camera.updateProjectionMatrix(); camera.updateMatrixWorld(true); const y = Math.atan2(camera.position.x - girl.place.x, camera.position.z - girl.place.z); real.follow(tmp.set(girl.place.x, 1.05, girl.place.z), show.t >= 0 && camera.position.distanceTo(girl.face) < 1 ? Math.atan2(camera.matrixWorld.elements[8], camera.matrixWorld.elements[10]) : y); if (!blind) post.render();
  };
  // ---- parts, looks, bars
  const fit = (id, want, quiet = false) => { on[id] = want; if (id === 'cape') { for (const m of girl.cape.meshes) m.visible = want; if (want && !quiet) girl.cape.fresh(); } if (id === 'scope') girl.P.gunO.visible = want; if (!quiet) { kit.show(id, want); sound.play(id === 'cape' ? 'cloth' : id === 'wind' ? 'turn' : 'fit', { gain: 0.5 }); } };
  let kit = null, views = null, knob = null, dots = null; const style = (n) => { U.toon.value = n; cv.classList.toggle('smooth', n === 1); }, colour = (n, now = false) => { wear(n, now === true); if (now !== true) sound.play('fit', { gain: 0.4 }); }, hush = () => { sound.set(!sound.on); kit.press('sound', sound.on); };
  knob = createSwitch('sniper-look', ['Pixel', 'Toon'], (n) => { style(n); sound.play('turn', { gain: 0.25 }); }, 'amber'); style(knob.value); dots = createDots('sniper-skin', THEMES, colour); colour(dots.value, true); views = createViews(() => { finish(); if (apart.want) takeApart(false); go(-1); }, SHOTS, (i) => { finish(); go(i); }, 'amber', 'R');
  kit = createKit('sniper-kit', [{ id: 'cape', name: 'Cape (C)', icon: 'cape' }, { id: 'scope', name: 'Scope (O)', icon: 'scope' }, { id: 'wind', name: 'Wind (W)', icon: 'wind' }], ['cape', 'scope', 'wind'], fit, [{ id: 'apart', name: 'Take apart (D)', icon: 'apart', act: () => { finish(); takeApart(!apart.want); } }, { id: 'show', name: 'Play the show (P)', icon: 'play', act: () => (show.t >= 0 ? finish() : play()) }, { id: 'sound', name: 'Sound (V)', icon: 'sound', act: hush, on: sound.on }], 'amber'); for (const id of ['cape', 'scope', 'wind']) fit(id, kit.value.includes(id), true);

  // ---- hands: hold to fire, drag to turn, two fingers or the wheel to come closer
  const fingers = new Map(); let press = null, pinch = 0; const HOLD = 130;
  const loose = () => { press = null; gun.held = false; cv.classList.remove('dragging'); };
  cv.addEventListener('pointerdown', (e) => { if (e.button > 0) return; try { cv.setPointerCapture(e.pointerId); } catch { /* gone already */ } fingers.set(e.pointerId, [e.clientX, e.clientY]); finish(); if (fingers.size === 2) { loose(); const [a, b] = [...fingers.values()]; pinch = Math.hypot(a[0] - b[0], a[1] - b[1]); return; } if (fingers.size > 1) return; spin.x = spin.y = 0; press = { x: e.clientX, y: e.clientY, turn: false, fire: false, at: performance.now(), seen: 0 }; });
  // asked once in every picture, not by a clock: on a slow phone a finger that already moves must not fire
  const holding = () => { if (press && !press.turn && !press.fire && ++press.seen > 2 && performance.now() - press.at > HOLD) { press.fire = true; gun.held = true; } };
  cv.addEventListener('pointermove', (e) => { const was = fingers.get(e.pointerId); if (!was) return; const dx = e.clientX - was[0], dy = e.clientY - was[1]; fingers.set(e.pointerId, [e.clientX, e.clientY]); if (fingers.size === 2) { const [a, b] = [...fingers.values()], d = Math.hypot(a[0] - b[0], a[1] - b[1]); if (pinch) zoom(pinch / Math.max(20, d)); pinch = d; return; } if (!press) return; if (!press.turn && Math.hypot(e.clientX - press.x, e.clientY - press.y) > (e.pointerType === 'mouse' ? 5 : 9)) { press.turn = true; cv.classList.add('dragging'); views.mark(-1); } if (press.turn) { const k = 5.2 / Math.min(innerWidth, innerHeight * 1.4); to.yaw -= dx * k; to.pitch = clamp(to.pitch + dy * k * 0.8, -0.28, 1.25); spin.x = -dx * k * 12; spin.y = dy * k * 8; } });
  const up = (e) => { if (!fingers.delete(e.pointerId)) return; pinch = 0; if (press && !press.turn && !press.fire && e.type === 'pointerup') gun.tap = 1; loose(); }; for (const n of ['pointerup', 'pointercancel', 'lostpointercapture']) cv.addEventListener(n, up); cv.addEventListener('contextmenu', (e) => e.preventDefault());
  const zoom = (k) => { to.dist = clamp(to.dist * k, 0.5, 6.5); }; cv.addEventListener('wheel', (e) => { e.preventDefault(); finish(); zoom(Math.exp(clamp(e.deltaY, -120, 120) * 0.0016)); }, { passive: false });
  // Tab fires too, as long as no button is chosen; Shift+Tab still walks to the buttons
  const FIRE = new Set(['Space', 'KeyF', 'Tab']), idle = () => !document.activeElement || document.activeElement === document.body; let downAt = 0;
  addEventListener('keydown', (e) => { if (e.ctrlKey || e.metaKey || e.altKey) return; if (FIRE.has(e.code) && !e.shiftKey && idle()) { e.preventDefault(); if (e.repeat) return; finish(); downAt = performance.now(); gun.held = true; return; } if (e.repeat) return; const n = +e.key; if (n >= 1 && n <= SHOTS.length) { finish(); return go(n - 1); }
    ({ KeyR: () => { finish(); if (apart.want) takeApart(false); go(-1); }, Digit0: () => go(-1), KeyD: () => { finish(); takeApart(!apart.want); }, KeyP: () => (show.t >= 0 ? finish() : play()), KeyV: hush, KeyT: () => dots.next(e.shiftKey ? -1 : 1), KeyC: () => fit('cape', !on.cape), KeyO: () => fit('scope', !on.scope), KeyW: () => fit('wind', !on.wind), Escape: finish })[e.code]?.(); });
  addEventListener('keyup', (e) => { if (!FIRE.has(e.code) || !gun.held || press) return; gun.held = false; if (gun.run === 0 || performance.now() - downAt < HOLD) gun.tap = gun.run ? 0 : 1; }); addEventListener('blur', () => { loose(); fingers.clear(); });

  // ---- off we go
  size(); addEventListener('resize', size); girl.to('stand', 0); let last = 0; const frame = (now) => { const dt = Math.min(0.05, (now - last) / 1000 || 0); last = now; holding(); draw(dt); };
  for (let i = 0; i < 30; i++) { blind = true; draw(1 / 60); } blind = false; draw(0); cv.classList.add('ready'); renderer.setAnimationLoop(frame);
  const settle = (n) => { blind = true; for (let i = 0; i < n; i++) draw(1 / 60); blind = false; }, see = () => { renderer._nodes.nodeFrame.update(); post.render(); };
  // for tests: tools/shot.mjs, tools/film.mjs
  window.__flat = { U, Q, girl, camera, cam, to, on, go: (i) => { go(i); settle(110); see(); }, wear, style, fit, takeApart, play,
    state: () => ({ held: gun.held, tap: gun.tap, run: gun.run, heat, aim: aim.on, pose: girl.pose, apart: apart.v, show: show.t, view, yaw: to.yaw, dist: to.dist, toon: U.toon.value, sound: sound.on, on: { ...on } }), stop: () => renderer.setAnimationLoop(null), hold: (v) => { gun.held = v; }, tap: () => { gun.tap = 1; },
    at(t = 4, o = {}) { renderer.setAnimationLoop(null); calm(); show.t = -1; time = clock = t; if (o.fire != null) { raise(); } girl.fresh(); settle(o.n ?? 20); if (o.fire) { gun.held = true; settle(Math.round((o.fire + 0.5) * 60)); let k = 0; while (gun.last > 0.02 && k++ < 60) settle(1); } if (o.cam) { const c = o.cam; camera.position.set(c[0], c[1], c[2]); camera.up.set(0, 1, 0); camera.fov = c[6]; camera.lookAt(c[3], c[4], c[5]); camera.updateProjectionMatrix(); camera.updateMatrixWorld(true); real.follow(V(0, 1.05, 0), Math.atan2(c[0], c[2])); } see(); }, see,
    run: (n) => { settle(n); see(); }, reel(log = []) { Gas.steps.value = 72; document.querySelectorAll('.bar,.switch,.dots').forEach((b) => { b.style.display = 'none'; }); renderer.setAnimationLoop(null); let seed = 7; Math.random = () => { seed = (seed * 16807) % 2147483647; return seed / 2147483647; }; sound.play = (name, o) => log.push([show.t, name, o]); sound.fade = () => {}; time = clock = 0; play(); return log; }, step(dt, see1 = true) { renderer._nodes.nodeFrame.update(); blind = !see1; draw(dt); blind = false; },
    time(n = 60) { renderer.setAnimationLoop(null); const a = performance.now(); blind = true; for (let i = 0; i < n; i++) draw(1 / 60); blind = false; return (performance.now() - a) / n; },
  };
}
