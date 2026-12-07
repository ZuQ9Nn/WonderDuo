// Phase 2 exit condition (ARCHITECTURE 10): holding ArrowUp 0.6s moves the player up; walls block; camera follows.
const S = 720 / 640;
const at = (x, y) => ({ x: Math.round(x * S), y: Math.round(y * S) });
const scene = `game.scene.getScene('Game')`;
const feet = `${scene}.player.feet`;

export default [
  { name: 'fresh save, Title', action: 'eval', code: `
    localStorage.removeItem('wonderduo.save');
    game.registry.set('save', { version: 1, unlockedStage: 1, bestRank: {}, settings: { bgm: true, sfx: true, lang: 'ja', jumpControl: 'doubletap' } });
    for (const s of game.scene.getScenes(false)) if (s.scene.key !== 'Title') game.scene.stop(s.scene.key);
    game.scene.start('Title');` },
  { name: 'Title', action: 'waitFor', expression: `game.scene.isActive('Title')`, timeout: 3000 },
  { name: 'tap title', action: 'click', ...at(180, 300) },
  { name: 'StageSelect', action: 'waitFor', expression: `game.scene.isActive('StageSelect')`, timeout: 3000 },
  { name: 'tap stage 1', action: 'click', ...at(180, 112) },
  { name: 'CharacterSelect', action: 'waitFor', expression: `game.scene.isActive('CharacterSelect')`, timeout: 3000 },
  { name: 'pick dragon', action: 'click', ...at(95, 320) },
  { name: 'Game running', action: 'waitFor', expression: `game.scene.isActive('Game') && !!${scene}.player`, timeout: 3000 },
  { name: 'remember start y', action: 'eval', code: `window.__y0 = ${feet}.y; window.__x0 = ${feet}.x` },
  { name: 'idle: player does not drift', action: 'wait', ms: 300 },
  { name: 'still at start', action: 'expect', expect: { expression: `Math.abs(${feet}.y - window.__y0) < 0.5`, equals: true } },
  { name: 'game-start', action: 'screenshot' },

  { name: 'hold ArrowUp 0.6s', action: 'key', key: 'ArrowUp', duration: 600 },
  { name: 'player moved up (>= 50px, dragon ~102px/s)', action: 'expect', expect: { expression: `window.__y0 - ${feet}.y >= 50`, equals: true } },
  { name: 'player stops after release', action: 'wait', ms: 200 },
  { name: 'velocity is zero', action: 'expect', expect: { expression: `Math.abs(${scene}.player.body.velocity.y) < 1`, equals: true } },

  // Crossing the pit band over the bridge (rows 56-61 = y 896..992); start is at y ~1216
  { name: 'hold Up', action: 'eval', code: `window.dispatchEvent(new KeyboardEvent('keydown', { code: 'ArrowUp', key: 'ArrowUp', keyCode: 38, which: 38, bubbles: true }))` },
  { name: 'walk up over the bridge', action: 'waitFor', expression: `${feet}.y < 2077`, timeout: 8000, poll: 20 },
  { name: 'release Up', action: 'eval', code: `window.dispatchEvent(new KeyboardEvent('keyup', { code: 'ArrowUp', key: 'ArrowUp', keyCode: 38, which: 38, bubbles: true }))` },
  { name: 'crossed the pit band', action: 'expect', expect: { expression: `${feet}.y < 2080`, equals: true } },
  { name: 'camera follows the player (player on screen)', action: 'expect', expect: { expression: `${feet}.y - ${scene}.cameras.main.scrollY > 0 && ${feet}.y - ${scene}.cameras.main.scrollY < 640`, equals: true } },
  { name: 'cliffs', action: 'screenshot' },

  // Walls: walk left into the border wall (x = 16) and stay out of it
  // (the road runs along cliffs, so the border wall is only reachable in the arenas)
  { name: 'move into the mid-boss arena', action: 'eval', code: `${scene}.arenas.forEach((a) => (a.phase = 'cleared')); ${scene}.player.place({ x: 242, y: 1528 })` },
  { name: 'settle', action: 'wait', ms: 300 },
  { name: 'hold Left', action: 'eval', code: `window.dispatchEvent(new KeyboardEvent('keydown', { code: 'ArrowLeft', key: 'ArrowLeft', keyCode: 37, which: 37, bubbles: true }))` },
  { name: 'walk left into the wall', action: 'waitFor', expression: `${scene}.player.body.x < 40`, timeout: 8000, poll: 20 },
  { name: 'keep pushing', action: 'wait', ms: 400 },
  { name: 'release Left', action: 'eval', code: `window.dispatchEvent(new KeyboardEvent('keyup', { code: 'ArrowLeft', key: 'ArrowLeft', keyCode: 37, which: 37, bubbles: true }))` },
  { name: 'not inside the wall', action: 'expect', expect: { expression: `${scene}.player.body.x >= 16 - 0.5`, equals: true } },
  { name: 'but reached it', action: 'expect', expect: { expression: `${scene}.player.body.x < 40`, equals: true } },

  // (pits are no longer solid: falling is covered by phase3-jump.mjs)
  { name: 'walls', action: 'screenshot' },

  // Headless software GL is slower than a phone GPU; this only catches collapses. Real 60fps check: phase 8 on a device.
  { name: 'frame rate has not collapsed', action: 'expect', expect: { expression: `game.loop.actualFps`, atLeast: 15 } },
];
