// The game: state, world simulation, story and puzzles, and drawing the pixel world.
import { W, H, INK, clamp, dist, mk, R, oval, bubble, hudText, ICON, ITEMS } from './util.js';
import { SFX } from './audio.js';
import { input } from './input.js';
import * as ui from './ui.js';
import { AREAS, CHARS, FOOT, TALL, HEIST } from './data.js';

export const IMG = {}; // every loaded image, by path without folder/extension, e.g. 'sprites/barak', 'props/park/oak'
const g = mk(W, H).getContext('2d'); // the low-res frame
export const frame = g.canvas;
export function resize() { if (frame.width !== W) frame.width = W; } // the view widens on wide phone screens

/* ---------- persistent state ---------- */
export const S = {}; // filled from freshState() or a save by main.js
export function freshState() {
  return { area: 'kitchen', x: 0, y: 0, team: ['barak'], lead: 'barak', inv: [], flags: {}, got: {}, visited: [], hearts: 3, score: 0, time: 0 };
}
const SAVE_KEY = 'julys-great-escape-v1';
export function loadSave() { try { const s = JSON.parse(localStorage.getItem(SAVE_KEY)); return s && s.area ? s : null; } catch (e) { return null; } }
function save() { try { localStorage.setItem(SAVE_KEY, JSON.stringify({ ...S, x: P.x, y: P.y, dir: P.dir })); } catch (e) { /* private mode: no saving */ } }
export function clearSave() { try { localStorage.removeItem(SAVE_KEY); } catch (e) { /* ignore */ } }
const flag = k => !!S.flags[k];
const set = (k, v = true) => { S.flags[k] = v; save(); };

/* ---------- runtime ---------- */
const P = { x: 0, y: 0, dir: 'down', anim: 0, moving: false, inv: 0, kx: 0, ky: 0, dust: 0, cool: 0 };
let area = null, ground = null, props = [], npcs = [], items = [], treats = [], secrets = [], cyclists = [], parts = [], actors = [];
let trail = [], cam = { x: 0, y: 0 }, shake = 0, time = 0, busy = 0, mode = 'title', lens = 0, cycleT = 2, exitCool = 0;
let ball = null;
export const isPlaying = () => mode === 'play';
export const inCutscene = () => busy > 0;
const ROW = { down: 0, left: 1, right: 2, up: 3 };
const cell = img => ({ w: img.width / 4, h: img.height / 4 });

/* ---------- small async helpers for scripted moments ---------- */
const waits = [];
const wait = s => new Promise(res => waits.push({ t: s, res }));
function moveActor(a, x, y, speed) { return new Promise(res => { a.path.push({ x, y, speed, res }); }); }
async function cutscene(fn) { busy++; try { await fn(); } finally { busy--; } }

/* ---------- areas ---------- */
export function enterArea(id, at) {
  S.area = id; area = AREAS[id];
  if (!S.visited.includes(id)) S.visited.push(id);
  const src = IMG['ground/' + area.ground];
  ground = mk(src.width, src.height); const c = ground.getContext('2d'); c.drawImage(src, 0, 0);
  props = area.props.map(([key, x, y]) => ({ key, name: key.split('/')[1], img: IMG['props/' + key], x, y }));
  for (const p of props) if (['oak', 'birch', 'apple_tree', 'bush', 'bench', 'bike', 'car', 'bakery_cart', 'bins'].includes(p.name)) { // soft shadows baked into the ground
    const rx = Math.round(p.img.width * (TALL.has(p.name) ? 0.4 : 0.48)); c.globalAlpha = 0.28; oval(c, p.x + 4, p.y - 1, rx, Math.max(2, Math.round(rx * 0.35)), '#14240c'); c.globalAlpha = 1;
  }
  const got = S.got[id] || (S.got[id] = []);
  treats = area.treats.map(([x, y], i) => ({ x, y, i, got: got.includes(i) }));
  secrets = (area.secrets || []).map(([x, y], i) => ({ x, y, i: 100 + i, got: got.includes(100 + i), seen: false }));
  cyclists = []; actors = []; items = []; ball = null; lens = 0;
  P.x = at ? at.x : area.start.x; P.y = at ? at.y : area.start.y; P.dir = (at && at.dir) || P.dir;
  trail = []; P.inv = 0; exitCool = 0.6;
  buildNpcs();
  cam.x = clamp(P.x - W / 2, 0, ground.width - W); cam.y = clamp(P.y - H / 2, 0, ground.height - H);
  mode = 'play'; save();
  onEnter();
}

