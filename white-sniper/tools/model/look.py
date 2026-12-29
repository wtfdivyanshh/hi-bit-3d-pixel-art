# quick picture of the parts, to judge them.  python look.py <npz folder> <out.png> view...   view: name[,name]:from x,y,z:at x,y,z:height
import bpy, numpy as np, sys, os, glob
from mathutils import Vector
D, out = sys.argv[1:3]; conv = lambda p: np.c_[p[:, 0], -p[:, 2], p[:, 1]]; bpy.ops.wm.read_factory_settings(use_empty=True); sc = bpy.context.scene
COL = dict(W=((0.82, 0.80, 0.80), 0.42, 0), D=((0.035, 0.035, 0.042), 0.5, 0.3), S=((0.45, 0.46, 0.5), 0.3, 1), G=((0.36, 0.34, 0.36), 0.45, 0.2), P=((0.72, 0.36, 0.43), 0.45, 0), C=((0.0, 0.5, 0.7), 0.2, 0), F=((0.86, 0.66, 0.6), 0.5, 0), K=((0.78, 0.76, 0.75), 0.8, 0), E=((0.7, 0.25, 0.33), 0.2, 0))
def mat(k): c, r, m = COL[k]; q = bpy.data.materials.new(k); q.use_nodes = True; b = q.node_tree.nodes['Principled BSDF']; b.inputs['Base Color'].default_value = (*c, 1); b.inputs['Roughness'].default_value = r; b.inputs['Metallic'].default_value = m; (b.inputs['Emission Color'].__setattr__('default_value', (0, 0.7, 1, 1)), b.inputs['Emission Strength'].__setattr__('default_value', 1.5)) if k == 'C' else 0; return q
M = {k: mat(k) for k in COL}; obs = {}
for f in glob.glob(f'{D}/*-?.npz'):
    n, k = os.path.basename(f)[:-4].split('-'); z = np.load(f)
    for sgn in ((1, -1) if n.endswith('L') else (1,)):
        v = z['v'] * [sgn, 1, 1]; t = z['t'] if sgn > 0 else z['t'][:, ::-1]; me = bpy.data.meshes.new(n); me.from_pydata(conv(v).tolist(), [], t.tolist()); me.polygons.foreach_set('use_smooth', np.ones(len(t), bool)); me.normals_split_custom_set_from_vertices(conv(z['n'] * [sgn, 1, 1]).tolist()); o = bpy.data.objects.new(n, me); sc.collection.objects.link(o); me.materials.append(M[k]); obs.setdefault(n, []).append(o)
        if n == 'handL': o.location = conv(np.array([[0.175 * sgn, 0.86, -0.005]]))[0]
import json; e = json.load(open(os.path.join(os.path.dirname(os.path.abspath(__file__)), 'eye.json')))
for q in (1, -1): bpy.ops.mesh.primitive_uv_sphere_add(segments=48, ring_count=24, radius=e['r'], location=conv(np.array([e['EC']]) * [q, 1, 1])[0]); o = bpy.context.object; o.data.materials.append(M['E']); bpy.ops.object.shade_smooth(); obs.setdefault('head', []).append(o)
w = bpy.data.worlds.new('w'); sc.world = w; w.use_nodes = True; w.node_tree.nodes['Background'].inputs[0].default_value = (0.55, 0.52, 0.55, 1)
l = bpy.data.lights.new('l', 'SUN'); l.energy = 3.2; l.angle = 0.1; o = bpy.data.objects.new('l', l); sc.collection.objects.link(o); o.rotation_euler = (0.7, -0.5, 0.2)
sc.render.engine = 'CYCLES'; sc.cycles.samples = 16; sc.cycles.use_denoising = True; sc.view_settings.view_transform = 'Standard'; ims = []; from PIL import Image
for i, v in enumerate(sys.argv[3:]):
    names, frm, at, hh = v.split(':'); names = names.split(','); [setattr(o, 'hide_render', not any(n.startswith(q) for q in names)) for n, L in obs.items() for o in L]; p, a = [Vector(conv(np.array([[float(x) for x in q.split(',')]]))[0]) for q in (frm, at)]
    cam = bpy.data.cameras.new('c'); cam.type = 'ORTHO'; cam.ortho_scale = float(hh.split('x')[0]); co = bpy.data.objects.new('c', cam); sc.collection.objects.link(co); co.location = p; co.rotation_mode = 'QUATERNION'; co.rotation_quaternion = (a - p).to_track_quat('-Z', 'Y'); sc.camera = co; W, H = (int(x) for x in hh.split('x')[1:]); sc.render.resolution_x, sc.render.resolution_y = W, H; sc.render.filepath = f'{D}/_v{i}.png'; bpy.ops.render.render(write_still=True); ims.append(Image.open(sc.render.filepath).convert('RGB'))
W = max(i.width for i in ims); H = 0; x = 0; rows = [[]]
for im in ims:
    if x + im.width > W and rows[-1]: rows.append([]); x = 0
    rows[-1].append(im); x += im.width
o = Image.new('RGB', (W, sum(max(i.height for i in r) for r in rows))); y = 0
for r in rows:
    x = 0
    for im in r: o.paste(im, (x, y)); x += im.width
    y += max(i.height for i in r)
o.save(out)
