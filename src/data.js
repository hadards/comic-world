// Static game data: who's who, portraits for the dialogue box, and the areas (ground art, props, walls, exits).
// World coordinates are game pixels; every area is 768 x 512. A prop's (x, y) is the middle of its base.

export const CHARS = {
  barak: { name: 'Barak', power: 'kick', powerName: 'KICK' },
  eitan: { name: 'Eitan', power: 'lens', powerName: 'LOOK' },
  einav: { name: 'Einav' }, hadar: { name: 'Hadar' }, erez: { name: 'Erez' },
};

// dialogue portraits: the family's own drawings, cropped to the face; NPCs use their pixel sprite
export const SPEAKERS = {
  barak: { name: 'BARAK', img: 'assets/portraits/barak_front.webp', size: '150%', pos: '50% 4%' },
  eitan: { name: 'EITAN', img: 'assets/portraits/eitan_front.webp', size: '190%', pos: '50% 2%' },
  einav: { name: 'EINAV', img: 'assets/portraits/einav_front.webp', size: '200%', pos: '48% 3%' },
  hadar: { name: 'HADAR', img: 'assets/portraits/hadar_front.webp', size: '190%', pos: '50% 3%' },
  erez: { name: 'EREZ', img: 'assets/portraits/erez_front.webp', size: '150%', pos: '50% 6%' },
  july: { name: 'JULY (thinking)', img: 'assets/portraits/july_front.webp', size: '130%', pos: '50% 10%', thought: true },
  grandma: { name: 'THE NEIGHBOUR', img: 'assets/portraits/walker3_front.webp', size: '210%', pos: '30% 3%' },
  baker: { name: 'THE BAKER', img: 'assets/sprites/npc/baker.png', size: '90% auto', pos: '50% 20%', px: true },
  goose: { name: 'THE GOOSE', img: 'assets/sprites/npc/goose_sit.png', size: '80% auto', pos: '50% 50%', px: true },
};

// collision footprint per prop: half-width and depth of the solid base
export const FOOT = {
  oak: [7, 4], birch: [4, 3], bush: [13, 5], bench: [14, 4], lamp: [2, 2], bike: [14, 3], bin: [5, 3], sign: [3, 2],
  car: [23, 8], bins: [12, 4], planter: [9, 4], gnome: [3, 2], bike_rack: [15, 3], apple_tree: [7, 4], bakery_cart: [21, 6],
};
export const TALL = new Set(['oak', 'birch', 'apple_tree']); // see-through when someone walks behind

const dividers = [88, 182, 280, 375, 472, 568, 662].map(x => [x, 138, x + 16, 176]);

export const AREAS = {
  home: {
    name: 'Home Street', ground: 'home', grade: 'rgba(255,225,165,.32)', rays: 0.05,
    start: { x: 336, y: 186 },
    walls: [
      [0, 0, 768, 140], ...dividers,
      [37, 363, 162, 371], [198, 363, 318, 371], [37, 363, 45, 492], [310, 363, 318, 492], [37, 484, 318, 492], // neighbour's fence
      [342, 365, 360, 512], [342, 365, 768, 380], [360, 380, 768, 512], // hedge and the lawn behind it
    ],
    props: [['home/car', 590, 326], ['home/bins', 140, 174], ['home/planter', 250, 174], ['home/gnome', 84, 424], ['home/bike_rack', 640, 208],
      ['park/lamp', 212, 210], ['park/lamp', 520, 210], ['park/birch', 288, 474], ['home/planter', 470, 174]],
    treats: [[60, 192], [230, 226], [420, 228], [700, 192], [120, 352], [262, 440], [740, 352]],
    exits: [{ id: 'park', rect: [756, 172, 768, 262], to: 'park', at: { x: 18, y: 264, dir: 'right' } }],
  },
  park: {
    name: 'The Park', ground: 'park', grade: 'rgba(255,170,90,.48)', rays: 0.08,
    start: { x: 18, y: 264 },
    walls: [[40, 194, 241, 234], [469, 297, 701, 335]], // flower beds
    pond: { x: 170, y: 124, rx: 100, ry: 60 }, fountain: { x: 384, y: 290 },
    props: [['park/oak', 60, 340], ['park/birch', 118, 432], ['park/oak', 560, 112], ['home/apple_tree', 646, 196], ['park/oak', 730, 104], ['park/oak', 612, 446],
      ['park/birch', 742, 404], ['park/birch', 300, 84], ['park/oak', 490, 456], ['park/oak', 258, 446],
      ['park/bush', 30, 160], ['park/bush', 340, 184], ['park/bush', 700, 252], ['park/bush', 180, 330], ['park/bush', 150, 470],
      ['park/bench', 328, 243], ['home/bakery_cart', 456, 244], ['park/lamp', 350, 234], ['park/lamp', 418, 234], ['park/lamp', 350, 306], ['park/lamp', 418, 306],
      ['park/bike', 540, 243], ['park/bin', 300, 243], ['park/sign', 424, 62], ['park/fountain', 384, 290]],
    treats: [[120, 262], [260, 300], [520, 272], [600, 262], [700, 444], [460, 130], [640, 286], [300, 204], [90, 250], [560, 200], [230, 470], [720, 150]],
    secrets: [[600, 60], [96, 474], [724, 476]], // only visible through Eitan's magnifier
    exits: [
      { id: 'home', rect: [0, 246, 8, 282], to: 'home', at: { x: 748, y: 196, dir: 'left' } },
      { id: 'market', rect: [364, 0, 404, 28], to: 'market' },
      { id: 'canals', rect: [364, 492, 404, 512], to: 'canals' },
    ],
  },
};

