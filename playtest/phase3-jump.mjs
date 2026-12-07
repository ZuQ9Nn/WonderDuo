// Phase 3 exit condition (ARCHITECTURE 10): a pit can be jumped over; falling costs half a heart and returns the player.
// Pit band A (rows 50-52, y 800..848) has no bridge. Tiger: 120 px/s, jump = 72 px (> 48 px pit).
const scene = `game.scene.getScene('Game')`;
const feet = `${scene}.player.feet`;
const key = (type, code, keyCode) => `window.dispatchEvent(new KeyboardEvent('${type}', { code: '${code}', key: '${code}', keyCode: ${keyCode}, which: ${keyCode}, bubbles: true }))`;
const mouse = (type, sx, sy) => `(() => {
  const c = document.querySelector('canvas'); const r = c.getBoundingClientRect(); const k = r.width / 360;
  c.dispatchEvent(new MouseEvent('${type}', { bubbles: true, clientX: r.left + ${sx} * k, clientY: r.top + ${sy} * k, button: 0, buttons: ${type === 'mouseup' ? 0 : 1} }));
})()`;
const mouseBtn = (type, sx, sy, button, buttons) => `(() => {
  const c = document.querySelector('canvas'); const r = c.getBoundingClientRect(); const k = r.width / 360;
  c.dispatchEvent(new MouseEvent('${type}', { bubbles: true, clientX: r.left + ${sx} * k, clientY: r.top + ${sy} * k, button: ${button}, buttons: ${buttons} }));
})()`;
const placeAt = (x, y) => ({ name: `place at (${x},${y})`, action: 'eval', code: `${scene}.arenas.forEach((a) => (a.phase = 'cleared')); ${scene}.player.place({ x: ${x}, y: ${y} })` }); // arenas off: crossing the pit band can land inside the mid-boss arena
const hearts = `${scene}.health.halfHearts`;

