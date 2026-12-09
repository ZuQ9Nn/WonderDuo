// Phase 5 exit condition (ARCHITECTURE 10): 3 crystals transform for 20 s; a full gauge lights the face icon.
// Also: the 8 special moves, time stop, extension, chests and weapon tiers.
// Enemies are made by hand and given lots of HP so damage can be read straight from `hp`.
const g = `game.scene.getScene('Game')`;
const hud = `game.scene.getScene('Hud')`;
const D = `${g}.director`;
const last = `${D}.enemies.list[${D}.enemies.list.length - 1]`;
const kd = (type, code, keyCode) => `window.dispatchEvent(new KeyboardEvent('${type}', { code: '${code}', key: '${code}', keyCode: ${keyCode}, which: ${keyCode}, bubbles: true }))`;
const mouse = (type, sx, sy) => `(() => {
  const c = document.querySelector('canvas'); const r = c.getBoundingClientRect(); const k = r.width / 360;
  c.dispatchEvent(new MouseEvent('${type}', { bubbles: true, clientX: r.left + ${sx} * k, clientY: r.top + ${sy} * k, button: 0, buttons: ${type === 'mouseup' ? 0 : 1} }));
})()`;

const start = (character, jumpControl = 'doubletap') => [
  { name: `start Game (${character})`, action: 'eval', code: `
    game.registry.set('save', { version: 1, unlockedStage: 1, bestRank: {}, settings: { bgm: true, sfx: true, lang: 'ja', jumpControl: '${jumpControl}' } });
    for (const s of game.scene.getScenes(false)) game.scene.stop(s.scene.key);
    game.scene.start('Game', { stage: 1, character: '${character}' });` },
  { name: `Game up (${character})`, action: 'waitFor', expression: `!!${D} && !!${hud}.coinText`, timeout: 5000 },
  { name: 'empty field', action: 'eval', code: `${D}.enemies.spawns.forEach((s) => (s.spawned = true)); ${clear}
    ${D}.beams.timer = 1e9; // no auto-fire: only the special move deals damage
    ${g}.player.place({ x: 240, y: 2334 });` },
  { name: 'settle', action: 'wait', ms: 300 },
];
const clear = `{ const L = ${D}.enemies.list; for (const e of L) { e.host.destroy(); e.visual.destroy(); e.shadow.destroy(); } L.length = 0; }`;
const enemy = (kind, x, y, hp = 1000) => `${D}.enemies.create({ kind: '${kind}', at: { x: ${x}, y: ${y} }, spawned: true }); ${last}.hp = ${hp}; window.__hp0 = ${hp};`;
const arm = (tier) => `${D}.tier = ${tier}; ${D}.gauges = { ...${D}.gauges, special: 100 }; ${D}.bus.emit('special-gauge-changed', { value: 100, full: true });`;
const pressE = [
  { name: 'press E', action: 'eval', code: kd('keydown', 'KeyE', 69) },
  { name: 'hold', action: 'wait', ms: 60 },
  { name: 'release E', action: 'eval', code: kd('keyup', 'KeyE', 69) },
];
const transform = [
  { name: 'crystal 1', action: 'eval', code: `${D}.onCrystal()` },
  { name: 'crystal 2', action: 'eval', code: `${D}.onCrystal()` },
  { name: 'crystal 3 -> transform', action: 'eval', code: `${D}.onCrystal()` },
  { name: 'transformed', action: 'expect', expect: { expression: `${D}.transformed && ${D}.gauges.transformLeft > 19 && ${D}.gauges.crystals === 0`, equals: true } },
  { name: 'transformation scene ends', action: 'waitFor', expression: `${g}.gameTime.freezeLeft === 0`, timeout: 2000, poll: 30 },
];

