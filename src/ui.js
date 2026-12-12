// HTML overlays on top of the game canvas: dialogue box, comic scenes, goal tag, July's hints, sticker pop-ups, toasts,
// chapter cards, the backpack (items, sticker album, finds, hats), the hat stall, the town map, saved games, title and ending.
import { SPEAKERS, PLACES, AREAS, STICKERS, HATS, TREASURES, STASH, CRITTERS } from './data.js';
import { ITEMS, ICON, HAT, INK, keyText } from './util.js';
import { SFX } from './audio.js';
import { S, acornCount, ACORNS_TOTAL, wearHat, buyHat, currentSlot, saveNow } from './game.js';

const $ = id => document.getElementById(id);
const dlg = $('dlg'), dlgP = dlg.querySelector('p'), dlgB = dlg.querySelector('b'), dlgPf = dlg.querySelector('.pf');

/* ---------- dialogue ---------- */
let queue = [], cur = null, shown = 0, waiting = [];
export function say(lines) {
  return new Promise(res => { queue.push(...lines.map(l => ({ ...l, text: keyText(l.text) }))); waiting.push(res); if (!cur) next(); });
}
function next() {
  cur = queue.shift();
  if (!cur) { dlg.hidden = true; const w = waiting; waiting = []; w.forEach(r => r()); return; }
  const s = SPEAKERS[cur.who];
  shown = 0; dlg.hidden = false;
  dlg.classList.toggle('thought', !!s.thought);
  dlgPf.classList.toggle('px', !!s.px);
  dlgPf.style.backgroundImage = `url(${s.img})`;
  dlgB.textContent = s.name; dlgP.textContent = '';
}
export const talking = () => !!cur;
export function advance() {
  if (!cur) return false;
  if (shown < cur.text.length) shown = cur.text.length; else next();
  return true;
}
dlg.addEventListener('pointerdown', e => { e.preventDefault(); e.stopPropagation(); advance(); });

/* ---------- toast + chapter card ---------- */
let toastT = 0;
export function toast(text, secs = 3) { const t = $('toast'); t.textContent = keyText(text); t.hidden = false; toastT = secs; }
export function card(title, sub) {
  const c = $('card'); c.querySelector('h2').textContent = title; c.querySelector('p').textContent = sub; c.hidden = false;
  return new Promise(res => setTimeout(() => { c.hidden = true; res(); }, 2300));
}