export default [
  { name: 'start Game (tiger)', action: 'eval', code: `
    for (const s of game.scene.getScenes(false)) game.scene.stop(s.scene.key);
    game.registry.set('save', { version: 1, unlockedStage: 1, bestRank: {}, settings: { bgm: true, sfx: true, lang: 'ja', jumpControl: 'doubletap' } });
    game.scene.start('Game', { stage: 1, character: 'tiger' });` },
  { name: 'Game up', action: 'waitFor', expression: `!!${scene}.player`, timeout: 5000 },
  // No enemies: this scenario is about jumping and falling only
  { name: 'empty field', action: 'eval', code: `${scene}.director.enemies.spawns.forEach((s) => (s.spawned = true)); for (const e of ${scene}.director.enemies.list) { e.host.destroy(); e.visual.destroy(); e.shadow.destroy(); } ${scene}.director.enemies.list.length = 0` },

  // --- Space jump over pit band A ---
  placeAt(200, 856+1184),
  { name: 'settle', action: 'wait', ms: 150 },
  { name: 'hold Up', action: 'eval', code: key('keydown', 'ArrowUp', 38) },
  { name: 'walk a little', action: 'wait', ms: 60 },
  { name: 'press Space', action: 'eval', code: key('keydown', 'Space', 32) },
  { name: 'hold Space a frame', action: 'wait', ms: 50 },
  { name: 'release Space', action: 'eval', code: key('keyup', 'Space', 32) },
  { name: 'in the air', action: 'waitFor', expression: `${scene}.jump.mode === 'air'`, timeout: 600, poll: 30 },
  { name: 'wait for landing', action: 'wait', ms: 800 },
  { name: 'release Up', action: 'eval', code: key('keyup', 'ArrowUp', 38) },
  { name: 'landed beyond the pit', action: 'expect', expect: { expression: `${feet}.y < 1984`, equals: true } },
  { name: 'no damage, still 5 hearts', action: 'expect', expect: { expression: hearts, equals: 10 } },
  { name: 'grounded', action: 'expect', expect: { expression: `${scene}.jump.mode`, equals: 'ground' } },

  // --- Falling: walk into the pit ---
  placeAt(200, 872+1184),
  { name: 'record a safe spot', action: 'wait', ms: 150 },
  { name: 'walk into the pit', action: 'key', key: 'ArrowUp', duration: 450 },
  { name: 'falling', action: 'waitFor', expression: `${scene}.jump.mode === 'fall'`, timeout: 1000, poll: 30 },
  { name: 'falling', action: 'screenshot' },
  { name: 'respawned', action: 'waitFor', expression: `${scene}.jump.mode === 'ground' && ${hearts} < 10`, timeout: 2000, poll: 50 },
  { name: 'lost half a heart', action: 'expect', expect: { expression: hearts, equals: 9 } },
  { name: 'back on the floor (not in a pit)', action: 'expect', expect: { expression: `${feet}.y > 2033 && ${feet}.y < 2064`, equals: true } },
  { name: 'invincible after respawn', action: 'expect', expect: { expression: `${scene}.health.invincibleLeft > 0`, equals: true } },
  { name: 'HUD hearts redrawn without error', action: 'expect', expect: { expression: `game.scene.isActive('Hud')`, equals: true } },
  { name: 'hearts', action: 'screenshot' },

  // --- Pull-and-release slash (docs/tech/R8-pull-slash.md): press on the player, pull down, release = a crescent upward ---
  placeAt(200, 1100+1184),
  { name: 'settle 2', action: 'wait', ms: 600 },
  { name: 'where the player is on screen', action: 'eval', code: `const c = ${scene}.playerCentre(); const cam = ${scene}.cameras.main; window.__pa = { x: (c.x - cam.scrollX) * 2, y: (c.y - cam.scrollY) * 2 }; window.__y0 = ${feet}.y;` },
  { name: 'short pull: press', action: 'eval', code: mouse('mousedown', '(window.__pa.x)', '(window.__pa.y)') },
  { name: 'short pull: move 10 px', action: 'eval', code: mouse('mousemove', '(window.__pa.x)', '(window.__pa.y + 10)') },
  { name: 'short pull: release', action: 'eval', code: mouse('mouseup', '(window.__pa.x)', '(window.__pa.y + 10)') },
  { name: 'a short pull is cancelled', action: 'expect', expect: { expression: `${scene}.director.slash.stock`, equals: 1 } },
  { name: 'pull: press on the player', action: 'eval', code: mouse('mousedown', '(window.__pa.x)', '(window.__pa.y)') },
  { name: 'pull: move down', action: 'eval', code: mouse('mousemove', '(window.__pa.x)', '(window.__pa.y + 90)') },
  { name: 'pulling', action: 'wait', ms: 200 },
  { name: 'the press on the player did not start the stick', action: 'expect', expect: { expression: `${scene}.stick.intent().move === null`, equals: true } },
  { name: 'slow aim off: time runs normally while pulling', action: 'expect', expect: { expression: `${scene}.gameTime.slowLeft`, equals: 0 } },
  { name: 'a press on the player never jumps (a tap then a pull)', action: 'expect', expect: { expression: `${scene}.jump.mode`, equals: 'ground' } },
  { name: 'aim at level 3', action: 'expect', expect: { expression: `${scene}.pull.aim?.level`, equals: 3 } },
  { name: 'pull', action: 'screenshot' },
  { name: 'pull: release', action: 'eval', code: mouse('mouseup', '(window.__pa.x)', '(window.__pa.y + 90)') },
  { name: 'the pull slashed (stock spent)', action: 'waitFor', expression: `${scene}.director.slash.stock === 0`, timeout: 1000, poll: 20 },
  { name: 'a crescent flies upward', action: 'expect', expect: { expression: `${scene}.director.beams.live.some((b) => b.crescent > 0 && b.state.dir.y < -0.9)`, equals: true } },
  { name: 'level 3 = x1.5 of the tier width', action: 'expect', expect: { expression: `${scene}.director.beams.live.find((b) => b.crescent > 0)?.crescent`, equals: 24 } },
  { name: 'the pull did not jump', action: 'expect', expect: { expression: `${scene}.jump.mode`, equals: 'ground' } },
  { name: 'no enemies: no automatic beams', action: 'waitFor', expression: `${scene}.director.beams.activeCount === 0`, timeout: 1500 },
  // With the slow-aim setting on, game time runs at x0.5 while pulling
  { name: 'slow aim on', action: 'eval', code: `${scene}.slowAim = true; ${scene}.director.slash = { stock: 1, charge: 0 }` },
  { name: 'slow pull: press', action: 'eval', code: mouse('mousedown', '(window.__pa.x)', '(window.__pa.y)') },
  { name: 'slow pull: move', action: 'eval', code: mouse('mousemove', '(window.__pa.x)', '(window.__pa.y + 30)') },
  { name: 'slow motion while pulling', action: 'waitFor', expression: `${scene}.gameTime.slowLeft > 0 && ${scene}.gameTime.slowScale === 0.5`, timeout: 1000, poll: 20 },
  { name: 'slow pull: release', action: 'eval', code: mouse('mouseup', '(window.__pa.x)', '(window.__pa.y + 30)') },
  { name: 'normal speed after release', action: 'waitFor', expression: `${scene}.gameTime.slowLeft === 0`, timeout: 1000, poll: 20 },
  { name: 'slow aim off again', action: 'eval', code: `${scene}.slowAim = false` },
  { name: 'beams gone', action: 'waitFor', expression: `${scene}.director.beams.activeCount === 0`, timeout: 1500 },
  // A fast flick away from the player is just movement now
  { name: 'flick: press', action: 'eval', code: mouse('mousedown', 180, 600) },
  { name: 'flick: move', action: 'eval', code: mouse('mousemove', 180, 540) },
  { name: 'flick: release', action: 'eval', code: mouse('mouseup', 180, 540) },
  { name: 'wait flick', action: 'wait', ms: 100 },
  { name: 'no slash and no jump from a flick off the player', action: 'expect', expect: { expression: `${scene}.director.beams.activeCount === 0 && ${scene}.jump.mode === 'ground'`, equals: true } },

  // --- Slow upward drag does not jump (start far from the pit so walking cannot fall) ---
  placeAt(200, 1100+1184),
  { name: 'settle 3', action: 'wait', ms: 300 },
  { name: 'press slow', action: 'eval', code: mouse('mousedown', 180, 560) },
  { name: 's1', action: 'wait', ms: 200 },
  { name: 'slow move 1', action: 'eval', code: mouse('mousemove', 180, 520) },
  { name: 's2', action: 'wait', ms: 200 },
  { name: 'slow move 2', action: 'eval', code: mouse('mousemove', 180, 480) },
  { name: 's3', action: 'wait', ms: 200 },
  { name: 'release slow', action: 'eval', code: mouse('mouseup', 180, 480) },
  { name: 'no jump from a slow drag', action: 'expect', expect: { expression: `${scene}.jump.mode`, equals: 'ground' } },

  // --- Double click mode (the default): restart Game with that setting ---
  { name: 'switch to double-tap mode and restart', action: 'eval', code: `
    const save = game.registry.get('save'); game.registry.set('save', { ...save, settings: { ...save.settings, jumpControl: 'doubletap' } });
    for (const sc of game.scene.getScenes(false)) game.scene.stop(sc.scene.key);
    game.scene.start('Game', { stage: 1, character: 'tiger' });` },
  { name: 'Game up 2', action: 'waitFor', expression: `!!${scene}.player`, timeout: 5000 },
  { name: 'empty field 2', action: 'eval', code: `${scene}.director.enemies.spawns.forEach((s) => (s.spawned = true)); for (const e of ${scene}.director.enemies.list) { e.host.destroy(); e.visual.destroy(); e.shadow.destroy(); } ${scene}.director.enemies.list.length = 0` },
  placeAt(200, 1100+1184),
  { name: 'settle 4', action: 'wait', ms: 300 },
  { name: 'click 1 down', action: 'eval', code: mouse('mousedown', 180, 400) },
  { name: 'click 1 up', action: 'eval', code: mouse('mouseup', 180, 400) },
  { name: 'a single click does not jump', action: 'wait', ms: 150 },
  { name: 'still on the ground after one click', action: 'expect', expect: { expression: `${scene}.jump.mode`, equals: 'ground' } },
  { name: 'click 2 down (double click)', action: 'eval', code: mouse('mousedown', 182, 402) },
  { name: 'click 2 up', action: 'eval', code: mouse('mouseup', 182, 402) },
  { name: 'double click jumped', action: 'waitFor', expression: `${scene}.jump.mode === 'air'`, timeout: 1000, poll: 20 },
  { name: 'wait landing 2', action: 'wait', ms: 900 },
  // Two clicks too far apart in time are not a double click
  { name: 'slow click 1 down', action: 'eval', code: mouse('mousedown', 180, 400) },
  { name: 'slow click 1 up', action: 'eval', code: mouse('mouseup', 180, 400) },
  { name: 'gap', action: 'wait', ms: 700 },
  { name: 'slow click 2 down', action: 'eval', code: mouse('mousedown', 180, 400) },
  { name: 'slow click 2 up', action: 'eval', code: mouse('mouseup', 180, 400) },
  { name: 'wait', action: 'wait', ms: 150 },
  { name: 'slow clicks do not jump', action: 'expect', expect: { expression: `${scene}.jump.mode`, equals: 'ground' } },
  // In this mode a flick does nothing
  { name: 'flick down', action: 'eval', code: mouse('mousedown', 180, 560) },
  { name: 'f1', action: 'wait', ms: 15 },
  { name: 'flick move', action: 'eval', code: mouse('mousemove', 180, 440) },
  { name: 'f2', action: 'wait', ms: 15 },
  { name: 'flick up', action: 'eval', code: mouse('mouseup', 180, 440) },
  { name: 'wait 2', action: 'wait', ms: 150 },
  { name: 'a flick does not jump in double-tap mode', action: 'expect', expect: { expression: `${scene}.jump.mode`, equals: 'ground' } },

  // --- Crossing the pit from a standstill with a pointer (the reported problem) ---
  placeAt(200, 855+1184),
  { name: 'settle 5', action: 'wait', ms: 300 },
  { name: 'dbl 1 down', action: 'eval', code: mouse('mousedown', 150, 300) },
  { name: 'dbl 1 up', action: 'eval', code: mouse('mouseup', 150, 300) },
  { name: 'dbl 2 down', action: 'eval', code: mouse('mousedown', 152, 302) },
  { name: 'dbl 2 up', action: 'eval', code: mouse('mouseup', 152, 302) },
  { name: 'double click in the air', action: 'waitFor', expression: `${scene}.jump.mode === 'air'`, timeout: 1000, poll: 20 },
  { name: 'wait landing 3', action: 'wait', ms: 900 },
  { name: 'double click from standstill crossed the pit', action: 'expect', expect: { expression: `${feet}.y < 1984 && ${hearts} === 10`, equals: true } },

  // --- Right click jumps while the left button keeps dragging (one-handed move + jump) ---
  placeAt(200, 855+1184),
  { name: 'settle 7', action: 'wait', ms: 300 },
  // A real mouse always moves before it presses; Phaser swallows a press that also ends hovering the JUMP button
  { name: 'move the pointer first', action: 'eval', code: mouse('mousemove', 180, 500) },
  { name: 'pointer settles', action: 'wait', ms: 50 },
  { name: 'left press', action: 'eval', code: mouse('mousedown', 180, 500) },
  { name: 'drag up', action: 'eval', code: mouse('mousemove', 180, 440) },
  { name: 'moving', action: 'wait', ms: 60 },
  { name: 'right press (left still held)', action: 'eval', code: mouseBtn('mousedown', 180, 440, 2, 3) },
  { name: 'right release', action: 'eval', code: mouseBtn('mouseup', 180, 440, 2, 1) },
  { name: 'right click jumped', action: 'waitFor', expression: `${scene}.jump.mode === 'air'`, timeout: 1000, poll: 20 },
  { name: 'the left drag is still the stick', action: 'expect', expect: { expression: `${scene}.stick.intent().move !== null`, equals: true } },
  { name: 'left release', action: 'eval', code: mouse('mouseup', 180, 440) },
  { name: 'wait landing 5', action: 'wait', ms: 900 },
  { name: 'right click crossed the pit', action: 'expect', expect: { expression: `${feet}.y < 1984 && ${hearts} === 10`, equals: true } },
  // A lone right click (nothing held) jumps too and does not start a stick
  placeAt(200, 855+1184),
  { name: 'settle 8', action: 'wait', ms: 300 },
  { name: 'right only down', action: 'eval', code: mouseBtn('mousedown', 180, 300, 2, 2) },
  { name: 'right only up', action: 'eval', code: mouseBtn('mouseup', 180, 300, 2, 0) },
  { name: 'lone right click jumped', action: 'waitFor', expression: `${scene}.jump.mode === 'air'`, timeout: 1000, poll: 20 },
  { name: 'no stick from a right click', action: 'expect', expect: { expression: `${scene}.stick.intent().move === null`, equals: true } },
  { name: 'wait landing 6', action: 'wait', ms: 900 },

  // --- 'button' jump mode: the HUD shows the JUMP button (only in this mode) ---
  { name: 'no JUMP button in double-tap mode', action: 'expect', expect: { expression: `!!game.scene.getScene('Hud').jumpButton`, equals: false } },
  { name: 'switch to button mode and restart', action: 'eval', code: `
    const save = game.registry.get('save'); game.registry.set('save', { ...save, settings: { ...save.settings, jumpControl: 'button' } });
    for (const sc of game.scene.getScenes(false)) game.scene.stop(sc.scene.key);
    game.scene.start('Game', { stage: 1, character: 'tiger' });` },
  { name: 'Game up 3', action: 'waitFor', expression: `!!${scene}.player && !!game.scene.getScene('Hud').coinText`, timeout: 5000 },
  { name: 'empty field 3', action: 'eval', code: `${scene}.director.enemies.spawns.forEach((s) => (s.spawned = true)); for (const e of ${scene}.director.enemies.list) { e.host.destroy(); e.visual.destroy(); e.shadow.destroy(); } ${scene}.director.enemies.list.length = 0` },
  { name: 'JUMP button is shown in button mode', action: 'expect', expect: { expression: `!!game.scene.getScene('Hud').jumpButton`, equals: true } },
  placeAt(200, 1100+1184),
  { name: 'settle 3b', action: 'wait', ms: 300 },
  { name: 'dbl a down', action: 'eval', code: mouse('mousedown', 150, 300) },
  { name: 'dbl a up', action: 'eval', code: mouse('mouseup', 150, 300) },
  { name: 'dbl b down', action: 'eval', code: mouse('mousedown', 152, 302) },
  { name: 'dbl b up', action: 'eval', code: mouse('mouseup', 152, 302) },
  { name: 'wait 3c', action: 'wait', ms: 150 },
  { name: 'a double click does not jump in button mode', action: 'expect', expect: { expression: `${scene}.jump.mode`, equals: 'ground' } },

  // --- Virtual JUMP button ---
  placeAt(200, 855+1184),
  { name: 'settle 6', action: 'wait', ms: 300 },
  { name: 'JUMP down', action: 'eval', code: mouse('mousedown', 316, 512) },
  { name: 'JUMP up', action: 'eval', code: mouse('mouseup', 316, 512) },
  { name: 'button jumped', action: 'waitFor', expression: `${scene}.jump.mode === 'air'`, timeout: 1000, poll: 20 },
  { name: 'wait landing 4', action: 'wait', ms: 900 },
  { name: 'JUMP button crossed the pit', action: 'expect', expect: { expression: `${feet}.y < 1984 && ${hearts} === 10`, equals: true } },
  { name: 'the button press did not start the stick', action: 'expect', expect: { expression: `${scene}.stick.intent().move === null`, equals: true } },
  { name: 'jump button', action: 'screenshot' },

  // --- Jump assist: taking off too early (landing 808 would be inside the pit 800..848) still clears it ---
  placeAt(200, 880+1184),
  { name: 'settle 9', action: 'wait', ms: 300 },
  { name: 'JUMP down (early)', action: 'eval', code: mouse('mousedown', 316, 512) },
  { name: 'JUMP up (early)', action: 'eval', code: mouse('mouseup', 316, 512) },
  { name: 'assisted jump in the air', action: 'waitFor', expression: `${scene}.jump.mode === 'air'`, timeout: 1000, poll: 20 },
  { name: 'wait landing 7', action: 'wait', ms: 900 },
  { name: 'early take-off still cleared the pit', action: 'expect', expect: { expression: `${feet}.y < 1984 && ${hearts} === 10`, equals: true } },

  { name: 'frame rate has not collapsed', action: 'expect', expect: { expression: `game.loop.actualFps`, atLeast: 15 } },
];
