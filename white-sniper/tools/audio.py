# Small helpers to make sounds from nothing. Used by sounds.py and mix.py
import numpy as np, wave
SR = 44100
rng = np.random.default_rng(5)
def t(s): return np.arange(int(s * SR)) / SR
def noise(s): return rng.standard_normal(int(s * SR))
def band(x, lo, hi, soft=0.25):
    f = np.fft.rfftfreq(len(x), 1 / SR); X = np.fft.rfft(x); lf = np.log2(np.maximum(f, 1)); g = np.ones(len(f))
    if lo: g *= 1 / (1 + np.exp(-(lf - np.log2(lo)) / soft * 2))
    if hi: g *= 1 / (1 + np.exp((lf - np.log2(hi)) / soft * 2))
    return np.fft.irfft(X * g, len(x))
def env(s, a, d, k=1.0): x = t(s); return np.minimum(1, x / max(a, 1e-4)) * np.exp(-np.maximum(0, x - a) / d) ** k
def curve(s, pts): x = t(s); return np.interp(x, [p[0] for p in pts], [p[1] for p in pts])
def sweep(f): return 2 * np.pi * np.cumsum(f) / SR
def fit(x, peak=0.9, fade=0.02): x = x - x.mean(); x = x / (np.abs(x).max() + 1e-9) * peak; n = int(fade * SR); x[-n:] *= np.linspace(1, 0, n); m = 60; x[:m] *= np.linspace(0, 1, m); return x
def moving(x, centre, width=0.5, steps=None):  # a band that moves: short pieces, each with its own filter
    n = 2048; h = n // 2; w = np.hanning(n); out = np.zeros(len(x) + n); f = np.fft.rfftfreq(n, 1 / SR); lf = np.log2(np.maximum(f, 1)); x = np.concatenate([x, np.zeros(n)])
    for i in range(0, len(out) - n, h): c = centre[min(i, len(centre) - 1)]; out[i:i + n] += np.fft.irfft(np.fft.rfft(x[i:i + n] * w) * np.exp(-((lf - np.log2(c)) / width) ** 2), n)
    return out[:len(centre)]
def save(path, x, rate=SR):
    if rate != SR: x = band(x, 0, rate * 0.42, 0.05); x = np.interp(np.arange(int(len(x) * rate / SR)) * SR / rate, np.arange(len(x)), x)
    with wave.open(path, 'wb') as w: w.setnchannels(1 if x.ndim == 1 else 2); w.setsampwidth(2); w.setframerate(rate); w.writeframes((np.clip(x, -1, 1) * 32767).astype('<i2').tobytes())
def voice(s, pitch, open_, rough=0.6, seed=0):
    # the throat of a very large animal: slow uneven pulses, two of them a little apart, through a mouth that opens
    r = np.random.default_rng(seed); x = t(s); out = np.zeros(len(x)); wob = band(r.standard_normal(len(x)), 0, 14); wob /= np.abs(wob).max()
    for k, g in [(1, 1), (0.503, 0.9), (1.49, 0.45)]:
        ph = sweep(pitch * k * (1 + 0.16 * wob * rough)); out += g * np.tanh(3 * np.sin(ph) + 1.6 * np.sin(2 * ph + 1.3 * np.sin(ph * 0.5)))
    flutter = 0.55 + 0.45 * np.sin(sweep(23 + 9 * wob)); air = band(r.standard_normal(len(x)), 180, 5200) * 1.6; src = out * flutter + air * (0.35 + 0.65 * flutter)
    y = band(src, 25, 210) * 1.5; y += moving(src, 260 + 420 * open_, 0.42) * 2.0 + moving(src, 700 + 1150 * open_, 0.34) * 1.7 * (0.25 + open_) + moving(src, 2100 + 1200 * open_, 0.4) * 0.75 * open_
    return np.tanh(y * 0.55)
def pluck(f, s, bright=0.55, bend=0.0):  # a silk string over wood
    n = int(SR / f); buf = band(noise(max(n, 64) / SR + 0.01), 60, 2000 + 9000 * bright)[:n]; L = int(s * SR); y = np.zeros(L); y[:n] = buf; damp = 0.4985 - 0.0016 * (1 - bright)
    k = n
    while k < L: m = min(n - 1, L - k); y[k:k + m] = damp * (y[k - n:k - n + m] + y[k - n + 1:k - n + 1 + m]); k += m
    x = t(s); 
    if bend: pos = np.cumsum(1 + bend * np.exp(-x / 0.09) + 0.004 * np.sin(2 * np.pi * 5.4 * x) * np.minimum(1, x * 2)); y = np.interp(pos, np.arange(L), y)
    return y * np.exp(-x / (0.5 + 90 / f)) + 0.25 * band(noise(s), 1500, 5000) * np.exp(-x / 0.006)
def drum(f=52, s=1.6, hard=1.0): x = t(s); ph = sweep(f * (1 + 1.3 * np.exp(-x / 0.028))); return np.tanh(1.7 * hard * np.sin(ph) * np.exp(-x / (0.34 * 52 / f + 0.05))) + 0.5 * hard * band(noise(s), 90, 1500) * np.exp(-x / 0.028) + 0.25 * np.sin(sweep(f * 2.31 + 0 * x)) * np.exp(-x / 0.16)
def hall(x, s=2.4, wet=0.3, dark=3200, seed=9):
    r = np.random.default_rng(seed); n = int(s * SR); ir = np.stack([band(r.standard_normal(n), 90, dark) * np.exp(-t(s) / (s / 5)) for _ in range(2)], 1); ir /= np.sqrt((ir ** 2).sum(0)); x = x if x.ndim == 2 else np.stack([x, x], 1); L = len(x) + n; m = 1 << (L - 1).bit_length()
    y = np.fft.irfft(np.fft.rfft(x, m, 0) * np.fft.rfft(ir, m, 0), m, 0)[:len(x)]; return x + y * wet
