---
name: ak47-christmas
description: Runs, changes and films the Christmas AK-47, an interactive pixel art gun in 3D for the browser (Three.js, TSL) with a candy cane magazine, fairy lights, Santa hat, skins, an exploded view and a scripted show. Use it when the user wants to set this project up, add or change a skin, decoration, engraving or part of it, change its show, or take pictures or a video of it.
---

# AK-47 Christmas

One gun, built as a real 3D model and drawn as pixel art. The project is the folder `ak47-christmas` of the repository.

## First

1. No project yet? `git clone https://github.com/wtfdivyanshh/hi-bit-3d-pixel-art.git`, then `npm install` in its folder `ak47-christmas`. Work in that clone, never in the folder of this skill.
2. `npm run dev`, then http://localhost:5210. Needs Node 20.19 or newer.
3. Look before you change anything: `npm run shot -- side="f.at(4,[0.35,0,0,1,0,0,5])"` writes `shots/side.png`. Open the picture.

## Where things are

| Change | File |
|---|---|
| Shape, parts, engraving (`write(...)`), where the lights hang (`STRING`, `BULBS`) | `src/ak47/model.js` |
| Skins: seven tones from dark to light for each material, wall, rays, buttons | `src/ak47/themes.js` |
| Materials and the default tones | `src/ak47/look.js` |
| Movement, keys, buttons, the exploded view, the show | `src/ak47/index.js` |
| Outlines, wall, light shafts, snowfall | `src/ak47/post.js` |
| Halos, snowballs, crumbs | `src/ak47/glow.js` |
| The Toon look | `src/ak47/toon.js` |
| Icons and bars, their style | `src/switch.js`, `src/style.css` |

## Jobs

**A new skin.** Add a `theme(name, dot, ramps, more)` to `THEMES`. Its colour dot and the T key follow by themselves. `bare: true` takes the decorations off.

**A new part.** Build it in `model.js` in a group with a name, so that both looks find it. Give it a place in the exploded view in `index.js`.

**Pictures.** `npm run shot -- name="code"`; the code gets `f`, the test functions of the page:
- `f.at(seconds, [turn, tilt, roll, zoom, x, y, clock of the lights])` one moment from one side; a turn of 3.35 shows the NICE side
- `f.theme(n)` skin 0 to 4, `f.style(n)` 0 Pixel, 1 Toon
- `f.wear([names], apart)` with `lights`, `snow`, `hat`, `trims`, `mag`

**A video.** Follow the lines at the top of `tools/film.mjs`: frames, then `tools/mix.py` for the sound, then ffmpeg.

## Before you say it is done

Look at pictures of the side, the back, the exploded view, and each skin you touched. `npm run shot` fails when the page reports an error. Then run `npm run build`.
