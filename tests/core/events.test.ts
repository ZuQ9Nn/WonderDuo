import { describe, expect, it } from 'vitest';
import { TypedEmitter } from '../../src/core/events';

describe('TypedEmitter', () => {
  it('delivers payloads and unsubscribes', () => {
    const bus = new TypedEmitter<{ hit: number }>();
    const got: number[] = [];
    const off = bus.on('hit', (n) => got.push(n));
    bus.emit('hit', 1);
    off();
    bus.emit('hit', 2);
    expect(got).toEqual([1]);
  });

  it('lets a listener unsubscribe itself during emit', () => {
    const bus = new TypedEmitter<{ ping: undefined }>();
    let calls = 0;
    const off = bus.on('ping', () => {
      calls++;
      off();
    });
    bus.on('ping', () => calls++);
    bus.emit('ping', undefined);
    bus.emit('ping', undefined);
    expect(calls).toBe(3);
  });
});