/* ---------- the opening comic: panels pan slowly, bubbles appear one by one on A / tap ---------- */
const cm = $('comic'), cmPage = cm.querySelector('.cpage'), cmImg = cmPage.querySelector('img'), cmSvg = cmPage.querySelector('svg'), cmBubs = cmPage.querySelector('.bubs'), cmStrip = cm.querySelector('.strip');
let cx = null; // { panels, pi, bi, b (beat), el, shown, res }
export const comicActive = () => !!cx;
export function comic(panels) {
  return new Promise(res => { cx = { panels, pi: -1, bi: -1, b: null, res }; cm.hidden = false; panels.forEach(p => { new Image().src = p.img; }); nextPanel(); });
}
function nextPanel() {
  const c = cx; c.pi++; c.bi = -1; c.b = null;
  if (c.pi >= c.panels.length) return endComic();
  const p = c.panels[c.pi];
  cmBubs.innerHTML = ''; cmStrip.innerHTML = ''; cmSvg.innerHTML = ''; cm.classList.remove('ready');
  cmPage.style.transition = 'none'; cmPage.style.transform = p.from; cmImg.src = p.img;
  cm.classList.remove('flash', 'shake'); void cm.offsetWidth; cm.classList.add('flash'); if (p.shake) cm.classList.add('shake');
  requestAnimationFrame(() => requestAnimationFrame(() => { cmPage.style.transition = 'transform 10s ease-out'; cmPage.style.transform = p.to; }));
  SFX.swap();
  setTimeout(() => { if (cx === c && c.bi < 0) nextBeat(); }, 450);
}
function nextBeat() {
  const c = cx, p = c.panels[c.pi]; c.bi++;
  const b = p.beats[c.bi]; if (!b) return nextPanel();
  const el = placeBeat(b);
  c.b = b; c.el = el; c.shown = 0; cm.classList.remove('ready');
  if (b.type === 'sfx') { c.shown = b.text.length; render(); SFX.kick(); }
  if (b.type === 'shout') SFX.bonk();
}
// a bubble on the picture (sideways / desktop) or in the list under it (phone upright)
function placeBeat(b) {
  const el = document.createElement('div'); el.className = 'cb ' + b.type;
  el.style.left = b.x * 100 + '%'; el.style.top = b.y * 100 + '%';
  if (b.rot) el.style.setProperty('--rot', b.rot + 'deg');
  if (b.who) el.dataset.who = b.who;
  el.innerHTML = '<span class="t"></span><span class="r"></span>'; el.lastChild.textContent = b.text;
  const below = b.type !== 'sfx' && document.documentElement.classList.contains('port');
  (below ? cmStrip : cmBubs).appendChild(el);
  if (below) cmStrip.scrollTop = cmStrip.scrollHeight;
  else { // nudge it inside the frame if it would stick out, and start the tail from where it ends up
    const fr = cm.querySelector('.cframe').getBoundingClientRect(), pr = cmPage.getBoundingClientRect(), k = pr.width / cmPage.offsetWidth, m = 6, my = Math.max(6, fr.height * 0.06); // the slow pan can still move it a little
    const hw = el.offsetWidth * k / 2, hh = el.offsetHeight * k / 2, px = pr.left + b.x * pr.width, py = pr.top + b.y * pr.height;
    const dx = Math.max(0, fr.left + m - (px - hw)) - Math.max(0, px + hw - (fr.right - m)), dy = Math.max(0, fr.top + my - (py - hh)) - Math.max(0, py + hh - (fr.bottom - my));
    const x = b.x + dx / pr.width, y = b.y + dy / pr.height;
    el.style.left = x * 100 + '%'; el.style.top = y * 100 + '%';
    if (b.tail) drawTail({ ...b, x, y });
  }
  return el;
}
// the phone turned mid-comic: put this panel's bubbles where the new layout wants them
export function comicRelayout() {
  const c = cx; if (!c || c.bi < 0) return;
  const p = c.panels[c.pi]; cmBubs.innerHTML = ''; cmStrip.innerHTML = ''; cmSvg.innerHTML = '';
  for (let i = 0; i <= c.bi && p.beats[i]; i++) { const el = placeBeat(p.beats[i]); el.style.animation = 'none'; if (i < c.bi) el.firstChild.textContent = p.beats[i].text, el.lastChild.textContent = ''; else c.el = el; }
  if (c.b) render();
}
function drawTail(b) {
  const W = 1000, Hh = 667, x0 = b.x * W, y0 = b.y * Hh, x1 = b.tail[0] * W, y1 = b.tail[1] * Hh;
  const dx = x1 - x0, dy = y1 - y0, L = Math.hypot(dx, dy) || 1, nx = -dy / L, ny = dx / L;
  const ns = 'http://www.w3.org/2000/svg', node = (tag, at) => { const e = document.createElementNS(ns, tag); for (const k in at) e.setAttribute(k, at[k]); cmSvg.appendChild(e); };
  if (b.type === 'thought') { [[0.55, 13], [0.72, 9], [0.86, 6]].forEach(([f, r]) => node('ellipse', { cx: x0 + dx * f, cy: y0 + dy * f, rx: r, ry: r, class: 'tl thought' })); return; }
  const tip = 0.9, w = 18;
  node('polygon', { points: `${x0 + nx * w},${y0 + ny * w} ${x0 - nx * w},${y0 - ny * w} ${x0 + dx * tip},${y0 + dy * tip}`, class: 'tl ' + b.type });
}
function render() { const c = cx; c.el.firstChild.textContent = c.b.text.slice(0, Math.floor(c.shown)); c.el.lastChild.textContent = c.b.text.slice(Math.floor(c.shown)); }
export function comicNext() {
  const c = cx; if (!c || !c.b) return;
  if (c.shown < c.b.text.length) { c.shown = c.b.text.length; render(); cm.classList.add('ready'); } else nextBeat();
}
function endComic() { cm.hidden = true; cmBubs.innerHTML = ''; cmStrip.innerHTML = ''; cmSvg.innerHTML = ''; const r = cx.res; cx = null; r(); }
export function skipComic() { if (cx) endComic(); }
cm.addEventListener('pointerdown', e => { e.preventDefault(); comicNext(); });
cm.querySelector('.skip').addEventListener('pointerdown', e => { e.preventDefault(); e.stopPropagation(); skipComic(); });

