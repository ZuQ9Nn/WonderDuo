// Minimal typed event bus (Phaser-free so core logic can be unit tested)
import type { SpecialId } from './special';

type Listener<T> = (payload: T) => void;

export class TypedEmitter<E extends Record<string, unknown>> {
  private listeners: { [K in keyof E]?: Listener<E[K]>[] } = {};

  /** Returns an unsubscribe function. */
  on<K extends keyof E>(event: K, listener: Listener<E[K]>): () => void {
    const list = (this.listeners[event] ??= []);
    list.push(listener);
    return () => {
      const i = list.indexOf(listener);
      if (i >= 0) list.splice(i, 1);
    };
  }

  emit<K extends keyof E>(event: K, payload: E[K]): void {
    // Copy so listeners may unsubscribe while being called
    for (const listener of [...(this.listeners[event] ?? [])]) listener(payload);
  }

  clear(): void {
    this.listeners = {};
  }
}

/** Events of one play session (DETAILED_DESIGN / ARCHITECTURE 6.2). Extended phase by phase. */
export type StickView = { active: boolean; center: { x: number; y: number }; knob: { x: number; y: number } }; // screen px

export type GameEvents = {
  'pause-requested': undefined;
  'stick-changed': StickView;
  'hearts-changed': { half: number; max: number };
  'player-damaged': { cause: 'fall' | 'contact' | 'stone' };
  'coins-changed': { total: number };
  'jump-requested': undefined; // the virtual JUMP button
  'special-requested': undefined; // the face icon was tapped
  'special-used': { id: SpecialId };
  'special-gauge-changed': { value: number; full: boolean };
  'crystals-changed': { count: number };
  'transform-started': undefined;
  'transform-ended': undefined;
  'transform-changed': { left: number }; // seconds left while transformed (0 = human form)
  'weapon-tier-changed': { tier: number };
  'boss-intro': { id: 'spider' | 'witch' }; // the name band
  'boss-hp-changed': { hp: number; max: number };
  'boss-ended': undefined;
};
