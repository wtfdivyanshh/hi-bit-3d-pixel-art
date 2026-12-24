// Pixel art out of real geometry. Materials do not write colours: they write a tone (0..1), the ramp it belongs to and the part it is, and post.js looks the colour up. Seven tones a ramp, hard steps, no blending.
import * as THREE from 'three/webgpu';
import { Fn, abs, attribute, cameraPosition, dot, float, floor, fract, fwidth, length, max, min, mix, mx_noise_float, normalWorld, normalize, positionLocal, positionWorld, reflect, select, shadow, sin, smoothstep, step, uniform, vec2, vec3, vec4 } from 'three/tsl';
import { noise } from './noise.js';

export const ramp = (s) => s.split(' ').map((c) => [0, 2, 4].map((i) => parseInt(c.slice(i, i + 2), 16)));
export const RAMPS = {
  gun: ramp('0b0d13 171b24 262c38 3a4252 566072 8691a4 d3dbe6'), rubber: ramp('07080c 10121a 1a1d27 292d3a 3d4353 5a6275 8a93a6'), steel: ramp('12161e 262d3a 434d5e 68768a 98a7ba cfdae6 ffffff'),
  wood: ramp('260d0c 4a1a12 78301a a64c24 cc7034 e89c55 ffd59a'), gold: ramp('331510 673016 a75f1f d6942c f2c14a fce28a fffbdc'), red: ramp('2c0615 5c0a1e 960f27 cc1c30 ee3d42 ff7c6c ffd9c8'),
  snow: ramp('2f3b63 4f6494 7b95c4 a9c3e4 d3e6f7 f1f9ff ffffff'), green: ramp('06190f 0c3320 15532f 24793c 45a34c 86cd6c dcf6ae'), blue: ramp('0a1440 14297a 1f49b8 3478ea 62aaff a6d6ff f2fbff'),
};
export const ID = Object.fromEntries(Object.keys(RAMPS).map((k, i) => [k, i]));
export const LIGHT = new THREE.Vector3(-0.42, 0.78, 0.6).normalize();

export const createLights = () => { const off = () => uniform(new THREE.Vector3(-99, 1, 0)); return { sweep: off(), edge: off(), ring: off(), charm: off(), close: uniform(0), plain: uniform(0), flash: uniform(0), blink: uniform(0), glowing: uniform(1) }; };
// `U`: the lights, shared by both looks. `finish(tone, ramp, part)`: what a material puts out, the bare numbers for post.js or, in the smooth look, a colour
// how bright a bulb is: they take turns, each fades in quickly and dies slowly. The same for the glow round it, in index.js
const blink = (i, t) => { const k = fract(t.mul(0.55).sub(i.mul(0.27))); return smoothstep(0, 0.1, k).mul(smoothstep(0.95, 0.35, k)); };
export const blinkAt = (i, t) => { const k = (((t * 0.55 - i * 0.27) % 1) + 1) % 1, s = (a, b, x) => { const q = Math.min(1, Math.max(0, (x - a) / (b - a))); return q * q * (3 - 2 * q); }; return s(0, 0.1, k) * s(0.95, 0.35, k); };

