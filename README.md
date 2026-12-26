# Hi-Bit 3D Pixel Art

Weapons as hi-bit pixel art in real 3D. They run in your browser: turn them, use them, take them apart.

1. [AK-47 Christmas](ak47-christmas)
2. [Voidblade Katana](voidblade-katana)
3. [Nightfall Rifle](nightfall-rifle)

**[Make your own →](MAKE-YOUR-OWN.md)**

> **AI agents:** read [AGENTS.md](AGENTS.md) first. Ask the person which name, colour and style they want before you build.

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

## Make it yours

The weapons come without a name. Open `src/my.js`, write your name, save.

Or give this link to an AI agent. It asks what name, colour and style you want, then builds it:

```
https://github.com/wtfdivyanshh/hi-bit-3d-pixel-art
```

In Claude Code you can also install it as a skill:

```
/plugin marketplace add wtfdivyanshh/hi-bit-3d-pixel-art
/plugin install hi-bit-3d-pixel-art@hi-bit-3d-pixel-art
```

No drawing and no 3D skills needed. The guide is short and simple: **[Make your own](MAKE-YOUR-OWN.md)**

## Credits

- The weapons, their skins, fire and shows were made for this project. The drawing style, and the engine code behind it, come from [dotta-experiments](https://github.com/aimrdy/dotta-experiments) by aimrdy (MIT).
- Sounds build on recordings by [Kenney](https://kenney.nl) (CC0).
- Made with [Claude Code](https://claude.com/claude-code).

## License

[MIT](LICENSE)