/* ---------- goal tag ---------- */
let goalText = null;
export function setGoal(text) {
  if (text === goalText) return;
  const el = $('goal'); goalText = text;
  if (!text) { el.hidden = true; return; }
  el.querySelector('span').textContent = keyText(text); el.hidden = false;
  el.classList.remove('new'); void el.offsetWidth; el.classList.add('new');
}

export function tick(dt) {
  if (cx && cx.b && cx.shown < cx.b.text.length) {
    const before = Math.floor(cx.shown); cx.shown = Math.min(cx.b.text.length, cx.shown + dt * 50);
    if (Math.floor(cx.shown) > before) { render(); if (Math.floor(cx.shown) % 2) SFX.blip(); }
    if (cx.shown >= cx.b.text.length) cm.classList.add('ready');
  }
  if (cur && shown < cur.text.length) {
    const before = Math.floor(shown); shown = Math.min(cur.text.length, shown + dt * 45);
    if (Math.floor(shown) > before && Math.floor(shown) % 2) SFX.blip();
  }
  if (cur) { const s = cur.text.slice(0, Math.floor(shown)); if (dlgP.textContent !== s) dlgP.textContent = s; }
  if (toastT > 0) { toastT -= dt; if (toastT <= 0) $('toast').hidden = true; }
}

/* ---------- July's hint bubble and sticker pop-ups ---------- */
let hintTimer = 0;
export function hint(text) {
  const h = $('hint'); h.querySelector('p').textContent = keyText(text); h.hidden = false; SFX.blip();
  clearTimeout(hintTimer); hintTimer = setTimeout(() => { h.hidden = true; }, 7000);
}
export const nudgeHint = on => $('bHint').classList.toggle('nudge', on);
const pops = [];
export function stickerPop(st) {
  if (!st) return;
  pops.push(st); if (pops.length === 1) showPop();
}
function showPop() {
  const st = pops[0], el = $('stick'); if (!st) return;
  el.querySelector('img').src = stickerSrc(st); el.querySelector('b').textContent = st.name; el.querySelector('span').textContent = st.text;
  el.hidden = false; el.classList.remove('in'); void el.offsetWidth; el.classList.add('in');
  setTimeout(() => { el.hidden = true; pops.shift(); setTimeout(showPop, 200); }, 2800);
}

/* ---------- panels ---------- */
const urls = {};
function icon(key, canvas = ICON[key]) { if (!urls[key]) { const c = document.createElement('canvas'); c.width = canvas.width; c.height = canvas.height; c.getContext('2d').drawImage(canvas, 0, 0); urls[key] = c.toDataURL(); } return urls[key]; }
const hatSrc = id => icon('hat:' + id, HAT[id]);
const stickerSrc = st => st.src ? 'assets/' + st.src + '.png' : icon(st.ic);
const NAMES = { barak: 'Barak', eitan: 'Eitan', einav: 'Einav', erez: 'Erez', hadar: 'Hadar' };
export const panelOpen = () => !$('bag').hidden || !$('map').hidden || !$('shop').hidden || !$('ending').hidden || !$('title').hidden || !$('slots').hidden;
export function closePanels() { $('bag').hidden = true; $('map').hidden = true; $('shop').hidden = true; $('slots').hidden = true; }

