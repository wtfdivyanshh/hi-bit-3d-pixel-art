// Pixel art out of real geometry. Materials do not write colours: they write a tone (0..1), the ramp it belongs to and the part it is, and post.js looks the colour up. Seven tones a ramp, hard steps, no blending.
import * as THREE from 'three/webgpu';
import { Fn, abs, attribute, cameraPosition, dot, float, floor, fract, fwidth, length, max, min, mix, mx_noise_float, normalWorld, normalize, positionLocal, positionWorld, reflect, select, shadow, sin, smoothstep, step, uniform, vec2, vec3, vec4 } from 'three/tsl';
import { noise } from './noise.js';

export const ramp = (s) => s.split(' ').map((c) => [0, 2, 4].map((i) => parseInt(c.slice(i, i + 2), 16)));
export const RAMPS = {
  gun: ramp('06070a 0e1015 181b22 262a34 3a404d 626a79 c4ccd8'), rubber: ramp('050609 0b0c11 13151b 1e212a 2e323d 474d5a 7d8593'), steel: ramp('080a0f 141820 262b36 414a59 6c7787 aeb9c7 ffffff'), plate: ramp('06070c 0e1018 181b26 262a38 393f52 596178 a4adc0'),
  gold: ramp('2a1409 563012 8f5a20 c48a35 e6b755 fbdf93 fffbe2'), red: ramp('2c0615 5c0a1e 960f27 cc1c30 ee3d42 ff7c6c ffd9c8'), blade: ramp('07050f 170e30 34207c 6a3ae0 a884ff e4d8ff ffffff'), plum: ramp('120614 2a0f30 4a1c50 6e2f74 96509c c48cc8 f4dcf4'), pale: ramp('3a3058 625688 9488b8 beb4dc ded8f2 f4f0ff ffffff'), mark: ramp('07050f 170e30 34207c 6a3ae0 a884ff e4d8ff ffffff'), flame: ramp('06030e 1b0a42 40189c 7434f0 a678ff dcc8ff ffffff'), blue: ramp('050a24 0b1748 13308c 2257d6 4a8cff 9fd0ff f4fcff'),
};
export const ID = Object.fromEntries(Object.keys(RAMPS).map((k, i) => [k, i]));
export const LIGHT = new THREE.Vector3(-0.42, 0.78, 0.6).normalize();

