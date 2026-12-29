# python pack.py <npz folder> <src/shapes>: all parts in one small file. Whole numbers instead of fractions; gzip
import numpy as np, sys, glob, os, json, gzip
D, OUT = sys.argv[1:3]; parts, HEAD, n = [], {}, 0
def put(a):
    global n
    while n % 4: parts.append(b'\0'); n += 1
    at = n; b = a.tobytes(); parts.append(b); n += len(b); return at
tv = tt = 0
for f in sorted(glob.glob(f'{D}/*-?.npz')):
    z = np.load(f); v, t, m, a = z['v'], z['t'], z['n'], np.c_[z['a'], z['c'], np.zeros((len(z['v']), 2))]; order = np.argsort(t.min(1), kind='stable'); t = t[order]; seen = {}; flat = t.ravel(); _, first = np.unique(flat, return_index=True); new = flat[np.sort(first)]; inv = np.zeros(len(v), int); inv[new] = np.arange(len(new)); t = inv[t]; v, m, a = v[new], m[new], a[new]; k = float(np.abs(v).max() / 32767)
    HEAD[os.path.basename(f)[:-4]] = dict(n=len(v), i=t.size, k=k, p=put(np.round(v / k).astype('<i2')), v=put(np.round(np.c_[m * 127, a[:, 0] * 127]).astype(np.int8)), c=put(np.round(a[:, 1] * 127).astype(np.int8)), x=put(t.astype('<u2'))); tv += len(v); tt += len(t); assert len(v) < 65536
raw = b''.join(parts); open(f'{OUT}/girl.bin', 'wb').write(gzip.compress(raw, 9)); json.dump(dict(parts=HEAD, eye=json.load(open(os.path.join(os.path.dirname(os.path.abspath(__file__)), 'eye.json')))), open(f'{OUT}/girl.json', 'w')); print('points', tv, 'triangles', tt, 'bytes', len(raw), os.path.getsize(f'{OUT}/girl.bin'))
