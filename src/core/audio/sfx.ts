import { Biquad, Reverb, SAMPLE_RATE, decay, env, fm, noise, saw, sine, sweepPhase, triangle } from './synth';

// Sound effects (GAME_FEEL 8). Modern, soft-edged sounds: FM bells and electric piano, filtered noise, sub thumps and a
// little reverb on the big ones. Each effect is a factory (filters keep per-render state) returning a function of time.
export type SfxId =
  | 'beamDragon' | 'beamTiger' | 'hit' | 'kill' | 'hurt' | 'jump' | 'land' | 'fall'
  | 'coin' | 'crystal' | 'heart' | 'chest' | 'gaugeFull' | 'special' | 'superSpecial' | 'transform'
  | 'bossIntro' | 'bossEnrage' | 'bossWarn' | 'explosion' | 'heartbeat' | 'click' | 'buy' | 'gameOver' | 'clear';

type Sample = (t: number, i: number) => number;
type SfxDef = { seconds: number; make: () => Sample; reverb?: number }; // reverb: wet amount, adds a tail

const bell = (t: number, hz: number, rate = 6) => fm(t, hz, 3.5, 1.4, 9) * env(t, 0.002, rate);
const epiano = (t: number, hz: number, rate = 5) => (fm(t, hz, 1, 1.6, 4) * 0.8 + fm(t, hz, 14, 0.5, 30) * 0.2) * env(t, 0.003, rate);
const at = (t: number, start: number) => t - start;
/** Plays `fn` for each note at its start time (arpeggios). */
const notes = (t: number, list: readonly (readonly [number, number])[], fn: (tt: number, hz: number) => number): number => {
  let s = 0;
  for (const [start, hz] of list) if (t >= start) s += fn(at(t, start), hz);
  return s;
};

