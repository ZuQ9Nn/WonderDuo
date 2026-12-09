// Minimal typed event bus (Phaser-free so core logic can be unit tested)
import type { BossId } from '../data/bosses';
import type { SpecialId } from './special';
import type { CharacterId, Vec2 } from './types';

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
  'slash-stock-changed': { stock: number; max: number };
  'boss-intro': { id: BossId }; // the name band
  'boss-hp-changed': { hp: number; max: number };
  'boss-ended': undefined;
  'shop-hint': { dir: 'up' | 'down' | null }; // where the SHOP pad is when it is off screen and not yet visited
  // Feedback events: sounds and effects only listen to these (ARCHITECTURE 6.2)
  'beam-fired': { character: CharacterId };
  'enemy-hit': { boss: boolean };
  'enemy-killed': { pos: Vec2 };
  'pickup': { kind: 'coin' | 'heart' | 'crystal'; pos: Vec2 };
  'chest-opened': { pos: Vec2 };
  'player-jumped': undefined;
  'player-landed': undefined;
  'player-fell': undefined;
  'boss-warn': undefined; // a boss attack telegraph begins
  'revive-warn': undefined; // a zombie fell but will get up
  'boss-enraged': undefined;
  'boss-dying': undefined;
  'boss-explosion': { pos: Vec2 };
  'boss-shatter': undefined; // the floor boss breaks into pieces
};
