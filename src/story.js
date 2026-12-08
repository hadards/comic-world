// The story: who stands where in each place, what they say, the puzzles, the next goal, and July's thoughts.
// Every place has build() (people and things), enter() (arrival scenes), goal() (the next step: the GOAL tag, the yellow
// arrow and July's hint) and exit() (which ways are open), plus optional tick/look/snack/built/trails hooks.
// Everything runs on the engine API E from game.js.
import { E, acornCount, ACORNS_TOTAL } from './game.js';
import * as ui from './ui.js';
import { SFX, musicMood } from './audio.js';
import { AREAS, HEIST, CROW1, CROW2, REVEAL, ENDING, SECRET } from './data.js';

export const OPENING = HEIST;
const flag = k => E.flag(k), set = (k, v) => E.set(k, v), has = id => E.has(id), say = lines => ui.say(lines);
const img = k => E.IMG['sprites/npc/' + k] || E.IMG[k], npc = id => E.npc(id), lead = () => E.S.lead, inTeam = id => E.S.team.includes(id);
const block = lines => { E.cutscene(() => say(lines)); return false; }; // a way that is not open yet

/* ================= Home Street ================= */
async function talkGrandma() {
  if (flag('ch1')) return say([{ who: 'grandma', text: 'The park is just down the street to the right, dear. Mind the bicycles!' }]);
  await say([{ who: 'grandma', text: 'Oh, Barak dear! My little dog is stuck in my garden. The gate is jammed and the latch is on the inside.' },
    { who: 'grandma', text: 'And my knees stopped climbing fences in 1987.' },
    { who: 'barak', text: 'I can kick my ball at the latch! I never miss. ...Mostly.' }]);
  if (!flag('metGrandma')) { set('metGrandma'); ui.toast('Stand in front of the gate, face it, press A to kick', 5); }
}
async function kickGate() {
  if (flag('ch1')) return;
  SFX.gate(); E.shake(0.15);
  const gate = npc('gate'); gate.img = img('props/home/gate_open'); gate.solid = false;
  const dog = npc('dog'); dog.bubble = '!!';
  await E.walkNpc(dog, 180, 380, 70); await E.walkNpc(dog, 168, 356, 70); dog.bubble = '';
  npc('grandma').img = img('grandma_wave');
  await say([{ who: 'grandma', text: 'You did it! What a kick! Thank you, dear.' },
    { who: 'grandma', text: 'Oh, and your little white dog raced past earlier, chasing a squirrel with a sack. Towards the park, at the end of the street.' },
    { who: 'barak', text: "The park! Thanks! I'm coming, July!" }]);
  set('ch1'); E.addScore(100); E.addBones(3); SFX.item(); E.sticker('neighbour');
  ui.toast('The park is open: follow the street to the right →', 5);
}

/* ================= The Park ================= */
async function talkEitan() {
  if (has('magnifier')) {
    await say([{ who: 'barak', text: 'Eitan! I got your magnifying glass back!' },
      { who: 'eitan', text: 'You beat a dinosaur! Well, a goose. Did you know geese can fly at nine thousand metres? They...' },
      { who: 'barak', text: 'EITAN. July.' },
      { who: 'eitan', text: "Right. With this I can see paw prints nobody else can. I'm coming with you." }]);
    E.recover('magnifier'); E.join('eitan'); set('eitanJoined'); E.addScore(150); E.removeNpc('eitan');
    ui.toast('EITAN JOINED! Press SWAP to play as Eitan, then A to use the magnifier', 6);
    return;
  }
  await say([{ who: 'eitan', text: 'Barak! That squirrel dropped my magnifying glass, and now a goose is sitting on it.' },
    { who: 'barak', text: 'So... take it back?' },
    { who: 'eitan', text: "Geese are basically dinosaurs. Feathery, angry dinosaurs. I'm not fighting a dinosaur." }]);
  if (!flag('metEitan')) { set('metEitan'); ui.toast('Maybe the goose would move for some food...', 4); }
}
async function talkGoose() {
  if (!has('bread')) return say([{ who: 'goose', text: 'HONK.' }, { who: lead(), text: "It's not moving. Maybe if I had some food for it..." }]);
  E.take('bread');
  const goose = npc('goose');
  await say([{ who: 'barak', text: 'Here, goosey goosey. Fresh apple bread!' }, { who: 'goose', text: '...Honk?' }]);
  goose.img = img('goose_walk'); goose.flip = true; goose.honk = false; goose.talk = null; goose.kick = null;
  await E.walkNpc(goose, 120, 192, 40);
  goose.img = img('goose_sit'); goose.talk = () => say([{ who: 'goose', text: 'Honk. (Munch munch.)' }]);
  set('gooseMoved'); E.addItem({ id: 'magnifier', x: 272, y: 208, flag: 'magnifierTaken' }); E.addScore(50); E.sticker('goose');
  ui.toast('Something shiny is lying where the goose sat!', 4);
}
async function kickGoose() { SFX.honk(); E.shake(0.1); E.sticker('badidea'); await say([{ who: 'goose', text: 'HONK!! HONK!!!' }, { who: 'barak', text: 'Okay, okay! Kicking a goose: bad idea.' }]); }
async function kickTree() {
  if (flag('appleDropped')) return ui.toast('No more apples low enough.', 2);
  SFX.bonk(); E.shake(0.12); set('appleDropped'); E.sticker('apple');
  E.addItem({ id: 'apple', x: 632, y: 204, drop: 30, flag: 'appleTaken' });
  ui.toast('An apple fell!', 2);
}
async function talkBaker() {
  if (has('apple')) {
    E.take('apple');
    await say([{ who: 'baker', text: "A perfect apple! That's exactly what my famous apple bread needed." },
      { who: 'baker', text: "Here, take a warm loaf. Don't feed it to the... oh, never mind, do what you like." }]);
    E.give('bread'); set('bread'); npc('baker').img = img('baker_bread'); E.addScore(50);
    return;
  }
  if (flag('bread')) return say([{ who: 'baker', text: 'Enjoy the bread! Geese go crazy for it, by the way.' }]);
  set('metBaker');
  await say([{ who: 'baker', text: 'Fresh bread! Well... almost. My famous apple bread needs one more apple.' },
    { who: 'baker', text: "There's an apple tree right over there, but the apples are too high for me." },
    { who: 'barak', text: 'Too high for him. Not too high for a football!' }]);
}
async function talkBranch() {
  if (E.S.team.length < 5) {
    return say([{ who: lead(), text: 'A huge fallen branch blocks the old path to the Big Oak.' },
      { who: lead(), text: flag('laptopStolen') ? 'It is way too heavy. We need the WHOLE family.' : 'It would take the whole family to move it. Someday.' }]);
  }
  await say([{ who: 'barak', text: 'Everybody grab the branch! One...' }, { who: 'einav', text: 'Two...' }, { who: 'erez', text: 'THREE!' }]);
  SFX.build(); E.shake(0.4);
  const b = npc('branch'); b.solid = false; b.talk = null; await E.walkNpc(b, 452, 500, 50);
  set('branchMoved'); E.addScore(100);
  await say([{ who: 'hadar', text: 'Teamwork. Gross. But effective.' }, { who: 'eitan', text: 'The Big Oak is right down this path. Hurry, the sun is setting!' }]);
}

