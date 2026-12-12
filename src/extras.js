// Things to find off the main story: July's stash (dig spots), Eitan's nature notebook (critters only the magnifier shows),
// Barak's goal in the park, little errands for the townsfolk, and day and night once the story is over.
// Like story.js it runs on the engine API E; the engine calls build() and tick() and asks for night() and goal().
import { E } from './game.js';
import * as ui from './ui.js';
import { SFX } from './audio.js';
import { STASH, CRITTERS } from './data.js';
import { mk, R, INK, ICON } from './util.js';

const flag = k => E.flag(k), set = (k, v) => E.set(k, v), say = lines => ui.say(lines), lead = () => E.S.lead, inTeam = id => E.S.team.includes(id);
const img = k => E.IMG['sprites/npc/' + k] || E.IMG[k];
const near = (o, r) => Math.hypot(E.P.x - o.x, E.P.y - o.y) < r;
export const stashCount = () => STASH.filter(s => flag('stash_' + s.id)).length;
export const notebookCount = () => CRITTERS.filter(c => flag('note_' + c.id)).length;

/* ================= July's stash: dig spots everyone can dig up with A ================= */
const DIG = { barak: 'Something is buried here... July has been digging!', eitan: 'Freshly dug soil and paw-shaped holes. Classic July.',
  einav: "July's been burying things again. Let's see...", erez: 'A dig site. I can work with this.', hadar: 'A dirt pile with paw prints. July. Of course.' };
function digSpot(s) {
  const done = flag('stash_' + s.id);
  if (done && s.pile === 'leaves') return;
  const n = E.addNpc({ id: 'dig_' + s.id, img: done ? ICON.hole : s.pile === 'leaves' ? img('props/oak/leaves') : ICON.mound, x: s.x, y: s.y, solid: false, flat: true });
  if (!done) n.talk = () => dig(s, n);
}
async function dig(s, n) {
  n.talk = null; SFX.build(); E.puff(n.x, n.y, 10, '#c98a45'); E.shake(0.08);
  if (s.pile === 'leaves') { E.removeNpc(n.id); E.burst(n.x, n.y - 4, 'leaf', 6, '#e8a03a'); } else n.img = ICON.hole;
  const up = E.actor(null, n.x, n.y, 'down', { carry: s.id }); // the find pops out of the ground (its icon has the same name)
  for (let i = 0; i < 8; i++) { up.z += 2; await E.wait(0.03); }
  set('stash_' + s.id); E.addBones(2); E.addScore(30); SFX.item(); E.burst(n.x, n.y - 16, 'spark', 10, '#ffd23f');
  const first = !flag('stashIntro'); if (first) set('stashIntro');
  await say([...(first ? [{ who: lead(), text: DIG[lead()] }] : []), { who: lead(), text: s.owner === lead() ? s.mine : `${s.name}! ${s.text}` },
    ...(first ? [{ who: lead(), text: 'July must have buried stuff all over town. Let\'s find it all!' }] : [])]);
  E.removeActor(up);
  const k = stashCount(); ui.toast(`July's stash: ${k} / ${STASH.length}` + (first ? ' · see BAG > Finds' : ''), 3);
  if (k === STASH.length) { E.sticker('stash'); E.addBones(10); }
}

