# The sound of the show: its own sounds, from the list that film.mjs wrote, and the music, made here.  python3 tools/mix.py film src/sounds film/sound.wav
import sys, os, json, glob; sys.path.insert(0, os.path.dirname(__file__))
from audio import *
film, src, out = sys.argv[1:4]; LONG = 31.0; N = int(LONG * SR); fx = np.zeros((N, 2)); music = np.zeros((N, 2)); dry = np.zeros((N, 2)); takes = {}; used = {}
def lay(bus, x, at, gain=1.0, pan=0.0):
    a = int(at * SR); 
    if a < 0: x = x[-a:]; a = 0
    n = min(len(x), N - a)
    if n > 0: bus[a:a + n, 0] += x[:n] * gain * np.sqrt((1 - pan) / 2) * 1.414; bus[a:a + n, 1] += x[:n] * gain * np.sqrt((1 + pan) / 2) * 1.414
for p in sorted(glob.glob(f'{src}/*.wav')):
    with wave.open(p) as w: r = w.getframerate(); d = np.frombuffer(w.readframes(w.getnframes()), '<i2') / 32768
    takes.setdefault(os.path.basename(p).rsplit('-', 1)[0], []).append(np.interp(np.arange(int(len(d) * SR / r)) * r / SR, np.arange(len(d)), d))
log = max((json.load(open(p)) for p in glob.glob(f'{film}/log-*.json')), key=len); level = dict(servo=0.34, cloth=0.42, auto=0.98, hiss=0.55, shell=0.42, turn=0.30, open=0.75, close=0.75, fit=0.6)
for at, name, o in log:
    if name not in level or at < 0: continue
    k = used[name] = used.get(name, -1) + 1; o = o or {}; lay(fx, takes[name][k % len(takes[name])], at, (o.get('gain') or 1) * level[name], o.get('pan', 0) or 0)
# ---- music in A minor: glass keys, a slow bass, strings of saws. The film is 31 seconds; one beat is 0.3
hz = lambda n: 110.0 * 2 ** (n / 12)
def pad(f, s, a=1.0, d=1.5, bright=900): x = t(s); y = sum(np.sin(sweep(f * k * j * (1 + 0.002 * np.sin(2 * np.pi * (0.3 + j) * x + j * 9)))) / k for j in (1, 1.006, 0.994) for k in range(1, 12)); return band(y, 40, bright) * np.minimum(1, x / a) * np.minimum(1, (s - x) / d) * 0.10
def glass(f, s=3.0): x = t(s); return (np.sin(2 * np.pi * f * x + 1.4 * np.exp(-x / 0.12) * np.sin(2 * np.pi * f * 3.0 * x)) * np.exp(-x / 0.9) + 0.35 * np.sin(2 * np.pi * f * 2.003 * x) * np.exp(-x / 0.4)) * np.minimum(1, x / 0.004)
def key(n, at, g=0.2, pan=0.0): lay(music, glass(hz(n)), at, g, pan)
def hit(at, g=1.0, f=48): lay(music, drum(f, 2.0, 1.0), at, g * 0.7)
def chord(at, s, ns, g=0.4, a=1.0, bright=900):
    for i, n in enumerate(ns): lay(music, pad(hz(n), s, a, min(1.6, s * 0.4), bright), at, g, (-0.4, 0.35, -0.15, 0.2)[i % 4])
