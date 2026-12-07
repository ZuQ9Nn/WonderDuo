// One crumbling floor tile (stage 2): stepped on -> shakes -> gone -> comes back.
export type Crumble = { phase: 'solid' | 'shaking' | 'gone'; t: number };
export type CrumbleParams = { delay: number; gone: number };

export const SOLID: Crumble = { phase: 'solid', t: 0 };

export function stepCrumble(c: Crumble, stepped: boolean, dt: number, p: CrumbleParams): Crumble {
  if (c.phase === 'solid') return stepped ? { phase: 'shaking', t: 0 } : c;
  const t = c.t + dt;
  if (c.phase === 'shaking') return t >= p.delay ? { phase: 'gone', t: 0 } : { phase: 'shaking', t };
  return t >= p.gone ? SOLID : { phase: 'gone', t };
}
