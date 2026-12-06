// Generic game-art call (ground paintings, props sheets, NPC sheets, scenes) through the cartoonist skill's fal helper.
//   node tools/gen-img.mjs <out.png> <landscape|portrait|square> <prompt.txt> <ref1> [ref2 ...]
// Prompts live in tools/prompts/. Always pass a sprite sheet as a reference so the style and scale match.
import { readFileSync } from "node:fs";
import { pathToFileURL } from "node:url";
import { resolve } from "node:path";
const LIB = pathToFileURL(resolve(process.env.USERPROFILE || process.env.HOME, ".claude/skills/family-cartoonist/scripts/lib.mjs")).href;
const { falEdit } = await import(LIB);
const [out, shape, promptFile, ...refs] = process.argv.slice(2);
const prompt = readFileSync(promptFile, "utf8").replace(/\s+/g, " ").trim();
const r = await falEdit({ model: "gpt", refs, prompt, shape, out, quality: "medium" });
console.log(`OUT ${out} (~$${(r.cost + refs.length * 0.008).toFixed(2)}, ${r.seconds}s)`);