function buildNpcs() {
  npcs = [];
  if (S.area === 'home') {
    npcs.push({ id: 'grandma', img: IMG[flag('ch1') ? 'sprites/npc/grandma_wave' : 'sprites/npc/grandma'], x: 150, y: 352, talk: talkGrandma });
    npcs.push({ id: 'dog', img: IMG['sprites/npc/grandma_dog'], x: flag('ch1') ? 168 : 232, y: flag('ch1') ? 356 : 426, solid: false });
    npcs.push({ id: 'gate', img: IMG[flag('ch1') ? 'props/home/gate_open' : 'props/home/gate_closed'], x: 180, y: 374, solid: !flag('ch1'), kick: kickGate, wide: 18 });
  }
  if (S.area === 'park') {
    if (!flag('eitanJoined')) npcs.push({ id: 'eitan', sheet: IMG['sprites/eitan'], x: 300, y: 172, dir: 'left', talk: talkEitan });
    npcs.push({ id: 'baker', img: IMG[flag('bread') ? 'sprites/npc/baker_bread' : 'sprites/npc/baker'], x: 488, y: 250, talk: talkBaker });
    if (!flag('gooseMoved')) npcs.push({ id: 'goose', img: IMG['sprites/npc/goose_sit'], x: 272, y: 206, talk: talkGoose, kick: kickGoose, honk: true });
    else npcs.push({ id: 'goose', img: IMG['sprites/npc/goose_sit'], x: 120, y: 192, flip: true, talk: () => ui.say([{ who: 'goose', text: 'Honk. (Munch munch.)' }]) });
    npcs.push({ id: 'tree', x: 646, y: 196, hidden: true, kick: kickTree, wide: 22 });
    if (flag('appleDropped') && !flag('appleTaken')) items.push({ id: 'apple', x: 632, y: 204 });
    if (flag('gooseMoved') && !flag('magnifierTaken')) items.push({ id: 'magnifier', x: 272, y: 208 });
  }
}

async function onEnter() {
  if (S.area === 'home' && !flag('homeIntro')) await cutscene(async () => {
    set('homeIntro');
    const sq = actor('sprites/squirrel', 400, 196, 'right'), j = actor('sprites/july', 360, 196, 'right');
    P.dir = 'right';
    moveActor(sq, 800, 200, 120); await wait(0.25);
    j.bubble = 'SQUIRREL!'; await moveActor(j, 800, 200, 110);
    await ui.say([{ who: 'barak', text: "JULY! Come back! ...Wow, she's fast." },
      { who: 'barak', text: "Somebody must have seen which way she went. Maybe the neighbour across the street." }]);
    ui.toast('Walk with the arrows or the stick. A = talk / kick', 5);
  });
  if (S.area === 'park' && !flag('parkIntro')) await cutscene(async () => {
    set('parkIntro');
    await ui.card('Chapter 2', 'The Park');
    const sq = actor('sprites/squirrel', 300, 268, 'right'), j = actor('sprites/july', 230, 268, 'right');
    moveActor(sq, 384, 268, 120).then(() => moveActor(sq, 384, -30, 120));
    j.bubble = 'Geese are rude.'; await moveActor(j, 384, 268, 100); await moveActor(j, 384, -30, 100);
    await ui.say([{ who: 'barak', text: "There she goes again! North, past the fountain." },
      { who: 'barak', text: "Wait... is that Eitan? Over by the pond?" }]);
  });
}

function actor(sheet, x, y, dir) { const a = { sheet: IMG[sheet], x, y, dir, path: [], anim: 0, bubble: '' }; actors.push(a); return a; }

/* ---------- story: home street ---------- */
async function talkGrandma() {
  if (flag('ch1')) return ui.say([{ who: 'grandma', text: 'The park is just down the street to the right, dear. Mind the bicycles!' }]);
  await ui.say([{ who: 'grandma', text: "Oh, Barak dear! My little dog is stuck in my garden. The gate is jammed and the latch is on the inside." },
    { who: 'grandma', text: "And my knees stopped climbing fences in 1987." },
    { who: 'barak', text: "I can kick my ball at the latch! I never miss. ...Mostly." }]);
  if (!flag('metGrandma')) { set('metGrandma'); ui.toast('Stand in front of the gate, face it, press A to kick', 5); }
}
async function kickGate() {
  if (flag('ch1')) return;
  await cutscene(async () => {
    SFX.gate(); shake = 0.15;
    const gate = npcs.find(n => n.id === 'gate'); gate.img = IMG['props/home/gate_open']; gate.solid = false;
    const dog = npcs.find(n => n.id === 'dog'); dog.bubble = '!!';
    await walkNpc(dog, 180, 380, 70); await walkNpc(dog, 168, 356, 70); dog.bubble = '';
    npcs.find(n => n.id === 'grandma').img = IMG['sprites/npc/grandma_wave'];
    await ui.say([{ who: 'grandma', text: "You did it! What a kick! Thank you, dear." },
      { who: 'grandma', text: "Oh, and your little white dog raced past earlier, chasing a squirrel with a sack. Towards the park, at the end of the street." },
      { who: 'barak', text: "The park! Thanks! I'm coming, July!" }]);
    set('ch1'); addScore(100); SFX.item();
    ui.toast('The park is open: follow the street to the right →', 5);
  });
}
function walkNpc(n, x, y, speed) { return new Promise(res => { n.walk = { x, y, speed, res }; }); }

