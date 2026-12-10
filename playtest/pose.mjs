// Screenshots of the pull-charge poses with focus lines (levels 1-3) and the resting pose.
const g = `game.scene.getScene('Game')`;
const pull = (level) => `Object.defineProperty(${g}.pull, 'aim', { configurable: true, get: () => ({ dir: { x: 0.9, y: -0.4 }, level: ${level} }) })`;
export default [
  { name: 'start Game (dragon)', action: 'eval', code: `for (const s of game.scene.getScenes(false)) game.scene.stop(s.scene.key); game.scene.start('Game', { stage: 1, character: 'dragon' });` },
  { name: 'Game up', action: 'waitFor', expression: `!!${g}.director && !!${g}.director.enemies`, timeout: 5000 },
  { name: 'clear the area', action: 'eval', code: `${g}.arenas.forEach((a) => (a.phase = 'cleared')); ${g}.director.enemies.spawns.forEach((s) => (s.spawned = true));` },
  { name: 'level 1', action: 'eval', code: pull(1) },
  { name: 'settle', action: 'wait', ms: 300 },
  { name: 'pose-pull-1', action: 'screenshot' },
  { name: 'level 3', action: 'eval', code: pull(3) },
  { name: 'settle', action: 'wait', ms: 300 },
  { name: 'pose-pull-3', action: 'screenshot' },
  { name: 'release', action: 'eval', code: `delete ${g}.pull.aim` },
  { name: 'settle', action: 'wait', ms: 400 },
  { name: 'pose-rest', action: 'screenshot' },
];
