# The head: an anime face with true depth, the machine neck under it, her headband, and the thick collar. Same metres as parts.py; HO is the middle of the head
from sdf import *
from parts import P, part, gap, line, hole
import json, os
HO = np.array([0, 1.628, 0.012]); h = lambda x, y, z: (HO[0] + x, HO[1] + y, HO[2] + z)
EYE = dict(x=0.0352, y=-0.0175, z=0.0316, r=0.0365, yaw=0.30, tilt=0.05) # left eye: middle of the ball, its size, how far it looks outwards
TOP = [(-0.0168, -0.0050), (-0.0125, 0.0040), (-0.0060, 0.0092), (0.0015, 0.0112), (0.0085, 0.0100), (0.0140, 0.0062), (0.0182, -0.0002)]; LOW = [(-0.0168, -0.0050), (-0.0120, -0.0090), (-0.0055, -0.0112), (0.0020, -0.0115), (0.0090, -0.0098), (0.0142, -0.0060), (0.0182, -0.0002)]
def curve_(L, n=25): from scipy.interpolate import CubicSpline as C; L = np.array(L); s = np.r_[0, np.cumsum(np.linalg.norm(np.diff(L, axis=0), axis=1))]; s /= s[-1]; return C(s, L)(np.linspace(0, 1, n))
T_, B_ = curve_(TOP) * [1.10, 0.78], curve_(LOW) * [1.10, 0.98]
def eyeAxes(): f = np.array([np.sin(EYE['yaw']), 0, np.cos(EYE['yaw'])]); f[1] = -np.sin(EYE['tilt']); f /= np.linalg.norm(f); r = np.cross([0, 1, 0], f); r /= np.linalg.norm(r); return np.stack([r, np.cross(f, r), f])
EC = HO + [EYE['x'], EYE['y'], EYE['z']]; EA = eyeAxes()
inEye = lambda f: mirror(move(f, EC, EA))
# ---- the face
ys_ = np.array([-0.1080, -0.1045, -0.096, -0.080, -0.060, -0.038, -0.012, 0.020, 0.055, 0.085, 0.108])
rx = [0.0100, 0.0200, 0.0325, 0.0460, 0.0568, 0.0645, 0.0695, 0.0725, 0.0700, 0.0560, 0.0300]; fz = np.array([0.0640, 0.0690, 0.0715, 0.0705, 0.0705, 0.0715, 0.0700, 0.0750, 0.0750, 0.0600, 0.0330]); bz = np.array([0.0380, 0.0260, 0.0080, -0.0120, -0.025, -0.035, -0.045, -0.055, -0.06, -0.055, -0.035])
face = loft(ys_ + HO[1], rx, (fz - bz) / 2, cx=0, cz=(fz + bz) / 2 + HO[2], n=2.15, e=0.004)
skull = egg(h(0, 0.028, -0.014), (0.0790, 0.0950, 0.0950)); nose = un(cap(h(0, -0.022, 0.0655), h(0, -0.0410, 0.0722), 0.0018, 0.0020), ball(h(0, -0.0418, 0.0722), 0.0020), k=0.003)
cheek = mirror(egg(h(0.034, -0.052, 0.040), (0.028, 0.026, 0.028))); lipU = egg(h(0, -0.0648, 0.0676), (0.0085, 0.0026, 0.0030)); lipD = egg(h(0, -0.0706, 0.0674), (0.0070, 0.0030, 0.0032)); chin = egg(h(0, -0.0965, 0.0600), (0.015, 0.012, 0.0125))
hd = un(face, skull, k=0.03); hd = un(hd, cheek, k=0.022); hd = un(hd, chin, k=0.012); hd = sub(hd, mirror(egg(h(0.034, -0.016, 0.088), (0.027, 0.021, 0.0185))), k=0.014); hd = un(hd, nose, k=0.0085); hd = un(hd, lipU, lipD, k=0.006)
mouth = lambda p: np.hypot(np.maximum(np.abs(p[:, 0]) - 0.0088, 0), (p[:, 1] - HO[1]) + 0.0676 + 3.5 * np.abs(p[:, 0]) ** 1.9 - 0.0012 * np.exp(-(p[:, 0] / 0.004) ** 2)) - 0.0006
hd = carve(hd, [(lambda p: np.where(p[:, 2] > HO[2] + 0.04, mouth(p) + 0.0006, 1.0), 0.0011, 0.0009)])
opening = lambda p: (lambda d: np.maximum(d, -p[:, 2]))(poly2(np.vstack([T_, B_[-2:0:-1]]))(p[:, 0], p[:, 1])); hd = sub(hd, inEye(opening), k=0.0022)
fold = [(x * 1.04, y + 0.0034) for x, y in T_[3:-1]]; hd = carve(hd, [(inEye(lambda p: np.where(p[:, 2] > 0, stroke(fold, 0.0011)(p), 1.0)), 0, 0.0011)])
part('head', h(-0.1, -0.12, -0.13), h(0.1, 0.14, 0.11), 0.0011, 52000, F=sub(hd, cyl(h(0, -0.12, -0.012), h(0, -0.062, -0.012), 0.036)))
json.dump(dict(HO=HO.tolist(), EC=EC.tolist(), EA=EA.round(6).tolist(), r=EYE['r'], top=T_.round(6).tolist(), low=B_.round(6).tolist()), open(os.path.join(os.path.dirname(os.path.abspath(__file__)), 'eye.json'), 'w'))
# ---- neck
nk = loft([1.42, 1.47, 1.52, 1.575], [0.040, 0.0345, 0.0325, 0.034], [0.042, 0.036, 0.034, 0.036], cz=[-0.012, -0.010, -0.004, 0.000]); nk2 = lambda p: nk(p) + 0.0028 * (0.5 - 0.5 * np.cos(p[:, 1] * 2 * np.pi / 0.0115)) ** 2
part('neck', (-0.07, 1.41, -0.07), (0.07, 1.59, 0.07), 0.0012, 9000, D=un(nk2, mirror(cap((0.030, 1.44, 0.018), (0.024, 1.55, 0.026), 0.0068)), mirror(cap((0.034, 1.44, -0.022), (0.030, 1.56, -0.016), 0.0075))), S=mirror(un(cap((0.0335, 1.475, 0.021), (0.030, 1.51, 0.0245), 0.0052), cyl((0.036, 1.50, -0.019), (0.0425, 1.50, -0.019), 0.0052))), W=un(box((0, 1.478, 0.030), (0.011, 0.016, 0.0085), 0.003), box((0, 1.514, 0.0335), (0.0085, 0.0095, 0.0075), 0.003)), P=box((0, 1.4965, 0.0325), (0.006, 0.0042, 0.0062), 0.002))
# ---- headband and ear pieces
R0 = (0.0845, 0.1005, 0.100); hb = lambda k: egg(h(0, 0.028, -0.014), tuple(r + k for r in R0)); tiltP = lambda p: (p[:, 2] - HO[2] + 0.010) + 0.20 * (p[:, 1] - HO[1])
band = inter(sub(hb(0.0045), hb(-0.002)), lambda p: np.abs(tiltP(p)) - 0.0085, lambda p: HO[1] - 0.005 - p[:, 1], k=0.002)
eo = np.array(h(0.0820, 0.000, -0.012)); ex = np.array([0.985, 0.04, 0.17]); ex /= np.linalg.norm(ex); ea = lambda a: tuple(eo + ex * a)
earW = carve(sub(cyl(ea(-0.004), ea(0.0150), 0.0265, 0.005), cyl(ea(0.010), ea(0.03), 0.0170, 0)), [(lambda p: np.abs((p - eo) @ ex - 0.0045), 0.002)]); earD = un(cyl(ea(-0.010), ea(0.0125), 0.0245, 0.002), ring(ea(0.004), ea(0.0160), 0.0135, 0.004)); fork = lambda p: cap(ea(0.004), tuple(np.array(ea(0.004)) + [0.001, 0.046, -0.014]), 0.0075, 0.0045)(p)
part('band', h(-0.12, -0.06, -0.08), h(0.12, 0.15, 0.08), 0.0011, 15000, D=un(band, mirror(earD), mirror(fork)), W=mirror(earW), P=mirror(cyl(ea(0.006), ea(0.0148), 0.0085, 0.002)), C=mirror(ring(ea(0.0085), ea(0.0140), 0.0172, 0.0022, 0.0005)))
# ---- the collar: two thick folds of cloth round the neck, lower in front, standing up behind
def fold_(R, Z, y0, dy, wide, thick, lean, seed, turn_=0.0): # a band of cloth, laid round and rolled over: lean says how far its top leans out
    rng = np.random.default_rng(seed); ph = rng.uniform(0, 6.28, 6)
    def g(p):
        a = np.arctan2(p[:, 0], p[:, 2] + 0.018); w = 0.0045 * np.sin(2 * a + ph[0]) + 0.003 * np.sin(3 * a + ph[1]); c, s = np.cos(a), np.sin(a); rr = 1 / np.sqrt((s / (R + w)) ** 2 + (c / (Z + w)) ** 2); d = np.hypot(p[:, 0], p[:, 2] + 0.018) - rr; e = p[:, 1] - (y0 - dy * c + turn_ * s + 0.005 * np.sin(2 * a + ph[2]) + 0.003 * np.sin(3 * a + ph[3]))
        u = d * np.cos(lean) - e * np.sin(lean); v = d * np.sin(lean) + e * np.cos(lean); q = a * 2.6 + v * 26 + ph[4]; pleat = np.abs(np.mod(q / 3.1416, 1) - 0.5) * 2; soft = (0.5 + 0.5 * np.sin(a * 1.7 + ph[5])); f = 0.0050 * (pleat ** 1.6 - 0.4) * soft + 0.0020 * np.sin(5 * a - v * 55 + ph[1]) * (1 - soft)
        x = np.abs(u + 0.10 * v * v / wide) - thick / 2; y = np.abs(v) - wide / 2; return (np.minimum(np.maximum(x + 0.008, y + 0.008), 0) + np.hypot(np.maximum(x + 0.008, 0), np.maximum(y + 0.008, 0)) - 0.008 - f) * 0.8
    return g
