import type { SpeciesId } from '../game/species';

/**
 * Tiny Web Audio synthesiser – every sound is generated at runtime, so there are
 * no audio assets to load. Swap any function for sample playback later.
 */
let ctx: AudioContext | null = null;
let enabled = true;

export const setSoundEnabled = (on: boolean) => {
  enabled = on;
};

const ac = () => {
  if (!enabled) return null;
  if (!ctx) {
    const Ctor = window.AudioContext ?? (window as unknown as { webkitAudioContext: typeof AudioContext }).webkitAudioContext;
    if (!Ctor) return null;
    ctx = new Ctor();
  }
  if (ctx.state === 'suspended') void ctx.resume();
  return ctx;
};

interface ToneOpts {
  type?: OscillatorType;
  freq: number;
  to?: number;
  dur: number;
  vol?: number;
  delay?: number;
  attack?: number;
}

function tone({ type = 'sine', freq, to, dur, vol = 0.15, delay = 0, attack = 0.01 }: ToneOpts) {
  const a = ac();
  if (!a) return;
  const t0 = a.currentTime + delay;
  const osc = a.createOscillator();
  const g = a.createGain();
  osc.type = type;
  osc.frequency.setValueAtTime(freq, t0);
  if (to) osc.frequency.exponentialRampToValueAtTime(to, t0 + dur);
  g.gain.setValueAtTime(0.0001, t0);
  g.gain.exponentialRampToValueAtTime(vol, t0 + attack);
  g.gain.exponentialRampToValueAtTime(0.0001, t0 + dur);
  osc.connect(g).connect(a.destination);
  osc.start(t0);
  osc.stop(t0 + dur + 0.05);
}

function noise(dur: number, vol: number, freq: number, delay = 0, lfoHz = 0) {
  const a = ac();
  if (!a) return;
  const t0 = a.currentTime + delay;
  const buf = a.createBuffer(1, Math.ceil(a.sampleRate * dur), a.sampleRate);
  const data = buf.getChannelData(0);
  for (let i = 0; i < data.length; i++) data[i] = Math.random() * 2 - 1;
  const src = a.createBufferSource();
  src.buffer = buf;
  const filter = a.createBiquadFilter();
  filter.type = 'lowpass';
  filter.frequency.value = freq;
  const g = a.createGain();
  g.gain.setValueAtTime(0.0001, t0);
  g.gain.exponentialRampToValueAtTime(vol, t0 + 0.05);
  g.gain.exponentialRampToValueAtTime(0.0001, t0 + dur);
  if (lfoHz) {
    const lfo = a.createOscillator();
    const lfoGain = a.createGain();
    lfo.frequency.value = lfoHz;
    lfoGain.gain.value = vol * 0.8;
    lfo.connect(lfoGain).connect(g.gain);
    lfo.start(t0);
    lfo.stop(t0 + dur);
  }
  src.connect(filter).connect(g).connect(a.destination);
  src.start(t0);
}

const voices: Record<SpeciesId, () => void> = {
  cat: () => {
    tone({ type: 'triangle', freq: 600, to: 900, dur: 0.18, vol: 0.12 });
    tone({ type: 'triangle', freq: 900, to: 520, dur: 0.3, vol: 0.12, delay: 0.17 });
  },
  dog: () => {
    tone({ type: 'square', freq: 260, to: 170, dur: 0.12, vol: 0.08 });
    tone({ type: 'square', freq: 280, to: 180, dur: 0.12, vol: 0.08, delay: 0.18 });
  },
  rabbit: () => {
    tone({ type: 'sine', freq: 1400, to: 1900, dur: 0.07, vol: 0.08 });
    tone({ type: 'sine', freq: 1500, to: 2100, dur: 0.07, vol: 0.08, delay: 0.1 });
  },
  panda: () => tone({ type: 'sawtooth', freq: 160, to: 120, dur: 0.35, vol: 0.06 }),
  penguin: () => {
    tone({ type: 'square', freq: 520, dur: 0.1, vol: 0.07 });
    tone({ type: 'square', freq: 520, dur: 0.12, vol: 0.07, delay: 0.16 });
  },
};

export const sfx = {
  voice: (s: SpeciesId) => voices[s](),
  purr: () => noise(1.1, 0.08, 220, 0, 24),
  chomp: () => {
    for (let i = 0; i < 3; i++) noise(0.08, 0.15, 1400, i * 0.16);
  },
  coin: () => {
    tone({ type: 'square', freq: 988, dur: 0.08, vol: 0.06 });
    tone({ type: 'square', freq: 1319, dur: 0.2, vol: 0.06, delay: 0.08 });
  },
  pop: () => tone({ type: 'sine', freq: 400, to: 900, dur: 0.1, vol: 0.12 }),
  boing: () => tone({ type: 'sine', freq: 180, to: 520, dur: 0.25, vol: 0.14 }),
  yay: () => [523, 659, 784, 1047].forEach((f, i) => tone({ type: 'triangle', freq: f, dur: 0.18, vol: 0.1, delay: i * 0.08 })),
  sad: () => tone({ type: 'triangle', freq: 500, to: 260, dur: 0.6, vol: 0.1 }),
  surprise: () => tone({ type: 'sine', freq: 500, to: 1400, dur: 0.15, vol: 0.12 }),
  yuck: () => tone({ type: 'sawtooth', freq: 200, to: 120, dur: 0.35, vol: 0.07 }),
  clap: () => {
    noise(0.12, 0.3, 4000);
    tone({ type: 'triangle', freq: 880, dur: 0.15, vol: 0.08, delay: 0.05 });
  },
  snore: () => noise(1.4, 0.05, 300, 0, 2),
  whoosh: () => noise(0.25, 0.08, 2500),
  click: () => tone({ type: 'sine', freq: 700, dur: 0.05, vol: 0.06 }),
};
