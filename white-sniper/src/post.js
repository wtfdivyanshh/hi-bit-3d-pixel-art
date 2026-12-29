// The picture: a plain studio wall, her shadow on it, her, the fire over her, and all of it either in square pixels with stepped tones or smooth with ink lines.
import * as THREE from 'three/webgpu';
import { Fn, If, abs, atan, clamp, dot, exp, float, floor, fract, length, max, min, mix, mod, mrt, mx_noise_float, output, pass, pow, rtt, sin, smoothstep, step, texture, uniform, uv, vec2, vec3, vec4 } from 'three/tsl';
import { gaussianBlur } from 'three/addons/tsl/display/GaussianBlurNode.js';
import { U } from './look.js';
import { REAL, burning, film } from './real.js';

export function createPost(renderer, scene, camera, gas) {
  const near = { minFilter: THREE.NearestFilter, magFilter: THREE.NearestFilter }, v2 = (x, y) => uniform(new THREE.Vector2(x, y)), v3 = () => uniform(new THREE.Vector3());
  const Q = { size: v2(4, 4), screen: v2(4, 4), eye: v3(), right: v3(), up: v3(), ahead: v3(), flash: uniform(0), show: uniform(1), glow: uniform(1), drop: v2(0.045, 0.045), burst: v3(), tile: uniform(46) };
  const only = new THREE.Layers(); only.set(REAL); const body = pass(scene, camera, { samples: 4 }); body.setLayers(only); { const m = mrt({ output, far: vec4(0) }); m.setBlendMode('far', new THREE.BlendMode(THREE.MaterialBlending)); m.setClearColor('far', 0x000000, 0); body.setMRT(m); } const B = body.getTextureNode('output'), Far = body.getTextureNode('far'), flame = burning(gas);
  const ray = (at) => Q.ahead.add(Q.right.mul(at.x.mul(2).sub(1))).add(Q.up.mul(float(1).sub(at.y.mul(2))));
  const bayer = (g) => { const two = (v) => { const a = floor(v); return fract(a.x.mul(0.5).add(a.y.mul(a.y).mul(0.75))); }; return two(g.mul(0.5)).mul(0.25).add(two(g)); };
  const mask = rtt(Fn(() => vec4(B.sample(uv()).a, 0, 0, 1))(), 4, 4, { depthBuffer: false }), close = gaussianBlur(mask, 1.4, 9).getTextureNode(), wide = gaussianBlur(mask, 4, 16, { resolutionScale: 0.5 }).getTextureNode();
  const blaze = rtt(Fn(() => { const at = uv(), f = Far.sample(at), g = floor(at.mul(Q.size).mul(2)), z = mix(float(40), f.r.div(max(f.a, 0.02)), step(0.4, f.a)); return flame(Q.eye, ray(at), z, fract(dot(g, vec2(0.7548777, 0.5698403)).add(U.time.mul(7.3)))); })(), 4, 4, { depthBuffer: false });
  // the wall: brighter in the middle, thin lines between its tiles, light that falls in from the upper left through thin mist, and what she keeps from it
  const wall = Fn(([at]) => {
    const g = floor(at.mul(Q.size)).toVar(), mid = floor(Q.size.div(2)), d = at.sub(0.5).mul(2).toVar(), r = length(d.mul(vec2(0.82, 0.9))).toVar(), away = exp(r.mul(r).mul(-1.5)).toVar(), half = floor(Q.tile.div(2)), on = step(mod(g.x.sub(mid.x).add(half).add(Q.tile.mul(40)), Q.tile), 0.5).max(step(mod(g.y.sub(mid.y).add(half).add(Q.tile.mul(40)), Q.tile), 0.5));
    const c = mix(U.far, U.wall, away).toVar(); c.assign(mix(c, U.line, on.mul(away.mul(0.65).add(0.35)).mul(0.36))); c.mulAssign(mix(float(1), float(0.66), smoothstep(0.7, 1.5, r)));
    const q = at.sub(0.5).mul(vec2(Q.size.x.div(Q.size.y), 1)).toVar(), t = U.time, to = q.sub(vec2(-1.15, -1.3)), a = atan(to.y, to.x), l = length(to), mist = mx_noise_float(vec3(q.mul(1.5).add(vec2(t.mul(0.085), t.mul(-0.05))), t.mul(0.1))).mul(0.6).add(mx_noise_float(vec3(q.mul(3.7).sub(vec2(t.mul(0.13), t.mul(0.05))), t.mul(0.15))).mul(0.3)).toVar(), bend = a.add(mist.mul(0.045)).add(sin(t.mul(0.21)).mul(0.03)), shaft = smoothstep(-0.35, 0.75, mx_noise_float(vec2(bend.mul(6.5), t.mul(0.13))).mul(0.85).add(mx_noise_float(vec2(bend.mul(17).add(9), t.mul(0.21))).mul(0.3))), beam = smoothstep(0.62, 0.05, abs(a.sub(0.85))).mul(exp(l.mul(-0.85))).mul(shaft.mul(0.85).add(0.15)).mul(mist.mul(1.05).add(0.78));
    const s1 = close.sample(at.sub(Q.drop)).r.mul(0.42), s2 = wide.sample(at.sub(Q.drop.mul(1.8))).r.mul(0.58), keep = s1.oneMinus().mul(s2.oneMinus()).toVar(); c.addAssign(vec3(0.95, 0.93, 1).mul(beam).mul(0.30).mul(keep)); c.mulAssign(keep);
    // a shot throws its light on the wall
    const b = length(at.sub(Q.burst.xy).mul(vec2(Q.size.x.div(Q.size.y), 1))); c.addAssign(vec3(1, 0.50, 0.20).mul(exp(b.mul(-4.2))).mul(Q.burst.z).mul(keep.mul(0.7).add(0.3)).mul(0.34)); return c;
  });
  // px: one step to the next point; quad: take the mean of a square; heavy: how strong the inner ink lines are
  const paint = (at, px, quad) => {
    const S = (T, o) => (quad ? T.sample(o.add(px.mul(vec2(-0.25, -0.25)))).add(T.sample(o.add(px.mul(vec2(0.25, -0.25))))).add(T.sample(o.add(px.mul(vec2(-0.25, 0.25))))).add(T.sample(o.add(px.mul(vec2(0.25, 0.25))))).mul(0.25) : T.sample(o));
    const c = S(B, at).toVar(), f = S(Far, at).toVar(), z = f.r.div(max(f.a, 0.02)).toVar(), n = f.gb.div(max(f.a, 0.02)).toVar(), ink = float(0).toVar(), rim = float(0).toVar(), crease = float(0).toVar(), step1 = quad ? px : px.mul(1.25), got = [[1, 0], [0, 1]].map(([x, y]) => [1, -1].map((k) => Far.sample(at.add(vec2(x * k, y * k).mul(step1))).toVar()));
    for (const [p, q] of got) { const zp = p.r.div(max(p.a, 0.02)), zq = q.r.div(max(q.a, 0.02)), both = step(0.6, p.a).mul(step(0.6, q.a)).mul(step(0.6, f.a)), lap = z.mul(2).sub(zp).sub(zq); ink.assign(max(ink, both.mul(smoothstep(0.012, 0.030, lap.div(z.mul(0.22).max(0.35)))))); rim.assign(max(rim, max(p.a, q.a))); const e = max(length(p.gb.div(max(p.a, 0.02)).sub(n)), length(q.gb.div(max(q.a, 0.02)).sub(n))); crease.assign(max(crease, both.mul(smoothstep(0.55, 1.0, e)))); }
    const lines = max(ink.mul(mix(0.62, 0.92, U.toon)), crease.mul(mix(0.16, 0.62, U.toon))), under = wall(at).toVar(); under.mulAssign(float(1).sub(smoothstep(0.35, 0.8, rim).mul(0.86))); // a dark line all round her
    c.rgb.assign(c.rgb.mul(mix(vec3(1), vec3(0.05, 0.04, 0.06), lines))); const fl = blaze.sample(at).toVar(); return under.mul(c.a.oneMinus()).add(c.rgb).mul(fl.a.oneMinus()).add(film(fl.rgb));
  };
  const light = rtt(Fn(() => { const at = uv(), s = B.sample(at), f = blaze.sample(at); return vec4(max(s.rgb.sub(0.80), 0).mul(1.6).mul(f.a.oneMinus()).add(film(f.rgb).mul(0.62)), 1); })(), 4, 4, { depthBuffer: false }), b1 = gaussianBlur(light, 1.6, 8).getTextureNode(), b2 = gaussianBlur(light, 3.6, 15, { resolutionScale: 0.5 }).getTextureNode();
  const whole = (at, c) => { const o = c.add(b1.sample(at).rgb.mul(0.30).add(b2.sample(at).rgb.mul(0.55)).mul(Q.glow)).toVar(), v = length(at.sub(0.5).mul(vec2(1.05, 0.95))); o.mulAssign(smoothstep(1.05, 0.40, v).mul(0.24).add(0.76)); o.addAssign(vec3(1.2, 0.85, 0.6).mul(Q.flash)); return o; };
  // square pixels: the brightness goes in steps, mixed at the borders in a fixed pattern; the hue stays
  const front = rtt(Fn(() => { const at = uv(), g = floor(at.mul(Q.size)), dz = bayer(g).sub(0.47), c = whole(at, paint(at, vec2(1).div(Q.size), true)).max(0).toVar(), l = pow(max(max(c.r, c.g), max(c.b, 1e-4)), 1 / 2.2).toVar(), N = 21, q = max(floor(l.mul(N).add(dz.mul(0.9)).add(0.5)), 0.6).div(N), inside = smoothstep(0.02, 0.2, B.sample(at).a); c.mulAssign(pow(mix(l, q, inside).div(l), 2.2)); return vec4(c, 1); })(), 4, 4, { depthBuffer: false, ...near });
  const pipeline = new THREE.RenderPipeline(renderer, Fn(() => { const at = uv(), c = vec3(0).toVar(); If(U.toon.lessThan(0.5), () => { c.assign(front.sample(at).rgb); }).Else(() => { c.assign(whole(at, paint(at, vec2(1).div(Q.screen), false))); }); return vec4(c.mul(Q.show), 1); })());
  const back = new THREE.Vector3(), R = new THREE.Vector3(), Uv = new THREE.Vector3();
  return { Q, size(w, h, fine) { Q.size.value.set(w, h); Q.screen.value.set(w * fine, h * fine); front.setSize(w, h); const small = (H) => [Math.max(2, Math.round((H * w) / h)), H]; mask.setSize(...small(200)); light.setSize(...small(270)); blaze.setSize(...small(Math.min(h, 430))); }, render() {
    const k = Math.tan((camera.fov * Math.PI) / 360); camera.matrixWorld.extractBasis(R, Uv, back); Q.eye.value.setFromMatrixPosition(camera.matrixWorld); Q.right.value.copy(R).multiplyScalar(k * camera.aspect); Q.up.value.copy(Uv).multiplyScalar(k); Q.ahead.value.copy(back).negate(); U.ahead.value.copy(Q.ahead.value); pipeline.render();
  } };
}
