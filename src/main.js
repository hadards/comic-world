// Boot: load every image, size the screen, wire up input and run the frame loop.
import { load, setAspect, W, H } from './util.js';
import { audioOn, toggleMute } from './audio.js';
import { initInput, on } from './input.js';
import * as ui from './ui.js';
import * as game from './game.js';
import * as story from './story.js';

const $ = id => document.getElementById(id);
const cv = $('cv');
const coarse = matchMedia('(pointer: coarse)').matches || /[?&]touch/.test(location.search); // ?touch previews the phone layout on a desktop
document.documentElement.classList.toggle('coarse', coarse);

const IMAGES = [
  'sprites/barak', 'sprites/eitan', 'sprites/einav', 'sprites/hadar', 'sprites/erez', 'sprites/july', 'sprites/squirrel',
  ...['grandma', 'grandma_wave', 'grandma_dog', 'baker', 'baker_bread', 'cyclist_a', 'cyclist_b', 'goose_walk', 'goose_sit'].map(n => 'sprites/npc/' + n),
  ...['oak', 'birch', 'bush', 'bench', 'lamp', 'fountain', 'bike', 'bin', 'sign'].map(n => 'props/park/' + n),
  ...['gate_closed', 'gate_open', 'car', 'apple_tree', 'bakery_cart', 'bins', 'planter', 'gnome', 'bike_rack'].map(n => 'props/home/' + n),
  ...['fruit', 'cheese', 'fish', 'hats', 'waffle', 'musician', 'cat_sit', 'cat_sleep', 'pigeon', 'pigeon_peck', 'pigeon_fly', 'duck', 'duckling', 'duck_swim',
    'crow_fly', 'crow_perch', 'crow_peck', 'crow_laptop', 'crow_phones', 'robot', 'robot_open', 'mower', 'baby', 'babies', 'squirrel_big'].map(n => 'sprites/npc/' + n),
  ...['fruit_stall', 'cheese_stall', 'fish_stall', 'flower_stall', 'hat_stall', 'waffle_stall', 'clock', 'crates', 'barrel', 'handcart', 'flowers', 'trash'].map(n => 'props/market/' + n),
  ...['houseboat', 'rowboat', 'bikes', 'bollard', 'flowerbox', 'canal_lamp', 'canal_bench', 'crate', 'lifebuoy'].map(n => 'props/canals/' + n),
  ...['gate_closed', 'gate_open', 'screen', 'scooters', 'tech_bench', 'sprinkler', 'solar_tree', 'dock', 'tech_planter', 'keypad', 'control_box', 'recycling'].map(n => 'props/campus/' + n),
  ...['branch', 'stump', 'mushrooms', 'nest', 'sprinkler_box', 'rock', 'fern', 'leafbush', 'leaves', 'big_oak'].map(n => 'props/oak/' + n),
  ...['home', 'park', 'market', 'canals', 'campus', 'oak'].map(n => 'ground/' + n),
];

function layout() {
  const cs = getComputedStyle($('app')), px = k => parseFloat(cs[k]) || 0;
  const vw = innerWidth - px('paddingLeft') - px('paddingRight'), vh = innerHeight - px('paddingTop') - px('paddingBottom'), port = vh > vw;
  const turned = document.documentElement.classList.contains('port') !== port;
  document.documentElement.classList.toggle('port', port);
  document.documentElement.classList.toggle('land', !port);
  let w, h;
  if (port) { setAspect(4 / 3); w = vw; h = w * 3 / 4; } // upright: a taller screen spans the width, controls below
  else if (coarse) { setAspect(vw / vh); h = Math.min(vh, vw * H / W); w = h * W / H; } // phone on its side: edge to edge
  else { setAspect(16 / 9); w = Math.min(vw - 24, (vh - 64) * 16 / 9); h = w * 9 / 16; } // desktop: a framed 16:9 screen
  game.resize();
  const dpr = Math.min(3, devicePixelRatio || 1);
  cv.style.width = w + 'px'; cv.style.height = h + 'px';
  $('wrap').style.setProperty('--u', Math.min(w, h * 16 / 9) / 100 + 'px'); // overlay sizes scale with the screen
  cv.width = Math.round(w * dpr); cv.height = Math.round(h * dpr);
  (port ? $('body') : $('app')).appendChild($('pad'));
  (port ? $('body') : $('wrap')).append($('hudBtns'), $('mute')); // upright: SWAP / BAG / MAP / HINT sit on the console body
  if (turned) ui.comicRelayout();
}