/* ---------- story: the park ---------- */
async function talkEitan() {
  if (S.inv.includes('magnifier')) return cutscene(async () => {
    take('magnifier');
    await ui.say([{ who: 'barak', text: "Eitan! I got your magnifying glass back!" },
      { who: 'eitan', text: "You beat a dinosaur! Well, a goose. Did you know geese can fly at nine thousand metres? They..." },
      { who: 'barak', text: "EITAN. July." },
      { who: 'eitan', text: "Right. With this I can see paw prints nobody else can. I'm coming with you." }]);
    S.team.push('eitan'); set('eitanJoined'); SFX.join(); addScore(150);
    npcs = npcs.filter(n => n.id !== 'eitan');
    trail = []; ui.toast('EITAN JOINED! Press SWAP to play as Eitan, then A to use the magnifier', 6);
  });
  await ui.say([{ who: 'eitan', text: "Barak! That squirrel dropped my magnifying glass, and now a goose is sitting on it." },
    { who: 'barak', text: "So... take it back?" },
    { who: 'eitan', text: "Geese are basically dinosaurs. Feathery, angry dinosaurs. I'm not fighting a dinosaur." }]);
  if (!flag('metEitan')) { set('metEitan'); ui.toast('Maybe the goose would move for some food...', 4); }
}
async function talkGoose() {
  if (S.inv.includes('bread')) return cutscene(async () => {
    take('bread');
    const goose = npcs.find(n => n.id === 'goose');
    await ui.say([{ who: 'barak', text: "Here, goosey goosey. Fresh apple bread!" }, { who: 'goose', text: '...Honk?' }]);
    goose.img = IMG['sprites/npc/goose_walk']; goose.flip = true; goose.honk = false; goose.talk = null; goose.kick = null;
    await walkNpc(goose, 120, 192, 40);
    goose.img = IMG['sprites/npc/goose_sit']; goose.talk = () => ui.say([{ who: 'goose', text: 'Honk. (Munch munch.)' }]);
    set('gooseMoved'); items.push({ id: 'magnifier', x: 272, y: 208 }); addScore(50);
    ui.toast('Something shiny is lying where the goose sat!', 4);
  });
  await ui.say([{ who: 'goose', text: 'HONK.' }, { who: 'barak', text: "It's not moving. Maybe if I had some food for it..." }]);
}
async function kickGoose() { SFX.honk(); shake = 0.1; await ui.say([{ who: 'goose', text: 'HONK!! HONK!!!' }, { who: 'barak', text: "Okay, okay! Kicking a goose: bad idea." }]); }
async function kickTree() {
  if (flag('appleDropped')) return ui.toast('No more apples low enough.', 2);
  SFX.bonk(); shake = 0.12; set('appleDropped');
  items.push({ id: 'apple', x: 632, y: 204, drop: 30 });
  ui.toast('An apple fell!', 2);
}
async function talkBaker() {
  if (S.inv.includes('apple')) return cutscene(async () => {
    take('apple');
    await ui.say([{ who: 'baker', text: "A perfect apple! That's exactly what my famous apple bread needed." },
      { who: 'baker', text: "Here, take a warm loaf. Don't feed it to the... oh, never mind, do what you like." }]);
    give('bread'); set('bread'); npcs.find(n => n.id === 'baker').img = IMG['sprites/npc/baker_bread']; addScore(50);
  });
  if (flag('bread')) return ui.say([{ who: 'baker', text: "Enjoy the bread! Geese go crazy for it, by the way." }]);
  set('metBaker');
  await ui.say([{ who: 'baker', text: "Fresh bread! Well... almost. My famous apple bread needs one more apple." },
    { who: 'baker', text: "There's an apple tree right over there, but the apples are too high for me." },
    { who: 'barak', text: "Too high for him. Not too high for a football!" }]);
}

/* ---------- inventory ---------- */
function give(id) { if (!S.inv.includes(id)) S.inv.push(id); SFX.item(); ui.toast('Got: ' + ITEMS[id].name + '!', 3); save(); }
function take(id) { S.inv = S.inv.filter(i => i !== id); save(); }
function addScore(n) { S.score += n; save(); }

/* ---------- player actions ---------- */
function nearestTalk() {
  let best = null, bd = 30;
  for (const n of npcs) if (n.talk) { const d = Math.hypot(n.x - P.x, n.y - P.y); if (d < bd) { bd = d; best = n; } }
  return best;
}
export function pressA() {
  if (ui.advance()) return;
  if (mode !== 'play' || busy || ui.panelOpen()) return;
  const n = nearestTalk();
  if (n) { faceTo(n); cutscene(() => n.talk()); return; }
  if (S.lead === 'barak') kick();
  else if (S.lead === 'eitan') useLens();
}
function faceTo(n) { const dx = n.x - P.x, dy = n.y - P.y; P.dir = Math.abs(dx) > Math.abs(dy) ? (dx > 0 ? 'right' : 'left') : (dy > 0 ? 'down' : 'up'); }
function kick() {
  if (ball || P.cool > 0) return;
  const d = { down: [0, 1], up: [0, -1], left: [-1, 0], right: [1, 0] }[P.dir];
  ball = { x: P.x + d[0] * 8, y: P.y + d[1] * 4, vx: d[0] * 190, vy: d[1] * 190, z: 0, vz: 70, t: 0, hit: false };
  SFX.kick(); P.cool = 0.4; puff(P.x, P.y, 3, '#e9dcc0');
}
function useLens() {
  if (lens > 0) return;
  lens = 5; SFX.lens(); secrets.forEach(s => { if (Math.hypot(s.x - P.x, s.y - P.y) < 120) s.seen = true; });
  if (S.area === 'park' && !flag('lensUsed')) cutscene(async () => {
    set('lensUsed');
    await ui.say([{ who: 'eitan', text: "Fresh paw prints! And tiny squirrel prints next to them." },
      { who: 'eitan', text: "They go north, out of the park... toward the market!" }]);
  });
}
export function swap() {
  if (mode !== 'play' || busy || S.team.length < 2) return;
  const i = S.team.indexOf(S.lead); S.lead = S.team[(i + 1) % S.team.length]; SFX.swap();
  ui.toast('Now playing: ' + CHARS[S.lead].name + ' · A = ' + CHARS[S.lead].powerName, 2.5); save();
}