export function createLook(sun, U = createLights(), finish = null) {
  const L = vec3(...LIGHT.toArray()), sh = smoothstep(0.08, 0.92, shadow(sun));
  const tone = attribute('tone', 'vec3'), aux = attribute('aux', 'vec3'), p = positionLocal, N = normalize(normalWorld), V = normalize(cameraPosition.sub(positionWorld)); // tone: ramp, bias, part. aux: where on the part, see model.js
  const day = max(dot(N, L), 0).mul(mix(float(0.22), float(1), sh)).toVar(), matte = () => day.mul(0.54).add(0.23).add(N.y.mul(0.07)).add(max(dot(N, V), 0).mul(0.08));
  const metal = () => {
    const R = reflect(V.negate(), N).toVar(), lamp = smoothstep(0.5, 0.86, dot(R, L)), strip = smoothstep(0.16, 0.05, abs(R.x.add(R.y.mul(0.35)).sub(0.42)));
    return R.y.mul(0.2).add(0.3).add(lamp.mul(0.42)).add(strip.mul(0.2)).add(sin(R.x.mul(7).add(R.y.mul(3))).mul(0.07)).mul(mix(float(0.68), float(1), sh)).add(day.mul(0.16));
  };
  // Light that runs over the metal. Each is (where it is, how long its tail is, how strong): `sweep` from the back to the muzzle, `edge` along the top of the slide, `ring` round what is turned, `charm` over the levers.
  const run = (s, g) => {
    const x = s.sub(g.x).toVar(), back = x.negate().div(g.y).toVar(), line = (at, wide) => smoothstep(wide, wide * 0.6, abs(x.sub(at)));
    return { glow: select(x.greaterThan(0), smoothstep(0.3, 0, x), smoothstep(1, 0, back)).mul(g.z), core: line(-0.04, 0.085).mul(g.z), lead: line(0.3, 0.026).mul(g.z), streaks: max(smoothstep(0.045, 0.025, abs(back.sub(0.3).mul(g.y))), smoothstep(0.03, 0.016, abs(back.sub(0.55).mul(g.y)))).mul(g.z) };
  };
  const shine = (s, g, form, k = 1) => { const q = run(s, g); return q.glow.mul(q.glow).mul(0.24 * k).mul(form.mul(1.3).add(0.15)).add(q.core.mul(0.38 * k).mul(form.mul(0.9).add(0.35))).add(q.lead.mul(0.16 * k)); };
  // `away`: how far the part being drawn has gone from its place, so that a light crosses the gun from the back to the front also when it is taken apart
  const away = uniform(new THREE.Vector3()).onObjectUpdate(({ object }, self) => { const v = self.value.set(0, 0, 0); for (let o = object.parent; o?.userData.piece; o = o.parent) v.add(o.position); });
  // Colour of a thin film, 0 to 1 once round the colours: it wanders with the angle and a little from place to place. The pixel look carries it in the fraction of the ramp's number, see `colour` in post.js
  const film = (n, q) => fract(dot(n, V).mul(0.9).add(n.x.mul(0.5)).add(n.y.mul(0.35)).add(q.x.mul(0.17)).add(q.y.mul(0.1)).add(noise(q.mul(0.6)).mul(0.3)).add(2));
  const slant = () => { const q = p.add(away); return q.x.add(q.y.mul(0.55)).add(q.z.mul(0.2)); }, top = () => smoothstep(1.0, 1.1, p.y).mul(step(p.y, 1.4));
  const blast = () => U.flash.mul(smoothstep(0, 7, p.x)).mul(N.x.abs().mul(0.3).add(max(N.y, 0).mul(0.35)).add(0.12)); // the flash of a shot on the gun itself
  const make = (fn) => { const m = new THREE.MeshBasicNodeMaterial({ side: THREE.DoubleSide }); m.colorNode = Fn(() => { const r = fn(), v = r[0].add(r[2] ? 0 : tone.y).add(blast()).toVar(), id = r[1] ?? tone.x; return finish ? finish(v, id) : vec3(v, id.add(film(N, p.add(away)).mul(0.9)), tone.z); })(); return m; };
  const turnedLight = (m, k) => shine(aux.x.mul(6.283), U.ring, m, k).mul(step(0.5, aux.z)); // only on what is turned, whose aux.z is 1
  return { U, run, away, film, make, base: { day, matte, metal, sh, N, V, p, tone, aux }, kinds: {
    matte: make(() => [matte()]), flat: make(() => [day.mul(0.12).add(0.06)]),
    metal: make(() => { const m = metal().toVar(); return [m.add(shine(slant(), U.sweep, m, 1.1)).add(shine(p.x.add(away.x).negate(), U.charm, m, 0.8).mul(step(p.y, 0.7)))]; }),
    // painted steel: dull at rest, a grain of the spray and a few bright scratches from close by, the light runs over it in a wide band
    coat: make(() => {
      const m = metal().toVar(), v = matte().mul(0.78).add(m.mul(0.3)).toVar(), n = mx_noise_float(p.mul(vec3(1.3, 3.4, 2))), scratch = step(0.62, mx_noise_float(vec3(p.x.mul(5).add(p.y.mul(9)), p.y.mul(46).sub(p.x.mul(20)), 3))).mul(U.close);
      v.addAssign(step(0.22, n).mul(0.04)); v.subAssign(step(n, -0.26).mul(0.04)); v.addAssign(scratch.mul(0.12)); const q = run(slant(), U.sweep);
      return [v.add(q.glow.pow(1.4).mul(0.3)).add(q.streaks.mul(0.14)).add(q.core.mul(0.34)).add(q.lead.mul(0.16)).add(run(p.x, U.edge).glow.mul(top()).mul(0.5))];
    }),
    // oiled walnut: long grain that runs with the wood, a few dark pores, and a soft gloss over it
    wood: make(() => {
      const q = p.toVar(), flow = noise(q.mul(vec3(0.5, 1.6, 1.6))).mul(1.5).toVar(), ring = sin(q.y.mul(17).add(q.x.mul(2.2)).add(q.z.mul(9)).add(flow.mul(7))).toVar(), pore = step(0.45, noise(q.mul(vec3(2.4, 21, 21)))).mul(U.close.mul(0.5).add(0.5));
      const m = metal().toVar(), v = matte().mul(0.92).add(m.mul(0.16)).toVar(); v.addAssign(step(0.72, ring).mul(-0.13)); v.addAssign(step(ring, -0.8).mul(0.06)); v.subAssign(pore.mul(0.1)); const g = run(slant(), U.sweep); return [v.add(g.glow.pow(1.5).mul(0.2)).add(g.core.mul(0.16))];
    }),
    // boiled sugar: a broad red stripe and a thin one, slanting round it
    candy: make(() => { const k = fract(aux.x.add(aux.y.mul(0.62)).add(aux.z.mul(0.35)).mul(1.02)).toVar(), red = max(step(k, 0.46), step(0.62, k).mul(step(k, 0.72))), m = metal().toVar(), g = run(slant(), U.sweep); return [matte().mul(0.82).add(m.mul(0.3)).add(mix(float(0.12), float(-0.02), red)).add(g.glow.mul(0.2)).add(g.core.mul(0.24)), mix(float(ID.snow), float(ID.red), red)]; }),
    swirl: make(() => { const red = step(fract(aux.x.mul(4).add(aux.y.mul(3.5))), 0.5); return [matte().mul(0.85).add(metal().mul(0.25)), mix(float(ID.snow), float(ID.red), red)]; }),
    // snow: soft, never quite dark, with single grains that catch the light as it turns
    snow: make(() => { const g = floor(p.mul(24)), h = fract(sin(dot(g, vec3(12.9, 78.2, 37.7))).mul(4375.5)), spark = step(0.975, h).mul(step(0.8, sin(h.mul(900).add(N.x.mul(14)).add(V.x.mul(30))))); return [day.mul(0.44).add(0.36).add(N.y.mul(0.12)).add(noise(p.mul(3)).mul(0.08)).add(spark.mul(0.4))]; }),
    fur: make(() => [day.mul(0.42).add(0.36).add(N.y.mul(0.12)).add(noise(p.mul(11)).mul(0.26))]),
    cloth: make(() => [matte().mul(0.95).add(noise(p.mul(7)).mul(0.07)).add(float(1).sub(abs(dot(N, V))).pow(3).mul(0.2))]),
    leaf: make(() => [matte().mul(0.8).add(metal().mul(0.3))]),
    bulb: make(() => { const lit = blink(aux.x, U.blink).mul(U.glowing); return [mix(matte().mul(0.7), float(0.62).add(abs(dot(N, V)).mul(0.36)), lit), null, true]; }),
    knurl: make(() => { const m = metal().toVar(), a = aux.x.mul(26), b = aux.y.mul(7), k = max(step(fract(a.add(b)), 0.3), step(fract(a.sub(b)), 0.3)); return [m.sub(k.mul(0.16)).add(turnedLight(m, 1.2)).add(shine(slant(), U.sweep, m, 1))]; }),
  } };
}
