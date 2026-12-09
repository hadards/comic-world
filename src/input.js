// Keyboard and touch input. The game reads `input` every frame and gets button presses through `on`.
export const input = { x: 0, y: 0, run: false };
export const on = { a: () => {}, swap: () => {}, bag: () => {}, map: () => {}, hint: () => {}, back: () => {}, any: () => {} };

const keys = new Set();
const pad = { x: 0, y: 0 };
let padB = false;

function refresh() {
  const k = n => keys.has(n);
  let x = (k('arrowright') || k('d') ? 1 : 0) - (k('arrowleft') || k('a') ? 1 : 0) + pad.x;
  let y = (k('arrowdown') || k('s') ? 1 : 0) - (k('arrowup') || k('w') ? 1 : 0) + pad.y;
  const L = Math.hypot(x, y); if (L > 1) { x /= L; y /= L; }
  input.x = x; input.y = y; input.run = k('shift') || padB;
}

export function initInput() {
  addEventListener('keydown', e => {
    const key = e.key.toLowerCase();
    if (['arrowup', 'arrowdown', 'arrowleft', 'arrowright', ' ', 'tab'].includes(key)) e.preventDefault();
    on.any();
    if (e.repeat) return;
    keys.add(key); refresh();
    if (key === ' ' || key === 'enter' || key === 'e') on.a();
    else if (key === 'tab' || key === 'q') on.swap();
    else if (key === 'i') on.bag();
    else if (key === 'm') on.map();
    else if (key === 'h') on.hint();
    else if (key === 'escape') on.back();
  });
  addEventListener('keyup', e => { keys.delete(e.key.toLowerCase()); refresh(); });
  addEventListener('blur', () => { keys.clear(); refresh(); });
  addEventListener('contextmenu', e => e.preventDefault());
  document.addEventListener('gesturestart', e => e.preventDefault());
  document.addEventListener('dblclick', e => e.preventDefault());

  // virtual stick
  const dp = document.getElementById('dpad'), knob = dp.querySelector('i');
  let id = null;
  const move = e => {
    const r = dp.getBoundingClientRect(), cx = r.left + r.width / 2, cy = r.top + r.height / 2, m = r.width / 2 - 10;
    let dx = e.clientX - cx, dy = e.clientY - cy; const L = Math.hypot(dx, dy);
    if (L > m) { dx *= m / L; dy *= m / L; }
    knob.style.transform = `translate(${dx}px,${dy}px)`;
    pad.x = L < 10 ? 0 : dx / m; pad.y = L < 10 ? 0 : dy / m; refresh();
  };
  dp.addEventListener('pointerdown', e => { e.preventDefault(); on.any(); id = e.pointerId; dp.setPointerCapture(id); move(e); });
  dp.addEventListener('pointermove', e => { if (e.pointerId === id) move(e); });
  const end = e => { if (e.pointerId !== id) return; id = null; pad.x = pad.y = 0; knob.style.transform = ''; refresh(); };
  dp.addEventListener('pointerup', end); dp.addEventListener('pointercancel', end);

  const btn = (elId, down, up = () => {}) => {
    const b = document.getElementById(elId);
    b.addEventListener('pointerdown', e => { e.preventDefault(); e.stopPropagation(); on.any(); b.classList.add('on'); b.setPointerCapture(e.pointerId); down(); });
    const u = () => { b.classList.remove('on'); up(); };
    b.addEventListener('pointerup', u); b.addEventListener('pointercancel', u);
  };
  btn('bA', () => on.a());
  btn('bB', () => { padB = true; refresh(); }, () => { padB = false; refresh(); });
  btn('bSwap', () => on.swap());
  btn('bBag', () => on.bag());
  btn('bMap', () => on.map());
  btn('bHint', () => on.hint());
}
