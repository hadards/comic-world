// Static game data: who's who, portraits for the dialogue box, the areas (ground art, props, walls, water, exits),
// the collectibles, stickers and hats, and the comic scenes.
// World coordinates are game pixels; every area is 768 x 512. A prop's (x, y) is the middle of its base.

export const CHARS = {
  barak: { name: 'Barak', power: 'kick', powerName: 'KICK' },
  eitan: { name: 'Eitan', power: 'lens', powerName: 'LOOK' },
  einav: { name: 'Einav', power: 'snack', powerName: 'PANCAKE' },
  erez: { name: 'Erez', power: 'build', powerName: 'BUILD' },
  hadar: { name: 'Hadar', power: 'hack', powerName: 'HACK' },
};

// dialogue portraits: square face crops made by tools/make-faces.py (the family's drawings, NPC pixel sprites)
const face = (name, file, more) => ({ name, img: 'assets/portraits/faces/' + file, ...more });
const npcFace = (name, file) => face(name, file + '.png', { px: true });
const animal = npcFace;
export const SPEAKERS = {
  barak: face('BARAK', 'barak.webp'),
  eitan: face('EITAN', 'eitan.webp'),
  einav: face('EINAV', 'einav.webp'),
  hadar: face('HADAR', 'hadar.webp'),
  erez: face('EREZ', 'erez.webp'),
  july: face('JULY (thinking)', 'july.webp', { thought: true }),
  grandma: face('THE NEIGHBOUR', 'grandma.webp'),
  baker: npcFace('THE BAKER', 'baker'),
  goose: animal('THE GOOSE', 'goose_sit'),
  fruit: npcFace('THE FRUIT SELLER', 'fruit'),
  cheese: npcFace('THE CHEESE SELLER', 'cheese'),
  fish: npcFace('THE FISH SELLER', 'fish'),
  hats: npcFace('THE HAT SELLER', 'hats'),
  waffle: npcFace('THE WAFFLE BAKER', 'waffle'),
  musician: npcFace('THE MUSICIAN', 'musician'),
  cat: animal('THE CAT', 'cat_sit'),
  pigeon: animal('THE PIGEONS', 'pigeon'),
  duck: animal('MOTHER DUCK', 'duck'),
  crow: animal('THE CROW', 'crow_perch'),
  robot: animal('DELIVERY ROBOT', 'robot'),
  squirrel: animal('THE SQUIRREL', 'squirrel_big'),
  babies: animal('BABY SQUIRRELS', 'babies'),
};

// collision footprint per prop: half-width and depth of the solid base (props not listed have none)
export const FOOT = {
  oak: [7, 4], birch: [4, 3], bush: [13, 5], bench: [14, 4], lamp: [2, 2], bike: [14, 3], bin: [5, 3], sign: [3, 2],
  car: [23, 8], bins: [12, 4], planter: [9, 4], gnome: [3, 2], bike_rack: [15, 3], apple_tree: [7, 4], bakery_cart: [21, 6],
  fruit_stall: [33, 10], cheese_stall: [33, 10], fish_stall: [33, 10], flower_stall: [33, 10], hat_stall: [33, 10], waffle_stall: [33, 10],
  clock: [4, 3], crates: [17, 6], barrel: [7, 4], handcart: [16, 5], flowers: [11, 4], trash: [10, 4],
  houseboat: [46, 10], bikes: [22, 3], flowerbox: [11, 3], bollard: [3, 2], canal_bench: [14, 4], canal_lamp: [2, 2],
  screen: [16, 4], scooters: [15, 3], solar_tree: [5, 4], tech_bench: [15, 4], tech_planter: [10, 4], dock: [11, 4], control_box: [5, 3], keypad: [3, 2],
  big_oak: [30, 14], stump: [12, 5], rock: [12, 5], sprinkler_box: [5, 3],
};
export const TALL = new Set(['oak', 'birch', 'apple_tree', 'big_oak', 'solar_tree', 'houseboat']); // see-through when someone walks behind

const dividers = [88, 182, 280, 375, 472, 568, 662].map(x => [x, 138, x + 16, 176]);

