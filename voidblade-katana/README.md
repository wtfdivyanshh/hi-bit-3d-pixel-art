# Voidblade Katana

[← All the art](../README.md)

A pixel art katana in real 3D that burns with violet fire. Turn it, cut with it, sheathe it, take it apart, change its skin. It runs in the browser with Three.js.

![A white pixel art katana is drawn from its scabbard, catches violet fire, cuts through the air and comes apart](media/preview.webp)

[Watch the video with sound](media/voidblade-katana.mp4)

## What it does

- **Burns** with long ribbons and tongues of fire that curl, trail behind every move and break up into square pixels
- **Cuts** and leaves an arc of fire in the air
- **Slides into its scabbard**, white lacquer with violet rings
- **Details:** braided grip, pierced guard, waving temper line, flowers at the guard, the maker's name on the blade
- **Comes apart** into floating pieces and goes together again
- **Five skins** and two looks, Pixel and Toon
- **A 31 second show**, ready to record

| In its scabbard | Taken apart |
|---|---|
| ![The katana in its white scabbard](media/sheathed.webp) | ![The katana in floating pieces](media/apart.webp) |
| **Moonsilver** | **Voidfire** |
| ![The white skin](media/side.webp) | ![The black and violet skin](media/voidfire.webp) |
| **Blood Moon** | **Abyss** |
| ![The red skin](media/blood-moon.webp) | ![The sea green skin](media/abyss.webp) |
| **Golden Sun** | **The Toon look** |
| ![The gold skin](media/golden-sun.webp) | ![The katana with smooth cartoon edges](media/toon.webp) |

## Run it

You need [Node](https://nodejs.org) 20.19 or newer.

```
git clone https://github.com/wtfdivyanshh/hi-bit-3d-pixel-art.git
cd hi-bit-3d-pixel-art/voidblade-katana
npm install
npm run dev
```

Then open http://localhost:5230. `npm run build` puts a finished page into `dist`, which any static host can serve.

## Controls

| Input | What it does |
|---|---|
| Drag, scroll | turn, zoom |
| Click or Space | cut, hold to keep cutting |
| P | play the show |
| D | take apart, put together |
| T | next skin |
| F B S | fire, flowers, scabbard |
| 1 2 3 4, 0 | views, reset |
| V | sound |

On a phone, use the buttons at the top.

## Use it as a Claude Code plugin

```
/plugin marketplace add wtfdivyanshh/hi-bit-3d-pixel-art
/plugin install voidblade-katana@hi-bit-3d-pixel-art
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

- The katana, its fire, skins and show were made for this project. The drawing style, and the engine code behind it, come from [dotta-experiments](https://github.com/aimrdy/dotta-experiments) by aimrdy (MIT).
- Some sounds build on recordings by [Kenney](https://kenney.nl) (CC0); the cuts, the ring of the steel, the fire and the music are made by `tools/sounds.py` and `tools/mix.py`.
- Made with [Claude Code](https://claude.com/claude-code).

## License

[MIT](LICENSE)