/* ================= The Market ================= */
const APPLES = [[118, 252], [250, 318], [715, 96], [470, 338], [690, 322], [600, 456]];
function pickApple(i) {
  set('mApple' + i); const n = (E.S.flags.apples || 0) + 1; set('apples', n);
  SFX.item(); ui.toast(n < 6 ? `Apple ${n} / 6` : 'All 6 apples! Back to the fruit seller.', 2.5);
}
function lurePigeons(s) {
  if (flag('pigeonsFed')) return;
  s.by = 'pigeons';
  E.cutscene(async () => {
    SFX.coo();
    const ps = [0, 1, 2, 3, 4].map(i => npc('pigeon' + i));
    ps.forEach(p => { p.honk = false; p.solid = false; p.imgs = [img('pigeon_fly')]; });
    await Promise.all(ps.map((p, i) => E.walkNpc(p, s.x + (i - 2) * 8, s.y + (i % 2) * 6, 110)));
    ps.forEach(p => { p.imgs = [img('pigeon'), img('pigeon_peck')]; p.fps = 4; });
    await E.wait(0.8); E.eatSnack();
    set('pigeonX', s.x); set('pigeonY', s.y); set('pigeonsFed'); E.sticker('pigeons');
    await say([{ who: 'einav', text: 'Pancake party! Enjoy, birdies.' }, { who: 'barak', text: 'The alley is free!' }]);
  });
}
async function talkFruit() {
  const n = E.S.flags.apples || 0;
  if (flag('applesDone')) return say([{ who: 'fruit', text: 'Thanks again, heroes! My stall has never looked so... round.' }]);
  if (n >= 6) {
    await say([{ who: 'fruit', text: 'All six! Every single apple! You are heroes.' }, { who: 'fruit', text: 'Here, take this coin. And a few bones for your dog, for when you catch her.' }]);
    set('applesDone'); E.give('coin'); E.addBones(5); E.addScore(100); E.sticker('appleRescue');
    return;
  }
  set('fruitKnown');
  if (!n) return say([{ who: 'fruit', text: 'My apples! That squirrel jumped right on my stall and they rolled EVERYWHERE!' }, { who: 'fruit', text: "Six apples, all over the market. Find them and I'll make it worth your while." }]);
  return say([{ who: 'fruit', text: `You found ${n}! Only ${6 - n} more out there.` }]);
}
async function talkCheese() {
  if (flag('catDown')) return say([{ who: 'cheese', text: 'She came down for a fish! Twenty years, and I never once thought of fish.' }]);
  if (has('fish')) return catDown();
  if (!flag('mLook')) return say([{ who: 'cheese', text: 'Cheese! Young cheese, old cheese, very old cheese.' }, { who: 'cheese', text: 'No squirrels, please. And no dogs on the counter.' }]);
  set('catKnown');
  return say([{ who: 'cheese', text: 'Cat prints? Oh, that is my cat. She is up on my awning, asleep on something shiny.' },
    { who: 'einav', text: 'My controller! Can you get her down?' },
    { who: 'cheese', text: 'Nobody gets that cat down. She only moves for fish. Fresh fish.' }]);
}
async function talkFish() {
  if (flag('catDown') || has('fish')) return say([{ who: 'fish', text: 'Fresh fish! ...From the canal. Do not tell anyone.' }]);
  if (has('coin')) { E.take('coin'); await say([{ who: 'fish', text: 'One coin, one fresh fish. Cats go crazy for this one.' }]); E.give('fish'); return; }
  if (!flag('catKnown')) return say([{ who: 'fish', text: 'Fish! Fresh from the sea. Well... from the canal. Shh.' }]);
  set('fishKnown');
  return say([{ who: 'fish', text: 'A fish for the cat? Sure. One coin, please.' }, { who: 'barak', text: "We don't have any coins..." },
    { who: 'fish', text: 'Then earn one! The fruit seller has been shouting about his apples all morning.' }]);
}
async function catDown() {
  E.take('fish');
  const cat = npc('cat');
  await say([{ who: 'einav', text: 'Here, kitty kitty! One fresh fish, just for you.' }]);
  cat.img = img('cat_sit'); SFX.coo(); await E.wait(0.5);
  cat.z = 0; cat.x = 262; cat.y = 222; E.puff(262, 222, 6, '#e9dcc0'); SFX.kick(); await E.wait(0.6);
  E.focus(340, 220);
  const ctl = E.actor(null, 300, 202, 'down', { carry: 'controller', z: 40 }); // the controller slides off the awning...
  for (let i = 0; i < 6; i++) { ctl.z -= 4; await E.wait(0.05); }
  const pg = E.actor(null, 560, 226, 'left', { img: 'sprites/npc/pigeon_fly', z: 110 }); // ...and a pigeon snatches it
  SFX.coo(); await E.moveActor(pg, 300, 224, 240, 30);
  E.removeActor(ctl); pg.carry = 'controller';
  await say([{ who: 'einav', text: 'NO! Not the PIGEON!' }]);
  await E.moveActor(pg, 386, 264, 120, 66); E.removeActor(pg);
  E.addNpc({ id: 'clockPigeon', img: img('pigeon'), x: 386, y: 263, z: 66, solid: false, carry: 'controller', carryY: -3, flip: true });
  set('catDown'); E.sticker('cat'); E.addScore(50);
  await say([{ who: 'eitan', text: 'Pigeons love shiny things too. Apparently EVERYONE loves shiny things.' }, { who: 'barak', text: "It's sitting on top of the clock. Leave this to me!" }]);
  E.focus(null);
}
async function kickClock() {
  SFX.bell(); E.shake(0.2);
  if (!flag('catDown') || flag('controllerBack')) return;
  E.removeNpc('clockPigeon');
  const fly = E.actor(null, 386, 264, 'right', { img: 'sprites/npc/pigeon_fly', z: 66 }); E.moveActor(fly, 800, 200, 160, 140);
  const ctl = E.actor(null, 386, 262, 'down', { carry: 'controller', z: 62 });
  for (let i = 0; i < 16; i++) { ctl.z = Math.max(0, ctl.z - 4); await E.wait(0.03); }
  E.removeActor(ctl);
  E.recover('controller'); set('controllerBack'); E.sticker('bell'); E.addScore(200); E.addBones(5);
  await say([{ who: 'einav', text: 'GOT IT! My controller! Hello, level 99. I missed you so much.' }]);
  ui.toast("Einav's controller is back! (2 more to find)", 4);
  await say([{ who: 'eitan', text: "July's prints! Fresh ones, going east... toward the canals." },
    { who: 'eitan', text: 'And look at this. A huge black feather.' },
    { who: 'einav', text: 'A crow? Probably nothing. Come on!' }]);
}
async function kickCrates() {
  if (flag('cratesKicked')) return;
  SFX.bonk(); E.shake(0.15); set('cratesKicked'); E.puff(520, 392, 8, '#c98a45');
  ui.toast('Something golden fell out of the crates!', 2.5);
}
async function talkWaffle() {
  E.S.hearts = 3; SFX.heal(); E.burst(E.P.x, E.P.y - 26, 'heart', 3); E.save();
  return say([{ who: 'waffle', text: 'Warm stroopwafels! On the house, for brave dog chasers.' }, { who: lead(), text: 'Mmm. Hearts: full!' }]);
}
async function talkMusician() {
  if (flag('paidMusician')) { E.burst(E.P.x, E.P.y - 30, 'note', 4); return say([{ who: 'musician', text: '♪ La la laaa... The dog went east, the squirrel went east, everybody went EAST... ♪' }]); }
  if (E.S.bones < 1) return say([{ who: 'musician', text: '♪ A song for a bone? Just one bone, friend. ♪' }]);
  E.S.bones--; set('paidMusician'); SFX.join(); E.burst(E.P.x, E.P.y - 30, 'note', 8); E.sticker('music');
  return say([{ who: 'musician', text: '♪ Thank you! This one is called: The Squirrel Who Took Everything. ♪' }, { who: 'barak', text: 'Ha! Very funny.' }]);
}

