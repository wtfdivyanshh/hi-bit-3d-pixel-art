# Hi-Bit 3D Pixel Art

Weapons as hi-bit pixel art in real 3D. Every piece runs in the browser: turn it, use it, take it apart, change its skin, or let it play its own show.

## 1. [AK-47 Christmas](ak47-christmas)

[![AK-47 Christmas](media/ak47-christmas.webp)](ak47-christmas)

An AK-47 with a candy cane magazine, fairy lights, snow and a Santa hat. It fires snowballs.

[Open the project](ak47-christmas) · [Watch the video with sound](ak47-christmas/media/ak47-christmas.mp4)

## 2. [Voidblade Katana](voidblade-katana)

[![Voidblade Katana](media/voidblade-katana.webp)](voidblade-katana)

A white katana that burns with violet fire. It cuts, leaves an arc of flame, and slides into its scabbard.

[Open the project](voidblade-katana) · [Watch the video with sound](voidblade-katana/media/voidblade-katana.mp4)

## 3. [Nightfall Rifle](nightfall-rifle)

[![Nightfall Rifle](media/nightfall-rifle.webp)](nightfall-rifle)

A white and gold sci-fi rifle with a big scope and a cluster of barrels, wrapped in ribbons of violet fire.

[Open the project](nightfall-rifle) · [Watch the video with sound](nightfall-rifle/media/nightfall-rifle.mp4)

## What is hi-bit 3D pixel art?

- **Pixel art:** the picture is made of big, visible square pixels, few tones and hard outlines.
- **Hi-bit:** it looks like the old 16-bit games, but with light, glow, smooth motion and detail those machines could not show.
- **3D:** nothing here is a drawn picture. Each weapon is a real 3D model that is turned into pixel art live, many times a second, so you can look at it from every side.

## Run one

You need [Node](https://nodejs.org) 20.19 or newer. Each folder is a project of its own.

```
git clone https://github.com/wtfdivyanshh/hi-bit-3d-pixel-art.git
cd hi-bit-3d-pixel-art/voidblade-katana
npm install
npm run dev
```

The terminal shows the address to open. For the others, use `ak47-christmas` or `nightfall-rifle` in the second line.

## Use them with Claude Code

```
/plugin marketplace add wtfdivyanshh/hi-bit-3d-pixel-art
/plugin install voidblade-katana@hi-bit-3d-pixel-art
```

The other two are called `ak47-christmas` and `nightfall-rifle`.

## Credits

- The weapons, their skins, fire and shows were made for this project. The drawing style, and the engine code behind it, come from [dotta-experiments](https://github.com/aimrdy/dotta-experiments) by aimrdy (MIT).
- Sounds build on recordings by [Kenney](https://kenney.nl) (CC0).
- Made with [Claude Code](https://claude.com/claude-code).

## License

[MIT](LICENSE)
