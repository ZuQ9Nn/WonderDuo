import type Phaser from 'phaser';

/** Fixed-size object pool: created once, shown/hidden afterwards (no per-frame allocation). */
export class Pool<T extends Phaser.GameObjects.GameObject & Phaser.GameObjects.Components.Visible> {
  private readonly free: T[] = [];

  constructor(size: number, create: () => T) {
    for (let i = 0; i < size; i++) this.free.push(create().setActive(false).setVisible(false) as T);
  }

  /** Returns null when every object is in use. */
  acquire(): T | null {
    const obj = this.free.pop();
    return obj ? (obj.setActive(true).setVisible(true) as T) : null;
  }

  release(obj: T): void {
    obj.setActive(false).setVisible(false);
    this.free.push(obj);
  }
}