export const SFX: Record<SfxId, SfxDef> = {
  // Beams: the tiger's is a bright zap, the dragon's a low rounded pulse
  beamTiger: { seconds: 0.11, make: () => { const bp = new Biquad('bp', 3000, 2); return (t, i) => (sine(sweepPhase(2000, 800, 0.11, t)) * 0.7 + bp.process(noise(i)) * 0.5) * env(t, 0.002, 34); } },
  beamDragon: { seconds: 0.16, make: () => { const lp = new Biquad('lp', 900, 1.5); return (t) => lp.process(saw(sweepPhase(300, 170, 0.16, t)) * 0.6 + sine(sweepPhase(150, 90, 0.16, t)) * 0.6) * env(t, 0.004, 20); } },
  hit: { seconds: 0.08, make: () => { const bp = new Biquad('bp', 1800, 1.2); return (t, i) => (bp.process(noise(i)) * 0.7 + sine(sweepPhase(260, 110, 0.08, t)) * 0.6) * decay(t, 55); } },
  kill: { seconds: 0.3, reverb: 0.15, make: () => { const lp = new Biquad('lp', 6000, 0.8); return (t, i) => { lp.set(6000 * Math.exp(-t * 11) + 250); return (lp.process(noise(i)) * 0.7 + sine(sweepPhase(420, 70, 0.25, t)) * 0.65) * decay(t, 12); }; } },
  hurt: { seconds: 0.4, reverb: 0.1, make: () => { const lp = new Biquad('lp', 700, 1); return (t, i) => (sine(sweepPhase(140, 45, 0.3, t)) * 0.9 + lp.process(noise(i) * 0.7 + saw(sweepPhase(180, 70, 0.3, t)) * 0.5)) * decay(t, 8); } },
  jump: { seconds: 0.2, make: () => { const bp = new Biquad('bp', 1200, 0.8); return (t, i) => (sine(sweepPhase(300, 640, 0.18, t)) * 0.5 + bp.process(noise(i)) * 0.25) * env(t, 0.01, 14); } },
  land: { seconds: 0.1, make: () => { const lp = new Biquad('lp', 500, 0.9); return (t, i) => (sine(sweepPhase(110, 60, 0.1, t)) * 0.8 + lp.process(noise(i)) * 0.5) * decay(t, 40); } },
  fall: { seconds: 0.6, reverb: 0.1, make: () => (t) => (sine(sweepPhase(520, 70, 0.55, t) + 0.03 * Math.sin(t * 40)) * 0.55 + triangle(sweepPhase(260, 35, 0.55, t)) * 0.3) * decay(t, 2.5) },
  // Pickups: bell tones
  coin: { seconds: 0.4, reverb: 0.12, make: () => (t) => notes(t, [[0, 1318.5], [0.07, 1976]], (tt, hz) => bell(tt, hz, 9)) * 0.5 },
  crystal: { seconds: 0.9, reverb: 0.3, make: () => (t) => notes(t, [[0, 784], [0.08, 988], [0.16, 1175], [0.24, 1568]], (tt, hz) => bell(tt, hz, 4)) * 0.4 },
  heart: { seconds: 0.5, reverb: 0.15, make: () => (t) => notes(t, [[0, 523], [0.1, 784]], (tt, hz) => epiano(tt, hz, 5)) * 0.6 },
  chest: { seconds: 0.7, reverb: 0.2, make: () => { const bp = new Biquad('bp', 500, 3); return (t, i) => bp.process(noise(i)) * 0.5 * env(t, 0.01, 12) * (t < 0.2 ? 1 : 0) + notes(t, [[0.15, 659], [0.25, 784], [0.35, 1047]], (tt, hz) => bell(tt, hz, 5)) * 0.4; } },
  gaugeFull: { seconds: 0.8, reverb: 0.25, make: () => (t) => notes(t, [[0, 523], [0.1, 659], [0.2, 784], [0.3, 1047]], (tt, hz) => epiano(tt, hz, 4) * 0.7 + bell(tt, hz * 2, 6) * 0.25) * 0.55 },
  // Specials and transformation: risers and booms
  special: { seconds: 0.7, reverb: 0.25, make: () => { const bp = new Biquad('bp', 800, 1.5); return (t, i) => { bp.set(500 + 5000 * t * t * 3); return (bp.process(noise(i)) * 0.6 + sine(sweepPhase(180, 700, 0.5, t)) * 0.4) * env(t, 0.15, 5); }; } },
  superSpecial: { seconds: 1.3, reverb: 0.35, make: () => { const bp = new Biquad('bp', 600, 1.2); const lp = new Biquad('lp', 1400, 1); return (t, i) => { bp.set(400 + 6000 * Math.min(1, t / 0.9) ** 2); return (bp.process(noise(i)) * 0.55 + lp.process(saw(sweepPhase(90, 360, 0.9, t))) * 0.5 + sine(sweepPhase(50, 38, 1.3, t)) * 0.6 * (t > 0.7 ? 1 : 0.2)) * env(t, 0.2, 2.2); }; } },
  transform: { seconds: 1.1, reverb: 0.35, make: () => { const bp = new Biquad('bp', 900, 4); return (t, i) => { bp.set(500 + 900 * Math.sin(t * 5)); return (bp.process(saw(sweepPhase(160, 120, 0.3, t) + 0.02 * Math.sin(t * 30))) * 0.9 * (t < 0.35 ? env(t, 0.03, 4) : 0) + notes(t, [[0.25, 392], [0.4, 523], [0.55, 659], [0.7, 784]], (tt, hz) => epiano(tt, hz, 3) * 0.5) + noise(i) * 0.05 * env(t, 0.2, 3)); }; } },
  // Bosses
  bossIntro: { seconds: 1.6, reverb: 0.45, make: () => { const lp = new Biquad('lp', 600, 2); return (t, i) => (lp.process(saw(sweepPhase(95, 42, 1.4, t) + 0.015 * Math.sin(t * 28)) * 0.8 + noise(i) * 0.25) + sine(sweepPhase(55, 35, 1.4, t)) * 0.6) * env(t, 0.1, 1.9); } },
  bossEnrage: { seconds: 0.9, reverb: 0.3, make: () => { const lp = new Biquad('lp', 1500, 2.5); return (t, i) => (lp.process(saw(sweepPhase(260, 85, 0.8, t) + 0.02 * Math.sin(t * 36)) + noise(i) * 0.25)) * 0.8 * env(t, 0.02, 3.2); } },
  bossWarn: { seconds: 0.25, make: () => (t) => notes(t, [[0, 1568], [0.11, 2093]], (tt, hz) => sine(tt * hz) * env(tt, 0.004, 22)) * 0.4 },
  explosion: { seconds: 0.9, reverb: 0.3, make: () => { const lp = new Biquad('lp', 5000, 0.8); return (t, i) => { lp.set(5000 * Math.exp(-t * 7) + 150); return (lp.process(noise(i)) * 0.9 + sine(sweepPhase(110, 32, 0.6, t)) * 0.8) * decay(t, 4.5); }; } },
  heartbeat: { seconds: 0.35, make: () => (t) => (sine(t * 58) * decay(t, 26) + (t > 0.15 ? sine((t - 0.15) * 50) * decay(t - 0.15, 24) * 0.8 : 0)) * 0.9 },
  // UI
  click: { seconds: 0.06, make: () => (t, i) => (sine(t * 1500) * 0.5 + noise(i) * 0.1) * decay(t, 80) },
  buy: { seconds: 0.6, reverb: 0.18, make: () => (t) => notes(t, [[0, 1175], [0.08, 1480], [0.16, 1976]], (tt, hz) => bell(tt, hz, 6)) * 0.45 },
  gameOver: { seconds: 2.0, reverb: 0.45, make: () => (t) => notes(t, [[0, 392], [0.4, 349], [0.8, 311], [1.2, 262]], (tt, hz) => epiano(tt, hz, 2.5)) * 0.55 },
  clear: { seconds: 1.8, reverb: 0.4, make: () => (t) => notes(t, [[0, 523], [0.14, 659], [0.28, 784], [0.42, 1047]], (tt, hz) => epiano(tt, hz, 2) * 0.6 + bell(tt, hz * 2, 3) * 0.3) * 0.5 },
};

export const SFX_IDS = Object.keys(SFX) as SfxId[];

/** Renders one effect (mono). Reverb effects get a longer tail. */
export function renderSfx(id: SfxId): Float32Array {
  const def = SFX[id];
  const tail = def.reverb ? 0.6 : 0;
  const n = Math.floor((def.seconds + tail) * SAMPLE_RATE);
  const fn = def.make();
  const dry = new Float32Array(n);
  for (let i = 0; i < n; i++) dry[i] = i < def.seconds * SAMPLE_RATE ? fn(i / SAMPLE_RATE, i) : 0;
  if (!def.reverb) return dry.map((v) => Math.max(-1, Math.min(1, v)));
  const l = new Float32Array(n);
  const r = new Float32Array(n);
  new Reverb(0.8, 0.3).process(dry, dry, l, r, 0, n, def.reverb * 3);
  const out = new Float32Array(n);
  let peak = 0;
  for (let i = 0; i < n; i++) {
    out[i] = (dry[i] ?? 0) + ((l[i] ?? 0) + (r[i] ?? 0)) * 0.5;
    peak = Math.max(peak, Math.abs(out[i] ?? 0));
  }
  const gain = peak > 0.95 ? 0.95 / peak : 1;
  return out.map((v) => v * gain);
}
