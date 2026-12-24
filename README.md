# AK-47 Christmas

A pixel art AK-47 in real 3D that dresses itself up for Christmas. Turn it, throw snowballs with it, take it apart, change its skin. It runs in the browser with Three.js.

![A pixel art AK-47 puts on a candy cane magazine, fairy lights, snow and a Santa hat, fires snowballs and comes apart](media/preview.webp)

[Watch the video with sound](media/ak47-christmas.mp4)

## What it does

- **Candy cane magazine** that swaps with the plain steel one
- **Fairy lights** that blink, snow with icicles, a Santa hat, a bow, holly and bells that swing
- **Engraved** NAUGHTY on one side and NICE on the other
- **Fires snowballs** and throws out wrapped peppermints
- **Comes apart** into floating pieces and goes together again
- **Five skins** and two looks, Pixel and Toon
- **A 29 second show**, ready to record

| Christmas, the NICE side | Taken apart |
|---|---|
| ![The other side of the gun, engraved NICE](media/nice.webp) | ![The gun in floating pieces](media/apart.webp) |
| **Gingerbread** | **Frozen** |
| ![The gingerbread skin](media/gingerbread.webp) | ![The frozen blue skin](media/frozen.webp) |
| **Krampus** | **Classic** |
| ![The dark Krampus skin](media/krampus.webp) | ![The plain gun without decorations](media/classic.webp) |

## Run it

You need [Node](https://nodejs.org) 20.19 or newer.

```
git clone https://github.com/wtfdivyanshh/ak47-christmas.git
cd ak47-christmas
npm install
npm run dev
```

Then open http://localhost:5210. `npm run build` puts a finished page into `dist`, which any static host can serve.

## Controls

| Input | What it does |
|---|---|
| Drag, scroll | turn, zoom |
| Click or Space | throw a snowball, hold to keep firing |
| P | play the show |
| D | take apart, put together |
| T | next skin |
| L S H B M | lights, snow, hat, bow and bells, candy cane magazine |
| 1 2 3 4, 0 | views, reset |
| R, V | reload, sound |

On a phone, use the buttons at the top.

## Use it as a Claude Code skill

Give Claude Code this link and say "install this skill":

```
https://github.com/wtfdivyanshh/ak47-christmas
```

Or as a plugin:

```
/plugin marketplace add wtfdivyanshh/ak47-christmas
/plugin install ak47-christmas@ak47-christmas
```

Then ask for things like "add a Halloween skin", "engrave my name on it" or "film the show again".

## Where things are

| Change | File |
|---|---|
| Shape, parts, engraving | `src/ak47/model.js` |
| Skins | `src/ak47/themes.js` |
| Colours and materials | `src/ak47/look.js` |
| Movement, controls, the show | `src/ak47/index.js` |
| Outlines, wall, light shafts, snowfall | `src/ak47/post.js` |
| The Toon look | `src/ak47/toon.js` |
| Buttons | `src/switch.js`, `src/style.css` |
| Pictures and film | `tools/` |

## Credits

- The gun, its decorations, skins and show were made for this project. The drawing style, and the engine code behind it, come from [dotta-experiments](https://github.com/aimrdy/dotta-experiments) by aimrdy (MIT).
- The sounds build on recordings by [Kenney](https://kenney.nl) (CC0).
- The tune in the video is Jingle Bells by James Pierpont, 1857, public domain.
- Made with [Claude Code](https://claude.com/claude-code).

## License

[MIT](LICENSE)
