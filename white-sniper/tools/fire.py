# The fire of the rifle: a gas simulation of its own. Hot gas shoots along x out of a small mouth, pushes the air aside, curls, rises and burns out.
# python fire.py <out folder>   makes fire.bin (frames of a loop, one after the other) and fire.json
import sys, time, json, numpy as np
from scipy.fft import dstn, idstn
from numba import njit, prange
OUT = sys.argv[1]; NX, NY, NZ = 192, 88, 88; DX = 1 / 40; DT = 1 / 60; WARM, KEEP, LAP = 95, 34, 12; rng = np.random.default_rng(5) # y up
f32 = np.float32
@njit(parallel=True, fastmath=True, cache=True)
def advect(a, u, v, w, k, out):
    X, Y, Z = a.shape
    for i in prange(X):
        for j in range(Y):
            for l in range(Z):
                x = min(max(i - k * u[i, j, l], 0), X - 1.001); y = min(max(j - k * v[i, j, l], 0), Y - 1.001); z = min(max(l - k * w[i, j, l], 0), Z - 1.001); p, q, r = int(x), int(y), int(z); fx, fy, fz = x - p, y - q, z - r
                c = lambda s: (a[s, q, r] * (1 - fz) + a[s, q, r + 1] * fz) * (1 - fy) + (a[s, q + 1, r] * (1 - fz) + a[s, q + 1, r + 1] * fz) * fy
                out[i, j, l] = c(p) * (1 - fx) + c(p + 1) * fx
@njit(parallel=True, fastmath=True, cache=True)
def sharp(a, b, c, u, v, w, k, out): # the second half of MacCormack, kept inside the values around it
    X, Y, Z = a.shape
    for i in prange(X):
        for j in range(Y):
            for l in range(Z):
                p = min(max(int(i - k * u[i, j, l]), 0), X - 2); q = min(max(int(j - k * v[i, j, l]), 0), Y - 2); r = min(max(int(l - k * w[i, j, l]), 0), Z - 2); lo = 1e9; hi = -1e9
                for d in range(8): m = a[p + (d & 1), q + ((d >> 1) & 1), r + (d >> 2)]; lo = min(lo, m); hi = max(hi, m)
                out[i, j, l] = min(max(b[i, j, l] + 0.5 * (a[i, j, l] - c[i, j, l]), lo), hi)
def move(a, U, k): b = np.empty_like(a); c = np.empty_like(a); d = np.empty_like(a); advect(a, *U, k, b); advect(b, *U, -k, c); sharp(a, b, c, *U, k, d); return d
def plain(a, U, k): b = np.empty_like(a); advect(a, *U, k, b); return b
ramp = lambda n, m: np.clip(np.minimum(np.arange(n), np.arange(n)[::-1]) / m, 0, 1); CALM = (np.clip((NX - 1 - np.arange(NX)) / 14, 0, 1)[:, None, None] * ramp(NY, 11)[None, :, None] * ramp(NZ, 11)[None, None, :]).astype(f32) # near the sides the air is calm, so that nothing comes back
ev = [(-4 * np.sin(np.pi * np.arange(1, n + 1) / (2 * (n + 1))) ** 2).astype(f32) for n in (NX, NY, NZ)]; EV = ev[0][:, None, None] + ev[1][None, :, None] + ev[2][None, None, :]
def project(U):
    div = np.zeros_like(U[0])
    for a in range(3): div += np.diff(U[a], axis=a, prepend=0)
    p = idstn(dstn(div, type=1, workers=4) / EV, type=1, workers=4)
    for a in range(3): U[a] -= np.diff(p, axis=a, append=0)