/* ================= The Canals ================= */
const DUCKS = [[135, 244, 'duck'], [121, 256, 'duckling'], [149, 256, 'duckling'], [128, 268, 'duckling'], [143, 270, 'duckling']];
const SWIM = [[204, 240], [218, 248], [230, 244], [242, 252], [254, 246]];
function lureDucks(s) {
  if (flag('ducksFed')) return;
  s.by = 'ducks';
  E.cutscene(async () => {
    SFX.quack();
    const ds = DUCKS.map((d, i) => npc('duck' + i));
    ds.forEach(d => { d.honk = false; d.solid = false; });
    await Promise.all(ds.map((d, i) => E.walkNpc(d, s.x + (i - 2) * 7, s.y + (i % 2) * 5, 46)));
    await E.wait(0.8); E.eatSnack(); SFX.quack();
    await Promise.all(ds.map((d, i) => E.walkNpc(d, SWIM[i][0], SWIM[i][1], 55)));
    ds.forEach((d, i) => { d.img = img(i ? 'duckling' : 'duck_swim'); d.bob = true; });
    set('ducksFed'); E.sticker('ducks');
    await say([{ who: 'duck', text: 'Quack! (That was an excellent pancake.)' }, { who: 'einav', text: 'See? Hungry ducks. The bridge is free!' }]);
  });
}
async function talkErez() {
  await say([{ who: 'erez', text: "That crow grabbed my headphones right out of the squirrel's paws. Who robs a ROBBER?" },
    { who: 'eitan', text: 'Fun fact: crows are super smart. They can even remember faces.' },
    { who: 'erez', text: 'Great. So it knows mine.' },
    { who: 'erez', text: "It's sitting on the mast of that houseboat. The jetty is broken... but I can fix that. I build stuff. Like in my games." }]);
  E.removeNpc('erez'); E.join('erez'); set('erezJoined');
  ui.toast('EREZ JOINED! His power: BUILD. Press A to place a crate. Crates bridge small gaps in the water.', 6);
}
async function kickMast() {
  if (flag('phonesDropped') || !flag('erezJoined')) return;
  set('phonesDropped'); SFX.caw(); E.shake(0.2);
  const crow = npc('crow'); crow.carry = null; crow.bubble = 'CAW!'; crow.bubbleT = 1.5;
  const hp = E.actor(null, 636, 470, 'down', { carry: 'headphones', z: 40 }); // into the water they go
  for (let i = 0; i < 10; i++) { hp.z = Math.max(0, hp.z - 5); hp.x -= 3; await E.wait(0.03); }
  E.removeActor(hp); E.splash(604, 470, 16); SFX.splash();
  await say([{ who: 'erez', text: 'NOOO! Into the WATER!' }]);
  const duck = E.actor(null, 770, 466, 'left', { img: 'sprites/npc/duck_swim', keep: true }); // the duck you fed to the rescue
  SFX.quack(); await E.moveActor(duck, 606, 468, 70);
  duck.img = null; E.splash(606, 468, 8); SFX.splash(); await E.wait(0.8);
  duck.img = E.IMG['sprites/npc/duck_swim']; duck.carry = 'headphones'; E.splash(606, 468, 6);
  await E.moveActor(duck, 554, 486, 50);
  duck.carry = null; E.addItem({ id: 'headphones', x: 530, y: 488, pick: gotHeadphones });
  await say([{ who: 'duck', text: 'Quack! (Thanks for the pancake earlier.)' }, { who: 'einav', text: 'The duck remembered our pancake!' }]);
  E.removeNpc('crow'); E.removeNpc('mast');
  const cf = E.actor(null, 662, 495, 'down', { img: 'sprites/npc/crow_fly', z: 48 }); SFX.caw(); E.moveActor(cf, 380, 600, 150, 140);
  E.moveActor(duck, 780, 480, 40).then(() => E.removeActor(duck));
}
function gotHeadphones() {
  E.cutscene(async () => {
    E.recover('headphones'); set('headphonesBack'); E.addScore(200); E.addBones(5);
    ui.toast("Erez's headphones are back! (1 more to find)", 4);
    await say([{ who: 'erez', text: 'My headphones! Duck-delivered. A little wet. Perfect.' },
      { who: 'eitan', text: 'The crow flew south. Toward the tech campus.' },
      { who: 'barak', text: "And July's prints go that way too! Come on!" }]);
  });
}

/* ================= The Tech Campus ================= */
const ROBOT_PATH = [[288, 278], [480, 278], [480, 422], [288, 422]];
async function hackGate() {
  await say([{ who: 'hadar', text: 'A keypad. Four digits. Let me guess... one, two, three, four.' }]);
  SFX.beep(); await E.wait(0.4); SFX.gate(); E.shake(0.1);
  const gt = npc('gate'); gt.img = img('props/campus/gate_open'); gt.x = 350; gt.solid = false; gt.hack = null; gt.bubble = 'ACCESS GRANTED'; gt.bubbleT = 2;
  set('gateOpen'); E.sticker('hacker'); E.addScore(50);
  await say([{ who: 'hadar', text: 'Default password. Every. Single. Time.' }, { who: 'eitan', text: "Look, there's the delivery robot! It's driving in circles around that glass building." }]);
}
async function hackSprinklers() {
  if (flag('sprinklersOff')) return say([{ who: 'hadar', text: 'Sprinklers: off. You are welcome, socks.' }]);
  set('sprinklersOff'); E.npcs.forEach(n => { if (n.spray !== undefined) n.off = true; }); E.sticker('drysocks'); E.addScore(30);
  return say([{ who: 'hadar', text: 'Sprinkler control box. Switching everything off. Dry socks for everybody.' }]);
}
function robotBlocked() { const r = npc('robot'); r.bubble = 'OBSTACLE!'; r.bubbleT = 2; SFX.beep(); }
async function talkRobot() {
  const r = npc('robot');
  if (r.blocked) return say([{ who: 'robot', text: 'BEEP. OBSTACLE DETECTED. RECALCULATING... RECALCULATING...' }, { who: 'hadar', text: 'It is stuck. Now I can hack it.' }]);
  return say([{ who: 'robot', text: 'BEEP BOOP. DELIVERY IN PROGRESS. PLEASE STEP ASIDE.' }, { who: 'erez', text: 'It never stops... unless something blocks its way. Like a crate.' }]);
}
async function hackRobot() {
  const r = npc('robot');
  if (!r.blocked) return say([{ who: 'hadar', text: 'It keeps rolling out of range. Block its path first, then I can hack it.' }]);
  r.stop = true; r.img = img('robot_open'); r.carry = null;
  await say([{ who: 'robot', text: 'DELIVERY... CANCELLED. RETURNING ITEM. HAVE A NICE DAY.' }]);
  E.sticker('robot'); E.give('laptop');
  await say([{ who: 'hadar', text: 'My laptop! Not a scratch. Hello, gorgeous.' }]);
  SFX.caw(); E.shake(0.3); // ...for about three seconds
  const cf = E.actor(null, E.P.x + 230, E.P.y + 4, 'left', { img: 'sprites/npc/crow_fly', z: 170 });
  await E.moveActor(cf, E.P.x + 4, E.P.y + 3, 300, 26);
  E.take('laptop'); cf.img = E.IMG['sprites/npc/crow_laptop']; E.burst(E.P.x, E.P.y - 30, 'feather', 5);
  E.moveActor(cf, 384, -80, 170, 120);
  await E.wait(0.5);
  await ui.comic(CROW2);
  set('laptopStolen'); E.addScore(100);
  await say([{ who: 'eitan', text: "It's flying over the park... toward the Big Oak!" },
    { who: 'einav', text: 'The Big Oak? The old path there is blocked by that huge branch.' },
    { who: 'barak', text: 'Then we move it. All five of us. Together!' },
    { who: 'hadar', text: 'And then I get my laptop back. And then I have WORDS with that bird.' }]);
  musicMood('tense');
  await ui.card('Sunset', 'To the Big Oak!');
  E.setClock('20:00');
  E.goTo('park', { x: 384, y: 450, dir: 'down' });
}

