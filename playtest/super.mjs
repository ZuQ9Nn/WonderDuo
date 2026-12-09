// Super special: the debug menu item, and the surge in the stage 4 / 5 boss fights (GDD 4.3).
const g = `game.scene.getScene('Game')`;
const d = `${g}.director`;
const S = 720 / 640; // default 1280x720 viewport
const at = (x, y) => ({ x: Math.round(x * S), y: Math.round(y * S) });
const start = (stage) => [
  { name: `start stage ${stage}`, action: 'eval', code: `
    for (const s of game.scene.getScenes(false)) game.scene.stop(s.scene.key);
    game.scene.start('Game', { stage: ${stage}, character: 'dragon' });` },
  { name: 'Game up', action: 'waitFor', expression: `!!${d}.enemies`, timeout: 8000 },
  { name: 'cannot be hurt', action: 'eval', code: `${g}.hurt = () => {}; ${d}.enemies.spawns.forEach((p) => (p.spawned = true)); window.__used = []; ${g}.bus.on('special-used', (e) => window.__used.push(e.id));` },
];
// Stand in the boss arena and wait for the intro to end
const toBoss = [
  { name: 'warp to the boss', action: 'eval', code: `${g}.debugWarp('boss')` },
  { name: 'boss fight', action: 'waitFor', expression: `!!${d}.boss.state && ${d}.boss.state.phase !== 'intro'`, timeout: 8000 },
];
const collect = [
  { name: 'three crystals came out', action: 'waitFor', expression: `${d}.pickups.live.filter((p) => p.kind === 'crystal').length === 3`, timeout: 9000 },
  { name: 'crystals', action: 'screenshot' },
  { name: 'walk over them', action: 'waitFor', expression: `(() => { const c = ${d}.pickups.live.find((p) => p.kind === 'crystal'); if (c) ${g}.player.place({ x: c.pos.x, y: c.pos.y }); return ${d}.transformed; })()`, timeout: 5000, poll: 100 },
  { name: 'the gauge is full too', action: 'expect', expect: { expression: `${d}.gauges.special`, equals: 100 } },
  { name: 'use it', action: 'waitFor', expression: `(() => { ${g}.pendingSpecial = true; return window.__used.length > 0; })()`, timeout: 6000, poll: 100 },
  { name: 'it was the super special', action: 'expect', expect: { expression: `window.__used[0]`, equals: 'breath' } },
];
export default [
  ...start(1),
  { name: 'press D', action: 'click', ...at(15, 55) },
  { name: 'debug menu up', action: 'waitFor', expression: `game.scene.isActive('Debug')`, timeout: 3000 },
  { name: 'debug menu', action: 'screenshot' },
  { name: 'pick the super special', action: 'click', ...at(180, 461) },
  { name: 'breath after the cut-in', action: 'waitFor', expression: `window.__used.includes('breath')`, timeout: 6000 },
  { name: 'breathing', action: 'wait', ms: 600 },
  { name: 'super', action: 'screenshot' },

  ...start(4),
  ...toBoss,
  { name: 'no crystals yet', action: 'expect', expect: { expression: `${d}.pickups.live.filter((p) => p.kind === 'crystal').length`, equals: 0 } },
  { name: 'bring the reaper to half HP', action: 'eval', code: `${d}.boss.hit(${d}.boss.state.hp / 2)` },
  ...collect,

  ...start(5),
  ...toBoss,
  { name: 'break the armour', action: 'eval', code: `${d}.boss.hit(99999)` },
  ...collect,
];
