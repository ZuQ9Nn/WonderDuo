// Acceptance I2: left-drag with the mouse acts as the stick (press point = center).
const scene = `game.scene.getScene('Game')`;
const feet = `${scene}.player.feet`;
const fire = (type, sx, sy) => `
  (() => {
    const c = document.querySelector('canvas'); const r = c.getBoundingClientRect();
    const k = r.width / 360; // screen px (360x640) -> client px
    const ev = new MouseEvent('${type}', { bubbles: true, clientX: r.left + ${sx} * k, clientY: r.top + ${sy} * k, button: 0, buttons: ${type === 'mouseup' ? 0 : 1} });
    c.dispatchEvent(ev); // real mouse events fire on the canvas, which is where Phaser listens
  })()`;

export default [
  { name: 'start Game directly', action: 'eval', code: `
    for (const s of game.scene.getScenes(false)) game.scene.stop(s.scene.key);
    game.registry.set('save', { version: 1, unlockedStage: 1, bestRank: {}, settings: { bgm: true, sfx: true, lang: 'ja', jumpControl: 'doubletap' } });
    game.scene.start('Game', { stage: 1, character: 'tiger' });` },
  { name: 'Game up', action: 'waitFor', expression: `!!${scene}.player`, timeout: 5000 },
  { name: 'remember', action: 'eval', code: `window.__y0 = ${feet}.y; window.__x0 = ${feet}.x` },

  { name: 'press at (180,400)', action: 'eval', code: fire('mousedown', 180, 400) },
  { name: 'drag up 60px', action: 'eval', code: fire('mousemove', 180, 340) },
  { name: 'hold', action: 'wait', ms: 600 },
  { name: 'moved up (tiger 120px/s * ~0.6s)', action: 'expect', expect: { expression: `window.__y0 - ${feet}.y >= 50`, equals: true } },
  { name: 'did not move sideways', action: 'expect', expect: { expression: `Math.abs(${feet}.x - window.__x0) < 1`, equals: true } },
  { name: 'stick shown in the HUD', action: 'expect', expect: { expression: `game.scene.getScene('Hud').stickBase.visible`, equals: true } },
  { name: 'stick', action: 'screenshot' },
  { name: 'drag right (center stays)', action: 'eval', code: fire('mousemove', 240, 400) },
  { name: 'hold 2', action: 'wait', ms: 500 },
  { name: 'moved right', action: 'expect', expect: { expression: `${feet}.x - window.__x0 >= 30`, equals: true } },
  { name: 'release', action: 'eval', code: fire('mouseup', 240, 400) },
  { name: 'settle', action: 'wait', ms: 300 },
  { name: 'stick hidden', action: 'expect', expect: { expression: `game.scene.getScene('Hud').stickBase.visible`, equals: false } },
  { name: 'stopped', action: 'expect', expect: { expression: `Math.abs(${scene}.player.body.velocity.x) < 1 && Math.abs(${scene}.player.body.velocity.y) < 1`, equals: true } },

  { name: 'press inside the HUD band is ignored', action: 'eval', code: fire('mousedown', 100, 20) },
  { name: 'drag', action: 'eval', code: fire('mousemove', 100, 80) },
  { name: 'hold 3', action: 'wait', ms: 300 },
  { name: 'stick not active', action: 'expect', expect: { expression: `game.scene.getScene('Hud').stickBase.visible`, equals: false } },
  { name: 'release 2', action: 'eval', code: fire('mouseup', 100, 80) },
];