/* ---------- collision ---------- */
function blocked(x, y) {
  const Wd = ground.width, Hd = ground.height;
  for (const e of area.exits) { const [x0, y0, x1, y1] = e.rect; if (x >= x0 - 6 && x <= x1 + 6 && y >= y0 && y <= y1) return false; }
  if (x < 8 || x > Wd - 8 || y < 30 || y > Hd - 10) return true;
  for (const [x0, y0, x1, y1] of area.walls) if (x > x0 && x < x1 && y > y0 && y < y1) return true;
  if (area.pond) { const p = area.pond, dx = (x - p.x) / (p.rx + 4), dy = (y - p.y) / (p.ry + 4); if (dx * dx + dy * dy < 1) return true; }
  if (area.fountain && Math.hypot(x - area.fountain.x, (y - (area.fountain.y - 14)) * 1.7) < 30) return true;
  for (const p of props) { const f = FOOT[p.name]; if (f && Math.abs(x - p.x) < f[0] && y > p.y - f[1] && y < p.y + 3) return true; }
  for (const n of npcs) if (n.solid !== false && !n.hidden) { const w = n.wide || 7; if (Math.abs(x - n.x) < w && y > n.y - 4 && y < n.y + 3) return true; }
  return false;
}
function move(o, vx, vy, dt) { const nx = o.x + vx * dt, ny = o.y + vy * dt; if (!blocked(nx, o.y)) o.x = nx; if (!blocked(o.x, ny)) o.y = ny; }
const dirOf = (vx, vy, cur) => (Math.abs(vx) < 0.01 && Math.abs(vy) < 0.01) ? cur : Math.abs(vx) > Math.abs(vy) * 1.1 ? (vx > 0 ? 'right' : 'left') : (vy > 0 ? 'down' : 'up');
function puff(x, y, n, col) { for (let i = 0; i < n; i++) parts.push({ k: 'dust', x: x + (Math.random() - 0.5) * 6, y, vx: (Math.random() - 0.5) * 20, vy: -Math.random() * 12, life: 0.45, max: 0.45, col }); }
function hurt(nx, ny, why) {
  if (P.inv > 0) return;
  S.hearts--; P.inv = 1.4; P.kx = nx * 190; P.ky = ny * 190; shake = 0.3; SFX.hit(); puff(P.x, P.y, 6, '#ffffff');
  if (S.hearts <= 0) cutscene(async () => {
    await ui.say([{ who: S.lead, text: why || 'Ouch! Okay, starting this street again...' }]);
    S.hearts = 3; P.x = area.start.x; P.y = area.start.y; trail = []; save();
  });
}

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
    a.dir = dirOf(dx, dy, a.dir); a.anim += dt * 12;
    if (L <= st) { a.x = p.x; a.y = p.y; a.path.shift(); p.res(); } else { a.x += dx / L * st; a.y += dy / L * st; }
  }
  actors = actors.filter(a => a.path.length || (a.x > -20 && a.x < ground.width + 20 && a.y > -20));
  for (const n of npcs) if (n.walk) {
    const w = n.walk, dx = w.x - n.x, dy = w.y - n.y, L = Math.hypot(dx, dy), st = w.speed * dt;
    if (dx) n.flip = dx < 0;
    if (L <= st) { n.x = w.x; n.y = w.y; n.walk = null; w.res(); } else { n.x += dx / L * st; n.y += dy / L * st; }
  }
  updateBall(dt);
  if (busy || ui.talking() || ui.panelOpen()) { P.moving = false; followCam(dt); return; }

  // player
  const run = input.run, sp = run ? 92 : 62, mv = Math.hypot(input.x, input.y) > 0.15, was = P.moving;
  P.moving = mv;
  if (mv) { P.dir = dirOf(input.x, input.y, P.dir); P.anim += dt * (run ? 11 : 8); P.dust -= dt; if (!was || P.dust <= 0) { puff(P.x, P.y, run ? 3 : 2, '#e9dcc0'); P.dust = run ? 0.18 : 0.32; } }
  else P.anim = 0;
  const ox = P.x, oy = P.y;
  move(P, input.x * sp + P.kx, input.y * sp + P.ky, dt);
  P.kx *= Math.pow(0.02, dt); P.ky *= Math.pow(0.02, dt);
  P.inv = Math.max(0, P.inv - dt); P.cool = Math.max(0, P.cool - dt); lens = Math.max(0, lens - dt);
  if (Math.hypot(P.x - ox, P.y - oy) > 0.01) { trail.push({ x: P.x, y: P.y, dir: P.dir }); if (trail.length > 200) trail.shift(); }

  // pickups
  for (const t of treats) if (!t.got && Math.hypot(P.x - t.x, P.y - 2 - t.y) < 11) collect(t, 10);
  for (const t of secrets) if (!t.got && t.seen && Math.hypot(P.x - t.x, P.y - 2 - t.y) < 11) collect(t, 25);
  for (const it of items) if (!it.drop && Math.hypot(P.x - it.x, P.y - it.y) < 11) {
    items = items.filter(i => i !== it); give(it.id); set(it.id === 'apple' ? 'appleTaken' : 'magnifierTaken');
  }
  if (lens > 0) secrets.forEach(s => { if (Math.hypot(s.x - P.x, s.y - P.y) < 120) s.seen = true; });

  // the sitting goose guards its spot
  for (const n of npcs) if (n.honk && Math.hypot(P.x - n.x, P.y - n.y) < 18) {
    const dx = P.x - n.x, dy = P.y - n.y, L = Math.hypot(dx, dy) || 1; P.kx = dx / L * 150; P.ky = dy / L * 150;
    if (!n.bubbleT) { SFX.honk(); n.bubble = 'HONK!'; n.bubbleT = 1; }
  }
  for (const n of npcs) if (n.bubbleT) { n.bubbleT = Math.max(0, n.bubbleT - dt); if (!n.bubbleT) n.bubble = ''; }

  if (S.area === 'home') updateCyclists(dt);
  exits(dt);
  followCam(dt);
}
function collect(t, pts) { t.got = true; (S.got[S.area] || (S.got[S.area] = [])).push(t.i); addScore(pts); SFX.treat(); for (let i = 0; i < 8; i++) parts.push({ k: 'spark', x: t.x, y: t.y, vx: (Math.random() - 0.5) * 60, vy: -30 - Math.random() * 40, life: 0.5, max: 0.5 }); save(); }
function followCam(dt) {
  const tx = clamp(P.x - W / 2, 0, ground.width - W), ty = clamp(P.y - H / 2 - 10, 0, ground.height - H);
  cam.x += (tx - cam.x) * Math.min(1, dt * 5); cam.y += (ty - cam.y) * Math.min(1, dt * 5);
}
function ambient(dt) {
  if (S.area === 'park') {
    if (Math.random() < dt * 3) parts.push({ k: 'leaf', x: cam.x + Math.random() * W * 1.2, y: cam.y - 6, vx: -8 - Math.random() * 8, vy: 14 + Math.random() * 10, p: Math.random() * 6, life: 14, max: 14, col: Math.random() < 0.5 ? '#f2a03a' : '#e8c547' });
    if (Math.random() < dt * 18) parts.push({ k: 'water', x: area.fountain.x + (Math.random() - 0.5) * 3, y: area.fountain.y - 36, vx: (Math.random() - 0.5) * 22, vy: -22 - Math.random() * 16, life: 0.6, max: 0.6 });
  }
  if (Math.random() < dt * 4) parts.push({ k: 'mote', x: cam.x + Math.random() * W, y: cam.y + Math.random() * H, vx: 4, vy: -3, life: 3, max: 3 });
  for (let i = parts.length - 1; i >= 0; i--) {
    const p = parts[i]; p.life -= dt; if (p.life <= 0) { parts.splice(i, 1); continue; }
    if (p.k === 'leaf') { p.x += (p.vx + Math.sin(time * 2 + p.p) * 14) * dt; p.y += p.vy * dt; }
    else if (p.k === 'water' || p.k === 'spark') { p.vy += 70 * dt; p.x += p.vx * dt; p.y += p.vy * dt; }
    else { p.x += p.vx * dt; p.y += p.vy * dt; }
  }
  shake = Math.max(0, shake - dt); exitCool = Math.max(0, exitCool - dt);
  for (const it of items) if (it.drop) { it.drop = Math.max(0, it.drop - dt * 90); }
}
function updateBall(dt) {
  if (!ball) return;
  const b = ball; b.t += dt;
  if (!b.hit) {
    b.x += b.vx * dt; b.y += b.vy * dt; b.vx *= Math.pow(0.35, dt); b.vy *= Math.pow(0.35, dt);
    b.vz -= 260 * dt; b.z = Math.max(0, b.z + b.vz * dt); if (b.z === 0 && b.vz < 0) b.vz = -b.vz * 0.45;
    for (const n of npcs) if (n.kick && Math.abs(b.x - n.x) < (n.wide || 10) && b.y > n.y - 30 && b.y < n.y + 6) { b.hit = true; b.t = 0; b.vx = -b.vx * 0.3; b.vy = -b.vy * 0.3; SFX.bonk(); cutscene(() => n.kick()); break; }
    if (!b.hit && (blocked(b.x, b.y) || Math.hypot(b.vx, b.vy) < 12 || b.t > 1.6)) { b.hit = true; b.t = 0; }
  } else if (b.t > 0.35) {
    const dx = P.x - b.x, dy = P.y - 6 - b.y, L = Math.hypot(dx, dy); // pop back to Barak
    if (L < 8) ball = null; else { b.x += dx / L * 260 * dt; b.y += dy / L * 260 * dt; b.z = 6 + Math.sin(b.t * 9) * 3; }
  }
}
function updateCyclists(dt) {
  cycleT -= dt;
  if (cycleT <= 0) { cycleT = 2.2 + Math.random() * 2.5; const right = Math.random() < 0.5; cyclists.push({ x: right ? -30 : ground.width + 30, y: right ? 236 : 226, v: right ? 115 : -115, f: 0, rang: false }); }
  for (const c of cyclists) {
    c.x += c.v * dt; c.f += dt * 8;
    const dx = P.x - c.x, dy = P.y - c.y;
    if (!c.rang && Math.abs(dx) < 70 && Math.abs(dy) < 20 && Math.sign(dx) === Math.sign(c.v)) { c.rang = true; c.bubble = 'Ring ring!'; SFX.ring(); }
    if (Math.abs(dx) < 14 && Math.abs(dy) < 8) hurt(0, dy < 0 ? -1 : 1, 'Ouch! Bike lanes are for bikes. Look both ways, Barak...');
  }
  cyclists = cyclists.filter(c => c.x > -60 && c.x < ground.width + 60);
}
function exits() {
  if (exitCool > 0) return;
  for (const e of area.exits) {
    const [x0, y0, x1, y1] = e.rect;
    if (P.x < x0 || P.x > x1 || P.y < y0 || P.y > y1) continue;
    exitCool = 1;
    const back = () => { // step back off the exit
      if (x0 === 0) P.x = x1 + 14; else if (x1 >= ground.width) P.x = x0 - 14;
      else if (y0 === 0) P.y = y1 + 14; else P.y = y0 - 14;
      P.kx = P.ky = 0;
    };
    if (e.to === 'park' && !flag('ch1')) { back(); cutscene(() => ui.say([{ who: 'barak', text: "Wait. Which way did July even go? The neighbour across the street might have seen her." }])); return; }
    if (e.to === 'canals') { back(); cutscene(() => ui.say([{ who: S.lead, text: "The canals are that way. July went north, though." }])); return; }
    if (e.to === 'market') {
      back();
      if (!flag('eitanJoined')) return cutscene(() => ui.say([{ who: 'barak', text: "July went this way... but Eitan is stuck by the pond. I can't just leave him with a goose." }]));
      if (!flag('lensUsed')) return cutscene(() => ui.say([{ who: 'eitan', text: "Hold on, let me look for clues first. Switch to me with SWAP and press A." }]));
      return finishRound();
    }
    fade(() => enterArea(e.to, e.at));
    return;
  }
}
let fadeT = 0, fadeCb = null;
function fade(cb) { fadeT = 0.5; fadeCb = cb; busy++; setTimeout(() => { busy--; const f = fadeCb; fadeCb = null; f && f(); }, 250); }
export const debug = { P, get npcs() { return npcs; }, get items() { return items; }, set };
export function travel(id) { if (mode === 'play' && !busy) fade(() => enterArea(id)); }

