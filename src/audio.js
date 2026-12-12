// Chiptune sound effects and a tiny music loop, all synthesised with WebAudio (no sound files).
let ac = null, master = null, musicOn = false;
export let muted = false;

export function audioOn() {
  try {
    if (!ac) {
      ac = new (window.AudioContext || window.webkitAudioContext)();
      master = ac.createGain(); master.gain.value = muted ? 0 : 0.4; master.connect(ac.destination);
    }
    if (ac.state === 'suspended') ac.resume();
    if (!musicOn) { musicOn = true; music(); }
  } catch (e) { /* no audio on this device */ }
}
export function toggleMute() { muted = !muted; audioOn(); if (master) master.gain.value = muted ? 0 : 0.4; return muted; }

function tone(f, d, type = 'square', v = 0.15, slide = 0, delay = 0) {
  if (!ac) return;
  const t0 = ac.currentTime + delay, o = ac.createOscillator(), gn = ac.createGain();
  o.type = type; o.frequency.setValueAtTime(f, t0);
  if (slide) o.frequency.exponentialRampToValueAtTime(Math.max(40, f + slide), t0 + d);
  gn.gain.setValueAtTime(v, t0); gn.gain.exponentialRampToValueAtTime(0.0008, t0 + d);
  o.connect(gn); gn.connect(master); o.start(t0); o.stop(t0 + d + 0.03);
}
export const SFX = {
  treat: () => { tone(988, 0.07, 'square', 0.12); tone(1319, 0.12, 'square', 0.12, 0, 0.06); },
  item: () => { [659, 784, 988, 1319].forEach((f, i) => tone(f, 0.12, 'square', 0.1, 0, i * 0.07)); },
  honk: () => { tone(330, 0.22, 'sawtooth', 0.16, -140); tone(300, 0.25, 'sawtooth', 0.12, -120, 0.18); },
  ring: () => { tone(1800, 0.06, 'square', 0.06); tone(1800, 0.06, 'square', 0.06, 0, 0.1); },
  hit: () => tone(180, 0.25, 'square', 0.2, -120),
  kick: () => { tone(140, 0.08, 'triangle', 0.3, -60); },
  bonk: () => { tone(400, 0.06, 'square', 0.1, -200); },
  lens: () => { [523, 784, 1047].forEach((f, i) => tone(f, 0.18, 'triangle', 0.12, 0, i * 0.05)); },
  swap: () => { tone(500, 0.05, 'square', 0.08); tone(750, 0.07, 'square', 0.08, 0, 0.05); },
  join: () => { [523, 659, 784, 1047, 784, 1047].forEach((f, i) => tone(f, 0.16, 'square', 0.12, 0, i * 0.1)); },
  gate: () => { tone(220, 0.15, 'sawtooth', 0.1, 120); },
  blip: () => tone(520 + Math.random() * 120, 0.025, 'square', 0.04),
  flip: () => { tone(300, 0.14, 'triangle', 0.13, 520); tone(700, 0.05, 'square', 0.04, 0, 0.1); },
  snack: () => { tone(620, 0.06, 'square', 0.1, 300); tone(900, 0.08, 'triangle', 0.1, 0, 0.06); },
  build: () => { tone(110, 0.12, 'square', 0.22, -40); tone(160, 0.08, 'triangle', 0.15, 0, 0.08); },
  hack: () => { [880, 1175, 990, 1480, 1320].forEach((f, i) => tone(f, 0.05, 'square', 0.06, 0, i * 0.05)); },
  caw: () => { tone(520, 0.18, 'sawtooth', 0.14, -260); tone(480, 0.2, 'sawtooth', 0.12, -240, 0.22); },
  quack: () => { tone(300, 0.1, 'square', 0.12, -90); tone(280, 0.12, 'square', 0.1, -90, 0.13); },
  coo: () => { tone(420, 0.14, 'triangle', 0.1, -60); tone(380, 0.16, 'triangle', 0.08, -50, 0.16); },
  bell: () => { [523, 1047, 1568].forEach((f, i) => tone(f, 1.4 - i * 0.3, 'triangle', 0.16 - i * 0.04)); },
  splash: () => { for (let i = 0; i < 8; i++) tone(300 + Math.random() * 1400, 0.08, 'square', 0.04, -200, i * 0.02); },
  sticker: () => { [784, 988, 1175, 1568, 1319, 1568].forEach((f, i) => tone(f, 0.14, 'square', 0.09, 0, i * 0.08)); },
  acorn: () => { [1319, 1568, 1976, 2637].forEach((f, i) => tone(f, 0.1, 'triangle', 0.12, 0, i * 0.05)); },
  buy: () => { tone(1568, 0.08, 'square', 0.1); tone(2093, 0.2, 'square', 0.1, 0, 0.08); },
  beep: () => { tone(1200, 0.07, 'square', 0.07); tone(900, 0.1, 'square', 0.07, 0, 0.09); },
  whoosh: () => { tone(900, 0.35, 'sawtooth', 0.05, -700); },
  heal: () => { [659, 880, 1319].forEach((f, i) => tone(f, 0.12, 'triangle', 0.12, 0, i * 0.06)); },
  mower: () => tone(90, 0.12, 'sawtooth', 0.05, 10),
};

// the music loop; 'tense' plays faster in a minor key for the finale
let mood = 'calm';
export function musicMood(m) { mood = m; }
function music() {
  const mf = n => 440 * Math.pow(2, (n - 69) / 12);
  const SONGS = {
    calm: { step: 0.16, bass: [48, 48, 45, 45, 41, 41, 43, 43], arp: [[60, 64, 67, 72], [57, 60, 64, 69], [53, 57, 60, 65], [55, 59, 62, 67]] },
    tense: { step: 0.12, bass: [45, 45, 41, 41, 43, 43, 40, 40], arp: [[57, 60, 64, 69], [53, 57, 60, 65], [55, 59, 62, 67], [52, 56, 59, 64]] },
  };
  let n = 0, next = ac.currentTime + 0.1;
  setInterval(() => {
    const { step, bass, arp } = SONGS[mood];
    while (next < ac.currentTime + 0.4) {
      const bar = (n >> 3) % 4, s = n % 8, at = next - ac.currentTime;
      if (s % 2 === 0) tone(mf(bass[(bar * 2 + (s > 3 ? 1 : 0)) % 8]), step * 1.8, 'triangle', 0.08, 0, at);
      tone(mf(arp[bar][s % 4] + (s > 3 ? 12 : 0)), step * 0.8, 'square', 0.022, 0, at);
      if (s === 0 && bar % 2 === 0) tone(mf(arp[bar][2] + 12), step * 3, 'square', 0.028, 0, at);
      if (mood === 'tense' && s % 4 === 2) tone(70, 0.05, 'square', 0.06, -30, at);
      n++; next += step;
    }
  }, 100);
}
