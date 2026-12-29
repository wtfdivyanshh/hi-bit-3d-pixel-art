// The numbers that every picture shares, and the coats she can wear.
import * as THREE from 'three/webgpu';
import { uniform } from 'three/tsl';

const v3 = (x = 0, y = 0, z = 0) => uniform(new THREE.Vector3(x, y, z)), c3 = (h) => { const c = new THREE.Color(h); return new THREE.Vector3(c.r, c.g, c.b); };
export const U = { time: uniform(0), toon: uniform(0), fireAt: v3(0, -99, 0), fire: uniform(0), heat: uniform(0), apart: uniform(0), stand: v3(), ahead: v3(0, 0, -1), lens: uniform(1), lid: uniform(0.36), gaze: uniform(new THREE.Vector2()), head: v3(0, 1.62, 0), eye: uniform(1),
  coat: v3(), cloth: v3(), accent: v3(), mark: v3(), glow: v3(), wall: v3(), far: v3(), line: v3() }; // coat: her armour; mark: what is printed on it; glow: the light in glass
export const THEMES = [
  { name: 'White', dot: '#f2f0f2', coat: '#e9e6e6', cloth: '#e4dfdd', accent: '#d8848f', mark: '#1b1a1e', glow: [0.004, 0.36, 0.55], wall: '#4e4c57', far: '#24232b', line: '#17161c', ui: ['#3c3a48', '#e8e4f448', '#f6f2fa'] },
  { name: 'Black', dot: '#3a3844', coat: '#34323c', cloth: '#2c2a33', accent: '#d8848f', mark: '#d8d2da', glow: [0.55, 0.05, 0.20], wall: '#5c5a66', far: '#2b2a33', line: '#191820', ui: ['#44303c', '#ff9ab848', '#ffd6e2'] },
  { name: 'Crimson', dot: '#c22a38', coat: '#a42632', cloth: '#ded6d3', accent: '#24222a', mark: '#f4e6e2', glow: [0.62, 0.20, 0.02], wall: '#4e3f45', far: '#241c1f', line: '#150f12', ui: ['#4a1a22', '#ff8a8248', '#ffd4ce'] },
  { name: 'Deep blue', dot: '#2f68b4', coat: '#2c5590', cloth: '#dfe1e6', accent: '#d9a24a', mark: '#eef2f8', glow: [0.02, 0.45, 0.50], wall: '#3f4a5c', far: '#1b212b', line: '#0f131a', ui: ['#1c3658', '#8cc0ff48', '#d8e8ff'] },
  { name: 'Gold', dot: '#d8a43c', coat: '#c89a44', cloth: '#26242b', accent: '#f0ece8', mark: '#1c1814', glow: [0.55, 0.25, 0.02], wall: '#524b41', far: '#26211c', line: '#15120f', ui: ['#4a3816', '#ffd27a48', '#ffe9b8'] },
];
const KEYS = ['coat', 'cloth', 'accent', 'mark', 'wall', 'far', 'line']; let goal = null;
export const wear = (n, now = false) => { const t = THEMES[n]; goal = Object.fromEntries([...KEYS.map((k) => [k, c3(t[k])]), ['glow', new THREE.Vector3(...t.glow)]]); if (now) for (const k in goal) U[k].value.copy(goal[k]); const s = document.documentElement.style; s.setProperty('--mark-is', t.ui[0]); s.setProperty('--rim-is', t.ui[1]); s.setProperty('--lit-is', t.ui[2]); };
export const fade = (dt) => { if (goal) for (const k in goal) U[k].value.lerp(goal[k], 1 - Math.exp(-dt * 6)); };
