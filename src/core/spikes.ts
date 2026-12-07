// Spears in the floor (stage 3): down -> warning (tips show) -> up, over and over.
export type SpikePhase = 'down' | 'warn' | 'up';
export type SpikeParams = { down: number; warn: number; up: number };

/** `shift` moves a group's cycle, in seconds. */
export function spikePhase(time: number, shift: number, p: SpikeParams): SpikePhase {
  const t = (time + shift) % (p.down + p.warn + p.up);
  return t < p.down ? 'down' : t < p.down + p.warn ? 'warn' : 'up';
}
