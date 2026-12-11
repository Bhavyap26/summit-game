/**
 * Zero-asset sound design: every SFX is synthesized with the Web Audio API.
 */
let ctx: AudioContext | null = null;
let master: GainNode | null = null;
let muted = false;

export function setMuted(m: boolean) {
  muted = m;
}

function ac(): AudioContext | null {
  if (muted) return null;
  if (!ctx) {
    const AC = window.AudioContext ?? (window as unknown as { webkitAudioContext?: typeof AudioContext }).webkitAudioContext;
    if (!AC) return null;
    ctx = new AC();
    master = ctx.createGain();
    master.gain.value = 0.5;
    // gentle compressor keeps layered sounds from clipping
    const comp = ctx.createDynamicsCompressor();
    master.connect(comp).connect(ctx.destination);
  }
  if (ctx.state === 'suspended') void ctx.resume();
  return ctx;
}

interface ToneOpts {
  freq: number;
  type?: OscillatorType;
  start?: number;
  dur?: number;
  vol?: number;
  attack?: number;
  slideTo?: number;
}

function tone(c: AudioContext, o: ToneOpts) {
  const t0 = c.currentTime + (o.start ?? 0);
  const dur = o.dur ?? 0.15;
  const osc = c.createOscillator();
  const g = c.createGain();
  osc.type = o.type ?? 'sine';
  osc.frequency.setValueAtTime(o.freq, t0);
  if (o.slideTo) osc.frequency.exponentialRampToValueAtTime(o.slideTo, t0 + dur);
  const vol = o.vol ?? 0.3;
  g.gain.setValueAtTime(0.0001, t0);
  g.gain.exponentialRampToValueAtTime(vol, t0 + (o.attack ?? 0.005));
  g.gain.exponentialRampToValueAtTime(0.0001, t0 + dur);
  osc.connect(g).connect(master!);
  osc.start(t0);
  osc.stop(t0 + dur + 0.05);
}

function noise(c: AudioContext, start: number, dur: number, vol: number, freq: number) {
  const t0 = c.currentTime + start;
  const len = Math.floor(c.sampleRate * dur);
  const buf = c.createBuffer(1, len, c.sampleRate);
  const d = buf.getChannelData(0);
  for (let i = 0; i < len; i++) d[i] = (Math.random() * 2 - 1) * (1 - i / len);
  const src = c.createBufferSource();
  src.buffer = buf;
  const f = c.createBiquadFilter();
  f.type = 'lowpass';
  f.frequency.value = freq;
  const g = c.createGain();
  g.gain.value = vol;
  src.connect(f).connect(g).connect(master!);
  src.start(t0);
}

export const sfx = {
  /** Soft, woody click on tile select. */
  click(pitch = 0) {
    const c = ac(); if (!c) return;
    const f = 880 * Math.pow(2, pitch / 12);
    tone(c, { freq: f, type: 'triangle', dur: 0.07, vol: 0.18, slideTo: f * 0.7 });
    noise(c, 0, 0.02, 0.08, 3000);
  },
  /** Muted tick for deselect / blocked taps. */
  tick() {
    const c = ac(); if (!c) return;
    tone(c, { freq: 420, type: 'sine', dur: 0.05, vol: 0.12 });
  },
  /** Rising harmonic chime — row locked in. `step` raises pitch per row. */
  lock(step = 0) {
    const c = ac(); if (!c) return;
    const base = 523.25 * Math.pow(2, (step * 2) / 12);
    [1, 2, 3].forEach((h, i) => tone(c, { freq: base * h, type: 'sine', start: i * 0.03, dur: 0.5, vol: 0.18 / h }));
  },
  /** Low thud on wrong sum. */
  thud() {
    const c = ac(); if (!c) return;
    tone(c, { freq: 140, type: 'sine', dur: 0.35, vol: 0.5, slideTo: 55 });
    tone(c, { freq: 90, type: 'triangle', dur: 0.25, vol: 0.25, slideTo: 45 });
    noise(c, 0, 0.08, 0.15, 400);
  },
  /** Buzz for invalid submit. */
  error() {
    const c = ac(); if (!c) return;
    tone(c, { freq: 180, type: 'square', dur: 0.12, vol: 0.08 });
    tone(c, { freq: 160, type: 'square', start: 0.1, dur: 0.14, vol: 0.08 });
  },
  /** Celebratory arpeggio + shimmer on win. */
  win() {
    const c = ac(); if (!c) return;
    const notes = [523.25, 659.25, 783.99, 1046.5, 1318.5, 1568];
    notes.forEach((f, i) => {
      tone(c, { freq: f, type: 'triangle', start: i * 0.07, dur: 0.35, vol: 0.22 });
      tone(c, { freq: f * 2, type: 'sine', start: i * 0.07, dur: 0.25, vol: 0.06 });
    });
    [1046.5, 1318.5, 1568, 2093].forEach((f) => tone(c, { freq: f, type: 'sine', start: 0.45, dur: 1.2, vol: 0.09, attack: 0.02 }));
  },
  /** Descending minor phrase on loss. */
  lose() {
    const c = ac(); if (!c) return;
    [392, 349.23, 311.13, 261.63].forEach((f, i) => tone(c, { freq: f, type: 'triangle', start: i * 0.14, dur: 0.4, vol: 0.2 }));
  },
  /** Countdown tick; rises in pitch as time runs out (n = seconds left). */
  countdown(n: number) {
    const c = ac(); if (!c) return;
    tone(c, { freq: 500 + (6 - n) * 90, type: "square", dur: 0.08, vol: 0.09 + (5 - n) * 0.02 });
  },
  /** Rarity chime: rarer answer = higher pitch + sparkle. */
  rarity(r: number) {
    const c = ac(); if (!c) return;
    const f = 440 + (100 - r) * 7;
    [1, 1.5, 2].forEach((m, i) => tone(c, { freq: f * m, type: "sine", start: i * 0.05, dur: 0.45, vol: 0.2 / (i + 1) }));
    if (r <= 10) [2, 2.5, 3, 4].forEach((m, i) => tone(c, { freq: f * m, type: "triangle", start: 0.2 + i * 0.06, dur: 0.4, vol: 0.08 }));
  },
  unlock() {
    const c = ac(); if (!c) return;
    [659.25, 987.77, 1318.5].forEach((f, i) => tone(c, { freq: f, type: 'sine', start: i * 0.09, dur: 0.6, vol: 0.2 }));
  },
};
