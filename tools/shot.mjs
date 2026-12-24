// Pictures of the gun. Needs the dev server (npm run dev).
//   npm run shot -- side="f.at(4,[0.35,0,0,1,0,0,5])" frozen="f.theme(2);f.at(4)"     -> shots/side.png, shots/frozen.png     SIZE=1920x1080
// The code after = gets f, the test functions of the page (window.__flat, at the end of src/ak47/index.js).
import { mkdirSync } from 'node:fs';
import { open, size } from './browser.mjs';

mkdirSync('shots', { recursive: true });
const { browser, page, errors } = await open(size('1280x720')), wanted = process.argv.slice(2);
for (const a of wanted.length ? wanted : ['side=f.at(4,[0.35,0,0,1,0,0,5])']) {
  const i = a.indexOf('='), name = a.slice(0, i);
  await page.evaluate((js) => { const f = window.__flat; f.at(4); return (0, eval)(`(async (f) => { ${js} })`)(f); }, a.slice(i + 1));
  await page.screenshot({ path: `shots/${name}.png` }); console.log(`shots/${name}.png`);
}
await browser.close(); if (errors.size) { console.error([...errors].join('\n')); process.exit(1); }
