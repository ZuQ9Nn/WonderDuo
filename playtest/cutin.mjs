// The transformation cut-in (docs/tech/R14-transform-cutin.md): three faces, then back to the game.
const g = `game.scene.getScene('Game')`;
const D = `${g}.director`;
const step = (name, expression, timeout = 8000) => ({ name, action: 'waitFor', expression, timeout, poll: 20 });
const eva = (name, code) => ({ name, action: 'eval', code });
// Freezing the Game's clock holds the cut-in on one moment for a screenshot
const at = (name, left) => [
  step(`reach ${name}`, `game.scene.isActive('Cutin') && ${g}.gameTime.freezeLeft <= ${left}`),
  eva(`hold ${name}`, `${g}.scene.pause(); ${g}.gameTime = { ...${g}.gameTime, freezeLeft: ${left} };`),
  { name: 'frame', action: 'wait', ms: 150 },
  { name, action: 'screenshot' },
  eva('resume', `${g}.scene.resume();`),
];
const run = (c) => [
  eva(`start as ${c}`, `for (const s of game.scene.getScenes(false)) game.scene.stop(s.scene.key); game.scene.start('Game', { stage: 1, character: '${c}' });`),
  { name: 'wait', action: 'wait', ms: 900 },
  step('Game up', `!!${D} && !!game.scene.getScene('Hud').coinText`),
  eva('transform', `${D}.debugTransform();`),
  ...at(`${c}-human`, 1.55),
  ...at(`${c}-half`, 1.2),
  ...at(`${c}-beast`, 0.65),
  step('cut-in gone, beast on the field', `!game.scene.isActive('Cutin') && ${g}.player.appearance.texture === 'hero_${c}_beast' && ${g}.gameTime.freezeLeft === 0`),
];

export default [{ name: 'boot', action: 'wait', ms: 2500 }, ...run('tiger'), ...run('dragon')];
