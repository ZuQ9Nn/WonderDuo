// Debug menu: with "game over: OFF" the hearts reach 0 and the run goes on; with it ON the dialog appears.
const S = 720 / 640;
const at = (x, y) => ({ x: Math.round(x * S), y: Math.round(y * S) });
const active = (k) => `game.scene.isActive('${k}')`;
export default [
  { name: 'start the game', action: 'eval', code: `
    localStorage.removeItem('wonderduo.save');
    for (const s of game.scene.getScenes(false)) game.scene.stop(s.scene.key);
    game.scene.start('Game', { stage: 1, character: 'tiger' });` },
  { name: 'Game + Hud running', action: 'waitFor', expression: `${active('Game')} && ${active('Hud')}`, timeout: 5000 },
  { name: 'open debug menu', action: 'click', ...at(15, 55) },
  { name: 'Debug active', action: 'waitFor', expression: active('Debug'), timeout: 3000 },
  { name: 'toggle game over off', action: 'click', ...at(180, 110) },
  { name: 'Game running again', action: 'waitFor', expression: `!game.scene.isPaused('Game') && !${active('Debug')}`, timeout: 3000 },
  { name: 'take lethal damage', action: 'eval', code: `
    const g = game.scene.getScene('Game'); g.health = { ...g.health, halfHearts: 1, invincibleLeft: 0 }; g.hurt(5, 'contact', null);` },
  { name: 'hearts are 0, no game over', action: 'expect', expect: { expression: `game.scene.getScene('Game').health.halfHearts === 0 && !game.scene.isActive('GameOver')`, equals: true } },
  { name: 'toggle game over back on', action: 'eval', code: `game.scene.getScene('Game').debugNoGameOver = false; const g = game.scene.getScene('Game'); g.health = { ...g.health, halfHearts: 1, invincibleLeft: 0 }; g.hurt(5, 'contact', null);` },
  { name: 'game over dialog shows', action: 'waitFor', expression: active('GameOver'), timeout: 3000 },
];
