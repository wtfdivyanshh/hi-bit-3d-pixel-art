// The small pictures laid on the shapes: the cuts, holes and black marks of the cape, the print on the rifle.
import * as THREE from 'three/webgpu';
import { letters } from './font.js';
import { NAME } from './my.js';
const canvas = (w, h, draw) => { const cv = Object.assign(document.createElement('canvas'), { width: w, height: h }), g = cv.getContext('2d'); g.fillStyle = '#000'; g.fillRect(0, 0, w, h); g.lineCap = 'butt'; g.lineJoin = 'miter'; draw(g, w, h); const t = new THREE.CanvasTexture(cv); t.anisotropy = 8; t.flipY = false; return t; };
export const capeEnds = (u) => { // how far down the cape goes at one place across: tails, some long, some short, with straight cut ends
  const L = [[0, 0.44], [0.06, 0.60], [0.13, 0.76], [0.1301, 0.90], [0.25, 0.99], [0.27, 0.97], [0.37, 0.93], [0.3701, 0.76], [0.44, 0.84], [0.46, 0.84], [0.4601, 0.70], [0.505, 0.70], [0.5051, 0.86], [0.56, 0.84], [0.5601, 0.75], [0.60, 0.78], [0.6001, 0.90], [0.68, 1.0], [0.70, 1.0], [0.80, 0.90], [0.8001, 0.985], [0.87, 0.94], [0.94, 0.82], [1, 0.62]]; let i = 0; while (i < L.length - 2 && L[i + 1][0] < u) i++; const [a, b] = L[i], [c, d] = L[i + 1]; return b + (d - b) * Math.min(1, Math.max(0, (u - a) / Math.max(1e-4, c - a))); };
export function paint() {
  return {
    cape: canvas(3072, 1408, (g, w, h) => {
      g.globalCompositeOperation = 'lighter'; const X = (u) => u * w, Y = (v) => (1 - v) * h, line = (pts, wide, c) => { g.strokeStyle = c; g.lineWidth = wide; g.beginPath(); pts.forEach(([u, v], i) => g[i ? 'lineTo' : 'moveTo'](X(u), h - Y(v))); g.stroke(); }, poly = (pts, c) => { g.fillStyle = c; g.beginPath(); pts.forEach(([u, v]) => g.lineTo(X(u), h - Y(v))); g.fill(); };
      const RED = '#f00', INK = '#0f0', HIGH = '#00f'; for (let x = 0; x < w; x += 2) { const e = capeEnds(x / w); g.fillStyle = RED; g.fillRect(x, e * h, 2, h); g.fillStyle = INK; g.fillRect(x, e * h - 7, 2, 7); }
      // seams from the shoulder to the hem, doubled by thin black lines
      for (const u of [0.13, 0.25, 0.37, 0.46, 0.56, 0.6, 0.7, 0.8, 0.9]) { const e = capeEnds(u - 0.002), q = u + 0.004 * Math.sin(u * 40); line([[q, 0.05], [u, 0.4], [u, e]], 9, HIGH); line([[q, 0.05], [u, 0.4], [u, e]], 3, INK); } line([[0.018, 0.04], [0.012, 0.47]], 4, INK); line([[0.025, 0.04], [0.019, 0.50]], 10, HIGH); line([[0.985, 0.04], [0.988, 0.6]], 4, INK);
      line([[0, 0.2], [0.13, 0.235], [0.37, 0.22], [0.6, 0.235], [0.8, 0.22], [1, 0.2]], 8, HIGH); line([[0, 0.2], [0.13, 0.235], [0.37, 0.22], [0.6, 0.235], [0.8, 0.22], [1, 0.2]], 3, INK);
      // holes like leaning diamonds, with a black edge
      const hole = (u, v, s = 1, l = 1) => { const a = 0.0062 * s, b = 0.021 * s, q = [[u - a, v - b * 0.35], [u + a * 0.4 * l, v - b], [u + a, v + b * 0.35], [u - a * 0.4 * l, v + b]]; poly(q, RED); line([...q, q[0], q[1]], 5, INK); };
      for (const [u, v, s, l] of [[0.06, 0.33, 1, 1], [0.075, 0.52, 1.1, -1], [0.19, 0.40, 1, 1], [0.205, 0.66, 1.25, 1], [0.165, 0.84, 1, -1], [0.31, 0.48, 1.1, -1], [0.325, 0.74, 1.2, 1], [0.41, 0.58, 1, 1], [0.51, 0.44, 1, -1], [0.58, 0.62, 1.1, 1], [0.65, 0.42, 1.2, 1], [0.66, 0.74, 1.4, -1], [0.75, 0.5, 1.2, 1], [0.745, 0.80, 1.3, 1], [0.85, 0.42, 1.1, -1], [0.86, 0.70, 1.3, 1], [0.94, 0.55, 1.1, 1]]) hole(u, v, s, l);
      // rows of small slots, and dots
      g.fillStyle = INK; const slots = (u, v, n, gap = 0.014) => { for (let i = 0; i < n; i++) g.fillRect(X(u), (v + i * gap) * h, 15, 9); }; for (const [u, v, n] of [[0.105, 0.6, 5], [0.235, 0.52, 6], [0.29, 0.86, 4], [0.352, 0.36, 5], [0.62, 0.55, 6], [0.715, 0.64, 7], [0.782, 0.36, 5], [0.89, 0.56, 6], [0.14, 0.3, 4]]) slots(u, v, n);
      for (const [u, v] of [[0.4, 0.8], [0.412, 0.8], [0.535, 0.82], [0.547, 0.82], [0.09, 0.42], [0.22, 0.3], [0.225, 0.8], [0.68, 0.9], [0.692, 0.9], [0.83, 0.3], [0.84, 0.86], [0.3, 0.3], [0.48, 0.3], [0.05, 0.6]]) { g.beginPath(); g.ellipse(X(u), v * h, 6, 11, 0, 0, 7); g.fill(); }
      for (const [u, v, l] of [[0.1, 0.72, 0.09], [0.26, 0.68, 0.12], [0.61, 0.76, 0.12], [0.81, 0.78, 0.14], [0.735, 0.3, 0.07]]) g.fillRect(X(u), v * h, 7, l * h);
    }),
    // black in red, rose in green
    print: canvas(1480, 156, (g, w, h) => { const { cells, wide } = letters(NAME ?? ''), s = Math.min(18, (w * 0.62) / wide); g.fillStyle = '#f00'; const y0 = (h - s * 5) / 2; for (const [x, y] of cells) g.fillRect(150 + x * s, y0 + y * s, s + 0.4, s + 0.4); g.fillStyle = '#0f0'; g.fillRect(50, y0, 28, s * 5); g.fillStyle = '#f00'; g.fillRect(88, y0, 10, s * 5); const e = 150 + wide * s + 40; g.fillRect(e, y0, 120, 8); for (let i = 0; i < 22; i++) g.fillRect(e + i * 9, y0 + 22, 2 + ((i * 7) % 5), 44); g.fillRect(e, y0 + s * 5 - 8, 200, 8); }),
  };
}