export const PLACES = [ // the town map
  { id: 'home', name: 'Home Street', x: 160, y: 104 },
  { id: 'park', name: 'The Park', x: 52, y: 96 },
  { id: 'market', name: 'The Market', x: 270, y: 92, lock: 'Coming soon' },
  { id: 'canals', name: 'The Canals', x: 262, y: 178, lock: 'Coming soon' },
  { id: 'campus', name: 'Tech Campus', x: 160, y: 30, lock: 'Coming soon' },
  { id: 'oak', name: 'The Big Oak', x: 60, y: 168, lock: 'Coming soon' },
];

// The opening comic: 4 painted panels. Coordinates are fractions of the panel image (x, y from the top left).
// Beat types: caption, speech, shout, whisper, thought (July only), sfx. tail = the point the bubble aims at.
// who = the speaker's name, shown when an upright phone stacks the bubbles under the picture.
export const HEIST = [
  { img: 'assets/scenes/heist1.webp', from: 'scale(1.12) translate(0, 0)', to: 'scale(1) translate(0, -3%)', beats: [
    { type: 'caption', text: 'Saturday morning.', x: 0.12, y: 0.06 },
    { who: 'Einav', type: 'speech', text: 'Pancakes in five minutes! And NOBODY touches my game controller.', x: 0.18, y: 0.16, tail: [0.17, 0.27] },
    { who: 'Hadar', type: 'speech', text: 'Relax. Nobody wants your controller.', x: 0.42, y: 0.27, tail: [0.37, 0.4] },
    { who: 'Eitan', type: 'speech', text: 'Fun fact: this pancake has 212 bubbles.', x: 0.62, y: 0.13, tail: [0.55, 0.32] },
    { who: 'Barak', type: 'speech', text: "I'm going out to play football!", x: 0.84, y: 0.17, tail: [0.85, 0.38] }] },
  { img: 'assets/scenes/heist2.webp', from: 'scale(1) translate(0, 0)', to: 'scale(1.1) translate(-2%, 0)', beats: [
    { type: 'caption', text: 'But someone else was hungry too...', x: 0.8, y: 0.07 },
    { who: 'The Squirrel', type: 'whisper', text: 'Heh heh. Shiny things.', x: 0.17, y: 0.48, tail: [0.33, 0.24] },
    { who: 'July', type: 'thought', text: '...Squirrel.', x: 0.76, y: 0.36, tail: [0.58, 0.55] }] },
  { img: 'assets/scenes/heist3.webp', shake: true, from: 'scale(1.1) translate(-3%, 0)', to: 'scale(1) translate(0, -2%)', beats: [
    { type: 'sfx', text: 'YOINK!', x: 0.64, y: 0.47, rot: -10 },
    { who: 'Einav', type: 'shout', text: 'MY CONTROLLER!', x: 0.13, y: 0.11, tail: [0.15, 0.27] },
    { who: 'Hadar', type: 'shout', text: 'MY. LAPTOP.', x: 0.34, y: 0.17, tail: [0.36, 0.38] },
    { who: 'Eitan', type: 'shout', text: 'My magnifying glass!', x: 0.55, y: 0.1, tail: [0.52, 0.32] },
    { who: 'Erez', type: 'shout', text: 'My headphones!!', x: 0.8, y: 0.15, tail: [0.73, 0.36] }] },
  { img: 'assets/scenes/heist4.webp', from: 'scale(1.1) translate(0, 0)', to: 'scale(1) translate(0, -4%)', beats: [
    { type: 'sfx', text: 'ZOOM!', x: 0.44, y: 0.5, rot: -6 },
    { who: 'July', type: 'thought', text: 'Squirrel. Mine.', x: 0.62, y: 0.3, tail: [0.66, 0.57] },
    { who: 'Barak', type: 'speech', text: 'Uh... I might have left the gate open.', x: 0.4, y: 0.13, tail: [0.22, 0.27] },
    { type: 'caption', text: 'EINAV, from the kitchen: "Everybody split up! Barak, follow July!"', x: 0.8, y: 0.1 }] },
];