// water: blocked unless inside an island (bridges, jetties) or a gap that Erez has bridged with a crate
// lanes: bicycles ride along y at speed v (negative = to the left)
// acorns: [x, y, how] where how is '' (in plain sight), 'look' (only through Eitan's magnifier) or a story flag that reveals it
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
    lanes: [{ y: 236, v: 115 }, { y: 226, v: -115 }],
    treats: [[60, 192], [230, 226], [420, 228], [700, 192], [120, 352], [262, 440], [740, 352]],
    acorns: [[604, 312, ''], [70, 470, ''], [742, 196, 'look']],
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
    acorns: [[292, 122, ''], [460, 230, ''], [720, 300, 'look']],
    exits: [
      { id: 'home', rect: [0, 246, 8, 282], to: 'home', at: { x: 748, y: 196, dir: 'left' } },
      { id: 'market', rect: [364, 0, 404, 28], to: 'market' },
      { id: 'oak', rect: [364, 496, 404, 512], to: 'oak', at: { x: 384, y: 42, dir: 'down' } },
    ],
  },
  market: {
    name: 'The Market', ground: 'market', grade: 'rgba(255,236,190,.3)', rays: 0.05,
    start: { x: 384, y: 490, dir: 'up' },
    walls: [[0, 0, 690, 150], [740, 0, 768, 150], [690, 0, 740, 40], [0, 150, 14, 436], [754, 150, 768, 226], [754, 294, 768, 436]],
    props: [['market/fruit_stall', 140, 200], ['market/cheese_stall', 290, 200], ['market/fish_stall', 520, 200], ['market/flower_stall', 630, 200],
      ['market/hat_stall', 140, 380], ['market/waffle_stall', 290, 380], ['market/clock', 384, 262],
      ['market/barrel', 34, 182], ['market/barrel', 40, 420], ['market/handcart', 700, 420], ['market/flowers', 596, 384], ['market/trash', 716, 52]],
    lanes: [{ y: 452, v: 105 }, { y: 464, v: -105 }],
    treats: [[60, 236], [214, 252], [352, 302], [460, 252], [606, 252], [722, 262], [60, 330], [232, 332], [452, 334], [656, 344], [90, 470], [300, 490], [520, 490], [700, 490]],
    secrets: [[28, 196], [740, 330], [384, 502]],
    acorns: [[715, 70, ''], [200, 246, ''], [520, 398, 'cratesKicked']],
    exits: [
      { id: 'park', rect: [364, 500, 404, 512], to: 'park', at: { x: 384, y: 42, dir: 'down' } },
      { id: 'canals', rect: [756, 226, 768, 294], to: 'canals', at: { x: 24, y: 122, dir: 'right' } },
    ],
  },
  canals: {
    name: 'The Canals', ground: 'canals', grade: 'rgba(255,190,120,.38)', rays: 0.07,
    start: { x: 24, y: 122, dir: 'right' },
    walls: [[0, 0, 768, 110]],
    water: [[0, 204, 768, 302], [440, 404, 768, 512]],
    islands: [[110, 196, 160, 310], [378, 234, 422, 272], [500, 398, 540, 426], [500, 446, 540, 502]],
    gaps: [[386, 268, 414, 306], [500, 424, 540, 448]], // 0: to the tiny island, 1: the broken jetty
    props: [['canals/houseboat', 640, 494], ['canals/bikes', 236, 124], ['canals/flowerbox', 600, 118], ['canals/flowerbox', 420, 118],
      ['canals/canal_lamp', 250, 316], ['canals/canal_lamp', 560, 316], ['canals/canal_bench', 330, 330], ['canals/canal_bench', 700, 330],
      ['canals/bollard', 200, 312], ['canals/bollard', 470, 312], ['canals/rowboat', 260, 270], ['park/oak', 60, 470], ['park/birch', 200, 498], ['park/bush', 300, 430]],
    lanes: [{ y: 150, v: 110 }, { y: 166, v: -110 }],
    treats: [[40, 122], [180, 124], [330, 122], [480, 124], [640, 122], [740, 122], [90, 176], [420, 178], [600, 178], [60, 332], [220, 372], [470, 352], [700, 362], [300, 476]],
    secrets: [[24, 318], [440, 384], [250, 504]],
    acorns: [[400, 252, ''], [742, 318, ''], [40, 490, 'look']],
    exits: [
      { id: 'market', rect: [0, 110, 8, 190], to: 'market', at: { x: 740, y: 260, dir: 'left' } },
      { id: 'campus', rect: [364, 500, 404, 512], to: 'campus', at: { x: 384, y: 36, dir: 'down' } },
    ],
  },
  campus: {
    name: 'Tech Campus', ground: 'campus', grade: 'rgba(255,150,70,.46)', rays: 0.11,
    start: { x: 384, y: 36, dir: 'down' },
    walls: [[60, 60, 240, 110], [528, 60, 708, 110], [0, 200, 360, 214], [408, 200, 768, 214], [312, 300, 456, 400]],
    props: [['campus/screen', 150, 190], ['campus/scooters', 620, 186], ['campus/tech_bench', 520, 150], ['campus/solar_tree', 720, 170],
      ['campus/tech_planter', 300, 150], ['campus/tech_planter', 468, 150], ['campus/keypad', 422, 214], ['campus/dock', 384, 470]],
    treats: [[100, 40], [290, 44], [480, 44], [680, 40], [60, 160], [260, 176], [520, 176], [724, 130], [60, 252], [230, 254], [520, 254], [730, 252], [384, 440], [600, 492]],
    secrets: [[20, 190], [748, 236], [384, 504]],
    acorns: [[740, 30, ''], [40, 488, ''], [724, 488, 'look']],
    exits: [{ id: 'canals', rect: [364, 0, 404, 24], to: 'canals', at: { x: 384, y: 488, dir: 'up' } }],
  },
  oak: {
    name: 'The Big Oak', ground: 'oak', grade: 'rgba(255,100,130,.42)', rays: 0.13,
    start: { x: 384, y: 42, dir: 'down' },
    walls: [[0, 0, 364, 30], [404, 0, 768, 30]],
    water: [[90, 30, 136, 512]],
    gaps: [[90, 356, 136, 396]], // the narrow bit of the creek
    props: [['oak/big_oak', 384, 330], ['oak/stump', 250, 420], ['oak/mushrooms', 520, 440], ['oak/rock', 680, 200], ['oak/fern', 600, 480],
      ['oak/sprinkler_box', 660, 420], ['oak/fern', 210, 190], ['park/bush', 720, 320], ['oak/rock', 40, 200], ['park/bush', 30, 470]],
    treats: [[300, 80], [470, 90], [250, 200], [520, 200], [640, 300], [200, 330], [600, 470], [420, 486]],
    exits: [{ id: 'park', rect: [364, 0, 404, 24], to: 'park', at: { x: 384, y: 466, dir: 'up' } }],
  },
};

