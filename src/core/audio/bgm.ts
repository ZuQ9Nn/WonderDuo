import { Biquad, Reverb, SAMPLE_RATE, decay, env, fm, midiToHz, noise, saw, sine, sweepPhase, triangle } from './synth';

// BGM: a modern-sounding sequencer. Instruments are small synth models (FM e-piano and bells, flute, detuned-saw strings,
// brass, plucked bass), drums are filtered noise and sine thumps, and the mix goes through a stereo reverb.
// Notes are text, one token per 8th note: "e5" a note, "c4+e4+g4" a chord, "." a rest, "-" keep going.
export type BgmId = 'title' | 'select' | 'stage1' | 'stage2' | 'stage3' | 'stage4' | 'stage5' | 'boss' | 'result';
export type Stereo = { left: Float32Array; right: Float32Array };

type Inst = 'lead' | 'flute' | 'epiano' | 'bell' | 'pad' | 'strings' | 'brass' | 'bass' | 'pizz';
type Line = { inst: Inst; notes: string; vol: number; pan: number };
type Track = { bpm: number; lines: Line[]; drums: string; drumVol: number; reverb: number };

const NAMES: Record<string, number> = { c: 0, d: 2, e: 4, f: 5, g: 7, a: 9, b: 11 };
const SHARP = ['c', 'c#', 'd', 'd#', 'e', 'f', 'f#', 'g', 'g#', 'a', 'a#', 'b'];

