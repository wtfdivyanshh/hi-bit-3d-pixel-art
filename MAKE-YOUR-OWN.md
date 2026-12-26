# Make your own

You do not need to draw, and you do not need to know 3D. You need an idea, a computer, and an AI coding tool such as [Claude Code](https://claude.com/claude-code).

[← All the art](README.md)

## 1. Get the files

Install [Node](https://nodejs.org) 20.19 or newer. Then type this in a terminal:

```
git clone https://github.com/wtfdivyanshh/hi-bit-3d-pixel-art.git
cd hi-bit-3d-pixel-art/voidblade-katana
npm install
npm run dev
```

Open http://localhost:5230. The katana is on your screen.

## 2. Change something small

Open `src/gun/model.js`, find `NAME = 'DIVYANSH'`, and write your own name with these letters: A D H I M N S V Y. Save, and the page shows it.

For any other letter, or a new colour, open Claude Code in the same folder and ask:

> Write MAX on the blade.

> Add a green skin with green fire and make it the default.

## 3. Make a new weapon

Choose the project that is closest to your idea: a blade starts from the katana, a gun from the rifle. Copy that folder, open Claude Code in the copy, add a picture of what you want, and ask:

> Make a battle axe in this style. Build the shape new, from my picture. Keep the pixel look, the fire, the buttons and the show.

Then look at it and say what to change, one thing at a time:

> The handle is too thin.

> More fire on the edge, less on the handle.

> Make white the main colour.

## 4. Make the video

Press **P** and the weapon plays its own show. Record your screen while it plays.

For a perfect video without a recorder, ask Claude Code:

> Film the show and make an mp4 with sound.

## How it works, in four steps

1. **Shape.** The weapon is a real 3D model, built from code in `model.js`.
2. **Few colours.** Light on it is cut down to seven tones for each material, listed in `themes.js`.
3. **Pixels.** The picture is drawn small, gets dark outlines, and is made big again with hard square pixels, in `post.js`.
4. **Hi-bit light.** Glow, fire, shadows and light shafts go on top. Old game machines could not do that, and it is what makes the art hi-bit.

## Tips

- One clear idea is better than many.
- One strong colour next to white or black shines the most.
- Add something that is only yours: your name, your colour, your kind of fire.
- If you share it, keep the [credits](README.md#credits). The license asks for it.