let bagTab = 'items';
export function openBag(tab = bagTab) {
  bagTab = tab;
  document.querySelectorAll('#bag .tabs button').forEach(b => b.classList.toggle('on', b.dataset.tab === tab));
  const body = $('bagBody'), secrets = Object.values(S.got).reduce((n, a) => n + a.filter(i => i >= 100 && i < 200).length, 0);
  if (tab === 'items') {
    const treasures = TREASURES.map(t => S.treasures.includes(t.id)
      ? `<li><img alt="" src="${icon(ITEMS[t.id].icon)}"><small>${t.who}</small></li>` : `<li class="off"><i>?</i><small>${t.who}</small></li>`).join('');
    const inv = S.inv.length ? S.inv.map(id => `<li><img alt="" src="${icon(ITEMS[id].icon)}"><div><b>${ITEMS[id].name}</b><span>${ITEMS[id].text}</span></div></li>`).join('')
      : '<li class="empty">Nothing right now. Things you pick up land here.</li>';
    body.innerHTML = `<h3>Family treasures <em>${S.treasures.length} / 4</em></h3><ul class="treasures">${treasures}</ul>
      <ul class="counts"><li><img alt="" src="${icon('bone')}"><b>${S.bones}</b><span>bones to spend</span></li>
        <li><img alt="" src="${icon('acorn')}"><b>${acornCount()} / ${ACORNS_TOTAL}</b><span>golden acorns</span></li>
        <li><img alt="" src="${icon('paw')}"><b>${secrets}</b><span>secret bones</span></li></ul>
      <h3>In the backpack</h3><ul class="items">${inv}</ul>
      <p class="hint">Items get used by themselves when you talk to the right person.${S.team.length > 1 ? ' SWAP changes who you play: everyone has a power.' : ''}</p>
      <p class="hint saved">Your game saves by itself in slot ${currentSlot()}, on this device. <button type="button" id="toTitle">Change saved game</button></p>`;
    $('toTitle').addEventListener('pointerdown', e => { e.preventDefault(); saveNow(); location.reload(); }); // back to the title, where Load game lists the slots
  } else if (tab === 'finds') { // July's stash and Eitan's nature notebook, from extras.js
    const card = (got, ic, name, text, area) => got ? `<li><img alt="" src="${icon(ic)}"><b>${name}</b><span>${text}</span></li>` : `<li class="off"><i>?</i><b>???</b><span>Somewhere at ${AREAS[area].name}</span></li>`;
    const has = k => !!S.flags[k], ns = STASH.filter(s => has('stash_' + s.id)).length, nc = CRITTERS.filter(c => has('note_' + c.id)).length;
    body.innerHTML = `<h3>July's stash <em>${ns} / ${STASH.length}</em></h3><p class="hint">${keyText('July buried things all over town. Look for little dirt piles and leaf piles, then press A next to them.')}</p>
      <ul class="album">${STASH.map(s => card(has('stash_' + s.id), s.id, s.name, s.text, s.area)).join('')}</ul>
      <h3>Eitan's nature notebook <em>${nc} / ${CRITTERS.length}</em></h3><p class="hint">Little critters only show up under Eitan's magnifying glass. Walk up to them to write them down.</p>
      <ul class="album">${CRITTERS.map(c => card(has('note_' + c.id), c.id, c.name, c.fact, c.area)).join('')}</ul>`;
  } else if (tab === 'album') {
    body.innerHTML = `<h3>Sticker album <em>${S.stickers.length} / ${STICKERS.length}</em></h3><ul class="album">${STICKERS.map(st => S.stickers.includes(st.id)
      ? `<li><img alt="" src="${stickerSrc(st)}"><b>${st.name}</b><span>${st.text}</span></li>` : `<li class="off"><i>?</i><b>???</b><span>${st.text}</span></li>`).join('')}</ul>`;
  } else {
    body.innerHTML = `<h3>Hats <em>${S.hats.length} / ${HATS.length}</em></h3><p class="hint">Tap a hat to put it on ${NAMES[S.lead]} (SWAP to dress someone else).</p>
      <ul class="hats">${HATS.map(h => {
        const own = S.hats.includes(h.id), on = Object.keys(S.wear).filter(k => S.wear[k] === h.id).map(k => NAMES[k]).join(', ');
        return own ? `<li><button type="button" data-hat="${h.id}"><img alt="" src="${hatSrc(h.id)}"><b>${h.name}</b><span>${on ? 'Worn by ' + on : 'Tap to wear'}</span></button></li>`
          : `<li class="off"><img alt="" src="${hatSrc(h.id)}"><b>${h.name}</b><span>${h.price ? h.price + ' bones at the market hat stall' : h.how}</span></li>`;
      }).join('')}</ul>`;
    body.querySelectorAll('[data-hat]').forEach(b => b.addEventListener('pointerdown', e => { e.preventDefault(); wearHat(b.dataset.hat); openBag('hats'); }));
  }
  $('bag').hidden = false;
}
document.querySelectorAll('#bag .tabs button').forEach(b => b.addEventListener('pointerdown', e => { e.preventDefault(); SFX.blip(); openBag(b.dataset.tab); }));

