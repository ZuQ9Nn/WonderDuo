import Phaser from 'phaser';
import type { MusicSlot } from '../core/audio/audio-map';
import type { GameEvents, TypedEmitter } from '../core/events';
import type { SfxId } from '../core/audio/sfx';
import type { SpecialId } from '../core/special';
import { BALANCE } from '../data/balance';
import type { AudioPlayer } from './AudioPlayer';

const SUPER: readonly SpecialId[] = ['breath', 'claws'];

/** Turns play events into sounds and picks the BGM. The game logic never calls the audio directly (ARCHITECTURE 6.2). */
export class GameAudio {
  private gaugeWasFull = false;
  private heartbeat: Phaser.Time.TimerEvent | null = null;

  constructor(
    private readonly scene: Phaser.Scene,
    bus: TypedEmitter<GameEvents>,
    private readonly audio: AudioPlayer,
    music: MusicSlot,
  ) {
    const sfx = (id: SfxId) => () => audio.playSfx(id);
    bus.on('beam-fired', ({ character }) => audio.playSfx(character === 'dragon' ? 'beamDragon' : 'beamTiger'));
    bus.on('enemy-hit', sfx('hit'));
    bus.on('enemy-killed', sfx('kill'));
    bus.on('player-damaged', ({ cause }) => cause !== 'fall' && audio.playSfx('hurt'));
    bus.on('pickup', ({ kind }) => audio.playSfx(kind === 'coin' ? 'coin' : kind === 'heart' ? 'heart' : 'crystal'));
    bus.on('chest-opened', sfx('chest'));
    bus.on('player-jumped', sfx('jump'));
    bus.on('player-landed', sfx('land'));
    bus.on('player-fell', sfx('fall'));
    bus.on('special-gauge-changed', ({ full }) => {
      if (full && !this.gaugeWasFull) audio.playSfx('gaugeFull');
      this.gaugeWasFull = full;
    });
    bus.on('special-used', ({ id }) => audio.playSfx(SUPER.includes(id) ? 'superSpecial' : 'special'));
    bus.on('transform-started', sfx('transform'));
    bus.on('boss-intro', () => {
      audio.playSfx('bossIntro');
      audio.playBgm('boss');
    });
    bus.on('boss-enraged', sfx('bossEnrage'));
    bus.on('boss-dying', () => audio.stopBgm());
    bus.on('boss-explosion', sfx('explosion'));
    bus.on('boss-shatter', sfx('kill')); // a crackle, not a blast: the body crumbles away
    bus.on('boss-ended', () => audio.playBgm(music));
    bus.on('revive-warn', sfx('bossWarn'));
    bus.on('boss-warn', sfx('bossWarn')); // GAME_FEEL 8: a high warning before a boss attack
    bus.on('hearts-changed', ({ half }) => this.setHeartbeat(half <= BALANCE.fx.lowHalfHearts));

    audio.playBgm(music);
  }

  /** One heart or less: a heartbeat every 1.1 s (GAME_FEEL 2.6). */
  private setHeartbeat(on: boolean): void {
    if (on && !this.heartbeat) {
      this.heartbeat = this.scene.time.addEvent({ delay: BALANCE.fx.heartbeatGap * 1000, loop: true, callback: () => this.audio.playSfx('heartbeat') });
    } else if (!on && this.heartbeat) {
      this.heartbeat.remove();
      this.heartbeat = null;
    }
  }
}
