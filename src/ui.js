// HTML overlays on top of the game canvas: dialogue box, the opening comic, goal tag, toasts, chapter cards, backpack, town map, title and ending.
import { SPEAKERS, PLACES } from './data.js';
import { ITEMS, ICON, INK } from './util.js';
import { SFX } from './audio.js';

const $ = id => document.getElementById(id);
const dlg = $('dlg'), dlgP = dlg.querySelector('p'), dlgB = dlg.querySelector('b'), dlgPf = dlg.querySelector('.pf');

/* ---------- dialogue ---------- */
let queue = [], cur = null, shown = 0, resolveSay = null;
export function say(lines) {
  return new Promise(res => { queue.push(...lines); resolveSay = res; if (!cur) next(); });
}
function next() {
  cur = queue.shift();
  if (!cur) { dlg.hidden = true; const r = resolveSay; resolveSay = null; r && r(); return; }
  const s = SPEAKERS[cur.who];
  shown = 0; dlg.hidden = false;
  dlg.classList.toggle('thought', !!s.thought);
  dlgPf.classList.toggle('px', !!s.px);
  dlgPf.style.backgroundImage = `url(${s.img})`; dlgPf.style.backgroundSize = s.size; dlgPf.style.backgroundPosition = s.pos;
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
export function toast(text, secs = 3) { const t = $('toast'); t.textContent = text; t.hidden = false; toastT = secs; }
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
  const el = document.createElement('div'); el.className = 'cb ' + b.type;
  el.style.left = b.x * 100 + '%'; el.style.top = b.y * 100 + '%';
  if (b.rot) el.style.setProperty('--rot', b.rot + 'deg');
  if (b.who) el.dataset.who = b.who;
  el.innerHTML = '<span class="t"></span><span class="r"></span>'; el.lastChild.textContent = b.text;
  const below = b.type !== 'sfx' && document.documentElement.classList.contains('port');
  (below ? cmStrip : cmBubs).appendChild(el);
  if (below) cmStrip.scrollTop = cmStrip.scrollHeight;
  else if (b.tail) drawTail(b);
  c.b = b; c.el = el; c.shown = 0; cm.classList.remove('ready');
  if (b.type === 'sfx') { c.shown = b.text.length; render(); SFX.kick(); }
  if (b.type === 'shout') SFX.bonk();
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
  el.querySelector('span').textContent = text; el.hidden = false;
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

/* ---------- panels ---------- */
const iconURL = {};
function icon(id) { if (!iconURL[id]) { const s = ICON[id], c = document.createElement('canvas'); c.width = s.width; c.height = s.height; c.getContext('2d').drawImage(s, 0, 0); iconURL[id] = c.toDataURL(); } return iconURL[id]; }
export const panelOpen = () => !$('bag').hidden || !$('map').hidden || !$('ending').hidden || !$('title').hidden;
export function closePanels() { $('bag').hidden = true; $('map').hidden = true; }

export function openBag(inv, team) {
  const list = $('bagList'); list.innerHTML = '';
  if (!inv.length) list.innerHTML = '<li class="empty">Nothing yet. Things you pick up land here.</li>';
  for (const id of inv) {
    const it = ITEMS[id], li = document.createElement('li');
    li.innerHTML = `<img alt="" src="${icon(it.icon)}"><div><b>${it.name}</b><span>${it.text}</span></div>`;
    list.appendChild(li);
  }
  $('bagHint').textContent = 'Items get used by themselves when you talk to the right person.' + (team.length > 1 ? ' Press SWAP to change who you play.' : '');
  $('bag').hidden = false;
}
export function openMap(state, onPick) {
  const cv = $('mapCv'), g = cv.getContext('2d'), Wm = 320, Hm = 200;
  g.imageSmoothingEnabled = false;
  drawTownMap(g, Wm, Hm);
  const box = $('mapPins'); box.innerHTML = '';
  for (const p of PLACES) {
    const open = state.visited.includes(p.id), here = state.area === p.id;
    const b = document.createElement('button'); b.type = 'button'; b.className = 'pin' + (open ? '' : ' locked') + (here ? ' here' : '');
    b.style.left = (p.x / Wm * 100) + '%'; b.style.top = (p.y / Hm * 100) + '%';
    b.innerHTML = `<b>${p.name}</b><em>${here ? 'You are here' : open ? 'Go' : (p.lock || 'Locked')}</em>`;
    if (open && !here) b.addEventListener('pointerdown', e => { e.preventDefault(); e.stopPropagation(); closePanels(); onPick(p.id); });
    box.appendChild(b);
  }
  $('map').hidden = false;
}
function drawTownMap(g, W, H) {
  let s = 9; const r = () => (s = (s * 16807) % 2147483647) / 2147483647;
  const Rr = (x, y, w, h, c) => { g.fillStyle = c; g.fillRect(x | 0, y | 0, w | 0, h | 0); };
  const disc = (cx, cy, rd, c) => { g.fillStyle = c; for (let y = -rd; y <= rd; y++) { const hw = Math.floor(Math.sqrt(rd * rd - y * y)); g.fillRect(cx - hw, cy + y, hw * 2 + 1, 1); } };
  Rr(0, 0, W, H, '#6cbf4a'); for (let i = 0; i < 1400; i++) Rr(r() * W, r() * H, 1, 1, r() < .5 ? '#5aa83c' : '#82d35e');
  for (let x = 180; x < W; x++) { const y = 160 + Math.round(Math.sin(x / 18) * 4); Rr(x, y, 1, 22, '#3b7dd8'); Rr(x, y, 1, 2, '#6aa8f0'); }
  const road = (x1, y1, x2, y2) => { const n = Math.max(Math.abs(x2 - x1), Math.abs(y2 - y1)); for (const [c, w] of [['#a88d55', 9], ['#e3cc95', 7]]) for (let i = 0; i <= n; i++) { const x = x1 + (x2 - x1) * i / n, y = y1 + (y2 - y1) * i / n; Rr(x - w / 2, y - w / 2, w, w, c); } };
  road(52, 110, 160, 110); road(160, 110, 268, 110); road(160, 110, 160, 40); road(60, 110, 60, 170); road(268, 110, 268, 170);
  for (let i = 0; i < 4; i++) { Rr(136 + i * 14, 92, 12, 12, INK); Rr(137 + i * 14, 96, 10, 7, '#a14a36'); Rr(137 + i * 14, 93, 10, 3, '#c8502e'); }
  [[30, 86, 8], [46, 120, 7], [74, 84, 7]].forEach(([x, y, d]) => { disc(x, y, d + 1, INK); disc(x, y, d, '#2f7d32'); disc(x - 2, y - 2, d - 4, '#4aa04a'); });
  disc(56, 98, 6, '#3b7dd8');
  [[250, 96, '#c8324a'], [272, 92, '#2f8fd8']].forEach(([x, y, c]) => { Rr(x - 1, y - 1, 20, 14, INK); for (let i = 0; i < 6; i++) Rr(x + i * 3, y, 3, 6, i % 2 ? '#fff' : c); Rr(x, y + 6, 18, 6, '#8c5a3c'); });
  Rr(134, 18, 52, 26, INK); Rr(135, 19, 50, 24, '#8e9aaf'); for (let y = 22; y < 40; y += 6) for (let x = 138; x < 182; x += 7) Rr(x, y, 5, 4, '#9fd8ff');
  disc(60, 170, 16, INK); disc(60, 170, 15, '#2a6a28'); disc(55, 165, 8, '#3f8f3a');
}

/* ---------- title + ending ---------- */
export function showTitle(hasSave, onNew, onContinue) {
  const t = $('title'); t.hidden = false;
  $('tContinue').hidden = !hasSave;
  const go = (f) => e => { e.preventDefault(); e.stopPropagation(); t.hidden = true; f(); };
  $('tNew').onpointerdown = go(onNew); $('tContinue').onpointerdown = go(onContinue);
}
export function showEnding(stats, onKeep, onNew) {
  const e = $('ending'); e.hidden = false;
  $('eStats').innerHTML = stats.map(([k, v]) => `<li><span>${k}</span><b>${v}</b></li>`).join('');
  $('eKeep').onpointerdown = ev => { ev.preventDefault(); e.hidden = true; onKeep(); };
  $('eNew').onpointerdown = ev => { ev.preventDefault(); e.hidden = true; onNew(); };
}
