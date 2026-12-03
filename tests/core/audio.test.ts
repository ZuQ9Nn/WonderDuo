import { describe, expect, it } from 'vitest';
import { BGM_IDS, TRACKS, noteToMidi, parseNotes, renderBgm, trackSteps } from '../../src/core/audio/bgm';
import { SFX_IDS, renderSfx } from '../../src/core/audio/sfx';
import { SAMPLE_RATE, midiToHz, noise, sweepPhase } from '../../src/core/audio/synth';

const peak = (a: Float32Array) => a.reduce((m, v) => Math.max(m, Math.abs(v)), 0);
const rms = (a: Float32Array) => Math.sqrt(a.reduce((s, v) => s + v * v, 0) / a.length);

describe('synth', () => {
  it('midi and note names', () => {
    expect(noteToMidi('a4')).toBe(69);
    expect(noteToMidi('c#4')).toBe(61);
    expect(noteToMidi('eb3')).toBe(51);
    expect(noteToMidi('.')).toBeNull();
    expect(midiToHz(69)).toBeCloseTo(440);
  });

  it('noise is deterministic and stays in range', () => {
    expect(noise(123)).toBe(noise(123));
    for (let i = 0; i < 1000; i++) expect(Math.abs(noise(i))).toBeLessThanOrEqual(1);
  });

  it('a sweep starts at f0 and ends at f1', () => {
    const dt = 1e-4;
    const f = (t: number) => (sweepPhase(200, 800, 1, t + dt) - sweepPhase(200, 800, 1, t)) / dt;
    expect(f(0)).toBeCloseTo(200, 0);
    expect(f(1 - dt)).toBeCloseTo(800, -1);
  });
});

describe('sound effects (GAME_FEEL 8)', () => {
  it.each(SFX_IDS)('%s is audible, clipped never, and has no NaN', (id) => {
    const a = renderSfx(id);
    expect(a.every(Number.isFinite)).toBe(true);
    expect(peak(a)).toBeLessThanOrEqual(1);
    expect(rms(a)).toBeGreaterThan(0.01);
  });

  it('the beam sounds are short (4 per second must not overlap into mush)', () => {
    expect(renderSfx('beamTiger').length / SAMPLE_RATE).toBeLessThan(0.25);
    expect(renderSfx('beamDragon').length / SAMPLE_RATE).toBeLessThan(0.25);
  });

  it('every effect fades out (ends quiet)', () => {
    for (const id of SFX_IDS) {
      const a = renderSfx(id);
      expect(peak(a.slice(-32)), id).toBeLessThan(0.15);
    }
  });
});

describe('bgm', () => {
  it('parses notes, chords, sustain and rests', () => {
    expect(parseNotes('a4 - . c5+e5')).toEqual([
      { start: 0, end: 2, midis: [69] },
      { start: 3, end: 4, midis: [72, 76] },
    ]);
  });

  it.each(BGM_IDS)('%s: every line fits the drum grid (whole bars)', (id) => {
    const n = (s: string) => s.split(/\s+/).filter(Boolean).length;
    for (const line of TRACKS[id].lines) expect(n(line.notes), `${id}/${line.inst}`).toBe(trackSteps(id));
    expect(trackSteps(id) % 8).toBe(0);
  });

  it.each(BGM_IDS)('%s: renders a clean stereo loop', (id) => {
    const { left, right } = renderBgm(id);
    expect(left.length).toBe(right.length);
    for (const a of [left, right]) {
      expect(a.every(Number.isFinite)).toBe(true);
      expect(peak(a)).toBeLessThanOrEqual(1);
      expect(rms(a)).toBeGreaterThan(0.02);
    }
    expect(left.length / SAMPLE_RATE).toBeGreaterThan(5);
    // No click at the loop point
    expect(Math.abs((left[left.length - 1] ?? 0) - (left[0] ?? 0))).toBeLessThan(0.3);
  });
});
