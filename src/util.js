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

// a pixel speech bubble on the low-res canvas, centred over x, bottom at y. It stays fully on screen
// below the score row, and its tail always sits under the bubble, leaning toward the speaker.
export function bubble(g, text, x, y, thought = false) {
  if (x < -30 || x > W + 30 || y < -12 || y > H + 20) return; // the speaker is off screen
  g.font = '8px "Press Start 2P"'; g.textBaseline = 'top';
  const w = Math.ceil(g.measureText(text).width) + 8;
  const bx = clamp(Math.round(x - w / 2), 2, W - w - 2), by = clamp(Math.round(y - 18), 16, H - 22);
  const tx = clamp(Math.round(x), bx + 3, bx + w - 4), lean = Math.sign(Math.round(x) - tx);
  R(g, bx, by, w, 14, INK); R(g, bx + 1, by + 1, w - 2, 12, '#fff');
  if (thought) { R(g, tx - 1, by + 15, 3, 2, INK); R(g, tx + 1 + lean * 2, by + 18, 2, 2, INK); }
  else { R(g, tx - 1, by + 14, 3, 2, INK); R(g, tx + lean, by + 16, 2, 1, INK); R(g, tx, by + 13, 1, 2, '#fff'); }
  g.fillStyle = INK; g.fillText(text, bx + 4, by + 4);
}
// the action button's name: A on a phone, SPACE on a keyboard
export const touchUI = () => document.documentElement.classList.contains('coarse');
export const keyA = () => touchUI() ? 'A' : 'SPACE';
// on a keyboard, "press A" in hints and toasts becomes "press SPACE"
export const keyText = s => touchUI() ? s : s.replace(/\b(press|Press|then|tap|Tap) A\b/g, '$1 SPACE').replace(/\bA = /g, 'SPACE = ');
export function hudText(g, t, x, y, col) {
  g.font = '8px "Press Start 2P"'; g.textBaseline = 'top';
  g.fillStyle = INK; g.fillText(t, x + 1, y + 1); g.fillStyle = col; g.fillText(t, x, y);
}

// small pixel icons drawn in code (items, HUD, hats)
const IK = { X: INK, w: '#fff6dc', r: '#e8343c', R: '#a51c26', g: '#3f9b43', b: '#c98a45', B: '#8a5426', s: '#9fd8ff', S: '#5a6378', k: '#3a3a44', y: '#ffd23f', o: '#f2f2f2',
  G: '#c98a1e', p: '#ff9ec4', P: '#8a4fd0', u: '#3a6bd0', n: '#5c3a1e', c: '#ffe7b0', O: '#f28a2e', e: '#c8ccd6', l: '#9ad04a', t: '#3fb3a8', T: '#1f6f6a' };