/* ================= Eitan's nature notebook: critters that only show up under the magnifier ================= */
function critter(c) {
  const done = flag('note_' + c.id);
  E.addNpc({ id: 'bug_' + c.id, img: ICON[c.id], x: c.x, y: c.y, x0: c.x, y0: c.y, z: c.fly ? 6 : 0, solid: false, flat: true, hidden: !done, seen: done, bug: c });
}
function critters(dt) {
  for (const n of E.npcs) if (n.bug) {
    const c = n.bug, t = E.time + c.x;
    if (c.fly) { n.x = n.x0 + Math.sin(t * 1.3) * 10; n.y = n.y0 + Math.sin(t * 2.1) * 4; n.z = 6 + Math.sin(t * 6) * 2; n.flip = Math.cos(t * 1.3) < 0; }
    else if (c.crawl) { n.x = n.x0 + Math.sin(t * 0.3) * 6; n.flip = Math.cos(t * 0.3) < 0; }
    else if (c.hop) { const h = t % 3; n.z = h < 0.35 ? Math.round(Math.sin(h / 0.35 * Math.PI) * 5) : 0; }
    if (!n.seen && E.lens > 0 && near(n, 130)) { n.seen = true; n.hidden = false; }
    if (n.seen && !flag('note_' + c.id)) {
      if (Math.random() < dt * 3) E.burst(n.x, n.y - 6 - n.z, 'spark', 1, '#fff6a0'); // a twinkle says "come closer"
      if (near(n, 20) && !E.busy && !ui.talking()) note(c);
    }
  }
}
function note(c) {
  set('note_' + c.id); E.addScore(15); E.addBones(1); SFX.lens();
  E.cutscene(async () => {
    const first = !flag('notebookIntro'); if (first) set('notebookIntro');
    await say([...(first ? [{ who: 'eitan', text: 'Ooh! That goes straight into my nature notebook.' }] : []), { who: 'eitan', text: `${c.name}! Fun fact: ${c.fact}` }]);
    const k = notebookCount(); ui.toast(`Nature notebook: ${k} / ${CRITTERS.length}` + (first ? ' · see BAG > Finds' : ''), 3);
    if (k === CRITTERS.length) { E.sticker('naturalist'); E.addBones(10); }
  });
}

/* ================= Barak's goal in the park, with a pigeon in goal ================= */
const GOAL = { x: 296, y: 322 };
let goalImg = null;
function goalSprite() { // posts and crossbar in white, a net behind
  if (goalImg) return goalImg;
  const c = mk(46, 28), g = c.getContext('2d');
  for (let x = 5; x < 42; x += 3) R(g, x, 3, 1, 25, 'rgba(235,240,250,.75)');
  for (let y = 6; y < 28; y += 3) R(g, 3, y, 40, 1, 'rgba(235,240,250,.75)');
  R(g, 0, 0, 46, 3, INK); R(g, 0, 0, 3, 28, INK); R(g, 43, 0, 3, 28, INK);
  R(g, 1, 1, 44, 1, '#fff'); R(g, 1, 1, 1, 27, '#fff'); R(g, 44, 1, 1, 27, '#fff');
  return (goalImg = c);
}
function scored(v) {
  if (!v || v.vy > -20) { SFX.bonk(); return ui.toast('Off the post! Stand below the goal and kick UP.', 2.5); }
  const n = (E.S.flags.goals || 0) + 1; set('goals', n);
  SFX.acorn(); E.shake(0.15); E.burst(GOAL.x, GOAL.y - 12, 'spark', 24, '#ffd23f'); E.addScore(20); E.addBones(1);
  const k = E.npc('keeper'); if (k) { k.bubble = 'COO?!'; k.bubbleT = 1.2; }
  ui.toast(`GOOOAL! ${n} goal${n > 1 ? 's' : ''}`, 2);
  if (n === 3) E.sticker('striker');
  if (n === 10) { E.addBones(10); ui.toast('TEN goals! +10 bones', 3); }
}
function saved() { const k = E.npc('keeper'); SFX.coo(); if (k) { k.bubble = 'SAVED!'; k.bubbleT = 1.2; } }

