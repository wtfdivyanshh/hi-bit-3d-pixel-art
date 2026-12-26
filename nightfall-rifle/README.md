# Nightfall Rifle

[← All the art](../README.md)

A pixel art sci-fi rifle in real 3D, ivory white and gold, wrapped in violet fire. Turn it, fire it, take it apart, change its skin. It runs in the browser with Three.js.

![A white and gold pixel art rifle puts itself together, catches violet fire, shoots and comes apart](media/preview.webp)

[Watch the video with sound](media/nightfall-rifle.mp4)

## What it does

- **Burns** with ribbons and tongues of violet fire that trail behind every move and break up into square pixels
- **Fires** with a violet flash, a kick and flying cases, and reloads
- **Details:** a big scope with glowing glass, a cluster of barrels, engraved gold scrollwork, folding legs, the maker's name on the stock
- **Comes apart** into floating pieces and goes together again
- **Five skins** and two looks, Pixel and Toon
- **A 31 second show**, ready to record

| Face to face | Taken apart |
|---|---|
| ![The rifle seen from the front](media/face.webp) | ![The rifle in floating pieces](media/apart.webp) |
| **Ivory** | **Voidfire** |
| ![The white and gold skin](media/side.webp) | ![The black and violet skin](media/voidfire.webp) |
| **Nightfall** | **Blood Moon** |
| ![The black and gold skin](media/nightfall.webp) | ![The red skin](media/blood-moon.webp) |
| **Abyss** | **The Toon look** |
| ![The sea green skin](media/abyss.webp) | ![The rifle with smooth cartoon edges](media/toon.webp) |

## Run it

You need [Node](https://nodejs.org) 20.19 or newer.

```
git clone https://github.com/wtfdivyanshh/hi-bit-3d-pixel-art.git
cd hi-bit-3d-pixel-art/nightfall-rifle
npm install
npm run dev
```

Then open http://localhost:5220. `npm run build` puts a finished page into `dist`, which any static host can serve.

## Controls

| Input | What it does |
|---|---|
| Drag, scroll | turn, zoom |
| Click or Space | fire, hold to keep firing |
| P | play the show |
| D | take apart, put together |
| T | next skin |
| F S M E B | violet fire, scope, engraved muzzle, engraved side box, fold the legs |
| 1 2 3 4 5, 0 | views, reset |
| R, V | reload, sound |

On a phone, use the buttons at the top.

## Use it as a Claude Code plugin

```
/plugin marketplace add wtfdivyanshh/hi-bit-3d-pixel-art
/plugin install nightfall-rifle@hi-bit-3d-pixel-art
```

Then ask for things like "add a new skin", "write my name on it" or "film the show again".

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

## Credits

- The rifle, its fire, skins and show were made for this project. The drawing style, and the engine code behind it, come from [dotta-experiments](https://github.com/aimrdy/dotta-experiments) by aimrdy (MIT).
- The sounds build on recordings by [Kenney](https://kenney.nl) (CC0); the music is made by `tools/mix.py`.
- Made with [Claude Code](https://claude.com/claude-code).

## License

[MIT](LICENSE)
