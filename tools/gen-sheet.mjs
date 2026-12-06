// Generates a 4x4 pixel-art walk sheet for one family member (rows: down, left, right, up).
// Uses the family-cartoonist skill's fal helper and the character's identity text from the family studio.
//   node tools/gen-sheet.mjs <character> <out.png> ["extra prompt"]
// References: art-src/refs/<character>_front|_side|_back.webp
// Then: python tools/cut-sheet.py <out.png> assets/sprites/<character>.png --height <game px>
import { pathToFileURL, fileURLToPath } from "node:url";
import { dirname, resolve } from "node:path";
const ROOT = resolve(dirname(fileURLToPath(import.meta.url)), "..");
const LIB = pathToFileURL(resolve(process.env.USERPROFILE || process.env.HOME, ".claude/skills/family-cartoonist/scripts/lib.mjs")).href;
const { falEdit, family } = await import(LIB);

const [id, out, extra = ""] = process.argv.slice(2);
const c = family().characters[id];
if (!c) throw new Error(`Unknown character ${id}`);
const refs = ["front", "side", "back"].map((v) => resolve(ROOT, `art-src/refs/${id}_${v}.webp`));
const dog = id === "july";
const verb = dog ? "running" : "walking";
const prompt = [
  `Reference images: image 1 is ${c.name} from the front, image 2 is ${c.name} from the side (facing right), image 3 is ${c.name} from the back.`,
  `Make a pixel art sprite sheet of ${c.name} for a top-down 16-bit adventure game (three-quarter top-down view, SNES era).`,
  `Character: ${c.identity}. Keep every identity detail recognizable, simplified to pixel art.`,
  `Layout: an exact grid of 4 rows and 4 columns on a flat solid pure magenta (#FF00FF) background, nothing else in the image.`,
  `Row 1: ${verb} toward the viewer (front view). Row 2: ${verb} to the left (side view). Row 3: ${verb} to the right (side view). Row 4: ${verb} away from the viewer (back view).`,
  `Each row is a 4-frame ${dog ? "run" : "walk"} cycle with clearly different leg positions per frame. Every frame is the same size, centred in its cell, feet on the same baseline, evenly spaced, never overlapping or touching.`,
  dog ? "Cute small terrier proportions, tail up." : "Chibi game proportions: head about a third of the body height, but keep the age, gender and face recognizable; adults must look like adults.",
  `Real pixel art: big chunky square pixels (each sprite about ${dog ? "32 by 24" : "32 by 48"} art pixels), a clean dark 1-pixel outline, a limited palette of about 16 colours, flat colours with one darker shade, no anti-aliasing, no gradients, no blur, no 3D.`,
  `No text, no labels, no grid lines, no shadows on the background.`,
  extra,
].filter(Boolean).join(" ");
const r = await falEdit({ model: "gpt", refs, prompt, shape: "square", out, quality: "medium" });
console.log(`OUT ${out} (~$${(r.cost + refs.length * 0.008).toFixed(2)}, ${r.seconds}s)`);
