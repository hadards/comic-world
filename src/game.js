// The game engine: state and saving, the world simulation (moving, colliding, powers, hazards), collecting, and drawing.
// The story of every place (people, puzzles, goals) lives in story.js and plugs in through the E object at the bottom.
import { W, H, INK, clamp, mk, R, oval, bubble, hudText, keyA, ICON, ITEMS, HAT } from './util.js';
import { SFX } from './audio.js';
import { input } from './input.js';
import * as ui from './ui.js';
import { AREAS, CHARS, FOOT, TALL, STICKERS, HATS } from './data.js';
import * as story from './story.js';
import * as extras from './extras.js';

export const IMG = {}; // every loaded image, by path without folder/extension, e.g. 'sprites/barak', 'props/park/oak'
const g = mk(W, H).getContext('2d'); // the low-res frame
export const frame = g.canvas;
export function resize() { if (frame.width !== W) frame.width = W; } // the view widens on wide phone screens

/* ---------- persistent state ---------- */
export const S = {}; // filled from freshState() or a save by main.js
export function freshState() {
  return { area: 'kitchen', x: 0, y: 0, team: ['barak'], lead: 'barak', inv: [], flags: {}, got: {}, visited: [], hearts: 3, score: 0, time: 0,
    bones: 0, stickers: [], hats: [], wear: {}, built: {}, treasures: [], clock: '09:00' };
}
// saves live in the browser (localStorage), in three slots so everyone can have their own game; no server needed
const SLOTS = [1, 2, 3], slotKey = n => 'julys-great-escape-slot' + n, LAST_KEY = 'julys-great-escape-last', OLD_KEY = 'julys-great-escape-v1';
const store = { // private mode or blocked storage: the game still plays, it just cannot save
  get: k => { try { return localStorage.getItem(k); } catch (e) { return null; } },
  set: (k, v) => { try { localStorage.setItem(k, v); return true; } catch (e) { return false; } },
  del: k => { try { localStorage.removeItem(k); } catch (e) { /* ignore */ } },
};
if (store.get(OLD_KEY)) { if (!store.get(slotKey(1))) store.set(slotKey(1), store.get(OLD_KEY)); if (store.get(slotKey(1))) store.del(OLD_KEY); } // the old single save becomes slot 1
let slot = Number(store.get(LAST_KEY)) || 1;
function parse(raw) {
  try {
    const s = JSON.parse(raw); if (!s || typeof s !== 'object' || !s.area) return null;
    if (s.bones === undefined) s.bones = Object.values(s.got || {}).reduce((n, a) => n + a.filter(i => i < 100).length, 0); // saves from before bones were money
    s.hats = (s.hats || []).filter(h => h !== 'chef'); for (const k in s.wear || {}) if (s.wear[k] === 'chef') delete s.wear[k]; // the chef's hat is gone
    return { ...freshState(), ...s };
  } catch (e) { return null; }
}
export const currentSlot = () => slot;
export function useSlot(n) { slot = n; store.set(LAST_KEY, String(n)); }
export function loadSave(n = slot) { return parse(store.get(slotKey(n))); }
function save() { store.set(slotKey(slot), JSON.stringify({ ...S, x: P.x, y: P.y, dir: P.dir, saved: Date.now() })); }
export function saveNow() { if (mode === 'play' && !busy) save(); } // leaving the page keeps the spot you were standing on
export function clearSave(n = slot) { store.del(slotKey(n)); }
export const saveSlots = () => SLOTS.map(n => ({ n, s: loadSave(n) }));
export const saveText = n => store.get(slotKey(n)); // for a backup file
export function importSave(n, text) { const s = parse(text); return !!s && store.set(slotKey(n), JSON.stringify(s)); }
const flag = k => !!S.flags[k];
const set = (k, v = true) => { S.flags[k] = v; save(); };
const count = (lo, hi) => Object.values(S.got).reduce((n, a) => n + a.filter(i => i >= lo && i < hi).length, 0);
export const acornCount = () => count(200, 300);
export const ACORNS_TOTAL = Object.values(AREAS).reduce((n, a) => n + (a.acorns || []).length, 0);

/* ---------- runtime ---------- */
const P = { x: 0, y: 0, dir: 'down', anim: 0, moving: false, inv: 0, kx: 0, ky: 0, dust: 0, cool: 0 };
let area = null, ground = null, props = [], npcs = [], items = [], treats = [], secrets = [], acorns = [], bikes = [], parts = [], actors = [], crates = [], swoops = [];
let trail = [], cam = { x: 0, y: 0 }, focus = null, shake = 0, time = 0, busy = 0, mode = 'title', lens = 0, bikeT = 2, exitCool = 0, banner = 0;
let ball = null, snack = null, flipT = 0, hackFx = 0, idle = 0, lastGoal = '', arrowT = 0;
export const isPlaying = () => mode === 'play';
export const inCutscene = () => busy > 0;
const FOLLOW_GAP = 26; // pixels between family members walking in a line
const ROW = { down: 0, left: 1, right: 2, up: 3 }, DIR = { down: [0, 1], up: [0, -1], left: [-1, 0], right: [1, 0] };
const cell = img => ({ w: img.width / 4, h: img.height / 4 });
const heads = new Map();
function headOf(img) { // where the head is in the first frame: top-centre of the drawn pixels, for the HUD faces
  if (heads.has(img)) return heads.get(img);
  const c = cell(img), w = Math.round(c.w), h = Math.round(c.h), t = mk(w, h).getContext('2d'); t.drawImage(img, 0, 0);
  const a = t.getImageData(0, 0, w, h).data; let top = -1, x0 = w, x1 = 0;
  for (let y = 0; y < h && (top < 0 || y < top + 12); y++) for (let x = 0; x < w; x++) if (a[(y * w + x) * 4 + 3]) { if (top < 0) top = y; x0 = Math.min(x0, x); x1 = Math.max(x1, x); }
  const r = { x: Math.round((x0 + x1 + 1) / 2), y: Math.max(0, top - 1) }; heads.set(img, r); return r;
}
const inR = (x, y, r) => x > r[0] && x < r[2] && y > r[1] && y < r[3];
const SHADOWED = new Set(['oak', 'birch', 'apple_tree', 'bush', 'bench', 'bike', 'car', 'bakery_cart', 'bins', 'fruit_stall', 'cheese_stall', 'fish_stall', 'flower_stall',
  'hat_stall', 'waffle_stall', 'crates', 'barrel', 'handcart', 'canal_bench', 'tech_bench', 'scooters', 'solar_tree', 'big_oak', 'stump', 'rock']);

/* ---------- small async helpers for scripted moments ---------- */
const waits = [];
const wait = s => new Promise(res => waits.push({ t: s, res }));
function moveActor(a, x, y, speed, z) { return new Promise(res => { a.path.push({ x, y, speed, res, z }); }); } // z: the height to end at (flying)
async function cutscene(fn) { busy++; try { await fn(); } finally { busy--; } }
function actor(sheet, x, y, dir, opts = {}) { const a = { sheet: IMG[sheet], x, y, dir, path: [], anim: 0, bubble: '', z: 0, ...opts }; if (opts.img) a.img = IMG[opts.img]; actors.push(a); return a; }
function walkNpc(n, x, y, speed) { return new Promise(res => { n.walk = { x, y, speed, res }; }); }