function finishRound() {
  cutscene(async () => {
    await ui.say([{ who: 'eitan', text: "The prints go straight into the market. And I smell... cinnamon?" },
      { who: 'barak', text: "Einav's controller is in there somewhere. Let's go!" },
      { who: 'july', text: 'Market. Obviously.' }]);
    set('round1');
    const all = Object.values(AREAS).reduce((n, a) => n + a.treats.length, 0), got = Object.values(S.got).reduce((n, a) => n + a.filter(i => i < 100).length, 0);
    const m = Math.floor(S.time / 60), s = Math.floor(S.time % 60);
    mode = 'ending';
    ui.showEnding([['Score', S.score], ['Treats', got + ' / ' + all], ['Secret bones', Object.values(S.got).reduce((n, a) => n + a.filter(i => i >= 100).length, 0) + ' / 3'], ['Time', m + ':' + String(s).padStart(2, '0')], ['Team', S.team.map(t => CHARS[t].name).join(' + ')]],
      () => { mode = 'play'; P.y += 20; }, () => { clearSave(); location.reload(); });
  });
}

/* ---------- the opening: a painted comic in the family's own style ---------- */
export async function playKitchen() {
  mode = 'scene'; busy++;
  await ui.comic(HEIST);
  busy--;
  set('intro');
  await ui.card('Chapter 1', 'Home Street');
  enterArea('home');
}

