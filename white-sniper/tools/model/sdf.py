# Solid shapes as distances: each is a function of points (n, 3) that says how far they are from its skin (below 0: inside). Added, cut and engraved, then turned into a mesh.
import numpy as np
A = np.asarray
def smin(a, b, k): h = np.clip(0.5 + 0.5 * (b - a) / k, 0, 1); return b + (a - b) * h - k * h * (1 - h)
def smax(a, b, k): return -smin(-a, -b, k)
def un(*f, k=0): 
    def g(p):
        d = f[0](p)
        for x in f[1:]: d = smin(d, x(p), k) if k else np.minimum(d, x(p))
        return d
    return g
def inter(*f, k=0):
    def g(p):
        d = f[0](p)
        for x in f[1:]: d = smax(d, x(p), k) if k else np.maximum(d, x(p))
        return d
    return g
def sub(a, *b, k=0):
    def g(p):
        d = a(p)
        for x in b: d = smax(d, -x(p), k) if k else np.maximum(d, -x(p))
        return d
    return g
def grow(f, r): return lambda p: f(p) - r
def move(f, c, R=None): # R: rows are the axes of the thing
    c = A(c, float); return (lambda p: f((p - c) @ A(R).T)) if R is not None else (lambda p: f(p - c))
def mirror(f, ax=0): 
    def g(p): q = p.copy(); q[:, ax] = np.abs(q[:, ax]); return f(q)
    return g
def flip(f, ax=0): s = np.ones(3); s[ax] = -1; return lambda p: f(p * s)
def rot(ax, a): ax = A(ax, float) / np.linalg.norm(ax); K = np.array([[0, -ax[2], ax[1]], [ax[2], 0, -ax[0]], [-ax[1], ax[0], 0]]); return np.eye(3) + np.sin(a) * K + (1 - np.cos(a)) * K @ K
def turn(f, ax, deg, c=(0, 0, 0)): R = rot(ax, np.radians(deg)); c = A(c, float); return lambda p: f((p - c) @ R + c)
def box(c, h, r=0.002): c, h = A(c, float), A(h, float) - r; return lambda p: (lambda q: np.linalg.norm(np.maximum(q, 0), axis=1) + np.minimum(q.max(1), 0) - r)(np.abs(p - c) - h)
def ball(c, r): return lambda p: np.linalg.norm(p - A(c, float), axis=1) - r
def egg(c, r): c, r = A(c, float), A(r, float); return lambda p: (lambda k0, k1: k0 * (k0 - 1) / np.maximum(k1, 1e-9))(np.linalg.norm((p - c) / r, axis=1), np.linalg.norm((p - c) / r / r, axis=1))
def cap(a, b, r, r2=None):
    a, b = A(a, float), A(b, float); r2 = r if r2 is None else r2
    def g(p): h = np.clip(((p - a) @ (b - a)) / ((b - a) @ (b - a)), 0, 1); return np.linalg.norm(p - a - h[:, None] * (b - a), axis=1) - r - (r2 - r) * h
    return g
def cyl(a, b, r, e=0.0015, r2=None): # flat ends with a rounded edge
    a, b = A(a, float), A(b, float); L = np.linalg.norm(b - a); u = (b - a) / L; r2 = r if r2 is None else r2
    def g(p): q = p - a; h = q @ u; d = np.linalg.norm(q - h[:, None] * u, axis=1); x = d - (r + (r2 - r) * np.clip(h / L, 0, 1)) + e; y = np.abs(h - L / 2) - L / 2 + e; return np.minimum(np.maximum(x, y), 0) + np.hypot(np.maximum(x, 0), np.maximum(y, 0)) - e
    return g
def ring(a, b, r, w, e=0.0015): return sub(cyl(a, b, r, e), cyl(A(a) * 2 - A(b), A(b) * 2 - A(a), r - w, 0))
def poly2(P): # distance to a drawn outline, below 0 inside
    P = A(P, float); E = np.roll(P, -1, 0) - P
    def g(x, y):
        q = np.stack([x, y], 1); d = np.full(len(q), 1e9); s = np.ones(len(q))
        for i in range(len(P)):
            w = q - P[i]; b = w - E[i] * np.clip((w @ E[i]) / (E[i] @ E[i]), 0, 1)[:, None]; d = np.minimum(d, (b ** 2).sum(1)); n = P[(i + 1) % len(P)]
            c = np.stack([q[:, 1] >= P[i, 1], q[:, 1] < n[1], E[i, 0] * w[:, 1] > E[i, 1] * w[:, 0]]); s[c.all(0) | (~c).all(0)] *= -1
        return s * np.sqrt(d)
    return g
AX = {'z': (0, 1, 2), 'x': (2, 1, 0), 'y': (0, 2, 1)}
def plate(P, lo, hi, ax='z', r=0.002): # an outline (first, second axis) given thickness from lo to hi
    f = poly2(P); i, j, k = AX[ax]; m, h = (lo + hi) / 2, (hi - lo) / 2
    def g(p): x = f(p[:, i], p[:, j]) + r; y = np.abs(p[:, k] - m) - h + r; return np.minimum(np.maximum(x, y), 0) + np.hypot(np.maximum(x, 0), np.maximum(y, 0)) - r
    return g