/* ---------- areas ---------- */
export function enterArea(id, at) {
  S.area = id; area = AREAS[id];
  if (!S.visited.includes(id)) S.visited.push(id);
  const src = IMG['ground/' + area.ground];
  ground = mk(src.width, src.height); const c = ground.getContext('2d'); c.drawImage(src, 0, 0);
  props = (area.props || []).map(([key, x, y]) => ({ key, name: key.split('/')[1], img: IMG['props/' + key], x, y }));
  for (const p of props) if (SHADOWED.has(p.name)) { // soft shadows baked into the ground
    const rx = Math.round(p.img.width * (TALL.has(p.name) ? 0.4 : 0.48)); c.globalAlpha = 0.28; oval(c, p.x + 4, p.y - 1, rx, Math.max(2, Math.round(rx * 0.35)), '#14240c'); c.globalAlpha = 1;
  }
  const got = S.got[id] || (S.got[id] = []);
  treats = (area.treats || []).map(([x, y], i) => ({ x, y, i, got: got.includes(i) }));
  secrets = (area.secrets || []).map(([x, y], i) => ({ x, y, i: 100 + i, got: got.includes(100 + i), seen: false }));
  acorns = (area.acorns || []).map(([x, y, how], i) => ({ x, y, i: 200 + i, how, got: got.includes(200 + i), seen: false }));
  bikes = []; actors = []; items = []; crates = []; swoops = []; parts = []; ball = null; snack = null; lens = 0; focus = null;
  P.x = at ? at.x : area.start.x; P.y = at ? at.y : area.start.y; P.dir = (at && at.dir) || area.start.dir || P.dir;
  trail = []; P.inv = 0; exitCool = 0.6; banner = 3;
  npcs = []; story.build(id); extras.build(id);
  cam.x = clamp(P.x - W / 2, 0, ground.width - W); cam.y = clamp(P.y - H / 2 - 10, 0, ground.height - H);
  mode = 'play'; save();
  story.enter(id);
}
const acornShown = a => !a.how || (a.how === 'look' ? a.seen : flag(a.how));
const builtGap = i => (S.built[S.area] || []).includes(i);

/* ---------- inventory, collections and rewards ---------- */
function give(id) { if (!S.inv.includes(id)) S.inv.push(id); SFX.item(); ui.toast('Got: ' + ITEMS[id].name + '!', 3); save(); }
function take(id) { S.inv = S.inv.filter(i => i !== id); save(); }
function addScore(n) { S.score += n; save(); }
function addBones(n) { S.bones += n; save(); }
function sticker(id) {
  if (S.stickers.includes(id)) return;
  S.stickers.push(id); save(); SFX.sticker();
  ui.stickerPop(STICKERS.find(s => s.id === id));
}
function giveHat(id) { if (S.hats.includes(id)) return; S.hats.push(id); save(); }
function recover(id) { if (!S.treasures.includes(id)) S.treasures.push(id); take(id); SFX.join(); save(); }
function join(id) {
  if (!S.team.includes(id)) S.team.push(id);
  trail = []; SFX.join(); save();
  if (S.team.length === 5) sticker('team');
}
export function wearHat(id) { S.wear[S.lead] = S.wear[S.lead] === id ? null : id; SFX.swap(); save(); } // on the leader, or off again
export function buyHat(id) {
  const h = HATS.find(x => x.id === id);
  if (!h || S.hats.includes(id) || S.bones < h.price) return false;
  S.bones -= h.price; giveHat(id); S.wear[S.lead] = id; SFX.buy(); sticker('shopper'); save();
  return true;
}
function collect(t, kind) {
  t.got = true; (S.got[S.area] || (S.got[S.area] = [])).push(t.i);
  const spark = n => { for (let i = 0; i < n; i++) parts.push({ k: 'spark', x: t.x, y: t.y, vx: (Math.random() - 0.5) * 60, vy: -30 - Math.random() * 40, life: 0.5, max: 0.5, col: kind === 'acorn' ? '#ffd23f' : '#fff6a0' }); };
  if (kind === 'treat') { addScore(10); addBones(1); SFX.treat(); spark(8); if (count(0, 100) >= 50) sticker('bones'); }
  if (kind === 'secret') { addScore(25); addBones(3); SFX.treat(); spark(10); ui.toast('Secret bone! +3 bones', 2); if (count(100, 200) >= 6) sticker('secrets'); }
  if (kind === 'acorn') {
    addScore(50); SFX.acorn(); spark(16); const n = acornCount();
    ui.toast(`Golden acorn! ${n} / ${ACORNS_TOTAL}`, 3);
    if (n === 1) cutscene(() => ui.say([{ who: S.lead, text: 'A golden acorn! The Squirrel must be dropping its loot everywhere.' }, { who: S.lead, text: 'I bet there are more hidden around town. Some only show up under a magnifying glass.' }]));
    if (n === 5) sticker('acorns5');
    if (n === 10) { giveHat('acorn'); ui.toast('10 golden acorns: you earned the Golden acorn hat! (BAG > Hats)', 5); }
    if (n === ACORNS_TOTAL) sticker('acorns15');
  }
  save();
}

/* ---------- player actions and powers ---------- */
function nearestTalk() {
  let best = null, bd = 30;
  for (const n of npcs) if (n.talk && !n.hidden) { const d = Math.hypot(n.x - P.x, n.y - P.y); if (d < bd) { bd = d; best = n; } }
  return best;
}
function nearestHack() {
  let best = null, bd = 52;
  for (const n of npcs) if (n.hack) { const d = Math.hypot(n.x - P.x, n.y - P.y); if (d < bd) { bd = d; best = n; } }
  return best;
}
export function pressA() {
  if (ui.advance()) return;
  if (mode !== 'play' || busy || ui.panelOpen()) return;
  const n = nearestTalk();
  if (n && !(S.lead === 'hadar' && n.hack)) { faceTo(n); cutscene(() => n.talk()); return; } // Hadar hacks a gadget instead of chatting to it
  ({ barak: kick, eitan: useLens, einav: flipPancake, erez: buildCrate, hadar: hack })[S.lead]();
}
function faceTo(n) { const dx = n.x - P.x, dy = n.y - P.y; P.dir = Math.abs(dx) > Math.abs(dy) ? (dx > 0 ? 'right' : 'left') : (dy > 0 ? 'down' : 'up'); }
function kick() {
  if (ball || P.cool > 0) return;
  const d = DIR[P.dir];
  ball = { x: P.x + d[0] * 8, y: P.y + d[1] * 4, vx: d[0] * 190, vy: d[1] * 190, z: 0, vz: 70, t: 0, hit: false };
  SFX.kick(); P.cool = 0.4; puff(P.x, P.y, 3, '#e9dcc0');
}
function useLens() {
  if (lens > 0) return;
  lens = 5; SFX.lens(); reveal();
  sticker('detective');
  story.onLook();
}
function reveal() {
  secrets.forEach(s => { if (Math.hypot(s.x - P.x, s.y - P.y) < 130) s.seen = true; });
  acorns.forEach(a => { if (a.how === 'look' && Math.hypot(a.x - P.x, a.y - P.y) < 130) a.seen = true; });
}
// Einav's power: she flips a pancake out of her pan. It spins through the air, lands a few steps ahead and steams, and animals come for it.
const FLY = 0.55, PAN = 0.45; // seconds in the air; seconds the pan is out
const panAt = () => { const d = DIR[P.dir]; return { x: P.x + (d[0] ? d[0] * 12 : 1), y: P.y + (d[1] > 0 ? 1 : 0) }; }; // the middle of the pan, in Einav's hands
function flipPancake() {
  if (P.cool > 0 || (snack && (snack.by || snack.fly > 0))) return; // not while one is in the air or being eaten
  const d = DIR[P.dir], hand = panAt();
  let k = 40; while (k > 10 && blocked(P.x + d[0] * k, P.y + d[1] * k * 0.8)) k -= 4; // as far as it can land on open ground
  snack = { x: Math.round(P.x + d[0] * k), y: Math.round(P.y + d[1] * k * 0.8 + (d[1] ? 0 : 2)), t: 0, by: null, fly: FLY, x0: hand.x, y0: hand.y };
  P.cool = 0.7; flipT = PAN; SFX.flip();
}
function landPancake() {
  snack.fly = 0; SFX.snack(); puff(snack.x, snack.y, 5, '#ffe7b0');
  for (const n of npcs) if (n.lure && !snack.by && Math.hypot(n.x - snack.x, n.y - snack.y) < (n.lureR || 130)) n.lure(snack);
  story.onSnack(snack);
}
function eatSnack() { if (snack) { puff(snack.x, snack.y, 5, '#ffe7b0'); snack = null; } }
function buildCrate() {
  if (P.cool > 0) return;
  const d = DIR[P.dir], x = Math.round(P.x + d[0] * 18), y = Math.round(P.y + d[1] * 15 + (d[1] ? 0 : 1));
  P.cool = 0.5;
  const gi = (area.gaps || []).findIndex((r, i) => !builtGap(i) && x > r[0] - 12 && x < r[2] + 12 && y > r[1] - 14 && y < r[3] + 14);
  if (gi >= 0) { // a crate bridge over the water
    const r = area.gaps[gi]; (S.built[S.area] || (S.built[S.area] = [])).push(gi); save();
    SFX.build(); SFX.splash(); shake = 0.12; splash((r[0] + r[2]) / 2, (r[1] + r[3]) / 2, 14);
    story.onBuild(gi); return;
  }
  if (blocked(x, y) || wet(x, y)) { SFX.bonk(); ui.toast('No room for a crate there.', 1.6); return; }
  crates.push({ x, y, t: 0 }); if (crates.length > 3) crates.shift();
  SFX.build(); puff(x, y, 6, '#c98a45');
}
function hack() {
  if (P.cool > 0) return;
  P.cool = 0.8; hackFx = 0.8; SFX.hack();
  const t = nearestHack();
  if (!t) return ui.toast('Nothing to hack nearby. Look for gadgets with a blinking light!', 2.4);
  faceTo(t); cutscene(() => t.hack());
}
export function swap() {
  if (mode !== 'play' || busy || S.team.length < 2) return;
  const i = S.team.indexOf(S.lead); S.lead = S.team[(i + 1) % S.team.length]; SFX.swap();
  ui.toast('Now playing: ' + CHARS[S.lead].name + ' · A = ' + CHARS[S.lead].powerName, 2.5); save();
}

