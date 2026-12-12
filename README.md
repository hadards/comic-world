# July's Great Escape 🐶

A retro pixel adventure starring our family. A masked squirrel raids the kitchen and steals everyone's favourite thing, July chases it out of the garden gate, and the family has to catch up: solve puzzles, recruit each other, collect golden acorns and stickers, and follow July's paw prints across town before sunset.

Plain JavaScript (ES modules) on a 2D canvas, no build step. It runs as static files.

## Play
Online: open the site's front page. Locally, serve the folder with any static server, for example:
```bash
python -m http.server 8080   # then open http://localhost:8080
```

**Keyboard:** arrows / WASD move · Shift run · Space or E talk / use power · Tab or Q swap character · I backpack · M town map · H hint · Esc close
**Phone:** stick on the left, **A** (talk / power) and **B** (run) on the right. Held sideways, the game fills the screen edge to edge. Held upright, it turns into a handheld console with SWAP / BAG / MAP / HINT under the screen, and the comic scenes stack their speech bubbles under the pictures. Add `?touch` to the address to preview the phone layout on a computer.

## The story (one Saturday, morning to sunset)
| Chapter | Place | What happens | Who joins | Power |
|---|---|---|---|---|
| 0 | The kitchen | The heist, as a 4-panel comic | | |
| 1 | Home Street | Free the neighbour's dog, dodge the bike lane | Barak | **KICK** his football at things |
| 2 | The Park | Apple tree → baker → bread → goose → magnifying glass | Eitan | **LOOK**: paw prints, secret bones, hidden acorns |
| 3 | The Market | Runaway apples, a cat on the cheese stall, a pigeon on the clock | Einav | **PANCAKE**: flips a pancake out of her pan a few steps ahead; animals come running for it, and it's +1 heart if you're hurt |
| 4 | The Canals | The Crow robs the Squirrel; ducks, a broken jetty, a houseboat mast | Erez | **BUILD**: crates that bridge small gaps in the water |
| 5 | Tech Campus | A locked gate, sprinklers, robot mowers and a delivery robot with the laptop... and the Crow again | Hadar | **HACK** gadgets with her phone |
| 6 | The Big Oak | The whole family moves the branch; the Squirrel has babies; the final fight uses all five powers | | |

A GOAL tag always names the next step. Press **HINT** (or H) and July has a thought about it while a yellow arrow points the way for a few seconds; if you stay stuck, the HINT button starts to wiggle.

## Collections
- **Bones** (score and money): spend them at the market **hat stall**.
- **Golden acorns**: 15 hidden around town, some only through Eitan's magnifier. Find them all for a secret ending.
- **Sticker album**: 34 stickers for helping people and little achievements.
- **Hats**: 12 to wear, on whoever leads.
- **Family treasures**: the four stolen things, as they come back.

## Off the main story
**Go anywhere, any time.** Every way between places is open, back and forward (only the fallen branch on the path to the Big Oak waits for the whole family). A place the story has not reached yet is quiet: walk around and pick up bones, its people and scenes wait, and the GOAL points back to where the story is. The **MAP** is a painted town map: it shows who you are and where, a gold star where the story is with July's paw prints leading there, and clouds over places nobody has found yet. Tap a place you have been to travel there.

Things to find whenever you like, during the story or after it (BAG > **Finds** keeps track):
- **July's stash**: 12 things July buried around town. Look for little dirt piles (and leaf piles on stone) and press A next to one to dig.
- **Eitan's nature notebook**: 12 critters that only show up under Eitan's magnifier. Walk up to one and Eitan writes it down, with a fun fact.
- **Barak's goal** in the park: kick the ball up into the net past the pigeon keeper.
- **Errands**: the musician's lost sheet music (after you pay him a bone), the neighbour's reading glasses (ask her again after freeing her dog), a duckling hiding at the canals (after feeding the ducks).
- **Hadar's hacks**: a water show from the park fountain, and the family's faces on the campus ad screen.
- **Day and night**: after the ending the clock keeps running. At night the town turns blue, the lamps glow, fireflies come out and an owl sits in the park. The GOAL tag then lists what's still left to find.

## Saving
The game saves by itself in the browser, on the device you play on (localStorage). There is no server, so it works as plain static files on GitHub Pages.
- **Three save slots**, so everyone in the family can have their own game. On the title screen, **Continue** picks up the last game played, **New game** uses the first empty slot (or lets you pick one to start over in), and **Load game** lists all three with who leads, where you are, acorns, stickers and playing time.
- **Save file / Load file** in the Load game list: download a slot as a small file and open it on another phone or computer to carry on there.
- In the backpack, **Change saved game** goes back to the title to switch slots.
- Clearing the browser's data for the site erases its saves, so keep a save file if a game matters.

## Code
| File | What it does |
|---|---|
| `src/main.js` | Loads images, sizes the screen, runs the frame loop |
| `src/game.js` | The engine: state and saving, moving and colliding, powers, hazards, collecting, drawing |
| `src/story.js` | Every place's people, dialogue, puzzles, goals and July's hints |
| `src/extras.js` | The side things: July's stash, the nature notebook, the park goal, errands, Hadar's extra hacks, day and night |
| `src/data.js` | Characters, portraits, areas (props, walls, water, exits), stickers, hats, July's stash, critters, comic scripts |
| `src/ui.js` | Dialogue, comic scenes, backpack, hat stall, town map, sticker pop-ups, title and ending |
| `src/input.js` | Keyboard and touch controls |
| `src/audio.js` | Synthesised chiptune sound effects and music |
| `src/util.js` | Pixel drawing helpers, item, stash and critter icons, hats |

## Art pipeline
Characters are pixel sprites generated from our hand-drawn comic characters, then cleaned onto a true pixel grid. Big dialogue portraits are the original drawings, and the comic scenes were made in the same family cartoon style.
- `tools/layout.py <area> <out.png>`: a flat colour plan of an area, drawn from its walls and water in `src/data.js`, so the painted ground lines up with what the game treats as solid.
- `tools/gen-sheet.mjs <character> <out.png>`: 4x4 walk sheet (down, left, right, up) for a family member.
- `tools/gen-img.mjs <out.png> <shape> <prompt.txt> <refs...>`: ground paintings, props sheets, extra characters (prompts in `tools/prompts/`).
- `tools/cut-sheet.py`, `tools/cut-props.py` and `tools/cut-auto.py`: cut the background away, snap to a pixel grid at game size, reduce the palette. `cut-auto.py` finds sprites wherever they are, for sheets that ignored the grid.

The generators use the family-cartoonist skill's image helper; its API key lives outside this repository.

Fonts: Bangers and Chewy (SIL Open Font License, see `assets/fonts/OFL.txt`), Press Start 2P from Google Fonts.
