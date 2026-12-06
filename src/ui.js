// HTML overlays on top of the game canvas: dialogue box, toasts, chapter cards, backpack, town map, title and ending.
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

export function tick(dt) {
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
