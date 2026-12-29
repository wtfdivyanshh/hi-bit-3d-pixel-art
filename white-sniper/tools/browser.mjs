// A Chromium that draws through WebGL, also on a machine without a graphics card. BROWSER=<path> picks the program; otherwise an installed Chrome or Edge is used.
import { chromium } from 'playwright-core';
import { existsSync } from 'node:fs';

export const PAGE = process.env.PAGE || 'http://localhost:5280/';
export const size = (or) => { const [width, height] = (process.env.SIZE || or).split('x').map(Number); return { width, height }; };
const own = [process.env.BROWSER, '/opt/pw-browsers/chromium'].find((p) => p && existsSync(p));
const args = ['--use-angle=swiftshader', '--enable-unsafe-swiftshader', '--ignore-gpu-blocklist', '--disable-gpu-watchdog'];

export async function open(viewport) {
  let browser = null;
  if (own) browser = await chromium.launch({ executablePath: own, args: ['--no-sandbox', ...args] });
  else for (const channel of ['chrome', 'msedge']) { try { browser = await chromium.launch({ channel, args }); break; } catch (e) { if (channel === 'msedge') throw e; } }
  const page = await browser.newPage({ viewport }), errors = new Set();
  page.on('pageerror', (e) => errors.add(e.stack || String(e))); page.on('console', (m) => m.type() === 'error' && errors.add(m.text()));
  await page.goto(PAGE); await Promise.race([page.waitForFunction(() => window.__flat, null, { timeout: 60000 }), new Promise((_, no) => { const t = setInterval(() => { if (errors.size) { clearInterval(t); setTimeout(no, 300); } }, 200); setTimeout(() => clearInterval(t), 60000).unref(); t.unref(); })]).catch(() => { throw new Error('did not start\n' + [...errors].join('\n').slice(0, 1500)); });
  return { browser, page, errors };
}