/* ================= errands for the townsfolk ================= */
// the musician's sheet music, blown all over the market
const SHEETS = [[100, 248], [250, 300], [470, 300], [620, 270], [720, 200]];
const sheetsLeft = () => SHEETS.filter((_, i) => !flag('sheet' + i)).length;
function addSheets() {
  SHEETS.forEach(([x, y], i) => {
    if (!flag('sheet' + i)) E.addItem({ id: 'sheet', x, y, pick: () => { set('sheet' + i); SFX.item(); const l = sheetsLeft(); ui.toast(l ? `Sheet music ${5 - l} / 5` : 'All 5 pages! Back to the musician.', 2.5); } });
  });
}
function musician(old) {
  return async () => {
    if (!flag('paidMusician') || flag('encore')) return old();
    if (!flag('sheetsAsked')) {
      set('sheetsAsked'); addSheets();
      return say([{ who: 'musician', text: '♪ Oh no, oh no... the wind took my sheet music! ♪' }, { who: 'musician', text: 'Five pages, all over the market. Without them I only know one song.' },
        { who: lead(), text: "We'll find them!" }]);
    }
    const left = sheetsLeft();
    if (left) return say([{ who: 'musician', text: `♪ ${5 - left} pages found, ${left} to go... ♪` }]);
    const m = E.npc('musician'); set('encore'); E.addBones(5); E.addScore(100); SFX.join(); E.burst(m.x, m.y - 30, 'note', 12); E.sticker('encore');
    return say([{ who: 'musician', text: '♪ All five! A brand new song, just for you: The Family Who Found Everything! ♪' }, { who: lead(), text: 'We are VERY good at finding things today.' }]);
  };
}
// the neighbour's reading glasses, somewhere in her garden: only the magnifier spots them
const GLASSES = { x: 60, y: 400 };
let glassesOut = false;
function neighbour(old) {
  return async () => {
    if (!flag('ch1') || flag('glassesBack')) return old();
    if (E.has('glasses')) {
      E.take('glasses'); set('glassesBack'); E.S.hearts = 3; E.addBones(5); E.addScore(100); SFX.heal(); E.burst(E.P.x, E.P.y - 26, 'heart', 3); E.sticker('glasses');
      return say([{ who: 'grandma', text: 'My reading glasses! Oh, now I can see you properly. What lovely faces.' }, { who: 'grandma', text: 'Have a biscuit, all of you. Fresh from the oven.' },
        { who: lead(), text: 'Mmm. Hearts: full!' }]);
    }
    if (flag('glassesAsked')) return say([{ who: 'grandma', text: 'Any luck with my glasses, dear? They must be somewhere in my garden.' }]);
    await old(); set('glassesAsked');
    return say([{ who: 'grandma', text: 'Oh, and one more thing, dear. I lost my reading glasses somewhere in my garden.' }, { who: 'grandma', text: 'They are tiny, and my eyes are not what they were.' },
      { who: lead(), text: inTeam('eitan') ? 'Tiny things? Sounds like a job for Eitan and his magnifying glass.' : 'Tiny things... Eitan has a magnifying glass! Once we find him.' }]);
  };
}
// a duckling playing hide and seek behind a bush at the canals
const HIDE = { x: 300, y: 424 };
function duckling(d) {
  E.cutscene(async () => {
    d.bubble = 'PEEP!'; d.bubbleT = 1; SFX.quack();
    await say([{ who: lead(), text: 'A little duckling, hiding behind the bush! Your family is in the canal, little one.' }]);
    await E.walkNpc(d, 360, 360, 50); await E.walkNpc(d, 360, 306, 50); E.splash(360, 300, 6); SFX.splash();
    d.bob = true; await E.walkNpc(d, 266, 254, 40);
    d.id = 'duck5'; set('ducklingHome'); E.sticker('duckling'); E.addScore(50); E.addBones(3);
    await say([{ who: 'duck', text: 'Quack quack! (That one ALWAYS wanders off. Thank you.)' }]);
  });
}
// Hadar's hacks: a water show from the park fountain, the family on the campus screen
let showT = 0;
async function hackFountain() {
  if (showT > 0) return;
  await say([{ who: 'hadar', text: flag('fountainShow') ? 'Encore? Fine. One more water show.' : 'A fountain with a control chip. Let me just... improve it.' }]);
  showT = 10; SFX.beep(); E.focus(384, 280); // the camera watches the show
  if (!flag('fountainShow')) { set('fountainShow'); E.sticker('fountain'); E.addScore(30); }
}
const JETS = [[384, 262], [366, 276], [402, 276], [372, 290], [396, 290]]; // the middle and four round the rim
function fountainShow(dt) { // the jets take turns, coloured by the beat
  showT -= dt; if (showT <= 0) return E.focus(null);
  const t = E.time, cols = ['#ff6fae', '#ffd23f', '#78f0ff', '#9ad04a'], beat = Math.floor(t * 2), col = cols[beat % 4];
  JETS.forEach(([x, y], i) => {
    if (beat % 3 === 0 ? i !== 0 : beat % 3 === 1 ? i === 0 : i % 2 === beat % 2) return;
    for (let k = 0; k < 2; k++) if (Math.random() < dt * 40) E.particle({ k: Math.random() < 0.5 ? 'water' : 'spark', col, x: x + (Math.random() - 0.5) * 2, y, vx: (Math.random() - 0.5) * 14, vy: -(i ? 58 : 76) - Math.random() * 8, life: 2, max: 2 });
  });
  if (Math.random() < dt * 2) E.burst(384, 236, 'note', 1, col);
}
function screenFrames() { // the ad screen shows each family face in turn, with a heart
  const base = img('props/campus/screen');
  return [...E.S.team, 'july'].map(id => {
    const c = mk(base.width, base.height), g = c.getContext('2d'), im = E.IMG['sprites/' + id], h = E.headOf(im);
    g.imageSmoothingEnabled = false; g.drawImage(base, 0, 0);
    R(g, 2, 3, 18, 31, '#2a2f5a'); g.imageSmoothingEnabled = true; g.drawImage(im, h.x - 12, h.y, 24, 24, 3, 5, 16, 16); g.imageSmoothingEnabled = false; g.drawImage(ICON.heart, 8, 25); // the whole head, a little soft like a real screen
    return c;
  });
}
function addScreen() { E.addNpc({ id: 'screen', imgs: screenFrames(), fps: 0.8, x: 150, y: 190, z: 1, solid: false }); }
async function hackScreen() {
  await say([{ who: 'hadar', text: 'A big ad screen. Boring. Let me put something better on it.' }]);
  SFX.beep(); E.removeNpc('screen'); set('screenFaces'); addScreen(); E.sticker('screen'); E.addScore(30);
  await say([{ who: inTeam('einav') ? 'einav' : lead(), text: "That's US! We're famous!" }]);
}

