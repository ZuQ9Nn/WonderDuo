import Phaser from 'phaser';
import { renderBgmSteps, type BgmId, type Stereo } from '../core/audio/bgm';
import { SFX_IDS, renderSfx, type SfxId } from '../core/audio/sfx';
import { SAMPLE_RATE } from '../core/audio/synth';
import type { Settings } from '../core/save';
import { RegistryKey } from '../types/registry-keys';

// Sound effect levels and minimum gaps (seconds). Beams fire 4 times a second, so they are quiet and spaced.
const VOLUME: Partial<Record<SfxId, number>> = { beamDragon: 0.25, beamTiger: 0.22, hit: 0.2, land: 0.3, click: 0.4, heartbeat: 0.7 };
const MIN_GAP: Partial<Record<SfxId, number>> = { beamDragon: 0.08, beamTiger: 0.08, hit: 0.05, kill: 0.04, coin: 0.04, land: 0.1, explosion: 0.05 };
const DETUNE: Partial<Record<SfxId, number>> = { beamDragon: 86, beamTiger: 86, hit: 120 }; // cents: +-5% in pitch (GAME_FEEL 8)
const BGM_VOLUME = 0.4;
const DEFAULT_GAP = 0.02;

const sfxKey = (id: SfxId) => `sfx:${id}`;
const bgmKey = (id: BgmId) => `bgm:${id}`;

/**
 * Plays the generated sounds (docs/tech/R3-audio.md). Buffers go into Phaser's audio cache, so the normal sound manager
 * does the playing and the autoplay unlock. Without Web Audio everything is a quiet no-op.
 */
export class AudioPlayer {
  private readonly context: BaseAudioContext | null;
  private settings: Pick<Settings, 'bgm' | 'sfx'> = { bgm: true, sfx: true };
  private wanted: BgmId | null = null;
  private current: { id: BgmId; sound: Phaser.Sound.BaseSound } | null = null;
  private readonly lastPlayed = new Map<SfxId, number>();
  private readonly builtBgm = new Set<BgmId>();
  private queue: BgmId[] = [];
  private job: { id: BgmId; it: Generator<void, Stereo, void> } | null = null;

  constructor(private readonly game: Phaser.Game) {
    const manager = game.sound;
    this.context = manager instanceof Phaser.Sound.WebAudioSoundManager ? manager.context : null;
    if (!this.context) return;
    for (const id of SFX_IDS) this.addBuffer(sfxKey(id), renderSfx(id)); // small: all at boot
    // Music is rendered in the background, a slice per timer tick, so frames keep flowing on phones
    this.queue = ['title', 'select', 'stage1', 'boss', 'result'];
    this.pump();
  }

  private addBuffer(key: string, data: Float32Array | Stereo): void {
    if (!this.context) return;
    const [l, r] = data instanceof Float32Array ? [data, null] : [data.left, data.right];
    const buffer = this.context.createBuffer(r ? 2 : 1, l.length, SAMPLE_RATE);
    buffer.getChannelData(0).set(l);
    if (r) buffer.getChannelData(1).set(r);
    this.game.cache.audio.add(key, buffer);
  }

  /** Moves a track to the front of the render queue (called when it is wanted now). */
  private prioritize(id: BgmId): void {
    this.queue = [id, ...this.queue.filter((q) => q !== id)];
    this.pump();
  }

  private pump(): void {
    if (this.job || this.queue.length === 0) return;
    const id = this.queue.shift() as BgmId;
    if (this.builtBgm.has(id)) return this.pump();
    this.job = { id, it: renderBgmSteps(id) };
    this.step();
  }

  private step(): void {
    const job = this.job;
    if (!job) return;
    const t0 = performance.now();
    while (performance.now() - t0 < 8) {
      const r = job.it.next();
      if (r.done) {
        this.addBuffer(bgmKey(job.id), r.value);
        this.builtBgm.add(job.id);
        this.job = null;
        if (this.wanted === job.id) this.playBgm(job.id); // it was waiting for this
        this.pump();
        return;
      }
    }
    setTimeout(() => this.step(), 0);
  }

  apply(settings: Pick<Settings, 'bgm' | 'sfx'>): void {
    this.settings = { bgm: settings.bgm, sfx: settings.sfx };
    if (!settings.bgm) this.stopCurrent();
    else if (this.wanted) this.playBgm(this.wanted);
  }

  playSfx(id: SfxId): void {
    if (!this.context || !this.settings.sfx) return;
    const now = this.context.currentTime;
    if (now - (this.lastPlayed.get(id) ?? -1) < (MIN_GAP[id] ?? DEFAULT_GAP)) return;
    this.lastPlayed.set(id, now);
    const spread = DETUNE[id] ?? 0;
    this.game.sound.play(sfxKey(id), { volume: VOLUME[id] ?? 0.6, detune: spread ? (Math.random() * 2 - 1) * spread : 0 });
  }

  /** Starts a looping track (no restart when it is already playing). Remembered while BGM is off. */
  playBgm(id: BgmId): void {
    this.wanted = id;
    if (!this.context || !this.settings.bgm) return;
    if (this.current?.id === id) return;
    this.stopCurrent();
    if (!this.builtBgm.has(id)) return this.prioritize(id); // starts by itself when rendered
    const sound = this.game.sound.add(bgmKey(id), { loop: true, volume: BGM_VOLUME });
    sound.play();
    this.current = { id, sound };
  }

  stopBgm(): void {
    this.wanted = null;
    this.stopCurrent();
  }

  /** The track that should be playing (even while BGM is switched off). Used by tests. */
  get wantedBgm(): BgmId | null {
    return this.wanted;
  }

  get startedBgm(): BgmId | null {
    return this.current?.id ?? null; // started (the browser may still hold it until the first tap)
  }

  private stopCurrent(): void {
    if (!this.current) return;
    this.current.sound.stop();
    this.current.sound.destroy();
    this.current = null;
  }
}

export function getAudio(scene: Phaser.Scene): AudioPlayer {
  const audio: unknown = scene.registry.get(RegistryKey.Audio);
  if (!audio) throw new Error('Audio not created; Boot must run first');
  return audio as AudioPlayer; // only ever set by Boot
}
