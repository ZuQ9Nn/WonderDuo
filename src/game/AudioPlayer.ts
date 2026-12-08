import Phaser from 'phaser';
import { parseAudioMap, MUSIC_SLOTS, type AudioMap, type MusicSlot } from '../core/audio/audio-map';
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
const fileKey = (file: string) => `file:${file}`; // by file name: slots sharing a file keep playing across screens

/** Generated track used while a slot has no file. null: the screen has no music of its own. */
const GENERATED: Record<MusicSlot, BgmId | null> = {
  title: 'title', stageSelect: 'select', characterSelect: 'select', settings: null, stage1: 'stage1', stage2: 'stage2', stage3: 'stage3', stage4: 'stage4', stage5: 'stage5', boss: 'boss', result: 'result',
};

type Track = { key: string; volume: number; generated: BgmId | null };

/** Queues the files named in public/audio/audio.json. A missing or broken file keeps the generated sound. */
export function preloadAudioFiles(scene: Phaser.Scene, done: (map: AudioMap) => void): void {
  scene.load.once('filecomplete-text-audio-map', (_key: string, _type: string, text: string) => {
    const { map, errors } = parseAudioMap(text); // loaded as text: a typo in the JSON must not stop the boot
    for (const error of errors) console.warn(`audio.json: ${error}`);
    for (const { file } of [...Object.values(map.bgm), ...Object.values(map.sfx)]) {
      scene.load.audio(fileKey(file), `audio/${file.split('/').map(encodeURIComponent).join('/')}`);
    }
    done(map);
  });
  scene.load.text('audio-map', 'audio/audio.json');
}

/**
 * Plays the generated sounds (docs/tech/R3-audio.md) or the files that replace them (docs/AUDIO.md). Both live in Phaser's
 * audio cache, so the normal sound manager
 * does the playing and the autoplay unlock. Without Web Audio everything is a quiet no-op.
 */
export class AudioPlayer {
  private readonly context: BaseAudioContext | null;
  private settings: Pick<Settings, 'bgm' | 'sfx'> = { bgm: true, sfx: true };
  private wanted: MusicSlot | null = null;
  private current: { slot: MusicSlot; key: string; sound: Phaser.Sound.BaseSound } | null = null;
  private readonly lastPlayed = new Map<SfxId, number>();
  private queue: BgmId[] = [];
  private job: { id: BgmId; it: Generator<void, Stereo, void> } | null = null;

  constructor(
    private readonly game: Phaser.Game,
    private readonly map: AudioMap = { bgm: {}, sfx: {} },
  ) {
    const manager = game.sound;
    this.context = manager instanceof Phaser.Sound.WebAudioSoundManager ? manager.context : null;
    if (!this.context) return;
    for (const id of SFX_IDS) if (!this.sfxFile(id)) this.addBuffer(sfxKey(id), renderSfx(id)); // small: all at boot
    // Music is rendered in the background, a slice per timer tick, so frames keep flowing on phones
    this.queue = [...new Set(MUSIC_SLOTS.flatMap((slot) => this.track(slot)?.generated ?? []))];
    this.pump();
  }

  private sfxFile(id: SfxId): { key: string; volume: number | undefined } | null {
    const entry = this.map.sfx[id];
    return entry && this.game.cache.audio.exists(fileKey(entry.file)) ? { key: fileKey(entry.file), volume: entry.volume } : null;
  }

  private track(slot: MusicSlot): Track | null {
    const entry = this.map.bgm[slot];
    if (entry && this.game.cache.audio.exists(fileKey(entry.file))) return { key: fileKey(entry.file), volume: entry.volume ?? BGM_VOLUME, generated: null };
    const generated = GENERATED[slot];
    return generated ? { key: bgmKey(generated), volume: BGM_VOLUME, generated } : null;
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
    if (this.game.cache.audio.exists(bgmKey(id))) return this.pump();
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
        this.job = null;
        if (this.wanted && this.track(this.wanted)?.generated === job.id) this.playBgm(this.wanted); // it was waiting for this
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
    const file = this.sfxFile(id);
    this.game.sound.play(file?.key ?? sfxKey(id), { volume: file?.volume ?? VOLUME[id] ?? 0.6, detune: spread ? (Math.random() * 2 - 1) * spread : 0 });
  }

  /** Starts a looping track (no restart when it is already playing). Remembered while BGM is off. */
  playBgm(slot: MusicSlot): void {
    const track = this.track(slot);
    if (!track) return; // a screen without its own music: the current one goes on
    this.wanted = slot;
    if (!this.context || !this.settings.bgm) return;
    if (this.current?.key === track.key) {
      this.current.slot = slot;
      (this.current.sound as Phaser.Sound.WebAudioSound).setVolume(track.volume); // context exists: Web Audio
      return;
    }
    this.stopCurrent();
    if (!this.game.cache.audio.exists(track.key)) {
      if (track.generated) this.prioritize(track.generated); // starts by itself when rendered
      return;
    }
    const sound = this.game.sound.add(track.key, { loop: true, volume: track.volume });
    sound.play();
    this.current = { slot, key: track.key, sound };
  }

  stopBgm(): void {
    this.wanted = null;
    this.stopCurrent();
  }

  /** The track that should be playing (even while BGM is switched off). Used by tests. */
  get wantedBgm(): MusicSlot | null {
    return this.wanted;
  }

  get startedBgm(): MusicSlot | null {
    return this.current?.slot ?? null; // started (the browser may still hold it until the first tap)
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