/* ================= day and night, once the story is over ================= */
let minutes = null;
export function night() { // 0 by day, 1 at night, in between at dusk and dawn
  if (!flag('theEnd')) return 0;
  const [h, m] = E.S.clock.split(':').map(Number), t = h + m / 60;
  return t >= 21 || t < 5 ? 1 : t >= 17 ? (t - 17) / 4 : t < 7 ? (7 - t) / 2 : 0;
}
function clock(dt) { // two game minutes per second: a whole day in twelve minutes
  if (!flag('theEnd')) { minutes = null; return; }
  if (minutes === null) { const [h, m] = E.S.clock.split(':').map(Number); minutes = h * 60 + m; }
  minutes = (minutes + dt * 2) % 1440;
  const t = String(Math.floor(minutes / 60)).padStart(2, '0') + ':' + String(Math.floor(minutes % 60)).padStart(2, '0');
  if (t !== E.S.clock) E.S.clock = t;
}
function owl() {
  const n = E.npc('owl'), dark = night() > 0.5;
  if (dark && !n) E.addNpc({ id: 'owl', img: ICON.owl, x: 64, y: 342, z: 34, solid: false, talk: async () => {
    const o = E.npc('owl'); o.bubble = 'Hoo.'; o.bubbleT = 2; SFX.coo();
    await say([{ who: lead(), text: 'An owl! It is blinking at us. Very... slowly.' }]); E.sticker('owl');
  } });
  if (!dark && n) E.removeNpc('owl');
}

