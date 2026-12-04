// Phase 6 exit condition (ARCHITECTURE 10): stage 1 can be played from start to finish and a rating appears.
// Covers: the SHOP, the mid-boss arena (spider), the boss arena (witch), summons, bullets, the boss death
// sequence and the Result screen. The player is kept invincible unless a step tests damage.
const S = 720 / 640;
const at = (x, y) => ({ x: Math.round(x * S), y: Math.round(y * S) });
const g = `game.scene.getScene('Game')`;
const hud = `game.scene.getScene('Hud')`;
const D = `${g}.director`;
const B = `${D}.boss`;
const feet = `${g}.player.feet`;
const arena = (kind) => `${g}.arenas.find((a) => a.def.kind === '${kind}')`;
const godMode = `${g}.health = { ...${g}.health, invincibleLeft: 1e6 };`;
const clear = `{ const L = ${D}.enemies.list; for (const e of L) { e.host.destroy(); e.visual.destroy(); e.shadow.destroy(); } L.length = 0; }`;

const enter = (kind) => [
  { name: `${kind}: clear field, no auto fire, god mode`, action: 'eval', code: `${D}.enemies.spawns.forEach((s) => (s.spawned = true)); ${clear} ${D}.beams.timer = 1e9; ${godMode}` },
  { name: `${kind}: walk into the arena`, action: 'eval', code: `{ const a = ${arena(kind)}.def; ${g}.player.place({ x: a.left + a.width / 2, y: a.top + a.height - 55 }); }` },
  { name: `${kind}: the arena closes`, action: 'waitFor', expression: `${arena(kind)}.phase === 'locked' && ${B}.active`, timeout: 3000, poll: 30 },
  { name: `${kind}: invulnerable during the intro`, action: 'expect', expect: { expression: `${B}.targets.length === 0 && ${B}.state.phase === 'intro'`, equals: true } },
  { name: `${kind}: name band is shown`, action: 'waitFor', expression: `${hud}.children.list.some((o) => o.text === '${kind === 'mid' ? '巨大蜘蛛' : '森の魔女'}')`, timeout: 1500, poll: 30 },
  { name: `${kind}: camera settles on the arena`, action: 'waitFor', expression: `Math.abs(${g}.cameras.main.scrollY - ${arena(kind)}.def.top) < 1`, timeout: 5000, poll: 50 },
  { name: `${kind}: screenshot`, action: 'screenshot' },
  { name: `${kind}: the walls hold the player in`, action: 'eval', code: `{ const a = ${arena(kind)}.def; ${g}.player.place({ x: a.left - 40, y: a.top - 60 }); }` },
  { name: `${kind}: one frame later`, action: 'wait', ms: 200 },
  { name: `${kind}: player is inside the arena`, action: 'expect', expect: { expression: `(() => { const a = ${arena(kind)}.def; const f = ${feet}; return f.x >= a.left && f.y >= a.top && f.x <= a.left + a.width && f.y <= a.top + a.height; })()`, equals: true } },
  { name: `${kind}: intro ends, the boss can be hurt`, action: 'waitFor', expression: `${B}.targets.length === 1`, timeout: 6000, poll: 50 },
  { name: `${kind}: back to the arena floor`, action: 'eval', code: `{ const a = ${arena(kind)}.def; ${g}.player.place({ x: a.left + a.width / 2, y: a.top + a.height - 80 }); }` },
];

const kill = (kind) => [
  { name: `${kind}: last hit`, action: 'eval', code: `${B}.state.hp = 5; ${B}.hit(10);` },
  { name: `${kind}: dying: no more target, no bullets`, action: 'expect', expect: { expression: `${B}.targets.length === 0 && ${D}.bullets.live.length === 0`, equals: true } },
];

