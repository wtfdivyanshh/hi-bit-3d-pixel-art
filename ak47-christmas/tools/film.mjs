// The show (key P) as pictures, frame by frame, and a list of its sounds. Needs the dev server (npm run dev).
//   npm run film -- 0 870 film      frames 0 to 870 at 30 a second -> film/0000.jpg ...     SIZE=1920x1080 FPS=30
// Several can run side by side, each with its own part of the frames. Then the sound and the video:
//   python tools/mix.py film src/ak47/sounds film/sound.wav          (needs numpy)
//   ffmpeg -framerate 30 -i film/%04d.jpg -i film/sound.wav -c:v libx264 -crf 20 -pix_fmt yuv420p -c:a aac -shortest show.mp4
import { mkdirSync, writeFileSync } from 'node:fs';
import { open, size } from './browser.mjs';

const [from = 0, to = 870, dir = 'film'] = process.argv.slice(2), dt = 1 / (process.env.FPS || 30); mkdirSync(dir, { recursive: true });
const { browser, page, errors } = await open(size('1920x1080'));
await page.evaluate(([n, dt]) => { window.__log = window.__flat.reel(); for (let i = 0; i < n; i++) window.__flat.step(dt, false); }, [+from, dt]);
for (let i = +from; i < +to; i++) {
  await page.evaluate((dt) => window.__flat.step(dt), dt);
  await page.screenshot({ path: `${dir}/${String(i).padStart(4, '0')}.jpg`, type: 'jpeg', quality: 95 }); if (i % 30 === 0) console.log(`frame ${i} of ${to}`);
}
writeFileSync(`${dir}/log-${from}.json`, JSON.stringify(await page.evaluate(() => window.__log)));
await browser.close(); if (errors.size) { console.error([...errors].join('\n')); process.exit(1); }