def loft(ys, rx, rz, cx=0, cz=0, n=2.4, ax=1, e=0.004): # round slices along an axis, each with its own width, depth and place
    from scipy.interpolate import PchipInterpolator as PI
    ys = A(ys, float); o = np.argsort(ys); I = lambda v: PI(ys[o], (np.full(len(ys), v, float) if np.isscalar(v) else A(v, float))[o]); a, b, c, d = I(rx), I(rz), I(cx), I(cz); lo, hi = ys.min(), ys.max(); i, k = {1: (0, 2), 0: (1, 2), 2: (0, 1)}[ax]
    def g(p):
        t = np.clip(p[:, ax], lo, hi); A_, B_ = a(t), b(t); x, z = np.abs(p[:, i] - c(t)) / A_, np.abs(p[:, k] - d(t)) / B_; q = (x ** n + z ** n) ** (1 / n); gx, gz = (x / np.maximum(q, 1e-6)) ** (n - 1) / A_, (z / np.maximum(q, 1e-6)) ** (n - 1) / B_; dd = (q - 1) / np.maximum(np.hypot(gx, gz), 1 / np.maximum(A_, B_)) ; return smax(dd, np.abs(p[:, ax] - (lo + hi) / 2) - (hi - lo) / 2, e) * 0.93
    return g
# lines engraved into a skin. lines: distances that are 0 on the line; where: only there (below 0)
def carve(f, lines, w=0.0016, deep=0.004, where=None):
    def g(p):
        d = f(p); near = np.abs(d) < 0.03; q = p[near]; dn = d[near]
        if len(q):
            for l in lines:
                l, *o = l if isinstance(l, tuple) else (l,); ww = o[0] if o else w; dp = o[1] if len(o) > 1 else deep; c = np.minimum(ww / 2 - np.abs(l(q)) if ww > 0 else -l(q), dn + dp)
                if where is not None: c = np.minimum(c, -where(q))
                dn = np.maximum(dn, c)
            d = d.copy(); d[near] = dn
        return d
    return g
def flat(n, o=0): n = A(n, float) / np.linalg.norm(n); return lambda p: p @ n - o
def outline(P, ax='z', side=0): # a drawn line seen along an axis; side: only on this half
    f = poly2(P); i, j, k = AX[ax]; return lambda p: np.where((p[:, k] * side >= 0) if side else True, f(p[:, i], p[:, j]), 1.0)
def stroke(P, w, ax='z', side=0): # an open line of thickness w, as a filled region (use with width 0)
    P = A(P, float); i, j, k = AX[ax]
    def g(p):
        q = p[:, [i, j]]; d = np.full(len(q), 1e9)
        for a, b in zip(P[:-1], P[1:]): e = b - a; h = np.clip(((q - a) @ e) / max(e @ e, 1e-12), 0, 1); d = np.minimum(d, np.linalg.norm(q - a - h[:, None] * e, axis=1))
        return np.where((p[:, k] * side >= 0) if side else True, d - w / 2, 1.0)
    return g
def dots(L, r, ax='z', side=0): return lambda p: np.min([stroke([a, a], 2 * r, ax, side)(p) for a in L], 0)

_f = None
def _run(q): return _f(q)
def many(f, q): # the same on all cores
    global _f
    if len(q) < 60000: return f(q)
    import multiprocessing as mp; _f = f; C = np.array_split(q, max(4, len(q) // 120000 + 1))
    with mp.get_context('fork').Pool(4) as pool: return np.concatenate(pool.map(_run, C, 1))
def mesh(f, lo, hi, h): # only where the skin is: coarse blocks first
    from skimage.measure import marching_cubes
    lo, hi = A(lo, float), A(hi, float); B = 8; n = np.ceil((hi - lo) / (h * B)).astype(int); N = n * B + 1; vol = np.full(N, 1.0, np.float32); I = np.stack(np.meshgrid(*[np.arange(k) for k in n], indexing='ij'), -1).reshape(-1, 3); c = lo + (I + 0.5) * B * h; d = many(f, c); keep = np.abs(d) < B * h * 1.25
    for b, dd in zip(I[~keep], d[~keep]): s = b * B; vol[s[0]:s[0] + B + 1, s[1]:s[1] + B + 1, s[2]:s[2] + B + 1] = np.sign(dd)
    off = np.stack(np.meshgrid(*[np.arange(B + 1)] * 3, indexing='ij'), -1).reshape(-1, 3); K = I[keep]
    for a in range(0, len(K), 6000):
        k = K[a:a + 6000]; q = (k[:, None] * B + off[None]).reshape(-1, 3); vol[q[:, 0], q[:, 1], q[:, 2]] = many(f, lo + q * h)
    if vol.min() >= 0: return np.zeros((0, 3)), np.zeros((0, 3), int)
    v, t, _, _ = marching_cubes(vol, 0.0); return lo + v * h, t
def normals(f, v, e): return (lambda g: g / np.maximum(np.linalg.norm(g, axis=1), 1e-9)[:, None])(np.stack([many(f, v + np.eye(3)[i] * e) - many(f, v - np.eye(3)[i] * e) for i in range(3)], 1))
