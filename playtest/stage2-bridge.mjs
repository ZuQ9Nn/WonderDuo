// The slower hero (dragon) can walk across the first crumbling bridge of stage 2 without stopping.
const g = `game.scene.getScene('Game')`;
const key = (type) => `window.dispatchEvent(new KeyboardEvent('${type}', { code: 'ArrowUp', key: 'ArrowUp', keyCode: 38, which: 38, bubbles: true }))`;
export default [
  { name: 'boot', action: 'wait', ms: 2500 },
  { name: 'start', action: 'eval', code: `for (const s of game.scene.getScenes(false)) game.scene.stop(s.scene.key); game.scene.start('Game', { stage: 2, character: 'dragon' });` },
  { name: 'up', action: 'waitFor', expression: `!!${g}.director`, timeout: 6000 },
  { name: 'at the foot of the bridge', action: 'eval', code: `${g}.director.enemies.spawns.forEach((s) => (s.spawned = true)); ${g}.player.place({ x: 232, y: 137 * 16 + 8 }); window.__hp = ${g}.health.halfHearts;` },
  { name: 'hold up', action: 'eval', code: key('keydown') },
  { name: 'across', action: 'waitFor', expression: `${g}.player.feet.y < 126 * 16`, timeout: 8000, poll: 30 },
  { name: 'release', action: 'eval', code: key('keyup') },
  { name: 'no fall', action: 'expect', expect: { expression: `${g}.health.halfHearts === window.__hp && ${g}.jump.mode === 'ground'`, equals: true } },
];