def bass(n, at, s, g=1.0): lay(music, pad(hz(n), s, 0.01, s * 0.35, 260), at, g)
def tap(at, g=0.05, pan=0.0): lay(music, band(noise(0.09), 5000, 12000) * np.exp(-t(0.09) / 0.018), at, g, pan)
def clap(at, g=0.16): lay(music, band(noise(0.3), 350, 5000) * np.exp(-t(0.3) / 0.06), at, g, 0.1)
def rise(at, s, g=0.35): y = moving(noise(s), curve(s, [(0, 500), (s, 5600)]), 0.5) * curve(s, [(0, 0), (s * 0.96, 1), (s, 0)]); lay(music, y / np.abs(y).max(), at, g)
beat = 0.3; bar = 1.2
# 0: she stands there; glass over a long low chord. 4.6: her face
chord(0.0, 4.9, [-24, -12, -5, 3], 0.46, 1.4, 520); chord(4.6, 5.0, [-28, -16, -4, 3], 0.44, 1.0, 640)
for at, n in [(0.6, 24), (1.2, 19), (1.8, 15), (2.4, 26), (3.0, 22), (3.6, 19), (4.6, 27), (5.2, 24), (5.8, 19), (6.4, 31), (7.0, 27), (7.6, 24), (8.2, 26), (8.8, 29), (9.1, 31)]: key(n, at, 0.20, 0.4 * np.sin(at * 5))
for a in np.arange(4.6, 9.3, 1.2): hit(a, 0.45, 46)
rise(8.0, 1.4, 0.25)
# 9.4: armour and rifle: the pulse
roots = [(-12, [0, 3, 7]), (-16, [-4, 3, 8]), (-9, [3, 7, 10]), (-14, [-2, 2, 5]), (-12, [0, 3, 7]), (-16, [-4, 0, 8])]
for b, (r, ns) in enumerate(roots):
    at = 9.4 + b * bar; chord(at, 1.5, ns, 0.32 + 0.03 * b, 0.10, 800 + 220 * b); bass(r - 12, at, 1.25)
    for q in range(4):
        hit(at + q * beat, 0.62 if q == 0 else 0.30, 52)
        for h in range(2): a = at + (q + h / 2) * beat; tap(a, 0.05 + 0.006 * b, 0.4 * (-1) ** h); key(ns[(q * 2 + h) % 3] + 12 + (12 if (q + b) % 3 == 0 else 0), a, 0.11 + 0.008 * b, 0.45 * np.sin(q + h * 2 + b))
        if b >= 2 and q in (1, 3): clap(at + q * beat)
rise(15.6, 1.5, 0.42)
# 17.4: the rifle speaks; the music drives under it
for b, (r, ns) in enumerate([(-12, [0, 3, 7]), (-16, [-4, 3, 8]), (-14, [-2, 2, 5]), (-12, [0, 3, 7]), (-9, [3, 7, 10])]):
    at = 17.4 + b * 1.2; m_ = min(1.25, 22.95 - at); bass(r - 12, at, m_, 1.25); chord(at, m_, ns, 0.40, 0.03, 2400)
    for q in range(4):
        a = at + q * beat
        if a < 22.9: hit(a, 0.85 if q % 2 == 0 else 0.4, 50); tap(a + 0.15, 0.08); lay(music, pad(hz(ns[q % 3] + 12), 0.34, 0.02, 0.2, 3000), a, 0.34, 0.2 * (-1) ** q)
        if a < 22.9 and q in (1, 3): clap(a, 0.2)
# 22.9: smoke. 25.3 apart, 27.7 together, and home
chord(23.0, 2.6, [-12, 0, 7], 0.30, 0.9, 900)
for at, n in [(23.4, 24), (24.0, 27), (24.6, 31), (25.3, 24), (25.45, 27), (25.6, 31), (25.75, 34), (25.9, 36), (26.05, 39), (26.3, 43), (26.9, 39)]: key(n, at, 0.19, 0.5 * np.sin(at * 9))
chord(25.3, 2.5, [-16, -4, 3, 8], 0.36, 0.3, 1500); rise(26.6, 1.15, 0.35)
hit(27.75, 1.2, 40); chord(27.75, 3.2, [-12, 0, 3, 7, 12, 19], 0.50, 0.04, 2100); bass(-24, 27.75, 3.2, 1.2)
for at, n in [(27.75, 31), (28.35, 36), (28.95, 34), (29.55, 31), (30.0, 24)]: key(n, at, 0.24, -0.2)
x = np.arange(N) / SR; duck = np.interp(x, [17.1, 17.4, 22.6, 23.2], [1, 0.62, 0.62, 1]); y = hall(fx, 1.6, 0.14) * 0.95 + hall(music, 3.0, 0.34, 5200, 4) * 0.66 * duck[:, None]; y = y[:N]; y *= np.interp(x, [0, 0.3, 30.2, 31], [0, 1, 1, 0])[:, None]
y = np.tanh(y / np.percentile(np.abs(y), 99.7) * 0.72); y = y / np.abs(y).max() * 0.76; save(out, y); print('peak', np.abs(y).max(), 'loudness', 20 * np.log10(np.sqrt((y ** 2).mean())))
