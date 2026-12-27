// The still part of the sky: bands of colour with dithered seams, stars, a moon and far mountains. The clouds under the horizon move, see post.js.
const rgb = (hex) => [1, 3, 5].map((i) => parseInt(hex.slice(i, i + 2), 16)), BAYER = [0, 8, 2, 10, 12, 4, 14, 6, 3, 11, 1, 9, 15, 7, 13, 5], HORIZON = 0.4;
const hash = (x) => { const s = Math.sin(x * 127.1) * 43758.5453; return s - Math.floor(s); }, soft = (x, s) => { const i = Math.floor(x), f = x - i, k = f * f * (3 - 2 * f); return hash(i + s) * (1 - k) + hash(i + 1 + s) * k; };

export function paintBackdrop(w, h, look) {
  const cv = Object.assign(document.createElement('canvas'), { width: w, height: h }), g = cv.getContext('2d'), img = g.createImageData(w, h), d = img.data, line = Math.round(h * HORIZON), S = look.sky.map(rgb), hill = look.hill.map(rgb), sea = look.sea.map(rgb), moon = rgb(look.moon);
  const step = (list, u, x, y, n) => { const q = Math.min(n, Math.max(0, Math.floor(u * n + (BAYER[(y % 4) * 4 + (x % 4)] + 0.5) / 16))) / n * (list.length - 1), i = Math.min(list.length - 2, Math.floor(q)); return list[i].map((c, k) => c + (list[i + 1][k] - c) * (q - i)); };
  const mx = Math.round(w * 0.8), my = Math.round(h * 0.15), R = Math.round(h * 0.055);
  const ridge = [[0.085, 0.011, 7], [0.05, 0.02, 31]].map(([high, wide, s]) => Array.from({ length: w }, (_, x) => { const u = (x - w / 2) * (540 / h); return line - Math.round(h * high * (0.15 + 0.62 * soft(u * wide, s) ** 1.5 + 0.28 * soft(u * wide * 3.7, s + 50) + 0.12 * soft(u * wide * 11, s + 90))); }));
  for (let y = 0, k = 0; y < h; y++) for (let x = 0; x < w; x++, k += 4) {
    let c; if (y < line) {
      c = step(S, (y / line) ** 1.5, x, y, 18); const r = Math.hypot(x - mx, y - my), n = hash(x * 3.1 + y * 517.3);
      if (r < R) c = (Math.hypot(x - mx + R * 0.4, y - my + R * 0.25) < R * 0.92 ? moon : moon.map((v, i) => v * 0.8 + S[2][i] * 0.2)); else if (r < R * 2.6 && (1 - (r - R) / (R * 1.6)) * 0.22 > BAYER[(y % 4) * 4 + (x % 4)] / 16) c = c.map((v, i) => v + (moon[i] - v) * 0.3);
      else if (n > 0.9982 && y < line * 0.7) c = c.map((v, i) => v + (moon[i] - v) * (n > 0.9993 ? 0.95 : 0.5));
      if (y >= ridge[0][x]) { const snow = y < ridge[0][x] + 3 + 5 * hash(Math.floor(x / 2)) && ridge[0][x] < line - h * 0.05; c = hill[0].map((v, i) => (snow ? v * 0.45 + moon[i] * 0.55 : v)); } if (y >= ridge[1][x]) c = hill[1];
    } else c = step(sea, ((y - line) / (h - line)) ** 0.7, x, y, 14);
    d[k] = c[0]; d[k + 1] = c[1]; d[k + 2] = c[2]; d[k + 3] = 255;
  }
  g.putImageData(img, 0, 0); return cv;
}