/* ================= The Big Oak (finale) ================= */
let crow = null, swoopT = 3; // the Crow during the finale: circle, dive to a pancake, eat (kick it now!), nest, gone
function crowNpc() { return npc('crow'); }
async function hitCrow() {
  if (!crow || crow.mode !== 'eat') return;
  const n = (E.S.flags.crowHits || 0) + 1; set('crowHits', n);
  const c = crowNpc(); SFX.caw(); E.shake(0.25); E.burst(c.x, c.y - 10, 'feather', 8); E.eatSnack();
  c.kick = null; c.img = img('crow_fly'); c.z = 50; c.fly = true; c.bubble = 'CAW!'; c.bubbleT = 1.2; crow.mode = 'circle'; crow.t = 0;
  if (n < 3) return ui.toast(`Bonk! The Crow: ${n} / 3`, 2);
  set('crowNest'); crow.mode = 'nest'; c.x = 452; c.y = 333; c.z = 104; c.img = img('crow_perch'); c.fly = false;
  await say([{ who: 'barak', text: 'Three hits! It flew up to its nest!' }, { who: 'eitan', text: 'Let me take a closer look at that nest...' }]);
}
async function hackOakSprinklers() {
  if (!flag('crowNest')) return say([{ who: 'hadar', text: 'Park sprinklers. Not now, that crow is still flying around.' }]);
  if (!flag('lookNest')) return say([{ who: 'hadar', text: 'Hack what, exactly? Let Eitan have a look around first.' }]);
  if (flag('crowGone')) return say([{ who: 'hadar', text: 'The sprinklers have done enough. So have I.' }]);
  await say([{ who: 'hadar', text: 'Sprinkler system: hacked. Aiming... right at your nest, birdie.' }]);
  E.focus(440, 290); await E.wait(0.8);
  const spr = npc('sprinkler'); spr.spray = 0; spr.off = false;
  for (let i = 0; i < 6; i++) { E.splash(452, 236 + (i % 2) * 6, 10); SFX.splash(); await E.wait(0.25); }
  const c = crowNpc(); E.removeNpc('crow');
  const fl = E.actor(null, 452, 333, 'right', { img: 'sprites/npc/crow_fly', z: 104 }); fl.bubble = 'CAW... caw...';
  E.moveActor(fl, 900, 200, 120, 180);
  set('crowGone'); E.sticker('crowbuster'); E.addScore(200); musicMood('calm'); spr.off = true;
  const nest = npc('nest'); // the nest tips, the shiny things rain down... and the laptop sails over the creek
  for (let i = 0; i < 12; i++) { nest.z = Math.max(0, nest.z - 8); await E.wait(0.03); }
  set('nestDown'); nest.carry = null; E.burst(452, 330, 'spark', 20, '#ffd23f'); SFX.acorn();
  const lap = E.actor(null, 452, 333, 'left', { carry: 'laptop', z: 92 });
  E.focus(160, 360); await E.moveActor(lap, 52, 378, 240, 0); E.removeActor(lap);
  set('laptopFell'); E.addItem({ id: 'laptop', x: 52, y: 378, pick: gotLaptop });
  await say([{ who: 'hadar', text: 'MY LAPTOP! ...is on the other side of the creek.' }, { who: 'erez', text: 'Leave that to me.' }]);
  E.focus(null);
}
function gotLaptop() {
  E.cutscene(async () => {
    E.recover('laptop'); set('finale'); E.addScore(300);
    await say([{ who: 'hadar', text: 'My laptop. Slightly squirrel-scented. Twelve percent battery. Perfect.' },
      { who: 'einav', text: 'Everything is back! The magnifying glass, my controller, the headphones, the laptop...' },
      { who: 'barak', text: 'And July!' }]);
    E.focus(384, 380);
    await say([{ who: 'squirrel', text: 'Chrrr... (The Squirrel shuffles over to July, holding something golden.)' }, { who: 'july', text: '...' }]);
    await ui.comic(ENDING);
    if (acornCount() >= ACORNS_TOTAL) await ui.comic(SECRET);
    set('theEnd'); E.sticker('theend'); E.focus(null);
    E.finish(() => {});
  });
}
async function talkSquirrel() {
  if (flag('theEnd')) return say([{ who: 'squirrel', text: 'Chrr! (It offers you a golden acorn. You politely decline.)' }]);
  return say([{ who: 'squirrel', text: 'CHRRR! (The Squirrel stands between you and its babies.)' }]);
}

