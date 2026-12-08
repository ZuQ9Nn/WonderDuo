export type CarTiming = { idle: number; warn: number; speed: number };

/** One road's rhythm: quiet, then a warning, then the car covers `travel` px. `progress` is null while no car is out. */
export function carAt(time: number, shift: number, travel: number, p: CarTiming): { warn: boolean; progress: number | null } {
  const t = (time + shift) % (p.idle + p.warn + travel / p.speed);
  if (t < p.idle) return { warn: false, progress: null };
  if (t < p.idle + p.warn) return { warn: true, progress: null };
  return { warn: false, progress: ((t - p.idle - p.warn) * p.speed) / travel };
}
