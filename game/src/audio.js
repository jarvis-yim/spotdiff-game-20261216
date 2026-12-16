// Tiny WebAudio synth SFX. No assets. Created lazily on first user gesture.
let ac = null;
let muted = false;
export function setMuted(m) { muted = !!m; }
export function isMuted() { return muted; }
function ctx() {
  if (!ac) {
    const AC = window.AudioContext || window.webkitAudioContext;
    if (!AC) return null;
    ac = new AC();
  }
  if (ac.state === 'suspended') ac.resume();
  return ac;
}
function tone(freq, dur, type, vol, delay = 0, slideTo = null) {
  if (muted) return;
  const c = ctx(); if (!c) return;
  const t = c.currentTime + delay;
  const osc = c.createOscillator();
  const gain = c.createGain();
  osc.type = type; osc.frequency.setValueAtTime(freq, t);
  if (slideTo) osc.frequency.exponentialRampToValueAtTime(slideTo, t + dur);
  gain.gain.setValueAtTime(vol, t);
  gain.gain.exponentialRampToValueAtTime(0.0001, t + dur);
  osc.connect(gain); gain.connect(c.destination);
  osc.start(t); osc.stop(t + dur + 0.02);
}
export const sfx = {
  click() { tone(660, 0.07, 'triangle', 0.12); },
  found(streak = 0) {
    const base = 523 * Math.pow(1.059, Math.min(streak, 8));
    tone(base, 0.14, 'sine', 0.2);
    tone(base * 1.5, 0.2, 'sine', 0.18, 0.07);
  },
  wrong() { tone(180, 0.25, 'sawtooth', 0.14, 0, 110); },
  hint() { tone(880, 0.16, 'sine', 0.16); tone(1174, 0.22, 'sine', 0.14, 0.1); },
  levelClear() { [523, 659, 784, 1046].forEach((f, i) => tone(f, 0.24, 'triangle', 0.18, i * 0.11)); },
  gameOver() { [392, 330, 262, 196].forEach((f, i) => tone(f, 0.3, 'triangle', 0.16, i * 0.16)); },
  victory() { [523, 659, 784, 1046, 784, 1046, 1318].forEach((f, i) => tone(f, 0.3, 'triangle', 0.18, i * 0.13)); },
  tick() { tone(990, 0.05, 'square', 0.05); },
};