export const createLights = () => { const off = () => uniform(new THREE.Vector3(-99, 1, 0)); return { sweep: off(), edge: off(), ring: off(), charm: off(), close: uniform(0), plain: uniform(0), flash: uniform(0), burn: uniform(0) }; };
// `U`: the lights, shared by both looks. `finish(tone, ramp, part)`: what a material puts out, the bare numbers for post.js or, in the smooth look, a colour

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
  const blast = () => U.flash.mul(smoothstep(-2, 7, p.x)).mul(N.x.abs().mul(0.3).add(max(N.y, 0).mul(0.35)).add(0.12)); // the flash of a shot on the gun itself
  const pow4 = (x) => x.mul(x).mul(x).mul(x), make = (fn) => { const m = new THREE.MeshBasicNodeMaterial({ side: THREE.DoubleSide }); m.colorNode = Fn(() => { const r = fn(), v = r[0].add(r[2] ? 0 : tone.y).add(blast()).toVar(), id = r[1] ?? tone.x; return finish ? finish(v, id) : vec3(v, id.add(film(N, p.add(away)).mul(0.9)), tone.z); })(); return m; };
  const turnedLight = (m, k) => shine(aux.x.mul(6.283), U.ring, m, k).mul(step(0.5, aux.z)); // only on what is turned, whose aux.z is 1
  // The signature of these pieces: towards its end the fire breaks up into square pixels that drift apart
  const breaks = (m) => { m.alphaTest = 0.5; m.opacityNode = Fn(() => { const u = aux.x, c = floor(positionWorld.mul(9)), h = fract(sin(dot(c, vec3(12.9, 78.2, 37.7))).mul(4375.5)); return step(smoothstep(0.66, 1.04, u).mul(1.05), h.add(0.02)); })(); return m; };
  return { U, run, away, film, make, base: { day, matte, metal, sh, N, V, p, tone, aux }, kinds: {
    matte: make(() => [matte()]), flat: make(() => [day.mul(0.12).add(0.06)]),
    metal: make(() => { const m = metal().toVar(); return [m.add(shine(slant(), U.sweep, m, 1.1)).add(shine(p.x.add(away.x).negate(), U.charm, m, 0.8).mul(step(p.y, 0.7)))]; }),
    // painted steel: dull at rest, a grain of the spray and a few bright scratches from close by, the light runs over it in a wide band
    coat: make(() => {
      const m = metal().toVar(), v = matte().mul(0.78).add(m.mul(0.3)).toVar(), n = mx_noise_float(p.mul(vec3(1.3, 3.4, 2))), scratch = step(0.62, mx_noise_float(vec3(p.x.mul(5).add(p.y.mul(9)), p.y.mul(46).sub(p.x.mul(20)), 3))).mul(U.close);
      v.addAssign(step(0.22, n).mul(0.04)); v.subAssign(step(n, -0.26).mul(0.04)); v.addAssign(scratch.mul(0.12)); const q = run(slant(), U.sweep);
      return [v.add(q.glow.pow(1.4).mul(0.3)).add(q.streaks.mul(0.14)).add(q.core.mul(0.34)).add(q.lead.mul(0.16)).add(run(p.x, U.edge).glow.mul(top()).mul(0.5))];
    }),
    // the glass of the scope: deep, with a cloud of light far inside that moves against the rim as it is turned, and a hard crescent on its front. aux: place on the glass, its radius
    lens: make(() => {
      const q = aux.xy.div(aux.z).toVar(), r = length(q), deep = q.add(vec2(V.z, V.y).mul(0.55)).toVar(), cloud = noise(vec3(deep.mul(0.9), 3)).mul(0.5).add(0.5), side = length(q.sub(vec2(-0.2, -0.24))), moon = smoothstep(0.0, 0.05, float(0.93).sub(r)).mul(smoothstep(0.78, 0.84, side)), spot = smoothstep(0.2, 0.14, length(q.sub(vec2(-0.38, 0.42)))), star = step(0.955, fract(sin(dot(floor(deep.mul(9)), vec2(12.9, 78.2))).mul(4375.5))), g = run(slant(), U.sweep);
      return [float(0.13).add(cloud.mul(0.34)).sub(smoothstep(0.7, 1, r).mul(0.18)).add(moon.mul(0.34)).add(spot.mul(0.6)).add(star.mul(0.22)).add(g.glow.mul(0.3)), null, true];
    }),
    // the painted skin of an aircraft: soft light, thin panel lines, a rivet here and there from close by, a few panels a shade apart
    skin: make(() => {
      const m = metal().toVar(), q = p.toVar(), line = (x, w) => smoothstep(w, w * 0.5, abs(fract(x).sub(0.5))), row = floor(q.x.mul(0.78).add(0.5)), seams = max(line(q.x.mul(0.78).add(1), 0.013), line(q.z.abs().mul(1.05).add(0.12), 0.016).mul(step(0.18, fract(row.mul(0.37))))), patch = fract(sin(dot(vec3(row, floor(q.z.abs().mul(1.05).add(0.62)), step(0, q.y)), vec3(12.9, 78.2, 37.7))).mul(437.5)).sub(0.5).mul(0.07), rivet = step(0.9, sin(q.x.mul(38))).mul(line(q.z.abs().mul(1.05).add(0.17), 0.02)).mul(U.close), g = run(slant(), U.sweep);
      return [matte().mul(0.8).add(m.mul(0.3)).sub(0.085).add(patch).sub(seams.mul(0.17)).sub(rivet.mul(0.1)).add(g.glow.mul(0.16)).add(g.core.mul(0.34)).add(g.lead.mul(0.14))];
    }),
    // the canopy: deep violet glass with a hard band of sky in it that slides as it turns
    glass: make(() => { const R = reflect(V.negate(), N).toVar(), g = run(slant(), U.sweep), up = R.y.add(R.x.mul(0.25)), rim = pow4(float(1).sub(max(dot(N, V), 0))); return [float(0.16).add(step(0.28, up).mul(0.17)).add(step(0.52, up).mul(0.17)).add(smoothstep(0.05, 0.02, abs(up.sub(0.74))).mul(0.4)).add(smoothstep(0.86, 0.95, dot(R, L)).mul(0.6)).add(rim.mul(0.35)).add(g.core.mul(0.6)).add(g.glow.mul(0.25)), null, true]; }),
    // the violet fire, see flames.js. aux: how far along, across (-1 to 1), a number of its own; flow: how it is twisted, which kind (0 dark, 1 white, 2 tongue), how long
    flame: breaks(make(() => {
      const f = attribute('flow', 'vec3'), u = aux.x, v = aux.y, e = abs(v), t = U.burn, run = noise(vec3(v.mul(1.5).add(f.x.mul(0.5)), u.mul(f.z).mul(1.5).sub(t.mul(1.5)), aux.z)).toVar(), thin = noise(vec3(v.mul(4), u.mul(f.z).mul(1.1).sub(t.mul(2.1)), aux.z.add(3))).toVar();
      const rim = smoothstep(0.0, 0.1, e.sub(float(0.8).sub(run.mul(0.3)))), line = step(0.2, thin).mul(0.24).add(step(0.36, thin).mul(0.3)), back = smoothstep(0.1, 0.7, f.x);
      const dark = float(0.05).add(step(0.02, run).mul(0.17)).add(step(0.24, run).mul(0.2)).add(line).add(back.mul(0.3)).add(rim.mul(0.66)).add(smoothstep(0.55, 1, u).mul(0.2)), white = float(0.93).sub(step(0.06, run).mul(0.24)).sub(step(0.3, run).mul(0.24)).sub(rim.mul(0.36)).sub(back.mul(0.26)), tongue = float(0.03).add(step(0.05, run.add(u.mul(0.35)).sub(0.1)).mul(0.2)).add(step(0.3, run.add(u.mul(0.45)).sub(0.1)).mul(0.24)).add(line.mul(0.6)).add(rim.mul(0.72));
      return [mix(mix(dark, white, step(0.5, f.y)), tongue, step(1.5, f.y)), null, true];
    })),
    // steel that has drunk the fire: black along the back, violet currents in the face, a white hot, waving line and edge. aux: how far along, across from the back (0) to the edge (1)
    blade: make(() => {
      const x = aux.x, v = aux.y, t = U.burn, wave = sin(x.mul(5.1)).mul(0.05).add(sin(x.mul(11.7).add(1)).mul(0.03)), line = float(0.7).add(wave), far = smoothstep(3.4, 7, x), n = noise(vec3(x.mul(0.8).sub(t.mul(0.7)), v.mul(2.2).add(x.mul(0.25)), 2)).toVar(), m = metal().toVar(), g = run(slant(), U.sweep);
      const face = float(0.07).add(step(0.0, n.add(far.mul(0.3)).sub(0.05)).mul(0.17)).add(step(0.24, n.add(far.mul(0.25))).mul(0.18)).add(step(0.42, n.add(far.mul(0.2))).mul(0.2)).add(m.mul(0.16)), hot = smoothstep(line.sub(0.03), line.add(0.03), v).mul(0.62).add(smoothstep(0.92, 1, v).mul(0.25)).add(smoothstep(0.03, 0.0, abs(v.sub(line.sub(0.09)))).mul(0.2)), ridge = smoothstep(0.03, 0, abs(v.sub(0.29))).mul(0.3);
      return [face.add(hot).add(ridge).add(g.core.mul(0.7)).add(g.glow.mul(0.35)).add(g.lead.mul(0.4))];
    }),
    // flat silk bands that cross each other; violet light shows in the gaps
    braid: make(() => {
      const a = aux.y.mul(10), b = aux.x.mul(5.2), p1 = fract(b.add(a.mul(0.5))).toVar(), p2 = fract(b.sub(a.mul(0.5))).toVar(), over = step(0.5, fract(floor(b.add(a.mul(0.5))).add(floor(b.sub(a.mul(0.5)))).mul(0.5).add(0.25))), k = mix(p1, p2, over).toVar(), bow = sin(k.mul(3.1416)), gap = step(k, 0.1), thread = step(0.7, sin(k.mul(44))).mul(0.05).mul(U.close), g = run(slant(), U.sweep);
      return [matte().mul(0.55).add(metal().mul(0.3)).add(bow.mul(0.26)).sub(0.02).sub(thread).add(g.core.mul(0.3)).mul(gap.oneMinus()).add(gap.mul(0.55)), mix(tone.x, float(ID.blade), gap)];
    }),
    lacquer: make(() => { const m = metal().toVar(), g = run(slant(), U.sweep), n = noise(vec3(aux.x.mul(0.9), sin(aux.y.mul(6.283)).mul(1.3), 5)); return [matte().mul(0.5).add(m.mul(0.5)).add(step(0.3, n).mul(0.08)).add(g.core.mul(0.5)).add(g.glow.mul(0.2))]; }),
    petal: make(() => [day.mul(0.4).add(0.3).add(max(dot(N, V), 0).mul(0.14)).add(smoothstep(0.55, 1.05, aux.x).mul(0.24)).sub(smoothstep(0.5, 0.1, aux.x).mul(0.22)).add(step(0.4, noise(p.mul(6))).mul(0.07))]),
    leaf: make(() => [matte().mul(0.8).add(metal().mul(0.2))]),
    gem: make(() => { const m = metal().toVar(); return [m.mul(0.55).add(0.34).add(pow4(max(dot(reflect(V.negate(), N), L), 0)).mul(0.4)), null, true]; }),
    grip: make(() => { const k = max(step(0.86, sin(p.y.mul(42).add(p.x.mul(24)))), step(0.86, sin(p.y.mul(42).sub(p.x.mul(24))))), g = run(slant(), U.sweep); return [matte().mul(0.85).add(metal().mul(0.16)).sub(k.mul(0.07)).add(g.core.mul(0.16))]; }),
    knurl: make(() => { const m = metal().toVar(), a = aux.x.mul(26), b = aux.y.mul(7), k = max(step(fract(a.add(b)), 0.3), step(fract(a.sub(b)), 0.3)); return [m.sub(k.mul(0.16)).add(turnedLight(m, 1.2)).add(shine(slant(), U.sweep, m, 1))]; }),
  } };
}