/* ================= the places ================= */
const PLACE = {
  home: {
    build() {
      const done = flag('ch1');
      E.addNpc({ id: 'grandma', img: img(done ? 'grandma_wave' : 'grandma'), x: 150, y: 352, talk: talkGrandma });
      E.addNpc({ id: 'dog', img: img('grandma_dog'), x: done ? 168 : 232, y: done ? 356 : 426, solid: false });
      E.addNpc({ id: 'gate', img: img(done ? 'props/home/gate_open' : 'props/home/gate_closed'), x: 180, y: 374, solid: !done, kick: kickGate, wide: 18, flat: true });
    },
    async enter() {
      if (flag('homeIntro')) return;
      await E.cutscene(async () => {
        set('homeIntro'); E.setClock('09:00');
        const sq = E.actor('sprites/squirrel', 400, 196, 'right'), j = E.actor('sprites/july', 360, 196, 'right');
        E.P.dir = 'right';
        E.moveActor(sq, 800, 200, 120); await E.wait(0.25);
        j.bubble = 'SQUIRREL!'; j.think = true; await E.moveActor(j, 800, 200, 110);
        await say([{ who: 'barak', text: "JULY! Come back! ...Wow, she's fast." },
          { who: 'barak', text: 'Somebody must have seen which way she went. Maybe the neighbour across the street.' }]);
        ui.toast('Walk with the arrows or the stick. A = talk / kick', 5);
      });
    },
    goal() {
      if (!flag('metGrandma')) return { text: 'Ask the neighbour across the street', at: npc('grandma'), july: 'Old lady across the street. Smells like biscuits. Talk to her.' };
      if (!flag('ch1')) return { text: "Kick your ball at the neighbour's gate", at: npc('gate'), july: 'Stand in front of the gate. Face it. Kick. Even a puppy knows that.' };
      if (!flag('parkIntro')) return { text: 'Follow July to the park', at: { x: 756, y: 216 }, july: 'Park. To the right. Where the squirrels live.' };
      return null;
    },
    exit(e) {
      if (e.to === 'park' && !flag('ch1')) return block([{ who: 'barak', text: 'Wait. Which way did July even go? The neighbour across the street might have seen her.' }]);
      return true;
    },
  },

  park: {
    build() {
      if (!flag('eitanJoined')) E.addNpc({ id: 'eitan', sheet: E.IMG['sprites/eitan'], x: 300, y: 172, dir: 'left', talk: talkEitan });
      E.addNpc({ id: 'baker', img: img(flag('bread') ? 'baker_bread' : 'baker'), x: 488, y: 250, talk: talkBaker });
      if (!flag('gooseMoved')) E.addNpc({ id: 'goose', img: img('goose_sit'), x: 272, y: 206, talk: talkGoose, kick: kickGoose, honk: true });
      else E.addNpc({ id: 'goose', img: img('goose_sit'), x: 120, y: 192, flip: true, talk: () => say([{ who: 'goose', text: 'Honk. (Munch munch.)' }]) });
      E.addNpc({ id: 'tree', x: 646, y: 196, hidden: true, kick: kickTree, wide: 22 });
      if (flag('appleDropped') && !flag('appleTaken')) E.addItem({ id: 'apple', x: 632, y: 204, flag: 'appleTaken' });
      if (flag('gooseMoved') && !flag('magnifierTaken')) E.addItem({ id: 'magnifier', x: 272, y: 208, flag: 'magnifierTaken' });
      if (!flag('branchMoved')) E.addNpc({ id: 'branch', img: img('props/oak/branch'), x: 384, y: 490, wide: 30, deep: 8, flat: true, talk: talkBranch });
      else E.addNpc({ id: 'branch', img: img('props/oak/branch'), x: 452, y: 500, solid: false, flat: true });
    },
    async enter() {
      E.area.grade = flag('laptopStolen') ? 'rgba(255,110,120,.42)' : 'rgba(255,170,90,.48)'; // sunset once the finale is near
      if (!flag('parkIntro')) await E.cutscene(async () => {
        set('parkIntro'); E.setClock('10:30');
        await ui.card('Chapter 2 · 10:30', 'The Park');
        const sq = E.actor('sprites/squirrel', 300, 268, 'right'), j = E.actor('sprites/july', 230, 268, 'right');
        E.moveActor(sq, 384, 268, 120).then(() => E.moveActor(sq, 384, -30, 120));
        j.bubble = 'Geese are rude.'; j.think = true; await E.moveActor(j, 384, 268, 100); await E.moveActor(j, 384, -30, 100);
        await say([{ who: 'barak', text: 'There she goes again! North, past the fountain.' },
          { who: 'barak', text: 'Wait... is that Eitan? Over by the pond?' }]);
      });
      if (flag('laptopStolen') && !flag('branchMoved') && !flag('sunsetPark')) await E.cutscene(async () => {
        set('sunsetPark');
        await say([{ who: 'barak', text: 'There it is: the branch on the old path to the Big Oak!' }, { who: 'einav', text: 'Everybody, together. Barak, tell us when.' }]);
      });
    },
    goal() {
      if (flag('laptopStolen') && !flag('branchMoved')) return { text: 'Move the branch together (press A next to it)', at: npc('branch'), july: 'Five humans. One branch. Push.' };
      if (flag('branchMoved') && !flag('theEnd')) return { text: 'Hurry down the path to the Big Oak!', at: { x: 384, y: 506 }, july: 'Sunset. The big tree. Go go go.' };
      if (flag('eitanJoined')) {
        if (!flag('lensUsed')) return { text: 'SWAP to Eitan, then press A to look for clues', at: null, july: 'Glasses boy has a magic circle. Use it.' };
        if (!flag('mIntro')) return { text: 'Follow the paw prints north to the market', at: { x: 384, y: 22 }, july: 'Market. Obviously.' };
        return null;
      }
      if (!flag('metEitan')) return { text: 'Talk to Eitan by the pond', at: npc('eitan'), july: 'Tall boy by the pond. He smells like a science book.' };
      if (has('magnifier')) return { text: 'Bring Eitan his magnifying glass', at: npc('eitan'), july: 'Shiny circle thing. Give it to the tall boy.' };
      if (flag('gooseMoved')) return { text: 'Pick up the magnifying glass', at: { x: 272, y: 208 }, july: 'Shiny. Where the goose sat. Grab it.' };
      if (has('bread')) return { text: 'Give the bread to the goose', at: npc('goose'), july: 'Bread. Goose. Even geese can be bribed.' };
      if (has('apple')) return { text: 'Bring the apple to the baker', at: npc('baker'), july: 'Apple to the bread man. He makes bread. Then: goose food.' };
      if (flag('appleDropped')) return { text: 'Pick up the apple', at: { x: 632, y: 204 }, july: 'Apple. On the ground. Under the tree.' };
      if (flag('metBaker')) return { text: 'Kick your ball at the apple tree', at: { x: 646, y: 196 }, july: 'Ball. Tree. Apple falls. Physics.' };
      return { text: 'Geese love food. Who has some?', at: npc('baker'), july: 'The bread man smells AMAZING.' };
    },
    exit(e) {
      if (e.to === 'market') {
        if (!flag('eitanJoined')) return block([{ who: 'barak', text: "July went this way... but Eitan is stuck by the pond. I can't just leave him with a goose." }]);
        if (!flag('lensUsed')) return block([{ who: 'eitan', text: 'Hold on, let me look for clues first. Switch to me with SWAP and press A.' }]);
      }
      if (e.to === 'oak' && !flag('branchMoved')) return false;
      return true;
    },
    look() {
      if (flag('lensUsed')) return;
      E.cutscene(async () => {
        set('lensUsed');
        await say([{ who: 'eitan', text: 'Fresh paw prints! And tiny squirrel prints next to them.' }, { who: 'eitan', text: 'They go north, out of the park... toward the market!' }]);
      });
    },
    trails: on => (on || flag('lensUsed')) && flag('eitanJoined') ? [{ pts: [[384, 240], [384, 30]], alpha: on ? 0.9 : 0.35 }] : [],
  },

  market: {
    build() {
      if (!flag('einavJoined')) E.addNpc({ id: 'einav', sheet: E.IMG['sprites/einav'], x: 430, y: 300, dir: 'left', talk: () => PLACE.market.meetEinav() });
      E.addNpc({ id: 'fruit', img: img('fruit'), x: 194, y: 210, talk: talkFruit });
      E.addNpc({ id: 'cheese', img: img('cheese'), x: 340, y: 210, talk: talkCheese });
      E.addNpc({ id: 'fish', img: img('fish'), x: 470, y: 210, talk: talkFish });
      E.addNpc({ id: 'hats', img: img('hats'), x: 192, y: 390, talk: async () => { await say([{ who: 'hats', text: 'Hats! Hats for everyone! I take bones, of course. Everybody pays in bones these days.' }]); ui.openShop(); } });
      E.addNpc({ id: 'waffle', img: img('waffle'), x: 340, y: 390, talk: talkWaffle });
      E.addNpc({ id: 'musician', img: img('musician'), x: 642, y: 392, talk: talkMusician });
      if (!flag('catDown')) E.addNpc({ id: 'cat', img: img('cat_sleep'), x: 292, y: 201, z: 40, solid: false });
      else E.addNpc({ id: 'cat', img: img('cat_sit'), x: 262, y: 222, talk: () => say([{ who: 'cat', text: 'Mrrrp. (She is extremely full of fish.)' }]) });
      if (flag('catDown') && !flag('controllerBack')) E.addNpc({ id: 'clockPigeon', img: img('pigeon'), x: 386, y: 263, z: 66, solid: false, carry: 'controller', carryY: -3, flip: true });
      E.addNpc({ id: 'clock', x: 384, y: 262, hidden: true, kick: kickClock, wide: 12, tall: 60 });
      E.addNpc({ id: 'crates', img: img('props/market/crates'), x: 520, y: 380, kick: flag('cratesKicked') ? null : kickCrates, wide: 17, deep: 6 });
      if (!flag('pigeonsFed')) [696, 706, 716, 726, 736].forEach((x, i) => E.addNpc({ id: 'pigeon' + i, imgs: [img('pigeon'), img('pigeon_peck')], fps: 2 + i * 0.3, x, y: 162 + (i % 2) * 8,
        wide: 6, honk: true, honkR: 14, honkSfx: 'coo', honkText: 'COO!', flip: i % 2 === 0, lure: lurePigeons, lureR: 170 }));
      else [0, 1, 2, 3, 4].forEach(i => E.addNpc({ id: 'pigeon' + i, imgs: [img('pigeon'), img('pigeon_peck')], fps: 2.5, x: E.S.flags.pigeonX + (i - 2) * 8, y: E.S.flags.pigeonY + (i % 2) * 6, solid: false, flip: i % 2 === 0 }));
      if (flag('mIntro')) APPLES.forEach(([x, y], i) => { if (!flag('mApple' + i)) E.addItem({ id: 'apple', x, y, pick: () => pickApple(i) }); });
    },
    async meetEinav() {
      await say([{ who: 'einav', text: 'Barak! Eitan! You just missed it! That squirrel ran straight through the market!' },
        { who: 'einav', text: 'And it dropped my game controller somewhere around here. I can FEEL it.' },
        { who: 'eitan', text: 'Fun fact: squirrels forget where they hide most of their things.' },
        { who: 'einav', text: "Well, I don't. Nobody leaves this market without my controller." },
        { who: 'barak', text: 'But July...' },
        { who: 'einav', text: "July is faster than all of us. We'll catch up. Team!" }]);
      E.removeNpc('einav'); E.join('einav'); set('einavJoined'); E.giveHat('chef'); E.S.wear.einav = 'chef'; E.save();
      ui.toast('EINAV JOINED! Her power: SNACK. Press A to drop a mini pancake. Animals cannot resist.', 6);
    },
    async enter() {
      if (flag('mIntro')) return;
      await E.cutscene(async () => {
        set('mIntro'); E.setClock('12:00');
        await ui.card('Chapter 3 · 12:00', 'The Market');
        E.focus(260, 280);
        const sq = E.actor('sprites/squirrel', 384, 470, 'up'), j = E.actor('sprites/july', 384, 500, 'up');
        await E.moveActor(sq, 165, 226, 160);
        SFX.bonk(); E.shake(0.3); sq.bubble = 'Heh heh!';
        APPLES.forEach(([x, y], i) => E.addItem({ id: 'apple', x, y, drop: 40 + i * 8, pick: () => pickApple(i) }));
        j.bubble = 'SQUIRREL!'; j.think = true; E.moveActor(j, 300, 270, 130);
        await E.wait(0.7); sq.bubble = '';
        E.moveActor(sq, 830, 262, 180); await E.wait(0.4);
        await E.moveActor(j, 830, 264, 160);
        E.focus(430, 290); await E.wait(0.4);
        await PLACE.market.meetEinav();
        E.focus(null);
      });
    },
    goal() {
      if (!flag('einavJoined')) return { text: 'Talk to Einav by the clock', at: npc('einav') };
      if (flag('controllerBack')) return flag('cIntro') ? null : { text: 'Follow July east to the canals', at: { x: 760, y: 260 }, july: 'East. Water. Ducks. I can smell them.' };
      if (!flag('mLook')) return { text: 'Look for clues: SWAP to Eitan, press A', at: null, july: 'Glasses boy. Magic circle. Paw prints. Hello?' };
      if (flag('catDown')) return { text: 'Kick your ball at the clock (Barak)', at: npc('clockPigeon'), july: 'Pigeon on a clock. Ball. Bong. Easy.' };
      if (has('fish')) return { text: 'Give the fish to the cat (talk to the cheese seller)', at: npc('cheese'), july: 'Fish. Cat. Even I understand this one.' };
      if (has('coin')) return { text: 'Buy a fish from the fish seller', at: npc('fish'), july: 'Shiny coin. Give it to the fish man. Get fish.' };
      if (!flag('catKnown')) return { text: 'Ask the cheese seller about the cat prints', at: npc('cheese'), july: 'Cat prints. Cheese stall. Ugh, cats.' };
      if (!flag('fishKnown')) return { text: 'Ask the fish seller for a fresh fish', at: npc('fish'), july: 'Cat wants fish. Fish man has fish.' };
      const n = E.S.flags.apples || 0;
      if (n >= 6) return { text: 'Bring the apples back to the fruit seller', at: npc('fruit'), july: 'Six apples. Back to the apple lady. Then: coin.' };
      if (!flag('fruitKnown')) return { text: 'Help the fruit seller', at: npc('fruit'), july: 'Apple lady is upset. Humans love helping.' };
      const left = APPLES.map(([x, y], i) => ({ x, y, i })).filter(a => !flag('mApple' + a.i)).sort((a, b) => Math.hypot(a.x - E.P.x, a.y - E.P.y) - Math.hypot(b.x - E.P.x, b.y - E.P.y));
      if (left[0] && left[0].i === 2 && !flag('pigeonsFed')) return { text: `Find the apples (${n}/6). Pigeons block the alley!`, at: left[0], july: 'Pigeons. Pancakes. Einav. Do the math.' };
      return { text: `Find the fruit seller's apples (${n}/6)`, at: left[0], july: 'Apples roll. Follow the shiny red things.' };
    },
    exit(e) {
      if (e.to === 'canals' && !flag('controllerBack')) return block([{ who: 'einav', text: 'Not without my controller! It is somewhere in this market.' }]);
      return true;
    },
    look() {
      if (!flag('einavJoined') || flag('mLook')) return;
      E.cutscene(async () => {
        set('mLook');
        await say([{ who: 'eitan', text: 'Squirrel prints! From the fruit stall to the fish stall... and then they stop.' },
          { who: 'eitan', text: 'And look: cat prints, from the fish stall to the cheese stall!' },
          { who: 'barak', text: 'A CAT has the controller?!' }, { who: 'einav', text: 'Cheese seller. Now.' }]);
      });
    },
    trails(on) {
      const a = on ? 0.9 : 0.35, t = [];
      if (on || flag('mLook')) t.push({ pts: [[150, 224], [478, 224]], icon: 'sqpaw', alpha: a }, { pts: [[488, 230], [318, 230]], icon: 'catpaw', alpha: a });
      if (flag('controllerBack')) t.push({ pts: [[420, 300], [600, 280], [752, 262]], alpha: a });
      return on || flag('mLook') ? t : [];
    },
  },

  canals: {
    build() {
      if (!flag('erezJoined')) E.addNpc({ id: 'erez', sheet: E.IMG['sprites/erez'], x: 300, y: 350, dir: 'up', talk: talkErez });
      if (!flag('ducksFed')) DUCKS.forEach(([x, y, k], i) => E.addNpc({ id: 'duck' + i, img: img(k), x, y, wide: 5, honk: true, honkR: 15, honkSfx: 'quack', honkText: 'QUACK!', lure: lureDucks, lureR: 150 }));
      else SWIM.forEach(([x, y], i) => E.addNpc({ id: 'duck' + i, img: img(i ? 'duckling' : 'duck_swim'), x, y, solid: false, bob: true }));
      if (!flag('headphonesBack') && !flag('phonesDropped')) {
        E.addNpc({ id: 'crow', img: img('crow_perch'), x: 662, y: 495, z: 48, solid: false, carry: 'headphones', carryX: -9, carryY: 10, flip: true });
        E.addNpc({ id: 'mast', x: 640, y: 504, hidden: true, kick: kickMast, wide: 52, tall: 60 }); // hitting the boat anywhere shakes the mast
      }
      if (flag('phonesDropped') && !flag('headphonesBack')) E.addItem({ id: 'headphones', x: 530, y: 488, pick: gotHeadphones });
    },
    async enter() {
      if (flag('cIntro')) return;
      await E.cutscene(async () => {
        set('cIntro'); E.setClock('15:00');
        await ui.card('Chapter 4 · 15:00', 'The Canals');
        await ui.comic(CROW1);
        E.focus(300, 300);
        await say([{ who: 'erez', text: 'Barak! Over here! That crow just stole my headphones from the squirrel!' },
          { who: 'barak', text: 'Erez! How do we get over to you?' },
          { who: 'erez', text: 'The little bridge! But it is full of ducks. Angry ducks.' },
          { who: 'einav', text: 'Angry ducks are just hungry ducks.' }]);
        E.focus(null);
      });
    },
    goal() {
      if (!flag('ducksFed')) return { text: 'Cross the duck bridge to Erez', at: { x: 135, y: 244 }, july: 'Ducks. Pancakes. Do the math.' };
      if (!flag('erezJoined')) return { text: 'Talk to Erez', at: npc('erez'), july: 'Curly boy, no headphones. He looks lost without them.' };
      if (!flag('jettyBuilt')) return { text: 'Build a crate bridge on the broken jetty (Erez)', at: { x: 520, y: 436 }, july: 'Broken planks. Crate boy builds. Go.' };
      if (!flag('phonesDropped')) return { text: 'Kick your ball at the houseboat mast (Barak)', at: npc('crow'), july: 'Bird on a stick. Ball. Kick. Bird drops stuff. Simple.' };
      if (!flag('headphonesBack')) return { text: 'Grab the headphones from the jetty', at: { x: 530, y: 488 }, july: 'Wet headphones. Duck brought them. Good duck.' };
      if (!flag('tIntro')) return { text: 'Follow July south to the Tech Campus', at: { x: 384, y: 506 }, july: 'South. Over the bridge. I smell robots.' };
      return null;
    },
    exit(e) {
      if (e.to === 'campus' && !flag('headphonesBack')) return block([{ who: lead(), text: inTeam('erez') ? "Not without Erez's headphones!" : "Erez is waving at us from across the water. We can't leave him!" }]);
      return true;
    },
    tick(dt) {
      if (E.P.x > 378 && E.P.x < 422 && E.P.y > 234 && E.P.y < 272) E.sticker('island');
      if (flag('erezJoined') && !flag('phonesDropped') && E.P.y > 300) { swoopT -= dt; if (swoopT <= 0) { swoopT = 4 + Math.random() * 2.5; E.swoop(E.P.x, E.P.y); } }
    },
    built(i) {
      E.sticker('builder');
      if (i === 1 && !flag('jettyBuilt')) { set('jettyBuilt'); E.cutscene(() => say([{ who: 'erez', text: 'Bridge: built. Now somebody knock that crow off the mast.' }, { who: 'barak', text: 'Somebody? You mean ME.' }])); }
      if (i === 0) ui.toast('A bridge to the tiny island!', 2);
    },
    trails: on => flag('headphonesBack') ? [{ pts: [[300, 330], [384, 420], [384, 504]], alpha: on ? 0.9 : 0.35 }] : [],
  },

  campus: {
    build() {
      if (!flag('hadarJoined')) E.addNpc({ id: 'hadar', sheet: E.IMG['sprites/hadar'], x: 384, y: 140, dir: 'down', talk: () => PLACE.campus.meetHadar() });
      const open = flag('gateOpen');
      E.addNpc({ id: 'gate', img: img(open ? 'props/campus/gate_open' : 'props/campus/gate_closed'), x: open ? 350 : 384, y: 214, solid: !open, wide: 26, flat: true, hack: open ? null : hackGate });
      E.addNpc({ id: 'box', img: img('props/campus/control_box'), x: 40, y: 244, hack: hackSprinklers, wide: 8 });
      [[140, 330], [620, 330], [140, 440], [620, 440]].forEach(([x, y], i) => E.addNpc({ id: 'spr' + i, img: img('props/campus/sprinkler'), x, y, solid: false, flat: true, spray: i * 1.1, off: flag('sprinklersOff') }));
      const mower = { img: img('mower'), speed: 30, hurts: true, solid: false, faceRight: true, hurtText: 'Ouch! Robot mowers do not stop for feet.' };
      E.addNpc({ id: 'mower1', ...mower, x: 50, y: 262, path: [[50, 262], [250, 262], [250, 470], [50, 470]], pi: 1 });
      E.addNpc({ id: 'mower2', ...mower, x: 720, y: 470, path: [[720, 470], [520, 470], [520, 262], [720, 262]], pi: 1 });
      if (!flag('laptopStolen')) E.addNpc({ id: 'robot', img: img('robot'), x: 288, y: 278, path: ROBOT_PATH, pi: 1, speed: 34, wide: 8, faceRight: true,
        carry: 'laptop', carryY: -6, talk: talkRobot, hack: hackRobot, onBlock: robotBlocked });
    },
    async meetHadar() {
      await say([{ who: 'hadar', text: "Finally. My phone says my laptop is right here. On this campus." },
        { who: 'hadar', text: "And it's moving. Either the squirrel learned to drive, or..." }]);
      E.focus(384, 340); await E.wait(1.4);
      await say([{ who: 'erez', text: "...or it's riding in that delivery robot." },
        { who: 'hadar', text: 'My laptop is taking a campus tour. Without me.' },
        { who: 'einav', text: 'Hadar! Did you see July?' },
        { who: 'hadar', text: 'A dog, a squirrel and a very rude crow ran through here an hour ago. It has been a weird Saturday.' },
        { who: 'hadar', text: 'The gate is locked. But locks are just puzzles.' }]);
      E.focus(null);
      E.removeNpc('hadar'); E.join('hadar'); set('hadarJoined');
      ui.toast('HADAR JOINED! Her power: HACK. Press A near a gadget with a blinking light.', 6);
    },
    async enter() {
      if (flag('tIntro')) return;
      await E.cutscene(async () => {
        set('tIntro'); E.setClock('18:00');
        await ui.card('Chapter 5 · 18:00', 'Tech Campus');
        E.focus(384, 170); await E.wait(0.6);
        await PLACE.campus.meetHadar();
      });
    },
    goal() {
      if (!flag('hadarJoined')) return { text: 'Talk to Hadar', at: npc('hadar') };
      if (!flag('gateOpen')) return { text: 'Hack the gate keypad (SWAP to Hadar)', at: npc('gate'), july: 'Gate. Locked. Curly-hair lady has a magic phone.' };
      const r = npc('robot'); if (!r) return null;
      if (r.blocked) return { text: 'Hack the stuck robot (Hadar)', at: r, july: 'Robot is stuck. Phone lady: now!' };
      return { text: 'Block the robot with a crate (Erez), then hack it', at: r, july: 'Rolling box. Never stops. Put a box in front of the box.' };
    },
  },

  oak: {
    build() {
      E.addNpc({ id: 'squirrel', img: img('squirrel_big'), x: 384, y: 352, talk: talkSquirrel, wide: 6 });
      E.addNpc({ id: 'july', sheet: E.IMG['sprites/july'], x: 404, y: 384, dir: 'up', talk: () => say([{ who: 'july', text: flag('theEnd') ? 'Best. Saturday. Ever.' : 'Bird. Bad. Squirrel. ...Okay.' }]) });
      E.addNpc({ id: 'babies', img: img('babies'), x: 382, y: 331, z: 100, solid: false, bob: true });
      E.addNpc({ id: 'box', img: img('props/oak/sprinkler_box'), x: 660, y: 420, hack: hackOakSprinklers, wide: 6 });
      E.addNpc({ id: 'sprinkler', img: img('props/campus/sprinkler'), x: 500, y: 300, solid: false, flat: true, spray: 0, off: true });
      E.addNpc({ id: 'nest', img: img('props/oak/nest'), x: 452, y: 332, z: flag('nestDown') ? 0 : 92, solid: false, carry: flag('laptopFell') ? null : 'laptop', carryY: 2 });
      if (flag('laptopFell') && !flag('finale')) E.addItem({ id: 'laptop', x: 52, y: 378, pick: gotLaptop });
      crow = null;
      if (!flag('crowGone')) {
        const perched = flag('crowNest') || !flag('oIntro'); // on its nest until the fight starts, and again after three hits
        E.addNpc({ id: 'crow', img: img(perched ? 'crow_perch' : 'crow_fly'), x: perched ? 452 : 384, y: perched ? 333 : 300, z: perched ? 104 : 90, solid: false, flip: true, fly: !perched });
        crow = { mode: flag('crowNest') ? 'nest' : flag('oIntro') ? 'circle' : 'wait', t: 0, ang: 0 };
      }
      swoopT = 3;
    },
    async enter() {
      if (flag('oIntro')) { if (!flag('crowGone')) musicMood('tense'); return; }
      await E.cutscene(async () => {
        set('oIntro'); E.setClock('20:30'); musicMood('tense');
        await ui.card('Finale · 20:30', 'The Big Oak');
        E.focus(384, 300);
        await say([{ who: 'july', text: 'Got you. Squirrel.' }, { who: 'barak', text: 'July! You found the Squirrel!' }]);
        const b = npc('babies'); b.bubble = 'squeak!'; SFX.coo(); await E.wait(1.2); b.bubble = '';
        await ui.comic(REVEAL);
        await say([{ who: 'hadar', text: 'It was decorating the nest. With my laptop. As a nightlight. ...Honestly? Fair.' },
          { who: 'erez', text: 'And that crow has been robbing it all day.' },
          { who: 'einav', text: 'Nobody bullies a family on my watch.' },
          { who: 'july', text: '...Fine. Just this once.' },
          { who: 'barak', text: "Team! Einav, lure that crow down with a pancake. I'll do the rest!" }]);
        E.focus(null);
        if (crow) { crow.mode = 'circle'; const c = crowNpc(); c.img = img('crow_fly'); c.fly = true; c.bubble = 'CAW!'; c.bubbleT = 1.5; SFX.caw(); }
      });
    },
    goal() {
      if (flag('theEnd')) return null;
      if (!flag('crowNest')) {
        const c = crowNpc(), n = E.S.flags.crowHits || 0;
        return { text: `Pancake down (Einav), then kick the Crow (Barak): ${n}/3`, at: crow && crow.mode === 'eat' ? c : null, july: 'Pancake down. Bird comes. Ball. Bonk.' };
      }
      if (!flag('lookNest')) return { text: 'Look closely at the nest (Eitan)', at: npc('nest'), july: 'Glasses boy. Look up. Find the trick.' };
      if (!flag('crowGone')) return { text: 'Hack the sprinkler box (Hadar)', at: npc('box'), july: 'Water. Bird. Bird hates water.' };
      if (!E.builtGap(0)) return { text: 'Build a bridge over the creek (Erez)', at: { x: 113, y: 376 }, july: 'Crate. Creek. Bridge. Laptop.' };
      return { text: 'Grab the laptop!', at: { x: 52, y: 378 }, july: 'Shiny thing. Grab it. Then: pancakes.' };
    },
    tick(dt) {
      if (!crow || flag('crowGone') || E.busy || ui.talking()) return;
      const c = crowNpc(); if (!c) return;
      crow.t += dt;
      if (crow.mode === 'circle') {
        crow.ang += dt * 0.8; c.x = 384 + Math.cos(crow.ang) * 170; c.y = 280 + Math.sin(crow.ang) * 100; c.z = 90; c.flip = Math.sin(crow.ang) > 0;
        swoopT -= dt; if (swoopT <= 0) { swoopT = 4.5 + Math.random() * 2; E.swoop(E.P.x, E.P.y); }
        const s = E.snack;
        if (s && !s.by && s.t > 0.3) { s.by = 'crow'; crow.mode = 'dive'; crow.t = 0; SFX.caw(); c.bubble = 'CAW!'; c.bubbleT = 1; }
      } else if (crow.mode === 'dive') {
        const s = E.snack; if (!s) { crow.mode = 'circle'; return; }
        const dx = s.x + 8 - c.x, dy = s.y - c.y, L = Math.hypot(dx, dy) || 1, st = 220 * dt;
        c.z = Math.max(0, c.z - 160 * dt); c.flip = dx > 0;
        if (L <= st) { c.x = s.x + 8; c.y = s.y; } else { c.x += dx / L * st; c.y += dy / L * st; }
        if (L <= st && c.z === 0) { crow.mode = 'eat'; crow.t = 0; c.img = img('crow_peck'); c.fly = false; c.kick = hitCrow; c.wide = 12; c.tall = 18; if (lead() !== 'barak') ui.toast('The Crow is eating! Quick: SWAP to Barak and kick!', 3); }
      } else if (crow.mode === 'eat') {
        if (crow.t > 7) { E.eatSnack(); c.kick = null; c.img = img('crow_fly'); c.z = 50; c.fly = true; crow.mode = 'circle'; c.bubble = 'Burp.'; c.bubbleT = 1.2; }
      }
    },
    look() {
      if (!flag('crowNest') || flag('lookNest')) return;
      E.cutscene(async () => {
        set('lookNest');
        await say([{ who: 'eitan', text: 'Look! The nest is right above a garden sprinkler. And there is the control box, by the mushrooms.' },
          { who: 'hadar', text: 'Oh, I can work with that.' }]);
      });
    },
    built(i) {
      E.sticker('builder');
      if (i === 0) E.cutscene(() => say([{ who: 'erez', text: 'Creek: bridged. Go get your laptop, Hadar.' }]));
    },
  },
};

