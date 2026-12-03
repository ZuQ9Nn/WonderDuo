// Phase 3 exit condition (ARCHITECTURE 10): a pit can be jumped over; falling costs half a heart and returns the player.
// Pit band A (rows 50-52, y 800..848) has no bridge. Tiger: 120 px/s, jump = 72 px (> 48 px pit).
const scene = `game.scene.getScene('Game')`;
const feet = `${scene}.player.feet`;
const key = (type, code, keyCode) => `window.dispatchEvent(new KeyboardEvent('${type}', { code: '${code}', key: '${code}', keyCode: ${keyCode}, which: ${keyCode}, bubbles: true }))`;
const mouse = (type, sx, sy) => `(() => {
  const c = document.querySelector('canvas'); const r = c.getBoundingClientRect(); const k = r.width / 360;
  c.dispatchEvent(new MouseEvent('${type}', { bubbles: true, clientX: r.left + ${sx} * k, clientY: r.top + ${sy} * k, button: 0, buttons: ${type === 'mouseup' ? 0 : 1} }));
})()`;
const placeAt = (x, y) => ({ name: `place at (${x},${y})`, action: 'eval', code: `${scene}.player.place({ x: ${x}, y: ${y} })` });
const hearts = `${scene}.health.halfHearts`;

export default [
  { name: 'start Game (tiger)', action: 'eval', code: `
    for (const s of game.scene.getScenes(false)) game.scene.stop(s.scene.key);
    game.registry.set('save', { version: 1, unlockedStage: 1, bestRank: {}, settings: { bgm: true, sfx: true, lang: 'ja' } });
    game.scene.start('Game', { stage: 1, character: 'tiger' });` },
  { name: 'Game up', action: 'waitFor', expression: `!!${scene}.player`, timeout: 5000 },

  // --- Space jump over pit band A ---
  placeAt(100, 856),
  { name: 'settle', action: 'wait', ms: 150 },
  { name: 'hold Up', action: 'eval', code: key('keydown', 'ArrowUp', 38) },
  { name: 'walk a little', action: 'wait', ms: 60 },
  { name: 'press Space', action: 'eval', code: key('keydown', 'Space', 32) },
  { name: 'hold Space a frame', action: 'wait', ms: 50 },
  { name: 'release Space', action: 'eval', code: key('keyup', 'Space', 32) },
  { name: 'in the air', action: 'waitFor', expression: `${scene}.jump.mode === 'air'`, timeout: 600, poll: 30 },
  { name: 'wait for landing', action: 'wait', ms: 800 },
  { name: 'release Up', action: 'eval', code: key('keyup', 'ArrowUp', 38) },
  { name: 'landed beyond the pit', action: 'expect', expect: { expression: `${feet}.y < 800`, equals: true } },
  { name: 'no damage, still 5 hearts', action: 'expect', expect: { expression: hearts, equals: 10 } },
  { name: 'grounded', action: 'expect', expect: { expression: `${scene}.jump.mode`, equals: 'ground' } },

  // --- Falling: walk into the pit ---
  placeAt(100, 872),
  { name: 'record a safe spot', action: 'wait', ms: 150 },
  { name: 'walk into the pit', action: 'key', key: 'ArrowUp', duration: 450 },
  { name: 'falling', action: 'waitFor', expression: `${scene}.jump.mode === 'fall'`, timeout: 1000, poll: 30 },
  { name: 'falling', action: 'screenshot' },
  { name: 'respawned', action: 'waitFor', expression: `${scene}.jump.mode === 'ground' && ${hearts} < 10`, timeout: 2000, poll: 50 },
  { name: 'lost half a heart', action: 'expect', expect: { expression: hearts, equals: 9 } },
  { name: 'back on the floor (not in a pit)', action: 'expect', expect: { expression: `${feet}.y > 849 && ${feet}.y < 880`, equals: true } },
  { name: 'invincible after respawn', action: 'expect', expect: { expression: `${scene}.health.invincibleLeft > 0`, equals: true } },
  { name: 'HUD hearts redrawn without error', action: 'expect', expect: { expression: `game.scene.isActive('Hud')`, equals: true } },
  { name: 'hearts', action: 'screenshot' },

  // --- Mouse flick (fast, up) jumps ---
  placeAt(100, 872),
  { name: 'settle 2', action: 'wait', ms: 1700 },
  { name: 'press', action: 'eval', code: mouse('mousedown', 180, 560) },
  { name: 'm1', action: 'wait', ms: 15 },
  { name: 'move 1', action: 'eval', code: mouse('mousemove', 180, 500) },
  { name: 'm2', action: 'wait', ms: 15 },
  { name: 'move 2', action: 'eval', code: mouse('mousemove', 180, 440) },
  { name: 'm3', action: 'wait', ms: 15 },
  { name: 'release', action: 'eval', code: mouse('mouseup', 180, 440) },
  { name: 'flick jumped', action: 'waitFor', expression: `${scene}.jump.mode === 'air'`, timeout: 1000, poll: 20 },
  { name: 'wait landing', action: 'wait', ms: 800 },

  // --- Slow upward drag does not jump (start far from the pit so walking cannot fall) ---
  placeAt(100, 1100),
  { name: 'settle 3', action: 'wait', ms: 300 },
  { name: 'press slow', action: 'eval', code: mouse('mousedown', 180, 560) },
  { name: 's1', action: 'wait', ms: 200 },
  { name: 'slow move 1', action: 'eval', code: mouse('mousemove', 180, 520) },
  { name: 's2', action: 'wait', ms: 200 },
  { name: 'slow move 2', action: 'eval', code: mouse('mousemove', 180, 480) },
  { name: 's3', action: 'wait', ms: 200 },
  { name: 'release slow', action: 'eval', code: mouse('mouseup', 180, 480) },
  { name: 'no jump from a slow drag', action: 'expect', expect: { expression: `${scene}.jump.mode`, equals: 'ground' } },

  { name: 'frame rate has not collapsed', action: 'expect', expect: { expression: `game.loop.actualFps`, atLeast: 15 } },
];