cowl = un(fold_(0.124, 0.118, 1.440, 0.020, 0.074, 0.026, 0.55, 2, 0.006), fold_(0.104, 0.103, 1.476, 0.020, 0.062, 0.022, 0.18, 7, -0.008), fold_(0.090, 0.090, 1.497, 0.016, 0.052, 0.018, 0.10, 12, 0.007), k=0.0035)
yoke = loft([1.365, 1.395, 1.43, 1.46], [0.170, 0.158, 0.128, 0.092], [0.112, 0.108, 0.098, 0.082], cz=-0.014, n=2.2)
yk = carve(sub(yoke, grow(yoke, -0.006), lambda p: 1.372 + 0.02 * np.cos(np.arctan2(p[:, 0], p[:, 2]) * 2) - p[:, 1] if False else p[:, 1] * 0 + 1), [line([(0.05, 1.45), (0.09, 1.36)], 0.002), line([(-0.05, 1.45), (-0.09, 1.36)], 0.002)])
part('cowl', (-0.19, 1.355, -0.17), (0.19, 1.575, 0.15), 0.0018, 26000, K=un(cowl, yk, k=0.004), D=un(*[turn(box((0.030 + 0.030 * i, 1.451 + 0.004 * i, 0.1215 - 0.0085 * i), (0.0085, 0.0045, 0.008), 0.002), (0, 1, 0), 18 + 16 * i, (0.03 + 0.03 * i, 1.45, 0.10)) for i in range(3)], ball((-0.052, 1.447, 0.1165), 0.0042), ball((-0.076, 1.452, 0.1005), 0.0036)), S=un(sub(turn(box((-0.030, 1.447, 0.1235), (0.0115, 0.013, 0.006), 0.003), (0, 1, 0), -14, (-0.03, 1.447, 0.107)), turn(box((-0.030, 1.447, 0.1235), (0.007, 0.0085, 0.02), 0.002), (0, 1, 0), -14, (-0.03, 1.447, 0.107)))))