export function openShop() {
  const list = $('shopList');
  $('shopWallet').innerHTML = `You have <b>${S.bones}</b> bones. Hats go on ${NAMES[S.lead]}; SWAP first to dress someone else.`;
  list.innerHTML = HATS.filter(h => h.price).map(h => {
    const own = S.hats.includes(h.id), can = S.bones >= h.price;
    return `<li><img alt="" src="${hatSrc(h.id)}"><b>${h.name}</b><button type="button" data-buy="${h.id}" ${own || !can ? 'disabled' : ''}>${own ? 'Owned' : `<img alt="" src="${icon('bone')}"> ${h.price}`}</button></li>`;
  }).join('');
  list.querySelectorAll('[data-buy]').forEach(b => b.addEventListener('pointerdown', e => {
    e.preventDefault(); if (b.disabled) return;
    const h = HATS.find(x => x.id === b.dataset.buy); if (buyHat(h.id)) { toast(`New hat: ${h.name}! ${NAMES[S.lead]} is wearing it.`, 3); openShop(); }
  }));
  $('shop').hidden = false;
}

export function openMap(state, onPick) {
  const cv = $('mapCv'), g = cv.getContext('2d'), Wm = 320, Hm = 200;
  g.imageSmoothingEnabled = false;
  drawTownMap(g, Wm, Hm, state);
  const box = $('mapPins'); box.innerHTML = '';
  for (const p of PLACES) {
    const open = state.visited.includes(p.id), here = state.area === p.id, all = (AREAS[p.id].acorns || []).length;
    const found = (state.got[p.id] || []).filter(i => i >= 200).length;
    const b = document.createElement('button'); b.type = 'button'; b.className = 'pin' + (open ? '' : ' locked') + (here ? ' here' : '');
    b.style.left = (p.x / Wm * 100) + '%'; b.style.top = (p.y / Hm * 100) + '%';
    const acorns = all && open ? ` · <img alt="golden acorns" src="${icon('acorn')}">${found}/${all}` : '';
    b.innerHTML = `<b>${open ? p.name : '???'}</b><em>${here ? 'You are here' : open ? 'Go' : 'Not yet'}${acorns}</em>`;
    if (open && !here) b.addEventListener('pointerdown', e => { e.preventDefault(); e.stopPropagation(); closePanels(); onPick(p.id); });
    box.appendChild(b);
  }
  $('map').hidden = false;
  const m = $('map'), cs = getComputedStyle(m), pad = parseFloat(cs.paddingTop) + parseFloat(cs.paddingBottom) + 20, frame = m.querySelector('.mapbox');
  const k = Math.min((m.clientWidth - parseFloat(cs.paddingLeft) * 2 - 6) / Wm, (m.clientHeight - m.querySelector('header').offsetHeight - pad) / Hm);
  frame.style.width = Wm * k + 'px'; frame.style.height = Hm * k + 'px'; // the whole map fits, pins stay on their places
}
function drawTownMap(g, W, H, state) {
  let s = 9; const r = () => (s = (s * 16807) % 2147483647) / 2147483647;
  const Rr = (x, y, w, h, c) => { g.fillStyle = c; g.fillRect(x | 0, y | 0, w | 0, h | 0); };
  const disc = (cx, cy, rd, c) => { g.fillStyle = c; for (let y = -rd; y <= rd; y++) { const hw = Math.floor(Math.sqrt(rd * rd - y * y)); g.fillRect(cx - hw, cy + y, hw * 2 + 1, 1); } };
  Rr(0, 0, W, H, '#6cbf4a'); for (let i = 0; i < 1400; i++) Rr(r() * W, r() * H, 1, 1, r() < .5 ? '#5aa83c' : '#82d35e');
  Rr(186, 58, W - 186, 9, '#3b7dd8'); Rr(186, 58, W - 186, 2, '#6aa8f0'); Rr(292, 0, 9, H, '#3b7dd8'); Rr(292, 0, 2, H, '#6aa8f0'); // the canals
  const road = (x1, y1, x2, y2, c2 = '#e3cc95') => { const n = Math.max(Math.abs(x2 - x1), Math.abs(y2 - y1)); for (const [c, w] of [['#a88d55', 9], [c2, 7]]) for (let i = 0; i <= n; i++) { const x = x1 + (x2 - x1) * i / n, y = y1 + (y2 - y1) * i / n; Rr(x - w / 2, y - w / 2, w, w, c); } };
  road(44, 112, 132, 112); road(132, 112, 132, 40); road(132, 40, 244, 40); road(244, 40, 244, 132); road(132, 112, 132, 172, state.flags.branchMoved ? '#e3cc95' : '#cdb587');
  Rr(239, 54, 11, 16, '#b07a46'); // a bridge over the canal
  if (!state.flags.branchMoved) { Rr(122, 140, 20, 5, INK); Rr(123, 141, 18, 3, '#8a5426'); } // the fallen branch
  for (let i = 0; i < 4; i++) { Rr(16 + i * 14, 92, 12, 12, INK); Rr(17 + i * 14, 96, 10, 7, '#a14a36'); Rr(17 + i * 14, 93, 10, 3, '#c8502e'); } // home street
  [[110, 96, 8], [154, 92, 7], [112, 128, 7]].forEach(([x, y, d]) => { disc(x, y, d + 1, INK); disc(x, y, d, '#2f7d32'); disc(x - 2, y - 2, d - 4, '#4aa04a'); }); // the park
  disc(152, 126, 6, '#3b7dd8');
  [[104, 22, '#c8324a'], [126, 18, '#f2c230'], [148, 22, '#2f8fd8']].forEach(([x, y, c]) => { Rr(x - 1, y - 1, 20, 14, INK); for (let i = 0; i < 6; i++) Rr(x + i * 3, y, 3, 6, i % 2 ? '#fff' : c); Rr(x, y + 6, 18, 6, '#8c5a3c'); }); // market stalls
  [['#a14a36', 214], ['#2f6f52', 228], ['#e0d6c0', 242], ['#6a4a8a', 256]].forEach(([c, x]) => { Rr(x, 14, 13, 26, INK); Rr(x + 1, 15, 11, 24, c); Rr(x + 4, 18, 2, 3, '#9fd8ff'); Rr(x + 7, 18, 2, 3, '#9fd8ff'); }); // canal houses
  Rr(222, 140, 52, 24, INK); Rr(223, 141, 50, 22, '#8e9aaf'); for (let y = 144; y < 160; y += 6) for (let x = 226; x < 270; x += 7) Rr(x, y, 5, 4, '#9fd8ff'); // tech campus
  disc(132, 184, 14, INK); disc(132, 184, 13, '#2a6a28'); disc(128, 180, 7, '#3f8f3a'); Rr(130, 192, 4, 6, '#6a4422'); // the big oak
}

