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
};

function music() {
  const step = 0.16, mf = n => 440 * Math.pow(2, (n - 69) / 12);
  const bass = [48, 48, 45, 45, 41, 41, 43, 43];
  const arp = [[60, 64, 67, 72], [57, 60, 64, 69], [53, 57, 60, 65], [55, 59, 62, 67]];
  let n = 0, next = ac.currentTime + 0.1;
  setInterval(() => {
    while (next < ac.currentTime + 0.4) {
      const bar = (n >> 3) % 4, s = n % 8, at = next - ac.currentTime;
      if (s % 2 === 0) tone(mf(bass[(bar * 2 + (s > 3 ? 1 : 0)) % 8]), step * 1.8, 'triangle', 0.08, 0, at);
      tone(mf(arp[bar][s % 4] + (s > 3 ? 12 : 0)), step * 0.8, 'square', 0.022, 0, at);
      if (s === 0 && bar % 2 === 0) tone(mf(arp[bar][2] + 12), step * 3, 'square', 0.028, 0, at);
      n++; next += step;
    }
  }, 100);
}