export const PLACES = [ // the town map (assets/map/town.webp), in map pixels: 384 x 256
  { id: 'home', name: 'Home Street', x: 64, y: 128 },
  { id: 'park', name: 'The Park', x: 142, y: 136 },
  { id: 'market', name: 'The Market', x: 171, y: 52 },
  { id: 'canals', name: 'The Canals', x: 300, y: 64 },
  { id: 'campus', name: 'Tech Campus', x: 310, y: 188 },
  { id: 'oak', name: 'The Big Oak', x: 171, y: 214 },
];
// the painted paths between the places, for July's paw prints from you to the story
export const ROADS = [
  { a: 'home', b: 'park', pts: [[98, 153], [160, 153]] },
  { a: 'park', b: 'market', pts: [[171, 144], [171, 92]] },
  { a: 'market', b: 'canals', pts: [[222, 50], [240, 47], [288, 45]] }, // then along the quay
  { a: 'canals', b: 'campus', pts: [[295, 100], [295, 150]] },
  { a: 'park', b: 'oak', pts: [[171, 162], [171, 192]] },
];

// the sticker album: earned by helping people and by little achievements
export const STICKERS = [
  { id: 'neighbour', name: 'Good neighbour', text: "Freed the neighbour's dog.", src: 'sprites/npc/grandma_dog' },
  { id: 'ringring', name: 'Ring ring!', text: 'Got bumped by a bike. Oops.', src: 'sprites/npc/cyclist_a' },
  { id: 'apple', name: 'Apple drop', text: 'Kicked an apple off the tree.', ic: 'apple' },
  { id: 'goose', name: 'Goose whisperer', text: 'Fed the goose.', src: 'sprites/npc/goose_sit' },
  { id: 'badidea', name: 'Bad idea', text: 'Kicked a ball at the goose.', src: 'sprites/npc/goose_walk' },
  { id: 'detective', name: 'Detective', text: 'Found paw prints with the magnifier.', ic: 'magnifier' },
  { id: 'appleRescue', name: 'Apple rescue', text: 'Found all six runaway apples.', src: 'sprites/npc/fruit' },
  { id: 'pigeons', name: 'Pigeon party', text: 'Fed the pigeons a pancake.', src: 'sprites/npc/pigeon' },
  { id: 'cat', name: 'Cat person', text: 'Got the cat off the awning.', src: 'sprites/npc/cat_sit' },
  { id: 'bell', name: 'Bell ringer', text: 'Rang the market clock.', src: 'props/market/clock' },
  { id: 'shopper', name: 'Fashion icon', text: 'Bought a hat.', ic: 'hat_party' },
  { id: 'music', name: 'Music lover', text: 'Paid the musician a bone.', src: 'sprites/npc/musician' },
  { id: 'ducks', name: 'Duck parade', text: 'Fed the duck family.', src: 'sprites/npc/duck' },
  { id: 'builder', name: 'Master builder', text: 'Built a crate bridge.', ic: 'crate' },
  { id: 'island', name: 'Castaway', text: 'Stood on the tiny island.', src: 'props/canals/rowboat' },
  { id: 'hacker', name: 'Hacker', text: 'Opened the campus gate.', ic: 'phone' },
  { id: 'drysocks', name: 'Dry socks', text: 'Switched off the sprinklers.', src: 'props/campus/control_box' },
  { id: 'robot', name: 'Robot stopper', text: 'Stopped the delivery robot.', src: 'sprites/npc/robot' },
  { id: 'crowbuster', name: 'Crow buster', text: 'Chased the Crow away for good.', src: 'sprites/npc/crow_fly' },
  { id: 'striker', name: 'Striker', text: 'Scored 3 goals past the pigeon keeper.', ic: 'ball' },
  { id: 'stash', name: 'Buried treasure', text: "Dug up all of July's stash.", ic: 'bigbone' },
  { id: 'naturalist', name: 'Nature buff', text: "Filled Eitan's nature notebook.", ic: 'butterfly' },
  { id: 'encore', name: 'Encore!', text: "Found the musician's sheet music.", ic: 'sheet' },
  { id: 'glasses', name: 'Biscuit time', text: "Found the neighbour's reading glasses.", ic: 'glasses' },
  { id: 'duckling', name: 'Hide and seek', text: 'Found the duckling hiding behind a bush.', src: 'sprites/npc/duckling' },
  { id: 'fountain', name: 'Water show', text: 'Hacked the park fountain.', src: 'props/park/fountain' },
  { id: 'screen', name: 'Big screen', text: 'Put the family on the campus screen.', src: 'props/campus/screen' },
  { id: 'owl', name: 'Night owl', text: 'Met the owl in the park at night.', ic: 'owl' },
  { id: 'acorns5', name: 'Acorn hunter', text: 'Found 5 golden acorns.', ic: 'acorn' },
  { id: 'acorns15', name: 'Golden squirrel', text: 'Found all 15 golden acorns.', src: 'sprites/npc/squirrel_big' },
  { id: 'bones', name: 'Good girl!', text: 'Picked up 50 bones.', ic: 'bone' },
  { id: 'secrets', name: 'Sharp eyes', text: 'Found 6 secret bones.', ic: 'paw' },
  { id: 'team', name: 'Full house', text: 'All five in the team.', ic: 'heart' },
  { id: 'theend', name: 'Happy ending', text: 'Finished the game.', ic: 'star' },
];

