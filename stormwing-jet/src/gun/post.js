// From tones to pixel art: colours out of the ramps, outlines, and the flat backdrop with the shadow of the gun on it.
import * as THREE from 'three/webgpu';
import { Fn, If, abs, atan, clamp, cos, dot, exp, float, floor, fract, length, max, min, mix, mrt, mx_noise_float, normalView, output, pass, rtt, sin, smoothstep, step, texture, uniform, uniformArray, uv, vec2, vec3, vec4 } from 'three/tsl';
import { gaussianBlur } from 'three/addons/tsl/display/GaussianBlurNode.js';
import { ID, LIGHT, RAMPS } from './look.js';
import { RED, WALL_Z } from './glow.js';
import { AURA } from './aura.js';
import { SPILL, burnt, filmed, fired, onGun } from './spill.js';
import { glowing, heat } from './heat.js';

const ROWS = Object.keys(RAMPS).length;
export function createPost(renderer, scene, camera, glow, others, wave) { // glow: { scene, fill(hide) }, the light that is laid over the pixel look; others: scenes of the looks that are drawn in screen pixels with smooth edges
  // the first ROWS rows: the ramps as they are now; the next: as they were before the last change of theme
  const data = new Uint8Array(8 * ROWS * 2 * 4), dye = (all) => { data.copyWithin(8 * ROWS * 4, 0, 8 * ROWS * 4); Object.keys(RAMPS).map((n) => all[n]).forEach((r, j) => { for (let i = 0; i < 8; i++) data.set([...(i < 7 ? r[i] : r[0].map((v) => v * 0.6)), 255], (j * 8 + i) * 4); }); }; // the eighth is the outline
  dye(RAMPS); dye(RAMPS);
  const ramps = new THREE.DataTexture(data, 8, ROWS * 2); ramps.colorSpace = THREE.SRGBColorSpace; ramps.needsUpdate = true;
  const U = { size: uniform(new THREE.Vector2(1, 1)), drop: uniform(new THREE.Vector2(10, 16)), soft: uniform(1), stars: uniformArray(Array.from({ length: 4 }, () => new THREE.Vector4(-99, -99, 0, 0)), 'vec4'), time: uniform(0), fly: uniform(new THREE.Vector4()), air: [0, 1, 2].map(() => uniform(new THREE.Vector3(1, 1, 1))), cut: uniform(0), show: uniform(1), off: uniform(new THREE.Vector2()), fine: uniform(2), look: uniform(new THREE.Vector3(0, 0, 9)), axis: uniform(new THREE.Vector4(0, 0, 1, 0)), window: uniform(new THREE.Vector4(0, 0, 1, 1)), hit: uniform(new THREE.Vector4(0, 0, 0, 0)), aura: AURA }; const G = glow.G; // window: middle and size of what is seen of the wall, in the world. hit: where the laser meets the wall, and how strong // off: how far the gun stands beside the grid of the art pixels, in art pixels; fine: screen pixels in one of them
  const wall = texture(new THREE.DataTexture(new Uint8Array([30, 30, 32, 255]), 1, 1)), wallWas = texture(new THREE.DataTexture(new Uint8Array([30, 30, 32, 255]), 1, 1));
  const view = pass(scene, camera, { minFilter: THREE.NearestFilter, magFilter: THREE.NearestFilter }); view.setMRT(mrt({ output, normal: vec4(normalView, 1) }));
  const T = view.getTextureNode('output'), Nn = view.getTextureNode('normal'), D = view.getTextureNode('depth'), near = camera.near, far = camera.far;
  // The other looks (blocks.js) in screen pixels with smooth edges. `look`: the look before, the look after (0 pixel art, then the others), and how far the change has come along the gun (0 at its end, 1 at its point); `axis`: end of the gun and the way to its point, in art pixels.
  const solids = others.map((s) => pass(s, camera, { samples: 4 })), pictures = solids.map((p) => p.getTextureNode('output')), seen = [true, ...others.map(() => true)];
  [view, ...solids].forEach((node, k) => { const go = node.updateBefore.bind(node); let ready = 0; node.updateBefore = (f) => { if (seen[k] || (k === 0 && wave.busy) || ready < 2) { ready++; return go(f); } }; }); // what cannot be seen is not drawn; the first also tells the wave of a shot where the gun is
  const along = (at) => { const p = floor(at.mul(U.size).div(4)).mul(4).add(2).sub(U.axis.xy), n = fract(sin(dot(floor(at.mul(U.size).div(4)), vec2(12.9, 78.2))).mul(4375.5)); return dot(p, U.axis.zw).div(max(dot(U.axis.zw, U.axis.zw), 900)).add(n.sub(0.5).mul(0.035)); };
  const share = (at, k) => { const is = (v) => step(abs(v.sub(k)), 0.5); return mix(is(U.look.x), is(U.look.y), step(along(at), U.look.z)); }; // 1 where look k is seen
  const smooth = (at) => { let c = vec4(0); pictures.forEach((p, k) => { c = c.add(p.sample(at).mul(share(at, k + 1))); }); return c; };
  const isFire = (id) => step(abs(floor(id.add(0.04)).sub(ID.flame)), 0.5); // red: where the fire is, alpha: what casts a shadow
  const shape = new THREE.RenderTarget(4, 4, { depthBuffer: false }), outline = new THREE.NodeMaterial(); outline.fragmentNode = Fn(() => { const q = T.sample(uv()).toVar(), k = share(uv(), 0), c = smooth(uv()).toVar(), a = q.a.mul(k), fire = isFire(q.g).mul(a).mul(clamp(q.r.mul(1.3).add(0.25), 0, 1)).add(clamp(min(c.r, c.b).sub(c.g).mul(2.4), 0, 1).mul(c.a)).min(1).toVar(); return vec4(fire, 0, 0, a.add(c.a).mul(step(fire, 0.02))); })(); const cast = new THREE.QuadMesh(outline), shade = texture(shape.texture);
  // The shadow on the wall in two parts: a soft one close to the gun, and a very wide, faint one further off. Blurred for the closest view (soft = 4) and narrower from there.
  const close = gaussianBlur(shade, U.soft.div(4), 9, { resolutionScale: 0.5 }).getTextureNode(), wide = gaussianBlur(shade, U.soft.div(4), 16, { resolutionScale: 0.25 }).getTextureNode();
  const halo = gaussianBlur(shade, U.soft.mul(0.45), 18, { resolutionScale: 0.25 }).getTextureNode();
  const dist = (o) => float(near * far).div(float(far).sub(D.sample(o).r.mul(far - near))), colour = (id, i, now) => { // the fraction of the number is the hue of the thin film, which only the first ramp wears
    const row = floor(id.add(0.04)), hue = fract(id.add(0.04)).sub(0.04).div(0.9), c = texture(ramps, vec2(i.add(0.5).div(8), row.add(now.oneMinus().mul(ROWS)).add(0.5).div(ROWS * 2))).rgb; return filmed(c, floor(hue.add(i.mul(0.03)).mul(28)).div(28), step(row, 0.5).mul(mix(SPILL.film.x, SPILL.film.y, now)));
  };
  glow.fill((at, z) => step(z, dist(at).add(0.02))); const lightPass = pass(glow.scene, camera, { minFilter: THREE.NearestFilter, magFilter: THREE.NearestFilter }), Lt = lightPass.getTextureNode('output'); { const go = lightPass.updateBefore.bind(lightPass); let ready = 0; lightPass.updateBefore = (f) => { if (seen[0] || ready < 2) { ready++; return go(f); } }; }
  wave.fill((at, z) => step(z, dist(at).add(0.02))); const wavePass = pass(wave.scene, camera), bent = wavePass.getTextureNode('output'); { const go = wavePass.updateBefore.bind(wavePass); let left = 3; wavePass.updateBefore = (f) => { if (wave.busy) left = 2; if (left > 0) { left--; return go(f); } }; } // once more after the last wave, to leave it empty
  // The picture has two layers, both in art pixels: the gun with its outline, and the wall with light and shadow.
  const drawn = Fn(() => {
    const at = uv(), px = vec2(1).div(U.size), here = T.sample(at).toVar(), solid = step(0.5, here.a), c = vec3(0).toVar(), alpha = solid.toVar(), L = vec3(...LIGHT.toArray());
    const around = [[1, 0], [-1, 0], [0, 1], [0, -1]].map(([x, y]) => at.add(vec2(x, y).mul(px)));
    If(solid.greaterThan(0.5), () => {
      const n = Nn.sample(at).xyz.toVar(), z = dist(at).toVar(), v = here.r.toVar(), behind = float(0).toVar(), edge = float(0).toVar(), slope = float(0.035).add(float(0.02).div(max(n.z, 0.15)));
      for (const o of around) {
        const q = T.sample(o).toVar(), m = Nn.sample(o).xyz, dz = z.sub(dist(o)).toVar(), on = step(0.5, q.a), other = step(0.5, abs(q.b.sub(here.b)));
        behind.assign(max(behind, on.mul(max(step(slope.mul(2.4), dz), other.mul(step(0.006, dz))))));
        edge.assign(max(edge, on.mul(step(dot(n, m), 0.86)).mul(step(abs(dz), slope)).mul(step(0.05, dot(n.sub(m), L)))));
      }
      const cold = isFire(here.g).oneMinus().toVar(); v.subAssign(behind.mul(0.3).mul(cold)); v.addAssign(edge.mul(behind.oneMinus()).mul(0.13).mul(cold));
      const spot = onGun(at, z).toVar(), b = burnt(spot).toVar(); c.assign(fired(glowing(colour(here.g, clamp(floor(v.mul(7)), 0, 6), b.x), floor(heat(spot).mul(9).add(0.3)).div(9)), vec3(b.x, floor(b.y.mul(7).add(0.4)).div(7), floor(b.z.mul(4)).div(4)))); // the fire in steps, like every tone here
    }).Else(() => {
      const rim = float(0).toVar(), id = float(0).toVar(), z = float(0).toVar();
      for (const o of around) { const q = T.sample(o).toVar(), on = step(0.5, q.a); id.assign(mix(id, q.g, on)); z.assign(mix(z, dist(o), on)); rim.assign(max(rim, on)); }
      c.assign(colour(id, float(7), burnt(onGun(at, z)).x)); alpha.assign(rim.mul(isFire(id).oneMinus()));
    });
    alpha.mulAssign(share(at.add(U.off.mul(px)), 0));
    // stars: one flashes at the point, one rides on the light along the edge, one on the guard, one on the cap
    for (let i = 0; i < 4; i++) { const star = U.stars.element(i);
    const p = abs(floor(at.mul(U.size)).sub(floor(star.xy))).toVar(), r = star.z, arm = max(step(p.x, 0.5).mul(step(p.y, r)), step(p.y, 0.5).mul(step(p.x, r))), core = step(p.x.add(p.y), r.mul(0.42)), on = max(arm, core).mul(step(0.5, r));
    c.assign(mix(c, mix(U.aura, vec3(1), max(core, step(p.x.add(p.y), r.mul(0.7)))), on)); alpha.assign(max(alpha, on)); }
    return vec4(c.mul(alpha).add(Lt.sample(at).rgb.mul(share(at.add(U.off.mul(px)), 0))), alpha);
  });
  const behind = Fn(() => {
    const at = uv(), px = vec2(1).div(U.size), shift = U.off.mul(px), k0 = close.sample(at.sub(shift).sub(U.drop.mul(px))).a.mul(0.5).oneMinus().mul(wide.sample(at.sub(shift).sub(U.drop.mul(1.7).mul(px))).a.mul(0.62).oneMinus()).oneMinus().mul(U.show), k = k0.mul(0);
    const g = floor(at.mul(U.size)).toVar(), grain = fract(g.x.mul(0.754877).add(g.y.mul(0.569840))).sub(0.5).mul(0.0009); // hides the steps in so soft a gradient
    // A sea of clouds under the horizon, seen in true perspective: `fly` is how far it has been flown over, so the clouds pass the way the jet points. Its tones are hard steps with a dithered seam.
    const HORIZON = 0.4, aspect = U.size.x.div(U.size.y), cellAt = g.add(0.5).div(U.size).toVar(), low = cellAt.y.sub(HORIZON).toVar(), d2 = max(low, 0.004).add(0.03), ground = vec2(cellAt.x.sub(0.5).mul(aspect), 0.62).div(d2).mul(1.15).add(U.fly.xy.mul(vec2(1.6, 1.6))).toVar();
    const puff = (p, s) => mx_noise_float(vec3(p.mul(0.42), U.time.mul(0.02).add(s))).mul(0.62).add(mx_noise_float(vec3(p.mul(1.05), U.time.mul(0.03).add(s))).mul(0.34)).add(mx_noise_float(vec3(p.mul(2.7), s)).mul(0.2).mul(smoothstep(0.02, 0.2, low))).add(mx_noise_float(vec3(p.mul(7), s)).mul(0.13).mul(smoothstep(0.12, 0.4, low))), dither = fract(g.x.mul(0.5).add(g.y.mul(g.y).mul(0.75))).sub(0.37).mul(0.045);
    const n0 = puff(ground, 1).toVar(), n1 = puff(ground.add(vec2(0.35, 0.5)), 1).toVar(), body = n0.add(dither).add(smoothstep(0.24, 0.0, low).mul(0.2)).toVar(), sunny = n0.sub(n1).add(dither).toVar(), near2 = smoothstep(0.0, 0.05, low);
    const cloud = mix(mix(U.air[2], U.air[1], step(-0.03, sunny)), U.air[0], step(0.1, sunny)), up2 = vec2(at.x, at.y.oneMinus()), sky = mix(wallWas.sample(up2).rgb, wall.sample(up2).rgb, SPILL.wall).toVar(); sky.assign(mix(sky, mix(sky, cloud, near2.mul(0.5).add(step(0.17, body).mul(0.42)).mul(smoothstep(0.7, 0.2, low).mul(0.4).add(0.6))), step(0.0, low).mul(step(0.02, body))));
    // Light in the air behind the gun: wide, uneven shafts from far off at the upper left, drifting slowly through thin mist. The gun stands in it and keeps the light from what lies beyond.
    const q = at.sub(0.5).mul(vec2(U.size.x.div(U.size.y), 1)).toVar(), t = U.time, ray = q.sub(vec2(-1.15, -1.3)).toVar(), a = atan(ray.y, ray.x).toVar(), r = length(ray);
    const mist = mx_noise_float(vec3(q.mul(1.5).add(vec2(t.mul(0.085), t.mul(-0.05))), t.mul(0.1))).mul(0.6).add(mx_noise_float(vec3(q.mul(3.7).sub(vec2(t.mul(0.13), t.mul(0.05))), t.mul(0.15))).mul(0.3)).toVar();
    const bend = a.add(mist.mul(0.045)).add(sin(t.mul(0.21)).mul(0.03)), shaft = smoothstep(-0.35, 0.75, mx_noise_float(vec2(bend.mul(6.5), t.mul(0.13))).mul(0.85).add(mx_noise_float(vec2(bend.mul(17).add(9), t.mul(0.21))).mul(0.3)));
    const beam = smoothstep(0.62, 0.05, abs(a.sub(0.85))).mul(exp(r.mul(-0.85))).mul(shaft.mul(0.85).add(0.15)).mul(mist.mul(1.05).add(0.78)).mul(sin(t.mul(0.37)).mul(0.1).add(1)).toVar(); // the shafts sway, open and close, and breathe
    const gap = float(0).toVar(), to = vec2(0.36, 0.5).mul(vec2(U.size.y.div(U.size.x), 1)).mul(0.75); for (let i = 0; i < 9; i++) gap.addAssign(wide.sample(at.sub(shift).sub(to.mul((i + 0.6) / 9))).a.mul(1.25 - i / 9));
    beam.mulAssign(float(1).sub(min(gap.mul(0.2), 0.8).mul(U.show)));
    const shine = mix(SPILL.rayWas, SPILL.ray, SPILL.wall).mul(beam);
    // what laser, lamp and shot throw on the wall. The lamp is worked out for every place on it, so it reaches far when it points along the wall
    const spot = vec3(at.x.sub(0.5).mul(U.window.z).add(U.window.x), float(0.5).sub(at.y).mul(U.window.w).add(U.window.y), WALL_Z).toVar(), way = spot.sub(G.lampAt).toVar(), far = length(way), aim = G.lampTo.sub(G.lampAt).normalize(), c0 = dot(way, aim).div(max(far, 0.01)), pool = smoothstep(0.93, 0.985, c0).add(smoothstep(0.7, 0.95, c0).mul(0.3)).mul(float(30).div(far.mul(far).add(24))).mul(G.lamp);
    const dot2 = length(spot.sub(vec3(U.hit.xyz.xy, WALL_Z))), point = exp(dot2.mul(dot2).mul(-160)).mul(1.6).add(exp(dot2.mul(-7)).mul(0.22)).add(exp(dot2.mul(-1.5)).mul(0.018)).mul(U.hit.w), burst = exp(length(spot.sub(G.muzzle)).mul(-0.42)).mul(G.flash).mul(G.size), thrown = U.aura.mul(burst.mul(1.1)).add(pool.mul(0));
    // the flashes throw a little light on the wall behind them
    const lit = float(0).toVar(); for (let i = 0; i < 4; i++) { const st = U.stars.element(i), e = length(g.sub(st.xy).sub(U.drop.mul(0.4))).div(st.w.max(1)); lit.addAssign(exp(e.mul(e).mul(-1)).mul(min(st.z.div(14), 1))); }
    return vec4(max(sky.mul(thrown.mul(9).add(beam.mul(0.8)).add(1)).add(shine.mul(0.055)).add(thrown.mul(0.03)).mul(mix(vec3(1), vec3(0.14, 0.12, 0.11), k)).add(vec3(1, 0.8, 0.5).mul(lit).mul(0.011)).add(vec3(...RED).mul(point)).add(vec3(1, 0.7, 0.6).mul(exp(dot2.mul(dot2).mul(-700))).mul(U.hit.w)).add(grain), 0), beam);
  });
  const linear = { depthBuffer: false, minFilter: THREE.LinearFilter, magFilter: THREE.LinearFilter }, front = rtt(drawn(), 4, 4, linear), back = rtt(behind(), 4, 4, { ...linear, minFilter: THREE.NearestFilter, magFilter: THREE.NearestFilter });
  // The finished picture of the gun, kept once a frame for the layers that read it. Nothing of the last picture is mixed in: that showed as motion blur from close by.
  const next = new THREE.RenderTarget(4, 4, { type: THREE.HalfFloatType, ...linear }), after = texture(next.texture), copy = new THREE.NodeMaterial(); copy.fragmentNode = Fn(() => front.sample(uv()))();
  const quad = new THREE.QuadMesh(copy);
  // Put together in screen pixels. The gun may stand anywhere between two art pixels, so it floats without a step; only the seams between its pixels are blended, one screen pixel wide.
  const main = Fn(() => {
    // the wave of a shot bends all that lies behind it: the pixel look by whole art pixels, so that they stay square, the others smoothly
    const here = uv(), first = share(here, 0).toVar(), cell = floor(here.mul(U.size)).add(0.5).div(U.size), air = mix(bent.sample(here).xyz, bent.sample(cell).xyz, first).toVar(), push = mix(air.xy, floor(air.xy.add(0.5)), first).mul(vec2(-1, 1)), sheen = mix(air.z, floor(air.z.mul(36).add(0.5)).div(36), first).toVar();
    const at = here.add(push.div(U.size)).toVar(), pos = at.mul(U.size).sub(U.off), seam = floor(pos.add(0.5)).toVar(), s = after.sample(seam.add(clamp(pos.sub(seam).mul(U.fine), -0.5, 0.5)).div(U.size)).toVar(), w = back.sample(at).toVar(), t = U.time;
    // dust: three layers of motes, the size of one art pixel, that rise slowly and are seen where the light falls
    const dust = float(0).toVar();
    for (const [size, vx, vy, k] of [[53, 1.0, 1.0, 0.5], [71, 1.7, 1.7, 0.8], [97, 2.6, 2.6, 1.2]]) {
      const g = at.mul(U.size).add(U.fly.zw.mul(vec2(vx, vy))).toVar(), cell = floor(g.div(size)).toVar(), h1 = fract(sin(dot(cell, vec2(12.9, 78.2)).add(size)).mul(4375.5)).toVar(), h2 = fract(h1.mul(91.7)), h3 = fract(h1.mul(337.3));
      const seat = cell.add(0.2).mul(size).add(vec2(h2, h3).mul(size * 0.6)).add(vec2(sin(t.mul(0.6).add(h1.mul(40))), cos(t.mul(0.47).add(h2.mul(40)))).mul(size * 0.12)), d = abs(g.sub(seat)).mul(U.fine), cover = clamp(U.fine.mul(0.5).add(0.5).sub(d), 0, 1);
      dust.addAssign(cover.x.mul(cover.y).mul(step(0.62, h1)).mul(sin(t.mul(0.9).add(h3.mul(30))).mul(0.25).add(0.75)).mul(k));
    }
    const fireAt = at.sub(U.off.div(U.size).mul(first)), f = close.sample(fireAt).r.mul(0.35).add(wide.sample(fireAt).r.mul(0.6)).add(halo.sample(fireAt).r.mul(1.15)).toVar(), b = smooth(at).toVar(), c = w.rgb.add(mix(SPILL.rayWas, SPILL.ray, SPILL.wall).mul(w.a.mul(0.9).add(0.06)).mul(dust).mul(0.8)).mul(U.cut.oneMinus()).mul(b.a.oneMinus()).add(b.rgb).mul(s.a.oneMinus()).add(s.rgb).toVar(), alpha = mix(float(1), max(s.a, b.a), U.cut).toVar();
    c.addAssign(U.aura.mul(f).mul(mix(float(0.55), float(0.07), max(s.a, b.a))).mul(U.cut.oneMinus())); // the glow of the fire, on the wall and a little on the thing itself
    c.addAssign(U.aura.mul(smoothstep(0.03, 0.004, abs(along(at).sub(U.look.z)))).mul(max(s.a, b.a)).mul(0.9)); // the line of light that turns one into the other
    c.mulAssign(sheen.mul(2.4).add(1).clamp(0.75, 1.5));
    alpha.assign(max(alpha, max(c.r, c.g).mul(1.4).min(1).mul(U.cut)));
    return vec4(c, alpha);
  });
  const pipeline = new THREE.RenderPipeline(renderer, main());
  // The wall before and after a change of theme: two pictures that stay the same objects and are only painted over, because a texture swapped for another was not always taken up
  let sheets = null; const backdrop = (cv, keep = false) => {
    if (sheets?.[0].image.width !== cv.width || sheets[0].image.height !== cv.height) { sheets?.forEach((t) => t.dispose()); sheets = [0, 1].map(() => { const t = new THREE.CanvasTexture(Object.assign(document.createElement('canvas'), { width: cv.width, height: cv.height })); t.colorSpace = THREE.SRGBColorSpace; t.minFilter = t.magFilter = THREE.NearestFilter; t.generateMipmaps = false; return t; }); [wall.value, wallWas.value] = sheets; keep = false; }
    const lay = (n, from) => { sheets[n].image.getContext('2d').drawImage(from, 0, 0); sheets[n].needsUpdate = true; }; lay(1, keep ? sheets[0].image : cv); lay(0, cv);
  };
  return { U, seen, ramps, dye(all) { dye(all); ramps.needsUpdate = true; }, render() { renderer.setRenderTarget(shape); cast.render(renderer); renderer.setRenderTarget(next); quad.render(renderer); renderer.setRenderTarget(null); pipeline.render(); }, size(w, h, fine) { U.size.value.set(w, h); U.fine.value = fine; view.setResolutionScale(1 / fine + 1e-6); lightPass.setResolutionScale(1 / fine + 1e-6); front.setSize(w, h); back.setSize(w, h); next.setSize(w, h); shape.setSize(w, h); }, backdrop };
}