/* ---------- collision ---------- */
function wet(x, y) {
  if (!area.water || !area.water.some(r => inR(x, y, r))) return false;
  if ((area.islands || []).some(r => inR(x, y, r))) return false;
  return !(area.gaps || []).some((r, i) => builtGap(i) && inR(x, y, r));
}
function blocked(x, y, forBall) {
  const Wd = ground.width, Hd = ground.height;
  // an exit's opening reaches past the edge margins below (30 px at the top, 10 at the bottom), or walking stops a step short of it
  for (const e of area.exits) { const [x0, y0, x1, y1] = e.rect; if (x >= x0 - 6 && x <= x1 + 6 && y >= Math.min(y0, Hd - 12) && y <= Math.max(y1, 32)) return false; }
  if (x < 8 || x > Wd - 8 || y < 30 || y > Hd - 10) return true;
  for (const r of area.walls) if (inR(x, y, r)) return true;
  if (!forBall && wet(x, y)) return true;
  if (area.pond) { const p = area.pond, dx = (x - p.x) / (p.rx + 4), dy = (y - p.y) / (p.ry + 4); if (dx * dx + dy * dy < 1) return true; }
  if (area.fountain && Math.hypot(x - area.fountain.x, (y - (area.fountain.y - 14)) * 1.7) < 30) return true;
  for (const p of props) { const f = FOOT[p.name]; if (f && Math.abs(x - p.x) < f[0] && y > p.y - f[1] && y < p.y + 3) return true; }
  for (const n of npcs) if (n.solid !== false && !n.hidden && !n.z) { const w = n.wide || 7; if (Math.abs(x - n.x) < w && y > n.y - (n.deep || 4) && y < n.y + 3) return true; }
  if (!forBall) for (const c of crates) if (Math.abs(x - c.x) < 8 && y > c.y - 7 && y < c.y + 3) return true;
  return false;
}
function move(o, vx, vy, dt) { const nx = o.x + vx * dt, ny = o.y + vy * dt; if (!blocked(nx, o.y)) o.x = nx; if (!blocked(o.x, ny)) o.y = ny; }
const dirOf = (vx, vy, cur) => (Math.abs(vx) < 0.01 && Math.abs(vy) < 0.01) ? cur : Math.abs(vx) > Math.abs(vy) * 1.1 ? (vx > 0 ? 'right' : 'left') : (vy > 0 ? 'down' : 'up');
function puff(x, y, n, col) { for (let i = 0; i < n; i++) parts.push({ k: 'dust', x: x + (Math.random() - 0.5) * 6, y, vx: (Math.random() - 0.5) * 20, vy: -Math.random() * 12, life: 0.45, max: 0.45, col }); }
function splash(x, y, n) { for (let i = 0; i < n; i++) parts.push({ k: 'water', x: x + (Math.random() - 0.5) * 10, y, vx: (Math.random() - 0.5) * 50, vy: -30 - Math.random() * 40, life: 0.7, max: 0.7 }); }
function burst(x, y, k, n, col) { for (let i = 0; i < n; i++) parts.push({ k, x: x + (Math.random() - 0.5) * 8, y: y + (Math.random() - 0.5) * 6, vx: (Math.random() - 0.5) * 40, vy: -20 - Math.random() * 30, life: 1.2, max: 1.2, col, p: Math.random() * 6 }); }
function hurt(nx, ny, why) {
  if (P.inv > 0 || busy) return;
  S.hearts--; P.inv = 1.4; P.kx = nx * 190; P.ky = ny * 190; shake = 0.3; SFX.hit(); puff(P.x, P.y, 6, '#ffffff');
  if (S.hearts <= 0) cutscene(async () => {
    await ui.say([{ who: S.lead, text: why || 'Ouch! Okay, starting this place again...' }]);
    S.hearts = 3; P.x = area.start.x; P.y = area.start.y; trail = []; save();
  });
}
function swoop(x, y) { swoops.push({ x, y, t: 0, side: Math.random() < 0.5 ? -1 : 1, hit: false }); SFX.caw(); }