// hats: bought with bones at the market hat stall (price 0 = a reward, not for sale)
export const HATS = [
  { id: 'party', name: 'Party hat', price: 5 }, { id: 'cap', name: 'Baseball cap', price: 5 },
  { id: 'shades', name: 'Sunglasses', price: 8 }, { id: 'flower', name: 'Flower crown', price: 8 },
  { id: 'pirate', name: 'Pirate hat', price: 10 }, { id: 'cowboy', name: 'Cowboy hat', price: 10 },
  { id: 'bunny', name: 'Bunny ears', price: 12 }, { id: 'tophat', name: 'Top hat', price: 12 },
  { id: 'crown', name: 'Crown', price: 15 }, { id: 'viking', name: 'Viking helmet', price: 15 },
  { id: 'acorn', name: 'Golden acorn hat', price: 0, how: 'Find 10 golden acorns.' },
];

// side things to find, not part of the plot (extras.js)
// July's stash: things July buried around town, under a dirt pile on grass or a leaf pile ('leaves') on stones.
// mine = what the owner says when they dig up their own thing
export const STASH = [
  { id: 'sock', area: 'home', x: 130, y: 410, name: "Hadar's sock", text: 'Missing since spring. July looks very innocent.', owner: 'hadar', mine: 'My sock! I KNEW it was July.' },
  { id: 'duck', area: 'home', x: 330, y: 162, name: 'Squeaky duck', text: 'It squeaks when you step on it. Mostly at night.' },
  { id: 'tennis', area: 'park', x: 740, y: 192, name: 'Tennis ball', text: 'Extremely slobbery. Still bouncy.' },
  { id: 'frisbee', area: 'park', x: 196, y: 392, name: 'Frisbee', text: 'Bite marks all the way around.' },
  { id: 'remote', area: 'market', x: 60, y: 404, pile: 'leaves', name: 'TV remote', text: 'The whole family searched the sofa for a week.' },
  { id: 'pancake', area: 'market', x: 690, y: 300, pile: 'leaves', name: 'Very old pancake', text: "One of Einav's. Vintage.", owner: 'einav', mine: 'One of my pancakes! July was saving it. Respect.' },
  { id: 'key', area: 'canals', x: 130, y: 470, name: 'Spare key', text: 'So THAT is where it went.' },
  { id: 'toycar', area: 'canals', x: 420, y: 480, name: "Barak's toy car", text: 'Still goes vroom. Slightly chewed.', owner: 'barak', mine: 'My toy car! I looked EVERYWHERE.' },
  { id: 'brick', area: 'campus', x: 130, y: 360, name: "Erez's building brick", text: 'The one piece missing from his best build.', owner: 'erez', mine: 'My missing brick! Now I can finish my build.' },
  { id: 'dino', area: 'campus', x: 640, y: 360, name: "Eitan's toy dinosaur", text: 'A T-rex. Scientifically accurate, says Eitan. Ish.', owner: 'eitan', mine: 'My T-rex! It survived. Like a true dinosaur.' },
  { id: 'bigbone', area: 'oak', x: 560, y: 130, name: 'The Legendary Bone', text: 'Bigger than July. Nobody knows where she got it.' },
  { id: 'slipper', area: 'oak', x: 690, y: 470, pile: 'leaves', name: 'One slipper', text: 'Nobody admits it is theirs.' },
];
// Eitan's nature notebook: critters that only show up under the magnifier. fly / crawl / hop = how they move
export const CRITTERS = [
  { id: 'ladybug', area: 'home', x: 230, y: 432, crawl: true, name: 'Ladybug', fact: 'A ladybug can eat up to fifty tiny bugs in one day.' },
  { id: 'snail', area: 'home', x: 530, y: 164, crawl: true, name: 'Snail', fact: 'A snail has thousands of tiny teeth on its tongue.' },
  { id: 'frog', area: 'park', x: 276, y: 168, hop: true, name: 'Frog', fact: 'Frogs drink water through their skin. No cup needed.' },
  { id: 'bee', area: 'park', x: 560, y: 288, fly: true, name: 'Bee', fact: 'Bees dance to tell each other where the best flowers are.' },
  { id: 'ants', area: 'market', x: 350, y: 402, crawl: true, name: 'Ants', fact: 'An ant can carry ten times its own weight. Some can carry even more!' },
  { id: 'spider', area: 'market', x: 26, y: 290, name: 'Spider', fact: 'For its weight, spider silk is stronger than steel.' },
  { id: 'dragonfly', area: 'canals', x: 640, y: 300, fly: true, name: 'Dragonfly', fact: 'Dragonflies were flying around before the dinosaurs!' },
  { id: 'skater', area: 'canals', x: 300, y: 298, crawl: true, name: 'Pond skater', fact: 'Pond skaters walk on water. Their hairy feet never sink.' },
  { id: 'butterfly', area: 'campus', x: 150, y: 122, fly: true, name: 'Butterfly', fact: 'Butterflies taste with their feet.' },
  { id: 'beetle', area: 'campus', x: 600, y: 400, crawl: true, name: 'Beetle', fact: 'There are more kinds of beetles than any other animal on Earth.' },
  { id: 'caterpillar', area: 'oak', x: 250, y: 428, crawl: true, name: 'Caterpillar', fact: 'Inside its chrysalis a caterpillar turns to goo, then into a butterfly.' },
  { id: 'hedgehog', area: 'oak', x: 600, y: 474, name: 'Hedgehog', fact: 'A hedgehog has about five thousand spines.' },
];