/* ================= the hooks the engine calls ================= */
const here = () => PLACE[E.S.area] || {};
const nextPlace = () => !flag('ch1') ? 'home' : !flag('eitanJoined') ? 'park' : !flag('controllerBack') ? 'market' : !flag('headphonesBack') ? 'canals'
  : !flag('laptopStolen') ? 'campus' : !flag('branchMoved') ? 'park' : !flag('theEnd') ? 'oak' : null;
export function build(id) { PLACE[id].build(); }
export function enter(id) { const p = PLACE[id]; if (p.enter) p.enter(); }
export function goal() {
  const p = here(), gl = p.goal ? p.goal() : null;
  if (gl) return gl;
  const next = nextPlace(); if (!next || next === E.S.area) return null;
  const e = E.area.exits.find(x => x.to === next);
  return { text: `The story goes on at ${AREAS[next].name}. Use the MAP!`, at: e ? { x: (e.rect[0] + e.rect[2]) / 2, y: (e.rect[1] + e.rect[3]) / 2 } : null, july: 'Big paper map. MAP button. Honestly, humans.' };
}
export function exit(e) { const p = here(); return p.exit ? p.exit(e) : true; }
export function tick(dt) { const p = here(); if (p.tick) p.tick(dt); }
export function onLook() { const p = here(); if (p.look) p.look(); }
export function onSnack(s) { const p = here(); if (p.snack) p.snack(s); }
export function onBuild(i) { const p = here(); if (p.built) p.built(i); }
export function trails(on) { const p = here(); return p.trails ? p.trails(on) : []; }