/** "c#4" -> 61 (MIDI), "eb3" -> 51. Returns null for anything that is not a note. */
export function noteToMidi(token: string): number | null {
  const m = /^([a-g])([#b]?)(\d)$/.exec(token);
  if (!m) return null;
  const base = NAMES[m[1] as string];
  if (base === undefined) return null;
  return base + (m[2] === '#' ? 1 : m[2] === 'b' ? -1 : 0) + (Number(m[3]) + 1) * 12;
}

const midiToName = (m: number): string => `${SHARP[m % 12]}${Math.floor(m / 12) - 1}`;

// --- writing music: chords per bar, generated accompaniment, hand-written melody ---

type Chord = readonly [root: string, kind: 'maj' | 'min'];
const TONES = { maj: [0, 4, 7], min: [0, 3, 7] } as const;

const rootMidi = (root: string, octave: number): number => (noteToMidi(`${root}${octave}`) ?? 60);
const chordTones = (c: Chord, octave: number): number[] => TONES[c[1]].map((i) => rootMidi(c[0], octave) + i);
const hold = (n: number): string[] => Array.from({ length: n - 1 }, () => '-');

/** A chord held for a bar (8 steps). */
const padBar = (c: Chord, octave: number): string => [chordTones(c, octave).map(midiToName).join('+'), ...hold(8)].join(' ');

/** An 8th-note arpeggio over the chord tones; `pattern` indexes them (3 = the root an octave up, 4 = third...). */
const arpBar = (c: Chord, octave: number, pattern: readonly number[]): string => {
  const t = chordTones(c, octave);
  const pick = (i: number) => (t[i % 3] ?? 60) + 12 * Math.floor(i / 3);
  return pattern.map((i) => midiToName(pick(i))).join(' ');
};

/** Bass pattern: r root, o octave up, f fifth, . rest, - hold. */
const bassBar = (c: Chord, octave: number, pattern: string): string =>
  pattern
    .split(' ')
    .map((p) => {
      const r = rootMidi(c[0], octave);
      return p === 'r' ? midiToName(r) : p === 'o' ? midiToName(r + 12) : p === 'f' ? midiToName(r + 7) : p;
    })
    .join(' ');

const bars = (list: readonly string[]): string => list.join(' ');
const each = <T>(prog: readonly Chord[], f: (c: Chord, i: number) => T): T[] => prog.map(f);
const loop = (s: string, n: number): string => Array.from({ length: n }, () => s).join(' ');
/** Moves every note of a line by `semis` semitones (octave doublings of a melody). */
const shift = (text: string, semis: number): string =>
  text
    .split(/\s+/)
    .map((tok) => tok.split('+').map((n) => { const m = noteToMidi(n); return m === null ? n : midiToName(m + semis); }).join('+'))
    .join(' ');

// --- the five tracks ---

// Stage 1 harmony (docs/tech/R3c): a long tonic pedal, then IV-V, vi-IV-I-V, and the bVII (F) before IV-V
const FOREST: Chord[] = [['g', 'maj'], ['g', 'maj'], ['g', 'maj'], ['g', 'maj'], ['c', 'maj'], ['c', 'maj'], ['d', 'maj'], ['d', 'maj'], ['e', 'min'], ['c', 'maj'], ['g', 'maj'], ['d', 'maj'], ['f', 'maj'], ['c', 'maj'], ['d', 'maj'], ['d', 'maj']];
// Melody: long notes entering on 8th steps 0, 2 and 5 (the syncopated 2+3+3 feel), 4th/5th leaps, a lydian C# over G
const FOREST_MELODY = bars(['d5 - g4 - - a4 - -', '- - b4 - - d5 - -', 'c#5 - - - - b4 - -', '- - a4 - - - - -', 'g4 - e5 - - d5 - -', '- - c5 - - e5 - -', 'f#5 - - - - - - -', 'e5 - d5 - - a4 - -', 'b4 - e5 - - g5 - -', '- - - - - e5 - -', 'd5 - - - - b4 - -', '- - a4 - - d5 - -', 'c5 - - - - a4 - -', '- - g4 - - e5 - -', 'f#5 - - - - - - -', '- - e5 - - a4 - -']);
// Stage 2 (ruins): A minor with the bII (Bb) of old-temple colour
const RUINS: Chord[] = [['a', 'min'], ['a', 'min'], ['f', 'maj'], ['g', 'maj'], ['a', 'min'], ['a#', 'maj'], ['d', 'min'], ['e', 'maj'], ['a', 'min'], ['c', 'maj'], ['d', 'min'], ['a', 'min'], ['f', 'maj'], ['a#', 'maj'], ['e', 'maj'], ['e', 'maj']];
const RUINS_MELODY = bars(['a4 - - e5 - - d5 -', 'c5 - - - - b4 - -', 'a4 - - c5 - - f5 -', 'd5 - - - - - - -', 'e5 - - a5 - - g5 -', 'f5 - - - - d5 - -', 'f5 - e5 - - d5 - -', 'b4 - - - - - . .', 'a5 - - e5 - - c6 -', 'g5 - - - - e5 - -', 'f5 - - a5 - - d5 -', 'e5 - - - - c5 - -', 'c5 - - f5 - - a5 -', 'a#5 - - f5 - - d5 -', 'g#5 - - - - e5 - -', 'b4 - - - - - . .']);
// Stage 3 (the night town): E minor, a waltz-like lilt with the raised leading tone
const TOWN: Chord[] = [['e', 'min'], ['e', 'min'], ['c', 'maj'], ['b', 'maj'], ['e', 'min'], ['a', 'min'], ['f#', 'min'], ['b', 'maj'], ['c', 'maj'], ['d', 'maj'], ['g', 'maj'], ['e', 'min'], ['a', 'min'], ['c', 'maj'], ['b', 'maj'], ['b', 'maj']];
const TOWN_MELODY = bars(['e5 - - g5 f#5 - e5 -', 'b4 - - - - e5 - -', 'g5 - - e5 - - c5 -', 'd#5 - - - - - f#5 -', 'g5 - - b5 a5 - g5 -', 'e5 - - - - c5 - -', 'a5 - - f#5 - - c#5 -', 'b4 - - - - - . .', 'c5 - e5 - g5 - c6 -', 'a5 - - - f#5 - d5 -', 'b5 - - g5 - - d5 -', 'e5 - - - - - g5 -', 'c6 - - a5 - - e5 -', 'g5 - - e5 - - c5 -', 'f#5 - - d#5 - - b4 -', 'b4 - - - - - . .']);
const CITY: Chord[] = [['a', 'min'], ['f', 'maj'], ['g', 'maj'], ['a', 'min'], ['a', 'min'], ['f', 'maj'], ['d', 'min'], ['e', 'maj'], ['f', 'maj'], ['g', 'maj'], ['e', 'min'], ['a', 'min'], ['d', 'min'], ['f', 'maj'], ['e', 'maj'], ['e', 'maj']];
const CITY_MELODY = bars(['a4 . e5 - d5 c5 - a4', 'c5 - - a4 f5 - e5 -', 'd5 . d5 - g5 - f5 d5', 'e5 - - - - . a4 .', 'a5 - g5 e5 - - c5 -', 'f5 - - e5 c5 - a4 -', 'd5 - f5 - a5 - g5 f5', 'e5 - - - g#4 - b4 -', 'c6 - - a5 f5 - - a5', 'b5 - - g5 d5 - - g5', 'g5 - e5 - b4 - e5 g5', 'a5 - - - - e5 - -', 'f5 - d5 - a4 - d5 f5', 'a5 - f5 - c5 - f5 a5', 'g#5 - - e5 b4 - e5 -', 'e5 - - - - - . .']);
const BOSS: Chord[] = [['d', 'min'], ['d', 'min'], ['a#', 'maj'], ['a', 'maj'], ['d', 'min'], ['g', 'min'], ['a#', 'maj'], ['a', 'maj'], ['d', 'min'], ['d', 'min'], ['f', 'maj'], ['c', 'maj'], ['a#', 'maj'], ['g', 'min'], ['a', 'maj'], ['a', 'maj']];
// Title harmony: over a C pedal the inner voice walks down G-F#-F-E (C, D/C, F/C, C), then F G Em Am F G Bb C
const TITLE: Chord[] = [['c', 'maj'], ['d', 'maj'], ['f', 'maj'], ['c', 'maj'], ['c', 'maj'], ['d', 'maj'], ['f', 'maj'], ['c', 'maj'], ['f', 'maj'], ['g', 'maj'], ['e', 'min'], ['a', 'min'], ['f', 'maj'], ['g', 'maj'], ['a#', 'maj'], ['c', 'maj']];
const TITLE_BASS: Chord[] = TITLE.map((c, i) => (i < 8 ? ['c', 'maj'] : c));
const TITLE_MELODY = bars(['c5 - g4 - - e5 - -', '- - - - - d5 - -', 'c5 - - - - a4 - -', '- - g4 - - - - -', 'c5 - g4 - - e5 - -', '- - f#5 - - - - -', 'a5 - - - - g5 - -', '- - - - e5 - d5 -', 'c5 - - - - f5 - -', '- - g5 - - d5 - -', 'e5 - - - - b4 - -', '- - c5 - - e5 - -', 'f5 - - - - a5 - -', '- - g5 - - d5 - -', 'f5 - - - - d5 - -', '- - e5 - - g4 - -']);
const SELECT: Chord[] = [['c', 'maj'], ['g', 'maj'], ['a', 'min'], ['f', 'maj'], ['c', 'maj'], ['g', 'maj'], ['f', 'maj'], ['g', 'maj']];
const RESULT: Chord[] = [['c', 'maj'], ['f', 'maj'], ['g', 'maj'], ['c', 'maj'], ['a', 'min'], ['f', 'maj'], ['g', 'maj'], ['c', 'maj']];

// Stage 5 (the city of the future): D minor, arpeggios like machinery under a wide, rising melody
const CYBER: Chord[] = [['d', 'min'], ['d', 'min'], ['a#', 'maj'], ['c', 'maj'], ['d', 'min'], ['f', 'maj'], ['g', 'min'], ['a', 'maj'], ['a#', 'maj'], ['c', 'maj'], ['a', 'min'], ['d', 'min'], ['g', 'min'], ['a#', 'maj'], ['a', 'maj'], ['a', 'maj']];
const CYBER_MELODY = bars(['d5 - - - a5 - - -', 'g5 - f5 - e5 - f5 -', 'd5 - - - f5 - a#5 -', 'g5 - - - - - e5 -', 'a5 - - - d6 - - -', 'c6 - a5 - f5 - a5 -', 'a#5 - - g5 d5 - g5 -', 'e5 - - - c#5 - . .', 'f5 - a#5 - d6 - - -', 'e6 - - c6 g5 - - -', 'c6 - - a5 e5 - a5 -', 'd6 - - - - - a5 -', 'a#5 - a5 - g5 - d5 -', 'f5 - - d5 a#4 - d5 -', 'e5 - a5 - c#6 - - -', 'a5 - - - - - . .']);
export const TRACKS: Record<BgmId, Track> = {
  // Stage 1 (forest): G major, 154 BPM like the reference video. Melody on a horn-like brass, doubled an octave up;
  // a driving 8th-note bass pedal and a repeated 5th above (no up-and-down arpeggios)
  stage1: {
    bpm: 154,
    reverb: 0.2,
    drumVol: 0.8,
    lines: [
      { inst: 'brass', vol: 0.34, pan: 0, notes: FOREST_MELODY },
      { inst: 'lead', vol: 0.15, pan: 0.1, notes: shift(FOREST_MELODY, 12) },
      { inst: 'strings', vol: 0.1, pan: -0.1, notes: bars(each(FOREST, (c) => padBar(c, 3))) },
      { inst: 'pizz', vol: 0.1, pan: -0.35, notes: bars(each(FOREST, (c) => arpBar(c, 5, [2, 2, 2, 2, 2, 2, 2, 2]))) },
      { inst: 'bass', vol: 0.34, pan: 0, notes: bars(each(FOREST, (c) => bassBar(c, 2, 'r r o r r r o r'))) },
    ],
    drums: loop('k+h h s+h h k+h k s+h h', 16),
  },
  // Stage 2 (ruins): slower than the forest, a flute over a walking bass and sparse drums
  stage2: {
    bpm: 128,
    reverb: 0.35,
    drumVol: 0.7,
    lines: [
      { inst: 'flute', vol: 0.34, pan: 0, notes: RUINS_MELODY },
      { inst: 'brass', vol: 0.16, pan: 0.1, notes: shift(RUINS_MELODY, -12) },
      { inst: 'strings', vol: 0.14, pan: -0.1, notes: bars(each(RUINS, (c) => padBar(c, 3))) },
      { inst: 'pizz', vol: 0.12, pan: -0.35, notes: bars(each(RUINS, (c) => arpBar(c, 4, [0, 1, 2, 3, 2, 1, 2, 1]))) },
      { inst: 'bass', vol: 0.32, pan: 0, notes: bars(each(RUINS, (c) => bassBar(c, 2, 'r . r r f . r f'))) },
    ],
    drums: loop('k . h t s . h h', 16),
  },
  // Stage 3 (the night town): an organ-like pad, bells over a limping bass
  stage3: {
    bpm: 138,
    reverb: 0.32,
    drumVol: 0.7,
    lines: [
      { inst: 'lead', vol: 0.2, pan: 0, notes: TOWN_MELODY },
      { inst: 'bell', vol: 0.14, pan: 0.3, notes: shift(TOWN_MELODY, 12) },
      { inst: 'pad', vol: 0.18, pan: -0.1, notes: bars(each(TOWN, (c) => padBar(c, 3))) },
      { inst: 'pizz', vol: 0.14, pan: -0.35, notes: bars(each(TOWN, (c) => arpBar(c, 4, [0, 2, 1, 0, 2, 1, 2, 1]))) },
      { inst: 'bass', vol: 0.34, pan: 0, notes: bars(each(TOWN, (c) => bassBar(c, 2, 'r . . f . r f .'))) },
    ],
    drums: loop('k h h s h h k+h s', 16),
  },
  // Stage 4 (the broken city): faster, a square lead over a driving bass and straight drums
  stage4: {
    bpm: 150,
    reverb: 0.22,
    drumVol: 0.85,
    lines: [
      { inst: 'lead', vol: 0.22, pan: 0, notes: CITY_MELODY },
      { inst: 'brass', vol: 0.14, pan: 0.2, notes: shift(CITY_MELODY, -12) },
      { inst: 'pad', vol: 0.14, pan: -0.15, notes: bars(each(CITY, (c) => padBar(c, 3))) },
      { inst: 'pizz', vol: 0.13, pan: -0.35, notes: bars(each(CITY, (c) => arpBar(c, 4, [0, 1, 2, 1, 0, 1, 2, 1]))) },
      { inst: 'bass', vol: 0.34, pan: 0, notes: bars(each(CITY, (c) => bassBar(c, 2, 'r r f r r r f r'))) },
    ],
    drums: loop('k h s h k k s h', 16),
  },
  stage5: {
    bpm: 158,
    reverb: 0.3,
    drumVol: 0.85,
    lines: [
      { inst: 'lead', vol: 0.2, pan: 0, notes: CYBER_MELODY },
      { inst: 'bell', vol: 0.1, pan: 0.3, notes: shift(CYBER_MELODY, 12) },
      { inst: 'pad', vol: 0.15, pan: -0.15, notes: bars(each(CYBER, (c) => padBar(c, 3))) },
      { inst: 'pizz', vol: 0.15, pan: -0.35, notes: bars(each(CYBER, (c) => arpBar(c, 4, [0, 1, 2, 0, 1, 2, 0, 1]))) },
      { inst: 'bass', vol: 0.34, pan: 0, notes: bars(each(CYBER, (c) => bassBar(c, 2, 'r r r f r r f r'))) },
    ],
    drums: loop('k h s h k h s k', 16),
  },
  // Boss: D minor, about 122 BPM; low strings and brass, taiko-like drums
  boss: {
    bpm: 122,
    reverb: 0.28,
    drumVol: 1,
    lines: [
      { inst: 'brass', vol: 0.3, pan: 0, notes: bars(['d5 - d5 - f5 - a5 -', 'g5 - f5 - e5 - d5 -', 'a#4 - d5 - f5 - e5 d5', 'c#5 - e5 - a5 - g5 e5', 'd5 - f5 - a5 - d6 -', 'd6 - c6 - a#5 - g5 -', 'f5 - a#5 - a5 - f5 -', 'e5 - a5 - c#6 - e6 -', 'd6 - - - a5 - d6 -', 'f6 - e6 - d6 - a5 -', 'a5 - c6 - f6 - e6 c6', 'g5 - c6 - e6 - d6 c6', 'a#5 - d6 - f6 - d6 a#5', 'g5 - a#5 - d6 - g6 -', 'a5 - c#6 - e6 - a6 -', 'g6 - e6 - c#6 - a5 -']) },
      { inst: 'strings', vol: 0.2, pan: 0.15, notes: bars(each(BOSS, (c) => padBar(c, 3))) },
      { inst: 'pizz', vol: 0.18, pan: -0.35, notes: bars(each(BOSS, (c) => arpBar(c, 4, [0, 2, 1, 2, 0, 2, 1, 2]))) },
      { inst: 'bass', vol: 0.38, pan: 0, notes: bars(each(BOSS, (c) => bassBar(c, 2, 'r r r o r r f o'))) },
    ],
    drums: loop('k+t h h s+t k+t . t s+c', 16),
  },
  // Title: C major, 132 BPM. The pedal and the falling inner voice of the reference field theme, then an opening-up
  // second half ending on bVII-I; the melody is horn-like brass doubled by a flute an octave up
  title: {
    bpm: 132,
    reverb: 0.25,
    drumVol: 0.75,
    lines: [
      { inst: 'brass', vol: 0.34, pan: 0, notes: TITLE_MELODY },
      { inst: 'flute', vol: 0.16, pan: 0.1, notes: shift(TITLE_MELODY, 12) },
      { inst: 'strings', vol: 0.12, pan: -0.1, notes: bars(each(TITLE, (c) => padBar(c, 3))) },
      { inst: 'pizz', vol: 0.1, pan: -0.35, notes: bars(each(TITLE, (c) => arpBar(c, 5, [2, 2, 2, 2, 2, 2, 2, 2]))) },
      { inst: 'bass', vol: 0.34, pan: 0, notes: bars(each(TITLE_BASS, (c) => bassBar(c, 2, 'r r o r r r o r'))) },
    ],
    drums: loop('k+h h s+h h k+h k s+h h', 16),
  },
  // Stage select: brighter, C major, a light beat
  select: {
    bpm: 100,
    reverb: 0.25,
    drumVol: 0.6,
    lines: [
      { inst: 'flute', vol: 0.3, pan: 0, notes: bars(['c5 e5 g5 e5 c6 - g5 -', 'b4 d5 g5 d5 b5 - g5 -', 'a4 c5 e5 c5 a5 - e5 -', 'a4 c5 f5 c5 a5 - f5 -', 'e5 g5 c6 g5 e6 - c6 -', 'd5 g5 b5 g5 d6 - b5 -', 'c5 f5 a5 f5 c6 a5 f5 -', 'd5 - g5 - b5 - d6 -']) },
      { inst: 'epiano', vol: 0.22, pan: -0.3, notes: bars(each(SELECT, (c) => arpBar(c, 4, [0, 2, 1, 2, 0, 2, 1, 2]))) },
      { inst: 'pad', vol: 0.14, pan: 0, notes: bars(each(SELECT, (c) => padBar(c, 3))) },
      { inst: 'bass', vol: 0.3, pan: 0, notes: bars(each(SELECT, (c) => bassBar(c, 2, 'r . . r f . r .'))) },
    ],
    drums: loop('k . h . s . h .', 8),
  },
  // Result: a short bright fanfare loop (brass and bell)
  result: {
    bpm: 112,
    reverb: 0.3,
    drumVol: 0.6,
    lines: [
      { inst: 'brass', vol: 0.28, pan: 0, notes: bars(['c5 - e5 - g5 - c6 -', 'a5 - f5 - a5 - c6 -', 'b5 - g5 - b5 - d6 -', 'c6 - - - g5 - e5 -', 'a5 - c6 - e6 - c6 -', 'a5 - f5 - c6 - a5 -', 'b5 - d6 - g6 - d6 -', 'c6 - - - - - . .']) },
      { inst: 'bell', vol: 0.2, pan: 0.3, notes: bars(each(RESULT, (c) => arpBar(c, 5, [0, 2, 1, 2, 0, 2, 1, 2]))) },
      { inst: 'strings', vol: 0.16, pan: 0, notes: bars(each(RESULT, (c) => padBar(c, 3))) },
      { inst: 'bass', vol: 0.3, pan: 0, notes: bars(each(RESULT, (c) => bassBar(c, 2, 'r . r . f . o .'))) },
    ],
    drums: loop('k . h . s . h h', 8),
  },
};

export const BGM_IDS = Object.keys(TRACKS) as BgmId[];

// --- parsing ---

type Voice = { start: number; end: number; midis: number[] };

/** Tokens -> note events in 8th-note steps (a "-" extends the previous event; "a+b" is a chord). */
export function parseNotes(text: string): Voice[] {
  const out: Voice[] = [];
  text.split(/\s+/).filter(Boolean).forEach((tok, step) => {
    const midis = tok.split('+').map(noteToMidi).filter((m): m is number => m !== null);
    if (midis.length > 0) out.push({ start: step, end: step + 1, midis });
    else if (tok === '-') {
      const last = out[out.length - 1];
      if (last && last.end === step) last.end = step + 1;
    }
  });
  return out;
}

const countTokens = (s: string): number => s.split(/\s+/).filter(Boolean).length;

export function trackSteps(id: BgmId): number {
  return countTokens(TRACKS[id].drums);
}

// --- instruments: one note -> samples (mono) ---

const RELEASE: Record<Inst, number> = { lead: 0.12, flute: 0.15, epiano: 0.25, bell: 0.4, pad: 0.6, strings: 0.35, brass: 0.12, bass: 0.08, pizz: 0.1 };

function renderNote(inst: Inst, hz: number, holdSec: number, seed: number): Float32Array {
  const release = RELEASE[inst];
  const total = holdSec + release;
  const n = Math.floor(total * SAMPLE_RATE);
  const out = new Float32Array(n);
  const lp = inst === 'pad' ? new Biquad('lp', 1700, 0.8) : inst === 'strings' ? new Biquad('lp', 2600, 0.8) : inst === 'brass' ? new Biquad('lp', 800, 1.1) : inst === 'bass' ? new Biquad('lp', 600, 1.2) : null;
  const breath = inst === 'flute' ? new Biquad('bp', hz * 2, 2) : null;
  for (let i = 0; i < n; i++) {
    const t = i / SAMPLE_RATE;
    const gate = t < holdSec ? 1 : Math.max(0, 1 - (t - holdSec) / release);
    let v = 0;
    switch (inst) {
      case 'lead': {
        const vib = 1 + 0.004 * Math.sin(t * 5.5 * Math.PI * 2) * Math.min(1, t / 0.25);
        v = (fm(t * vib, hz, 2, 1.1, 2.2) * 0.7 + sine(hz * t) * 0.3) * env(t, 0.006, 0.8);
        break;
      }
      case 'flute': {
        const vib = 1 + 0.006 * Math.sin(t * 5.2 * Math.PI * 2) * Math.min(1, Math.max(0, (t - 0.12) / 0.3));
        const p = hz * t * vib;
        v = (sine(p) + 0.28 * sine(p * 2) + 0.08 * sine(p * 3) + (breath ? breath.process(noise(seed + i)) * 0.12 : 0)) * env(t, 0.05, 0.25) * 0.8;
        break;
      }
      case 'epiano':
        v = (fm(t, hz, 1, 1.5, 3.5) * 0.8 + fm(t, hz, 14, 0.4, 28) * 0.2) * env(t, 0.004, 2.2);
        break;
      case 'bell':
        v = fm(t, hz, 3.5, 1.3, 7) * env(t, 0.003, 1.6);
        break;
      case 'pad':
      case 'strings': {
        const d = inst === 'pad' ? 0.0045 : 0.0035;
        const vib = inst === 'strings' ? 1 + 0.002 * Math.sin(t * 5.8 * Math.PI * 2) : 1;
        const raw = saw(hz * t * vib * (1 - d)) + saw(hz * t * vib) + saw(hz * t * vib * (1 + d));
        v = (lp ? lp.process(raw / 3) : 0) * env(t, inst === 'pad' ? 0.3 : 0.1, 0) * 1.2;
        break;
      }
      case 'brass': {
        lp?.set(500 + 2400 * (1 - Math.exp(-t * 14)));
        const raw = saw(hz * t * 0.998) + saw(hz * t * 1.002);
        v = (lp ? lp.process(raw / 2) : 0) * env(t, 0.03, 0.5);
        break;
      }
      case 'bass':
        lp?.set(180 + 1000 * Math.exp(-t * 14));
        v = ((lp ? lp.process(saw(hz * t)) : 0) * 0.8 + sine(hz * t) * 0.7) * env(t, 0.004, 3);
        break;
      case 'pizz':
        v = (triangle(hz * t) * 0.6 + fm(t, hz, 2, 0.8, 14) * 0.4) * env(t, 0.003, 9);
        break;
    }
    out[i] = v * gate;
  }
  return out;
}

// --- drums ---

type DrumHit = 'k' | 's' | 'h' | 'o' | 't' | 'c';
const DRUM_LENGTH: Record<DrumHit, number> = { k: 0.25, s: 0.22, h: 0.06, o: 0.3, t: 0.5, c: 1.2 };

function renderDrum(hit: DrumHit, seed: number): Float32Array {
  const n = Math.floor(DRUM_LENGTH[hit] * SAMPLE_RATE);
  const out = new Float32Array(n);
  const bp = hit === 's' ? new Biquad('bp', 1900, 0.8) : null;
  const hp = hit === 'h' || hit === 'o' || hit === 'c' ? new Biquad('hp', 7000, 0.7) : null;
  const lp = hit === 't' ? new Biquad('lp', 400, 0.9) : null;
  for (let i = 0; i < n; i++) {
    const t = i / SAMPLE_RATE;
    const nz = noise(seed + i);
    let v = 0;
    if (hit === 'k') v = sine(sweepPhase(150, 45, 0.12, Math.min(t, 0.12)) + (t > 0.12 ? 45 * (t - 0.12) : 0)) * decay(t, 14) + nz * 0.15 * decay(t, 200);
    else if (hit === 's') v = (bp ? bp.process(nz) : 0) * 0.9 * decay(t, 20) + sine(190 * t) * 0.5 * decay(t, 32);
    else if (hit === 'h') v = (hp ? hp.process(nz) : 0) * 0.3 * decay(t, 90);
    else if (hit === 'o') v = (hp ? hp.process(nz) : 0) * 0.4 * decay(t, 14);
    else if (hit === 't') v = sine(sweepPhase(140, 62, 0.15, Math.min(t, 0.15)) + (t > 0.15 ? 62 * (t - 0.15) : 0)) * decay(t, 7) + (lp ? lp.process(nz) : 0) * 0.6 * decay(t, 25);
    else v = (hp ? hp.process(nz) : 0) * 0.45 * decay(t, 3.2);
    out[i] = v;
  }
  return out;
}

const DRUM_PAN: Record<DrumHit, number> = { k: 0, s: 0.05, h: 0.25, o: 0.25, t: -0.15, c: -0.2 };

// --- rendering ---

/** Equal-power pan of a mono block into the stereo mix; indices wrap so tails fold back to the loop start. */
function mix(dst: Stereo, src: Float32Array, start: number, gain: number, pan: number): void {
  const len = dst.left.length;
  const angle = ((pan + 1) * Math.PI) / 4;
  const gl = Math.cos(angle) * gain;
  const gr = Math.sin(angle) * gain;
  for (let k = 0; k < src.length; k++) {
    const v = src[k] ?? 0;
    const i = (start + k) % len;
    dst.left[i] = (dst.left[i] ?? 0) + v * gl;
    dst.right[i] = (dst.right[i] ?? 0) + v * gr;
  }
}

const NOTES_PER_SLICE = 12;
const REVERB_BLOCK = 16384;

/**
 * Renders one loop as a generator: it yields now and then, so a phone can keep drawing frames while the music is made
 * (the player resumes it from a timer). Run it to the end for the stereo result.
 */
export function* renderBgmSteps(id: BgmId): Generator<void, Stereo, void> {
  const tr = TRACKS[id];
  const stepSec = 60 / tr.bpm / 2;
  const steps = trackSteps(id);
  const length = Math.floor(steps * stepSec * SAMPLE_RATE);
  const dry: Stereo = { left: new Float32Array(length), right: new Float32Array(length) };
  let done = 0;
  let seed = 1;

  for (const line of tr.lines) {
    for (const note of parseNotes(line.notes)) {
      const holdSec = (note.end - note.start) * stepSec;
      const first = Math.floor(note.start * stepSec * SAMPLE_RATE);
      // Chord tones are quieter each so a triad does not get 3x louder than a single note
      const gain = line.vol / Math.sqrt(note.midis.length);
      for (const m of note.midis) mix(dry, renderNote(line.inst, midiToHz(m), holdSec, (seed += 7919)), first, gain, line.pan);
      if (++done % NOTES_PER_SLICE === 0) yield;
    }
  }

  const drumSteps = tr.drums.split(/\s+/).filter(Boolean);
  for (let step = 0; step < drumSteps.length; step++) {
    const token = drumSteps[step] ?? '.';
    for (const h of token.split('+')) {
      if (!(h in DRUM_LENGTH)) continue;
      const hit = h as DrumHit;
      mix(dry, renderDrum(hit, (seed += 104729)), Math.floor(step * stepSec * SAMPLE_RATE), 0.55 * tr.drumVol, DRUM_PAN[hit]);
    }
    if (step % 16 === 15) yield;
  }

  // Reverb over two copies of the loop, keeping the second: the tail of the end flows into the start, no seam
  const twice: Stereo = { left: new Float32Array(length * 2), right: new Float32Array(length * 2) };
  twice.left.set(dry.left);
  twice.left.set(dry.left, length);
  twice.right.set(dry.right);
  twice.right.set(dry.right, length);
  const wet: Stereo = { left: new Float32Array(length * 2), right: new Float32Array(length * 2) };
  const reverb = new Reverb(0.84, 0.3);
  for (let s = 0; s < length * 2; s += REVERB_BLOCK) {
    reverb.process(twice.left, twice.right, wet.left, wet.right, s, Math.min(length * 2, s + REVERB_BLOCK), tr.reverb * 3.2);
    yield;
  }

  const out: Stereo = { left: new Float32Array(length), right: new Float32Array(length) };
  let peak = 0;
  for (let i = 0; i < length; i++) {
    out.left[i] = (dry.left[i] ?? 0) + (wet.left[length + i] ?? 0);
    out.right[i] = (dry.right[i] ?? 0) + (wet.right[length + i] ?? 0);
    peak = Math.max(peak, Math.abs(out.left[i] ?? 0), Math.abs(out.right[i] ?? 0));
  }
  const gain = peak > 0 ? 0.92 / peak : 1; // a gentle normalise: every track peaks at the same level
  for (let i = 0; i < length; i++) {
    out.left[i] = Math.tanh((out.left[i] ?? 0) * gain * 1.1) / Math.tanh(1.1); // soft clip instead of hard clipping
    out.right[i] = Math.tanh((out.right[i] ?? 0) * gain * 1.1) / Math.tanh(1.1);
  }
  return out;
}

export function renderBgm(id: BgmId): Stereo {
  const it = renderBgmSteps(id);
  for (;;) {
    const r = it.next();
    if (r.done) return r.value;
  }
}
