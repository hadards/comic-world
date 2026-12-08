// Small drawing and math helpers shared by every module.
export const INK = '#1a1030';
export let W = 400; export const H = 225; // the game renders at this pixel resolution and is scaled up
export function setAspect(a) { W = Math.round(H * Math.max(4 / 3, Math.min(480 / 225, a)) / 2) * 2; } // 300 to 480 wide

export const clamp = (v, a, b) => Math.max(a, Math.min(b, v));
export const dist = (a, b) => Math.hypot(a.x - b.x, a.y - b.y);
export const mk = (w, h) => { const c = document.createElement('canvas'); c.width = w; c.height = h; return c; };
export const load = src => new Promise((ok, no) => { const i = new Image(); i.onload = () => ok(i); i.onerror = () => no(new Error('Missing ' + src)); i.src = src; });

export function R(c, x, y, w, h, col) { c.fillStyle = col; c.fillRect(x | 0, y | 0, w | 0, h | 0); }
export function oval(c, cx, cy, rx, ry, col) {
  c.fillStyle = col;
  for (let y = -ry; y <= ry; y++) { const hw = Math.floor(rx * Math.sqrt(1 - (y * y) / (ry * ry))); c.fillRect(cx - hw | 0, cy + y | 0, hw * 2 + 1, 1); }
}
// draw a pixel pattern: rows of characters, map from character to colour
export function pat(c, x, y, rows, map) {
  rows.forEach((r, j) => [...r].forEach((ch, i) => { if (map[ch]) R(c, x + i, y + j, 1, 1, map[ch]); }));
}
export function patSprite(rows, map) { const s = mk(rows[0].length, rows.length); pat(s.getContext('2d'), 0, 0, rows, map); return s; }

// a pixel speech bubble on the low-res canvas, centred over x, bottom at y
export function bubble(g, text, x, y, thought = false) {
  g.font = '8px "Press Start 2P"'; g.textBaseline = 'top';
  const w = Math.ceil(g.measureText(text).width) + 8;
  const bx = clamp(Math.round(x - w / 2), 2, W - w - 2), by = Math.round(y - 18);
  R(g, bx, by, w, 14, INK); R(g, bx + 1, by + 1, w - 2, 12, '#fff');
  if (thought) { R(g, Math.round(x) - 1, by + 15, 3, 2, INK); R(g, Math.round(x) + 1, by + 18, 2, 2, INK); }
  else { R(g, Math.round(x) - 1, by + 14, 3, 2, INK); R(g, Math.round(x), by + 13, 1, 2, '#fff'); }
  g.fillStyle = INK; g.fillText(text, bx + 4, by + 4);
}
export function hudText(g, t, x, y, col) {
  g.font = '8px "Press Start 2P"'; g.textBaseline = 'top';
  g.fillStyle = INK; g.fillText(t, x + 1, y + 1); g.fillStyle = col; g.fillText(t, x, y);
}

// small pixel icons drawn in code (items, HUD)
const IK = { X: INK, w: '#fff6dc', r: '#e8343c', R: '#a51c26', g: '#3f9b43', b: '#c98a45', B: '#8a5426', s: '#9fd8ff', S: '#5a6378', k: '#3a3a44', y: '#ffd23f', o: '#f2f2f2' };
export const ICON = {
  bone: patSprite(['XX...XX', 'XwXXXwX', 'XwwwwwX', 'XwXXXwX', 'XX...XX'], IK),
  heart: patSprite(['.XX.XX.', 'XrrXrrX', 'XrrrrrX', '.XrrrX.', '..XrX..', '...X...'], IK),
  heartOff: patSprite(['.XX.XX.', 'XSSXSSX', 'XSSSSSX', '.XSSSX.', '..XSX..', '...X...'], IK),
  apple: patSprite(['....gX...', '...XgX...', '.XXXXXXX.', 'XrrrrrrRX', 'XrwrrrrRX', 'XrrrrrrRX', 'XrrrrrRRX', '.XrrrRRX.', '..XXXXX..'], IK),
  bread: patSprite(['..XXXXXX..', '.XbbbbbbX.', 'XbwbBbwbbX', 'XbbbbBbbbX', 'XBbbbbbbBX', '.XBBBBBBX.', '..XXXXXX..'], IK),
  magnifier: patSprite(['.XXXX....', 'XssssX...', 'XswssX...', 'XssssX...', 'XssssX...', '.XXXXBX..', '.....XBX.', '......XBX', '.......XX'], IK),
  ball: patSprite(['.XXX.', 'XoXoX', 'XXoXX', 'XoXoX', '.XXX.'], IK),
  controller: patSprite(['.XXXXXXXXX.', 'XkkkkkkkkkX', 'XkSkkkkkykX', 'XSSSkkkgkrX', 'XkSkXXXkskX', '.XXX...XXX.'], IK),
  laptop: patSprite(['.XXXXXXX.', '.XsssssX.', '.XsssssX.', '.XXXXXXX.', 'XoooooooX', 'XXXXXXXXX'], IK),
  headphones: patSprite(['..XXXXX..', '.X.....X.', 'X.......X', 'X.......X', 'XkX...XkX', 'XkX...XkX', '.X.....X.'], IK),
  paw: patSprite(['.y.y.', 'y...y', '.yyy.', '.yyy.'], IK),
};
export const ITEMS = {
  apple: { name: 'Apple', icon: 'apple', text: 'Shiny and red. Fell off the tree when Barak kicked it. Somebody hungry might want it.' },
  bread: { name: 'Apple bread', icon: 'bread', text: 'A warm loaf from the baker. Smells amazing. Geese love bread.' },
  magnifier: { name: "Eitan's magnifying glass", icon: 'magnifier', text: 'Eitan will want this back. He gets twitchy without it.' },
};
