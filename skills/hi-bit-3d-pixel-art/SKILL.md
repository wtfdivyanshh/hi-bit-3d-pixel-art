---
name: hi-bit-3d-pixel-art
description: Makes a hi-bit 3D pixel art weapon for the browser (Three.js) that belongs to the person - the Christmas AK-47, the burning katana, the rifle, or a new one - with their own name, colours and fire. Asks for the name and style first. Use it when someone wants one of these weapons, wants to change one, wants a new weapon in this style, or wants pictures or a video of it.
---

# Hi-Bit 3D Pixel Art

## Ask first

Before you build or change anything, ask the person these questions in one message, and wait for the answers:

1. **Which one?** The AK-47, the katana, the rifle, or a new weapon of their own.
2. **What should be written on it?** Their name, a word, or nothing.
3. **Which main colour?** White, black, red, gold, or anything else.
4. **Anything special?** The fire, a theme, flowers, a picture to follow.

Skip only what they have already told you. If they say "you choose", choose the rest yourself, but still ask for the name.

**Never guess the name.** Do not take one from the pictures and videos here, from the owner of this repository, from git, or from an account. The name in the pictures belongs to the artist who made them. If you cannot ask, leave the weapon without a name and say so.

## Then build

1. No copy yet? `git clone https://github.com/wtfdivyanshh/hi-bit-3d-pixel-art.git`. Work in that clone, never in the folder of a skill.
2. Go into the folder, `npm install`, `npm run dev`. Needs Node 20.19 or newer.
3. Write their words into `src/my.js`.

| Weapon | Folder | Address | Code |
|---|---|---|---|
| AK-47 Christmas | `ak47-christmas` | http://localhost:5210 | `src/ak47/` |
| Voidblade Katana | `voidblade-katana` | http://localhost:5230 | `src/gun/` |
| Nightfall Rifle | `nightfall-rifle` | http://localhost:5220 | `src/gun/` |

## Where things are

| Change | File |
|---|---|
| The words on it | `src/my.js` |
| Shape and parts | `model.js` |
| Skins, seven tones from dark to light for each material; the first is the default | `themes.js` |
| Materials | `look.js` |
| Movement, keys, buttons, the exploded view, the show | `index.js` |
| Where it burns (`FIRE`: `tongue`, `wind`, `veil`, `wisp`), not on the AK-47 | `index.js`, `flames.js` |
| Outlines, wall, light, glow | `post.js` |
| Letters | `src/font.js` |

## Jobs

**A new skin.** Add a `theme(name, dot, ramps, more)` to `THEMES`. `flame` and `aura` colour the fire and its light.

**A new weapon.** Copy the folder that is closest, give it its own name in `package.json`, `index.html` and `README.md`, and build the shape new in `model.js`, in named groups. Give each group a place in the exploded view in `index.js`. Do not only recolour the old one.

**Pictures.** With the dev server running, `npm run shot -- side="f.at(4,[0.3,0,0,1,0,0,5])"` writes `shots/side.png`. The code gets `f`:
- `f.at(seconds, [turn, tilt, roll, zoom, x, y, clock of the lights])` one moment from one side
- `f.shot(n)` a view, `f.theme(n)` a skin, `f.style(n)` 0 Pixel, 1 Toon, `f.wear([parts], apart)`

**A video.** Follow the lines at the top of `tools/film.mjs`.

## Before you say it is done

Look at pictures of both sides, the exploded view and each skin you touched. Check that the words are the ones the person asked for. `npm run shot` fails when the page reports an error. Then run `npm run build`. Keep the credits and the license.