/* ================= the hooks the engine calls ================= */
export function build(id) {
  STASH.filter(s => s.area === id).forEach(digSpot);
  CRITTERS.filter(c => c.area === id).forEach(critter);
  glassesOut = false; showT = 0;
  if (id === 'home') { const n = E.npc('grandma'); if (n) n.talk = neighbour(n.talk); }
  if (id === 'park') {
    E.addNpc({ id: 'keeper', img: img('pigeon'), x: GOAL.x, y: GOAL.y + 6, solid: false, kick: saved, wide: 6, tall: 12 }); // checked before the goal: it stands in front
    E.addNpc({ id: 'goal', img: goalSprite(), x: GOAL.x, y: GOAL.y, wide: 21, deep: 4, tall: 30, kick: scored });
    E.addNpc({ id: 'fountainHack', x: 384, y: 290, hidden: true, solid: false, hack: hackFountain });
  }
  if (id === 'market') {
    const m = E.npc('musician'); if (m) m.talk = musician(m.talk);
    if (flag('sheetsAsked') && !flag('encore')) addSheets();
  }
  if (id === 'canals' && flag('ducksFed')) {
    if (flag('ducklingHome')) E.addNpc({ id: 'duck5', img: img('duckling'), x: 266, y: 254, solid: false, bob: true });
    else E.addNpc({ id: 'lostDuck', img: img('duckling'), x: HIDE.x, y: HIDE.y, solid: false });
  }
  if (id === 'campus') { if (flag('screenFaces')) addScreen(); else E.addNpc({ id: 'screen', x: 150, y: 190, hidden: true, solid: false, hack: hackScreen }); }
}
export function tick(dt) {
  clock(dt);
  critters(dt);
  const id = E.S.area;
  if (id === 'park') {
    const k = E.npc('keeper'), goals = E.S.flags.goals || 0;
    if (k) { const sp = Math.min(4, 1.6 + goals * 0.25); k.x = GOAL.x + Math.round(Math.sin(E.time * sp) * 15); k.flip = Math.cos(E.time * sp) > 0; }
    if (!flag('goalIntro') && near(GOAL, 70) && !E.busy) { set('goalIntro'); if (k) { k.bubble = 'COO!'; k.bubbleT = 1.5; } ui.toast('A football goal! Barak can kick the ball UP into it. The pigeon keeps goal.', 4); }
    if (showT > 0) fountainShow(dt);
    owl();
  }
  if (id === 'home' && flag('glassesAsked') && !flag('glassesFound') && !glassesOut && E.lens > 0 && near(GLASSES, 130)) {
    glassesOut = true; E.addItem({ id: 'glasses', x: GLASSES.x, y: GLASSES.y, flag: 'glassesFound' }); ui.toast('Something glints in the grass!', 2.5);
  }
  if (id === 'canals') {
    const d = E.npc('lostDuck');
    if (d && !E.busy) { if (!d.bubbleT && E.time % 3 < dt) { d.bubble = 'peep!'; d.bubbleT = 1; } if (near(d, 26)) duckling(d); }
  }
}
// after the story: the next thing to look for, for the GOAL tag and the HINT button
export function goal() {
  const s = stashCount(), b = notebookCount(); if (s === STASH.length && b === CRITTERS.length) return null;
  const text = `Explore! July's stash ${s}/${STASH.length} · Notebook ${b}/${CRITTERS.length}`;
  const spot = STASH.find(x => x.area === E.S.area && !flag('stash_' + x.id));
  if (spot) return { text, at: E.npc('dig_' + spot.id), july: 'I buried something here. Little dirt pile. Or leaves. Dig.' };
  const bug = CRITTERS.find(c => c.area === E.S.area && !flag('note_' + c.id));
  if (bug) return { text, at: E.npc('bug_' + bug.id), july: 'Something tiny lives here. Glasses boy. Magic circle.' };
  return { text, at: null, july: 'Nothing left to sniff here. Other places. MAP.' };
}