/* ---------- the current goal: shown as a tag in the corner and an arrow in the world ---------- */
const npcAt = id => npcs.find(n => n.id === id);
export function goal() {
  if (S.area === 'home') {
    if (!flag('metGrandma')) return { text: 'Ask the neighbour across the street', at: npcAt('grandma') };
    if (!flag('ch1')) return { text: "Kick your ball at the neighbour's gate", at: npcAt('gate') };
    return { text: 'Follow July to the park', at: { x: 756, y: 216 } };
  }
  if (S.area === 'park') {
    if (flag('eitanJoined')) return flag('lensUsed') ? { text: 'Follow the paw prints north', at: { x: 384, y: 24 } } : { text: 'SWAP to Eitan, then press A to look for clues', at: null };
    if (!flag('metEitan')) return { text: 'Talk to Eitan by the pond', at: npcAt('eitan') };
    if (S.inv.includes('magnifier')) return { text: 'Bring Eitan his magnifying glass', at: npcAt('eitan') };
    if (flag('gooseMoved')) return { text: 'Pick up the magnifying glass', at: { x: 272, y: 208 } };
    if (S.inv.includes('bread')) return { text: 'Give the bread to the goose', at: npcAt('goose') };
    if (S.inv.includes('apple')) return { text: 'Bring the apple to the baker', at: npcAt('baker') };
    if (flag('appleDropped')) return { text: 'Pick up the apple', at: { x: 632, y: 204 } };
    if (flag('metBaker')) return { text: 'Kick your ball at the apple tree', at: { x: 646, y: 196 } };
    return { text: 'Geese love food. Who has some?', at: npcAt('baker') };
  }
  return null;
}
function drawGoalArrow(cx, cy) {
  const gl = goal(); if (!gl || !gl.at) return;
  const t = gl.at, h = t.img ? t.img.height : t.sheet ? cell(t.sheet).h : 6, bob = Math.round(Math.sin(time * 5) * 2);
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

/* ---------- drawing ---------- */
const shadow = (x, y, rx) => { g.globalAlpha = 0.32; oval(g, x | 0, y | 0, rx, Math.max(1, rx * 0.4 | 0), '#14240c'); g.globalAlpha = 1; };
function drawSheet(img, dir, anim, moving, x, y, scale = 1, bob = 0) {
  const c = cell(img), f = moving ? Math.floor(anim) % 4 : 0;
  g.drawImage(img, f * c.w, ROW[dir] * c.h, c.w, c.h - bob, Math.round(x - c.w * scale / 2), Math.round(y - (c.h - bob) * scale), c.w * scale, (c.h - bob) * scale);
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
  // Eitan's magnifier: July's paw trail and hidden bones
  if (S.area === 'park' && (lens > 0 || flag('lensUsed'))) {
    g.globalAlpha = lens > 0 ? 0.9 : 0.35;
    for (let i = 0; i < 14; i++) { const y = 240 - i * 15, x = 384 + (i % 2 ? 5 : -5); g.drawImage(ICON.paw, x - 2, y); }
    g.globalAlpha = 1;
  }
  for (const t of treats) if (!t.got) { const b = Math.round(Math.sin(time * 4 + t.x) * 1.5); shadow(t.x, t.y + 4, 3); g.drawImage(ICON.bone, t.x - 3, t.y - 3 + b); if ((time * 3 + t.x) % 4 < 0.4) R(g, t.x + 2, t.y - 5 + b, 1, 1, '#fff'); }
  for (const t of secrets) if (!t.got && t.seen) { const b = Math.round(Math.sin(time * 4 + t.x) * 1.5); g.drawImage(ICON.bone, t.x - 3, t.y - 3 + b); R(g, t.x - 4, t.y - 6 + b, 1, 1, '#ffd23f'); R(g, t.x + 4, t.y + 2 + b, 1, 1, '#ffd23f'); }
  for (const it of items) { const ic = ICON[ITEMS[it.id].icon], b = it.drop ? -it.drop : Math.round(Math.sin(time * 3) * 1.5); shadow(it.x, it.y + 4, 4); g.drawImage(ic, Math.round(it.x - ic.width / 2), Math.round(it.y - ic.height + 2 + b)); if ((time * 2) % 2 < 0.3) R(g, it.x + 3, it.y - ic.height + b, 1, 1, '#fff'); }

  const L = [];
  const lead = IMG['sprites/' + S.lead];
  L.push({ y: P.y, d: () => { shadow(P.x, P.y, 7); if (P.inv && Math.floor(time * 16) % 2) return; drawSheet(lead, P.dir, P.anim, P.moving, P.x, P.y, 1, !P.moving && Math.floor(time * 1.6) % 2 ? 1 : 0); } });
  S.team.filter(t => t !== S.lead).forEach((t, i) => {
    const k = trail.length - 1 - (i + 1) * 14, at = trail[Math.max(0, k)] || { x: P.x - 14 * (i + 1), y: P.y, dir: P.dir };
    const moving = P.moving && k > 0;
    L.push({ y: at.y, d: () => { shadow(at.x, at.y, 7); drawSheet(IMG['sprites/' + t], at.dir, P.anim + 1.5, moving, at.x, at.y); } });
  });
  for (const p of props) L.push({ y: p.y, d: () => {
    const x = Math.round(p.x - p.img.width / 2), y = Math.round(p.y - p.img.height);
    const behind = TALL.has(p.name) && P.y < p.y - 2 && P.y > p.y - p.img.height + 10 && Math.abs(P.x - p.x) < p.img.width / 2;
    g.globalAlpha = behind ? 0.5 : 1; g.drawImage(p.img, x, y); g.globalAlpha = 1;
  } });
  for (const n of npcs) if (!n.hidden) L.push({ y: n.y, d: () => {
    if (n.sheet) { shadow(n.x, n.y, 7); drawSheet(n.sheet, n.dir || 'down', 0, false, n.x, n.y, 1, Math.floor(time * 1.3) % 2); return; }
    const im = n.img; if (n.id !== 'gate') shadow(n.x, n.y, Math.max(4, im.width / 3));
    const x = Math.round(n.x - im.width / 2), y = Math.round(n.y - im.height + (n.id === 'gate' ? 4 : 1));
    if (n.flip) { g.save(); g.translate(x + im.width, y); g.scale(-1, 1); g.drawImage(im, 0, 0); g.restore(); } else g.drawImage(im, x, y);
  } });
  for (const c of cyclists) L.push({ y: c.y, d: () => {
    const im = IMG['sprites/npc/' + (Math.floor(c.f) % 2 ? 'cyclist_a' : 'cyclist_b')]; shadow(c.x, c.y, 12);
    const x = Math.round(c.x - im.width / 2), y = Math.round(c.y - im.height);
    if (c.v < 0) { g.save(); g.translate(x + im.width, y); g.scale(-1, 1); g.drawImage(im, 0, 0); g.restore(); } else g.drawImage(im, x, y);
  } });
  for (const a of actors) L.push({ y: a.y, d: () => { shadow(a.x, a.y, 6); drawSheet(a.sheet, a.dir, a.anim, a.path.length > 0, a.x, a.y); } });
  if (ball) L.push({ y: ball.y, d: () => { shadow(ball.x, ball.y + 2, 3); g.drawImage(ICON.ball, Math.round(ball.x - 2), Math.round(ball.y - 3 - ball.z)); } });
  L.sort((a, b) => a.y - b.y).forEach(o => o.d());

  for (const p of parts) {
    const a = p.life / p.max;
    if (p.k === 'dust') { g.globalAlpha = a * 0.8; R(g, p.x, p.y, 2, 2, p.col); }
    else if (p.k === 'leaf') { g.globalAlpha = Math.min(1, a * 3); R(g, p.x, p.y, 2, 1, p.col); }
    else if (p.k === 'water') { g.globalAlpha = a; R(g, p.x, p.y, 1, 2, '#d4ecff'); }
    else if (p.k === 'spark') { g.globalAlpha = a; R(g, p.x, p.y, 1, 1, '#fff6a0'); }
  }
  g.globalAlpha = 1;
  if (lens > 0) { const r = 40 + Math.sin(time * 6) * 2; g.strokeStyle = 'rgba(255,230,140,.8)'; g.lineWidth = 1; g.beginPath(); g.arc(Math.round(P.x), Math.round(P.y - 20), r, 0, 7); g.stroke(); }
  g.setTransform(1, 0, 0, 1, 0, 0);

  // lighting
  g.globalCompositeOperation = 'soft-light'; g.fillStyle = area.grade; g.fillRect(0, 0, W, H);
  g.globalCompositeOperation = 'screen';
  for (let i = 0; i < 4; i++) { const x0 = ((i * 130 - cx * 0.3 + time * 6) % 560) - 80; g.fillStyle = `rgba(255,214,140,${area.rays + 0.03 * Math.sin(time * 0.7 + i)})`; g.beginPath(); g.moveTo(x0, 0); g.lineTo(x0 + 40, 0); g.lineTo(x0 + 150, H); g.lineTo(x0 + 90, H); g.closePath(); g.fill(); }
  for (const p of props) if (p.name === 'lamp') { const x = p.x - cx, y = p.y - 35 - cy; if (x < -40 || x > W + 40) continue; const gr = g.createRadialGradient(x, y, 1, x, y, 30); gr.addColorStop(0, 'rgba(255,220,130,.4)'); gr.addColorStop(1, 'rgba(255,220,130,0)'); g.fillStyle = gr; g.fillRect(x - 30, y - 30, 60, 60); }
  for (const p of parts) if (p.k === 'mote') { g.fillStyle = `rgba(255,240,190,${(p.life / p.max) * 0.8})`; g.fillRect(Math.round(p.x - cx), Math.round(p.y - cy), 1, 1); }
  g.globalCompositeOperation = 'multiply';
  const vg = g.createRadialGradient(W / 2, H / 2, H * 0.4, W / 2, H / 2, H * 0.95); vg.addColorStop(0, 'rgba(255,255,255,0)'); vg.addColorStop(1, 'rgba(90,50,110,.6)'); g.fillStyle = vg; g.fillRect(0, 0, W, H);
  g.globalCompositeOperation = 'source-over';

  // bubbles above the lighting so they stay readable
  for (const a of actors) if (a.bubble) bubble(g, a.bubble, a.x - cx, a.y - cy - 30, true);
  for (const n of npcs) if (n.bubble) bubble(g, n.bubble, n.x - cx, n.y - cy - (n.img ? n.img.height : 50) - 2);
  for (const c of cyclists) if (c.bubble && Math.abs(c.x - P.x) < 120) bubble(g, c.bubble, c.x - cx, c.y - cy - 40);
  if (!busy && !ui.talking()) drawGoalArrow(cx, cy);
  if (!busy && !ui.talking()) { const n = nearestTalk(); if (n) { const top = n.y - cy - (n.img ? n.img.height : 56) - 4, bx = Math.round(n.x - cx); R(g, bx - 5, top - 10 + Math.round(Math.sin(time * 6)), 11, 11, INK); R(g, bx - 4, top - 9 + Math.round(Math.sin(time * 6)), 9, 9, '#ffd23f'); hudText(g, 'A', bx - 3, top - 8 + Math.round(Math.sin(time * 6)), INK); } }

  // HUD
  for (let i = 0; i < 3; i++) g.drawImage(i < S.hearts ? ICON.heart : ICON.heartOff, 6 + i * 10, 6);
  g.drawImage(ICON.bone, 40, 7); hudText(g, 'x' + Object.values(S.got).reduce((n, a) => n + a.length, 0), 50, 6, '#fff6dc');
  hudText(g, String(S.score).padStart(5, '0'), 80, 6, '#ffd23f');
  S.team.forEach((t, i) => { // team faces, leader highlighted
    const im = IMG['sprites/' + t], c = cell(im), x = 6 + i * 20, y = 18;
    R(g, x - 1, y - 1, 18, 18, t === S.lead ? '#ffd23f' : INK); R(g, x, y, 16, 16, '#2a2f5a');
    g.drawImage(im, Math.round(c.w / 2 - 8), 2, 16, 16, x, y, 16, 16);
  });
  const nameX = W < 360 ? W - 6 - area.name.length * 8 : Math.round(W / 2 - area.name.length * 4); // narrow upright screen: right-aligned
  hudText(g, area.name.toUpperCase(), nameX, 6, '#ffffff');
}