// The comic scenes: painted panels. Coordinates are fractions of the panel image (x, y from the top left).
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
export const CROW1 = [ // the canals: the Crow robs the robber
  { img: 'assets/scenes/crow1.webp', shake: true, from: 'scale(1.12) translate(0, 0)', to: 'scale(1) translate(0, -3%)', beats: [
    { type: 'caption', text: 'Meanwhile, at the canals...', x: 0.16, y: 0.06 },
    { type: 'sfx', text: 'CAW!', x: 0.42, y: 0.3, rot: -8 },
    { who: 'The Squirrel', type: 'shout', text: 'HEY! Those are MY stolen headphones!', x: 0.2, y: 0.2, tail: [0.29, 0.4] },
    { who: 'Erez', type: 'shout', text: 'Those are MY headphones!!', x: 0.84, y: 0.09, tail: [0.89, 0.43] },
    { who: 'July', type: 'thought', text: 'A thief robbing a thief. Interesting.', x: 0.46, y: 0.74, tail: [0.25, 0.66] }] },
];
export const CROW2 = [ // the campus: the Crow snatches the laptop
  { img: 'assets/scenes/crow2.webp', shake: true, from: 'scale(1.1) translate(-2%, 0)', to: 'scale(1) translate(0, -3%)', beats: [
    { type: 'sfx', text: 'CAW!', x: 0.66, y: 0.12, rot: -8 },
    { who: 'Hadar', type: 'shout', text: 'ARE. YOU. KIDDING. ME.', x: 0.46, y: 0.14, tail: [0.49, 0.42] },
    { who: 'Einav', type: 'shout', text: 'It took the laptop!', x: 0.18, y: 0.12, tail: [0.22, 0.34] },
    { who: 'July', type: 'thought', text: 'Sunset. Showdown.', x: 0.9, y: 0.47, tail: [0.79, 0.68] }] },
];
export const REVEAL = [ // the Big Oak: the Squirrel has babies
  { img: 'assets/scenes/reveal.webp', from: 'scale(1.12) translate(-3%, 0)', to: 'scale(1) translate(0, -3%)', beats: [
    { type: 'caption', text: 'At the Big Oak, at sunset...', x: 0.17, y: 0.2 },
    { type: 'sfx', text: 'squeak!', x: 0.74, y: 0.2, rot: 6 },
    { who: 'Eitan', type: 'speech', text: "Baby squirrels! It wasn't stealing for itself...", x: 0.3, y: 0.18, tail: [0.18, 0.32] },
    { who: 'Barak', type: 'speech', text: 'And the crow keeps robbing them!', x: 0.38, y: 0.5, tail: [0.27, 0.56] },
    { who: 'July', type: 'thought', text: '...Oh.', x: 0.6, y: 0.66, tail: [0.46, 0.7] }] },
];
export const ENDING = [
  { img: 'assets/scenes/end1.webp', from: 'scale(1.1) translate(-3%, 0)', to: 'scale(1) translate(0, -4%)', beats: [
    { type: 'caption', text: 'The Squirrel had one last thing to give...', x: 0.5, y: 0.07 },
    { who: 'Hadar', type: 'speech', text: "Okay. That's actually adorable.", x: 0.6, y: 0.22, tail: [0.37, 0.3] },
    { who: 'July', type: 'thought', text: '...Fine. You can keep the acorns.', x: 0.85, y: 0.55, tail: [0.69, 0.77] }] },
  { img: 'assets/scenes/end2.webp', from: 'scale(1.12) translate(0, 0)', to: 'scale(1) translate(0, -3%)', beats: [
    { type: 'caption', text: 'And so the Saturday pancakes happened after all.', x: 0.2, y: 0.08 },
    { who: 'Einav', type: 'speech', text: 'Pancakes for EVERYONE!', x: 0.3, y: 0.2, tail: [0.29, 0.32] },
    { who: 'Barak', type: 'shout', text: 'GOAL!', x: 0.88, y: 0.3, tail: [0.83, 0.47] },
    { who: 'July', type: 'thought', text: 'Told you. Squirrel.', x: 0.17, y: 0.62, tail: [0.37, 0.7] }] },
];
export const SECRET = [ // only when all 15 golden acorns were found
  { img: 'assets/scenes/secret.webp', from: 'scale(1.1) translate(0, 0)', to: 'scale(1) translate(0, -3%)', beats: [
    { type: 'caption', text: 'Later that night... (you found every golden acorn!)', x: 0.22, y: 0.1 },
    { who: 'July', type: 'thought', text: 'Best. Saturday. Ever.', x: 0.5, y: 0.26, tail: [0.56, 0.6] }] },
];
export const TREASURES = [ // the family's stolen things, in the order they come back
  { id: 'magnifier', who: 'Eitan' }, { id: 'controller', who: 'Einav' }, { id: 'headphones', who: 'Erez' }, { id: 'laptop', who: 'Hadar' },
];