/* ---------- update ---------- */
export function update(dt) {
  time += dt; ui.tick(dt);
  for (let i = waits.length - 1; i >= 0; i--) { waits[i].t -= dt; if (waits[i].t <= 0) { const w = waits.splice(i, 1)[0]; w.res(); } }
  if (mode !== 'play') return;
  S.time += dt;
  ambient(dt);
  // scripted actors and walking NPCs move even during cutscenes
  for (const a of actors) {
    const p = a.path[0]; if (!p) continue;
    const dx = p.x - a.x, dy = p.y - a.y, L = Math.hypot(dx, dy), st = p.speed * dt;
    a.dir = dirOf(dx, dy, a.dir); a.anim += dt * 12; if (Math.abs(dx) > 0.5) a.flip = a.faceRight ? dx > 0 : dx < 0;
    if (p.z !== undefined) { if (p.z0 === undefined) { p.z0 = a.z; p.L0 = L || 1; } a.z = p.z + (p.z0 - p.z) * Math.max(0, L - st) / p.L0; }
    if (L <= st) { a.x = p.x; a.y = p.y; a.path.shift(); p.res(); } else { a.x += dx / L * st; a.y += dy / L * st; }
  }
  actors = actors.filter(a => a.keep || a.path.length || (a.x > -30 && a.x < ground.width + 30 && a.y > -40 && a.y < ground.height + 40));
  for (const n of npcs) if (n.walk) {
    const w = n.walk, dx = w.x - n.x, dy = w.y - n.y, L = Math.hypot(dx, dy), st = w.speed * dt;
    if (Math.abs(dx) > 0.5) n.flip = n.faceRight ? dx > 0 : dx < 0; n.walking = true; n.anim = (n.anim || 0) + dt * 10; if (n.sheet) n.dir = dirOf(dx, dy, n.dir);
    if (L <= st) { n.x = w.x; n.y = w.y; n.walk = null; n.walking = false; w.res(); } else { n.x += dx / L * st; n.y += dy / L * st; }
  }
  patrols(dt);
  updateBall(dt);
  updateSwoops(dt);
  story.tick(dt); extras.tick(dt);
  if (snack) {
    if (snack.fly > 0) { snack.fly -= dt; if (snack.fly <= 0) landPancake(); }
    else { snack.t += dt; if (snack.t > 10 && !snack.by) { puff(snack.x, snack.y, 4, '#e9dcc0'); snack = null; } } // it goes cold
  }
  flipT = Math.max(0, flipT - dt);
  if (busy || ui.talking() || ui.panelOpen()) { P.moving = false; followCam(dt); return; }

  // player
  const run = input.run, sp = run ? 92 : 62, mv = Math.hypot(input.x, input.y) > 0.15, was = P.moving;
  P.moving = mv;
  if (mv) { P.dir = dirOf(input.x, input.y, P.dir); P.anim += dt * (run ? 11 : 8); P.dust -= dt; if (!was || P.dust <= 0) { puff(P.x, P.y, run ? 3 : 2, '#e9dcc0'); P.dust = run ? 0.18 : 0.32; } }
  else P.anim = 0;
  const ox = P.x, oy = P.y;
  move(P, input.x * sp + P.kx, input.y * sp + P.ky, dt);
  P.kx *= Math.pow(0.02, dt); P.ky *= Math.pow(0.02, dt);
  P.inv = Math.max(0, P.inv - dt); P.cool = Math.max(0, P.cool - dt); lens = Math.max(0, lens - dt); hackFx = Math.max(0, hackFx - dt);
  if (Math.hypot(P.x - ox, P.y - oy) > 0.01) { trail.push({ x: P.x, y: P.y, dir: P.dir }); if (trail.length > 600) trail.shift(); }

  // pickups
  for (const t of treats) if (!t.got && Math.hypot(P.x - t.x, P.y - 2 - t.y) < 11) collect(t, 'treat');
  for (const t of secrets) if (!t.got && t.seen && Math.hypot(P.x - t.x, P.y - 2 - t.y) < 11) collect(t, 'secret');
  for (const a of acorns) if (!a.got && acornShown(a) && Math.hypot(P.x - a.x, P.y - 2 - a.y) < 11) collect(a, 'acorn');
  for (const it of items) if (!it.drop && Math.hypot(P.x - it.x, P.y - it.y) < 11) {
    items = items.filter(i => i !== it);
    if (it.pick) it.pick(it); else { give(it.id); if (it.flag) set(it.flag); }
  }
  if (lens > 0) reveal();
  if (snack && !snack.by && snack.t > 0.4 && Math.hypot(P.x - snack.x, P.y - snack.y) < 9 && S.hearts < 3) { S.hearts++; SFX.heal(); burst(P.x, P.y - 20, 'heart', 3); ui.toast('Yum! +1 heart', 1.5); snack = null; }

  // animals that guard their spot push you back
  for (const n of npcs) if (n.honk && !n.z && Math.hypot(P.x - n.x, P.y - n.y) < (n.honkR || 18)) {
    const dx = P.x - n.x, dy = P.y - n.y, L = Math.hypot(dx, dy) || 1; P.kx = dx / L * 150; P.ky = dy / L * 150;
    if (!n.bubbleT) { (SFX[n.honkSfx || 'honk'])(); n.bubble = n.honkText || 'HONK!'; n.bubbleT = 1; }
  }
  for (const n of npcs) if (n.bubbleT) { n.bubbleT = Math.max(0, n.bubbleT - dt); if (!n.bubbleT) n.bubble = ''; }
  for (const n of npcs) if (n.spray && sprayOn(n) && Math.hypot(P.x - n.x, P.y - n.y) < 22 && P.inv <= 0) { // sprinklers
    const dx = P.x - n.x, dy = P.y - n.y, L = Math.hypot(dx, dy) || 1; P.kx = dx / L * 170; P.ky = dy / L * 170; P.inv = 0.5;
    SFX.splash(); splash(P.x, P.y - 10, 6); n.bubble = 'SPLASH!'; n.bubbleT = 0.8;
  }

  if (area.lanes) updateBikes(dt);
  exits();
  followCam(dt);
  // the yellow arrow only shows after HINT; stuck on the same goal for a while, the HINT button wiggles
  const gl = story.goal();
  if (arrowT > 0) arrowT -= dt;
  if (gl && gl.text === lastGoal) { idle += dt; if (idle > 45) ui.nudgeHint(true); }
  else { lastGoal = gl ? gl.text : ''; idle = 0; arrowT = 0; ui.nudgeHint(false); }
}
// HINT: July has a thought about the next step and the yellow arrow points the way for a few seconds
export function askHint() {
  if (mode !== 'play' || busy || ui.talking()) return;
  const gl = story.goal(); if (!gl) return;
  if (gl.july) ui.hint(gl.july); else ui.toast(gl.text);
  arrowT = 10; idle = 0; ui.nudgeHint(false);
}
const sprayOn = n => !n.off && (time + n.spray) % 4.5 < 1.6;
function patrols(dt) {
  for (const n of npcs) if (n.path && !n.walk && !n.stop) {
    const tg = n.path[n.pi], dx = tg[0] - n.x, dy = tg[1] - n.y, L = Math.hypot(dx, dy) || 1;
    const ahead = crates.find(c => Math.hypot(c.x - (n.x + dx / L * 15), c.y - (n.y + dy / L * 12)) < 12);
    if (ahead) {
      if (n.onBlock) { if (!n.blocked) { n.blocked = true; n.onBlock(); } continue; }
      n.sign = -(n.sign || 1); n.pi = (n.pi + n.sign + n.path.length) % n.path.length; continue; // turn around
    }
    if (n.blocked) { n.blocked = false; if (n.onFree) n.onFree(); }
    const st = n.speed * dt; if (Math.abs(dx) > 0.5) n.flip = n.faceRight ? dx > 0 : dx < 0;
    if (L <= st) { n.x = tg[0]; n.y = tg[1]; n.pi = (n.pi + (n.sign || 1) + n.path.length) % n.path.length; } else { n.x += dx / L * st; n.y += dy / L * st; }
    if (n.hurts && Math.abs(P.x - n.x) < 11 && Math.abs(P.y - n.y) < 8) { const a = P.x - n.x, b = P.y - n.y, l = Math.hypot(a, b) || 1; hurt(a / l, b / l, n.hurtText); }
  }
}
function updateSwoops(dt) {
  for (const s of swoops) {
    s.t += dt;
    if (!s.hit && s.t >= 1.5) { s.hit = true; if (Math.abs(P.x - s.x) < 13 && Math.abs(P.y - s.y) < 10) hurt(s.side, 0.3, 'Ouch! That crow means business.'); burst(s.x, s.y - 4, 'feather', 3); }
  }
  swoops = swoops.filter(s => s.t < 2.1);
}
function followCam(dt) {
  const fx = focus ? focus.x : P.x, fy = focus ? focus.y : P.y, k = Math.min(1, dt * (focus ? 3 : 5));
  const tx = clamp(fx - W / 2, 0, ground.width - W), ty = clamp(fy - H / 2 - 10, 0, ground.height - H);
  cam.x += (tx - cam.x) * k; cam.y += (ty - cam.y) * k;
}
function ambient(dt) {
  if (S.area === 'park') {
    if (Math.random() < dt * 3) parts.push({ k: 'leaf', x: cam.x + Math.random() * W * 1.2, y: cam.y - 6, vx: -8 - Math.random() * 8, vy: 14 + Math.random() * 10, p: Math.random() * 6, life: 14, max: 14, col: Math.random() < 0.5 ? '#f2a03a' : '#e8c547' });
    if (Math.random() < dt * 18) parts.push({ k: 'water', x: area.fountain.x + (Math.random() - 0.5) * 3, y: area.fountain.y - 36, vx: (Math.random() - 0.5) * 22, vy: -22 - Math.random() * 16, life: 0.6, max: 0.6 });
  }
  if (S.area === 'oak') {
    if (Math.random() < dt * 4) parts.push({ k: 'leaf', x: cam.x + Math.random() * W * 1.2, y: cam.y - 6, vx: -6 - Math.random() * 8, vy: 12 + Math.random() * 10, p: Math.random() * 6, life: 14, max: 14, col: Math.random() < 0.5 ? '#f28a2e' : '#ffd23f' });
    if (Math.random() < dt * 2) parts.push({ k: 'firefly', x: cam.x + Math.random() * W, y: cam.y + 40 + Math.random() * (H - 40), vx: 0, vy: 0, life: 4, max: 4, p: Math.random() * 6 });
  }
  const nt = extras.night(); // fireflies come out at night, wherever there is grass
  if (nt > 0.4 && S.area !== 'market' && S.area !== 'campus' && Math.random() < dt * 4 * nt) parts.push({ k: 'firefly', x: cam.x + Math.random() * W, y: cam.y + 40 + Math.random() * (H - 40), vx: 0, vy: 0, life: 4, max: 4, p: Math.random() * 6 });
  if (Math.random() < dt * 4) parts.push({ k: 'mote', x: cam.x + Math.random() * W, y: cam.y + Math.random() * H, vx: 4, vy: -3, life: 3, max: 3 });
  for (const n of npcs) if (n.spray && sprayOn(n) && Math.random() < dt * 30) parts.push({ k: 'water', x: n.x + (Math.random() - 0.5) * 4, y: n.y - 4, vx: (Math.random() - 0.5) * 70, vy: -30 - Math.random() * 30, life: 0.6, max: 0.6 });
  for (let i = parts.length - 1; i >= 0; i--) {
    const p = parts[i]; p.life -= dt; if (p.life <= 0) { parts.splice(i, 1); continue; }
    if (p.k === 'leaf' || p.k === 'feather') { p.x += (p.vx + Math.sin(time * 2 + (p.p || 0)) * 14) * dt; p.y += (p.k === 'feather' ? 16 : p.vy) * dt; }
    else if (p.k === 'water' || p.k === 'spark') { p.vy += 70 * dt; p.x += p.vx * dt; p.y += p.vy * dt; }
    else if (p.k === 'heart' || p.k === 'note') { p.x += Math.sin(time * 4 + (p.p || 0)) * 10 * dt; p.y -= 18 * dt; }
    else if (p.k === 'firefly') { p.x += Math.sin(time + p.p) * 6 * dt; p.y += Math.cos(time * 0.8 + p.p) * 5 * dt; }
    else { p.x += p.vx * dt; p.y += p.vy * dt; }
  }
  shake = Math.max(0, shake - dt); exitCool = Math.max(0, exitCool - dt); if (!busy) banner = Math.max(0, banner - dt);
  for (const it of items) if (it.drop) { it.drop = Math.max(0, it.drop - dt * 90); }
  for (const c of crates) c.t += dt;
}
function updateBall(dt) {
  if (!ball) return;
  const b = ball; b.t += dt;
  if (!b.hit) {
    b.x += b.vx * dt; b.y += b.vy * dt; b.vx *= Math.pow(0.35, dt); b.vy *= Math.pow(0.35, dt);
    b.vz -= 260 * dt; b.z = Math.max(0, b.z + b.vz * dt); if (b.z === 0 && b.vz < 0) b.vz = -b.vz * 0.45;
    for (const n of npcs) if (n.kick && Math.abs(b.x - n.x) < (n.wide || 10) && b.y > n.y - (n.tall || 30) && b.y < n.y + 6) { const v = { vx: b.vx, vy: b.vy }; b.hit = true; b.t = 0; b.vx = -b.vx * 0.3; b.vy = -b.vy * 0.3; SFX.bonk(); cutscene(() => n.kick(v)); break; }
    if (!b.hit && (blocked(b.x, b.y, true) || Math.hypot(b.vx, b.vy) < 12 || b.t > 1.6)) { b.hit = true; b.t = 0; if (wet(b.x, b.y)) splash(b.x, b.y, 5); }
  } else if (b.t > 0.35) {
    const dx = P.x - b.x, dy = P.y - 6 - b.y, L = Math.hypot(dx, dy); // pop back to Barak
    if (L < 8) ball = null; else { b.x += dx / L * 260 * dt; b.y += dy / L * 260 * dt; b.z = 6 + Math.sin(b.t * 9) * 3; }
  }
}
function updateBikes(dt) {
  bikeT -= dt;
  if (bikeT <= 0) { bikeT = 2.2 + Math.random() * 2.5; const l = area.lanes[Math.floor(Math.random() * area.lanes.length)]; bikes.push({ x: l.v > 0 ? -30 : ground.width + 30, y: l.y, v: l.v, f: 0, rang: false }); }
  for (const c of bikes) {
    c.x += c.v * dt; c.f += dt * 8;
    const dx = P.x - c.x, dy = P.y - c.y;
    if (!c.rang && Math.abs(dx) < 70 && Math.abs(dy) < 20 && Math.sign(dx) === Math.sign(c.v)) { c.rang = true; c.bubble = 'Ring ring!'; SFX.ring(); }
    if (Math.abs(dx) < 14 && Math.abs(dy) < 8 && P.inv <= 0 && !busy) { sticker('ringring'); hurt(0, dy < 0 ? -1 : 1, 'Ouch! Bike lanes are for bikes. Look both ways...'); }
  }
  bikes = bikes.filter(c => c.x > -60 && c.x < ground.width + 60);
}
function exits() {
  if (exitCool > 0) return;
  for (const e of area.exits) {
    const [x0, y0, x1, y1] = e.rect;
    if (P.x < x0 || P.x > x1 || P.y < y0 || P.y > y1) continue;
    exitCool = 1;
    if (story.exit(e) === false) { // step back off the exit
      if (x0 === 0) P.x = x1 + 14; else if (x1 >= ground.width) P.x = x0 - 14;
      else if (y0 === 0) P.y = y1 + 14; else P.y = y0 - 14;
      P.kx = P.ky = 0; return;
    }
    fade(() => enterArea(e.to, e.at));
    return;
  }
}
let fadeT = 0, fadeCb = null;
function fade(cb) { fadeT = 0.5; fadeCb = cb; busy++; setTimeout(() => { busy--; const f = fadeCb; fadeCb = null; f && f(); }, 250); }
export function travel(id) { if (mode === 'play' && !busy) fade(() => enterArea(id)); }