function start(fromSave) {
  audioOn(); ui.hideTitle();
  const fresh = game.freshState(); Object.keys(fresh).forEach(k => { game.S[k] = fresh[k]; });
  const saved = fromSave && game.loadSave();
  if (saved) Object.assign(game.S, saved);
  if (game.S.area === 'kitchen') game.playKitchen();
  else game.enterArea(game.S.area, { x: saved.x, y: saved.y, dir: saved.dir });
}
// slots: Continue = the last slot played; New game = the first empty slot (or pick one to start over in); Load game = the list
const slotActs = { load: n => { game.useSlot(n); start(true); }, fresh: n => { game.useSlot(n); game.clearSave(); start(false); } };
function newGame() { const free = game.saveSlots().find(x => !x.s); if (free) slotActs.fresh(free.n); else ui.openSlots('new', game, slotActs); }

(async () => {
  layout(); addEventListener('resize', layout);
  initInput();
  on.any = audioOn;
  on.a = () => { if (ui.comicActive()) return ui.comicNext(); if (!$('title').hidden) return ($('tContinue').hidden ? $('tNew') : $('tContinue')).dispatchEvent(new PointerEvent('pointerdown')); game.pressA(); };
  on.swap = () => game.swap();
  on.bag = () => { if (!game.isPlaying()) return; if (!$('bag').hidden) return ui.closePanels(); ui.closePanels(); ui.openBag(); };
  on.map = () => { if (!game.isPlaying()) return; if (!$('map').hidden) return ui.closePanels(); ui.closePanels(); ui.openMap(game.S, id => game.travel(id), story.storyPlace()); };
  on.hint = () => game.askHint();
  on.back = () => { ui.skipComic(); ui.closePanels(); };
  document.querySelectorAll('.close').forEach(b => b.addEventListener('pointerdown', e => { e.preventDefault(); ui.closePanels(); }));
  $('mute').addEventListener('pointerdown', e => { e.preventDefault(); e.stopPropagation(); $('mute').textContent = toggleMute() ? '♪ OFF' : '♪ ON'; });

  try {
    const imgs = await Promise.all(IMAGES.map(p => load('assets/' + p + '.png')));
    IMAGES.forEach((p, i) => { game.IMG[p] = imgs[i]; });
    game.prepSprites(); // where each family member's head is, for hats
  } catch (e) { $('loading').textContent = e.message; return; }
  await document.fonts.load('8px "Press Start 2P"').catch(() => {});
  $('loading').hidden = true;

  const fresh = game.freshState();
  Object.keys(fresh).forEach(k => { game.S[k] = fresh[k]; });
  ui.showTitle(!!game.loadSave(), newGame, () => start(true), () => ui.openSlots('load', game, slotActs));
  addEventListener('pagehide', () => game.saveNow()); // closing the page keeps your exact spot

  window.julyGame = game; // handy for testing from the browser console
  let last = 0, shownHud = null, shownPanel = null;
  const frame = now => {
    const dt = Math.min(0.05, (now - last) / 1000 || 0); last = now;
    try {
      game.update(dt); game.draw(cv);
      const playing = game.isPlaying();
      if (playing !== shownHud) { shownHud = playing; document.documentElement.classList.toggle('nohud', !playing); }
      const po = ui.panelOpen(); if (po !== shownPanel) { shownPanel = po; document.documentElement.classList.toggle('panelopen', po); } // no stick over a panel
      const gl = playing && !game.inCutscene() && !ui.talking() && !ui.panelOpen() ? story.goal() : null;
      ui.setGoal(gl ? gl.text : null);
    } catch (e) { console.error(e); } // one bad frame must not stop the game
    requestAnimationFrame(frame);
  };
  requestAnimationFrame(frame);
})();
