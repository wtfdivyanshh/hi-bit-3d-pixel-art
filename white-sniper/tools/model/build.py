# python build.py <out> [only this part ...]: meshes of all parts, thinned out, with soft shadow in every corner
import sys, os, json, time, numpy as np
sys.path.insert(0, os.path.dirname(os.path.abspath(__file__))); from sdf import *; from parts import P; import head, detail
import bpy, trimesh
OUT, only = sys.argv[1], sys.argv[2:]; rng = np.random.default_rng(3)
def thin(v, t, n):
    if len(t) <= n: return v, t
    me = bpy.data.meshes.new('m'); me.from_pydata(v.tolist(), [], t.tolist()); ob = bpy.data.objects.new('m', me); bpy.context.scene.collection.objects.link(ob); m = ob.modifiers.new('d', 'DECIMATE'); m.ratio = n / len(t); e = ob.evaluated_get(bpy.context.evaluated_depsgraph_get()).to_mesh(); e.calc_loop_triangles(); V = np.zeros(len(e.vertices) * 3); e.vertices.foreach_get('co', V); T = np.zeros(len(e.loop_triangles) * 3, int); e.loop_triangles.foreach_get('vertices', T); bpy.data.objects.remove(ob); return V.reshape(-1, 3), T.reshape(-1, 3)
D = rng.normal(size=(48, 3)); D /= np.linalg.norm(D, axis=1)[:, None]
for name in only or P:
    p = P[name]; t0 = time.time(); L = {}; h = p['h']
    for k, f in p['m'].items():
        others = [g for q, g in p['m'].items() if q != k]; v, t = mesh(f, p['lo'], p['hi'], h)
        if not len(t): print(name, k, 'empty'); continue
        L[k] = [f, v, t, others]
    # what lies hidden inside another colour is thrown away
    for k, (f, v, t, others) in L.items():
        d = many(lambda q: np.min([g(q) for g in others], 0), v) if others else np.ones(len(v)); keep = (d[t] > -h * 1.2).any(1); t = t[keep]; u, inv = np.unique(t, return_inverse=True); L[k][1:3] = [v[u], inv.reshape(-1, 3)]
    full = sum(len(x[2]) for x in L.values()); out = {}
    for k, (f, v, t, others) in L.items(): n = max(300, int(p['tris'] * (len(t) / full) ** 0.9)); v, t = thin(v, t, n); out[k] = (v, t, normals(f, v, h * 0.75))
    whole = trimesh.util.concatenate([trimesh.Trimesh(v, t, process=False) for v, t, _ in out.values()]); ray = trimesh.ray.ray_pyembree.RayMeshIntersector(whole)
    for k, (v, t, n) in out.items():
        acc = np.zeros(len(v)); f = p['m'][k]; e = 0.0026; cv = ((f_in := many(f, v - n * e)) + e - (e - many(f, v + n * e))) / e
        for d in D: e = n * 1.02 + d; e /= np.linalg.norm(e, axis=1)[:, None]; loc, ir, _ = ray.intersects_location(v + n * h * 0.5, e, multiple_hits=False); hit = np.ones(len(v)); hit[ir] = np.minimum(1, np.linalg.norm(loc - v[ir], axis=1) / 0.10) ** 0.7; acc += hit
        np.savez(f'{OUT}/{name}-{k}.npz', v=v, t=t, n=n, a=acc / len(D), c=np.clip(cv, -1, 1))
    print(name, {k: (len(v), len(t)) for k, (v, t, _) in out.items()}, round(time.time() - t0, 1), flush=True)
