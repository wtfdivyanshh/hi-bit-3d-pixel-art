---
name: nightfall-rifle
description: Runs, changes and films the Nightfall Rifle, an interactive pixel art sci-fi rifle in 3D for the browser (Three.js, TSL) with ribbons of fire, skins, an exploded view and a scripted show. Use it when the user wants to set this project up, add or change a skin, a part, the fire or the name on it, change its show, or take pictures or a video of it.
---

# Nightfall Rifle

A real 3D model drawn as pixel art. The project is the folder `nightfall-rifle` of the repository.

## First

1. No project yet? `git clone https://github.com/wtfdivyanshh/hi-bit-3d-pixel-art.git`, then `npm install` in its folder `nightfall-rifle`. Work in that clone, never in the folder of this skill.
2. `npm run dev`, then http://localhost:5220. Needs Node 20.19 or newer.
3. Look before you change anything: `npm run shot -- side="f.at(4,[0.3,0,0,1,0,0,5])"` writes `shots/side.png`. Open the picture.

## Where things are

| Change | File |
|---|---|
| Shape, parts, the name on it (`NAME`) | `src/gun/model.js` |
| The fire: ribbons, tongues, wisps | `src/gun/flames.js` |
| Where it burns (`FIRE`), movement, controls, the show | `src/gun/index.js` |
| Skins | `src/gun/themes.js` |
| Colours and materials | `src/gun/look.js` |
| Outlines, glow, wall, light shafts | `src/gun/post.js` |
| The Toon look | `src/gun/toon.js` |
| Buttons | `src/switch.js`, `src/style.css` |
| Pictures and film | `tools/` |

## Jobs

**A new skin.** Add a `theme(name, dot, ramps, more)` to `THEMES`: seven tones from dark to light for each material. `flame` and `aura` colour the fire and its light. Its colour dot and the T key follow by themselves. The first one is the default.

**Another name.** Change `NAME` in `model.js`. A letter that is missing gets five rows of 0 and 1 in `FONT`.

**More or less fire.** `FIRE` in `index.js` lists every flame: `tongue`, `wind`, `veil`, `wisp`.

**Pictures.** `npm run shot -- name="code"`; the code gets `f`, the test functions of the page:
- `f.at(seconds, [turn, tilt, roll, zoom, x, y, clock of the lights])` one moment from one side
- `f.shot(n)` view 0 to 4, `f.theme(n)` skin 0 to 4, `f.style(n)` 0 Pixel, 1 Toon
- `f.wear([names], apart)` with `scope`, `muzzle`, `casket`, `bipod`, `fire`

**A video.** Follow the lines at the top of `tools/film.mjs`: frames, then `tools/mix.py` for the sound, then ffmpeg.

## Before you say it is done

Look at pictures of the side, the back, the exploded view, and each skin you touched. `npm run shot` fails when the page reports an error. Then run `npm run build`.