/* ---------- the opening and the ending ---------- */
export async function playKitchen() {
  mode = 'scene'; busy++;
  await ui.comic(story.OPENING);
  busy--;
  set('intro');
  await ui.card('Chapter 1 · 09:00', 'Home Street');
  enterArea('home');
}
function finish(onKeep) {
  mode = 'ending';
  const m = Math.floor(S.time / 60), s = Math.floor(S.time % 60);
  ui.showEnding([['Score', S.score], ['Golden acorns', acornCount() + ' / ' + ACORNS_TOTAL], ['Stickers', S.stickers.length + ' / ' + STICKERS.length],
    ['Bones found', count(0, 200)], ['Hats', S.hats.length + ' / ' + HATS.length], ['Time', m + ':' + String(s).padStart(2, '0')]],
  () => { mode = 'play'; if (onKeep) onKeep(); }, () => { clearSave(); location.reload(); });
}

/* ---------- hats: where each family member's head is, per direction and walk frame ---------- */
const HEAD = {};
export function prepSprites() {
  for (const id of Object.keys(CHARS)) {
    const img = IMG['sprites/' + id], c = cell(img), cv = mk(img.width, img.height), cx = cv.getContext('2d');
    cx.drawImage(img, 0, 0);
    const d = cx.getImageData(0, 0, img.width, img.height).data, A = (r, f, x, y) => d[((r * c.h + y) * img.width + f * c.w + x) * 4 + 3] > 0;
    HEAD[id] = [0, 1, 2, 3].map(r => [0, 1, 2, 3].map(f => {
      for (let y = 0; y < c.h; y++) for (let x = 0; x < c.w; x++) if (A(r, f, x, y)) {
        let sx = 0, n = 0; // the centre of the top rows is the top of the head
        for (let yy = y; yy < Math.min(c.h, y + 4); yy++) for (let xx = 0; xx < c.w; xx++) if (A(r, f, xx, yy)) { sx += xx; n++; }
        return { x: sx / n, y, eye: Math.round((c.h - y) * 0.24) };
      }
      return { x: c.w / 2, y: 0, eye: 8 };
    }));
  }
}

/* ---------- drawing ---------- */
const shadow = (x, y, rx) => { g.globalAlpha = 0.32; oval(g, x | 0, y | 0, rx, Math.max(1, rx * 0.4 | 0), '#14240c'); g.globalAlpha = 1; };
function drawSheet(img, dir, anim, moving, x, y, scale = 1, bob = 0) {
  const c = cell(img), f = moving ? Math.floor(anim) % 4 : 0;
  g.drawImage(img, f * c.w, ROW[dir] * c.h, c.w, c.h - bob, Math.round(x - c.w * scale / 2), Math.round(y - (c.h - bob) * scale), c.w * scale, (c.h - bob) * scale);
}
function drawFamily(id, dir, anim, moving, x, y, bob = 0) {
  const img = IMG['sprites/' + id]; drawSheet(img, dir, anim, moving, x, y, 1, bob);
  const hat = S.wear[id], h = HAT[hat]; if (!h || !HEAD[id] || (hat === 'shades' && dir === 'up')) return;
  const c = cell(img), a = HEAD[id][ROW[dir]][moving ? Math.floor(anim) % 4 : 0];
  const hx = Math.round(x - c.w / 2 + a.x - h.width / 2), hy = Math.round(y - c.h + a.y + bob + (hat === 'shades' ? a.eye - 1 : 2 - h.height));
  if (dir === 'left') { g.save(); g.translate(hx + h.width, hy); g.scale(-1, 1); g.drawImage(h, 0, 0); g.restore(); } else g.drawImage(h, hx, hy);
}
function drawPan() { // Einav's frying pan, handle toward her; it jerks up as the pancake leaves it
  const a = panAt(), up = flipT > PAN - 0.15 ? 3 : 0, mirror = P.dir === 'right', x = Math.round(a.x - (mirror ? 10 : 4)), y = Math.round(a.y - 22 - up);
  if (mirror) { g.save(); g.translate(x + ICON.pan.width, y); g.scale(-1, 1); g.drawImage(ICON.pan, 0, 0); g.restore(); } else g.drawImage(ICON.pan, x, y);
}
function drawImg(im, x, y, flip) {
  const ix = Math.round(x - im.width / 2), iy = Math.round(y - im.height);
  if (flip) { g.save(); g.translate(ix + im.width, iy); g.scale(-1, 1); g.drawImage(im, 0, 0); g.restore(); } else g.drawImage(im, ix, iy);
}

