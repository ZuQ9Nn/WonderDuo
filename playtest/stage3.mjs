// Stage 3 (docs/tech/R11-stage3.md): floor spears, zombie revival, ghost, spread fire, the headless knight and the count.
const g = `game.scene.getScene('Game')`;
const D = `${g}.director`;
const A = `game.registry.get('audio')`;
const clear = `{ const L = ${D}.enemies.list; for (const e of L) { e.host.destroy(); e.visual.destroy(); e.shadow.destroy(); } L.length = 0; }`;
const calm = `${D}.enemies.spawns.forEach((s) => (s.spawned = true)); ${clear} ${D}.bullets.clear();`;
const safe = `${g}.health = { ...${g}.health, invincibleLeft: 999 };`;
const open = `${g}.health = { ...${g}.health, invincibleLeft: 0 };`;
const to = (col, row) => `${g}.player.place({ x: ${col * 16 + 8}, y: ${row * 16 + 8} });`;
const step = (name, expression, timeout = 6000) => ({ name, action: 'waitFor', expression, timeout, poll: 40 });
const shot = (name) => ({ name, action: 'screenshot' });
const look = (name, row) => [
  { name: `go to row ${row}`, action: 'eval', code: `${g}.arenas.forEach((a) => (a.phase = 'cleared')); ${safe} ${to(15, row)} ${g}.camState = { y: ${row * 16 - 190}, bestY: ${row * 16 - 190} };` },
  { name: 'settle', action: 'wait', ms: 700 },
  shot(name),
];

export default [
  { name: 'boot', action: 'wait', ms: 2500 },
  { name: 'start stage 3', action: 'eval', code: `for (const s of game.scene.getScenes(false)) game.scene.stop(s.scene.key); game.scene.start('Game', { stage: 3, character: 'dragon' });` },
  step('Game up', `!!${D} && !!game.scene.getScene('Hud').coinText`),
  step('stage 3 music', `${A}.wantedBgm === 'stage3'`),
  shot('start'),

  // --- spears: they hurt on the ground, not in the air ---
  { name: 'stand on the spears', action: 'eval', code: `${calm} ${to(14, 130)} ${open} window.__hp = ${g}.health.halfHearts;` },
  step('they hurt', `${g}.health.halfHearts === window.__hp - 1`, 5000),
  step('spears are up', `${g}.spikes.isUp(${g}.player.feet)`, 5000),
  shot('spears'),
  { name: 'in the air', action: 'eval', code: `${open} window.__hp = ${g}.health.halfHearts; ${g}.jump = { ...${g}.jump, mode: 'air', t: 0, velocity: { x: 0, y: 0 } };` },
  { name: 'while jumping', action: 'wait', ms: 300 },
  { name: 'no damage in the air', action: 'expect', expect: { expression: `${g}.health.halfHearts === window.__hp`, equals: true } },

  // --- grunts ---
  { name: 'a zombie dies', action: 'eval', code: `${calm} ${safe} ${to(15, 140)} const e = ${D}.enemies; e.create({ kind: 'zombie', at: { x: 248, y: 140 * 16 - 60 }, spawned: true }); ${D}.damageEnemy(e.list[0].id, 999, { x: 0, y: -1 }, 0, false);` },
  { name: 'it lies there, not a target', action: 'expect', expect: { expression: `${D}.enemies.list.length === 1 && ${D}.enemies.list[0].def.id === 'risen' && ${D}.enemies.targets.length === 0`, equals: true } },
  step('then gets up', `${D}.enemies.targets.length === 1`, 4000),
  { name: 'ghost, armor, pumpkin', action: 'eval', code: `${calm} const e = ${D}.enemies; ['ghost','armor','pumpkin','bat'].forEach((k, i) => e.create({ kind: k, at: { x: 200 + i * 32, y: 140 * 16 - 100 }, spawned: true }));` },
  step('the pumpkin throws three fireballs', `${D}.bullets.live.length >= 3`, 8000),
  shot('grunts'),
  { name: 'clear', action: 'eval', code: calm },
  ...look('market', 120),
  ...look('church', 47),

  // --- headless knight ---
  { name: 'mid boss', action: 'eval', code: `${g}.arenas.forEach((a) => (a.phase = 'waiting')); ${calm} ${g}.camState = { y: 82 * 16, bestY: 82 * 16 }; ${to(15, 98)}` },
  step('the knight is here', `${D}.boss.def?.id === 'knight'`),
  step('the head flies', `${D}.boss.heads.length > 0`, 12000),
  { name: 'mid-air', action: 'wait', ms: 300 },
  shot('knight'),
  step('and comes back', `${D}.boss.heads.length === 0`, 5000),
  { name: 'finish it', action: 'eval', code: `${D}.boss.hit(9999)` },
  step('the gate opens', `!${g}.gate`, 15000),

  // --- the count ---
  { name: 'boss', action: 'eval', code: `${calm} ${g}.camState = { y: 0, bestY: 0 }; ${to(15, 16)}` },
  step('the count is here', `${D}.boss.def?.id === 'count'`),
  step('warning before scattering', `${D}.boss.state?.attack === 'scatter' && ${D}.boss.state.phase === 'windup'`, 40000),
  { name: 'half-way', action: 'wait', ms: 600 },
  shot('count-warning'),
  step('now bats', `${D}.boss.bats.length === 8`, 4000),
  { name: 'cannot be hurt', action: 'eval', code: `window.__bhp = ${D}.boss.state.hp; ${D}.boss.hit(100);` },
  { name: 'same hp, not a target', action: 'expect', expect: { expression: `${D}.boss.state.hp === window.__bhp && ${D}.boss.targets.length === 0`, equals: true } },
  { name: 'swirl', action: 'wait', ms: 900 },
  shot('count-bats'),
  step('re-formed as a giant bat, and open', `${D}.boss.bats.length === 0 && ${D}.boss.targets.length === 1 && ${D}.boss.visual.texture.key === 'boss_countBat'`, 6000),
  step('it aims a slam', `!!${D}.boss.slam && ${D}.boss.lane.visible`, 4000),
  shot('giant-bat'),
  { name: 'in the way', action: 'eval', code: `${D}.bullets.clear(); const m = ${D}.boss.slam; ${g}.player.place({ x: (m.from.x + m.to.x) / 2, y: (m.from.y + m.to.y) / 2 }); ${open} window.__hp = ${g}.health.halfHearts;` },
  step('the slam costs a heart and a half', `${g}.health.halfHearts === window.__hp - 3`, 3000),
  { name: 'safe again', action: 'eval', code: safe },
  step('then the count again', `${D}.boss.visual.texture.key === 'boss_count'`, 8000),
  shot('count'),
  { name: 'finish him', action: 'eval', code: `${D}.boss.hit(9999)` },
  step('result', `game.scene.isActive('Result')`, 20000),
  { name: 'stage select', action: 'eval', code: `for (const s of game.scene.getScenes(false)) game.scene.stop(s.scene.key); game.scene.start('StageSelect', {});` },
  { name: 'wait', action: 'wait', ms: 800 },
  shot('select'),
];
