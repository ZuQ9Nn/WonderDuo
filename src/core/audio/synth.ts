// Tiny synth: every sound is a pure function of time written into a Float32Array (docs/tech/R3-audio.md, R3b-modern-audio.md).
export const SAMPLE_RATE = 32000;

export type Wave = (phase: number) => number; // phase in cycles; output -1..1

const TABLE_SIZE = 2048;
const SINE_TABLE = Float32Array.from({ length: TABLE_SIZE + 1 }, (_, i) => Math.sin((i / TABLE_SIZE) * Math.PI * 2));

/** Table-lookup sine (fast; the BGM renders millions of samples on phones). */
export const sine: Wave = (p) => {
  const x = (p - Math.floor(p)) * TABLE_SIZE;
  const i = Math.floor(x);
  const a = SINE_TABLE[i] ?? 0;
  return a + ((SINE_TABLE[i + 1] ?? a) - a) * (x - i);
};
export const square: Wave = (p) => (p % 1 < 0.5 ? 1 : -1);
export const pulse = (duty: number): Wave => (p) => (p % 1 < duty ? 1 : -1);
export const saw: Wave = (p) => 2 * (p - Math.floor(p)) - 1;
export const triangle: Wave = (p) => 4 * Math.abs(p - Math.floor(p) - 0.5) - 1;

/** Deterministic noise in -1..1 from an integer sample index (no Math.random: sounds are reproducible). */
export function noise(i: number): number {
  let x = (i * 374761393 + 668265263) | 0;
  x = Math.imul(x ^ (x >>> 13), 1274126177);
  return (((x ^ (x >>> 16)) >>> 0) / 4294967295) * 2 - 1;
}

/** Exponential fall from 1 at t = 0; `rate` is per second. */
export const decay = (t: number, rate: number): number => Math.exp(-t * rate);

/** Attack-then-decay envelope: a short linear rise, then an exponential fall. */
export function env(t: number, attack: number, rate: number): number {
  return t < attack ? t / attack : Math.exp(-(t - attack) * rate);
}

/** Phase (cycles) of a tone whose frequency glides exponentially f0 -> f1 over `T` seconds. */
export function sweepPhase(f0: number, f1: number, T: number, t: number): number {
  if (f0 === f1) return f0 * t;
  const k = Math.log(f1 / f0) / T;
  return (f0 * (Math.exp(k * t) - 1)) / k;
}

export const midiToHz = (m: number): number => 440 * 2 ** ((m - 69) / 12);

/** FM bell / electric piano voice: carrier + modulator, the modulation index fades with time. */
export function fm(t: number, hz: number, ratio: number, index: number, indexDecay: number): number {
  return sine(hz * t + index * Math.exp(-t * indexDecay) * sine(hz * ratio * t));
}

// --- filters ---

export type FilterType = 'lp' | 'hp' | 'bp';

/** Biquad filter (RBJ cookbook). Each render makes its own, so renders stay independent. */
export class Biquad {
  private b0 = 0;
  private b1 = 0;
  private b2 = 0;
  private a1 = 0;
  private a2 = 0;
  private x1 = 0;
  private x2 = 0;
  private y1 = 0;
  private y2 = 0;

  constructor(
    private readonly type: FilterType,
    fc: number,
    private readonly q = 0.707,
  ) {
    this.set(fc);
  }

  /** Moves the cutoff (for sweeps). */
  set(fc: number): void {
    const w = (2 * Math.PI * Math.min(fc, SAMPLE_RATE * 0.45)) / SAMPLE_RATE;
    const cos = Math.cos(w);
    const alpha = Math.sin(w) / (2 * this.q);
    const a0 = 1 + alpha;
    if (this.type === 'lp') {
      this.b0 = (1 - cos) / 2 / a0;
      this.b1 = (1 - cos) / a0;
      this.b2 = this.b0;
    } else if (this.type === 'hp') {
      this.b0 = (1 + cos) / 2 / a0;
      this.b1 = -(1 + cos) / a0;
      this.b2 = this.b0;
    } else {
      this.b0 = alpha / a0;
      this.b1 = 0;
      this.b2 = -alpha / a0;
    }
    this.a1 = (-2 * cos) / a0;
    this.a2 = (1 - alpha) / a0;
  }

  process(x: number): number {
    const y = this.b0 * x + this.b1 * this.x1 + this.b2 * this.x2 - this.a1 * this.y1 - this.a2 * this.y2;
    this.x2 = this.x1;
    this.x1 = x;
    this.y2 = this.y1;
    this.y1 = y;
    return y;
  }
}

// --- reverb ---

const COMBS = [1116, 1188, 1277, 1356, 1422, 1491, 1557, 1617];
const ALLPASS = [556, 441, 341, 225];
const SPREAD = 23;

class Comb {
  private readonly buf: Float32Array;
  private i = 0;
  private store = 0;
  constructor(size: number, private readonly feedback: number, private readonly damp: number) {
    this.buf = new Float32Array(size);
  }
  process(x: number): number {
    const out = this.buf[this.i] ?? 0;
    this.store = out * (1 - this.damp) + this.store * this.damp;
    this.buf[this.i] = x + this.store * this.feedback;
    if (++this.i >= this.buf.length) this.i = 0;
    return out;
  }
}

class Allpass {
  private readonly buf: Float32Array;
  private i = 0;
  constructor(size: number) {
    this.buf = new Float32Array(size);
  }
  process(x: number): number {
    const b = this.buf[this.i] ?? 0;
    const out = b - x;
    this.buf[this.i] = x + b * 0.5;
    if (++this.i >= this.buf.length) this.i = 0;
    return out;
  }
}

/** Stereo reverb (Freeverb layout: 8 combs and 4 all-passes per channel). `room` 0..1 is the tail length. */
export class Reverb {
  private readonly combs: [Comb[], Comb[]];
  private readonly all: [Allpass[], Allpass[]];

  constructor(room = 0.84, damp = 0.25) {
    const k = SAMPLE_RATE / 44100;
    const make = (extra: number) => ({
      combs: COMBS.map((n) => new Comb(Math.round((n + extra) * k), room, damp)),
      all: ALLPASS.map((n) => new Allpass(Math.round((n + extra) * k))),
    });
    const l = make(0);
    const r = make(SPREAD);
    this.combs = [l.combs, r.combs];
    this.all = [l.all, r.all];
  }

  /** Adds `wet` of the reverberated signal to out. in/out may be the same arrays. Processes [start, end). */
  process(inL: Float32Array, inR: Float32Array, outL: Float32Array, outR: Float32Array, start: number, end: number, wet: number): void {
    for (let i = start; i < end; i++) {
      const input = ((inL[i] ?? 0) + (inR[i] ?? 0)) * 0.015;
      let l = 0;
      let r = 0;
      for (const c of this.combs[0]) l += c.process(input);
      for (const c of this.combs[1]) r += c.process(input);
      for (const a of this.all[0]) l = a.process(l);
      for (const a of this.all[1]) r = a.process(r);
      outL[i] = (outL[i] ?? 0) + l * wet;
      outR[i] = (outR[i] ?? 0) + r * wet;
    }
  }
}

/** Renders `seconds` of `fn(t, i)` and keeps every sample inside -1..1. */
export function render(seconds: number, fn: (t: number, i: number) => number): Float32Array {
  const n = Math.max(1, Math.floor(seconds * SAMPLE_RATE));
  const out = new Float32Array(n);
  for (let i = 0; i < n; i++) out[i] = Math.max(-1, Math.min(1, fn(i / SAMPLE_RATE, i)));
  return out;
}