export function draw(out) {
  g.setTransform(1, 0, 0, 1, 0, 0); g.globalCompositeOperation = 'source-over'; g.globalAlpha = 1;
  if (ground && (mode === 'play' || mode === 'ending')) drawWorld();
  else { g.fillStyle = '#120c22'; g.fillRect(0, 0, W, H); }
  if (fadeT > 0) { fadeT = Math.max(0, fadeT - 1 / 60); g.fillStyle = `rgba(18,12,34,${Math.min(1, fadeT * 2.4)})`; g.fillRect(0, 0, W, H); }
  const oc = out.getContext('2d'); oc.imageSmoothingEnabled = false; oc.drawImage(frame, 0, 0, out.width, out.height);
}

function drawWorld() {
  const sx = shake ? Math.round((Math.random() - 0.5) * 4) : 0, sy = shake ? Math.round((Math.random() - 0.5) * 4) : 0;
  const cx = Math.round(cam.x) - sx, cy = Math.round(cam.y) - sy;
  g.drawImage(ground, -cx, -cy);
  g.translate(-cx, -cy);
  if (area.pond) { const p = area.pond; for (let i = 0; i < 22; i++) { const a = i * 2.4, rr = 0.2 + (i % 5) / 6, x = p.x + Math.cos(a) * (p.rx - 24) * rr, y = p.y + Math.sin(a) * (p.ry - 18) * rr; if ((time * 2 + i) % 3 < 2) R(g, x + Math.sin(time * 1.5 + i) * 3, y, 4 + (i % 3), 1, 'rgba(190,225,255,.7)'); } }
  for (const r of area.water || []) for (let i = 0; i < (r[2] - r[0]) * (r[3] - r[1]) / 900; i++) { // ripples on canal and creek water
    const x = r[0] + ((i * 97) % (r[2] - r[0])), y = r[1] + 6 + ((i * 53) % Math.max(1, r[3] - r[1] - 12));
    if (x < cx - 10 || x > cx + W + 10 || y < cy - 10 || y > cy + H + 10 || !wet(x, y)) continue;
    if ((time * 1.5 + i * 0.37) % 3 < 2) R(g, x + Math.sin(time + i) * 3, y, 3 + (i % 3), 1, 'rgba(210,235,255,.55)');
  }
  (area.gaps || []).forEach((r, i) => { // crate bridges
    if (!builtGap(i)) return;
    const im = IMG['props/canals/crate'];
    for (let y = r[1] + 2; y < r[3] - 2; y += 14) for (let x = r[0] + 2; x < r[2] - 2; x += 14) g.drawImage(im, Math.round(x), Math.round(y + Math.sin(time * 2 + x) * 0.5), 14, 14);
  });
  for (const tr of story.trails(lens > 0)) { // paw prints, only through the magnifier (faint once found)
    g.globalAlpha = tr.alpha; const ic = ICON[tr.icon || 'paw'];
    for (let k = 0; k < tr.pts.length - 1; k++) {
      const [x0, y0] = tr.pts[k], [x1, y1] = tr.pts[k + 1], L = Math.hypot(x1 - x0, y1 - y0), nx = -(y1 - y0) / L, ny = (x1 - x0) / L;
      for (let s = 0; s < L; s += 15) { const side = Math.round(s / 15) % 2 ? 4 : -4; g.drawImage(ic, Math.round(x0 + (x1 - x0) * s / L + nx * side - 2), Math.round(y0 + (y1 - y0) * s / L + ny * side - 2)); }
    }
    g.globalAlpha = 1;
  }
  for (const t of treats) if (!t.got) { const b = Math.round(Math.sin(time * 4 + t.x) * 1.5); shadow(t.x, t.y + 4, 3); g.drawImage(ICON.bone, t.x - 3, t.y - 3 + b); if ((time * 3 + t.x) % 4 < 0.4) R(g, t.x + 2, t.y - 5 + b, 1, 1, '#fff'); }
  for (const t of secrets) if (!t.got && t.seen) { const b = Math.round(Math.sin(time * 4 + t.x) * 1.5); g.drawImage(ICON.bone, t.x - 3, t.y - 3 + b); R(g, t.x - 4, t.y - 6 + b, 1, 1, '#ffd23f'); R(g, t.x + 4, t.y + 2 + b, 1, 1, '#ffd23f'); }
  for (const a of acorns) if (!a.got && acornShown(a)) {
    const b = Math.round(Math.sin(time * 3 + a.x) * 2); shadow(a.x, a.y + 4, 3); g.drawImage(ICON.acorn, a.x - 3, a.y - 7 + b);
    if ((time * 2 + a.x * 0.1) % 2 < 0.5) { R(g, a.x + 3, a.y - 9 + b, 3, 1, 'rgba(255,240,160,.9)'); R(g, a.x + 4, a.y - 10 + b, 1, 3, 'rgba(255,240,160,.9)'); }
  }
  for (const it of items) { const ic = ICON[ITEMS[it.id] ? ITEMS[it.id].icon : it.id], b = it.drop ? -it.drop : Math.round(Math.sin(time * 3) * 1.5); shadow(it.x, it.y + 4, 4); g.drawImage(ic, Math.round(it.x - ic.width / 2), Math.round(it.y - ic.height + 2 + b)); if ((time * 2) % 2 < 0.3) R(g, it.x + 3, it.y - ic.height + b, 1, 1, '#fff'); }
  if (snack && !(snack.fly > 0)) {
    shadow(snack.x, snack.y + 1, 5); if (snack.by || snack.t < 8 || Math.floor(time * 8) % 2) g.drawImage(ICON.pancake, snack.x - 5, snack.y - 5); // blinks before it goes cold
    if (!snack.by) for (let i = 0; i < 3; i++) { // steam: it smells good from far away
      const ph = (time * 0.8 + i / 3) % 1, x = Math.round(snack.x - 3 + i * 3 + Math.sin(ph * 6 + i * 2) * 1.5), y = Math.round(snack.y - 6 - ph * 14);
      g.globalAlpha = 0.95 * (1 - ph); R(g, x, y, 1, 3, '#fff'); g.globalAlpha = 1;
    }
  }

  const L = [];
  L.push({ y: P.y, d: () => {
    shadow(P.x, P.y, 7); if (P.inv && Math.floor(time * 16) % 2) return;
    if (flipT > 0 && P.dir === 'up') drawPan(); // held in front of her: behind her back when she faces away
    drawFamily(S.lead, P.dir, P.anim, P.moving, P.x, P.y, !P.moving && Math.floor(time * 1.6) % 2 ? 1 : 0);
    if (flipT > 0 && P.dir !== 'up') drawPan();
  } });
  if (snack && snack.fly > 0) { // in the air: an arc out of the pan, turning over
    const k = 1 - snack.fly / FLY, x = snack.x0 + (snack.x - snack.x0) * k, gy = snack.y0 + (snack.y - snack.y0) * k, z = 19 * (1 - k) + 22 * Math.sin(Math.PI * k);
    const h = Math.max(1, Math.round(6 * Math.abs(Math.cos(k * Math.PI * 2))));
    shadow(x, gy + 1, 3); L.push({ y: gy + 0.5, d: () => { g.imageSmoothingEnabled = false; g.drawImage(ICON.pancake, Math.round(x - 5), Math.round(gy - z - h / 2), 11, h); g.imageSmoothingEnabled = true; } });
  }
  S.team.filter(t => t !== S.lead).forEach((t, i) => { // followers walk the leader's path, a fixed distance apart
    const want = (i + 1) * FOLLOW_GAP; let k = trail.length - 1, d = Math.hypot(P.x - (trail[k] || P).x, P.y - (trail[k] || P).y);
    while (k > 0 && d < want) { d += Math.hypot(trail[k].x - trail[k - 1].x, trail[k].y - trail[k - 1].y); k--; }
    const at = trail[k] || { x: P.x - FOLLOW_GAP * (i + 1), y: P.y, dir: P.dir };
    const moving = P.moving && d >= want;
    L.push({ y: at.y, d: () => { shadow(at.x, at.y, 7); drawFamily(t, at.dir, P.anim + 1.5, moving, at.x, at.y); } });
  });
  for (const p of props) L.push({ y: p.y, d: () => {
    const x = Math.round(p.x - p.img.width / 2), y = Math.round(p.y - p.img.height);
    const behind = TALL.has(p.name) && P.y < p.y - 2 && P.y > p.y - p.img.height + 10 && Math.abs(P.x - p.x) < p.img.width / 2;
    g.globalAlpha = behind ? 0.5 : 1; g.drawImage(p.img, x, y); g.globalAlpha = 1;
  } });
  for (const n of npcs) if (!n.hidden) L.push({ y: n.fly ? n.y + 1000 : n.y + (n.z ? 0.5 : 0), d: () => drawNpc(n) }); // flying things stay in front
  for (const c of crates) L.push({ y: c.y, d: () => { const pop = c.t < 0.2 ? Math.round((0.2 - c.t) * 30) : 0; shadow(c.x, c.y, 7); g.drawImage(IMG['props/canals/crate'], c.x - 8, c.y - 15 - pop); } });
  for (const c of bikes) L.push({ y: c.y, d: () => { shadow(c.x, c.y, 12); drawImg(IMG['sprites/npc/' + (Math.floor(c.f) % 2 ? 'cyclist_a' : 'cyclist_b')], c.x, c.y, c.v < 0); } });
  for (const a of actors) L.push({ y: a.y, d: () => {
    if (!a.z) shadow(a.x, a.y, 6);
    if (a.sheet) drawSheet(a.sheet, a.dir, a.anim, a.path.length > 0, a.x, a.y - a.z); else if (a.img) drawImg(a.img, a.x, a.y - a.z, a.flip);
    if (a.carry) g.drawImage(ICON[a.carry], Math.round(a.x - 4), Math.round(a.y - a.z - (a.sheet ? cell(a.sheet).h : a.img ? a.img.height : 10) - 6));
  } });
  if (ball) L.push({ y: ball.y, d: () => { shadow(ball.x, ball.y + 2, 4); g.drawImage(Math.floor(ball.t * (ball.hit ? 8 : 14)) % 2 ? ICON.ball2 : ICON.ball, Math.round(ball.x - 4), Math.round(ball.y - 6 - ball.z)); } }); // two frames: it rolls
  L.sort((a, b) => a.y - b.y).forEach(o => o.d());

  for (const s of swoops) { // the crow: a growing shadow first, then the dive
    const tel = Math.min(1, s.t / 1.5); g.globalAlpha = 0.25 + tel * 0.3; oval(g, s.x, s.y, Math.round(3 + tel * 7), Math.round(1 + tel * 3), '#14240c'); g.globalAlpha = 1;
    if (s.t < 1.5 && Math.floor(time * 8) % 2) hudText(g, '!', s.x - 3, s.y - 22, '#ff5a3c');
    if (s.t > 1.1) {
      const k = s.t < 1.5 ? (s.t - 1.1) / 0.4 : (s.t - 1.5) / 0.6, x = s.t < 1.5 ? s.x + s.side * 200 * (1 - k) : s.x - s.side * 200 * k, y = s.t < 1.5 ? s.y - 150 * (1 - k) - 6 : s.y - 6 - 150 * k;
      drawImg(IMG['sprites/npc/crow_fly'], x, y, s.side > 0);
    }
  }
  for (const p of parts) {
    const a = p.life / p.max;
    if (p.k === 'dust') { g.globalAlpha = a * 0.8; R(g, p.x, p.y, 2, 2, p.col); }
    else if (p.k === 'leaf') { g.globalAlpha = Math.min(1, a * 3); R(g, p.x, p.y, 2, 1, p.col); }
    else if (p.k === 'water') { g.globalAlpha = a; R(g, p.x, p.y, 1, 2, '#d4ecff'); }
    else if (p.k === 'spark') { g.globalAlpha = a; R(g, p.x, p.y, 1, 1, p.col || '#fff6a0'); }
    else if (p.k === 'feather') { g.globalAlpha = Math.min(1, a * 2); R(g, p.x, p.y, 1, 3, '#2a2a3a'); }
    else if (p.k === 'heart') { g.globalAlpha = Math.min(1, a * 2); g.drawImage(ICON.heart, Math.round(p.x - 3), Math.round(p.y)); }
    else if (p.k === 'note') { g.globalAlpha = Math.min(1, a * 2); hudText(g, '♪', Math.round(p.x), Math.round(p.y), p.col || '#ffd23f'); }
  }
  g.globalAlpha = 1;
  if (lens > 0) { const r = 40 + Math.sin(time * 6) * 2; g.strokeStyle = 'rgba(255,230,140,.8)'; g.lineWidth = 1; g.beginPath(); g.arc(Math.round(P.x), Math.round(P.y - 20), r, 0, 7); g.stroke(); }
  if (hackFx > 0) { g.strokeStyle = `rgba(120,240,255,${hackFx})`; g.lineWidth = 1; for (let i = 0; i < 3; i++) { g.beginPath(); g.arc(Math.round(P.x + 4), Math.round(P.y - 30), 6 + i * 6 + (0.8 - hackFx) * 20, -2.4, -0.7); g.stroke(); } }
  g.setTransform(1, 0, 0, 1, 0, 0);

  // lighting
  g.globalCompositeOperation = 'soft-light'; g.fillStyle = area.grade; g.fillRect(0, 0, W, H);
  const nt = extras.night(); // after the story the day goes round: night turns everything blue and the lamps glow
  if (nt > 0) { g.globalCompositeOperation = 'multiply'; g.fillStyle = `rgba(70,80,150,${nt * 0.75})`; g.fillRect(0, 0, W, H); }
  g.globalCompositeOperation = 'screen';
  for (let i = 0; i < 4; i++) { const x0 = ((i * 130 - cx * 0.3 + time * 6) % 560) - 80; g.fillStyle = `rgba(255,214,140,${(area.rays + 0.03 * Math.sin(time * 0.7 + i)) * (1 - nt)})`; g.beginPath(); g.moveTo(x0, 0); g.lineTo(x0 + 40, 0); g.lineTo(x0 + 150, H); g.lineTo(x0 + 90, H); g.closePath(); g.fill(); }
  for (const p of props) if (p.name === 'lamp' || p.name === 'canal_lamp') { const x = p.x - cx, y = p.y - 35 - cy; if (x < -40 || x > W + 40) continue; const r = 30 + nt * 16, gr = g.createRadialGradient(x, y, 1, x, y, r); gr.addColorStop(0, `rgba(255,220,130,${0.4 + nt * 0.4})`); gr.addColorStop(1, 'rgba(255,220,130,0)'); g.fillStyle = gr; g.fillRect(x - r, y - r, r * 2, r * 2); }
  for (const p of parts) if (p.k === 'mote') { g.fillStyle = `rgba(255,240,190,${(p.life / p.max) * 0.8})`; g.fillRect(Math.round(p.x - cx), Math.round(p.y - cy), 1, 1); }
  for (const p of parts) if (p.k === 'firefly') { const on = (0.5 + 0.5 * Math.sin(time * 5 + p.p)) * (p.life / p.max); g.fillStyle = `rgba(230,255,140,${on})`; g.fillRect(Math.round(p.x - cx), Math.round(p.y - cy), 1, 1); g.fillStyle = `rgba(230,255,140,${on * 0.25})`; g.fillRect(Math.round(p.x - cx) - 1, Math.round(p.y - cy) - 1, 3, 3); }
  g.globalCompositeOperation = 'multiply';
  const vg = g.createRadialGradient(W / 2, H / 2, H * 0.4, W / 2, H / 2, H * 0.95); vg.addColorStop(0, 'rgba(255,255,255,0)'); vg.addColorStop(1, S.area === 'oak' ? 'rgba(70,30,110,.75)' : 'rgba(90,50,110,.6)'); g.fillStyle = vg; g.fillRect(0, 0, W, H);
  g.globalCompositeOperation = 'source-over';

  // bubbles above the lighting so they stay readable
  for (const a of actors) if (a.bubble) bubble(g, a.bubble, a.x - cx, a.y - a.z - cy - (a.sheet ? cell(a.sheet).h : a.img ? a.img.height : 20) - 4, a.think);
  for (const n of npcs) if (n.bubble && !n.hidden) bubble(g, n.bubble, n.x - cx, n.y - (n.z || 0) - cy - npcH(n) - 2, n.think);
  for (const c of bikes) if (c.bubble && Math.abs(c.x - P.x) < 120) bubble(g, c.bubble, c.x - cx, c.y - cy - 40);
  if (!busy && !ui.talking()) {
    if (arrowT > 0) drawGoalArrow(cx, cy);
    const n = nearestTalk(), bob = Math.round(Math.sin(time * 6));
    if (n) { // the talk key over whoever you can talk to (A on a phone, SPACE on a keyboard), above any speech bubble
      const top = n.y - (n.z || 0) - cy - npcH(n) - 4 - (n.bubble ? 17 : 0), k = keyA(); g.font = '8px "Press Start 2P"'; const kw = Math.ceil(g.measureText(k).width) + 3, bx = Math.round(n.x - cx - kw / 2) - 1;
      R(g, bx, top - 10 + bob, kw + 2, 11, INK); R(g, bx + 1, top - 9 + bob, kw, 9, '#ffd23f'); hudText(g, k, bx + 2, top - 8 + bob, INK); }
    else if (S.lead === 'hadar') { const h = nearestHack(); if (h) { const top = h.y - cy - npcH(h) - 6, bx = Math.round(h.x - cx); g.strokeStyle = '#78f0ff'; g.lineWidth = 1; for (let i = 0; i < 3; i++) if ((time * 3) % 1.2 > i * 0.3) { g.beginPath(); g.arc(bx, top + 4 + bob, 2 + i * 3, -2.4, -0.7); g.stroke(); } } }
  }

  // HUD
  for (let i = 0; i < 3; i++) g.drawImage(i < S.hearts ? ICON.heart : ICON.heartOff, 6 + i * 10, 6);
  g.drawImage(ICON.bone, 40, 7); hudText(g, String(S.bones), 50, 6, '#fff6dc');
  g.drawImage(ICON.acorn, 76, 4); hudText(g, acornCount() + '/' + ACORNS_TOTAL, 86, 6, '#ffd23f');
  hudText(g, String(S.score).padStart(5, '0'), 132, 6, '#ffffff');
  hudText(g, S.clock, 180, 6, '#ffb070');
  S.team.forEach((t, i) => { // team faces, leader highlighted
    const im = IMG['sprites/' + t], h = headOf(im), x = 6 + i * 28, y = 18; // 24 x 24: the whole head, hair to chin, for everyone
    R(g, x - 1, y - 1, 26, 26, t === S.lead ? '#ffd23f' : INK); R(g, x, y, 24, 24, '#2a2f5a');
    g.drawImage(im, h.x - 12, h.y, 24, 24, x, y, 24, 24);
  });
  if (banner > 0 && banner < 3) { // the place name, big, when you arrive
    g.globalAlpha = Math.min(1, banner, (3 - banner) * 3);
    g.font = '16px "Press Start 2P"'; g.textBaseline = 'top'; const t = area.name.toUpperCase(), x = Math.round(W / 2 - g.measureText(t).width / 2);
    g.fillStyle = INK; g.fillText(t, x + 2, 52); g.fillStyle = '#ffd23f'; g.fillText(t, x, 50); g.globalAlpha = 1;
  }
}
const npcH = n => n.img ? n.img.height : n.imgs ? n.imgs[0].height : n.sheet ? cell(n.sheet).h : 20;
function drawNpc(n) {
  const z = n.z || 0, bob = n.bob ? Math.round(Math.sin(time * 3 + n.x) * 1) : 0;
  if (n.sheet) { if (!z) shadow(n.x, n.y, 7); drawSheet(n.sheet, n.dir || 'down', n.anim || 0, !!n.walking, n.x, n.y - z, 1, n.walking ? 0 : Math.floor(time * 1.3) % 2); return; }
  const im = n.imgs ? n.imgs[Math.floor(time * (n.fps || 3) + (n.x % 3)) % n.imgs.length] : n.img; if (!im) return;
  if (!z && !n.flat) shadow(n.x, n.y, Math.max(3, Math.round(im.width / 3)));
  drawImg(im, n.x, n.y + 1 - z + bob + (n.flat ? 3 : 0), n.flip);
  if (n.carry) g.drawImage(ICON[n.carry], Math.round(n.x - 4 + (n.carryX || 0)), Math.round(n.y - z - im.height + (n.carryY || 4)));
  if (n.spray && sprayOn(n)) for (let i = 0; i < 3; i++) R(g, Math.round(n.x + Math.sin(time * 20 + i * 2) * 8), Math.round(n.y - 6 - ((time * 40 + i * 5) % 12)), 1, 2, '#d4ecff');
}
function drawGoalArrow(cx, cy) {
  const gl = story.goal(); if (!gl || !gl.at) return;
  const t = gl.at, h = (t.img || t.imgs || t.sheet) ? npcH(t) + (t.z || 0) : 6, bob = Math.round(Math.sin(time * 5) * 2);
  const sx = t.x - cx, sy = t.y - cy - h - 6;
  const on = sx > 10 && sx < W - 10 && sy > 30 && sy < H - 8;
  let x, y, ang;
  if (on) { if (nearestTalk() === t) return; x = sx; y = sy - 4 + bob; ang = Math.PI / 2; }
  else { // at the screen edge, pointing toward the goal
    const px = P.x - cx, py = P.y - cy - 12; ang = Math.atan2(sy - py, sx - px);
    const k = Math.min((W / 2 - 16) / Math.abs(Math.cos(ang) || 1e-3), (H / 2 - 18) / Math.abs(Math.sin(ang) || 1e-3));
    x = W / 2 + Math.cos(ang) * k; y = H / 2 + 6 + Math.sin(ang) * k;
    x += Math.cos(ang) * bob; y += Math.sin(ang) * bob;
  }
  g.save(); g.translate(Math.round(x), Math.round(y)); g.rotate(ang);
  const tri = (s, c) => { g.fillStyle = c; g.beginPath(); g.moveTo(6 * s, 0); g.lineTo(-5 * s, -6 * s); g.lineTo(-2 * s, 0); g.lineTo(-5 * s, 6 * s); g.closePath(); g.fill(); };
  tri(1.9, INK); tri(1.45, '#ffd23f');
  g.restore();
}

