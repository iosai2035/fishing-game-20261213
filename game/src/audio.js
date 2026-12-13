// Lantern Cove — synthesized WebAudio sound effects. No audio assets: every
// cue is oscillators and filtered noise shaped in code, created lazily on the
// first user gesture so browsers never block an AudioContext.

let ctx = null;
let master = null;
let muted = false;

export function setMuted(value) { muted = value; }
export function isMuted() { return muted; }

function ensureContext() {
  if (ctx) { if (ctx.state === 'suspended') ctx.resume(); return ctx; }
  const AC = typeof window !== 'undefined' && (window.AudioContext || window.webkitAudioContext);
  if (!AC) return null;
  ctx = new AC();
  master = ctx.createGain();
  master.gain.value = 0.5;
  master.connect(ctx.destination);
  return ctx;
}

function tone({ freq = 440, end = null, type = 'sine', dur = 0.2, gain = 0.2, delay = 0 }) {
  if (muted || !ensureContext()) return;
  const t0 = ctx.currentTime + delay;
  const osc = ctx.createOscillator();
  const env = ctx.createGain();
  osc.type = type;
  osc.frequency.setValueAtTime(freq, t0);
  if (end) osc.frequency.exponentialRampToValueAtTime(Math.max(20, end), t0 + dur);
  env.gain.setValueAtTime(0, t0);
  env.gain.linearRampToValueAtTime(gain, t0 + 0.012);
  env.gain.exponentialRampToValueAtTime(0.0001, t0 + dur);
  osc.connect(env).connect(master);
  osc.start(t0);
  osc.stop(t0 + dur + 0.05);
}

function noiseBurst({ dur = 0.3, gain = 0.25, freq = 900, q = 0.8, delay = 0, sweepTo = null }) {
  if (muted || !ensureContext()) return;
  const t0 = ctx.currentTime + delay;
  const len = Math.max(1, Math.floor(ctx.sampleRate * dur));
  const buffer = ctx.createBuffer(1, len, ctx.sampleRate);
  const data = buffer.getChannelData(0);
  for (let i = 0; i < len; i++) data[i] = (Math.random() * 2 - 1) * (1 - i / len);
  const src = ctx.createBufferSource();
  src.buffer = buffer;
  const filter = ctx.createBiquadFilter();
  filter.type = 'bandpass';
  filter.frequency.setValueAtTime(freq, t0);
  if (sweepTo) filter.frequency.exponentialRampToValueAtTime(sweepTo, t0 + dur);
  filter.Q.value = q;
  const env = ctx.createGain();
  env.gain.setValueAtTime(gain, t0);
  env.gain.exponentialRampToValueAtTime(0.0001, t0 + dur);
  src.connect(filter).connect(env).connect(master);
  src.start(t0);
}

// The named cues the game calls. Each is a tiny arrangement, not one beep.
export const sfx = {
  castWhoosh() { noiseBurst({ dur: 0.45, gain: 0.16, freq: 500, sweepTo: 1800, q: 1.6 }); },
  splash(big = false) {
    noiseBurst({ dur: big ? 0.55 : 0.35, gain: big ? 0.34 : 0.22, freq: 1100, sweepTo: 320, q: 0.7 });
    tone({ freq: 320, end: 120, type: 'sine', dur: 0.25, gain: 0.1 });
  },
  nibble() { tone({ freq: 660, end: 520, type: 'triangle', dur: 0.09, gain: 0.08 }); },
  plip() {
    // The bobber touching down: a soft hollow drop, distinct from a splash.
    tone({ freq: 740, end: 300, type: 'sine', dur: 0.14, gain: 0.12 });
    noiseBurst({ dur: 0.16, gain: 0.08, freq: 1500, sweepTo: 600, q: 1.2 });
  },
  biteAlert() {
    tone({ freq: 988, type: 'square', dur: 0.12, gain: 0.1 });
    tone({ freq: 1319, type: 'square', dur: 0.18, gain: 0.1, delay: 0.11 });
    noiseBurst({ dur: 0.4, gain: 0.3, freq: 1300, sweepTo: 350 });
  },
  hook() { tone({ freq: 220, end: 440, type: 'triangle', dur: 0.16, gain: 0.16 }); },
  reelClick(tension01) {
    // Click pitch climbs with line tension — you can hear the danger zone.
    tone({ freq: 900 + tension01 * 1400, type: 'square', dur: 0.03, gain: 0.045 });
  },
  strain() { tone({ freq: 140, end: 110, type: 'sawtooth', dur: 0.18, gain: 0.05 }); },
  snap() {
    noiseBurst({ dur: 0.12, gain: 0.4, freq: 2600, q: 2 });
    tone({ freq: 1500, end: 200, type: 'sawtooth', dur: 0.3, gain: 0.12 });
  },
  escape() { tone({ freq: 520, end: 240, type: 'triangle', dur: 0.4, gain: 0.12 }); },
  caught(legendary = false) {
    const notes = legendary ? [523, 659, 784, 1047, 1319] : [523, 659, 784, 1047];
    notes.forEach((freq, i) => tone({ freq, type: 'triangle', dur: 0.34, gain: 0.16, delay: i * 0.11 }));
    noiseBurst({ dur: 0.5, gain: 0.18, freq: 900, sweepTo: 300, delay: 0.05 });
  },
  coin() {
    tone({ freq: 1568, type: 'square', dur: 0.07, gain: 0.07 });
    tone({ freq: 2093, type: 'square', dur: 0.16, gain: 0.07, delay: 0.07 });
  },
  buy() { sfx.coin(); tone({ freq: 784, type: 'triangle', dur: 0.2, gain: 0.12, delay: 0.14 }); },
  denied() { tone({ freq: 196, type: 'square', dur: 0.16, gain: 0.09 }); },
  ui() { tone({ freq: 740, type: 'triangle', dur: 0.06, gain: 0.06 }); },
};
