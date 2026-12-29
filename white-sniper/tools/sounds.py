# Makes the sounds of the page.  python3 tools/sounds.py src/sounds
import sys, os; sys.path.insert(0, os.path.dirname(__file__))
from audio import *
out = sys.argv[1]; os.makedirs(out, exist_ok=True); R = 24000
def put(name, x, peak=0.9, rate=R): save(f'{out}/{name}.wav', fit(x, peak), rate)
def metal(s, parts): x = t(s); return sum(g * np.sin(2 * np.pi * f * x + i) * np.exp(-x / d) for i, (f, g, d) in enumerate(parts))
def tick(s, at, d, lo, hi, g=1): x = t(s); return band(noise(s), lo, hi) * np.exp(-np.maximum(0, x - at) / d) * (x > at) * g
for i in range(2):
    s = 0.62; x = t(s); f = curve(s, [(0, 210), (0.12, 620 + 90 * i), (0.42, 560 + 60 * i), (0.62, 240)]); put(f'servo-{i}', (np.sin(sweep(f)) * 0.5 + 0.35 * np.sin(sweep(f * 2.02)) + 0.2 * np.sign(np.sin(sweep(f * 0.5)))) * curve(s, [(0, 0), (0.05, 1), (0.42, 0.7), (0.62, 0)]) * 0.5 + tick(s, 0.5, 0.02, 900, 6000, 0.8), 0.45)
    s = 0.9; put(f'cloth-{i}', moving(noise(s), curve(s, [(0, 400), (0.15, 1100 + 300 * i), (0.9, 420)]), 0.8) * curve(s, [(0, 0), (0.08, 1), (0.2, 0.4), (0.3, 0.9), (0.42, 0.3), (0.52, 0.65), (0.9, 0)]), 0.5)
    s = 0.95; put(f'shell-{i}', metal(s, [(2210 + 130 * i, 0.5, 0.20), (3480 + 90 * i, 0.4, 0.26), (5370, 0.3, 0.15), (7710, 0.18, 0.08)]) + tick(s, 0, 0.006, 1500, 9000, 0.7), 0.6)
    s = 0.5; put(f'turn-{i}', moving(noise(s), curve(s, [(0, 700), (0.2, 1800 + 300 * i), (0.5, 800)]), 0.6) * curve(s, [(0, 0), (0.15, 1), (0.5, 0)]), 0.5)
put('fit-0', hall(drum(90, 0.5, 0.6), 0.5, 0.2).mean(1), 0.55)

# the rifle: a crack, a hard blow in the chest, the clack of its bolt and a short answer of the room; five takes, so that a long burst never repeats itself
for i in range(5):
    s = 1.15; x = t(s); y = np.tanh(3.2 * (band(noise(s), 420, 12000) * np.exp(-x / 0.011) * 1.9 + band(noise(s), 110, 2900) * np.exp(-x / 0.055) * 1.35 + np.sin(sweep((61 + 2.5 * i) * (1 + 2.8 * np.exp(-x / 0.022)))) * np.exp(-x / 0.13) * 1.5)) + band(noise(s), 60, 900) * np.exp(-x / 0.26) * 0.34
    y += (tick(s, 0.052, 0.010, 900, 7500, 0.42) + tick(s, 0.086, 0.013, 500, 5200, 0.36)) + metal(s, [(1180 + 60 * i, 0.10, 0.05), (2630, 0.07, 0.035)]); put(f'auto-{i}', hall(y, 0.9, 0.20, 3000).mean(1), 0.96)
# hot metal after a long burst
s = 1.9; x = t(s); put('hiss-0', moving(noise(s), curve(s, [(0, 6200), (0.5, 4300), (1.9, 2400)]), 0.45) * curve(s, [(0, 0), (0.07, 1), (0.5, 0.45), (1.9, 0)]) + sum(tick(s, a, 0.004, 2500, 9000, g) for a, g in [(0.42, 0.7), (0.71, 0.5), (1.02, 0.55), (1.33, 0.3)]), 0.55)
# coming apart and together again: small motors and a run of clicks
for name, up in [('open', 1), ('close', 0)]:
    s = 1.0; x = t(s); f = curve(s, [(0, 170), (0.7, 560), (1.0, 520)] if up else [(0, 540), (0.6, 210), (1.0, 150)]); y = (np.sin(sweep(f)) * 0.4 + 0.25 * np.sin(sweep(f * 2.01))) * curve(s, [(0, 0), (0.08, 1), (0.6, 0.6), (1.0, 0)]) * 0.5
    for k in range(13): a = (0.02 + 0.045 * k ** 1.05) if up else (0.62 - 0.045 * k); y += tick(s, max(0, a), 0.007, 900 + 170 * k, 8000, 0.35 + 0.35 * rng.random())
    put(f'{name}-0', hall(y, 0.6, 0.18).mean(1), 0.7)