/* ---------- the engine API the story uses ---------- */
export const E = {
  IMG, S, get P() { return P; }, get area() { return area; }, get npcs() { return npcs; }, get snack() { return snack; }, get crates() { return crates; },
  get time() { return time; }, get busy() { return busy > 0; }, get lens() { return lens; }, headOf,
  flag, set, save, wait, cutscene, moveActor, walkNpc, actor, give, take, addScore, addBones, sticker, giveHat, recover, join, hurt, swoop, puff, splash, burst, eatSnack, builtGap, enterArea, finish,
  has: id => S.inv.includes(id),
  npc: id => npcs.find(n => n.id === id),
  addNpc: n => { npcs.push(n); return n; },
  removeNpc: id => { npcs = npcs.filter(n => n.id !== id); },
  addItem: it => items.push(it),
  particle: p => parts.push({ vx: 0, vy: 0, life: 1, max: 1, ...p }), // k: 'water' | 'spark' (with col) | 'dust' | ...
  removeActor: a => { actors = actors.filter(x => x !== a); },
  shake: s => { shake = s; },
  focus: (x, y) => { focus = x == null ? null : { x, y }; },
  goTo: (id, at) => fade(() => enterArea(id, at)),
  setClock: t => { S.clock = t; save(); },
  setLead: id => { S.lead = id; save(); },
  place: (x, y, dir) => { P.x = x; P.y = y; if (dir) P.dir = dir; trail = []; },
};
export const debug = { P, E, get npcs() { return npcs; }, get items() { return items; }, set };