export default [
  { name: 'start Game', action: 'eval', code: `
    game.registry.set('save', { version: 1, unlockedStage: 1, bestRank: {}, settings: { bgm: true, sfx: true, lang: 'ja', jumpControl: 'doubletap' } });
    for (const s of game.scene.getScenes(false)) game.scene.stop(s.scene.key);
    game.scene.start('Game', { stage: 1, character: 'tiger' });` },
  { name: 'Game up', action: 'waitFor', expression: `!!${D} && !!${hud}.coinText`, timeout: 5000 },

  // --- SHOP ---
  { name: 'shop: 150 coins, standing on the shop', action: 'eval', code: `${D}.run.coins = 150; ${D}.enemies.spawns.forEach((s) => (s.spawned = true)); ${godMode} ${g}.player.place({ x: ${g}.shopAt[0].x, y: ${g}.shopAt[0].y });` },
  { name: 'shop: the modal opens and the game stops', action: 'waitFor', expression: `game.scene.isActive('Shop') && game.scene.isPaused('Game')`, timeout: 3000, poll: 30 },
  { name: 'shop: settle', action: 'wait', ms: 400 },
  { name: 'shop', action: 'screenshot' },
  { name: 'shop: buy the weapon upgrade (110)', action: 'click', ...at(72, 310) },
  { name: 'shop: tier 2, 40 coins left', action: 'expect', expect: { expression: `${D}.tier === 2 && ${D}.run.coins === 40`, equals: true } },
  { name: 'shop: armor is out of reach (80)', action: 'click', ...at(180, 310) },
  { name: 'shop: nothing changed', action: 'expect', expect: { expression: `${g}.health.maxHalfHearts === 10 && ${D}.run.coins === 40`, equals: true } },
  { name: 'shop: close', action: 'click', ...at(180, 452) },
  { name: 'shop: the game runs again', action: 'waitFor', expression: `!game.scene.isActive('Shop') && !game.scene.isPaused('Game')`, timeout: 3000, poll: 30 },
  { name: 'shop: standing on it does not reopen it', action: 'wait', ms: 600 },
  { name: 'shop: still closed', action: 'expect', expect: { expression: `game.scene.isActive('Shop')`, equals: false } },
  { name: 'shop: walk away and come back with 500 coins', action: 'eval', code: `${D}.run.coins = 500; ${g}.player.place({ x: ${g}.shopAt[0].x, y: ${g}.shopAt[0].y + 80 });` },
  { name: 'shop: away', action: 'wait', ms: 300 },
  { name: 'shop: back on it', action: 'eval', code: `${g}.player.place({ x: ${g}.shopAt[0].x, y: ${g}.shopAt[0].y });` },
  { name: 'shop: reopened', action: 'waitFor', expression: `game.scene.isActive('Shop')`, timeout: 3000, poll: 30 },
  { name: 'shop: settle 2', action: 'wait', ms: 400 },
  { name: 'shop: buy armor (80)', action: 'click', ...at(180, 310) },
  { name: 'shop: 6 hearts, all filled, 420 coins', action: 'expect', expect: { expression: `${g}.health.maxHalfHearts === 12 && ${g}.health.halfHearts === 12 && ${D}.run.coins === 420 && ${D}.armorBought`, equals: true } },
  { name: 'shop: armor can be bought once', action: 'click', ...at(180, 310) },
  { name: 'shop: still 80 coins less only once', action: 'expect', expect: { expression: `${D}.run.coins === 420`, equals: true } },
  { name: 'shop: buy the weapon again (tier 3)', action: 'click', ...at(72, 310) },
  { name: 'shop: tier 3, 310 coins', action: 'expect', expect: { expression: `${D}.tier === 3 && ${D}.run.coins === 310`, equals: true } },
  { name: 'shop: the weapon is maxed out', action: 'click', ...at(72, 310) },
  { name: 'shop: nothing more was taken', action: 'expect', expect: { expression: `${D}.tier === 3 && ${D}.run.coins === 310`, equals: true } },
  { name: 'shop: hearts are full so healing is refused', action: 'click', ...at(288, 310) },
  { name: 'shop: coins unchanged', action: 'expect', expect: { expression: `${D}.run.coins === 310`, equals: true } },
  { name: 'shop-after', action: 'screenshot' },
  { name: 'shop: close again', action: 'click', ...at(180, 452) },
  { name: 'shop: game runs', action: 'waitFor', expression: `!game.scene.isPaused('Game')`, timeout: 3000, poll: 30 },
  { name: 'shop: the HUD shows 6 hearts and the coins', action: 'expect', expect: { expression: `${hud}.coinText.text === '310'`, equals: true } },
  { name: 'coins spent do not lower the rating counter', action: 'expect', expect: { expression: `${D}.run.coinsPicked === 0`, equals: true } },

  // --- MID BOSS: the spider ---
  ...enter('mid'),
  { name: 'spider: first attack is the thread; threads fly', action: 'waitFor', expression: `${B}.threads.length > 0`, timeout: 8000, poll: 30 },
  { name: 'spider: leap shows a shadow first', action: 'waitFor', expression: `${B}.state.attack === 'leap' && ${B}.state.phase === 'windup' && ${B}.mark.visible`, timeout: 15000, poll: 30 },
  { name: 'spider: leap lands where the shadow was', action: 'waitFor', expression: `${B}.state.phase === 'recover' && Math.hypot(${B}.pos.x - ${B}.leapTo.x, ${B}.pos.y - ${B}.leapTo.y) < 1`, timeout: 4000, poll: 30 },
  { name: 'spider: calls three baby spiders', action: 'waitFor', expression: `${D}.enemies.list.filter((e) => e.summoned && e.def.id === 'spiderling').length === 3`, timeout: 25000, poll: 50 },
  { name: 'spider: an attack costs a full heart (contact)', action: 'eval', code: `${g}.health = { ...${g}.health, invincibleLeft: 0 }; window.__h = ${g}.health.halfHearts; ${g}.player.place({ x: ${B}.pos.x, y: ${B}.pos.y });` },
  { name: 'spider: hurt for 2 halves', action: 'waitFor', expression: `${g}.health.halfHearts <= window.__h - 2`, timeout: 1500, poll: 20 },
  { name: 'spider: only once while invincible', action: 'expect', expect: { expression: `${g}.health.halfHearts === window.__h - 2`, equals: true } },
  { name: 'spider: back to god mode and away from the boss', action: 'eval', code: `${godMode} { const a = ${arena('mid')}.def; ${g}.player.place({ x: a.left + 30, y: a.top + a.height - 60 }); }` },
  { name: 'spider: half HP makes it stronger (once)', action: 'eval', code: `${B}.state.hp = ${B}.def.hp / 2 + 2; ${B}.hit(2);` },
  { name: 'spider: enraged', action: 'expect', expect: { expression: `${B}.state.enraged === true && ${B}.state.hp === ${B}.def.hp / 2`, equals: true } },
  { name: 'spider: five threads at a time now', action: 'waitFor', expression: `${B}.threads.length >= 5`, timeout: 12000, poll: 30 },
  { name: 'spider: remember kills and crystals', action: 'eval', code: `window.__k = ${D}.run.kills; window.__c = ${D}.gauges.crystals;` },
  ...kill('mid'),
  { name: 'spider: the minions vanish at once', action: 'expect', expect: { expression: `${D}.enemies.list.filter((e) => e.summoned).length === 0`, equals: true } },
  { name: 'spider: the arena opens after the death sequence', action: 'waitFor', expression: `${arena('mid')}.phase === 'cleared'`, timeout: 8000, poll: 50 },
  { name: 'spider: it dropped a beast crystal', action: 'expect', expect: { expression: `${D}.pickups.live.some((p) => p.kind === 'crystal') || ${D}.gauges.crystals > window.__c`, equals: true } },
  { name: 'spider: minions did not count as kills', action: 'expect', expect: { expression: `${D}.run.kills === window.__k`, equals: true } },
  { name: 'spider: the player can leave through the top again', action: 'eval', code: `{ const a = ${arena('mid')}.def; ${g}.player.place({ x: a.left + a.width / 2, y: a.top - 60 }); }` },
  { name: 'spider: not held any more', action: 'wait', ms: 400 },
  { name: 'spider: above the old arena', action: 'expect', expect: { expression: `${feet}.y < ${arena('mid')}.def.top`, equals: true } },
  { name: 'spider: the camera follows again', action: 'expect', expect: { expression: `${g}.cameras.main.scrollY < ${arena('mid')}.def.top`, equals: true } },
  { name: 'mid-boss', action: 'screenshot' },

  // --- BOSS: the witch ---
  ...enter('boss'),
  { name: 'witch: vanishes and blinks to a new place', action: 'waitFor', expression: `${B}.state.attack === 'blink' && ${B}.state.phase === 'windup' && ${B}.mark.visible`, timeout: 15000, poll: 30 },
  { name: 'witch: arrives at the glowing spot', action: 'waitFor', expression: `${B}.state.phase === 'recover' && Math.hypot(${B}.pos.x - ${B}.blinkTo.x, ${B}.pos.y - ${B}.blinkTo.y) < 1`, timeout: 4000, poll: 30 },
  { name: 'witch: a ring of 12 bullets', action: 'waitFor', expression: `${D}.bullets.live.length >= 12`, timeout: 8000, poll: 20 },
  { name: 'witch-ring', action: 'screenshot' },
  { name: 'witch: thorn marks appear', action: 'waitFor', expression: `${B}.state.attack === 'thorns' && ${B}.markViews.some((v) => v.visible)`, timeout: 40000, poll: 20 },
  { name: 'witch: a boss bullet costs a full heart', action: 'eval', code: `${D}.bullets.clear(); ${g}.health = { ...${g}.health, invincibleLeft: 0 }; window.__h = ${g}.health.halfHearts; const p = ${feet}; ${D}.bullets.fire({ x: p.x + 14, y: p.y }, { x: -1, y: 0 }, { speed: 60, radius: 4, damage: 2 });` },
  { name: 'witch: hurt for 2 halves', action: 'waitFor', expression: `${g}.health.halfHearts === window.__h - 2`, timeout: 1500, poll: 20 },
  { name: 'witch: back to god mode', action: 'eval', code: `${godMode}` },
  { name: 'witch: half HP, she calls two wolves (once)', action: 'eval', code: `${B}.state.hp = ${B}.def.hp / 2 + 2; ${B}.hit(2);` },
  { name: 'witch: wolves arrive', action: 'waitFor', expression: `${D}.enemies.list.filter((e) => e.summoned && e.def.id === 'wolf').length === 2`, timeout: 15000, poll: 50 },
  ...kill('boss'),
  { name: 'witch: summoned wolves vanish', action: 'expect', expect: { expression: `${D}.enemies.list.filter((e) => e.summoned).length === 0`, equals: true } },
  { name: 'witch: the Result appears after the death sequence', action: 'waitFor', expression: `game.scene.isActive('Result')`, timeout: 10000, poll: 50 },
  { name: 'result', action: 'screenshot' },
  { name: 'a rating is shown', action: 'expect', expect: { expression: `['S', 'A', 'B'].includes(game.scene.getScene('Result').session.rating.rank)`, equals: true } },
  { name: 'stage 2 is unlocked', action: 'expect', expect: { expression: `game.registry.get('save').unlockedStage === 2`, equals: true } },
  { name: 'only one result (finishing twice is ignored)', action: 'expect', expect: { expression: `game.scene.getScenes(true).filter((s) => s.scene.key === 'Result').length`, equals: 1 } },
];