export default [
  ...start('tiger'),

  // --- Gauge fills by hitting, the face icon lights up when full ---
  { name: 'beams on, goblin ahead', action: 'eval', code: `${D}.beams.timer = 0; ${enemy('goblin', 240, 2234)}` },
  { name: 'gauge grows when beams hit', action: 'waitFor', expression: `${D}.gauges.special > 0`, timeout: 3000, poll: 30 },
  { name: 'beams off again', action: 'eval', code: `${D}.beams.timer = 1e9; ${clear}` },
  { name: 'gauge full', action: 'eval', code: arm(1) },
  { name: 'face icon glows', action: 'waitFor', expression: `${hud}.faceGlow.visible === true`, timeout: 1000, poll: 30 },
  { name: 'icon glowing', action: 'screenshot' },

  // --- Face icon tap fires the move (tiger tier 1 = sword fan) and empties the gauge ---
  { name: 'kobold 140 ahead', action: 'eval', code: enemy('kobold', 240, 2194) },
  { name: 'move the pointer to the icon', action: 'eval', code: mouse('mousemove', 316, 588) },
  { name: 'settle pointer', action: 'wait', ms: 50 },
  { name: 'tap icon down', action: 'eval', code: mouse('mousedown', 316, 588) },
  { name: 'tap icon up', action: 'eval', code: mouse('mouseup', 316, 588) },
  { name: 'fan played', action: 'waitFor', expression: `${D}.specials.id === 'fan' || ${last}.hp < ${'1000'}`, timeout: 1000, poll: 20 },
  { name: 'gauge reset to 0', action: 'expect', expect: { expression: `${D}.gauges.special`, equals: 0 } },
  { name: 'untouchable while the move plays', action: 'expect', expect: { expression: `${g}.health.invincibleLeft > 0`, equals: true } },
  { name: 'fan hit the kobold once (25)', action: 'waitFor', expression: `${last}.hp === 975`, timeout: 1500, poll: 30 },
  { name: 'icon tap did not start a stick or jump', action: 'expect', expect: { expression: `${g}.stick.intent().move === null && ${g}.jump.mode === 'ground'`, equals: true } },
  { name: 'fan', action: 'screenshot' },
  { name: 'wait the move out', action: 'wait', ms: 600 },

  // --- Tier 2: clones fire beams too; 5 s ---
  { name: 'clear 2', action: 'eval', code: clear },
  { name: 'tier 2 (clones)', action: 'eval', code: `${arm(2)} ${D}.beams.timer = 0;` },
  ...pressE,
  { name: 'clones playing', action: 'waitFor', expression: `${D}.specials.id === 'clones'`, timeout: 1000, poll: 20 },
  { name: 'two clones beside the player', action: 'expect', expect: { expression: `${D}.specials.clonePositions(${g}.player.feet).length === 2 && ${D}.specials.cloneViews[0].visible`, equals: true } },
  { name: 'clones', action: 'screenshot' },
  { name: 'clones leave after 5 s', action: 'waitFor', expression: `!${D}.specials.playing && !${D}.specials.cloneViews[0].visible`, timeout: 7000, poll: 100 },
  { name: 'beams off', action: 'eval', code: `${D}.beams.timer = 1e9; ${D}.tier = 1;` },

  // --- Tier 3: light rain hits every enemy on screen, not the ones off screen ---
  { name: 'two on screen, one far above', action: 'eval', code: `${enemy('goblin', 150, 2234)}; window.__a = ${last}; ${enemy('goblin', 330, 2284)}; window.__b = ${last}; ${enemy('goblin', 240, 1384)}; window.__c = ${last};` },
  { name: 'tier 3 (rain)', action: 'eval', code: arm(3) },
  ...pressE,
  { name: 'rain hit both on-screen enemies (70)', action: 'waitFor', expression: `window.__a.hp === 930 && window.__b.hp === 930`, timeout: 2500, poll: 30 },
  { name: 'the off-screen one is untouched', action: 'expect', expect: { expression: `window.__c.hp`, equals: 1000 } },
  { name: 'rain', action: 'screenshot' },
  { name: 'wait', action: 'wait', ms: 500 },

  // --- Transformation: 3 crystals, time stops 1.8 s (cut-in), 20 s, stored crystals extend it, otherwise it ends ---
  { name: 'clear 3', action: 'eval', code: clear },
  { name: 'goblin near, to prove time stops', action: 'eval', code: `${enemy('goblin', 240, 2184)}; window.__x0 = ${last}.pos.x; window.__y0 = ${last}.pos.y;` },
  { name: 'crystal 1', action: 'eval', code: `${D}.onCrystal()` },
  { name: 'crystal 2', action: 'eval', code: `${D}.onCrystal()` },
  { name: 'crystals shown', action: 'expect', expect: { expression: `${D}.gauges.crystals`, equals: 2 } },
  { name: 'crystal 3 -> transform', action: 'eval', code: `${D}.onCrystal()` },
  { name: 'transformed for 20 s, crystals reset', action: 'expect', expect: { expression: `${D}.transformed && ${D}.gauges.transformLeft > 19 && ${D}.gauges.crystals === 0`, equals: true } },
  { name: 'time is stopped', action: 'expect', expect: { expression: `${g}.gameTime.freezeLeft > 0`, equals: true } },
  { name: 'record where the goblin is now', action: 'eval', code: `window.__y0 = ${last}.pos.y; window.__x0 = ${last}.pos.x;` },
  { name: 'wait inside the freeze', action: 'wait', ms: 200 },
  { name: 'nothing moved during the freeze', action: 'expect', expect: { expression: `Math.abs(${last}.pos.y - window.__y0) < 0.5 && ${g}.gameTime.freezeLeft > 0`, equals: true } },
  { name: 'transformation', action: 'screenshot' },
  { name: 'the freeze ends', action: 'waitFor', expression: `${g}.gameTime.freezeLeft === 0`, timeout: 2000, poll: 30 },
  { name: 'time counts down', action: 'expect', expect: { expression: `${D}.gauges.transformLeft < 20 && ${D}.gauges.transformLeft > 18`, equals: true } },
  { name: 'HUD time bar drawn without error', action: 'expect', expect: { expression: `${hud}.scene.isActive()`, equals: true } },
  { name: 'enemies move again', action: 'waitFor', expression: `Math.abs(${last}.pos.y - window.__y0) > 1 || ${g}.health.halfHearts < 10`, timeout: 2000, poll: 30 },
  { name: 'clear 4', action: 'eval', code: clear },
  // Stored crystals at time-out extend the form
  { name: 'store 3 crystals and nearly run out', action: 'eval', code: `${D}.onCrystal(); ${D}.onCrystal(); ${D}.onCrystal(); ${D}.gauges = { ...${D}.gauges, transformLeft: 0.1 };` },
  { name: 'crystals counted, not transformed again', action: 'expect', expect: { expression: `${D}.gauges.crystals`, equals: 3 } },
  { name: 'extended instead of ending', action: 'waitFor', expression: `${D}.transformed && ${D}.gauges.crystals === 0 && ${D}.gauges.transformLeft > 19`, timeout: 1500, poll: 30 },
  { name: 'time runs out with no crystals', action: 'eval', code: `${D}.gauges = { ...${D}.gauges, transformLeft: 0.1 };` },
  { name: 'back to human form', action: 'waitFor', expression: `!${D}.transformed`, timeout: 1500, poll: 30 },

  // --- Ultra move while transformed (tiger = claws, 8 enemies max, then back to the start spot) ---
  ...transform,
  { name: 'three goblins on screen', action: 'eval', code: `${enemy('goblin', 150, 2184)}; window.__a = ${last}; ${enemy('goblin', 330, 2224)}; window.__b = ${last}; ${enemy('goblin', 240, 2144)}; window.__c = ${last}; window.__o = { ...${g}.player.feet };` },
  { name: 'gauge full', action: 'eval', code: arm(1) },
  ...pressE,
  { name: 'claws playing', action: 'waitFor', expression: `${D}.specials.id === 'claws'`, timeout: 1000, poll: 20 },
  { name: 'the player stands still for the move', action: 'expect', expect: { expression: `${D}.immobilized`, equals: true } },
  { name: 'claws', action: 'screenshot' },
  { name: 'claws finish', action: 'waitFor', expression: `!${D}.specials.playing`, timeout: 4000, poll: 50 },
  // 3 enemies: 2 s / 3 each, 60 x (1 + 5/7) x 1.5 = 154 per enemy (8 enemies would get 90 each)
  { name: 'every enemy got about 154', action: 'expect', expect: { expression: `[window.__a, window.__b, window.__c].every((e) => Math.abs(1000 - e.hp - 154) <= 1)`, equals: true } },
  { name: 'back at the starting spot', action: 'expect', expect: { expression: `Math.hypot(${g}.player.feet.x - window.__o.x, ${g}.player.feet.y - window.__o.y) < 2`, equals: true } },
  { name: 'back to human form for the next part', action: 'eval', code: `${D}.gauges = { ...${D}.gauges, transformLeft: 0.01 }; ${clear}` },
  { name: 'human', action: 'waitFor', expression: `!${D}.transformed`, timeout: 1500, poll: 30 },

  // --- Chests: touch to open, a crystal always, weapon chest = +1 tier = one more slash stock ---
  { name: 'chest list', action: 'expect', expect: { expression: `${D}.chests.total`, equals: 3 } },
  { name: 'walk onto the weapon chest', action: 'eval', code: `const c = ${D}.chests.chests.find((x) => x.content === 'weapon'); ${g}.player.place({ x: c.at.x, y: c.at.y + 40 }); window.__chest = c;` },
  { name: 'settle on the chest', action: 'wait', ms: 400 },
  { name: 'step on it', action: 'eval', code: `${g}.player.place({ x: window.__chest.at.x, y: window.__chest.at.y })` },
  { name: 'chest opened', action: 'waitFor', expression: `window.__chest.opened === true`, timeout: 1000, poll: 30 },
  { name: 'weapon is tier 2', action: 'expect', expect: { expression: `${D}.tier`, equals: 2 } },
  { name: 'the chest gave a crystal (picked up on the spot)', action: 'expect', expect: { expression: `${D}.gauges.crystals`, equals: 1 } },
  { name: 'tier 2 holds two slashes (docs/tech/R7)', action: 'waitFor', expression: `${D}.slash.stock === 2`, timeout: 2500, poll: 30 },
  { name: 'chest', action: 'screenshot' },
  { name: 'a coin chest pays 30 at once', action: 'eval', code: `const c = ${D}.chests.chests.find((x) => x.content === 'coin30'); ${g}.player.place({ x: c.at.x, y: c.at.y + 40 }); window.__coinChest = c;` },
  { name: 'settle 2', action: 'wait', ms: 300 },
  { name: 'step on the coin chest', action: 'eval', code: `${g}.player.place({ x: window.__coinChest.at.x, y: window.__coinChest.at.y })` },
  { name: 'HUD shows 30 coins', action: 'waitFor', expression: `${hud}.coinText.text === '30'`, timeout: 1000, poll: 30 },

  // --- Dragon: speed x1.35, wave ring / spear / tsunami by tier, dragon breath when transformed ---
  ...start('dragon'),
  { name: 'dragon base speed 102', action: 'expect', expect: { expression: `Math.round(${g}.player.speed)`, equals: 102 } },
  { name: 'goblin 60px ahead', action: 'eval', code: enemy('goblin', 240, 2274) },
  { name: 'tier 1 (ring)', action: 'eval', code: arm(1) },
  ...pressE,
  { name: 'ring hit once (40)', action: 'waitFor', expression: `${last}.hp === 960`, timeout: 2000, poll: 30 },
  { name: 'ring', action: 'screenshot' },
  { name: 'wait', action: 'wait', ms: 700 },
  { name: 'clear 5', action: 'eval', code: clear },
  { name: 'kobold 140 ahead', action: 'eval', code: enemy('kobold', 240, 2194) },
  { name: 'tier 2 (spear)', action: 'eval', code: arm(2) },
  ...pressE,
  { name: 'spear 60 + 3 lightning x 30 = 150', action: 'waitFor', expression: `${last}.hp === 850`, timeout: 3000, poll: 30 },
  { name: 'spear', action: 'screenshot' },
  { name: 'wait 2', action: 'wait', ms: 600 },
  { name: 'clear 6', action: 'eval', code: clear },
  { name: 'two goblins at different heights', action: 'eval', code: `${enemy('goblin', 100, 2184)}; window.__a = ${last}; ${enemy('goblin', 400, 2284)}; window.__b = ${last};` },
  { name: 'tier 3 (tsunami)', action: 'eval', code: arm(3) },
  ...pressE,
  { name: 'tsunami hit both (80)', action: 'waitFor', expression: `window.__a.hp === 920 && window.__b.hp === 920`, timeout: 3000, poll: 30 },
  { name: 'tsunami', action: 'screenshot' },
  { name: 'wait 3', action: 'wait', ms: 400 },
  { name: 'clear 7', action: 'eval', code: clear },
  ...transform,
  { name: 'transformed dragon is faster (x1.35)', action: 'expect', expect: { expression: `Math.round(${g}.player.speed)`, equals: 138 } },
  { name: 'kobold 140 ahead for the breath', action: 'eval', code: `${enemy('kobold', 240, 2194)}; window.__o = { ...${g}.player.feet };` },
  { name: 'gauge full', action: 'eval', code: arm(1) },
  ...pressE,
  { name: 'dragon breath playing', action: 'waitFor', expression: `${D}.specials.id === 'breath'`, timeout: 1000, poll: 20 },
  { name: 'breath', action: 'screenshot' },
  { name: 'breath ends after 2 s', action: 'waitFor', expression: `!${D}.specials.playing`, timeout: 4000, poll: 50 },
  { name: 'about 20 ticks of 8 landed', action: 'expect', expect: { expression: `window.__hp0 - ${last}.hp >= 120 && window.__hp0 - ${last}.hp <= 170`, equals: true } },
  { name: 'the player did not move while breathing', action: 'expect', expect: { expression: `Math.hypot(${g}.player.feet.x - window.__o.x, ${g}.player.feet.y - window.__o.y) < 2`, equals: true } },

  { name: 'frame rate has not collapsed', action: 'expect', expect: { expression: `game.loop.actualFps`, atLeast: 15 } },
];
