// Stage 2 (docs/tech/R10-stage2.md): loads with its own enemies and music, crumbling floor, red slime split,
// the orc's shield, both bosses, and stage 3 stays closed.
const g = `game.scene.getScene('Game')`;
const D = `${g}.director`;
const A = `game.registry.get('audio')`;
const clear = `{ const L = ${D}.enemies.list; for (const e of L) { e.host.destroy(); e.visual.destroy(); e.shadow.destroy(); } L.length = 0; }`;
const calm = `${D}.enemies.spawns.forEach((s) => (s.spawned = true)); ${clear} ${D}.bullets.clear();`;
const safe = `${g}.health = { ...${g}.health, invincibleLeft: 999 };`;
const to = (col, row) => `${g}.player.place({ x: ${col * 16 + 8}, y: ${row * 16 + 8} });`;
const look = (name, row) => [
  { name: `go to row ${row}`, action: 'eval', code: `${g}.arenas.forEach((a) => (a.phase = 'cleared')); ${safe} ${to(15, row)} ${g}.camState = { y: ${row * 16 - 190}, bestY: ${row * 16 - 190} };` },
  { name: 'settle', action: 'wait', ms: 700 },
  { name, action: 'screenshot' },
];
const step = (name, expression, timeout = 6000) => ({ name, action: 'waitFor', expression, timeout, poll: 40 });

export default [
  { name: 'boot', action: 'wait', ms: 2500 },
  { name: 'start stage 2', action: 'eval', code: `for (const s of game.scene.getScenes(false)) game.scene.stop(s.scene.key); game.scene.start('Game', { stage: 2, character: 'tiger' });` },
  step('Game up', `!!${D} && !!game.scene.getScene('Hud').coinText`),
  step('stage 2 music', `${A}.wantedBgm === 'stage2'`),
  { name: 'only stage 2 grunts', action: 'expect', expect: { expression: `${D}.enemies.spawns.every((s) => ['redSlime','archer','blackWolf','orc','ogre'].includes(s.kind)) && ${D}.enemies.spawns.length > 20`, equals: true } },
  { name: 'start', action: 'screenshot' },

  // --- crumbling floor: standing still on it drops the player, who comes back before it ---
  { name: 'stand on the bridge', action: 'eval', code: `${calm} ${to(14, 138)}` },
  { name: 'remember a safe spot', action: 'wait', ms: 300 },
  { name: 'step on', action: 'eval', code: `${to(14, 133)} window.__hp = ${g}.health.halfHearts;` },
  step('the tile falls and so does the player', `${g}.jump.mode === 'fall'`, 3000),
  step('back on solid ground, half a heart less', `${g}.jump.mode === 'ground' && ${g}.health.halfHearts === window.__hp - 1 && ${g}.player.feet.y > 136 * 16`, 3000),
  step('the floor comes back', `!${g}.crumble.isGone({ x: 232, y: 133 * 16 + 8 })`, 6000),

  // --- the orc's shield and the red slime ---
  { name: 'an orc ahead', action: 'eval', code: `${calm} ${safe} ${to(15, 140)} ${D}.enemies.create({ kind: 'orc', at: { x: 248, y: 140 * 16 - 60 }, spawned: true });` },
  step('shield up toward the player', `!!${D}.enemies.list[0]?.guard && ${D}.enemies.list[0].guard.y > 0.5`, 3000),
  { name: 'blocks a beam from the front, not from behind', action: 'expect', expect: { expression: `(() => { const e = ${D}.enemies.list[0]; return ${D}.enemies.blocks(e.id, { x: 0, y: -1 }) && !${D}.enemies.blocks(e.id, { x: 0, y: 1 }); })()`, equals: true } },
  { name: 'orc', action: 'screenshot' },
  step('it can still be killed', `${D}.enemies.list.length === 0`, 20000),
  { name: 'an ogre next to the player', action: 'eval', code: `${calm} ${D}.enemies.create({ kind: 'ogre', at: { x: 262, y: 140 * 16 - 20 }, spawned: true });` },
  { name: 'windup', action: 'wait', ms: 500 },
  { name: 'ogre-warning', action: 'screenshot' },
  { name: 'a red slime', action: 'eval', code: `${calm} const e = ${D}.enemies; e.create({ kind: 'redSlime', at: { x: 248, y: 140 * 16 - 50 }, spawned: true }); ${D}.damageEnemy(e.list[0].id, 999, { x: 0, y: -1 }, 0, false);` },
  { name: 'splits in two', action: 'expect', expect: { expression: `${D}.enemies.list.filter((e) => e.def.id === 'miniSlime').length`, equals: 2 } },

  // --- scenery ---
  { name: 'clear', action: 'eval', code: calm },
  ...look('square', 120),
  ...look('stepping-stones', 30),
  ...look('court', 47),

  // --- mid boss and boss ---
  { name: 'mid boss', action: 'eval', code: `${g}.arenas.forEach((a) => (a.phase = 'waiting')); ${calm} ${g}.camState = { y: 82 * 16, bestY: 82 * 16 }; ${to(15, 98)}` },
  step('golem is here', `${D}.boss.def?.id === 'golem'`),
  step('it charges', `${D}.boss.state?.attack === 'charge' && ${D}.boss.state.phase === 'windup'`, 8000),
  { name: 'golem-charge', action: 'screenshot' },
  step('then it is stunned', `${D}.boss.stunned === true`, 8000),
  { name: 'golem-stunned', action: 'screenshot' },
  { name: 'finish it', action: 'eval', code: `${D}.boss.hit(9999)` },
  step('the gate opens', `!${g}.gate && ${A}.wantedBgm === 'stage2'`, 15000),
  { name: 'boss', action: 'eval', code: `${calm} ${g}.camState = { y: 0, bestY: 0 }; ${to(15, 16)}` },
  step('the priest-king is here', `${D}.boss.def?.id === 'king'`),
  step('skeletons rise', `${D}.enemies.list.some((e) => e.def.id === 'skeleton')`, 10000),
  step('pillars', `${D}.boss.thornLeft > 0`, 10000),
  { name: 'king', action: 'screenshot' },
  { name: 'finish him', action: 'eval', code: `${D}.boss.hit(9999)` },
  step('result', `game.scene.isActive('Result')`, 20000),

  // --- stage 3 is unlocked but not built ---
  { name: 'stage select', action: 'eval', code: `for (const s of game.scene.getScenes(false)) game.scene.stop(s.scene.key); game.scene.start('StageSelect', {});` },
  { name: 'wait', action: 'wait', ms: 800 },
  { name: 'select', action: 'screenshot' },
];