def curl(U): d = lambda f, a: np.gradient(f, axis=a); return [d(U[2], 1) - d(U[1], 2), d(U[0], 2) - d(U[2], 0), d(U[1], 0) - d(U[0], 1)]
U = [np.full((NX, NY, NZ), 1.3 if a == 0 else 0, f32) for a in range(3)]; T = np.zeros_like(U[0]); S = np.zeros_like(T); y, z = np.meshgrid(np.arange(NY), np.arange(NZ), indexing='ij'); x = np.arange(NX)[:, None, None]; frames = []; t0 = time.time(); ph = rng.uniform(0, 6.3, 12)
for n in range((WARM + KEEP + LAP) * 2):
    t = n * DT; cy, cz = NY * 0.42 + 1.6 * np.sin(t * 9 + ph[0]) + np.sin(t * 23), NZ / 2 + 1.6 * np.sin(t * 11 + ph[1]) + np.sin(t * 19 + 2); r = np.hypot(y - cy, z - cz); a = np.arctan2(y - cy, z - cz); rim = 6.2 + 1.1 * np.sin(a * 3 + t * 17) + 0.8 * np.sin(a * 5 - t * 29); src = np.clip((rim - r) / 2.2 + 0.5, 0, 1).astype(f32); puff = 0.82 + 0.18 * np.sin(t * 27) + 0.12 * np.sin(t * 61 + 1)
    for i in range(5): U[0][i] = U[0][i] * (1 - src) + src * 8.2 * puff; U[1][i] = U[1][i] * (1 - src) + src * (0.9 * np.sin(t * 13 + a * 2) + 0.5); U[2][i] = U[2][i] * (1 - src) + src * 0.9 * np.cos(t * 15 + a * 2); T[i] = np.maximum(T[i], src); S[i] *= 1 - src
    k = DT / DX; T, S, U = move(T, U, k), move(S, U, k), [plain(c, U, k) for c in U]
    burnt = T * (1 - np.exp(-DT * (0.75 + 1.7 * (1 - T)))); T = np.clip(T - burnt - DT * 0.02, 0, 1); S = np.clip(S + burnt * 1.15, 0, 2) * np.exp(-DT * 1.5)
    U[1] += DT * (T * 5.0 + S * 1.2); W = curl(U); L = np.sqrt(sum(c * c for c in W)) + 1e-5; G = np.gradient(L); g = np.sqrt(sum(c * c for c in G)) + 1e-5; G = [c / g for c in G]; e = 0.16
    U[0] += e * DT / DX * 0.1 * (G[1] * W[2] - G[2] * W[1]) * 4; U[1] += e * DT / DX * 0.1 * (G[2] * W[0] - G[0] * W[2]) * 4; U[2] += e * DT / DX * 0.1 * (G[0] * W[1] - G[1] * W[0]) * 4
    for a, c in enumerate(U): c *= 0.86 + 0.14 * CALM; c += (1 - CALM) * 0.14 * (1.3 if a == 0 else 0)
    T *= 0.93 + 0.07 * CALM; S *= 0.95 + 0.05 * CALM; U[0] += (1 - src[None]) * np.exp(-np.arange(NX) / 5)[:, None, None].astype(f32) * 0.12 * (1.3 - U[0]); U[1][:12] *= 0.9; U[2][:12] *= 0.9
    T, S = T.astype(f32), S.astype(f32); U = [c.astype(f32) for c in U]; project(U)
    if n % 2 and n // 2 >= WARM: frames.append((T.copy(), S.copy()))
print('time', round(time.time() - t0, 1)); from scipy.ndimage import gaussian_filter as gf; A = np.array([[gf(a, 0.55), gf(b, 0.8)] for a, b in frames]); 
for i in range(LAP): u = (i + 0.5) / LAP; A[i] = A[i] * np.sqrt(u) + A[KEEP + i] * np.sqrt(1 - u) if False else A[i] * u + A[KEEP + i] * (1 - u)
A = A[:KEEP]; B = A.reshape(KEEP, 2, NX // 2, 2, NY // 2, 2, NZ // 2, 2).mean((3, 5, 7)); np.save(f'{OUT}/fire.npy', A.astype(np.float16)); print(B.shape, B[:, 0].max(), B[:, 1].max())
from PIL import Image
# heat and smoke in one byte each, one frame above the other
C = np.stack([np.clip(B[:, 0], 0, 1) * 255, np.clip(B[:, 1] / 0.5, 0, 1) * 255], -1).round().astype(np.uint8); C[C < 3] = 0; F, X, Y, Z = C.shape[:4]; q = C.transpose(0, 3, 2, 1, 4) # frame, z, y, x
import gzip; open(f'{OUT}/fire.bin', 'wb').write(gzip.compress(q[..., 0].tobytes() + q[..., 1].tobytes(), 9)); json.dump(dict(n=F, x=X, y=Y, z=Z), open(f'{OUT}/fire.json', 'w'))
