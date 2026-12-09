// The floor boss breaks apart (GDD 7.2, docs/tech/R16-boss-shatter.md); the mid-boss keeps its explosions.
const g = `game.scene.getScene('Game')`;
const d = `${g}.director`;
const fight = (stage, kind, slow = true) => [
  { name: `start stage ${stage}`, action: 'eval', code: `
    for (const s of game.scene.getScenes(false)) game.scene.stop(s.scene.key);
    game.scene.start('Game', { stage: ${stage}, character: 'dragon' });` },
  { name: 'Game up', action: 'waitFor', expression: `!!${d}.enemies`, timeout: 8000 },
  { name: 'safe', action: 'eval', code: `${g}.time.timeScale = 1; ${g}.tweens.timeScale = 1; ${g}.hurt = () => {}; ${d}.enemies.spawns.forEach((p) => (p.spawned = true)); window.__ended = false; ${g}.bus.on('boss-ended', () => (window.__ended = true)); window.__shatter = 0; ${g}.bus.on('boss-shatter', () => window.__shatter++);` },
  { name: 'warp', action: 'eval', code: `${g}.debugWarp('${kind}')` },
  { name: 'fight', action: 'waitFor', expression: `!!${d}.boss.state && ${d}.boss.state.phase !== 'intro'`, timeout: 8000 },
  { name: 'kill', action: 'eval', code: `${slow ? `${g}.time.timeScale = 0.15; ${g}.tweens.timeScale = 0.15;` : ''} ${d}.boss.hit(99999); window.__k = performance.now();` },
];
// Slow the clock (0.15x) so the screenshots (slow in a headless browser) land on the moments: game seconds after the kill
const SLOW = 0.15;
const at = (name, game) => [
  { name: `wait for ${game}s`, action: 'waitFor', expression: `(performance.now() - window.__k) * ${SLOW} / 1000 >= ${game}`, timeout: 30000, poll: 20 },
  { name, action: 'screenshot' },
];
const sequence = (name) => [
  ...at(`${name}-a`, 0.6),
  ...at(`${name}-b`, 1.3),
  ...at(`${name}-c`, 1.7),
  ...at(`${name}-d`, 2.1),
  ...at(`${name}-e`, 2.6),
];
export default [
  ...fight(1, 'boss'),
  ...sequence('witch'),
  { name: 'the boss ends after the pieces are gone', action: 'waitFor', expression: `window.__ended === true`, timeout: 60000, poll: 100 },
  { name: 'it shattered once', action: 'expect', expect: { expression: `window.__shatter`, equals: 1 } },
  { name: 'no shard textures left', action: 'expect', expect: { expression: `game.textures.getTextureKeys().filter((k) => k.startsWith('shatter-')).length`, equals: 0 } },

  ...fight(1, 'mid'),
  { name: 'mid-boss: it ends without shattering', action: 'waitFor', expression: `window.__ended === true`, timeout: 60000, poll: 100 },
  { name: 'no shatter for the mid-boss', action: 'expect', expect: { expression: `window.__shatter`, equals: 0 } },

  ...fight(4, 'boss'),
  ...sequence('reaper'),
  { name: 'stage 4 ends', action: 'waitFor', expression: `window.__ended === true`, timeout: 60000, poll: 100 },
  ...fight(5, 'boss', false),
  { name: 'armour falls (no shatter yet)', action: 'wait', ms: 400 },
  { name: 'the armour is not the end', action: 'expect', expect: { expression: `window.__shatter`, equals: 0 } },
  { name: 'the brain appears', action: 'waitFor', expression: `${d}.boss.def?.id === 'brain' && !!${d}.boss.state && ${d}.boss.state.phase !== 'intro'`, timeout: 9000, poll: 100 },
  { name: 'hit the brain while its eye is open', action: 'waitFor', expression: `(() => { ${d}.boss.hit(99999); if (!!${d}.boss.dyingNow) { ${g}.time.timeScale = 0.15; ${g}.tweens.timeScale = 0.15; window.__k = performance.now(); return true; } return false; })()`, timeout: 12000, poll: 50 },
  ...sequence('brain'),
  { name: 'the brain ends', action: 'waitFor', expression: `window.__ended === true`, timeout: 60000, poll: 100 },
  { name: 'it shattered once', action: 'expect', expect: { expression: `window.__shatter`, equals: 1 } },
];
