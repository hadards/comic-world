# July's Great Escape 🐶

A retro pixel adventure starring our family. A masked squirrel raids the kitchen and steals everyone's favourite thing, July chases him out of the garden gate, and the family has to catch up: solve puzzles, recruit each other, and follow July's paw prints across town.

Plain JavaScript (ES modules) on a 2D canvas, no build step. It runs as static files.

## Play
Online: open the site's front page. Locally, serve the folder with any static server, for example:
```bash
python -m http.server 8080   # then open http://localhost:8080
```

**Keyboard:** arrows / WASD move · Shift run · Space or E talk / use power · Tab or Q swap character · I backpack · M town map · Esc close
**Phone:** stick on the left, **A** (talk / power) and **B** (run) on the right. Held sideways, the game fills the screen edge to edge. Held upright, it turns into a handheld console with SWAP / BAG / MAP under the screen, and the opening comic stacks its speech bubbles under the pictures. Add `?touch` to the address to preview the phone layout on a computer.

## Story so far (round 1)
- **Chapter 0, the Kitchen:** the heist, told as a 4-panel comic in our own drawing style.
- **Chapter 1, Home Street:** Barak alone. Help the neighbour get her dog out of her jammed garden, and dodge the bike lane.
- **Chapter 2, the Park:** apple tree → baker → bread → goose → Eitan's magnifying glass. Eitan joins and can see July's paw prints and hidden bones.

Each family member has a power: Barak kicks his football, Eitan uses his magnifying glass. A goal tag and an arrow always show what to do next. Progress saves in the browser.

## Code
| File | What it does |
|---|---|
| `src/main.js` | Loads images, sizes the screen, runs the frame loop |
| `src/game.js` | State, world, story and puzzles, drawing |
| `src/data.js` | Characters, dialogue portraits, areas (props, walls, exits) |
| `src/ui.js` | Dialogue box, toasts, backpack, town map, title and ending |
| `src/input.js` | Keyboard and touch controls |
| `src/audio.js` | Synthesised chiptune sound effects and music |
| `src/util.js` | Pixel drawing helpers and item icons |

## Art pipeline
Characters are pixel sprites generated from our hand-drawn comic characters, then cleaned onto a true pixel grid. Big dialogue portraits are the original drawings, and the opening comic panels were made with the same family cartoon style.
- `tools/gen-sheet.mjs <character> <out.png>`: 4x4 walk sheet (down, left, right, up) for a family member.
- `tools/gen-img.mjs <out.png> <shape> <prompt.txt> <refs...>`: ground paintings, props sheets, NPCs and scenes (prompts in `tools/prompts/`).
- `tools/cut-sheet.py` and `tools/cut-props.py`: cut the background away, snap to a pixel grid at game size, reduce the palette.

The generators use the family-cartoonist skill's image helper; its API key lives outside this repository.

Fonts: Bangers and Chewy (SIL Open Font License, see `assets/fonts/OFL.txt`), Press Start 2P from Google Fonts.
