// Phase 7 exit condition (ARCHITECTURE 10): BGM and sound effects can each be switched off in Settings.
// Also: events -> sounds, BGM per scene, hit stop / shake / debris, the red screen edge, fades.
const S = 720 / 640;
const at = (x, y) => ({ x: Math.round(x * S), y: Math.round(y * S) });
const g = `game.scene.getScene('Game')`;
const hud = `game.scene.getScene('Hud')`;
const D = `${g}.director`;
const A = `game.registry.get('audio')`;
const saved = `JSON.parse(localStorage.getItem('wonderduo.save') ?? '{}').settings`;
const spy = `window.__sfx = []; { const a = ${A}; if (!a.__spied) { a.__spied = true; const o = a.playSfx.bind(a); a.playSfx = (id) => { window.__sfx.push(id); o(id); }; } }`;
const heard = (id) => `window.__sfx.includes('${id}')`;
const clear = `{ const L = ${D}.enemies.list; for (const e of L) { e.host.destroy(); e.visual.destroy(); e.shadow.destroy(); } L.length = 0; }`;

export default [
  { name: 'fresh save on Title', action: 'eval', code: `
    localStorage.removeItem('wonderduo.save');
    game.registry.set('save', { version: 1, unlockedStage: 1, bestRank: {}, settings: { bgm: true, sfx: true, lang: 'ja', jumpControl: 'doubletap' } });
    for (const s of game.scene.getScenes(false)) if (s.scene.key !== 'Title') game.scene.stop(s.scene.key);
    game.scene.start('Title');` },
  { name: 'Title active', action: 'waitFor', expression: `game.scene.isActive('Title')`, timeout: 3000 },
  { name: 'audio player exists with every effect in the cache', action: 'expect', expect: { expression: `!!${A} && ['beamTiger', 'coin', 'kill', 'bossIntro', 'click'].every((k) => game.cache.audio.exists('sfx:' + k))`, equals: true } },
  { name: 'title BGM is chosen and generated', action: 'expect', expect: { expression: `${A}.wantedBgm === 'title' && ${A}.startedBgm === 'title' && game.cache.audio.exists('bgm:title')`, equals: true } },

  // --- Settings: BGM and sound effects can each be switched off ---
  { name: 'spy on sounds', action: 'eval', code: spy },
  { name: 'open settings', action: 'click', ...at(180, 560) },
  { name: 'settings open', action: 'waitFor', expression: `game.scene.isActive('Settings')`, timeout: 3000 },
  { name: 'settle', action: 'wait', ms: 400 },
  { name: 'switch BGM off', action: 'click', ...at(250, 204) },
  { name: 'BGM off is saved and the music stops', action: 'waitFor', expression: `${saved}.bgm === false && ${A}.startedBgm === null`, timeout: 3000 },
  { name: 'the wanted track is remembered', action: 'expect', expect: { expression: `${A}.wantedBgm`, equals: 'title' } },
  { name: 'settle 2', action: 'wait', ms: 400 },
  { name: 'switch BGM on again', action: 'click', ...at(250, 204) },
  { name: 'the title music resumes', action: 'waitFor', expression: `${saved}.bgm === true && ${A}.startedBgm === 'title'`, timeout: 3000 },
  { name: 'settle 3', action: 'wait', ms: 400 },
  { name: 'switch sound effects off', action: 'click', ...at(250, 260) },
  { name: 'SFX off is saved', action: 'waitFor', expression: `${saved}.sfx === false`, timeout: 3000 },
  { name: 'a muted effect is not played', action: 'eval', code: `window.__before = game.sound.sounds.length; ${A}.playSfx('coin'); window.__after = game.sound.sounds.length;` },
  { name: 'no sound object was created', action: 'expect', expect: { expression: `window.__after === window.__before`, equals: true } },
  { name: 'settle 4', action: 'wait', ms: 400 },
  { name: 'switch sound effects on', action: 'click', ...at(250, 260) },
  { name: 'SFX on is saved', action: 'waitFor', expression: `${saved}.sfx === true`, timeout: 3000 },
  { name: 'close settings', action: 'click', ...at(180, 492) },
  { name: 'Title resumed', action: 'waitFor', expression: `!game.scene.isActive('Settings')`, timeout: 3000 },

  // --- Fade between scenes, BGM per scene ---
  { name: 'tap title: it fades out first', action: 'click', ...at(180, 300) },
  { name: 'fading', action: 'expect', expect: { expression: `game.scene.getScene('Title').cameras.main.fadeEffect.isRunning`, equals: true } },
  { name: 'stage select', action: 'waitFor', expression: `game.scene.isActive('StageSelect')`, timeout: 3000 },
  { name: 'select BGM', action: 'expect', expect: { expression: `${A}.wantedBgm`, equals: 'stageSelect' } },

  // --- In the game ---
  { name: 'start Game (tiger)', action: 'eval', code: `
    for (const s of game.scene.getScenes(false)) game.scene.stop(s.scene.key);
    game.scene.start('Game', { stage: 1, character: 'tiger' });` },
  { name: 'Game up', action: 'waitFor', expression: `!!${D} && !!${hud}.coinText`, timeout: 5000 },
  { name: 'spy again', action: 'eval', code: spy },
  { name: 'stage BGM', action: 'expect', expect: { expression: `${A}.wantedBgm === 'stage1' && game.cache.audio.exists('bgm:stage1')`, equals: true } },
  { name: 'field ready: a goblin ahead', action: 'eval', code: `${D}.enemies.spawns.forEach((s) => (s.spawned = true)); ${clear} ${g}.player.place({ x: 240, y: 2334 }); ${D}.enemies.create({ kind: 'goblin', at: { x: 240, y: 2254 }, spawned: true });` },
  { name: 'beams, hits and the kill are heard', action: 'waitFor', expression: `${heard('beamTiger')} && ${heard('hit')} && ${heard('kill')}`, timeout: 8000, poll: 50 },
  { name: 'the coin drop is picked up and heard', action: 'eval', code: `${g}.player.place(${D}.pickups.live[0]?.pos ?? { x: 240, y: 2254 })` },
  { name: 'pickup sound', action: 'waitFor', expression: `${heard('coin')}`, timeout: 3000, poll: 50 },
  { name: 'jump and landing are heard', action: 'eval', code: `${g}.pendingJump = { fromMouse: false };` },
  { name: 'jump + land', action: 'waitFor', expression: `${heard('jump')} && ${heard('land')}`, timeout: 4000, poll: 30 },

  // --- Hurt: hit stop, shake, sound, red edge ---
  { name: 'hurt the player', action: 'eval', code: `${g}.health = { ...${g}.health, invincibleLeft: 0 }; window.__hp = ${g}.health.halfHearts; ${g}.hurt(1, 'contact', null); window.__freeze = ${g}.gameTime.freezeLeft; window.__edge = ${hud}.edge.alpha;` },
  { name: 'a 0.05 s hit stop was requested', action: 'expect', expect: { expression: `window.__freeze >= 0.049`, equals: true } },
  { name: 'the screen edge flashes red', action: 'expect', expect: { expression: `window.__edge > 0.5`, equals: true } },
  { name: 'hurt sound', action: 'expect', expect: { expression: `${heard('hurt')}`, equals: true } },
  { name: 'the edge fades out again', action: 'waitFor', expression: `${hud}.edge.alpha < 0.05`, timeout: 2000, poll: 30 },

  // --- Debris, sparkle, special shake ---
  { name: 'a kill scatters 6 pieces', action: 'eval', code: `const n = ${g}.children.length; ${g}.bus.emit('enemy-killed', { pos: { x: 100, y: 100 } }); window.__debris = ${g}.children.length - n;` },
  { name: '6 pieces', action: 'expect', expect: { expression: `window.__debris`, equals: 6 } },
  { name: 'special shakes the screen and stops time briefly', action: 'eval', code: `${g}.gameTime = { ...${g}.gameTime, freezeLeft: 0 }; ${g}.bus.emit('special-used', { id: 'ring' }); window.__sp = ${g}.gameTime.freezeLeft; window.__shaking = ${g}.cameras.main.shakeEffect.isRunning;` },
  { name: 'special hit stop 0.03 and shake', action: 'expect', expect: { expression: `window.__sp >= 0.029 && window.__shaking`, equals: true } },
  { name: 'special sound', action: 'expect', expect: { expression: `${heard('special')}`, equals: true } },
  { name: 'the gauge-full jingle plays once on the rising edge', action: 'eval', code: `window.__sfx.length = 0; ${g}.bus.emit('special-gauge-changed', { value: 100, full: true }); ${g}.bus.emit('special-gauge-changed', { value: 100, full: true });` },
  { name: 'exactly once', action: 'expect', expect: { expression: `window.__sfx.filter((s) => s === 'gaugeFull').length`, equals: 1 } },

  // --- Low hearts: pulse and heartbeat ---
  { name: 'one heart left', action: 'eval', code: `window.__sfx.length = 0; ${g}.bus.emit('hearts-changed', { half: 2, max: 10 });` },
  { name: 'hearts pulse', action: 'expect', expect: { expression: `${hud}.pulse !== null`, equals: true } },
  { name: 'heartbeat every ~1.1 s', action: 'waitFor', expression: `window.__sfx.filter((s) => s === 'heartbeat').length >= 1`, timeout: 4000, poll: 50 },
  { name: 'healed', action: 'eval', code: `${g}.bus.emit('hearts-changed', { half: 10, max: 10 });` },
  { name: 'pulse stops', action: 'expect', expect: { expression: `${hud}.pulse === null && ${hud}.hearts.alpha === 1`, equals: true } },

  // --- Boss: BGM switches, warnings, explosions ---
  { name: 'mid boss', action: 'eval', code: `${g}.health = { ...${g}.health, invincibleLeft: 1e6 }; window.__sfx.length = 0; { const a = ${g}.arenas.find((x) => x.def.kind === 'mid'); ${g}.player.place({ x: a.def.left + a.def.width / 2, y: a.def.top + a.def.height - 55 }); }` },
  // The jump here is far sooner than in real play, while the tracks are still being rendered in the background
  { name: 'boss BGM and intro roar', action: 'waitFor', expression: `${A}.wantedBgm === 'boss' && ${heard('bossIntro')} && game.cache.audio.exists('bgm:boss')`, timeout: 15000, poll: 30 },
  { name: 'the last hit', action: 'waitFor', expression: `${D}.boss.targets.length === 1`, timeout: 8000, poll: 50 },
  { name: 'kill it', action: 'eval', code: `${D}.beams.timer = 1e9; ${D}.boss.state.hp = 5; ${D}.boss.hit(10);` },
  { name: 'explosions are heard and the BGM stops while it dies', action: 'waitFor', expression: `${heard('explosion')} && ${A}.wantedBgm === null`, timeout: 3000, poll: 30 },
  { name: 'the stage music returns after the mid-boss', action: 'waitFor', expression: `${A}.wantedBgm === 'stage1'`, timeout: 8000, poll: 50 },

  // --- Result and game over ---
  { name: 'clear', action: 'eval', code: `window.__sfx.length = 0; ${g}.finishStage();` },
  { name: 'result music and fanfare', action: 'waitFor', expression: `game.scene.isActive('Result') && ${A}.wantedBgm === 'result' && ${heard('clear')}`, timeout: 3000, poll: 30 },
  { name: 'rows appear one by one', action: 'wait', ms: 2500 },
  { name: 'result', action: 'screenshot' },
  { name: 'game over', action: 'eval', code: `game.scene.stop('Result'); game.scene.resume('Game'); window.__sfx.length = 0; ${g}.openOverlay('GameOver', ${g}.session);` },
  { name: 'game over sound, music stopped', action: 'waitFor', expression: `game.scene.isActive('GameOver') && ${A}.wantedBgm === null && ${heard('gameOver')}`, timeout: 3000, poll: 30 },
];
