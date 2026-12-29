# For AI agents

## 1. Ask first

Before you build or change anything, ask the person in one message, and wait for the answers:

1. **Which one?** AK-47, katana, rifle, jet, sniper girl, or a new one.
2. **What should be written on it?** A name, a word, or nothing.
3. **Which main colour?**
4. **Anything special?** Fire, a theme, a picture to follow.

Skip what they already told you. Never guess the name: not from the pictures here, the owner of this repository, git, or an account. If you cannot ask, leave it blank and say so.

## 2. Build

Clone `https://github.com/wtfdivyanshh/hi-bit-3d-pixel-art.git`, go into the folder, `npm install`, `npm run dev`.

| Piece | Folder | Address |
|---|---|---|
| AK-47 | `ak47-christmas` | http://localhost:5210 |
| Katana | `voidblade-katana` | http://localhost:5230 |
| Rifle | `nightfall-rifle` | http://localhost:5220 |
| Jet | `stormwing-jet` | http://localhost:5250 |
| Sniper girl | `white-sniper` | http://localhost:5280 |

| Change | File |
|---|---|
| Words on it | `src/my.js` |
| Shape and parts | `src/*/model.js` |
| Colours, the first is the default | `src/*/themes.js` |
| Fire (`FIRE`), controls, the show | `src/*/index.js` |
| Outlines, light, glow | `src/*/post.js` |

The sniper girl is built differently: colours in `src/look.js`, controls and the show in `src/scene.js`, poses in `src/girl.js`. For pictures, see the top of `tools/shot.mjs`. Her shape is made with Python (`numpy`, `scipy`, `scikit-image`, `bpy`, `trimesh`, `pyembree`): change `tools/model/parts.py`, run `tools/model/build.py`, then `tools/model/pack.py`.

For a new piece, copy the closest folder and build a new shape in `model.js`, in named groups. Do not only recolour the old one.

## 3. Check

- Picture: `npm run shot -- side="f.at(4,[0.3,0,0,1,0,0,5])"` writes `shots/side.png`. Look at both sides, and taken apart with `f.wear([], true)`.
- Video: follow the lines at the top of `tools/film.mjs`.
- Then `npm run build`. Keep the `LICENSE` file.