/* ---------- saved games: three slots on this device, plus a backup file to move a game to another device ---------- */
// mode 'load': tap a save to play it (an empty slot starts a new game); mode 'new': every slot is full, pick one to start over in
let armed = null; // the button waiting for a second tap (erase / start over)
export function openSlots(mode, g, act) {
  const el = $('slots'), list = $('slotList'), note = $('slotsNote'), when = t => new Date(t).toLocaleString([], { day: 'numeric', month: 'short', hour: '2-digit', minute: '2-digit' });
  el.querySelector('h2').textContent = mode === 'new' ? 'Pick a slot' : 'Saved games';
  const draw = msg => {
    note.textContent = msg || (mode === 'new' ? 'All three slots are full. Tap one twice to start a new game there (that save is erased).' : 'Tap a game to keep playing. Every slot saves by itself, on this device.');
    list.innerHTML = g.saveSlots().map(({ n, s }) => {
      if (!s) return `<li class="slot"><button type="button" class="pick empty" data-pick="${n}"><i>+</i><div><b>Slot ${n} · empty</b><span>Tap to start a new game here</span></div></button>
        <div class="tools"><button type="button" data-in="${n}">Load file</button></div></li>`;
      const sp = SPEAKERS[s.lead] || SPEAKERS.barak, place = AREAS[s.area] ? AREAS[s.area].name : 'The kitchen', mins = Math.floor((s.time || 0) / 60);
      const acorns = Object.values(s.got || {}).reduce((k, a) => k + a.filter(i => i >= 200 && i < 300).length, 0), wipe = mode === 'new' && armed === 'pick' + n;
      return `<li class="slot"><button type="button" class="pick${wipe ? ' warn' : ''}" data-pick="${n}"><img alt="" src="${sp.img}"><div><b>Slot ${n} · ${place}</b>
        <span>${wipe ? 'Tap again to erase this game and start over' : `${NAMES[s.lead] || 'Barak'} leads · ${s.team.length} in the team · ${acorns} / ${ACORNS_TOTAL} acorns · ${s.stickers.length} stickers · ${mins} min`}</span>
        <small>${s.flags && s.flags.theEnd ? 'Finished! ' : ''}${s.saved ? 'Saved ' + when(s.saved) : ''}</small></div></button>
        <div class="tools"><button type="button" data-out="${n}">Save file</button><button type="button" data-in="${n}">Load file</button><button type="button" data-del="${n}"${armed === 'del' + n ? ' class="warn"' : ''}>${armed === 'del' + n ? 'Sure? Tap again' : 'Erase'}</button></div></li>`;
    }).join('');
    const on = (sel, f) => list.querySelectorAll(sel).forEach(b => b.addEventListener('pointerdown', e => { e.preventDefault(); f(b); }));
    on('[data-pick]', b => {
      const n = +b.dataset.pick, has = !!g.loadSave(n);
      if (has && mode === 'new' && armed !== 'pick' + n) { armed = 'pick' + n; SFX.blip(); return draw(); }
      armed = null; el.hidden = true; if (has && mode === 'load') act.load(n); else act.fresh(n);
    });
    on('[data-del]', b => {
      const n = +b.dataset.del;
      if (armed !== 'del' + n) { armed = 'del' + n; SFX.blip(); return draw(); }
      armed = null; g.clearSave(n); draw(`Slot ${n} erased.`);
    });
    on('[data-out]', b => { // a backup file, saved to the device's downloads
      const n = +b.dataset.out, a = document.createElement('a');
      a.href = URL.createObjectURL(new Blob([g.saveText(n)], { type: 'application/json' })); a.download = `julys-great-escape-slot${n}.json`;
      document.body.appendChild(a); a.click(); a.remove(); setTimeout(() => URL.revokeObjectURL(a.href), 2000);
      draw(`Slot ${n} saved as a file. Open it with Load file on another phone or computer.`);
    });
    on('[data-in]', b => {
      const n = +b.dataset.in, f = $('slotFile'); f.value = '';
      f.onchange = () => { const file = f.files[0]; if (file) file.text().then(t => draw(g.importSave(n, t) ? `Loaded into slot ${n}!` : "That file is not a saved game from July's Great Escape.")); };
      f.click();
    });
  };
  armed = null; draw(); el.hidden = false;
}

/* ---------- title + ending ---------- */
export function showTitle(hasSave, onNew, onContinue, onLoad) {
  $('title').hidden = false; $('tContinue').hidden = !hasSave;
  const go = f => e => { e.preventDefault(); e.stopPropagation(); f(); };
  $('tNew').onpointerdown = go(onNew); $('tContinue').onpointerdown = go(onContinue); $('tLoad').onpointerdown = go(onLoad);
}
export const hideTitle = () => { $('title').hidden = true; };
export function showEnding(stats, onKeep, onNew) {
  const e = $('ending'); e.hidden = false; SFX.join();
  $('eStats').innerHTML = stats.map(([k, v]) => `<li><span>${k}</span><b>${v}</b></li>`).join('');
  $('eKeep').onpointerdown = ev => { ev.preventDefault(); e.hidden = true; onKeep(); };
  $('eNew').onpointerdown = ev => { ev.preventDefault(); e.hidden = true; onNew(); };
}