export const ICON = {
  acorn: patSprite(['...X...', '..XnX..', '.XBBBX.', 'XBnBnBX', 'XXXXXXX', 'XyyyyGX', 'XywyyGX', '.XyyGX.', '..XGX..', '...X...'], IK),
  coin: patSprite(['.XXXXX.', 'XyyyyGX', 'XywyyGX', 'XyyGyGX', 'XyyyyGX', 'XGGGGGX', '.XXXXX.'], IK),
  fish: patSprite(['...XXXXX...X', '..XsssssX.XX', '.XksssssSXsX', 'XssssssssSX.', '.XsssssssXsX', '..XSSSSSX.XX', '...XXXXX...X'], IK),
  crate: patSprite(['XXXXXXXXX', 'XbbBbBbbX', 'XbXbbbXbX', 'XBbXbXbBX', 'XbbbXbbbX', 'XBbXbXbBX', 'XbXbbbXbX', 'XbbBbBbbX', 'XXXXXXXXX'], IK),
  pancake: patSprite(['..XXXXXXX..', '.XccccccbX.', 'XcccyyyccbX', 'XbccyyGcbbX', '.XBbbbbbBX.', '..XXXXXXX..'], IK),
  pan: patSprite(['X.......X......', 'XeeeeeeeX.XXXXX', 'XSSSSSSSXXnnnnX', '.XSSSSSX..XXXXX', '..XXXXX........'], IK), // Einav's frying pan from the side, handle to the right
  phone: patSprite(['XXXXX', 'XsssX', 'XswsX', 'XsssX', 'XsssX', 'XXXXX', 'XkokX', 'XXXXX'], IK),
  star: patSprite(['...X...', '..XyX..', 'XXXyXXX', 'XyyyyyX', '.XyyyX.', 'XyXXXyX', 'XX...XX'], IK),
  catpaw: patSprite(['.O.O.', 'O...O', '.OOO.', '.OOO.'], IK),
  sqpaw: patSprite(['n.n', '.n.'], IK),
  feather: patSprite(['...X', '..Xk', '.XkX', 'XkX.', 'kX..'], IK),
  hat_party: patSprite(['...y...', '...X...', '..XrX..', '..XyX..', '.XrrrX.', '.XyyyX.', 'XrrrrrX', 'XXXXXXX'], IK),
  bone: patSprite(['XX...XX', 'XwXXXwX', 'XwwwwwX', 'XwXXXwX', 'XX...XX'], IK),
  heart: patSprite(['.XX.XX.', 'XrrXrrX', 'XrrrrrX', '.XrrrX.', '..XrX..', '...X...'], IK),
  heartOff: patSprite(['.XX.XX.', 'XSSXSSX', 'XSSSSSX', '.XSSSX.', '..XSX..', '...X...'], IK),
  apple: patSprite(['....gX...', '...XgX...', '.XXXXXXX.', 'XrrrrrrRX', 'XrwrrrrRX', 'XrrrrrrRX', 'XrrrrrRRX', '.XrrrRRX.', '..XXXXX..'], IK),
  bread: patSprite(['..XXXXXX..', '.XbbbbbbX.', 'XbwbBbwbbX', 'XbbbbBbbbX', 'XBbbbbbbBX', '.XBBBBBBX.', '..XXXXXX..'], IK),
  magnifier: patSprite(['.XXXX....', 'XssssX...', 'XswssX...', 'XssssX...', 'XssssX...', '.XXXXBX..', '.....XBX.', '......XBX', '.......XX'], IK),
  ball: patSprite(['..XXXX..', '.XooooX.', 'XookkooX', 'XkokkokX', 'XkoooekX', 'XooooeeX', '.XokkeX.', '..XXXX..'], IK),
  ball2: patSprite(['..XXXX..', '.XokkeX.', 'XooooeeX', 'XkoooekX', 'XkokkokX', 'XookkooX', '.XooooX.', '..XXXX..'], IK), // the same ball upside down: swapping them makes it roll
  controller: patSprite(['.XXXXXXXXX.', 'XkkkkkkkkkX', 'XkSkkkkkykX', 'XSSSkkkgkrX', 'XkSkXXXkskX', '.XXX...XXX.'], IK),
  laptop: patSprite(['.XXXXXXX.', '.XsssssX.', '.XsssssX.', '.XXXXXXX.', 'XoooooooX', 'XXXXXXXXX'], IK),
  headphones: patSprite(['..XXXXX..', '.X.....X.', 'X.......X', 'X.......X', 'XkX...XkX', 'XkX...XkX', '.X.....X.'], IK),
  paw: patSprite(['.y.y.', 'y...y', '.yyy.', '.yyy.'], IK),
  // side things to find (extras.js): dig spots, July's stash, Eitan's nature notebook, errands
  mound: patSprite(['.....XoX.....', '....XXoXX....', '..XXbbbbbXX..', '.XbbBbbbBbbX.', 'XbBbbbBbbbBbX', '.XXXXXXXXXXX.'], IK),
  hole: patSprite(['..XXXXXXXXX..', '.XnnnnnnnnnX.', 'XbnnnnnnnnnbX', '.XXXXXXXXXXX.'], IK),
  duck: patSprite(['..XXX....', '.XyyyX...', '.XykyyXX.', '.XyyyyOOX', '..XyyyXX.', 'XXyyyyyX.', 'XyyyyyyyX', '.XyyyyyX.', '..XXXXX..'], IK),
  sock: patSprite(['XXXXX...', 'XrrrX...', 'XwwwX...', 'XrrrX...', 'XwwwXX..', 'XrrrrrXX', 'XwwwwwwX', '.XXXXXX.'], IK),
  tennis: patSprite(['.XXXX.', 'XlwllX', 'XwlllX', 'XlllwX', 'XllwlX', '.XXXX.'], IK),
  brick: patSprite(['..X...X..', '.XrX.XrX.', 'XXXXXXXXX', 'XrrrrrrRX', 'XrrrrrrRX', 'XXXXXXXXX'], IK),
  remote: patSprite(['XXXXX', 'XkrkX', 'XkkkX', 'XsksX', 'XkkkX', 'XsksX', 'XkkkX', 'XsksX', 'XXXXX'], IK),
  toycar: patSprite(['...XXXX...', '..XssrrX..', '.XrrrrrrX.', 'XrrrrrrrRX', 'XXkkXXkkXX', '..XX..XX..'], IK),
  dino: patSprite(['.....XXXX.', '....XgggkX', '....XggggX', '....XggXX.', '.XX.XgggX.', 'XggXggggX.', '.XgggggXX.', '..XgXgX...', '..XX.XX...'], IK),
  slipper: patSprite(['..XXXXX...', '.XpwwwpXX.', 'XppwwwpppX', 'XppppppppX', '.XXXXXXXX.'], IK),
  bigbone: patSprite(['.XX......XX.', 'XwwX....XwwX', 'XwwwXXXXwwwX', '.XwwwwwwwwX.', 'XwwwXXXXwwwX', 'XwwX....XwwX', '.XX......XX.'], IK),
  frisbee: patSprite(['..XXXXX..', '.XuuuuuX.', 'XuusssuuX', '.XuuuuuX.', '..XXXXX..'], IK),
  key: patSprite(['.XXX.....', 'XyyyXXXXX', 'XyXyyyyyX', 'XyyyXXyXX', '.XXX..X.X'], IK),
  ladybug: patSprite(['.XXX.', 'XrkrX', 'XkrkX', '.XXX.'], IK),
  snail: patSprite(['......X', '..XXX.X', '.XBbBXc', '.XbBbXc', 'XcccccX', '.XXXXX.'], IK),
  frog: patSprite(['.XX.XX.', 'XwkXwkX', 'XgggggX', 'XgllglX', 'XXgggXX', 'X.XXX.X'], IK),
  bee: patSprite(['..s.s..', '.XXXXX.', 'XykykyX', '.XXXXX.'], IK),
  ants: patSprite(['n.n..n.n..n.n', '.n....n....n.', 'n.n..n.n..n.n'], IK),
  spider: patSprite(['X.....X', '.X.k.X.', 'XXkkkXX', '.XkkkX.', 'X.X.X.X'], IK),
  dragonfly: patSprite(['....t....', 'ss..t..ss', '.sssTsss.', 'ss..t..ss', '....t....', '....t....'], IK),
  skater: patSprite(['X.....X', '.X...X.', '..kkk..', '.X...X.', 'X.....X'], IK),
  butterfly: patSprite(['XX.X.XX', 'XOXkXOX', 'XOOkOOX', '.XOkOX.', 'XOOkOOX', '.XX.XX.'], IK),
  beetle: patSprite(['X.XX.X', '.XkkX.', 'XPePPX', 'XPPePX', '.XPPX.', 'X.XX.X'], IK),
  caterpillar: patSprite(['.XXXXXXX.', 'XlglglgkX', '.XXXXXXX.'], IK),
  hedgehog: patSprite(['..XXXXX..', '.XBnBnBX.', 'XBnBnBnBX', 'XBnBnBccX', 'XnBnBcckX', '.XXXXXXX.'], IK),
  sheet: patSprite(['XXXXXXXX', 'XwwwwwkX', 'XeeeeekX', 'XwwkwkkX', 'XeekeeeX', 'XwkkwwwX', 'XekeeeeX', 'XwwwwwwX', 'XXXXXXXX'], IK),
  glasses: patSprite(['.XXX.XXX.', 'XswXXXssX', 'XssX.XssX', '.XXX.XXX.'], IK),
  owl: patSprite(['.X.....X.', '.XX...XX.', '.XBBBBBX.', 'XBwwBwwBX', 'XBwkBkwBX', 'XBBBOBBBX', 'XBcBBBcBX', 'XBccBccBX', 'XBBcccBBX', '.XBBBBBX.', '..O...O..'], IK),
};
// hats sit on top of the head (shades sit on the eyes); drawn mirrored when facing left
export const HAT = {
  party: ICON.hat_party,
  cap: patSprite(['..XXXXX....', '.XuuuuuX...', 'XuuwuuuuX..', 'XuuuuuuuXXX', 'XXXXXXXXXXX'], IK),
  shades: patSprite(['XXXXXXXXXXX', 'XkskXXXkskX', '.XXX...XXX.'], IK),
  flower: patSprite(['.p.y.p.y.p.', 'pyppypyppyp', '.g.g.g.g.g.'], IK),
  pirate: patSprite(['....XXXXX....', '..XXkkkkkXX..', '.XkkkkwkkkkX.', 'XkkkkwwwkkkkX', 'XXXXXXXXXXXXX'], IK),
  cowboy: patSprite(['....XXXXXXX....', '...XbbbbbbbX...', '...XbBBBBBbX...', 'XXXXbbbbbbbXXXX', 'XbbbbbbbbbbbbbX', '.XXXXXXXXXXXXX.'], IK),
  bunny: patSprite(['.XX...XX.', 'XwpX.XpwX', 'XwpX.XpwX', 'XwpX.XpwX', '.XwX.XwX.', '.XwX.XwX.', '..X...X..'], IK),
  tophat: patSprite(['.XXXXXXX.', '.XkkkkkX.', '.XkkkkkX.', '.XkkkkkX.', '.XrrrrrX.', 'XXXXXXXXX'], IK),
  crown: patSprite(['X..X.X..X', 'XyXyXyXyX', 'XyyyyyyyX', 'XyuyryuyX', 'XGGGGGGGX', 'XXXXXXXXX'], IK),
  viking: patSprite(['X...........X', 'Xw.........wX', '.XwXXXXXXXwX.', '..XeeeeeeeX..', '.XeeeeeeeeeX.', '.XbbbbbbbbbX.', '.XXXXXXXXXXX.'], IK),
  acorn: patSprite(['....X....', '...XnX...', '.XXyyyXX.', 'XyGyGyGyX', 'XGyGyGyGX', 'XXXXXXXXX'], IK),
};
export const ITEMS = {
  apple: { name: 'Apple', icon: 'apple', text: 'Shiny and red. Fell off the tree when Barak kicked it. Somebody hungry might want it.' },
  bread: { name: 'Apple bread', icon: 'bread', text: 'A warm loaf from the baker. Smells amazing. Geese love bread.' },
  magnifier: { name: "Eitan's magnifying glass", icon: 'magnifier', text: 'Eitan will want this back. He gets twitchy without it.' },
  coin: { name: 'Shiny coin', icon: 'coin', text: 'A thank-you from the fruit seller. Exactly enough for one fresh fish.' },
  fish: { name: 'Fresh fish', icon: 'fish', text: 'Smells like the canal. Cats go crazy for it.' },
  controller: { name: "Einav's game controller", icon: 'controller', text: 'Level 99 is waiting. Einav checks it is still there every few minutes.' },
  headphones: { name: "Erez's headphones", icon: 'headphones', text: 'Slightly crow-scented. Erez does not care.' },
  laptop: { name: "Hadar's laptop", icon: 'laptop', text: 'Survived a squirrel, a robot and a crow. Still has 12% battery.' },
  glasses: { name: "The neighbour's reading glasses", icon: 'glasses', text: 'Found in her garden. Only a magnifying glass could spot them.' },
};
