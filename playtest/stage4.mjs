// Stage 4 (docs/tech/R12-stage4.md): runaway cars, gargoyle, poison puddles, the stitched giant and the reaper.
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
const hold = (name) => [
  { name: `hold ${name}`, action: 'eval', code: `${g}.scene.pause();` },
  { name: 'frame', action: 'wait', ms: 150 },
  shot(name),
  { name: 'resume', action: 'eval', code: `${g}.scene.resume();` },
];

export default [
  { name: 'boot', action: 'wait', ms: 2500 },
  { name: 'start stage 4', action: 'eval', code: `for (const s of game.scene.getScenes(false)) game.scene.stop(s.scene.key); game.scene.start('Game', { stage: 4, character: 'tiger' });` },
  step('Game up', `!!${D} && !!game.scene.getScene('Hud').coinText`),
  step('stage 4 music', `${A}.wantedBgm === 'stage4'`),
  shot('start'),

  // --- cars: they hurt on the ground, not in the air ---
  { name: 'stand on the road', action: 'eval', code: `${calm} ${to(15, 121)} ${safe}` },
  step('a car comes', `${g}.cars.lanes.some((l) => l.car.visible && Math.abs(l.car.x - ${g}.player.feet.x) < 90 && Math.abs(l.top - 121 * 16) < 8)`, 8000),
  ...hold('car'),
  { name: 'be hit', action: 'eval', code: `${open} window.__hp = ${g}.health.halfHearts;` },
  step('a car costs a heart', `${g}.health.halfHearts === window.__hp - 2`, 8000),
  { name: 'next car in the air', action: 'eval', code: safe },
  step('car on the player', `${g}.cars.hits(${g}.player.feet)`, 8000),
  { name: 'jumping', action: 'eval', code: `${open} window.__hp = ${g}.health.halfHearts; ${g}.jump = { ...${g}.jump, mode: 'air', t: 0, velocity: { x: 0, y: 0 } };` },
  { name: 'while it passes', action: 'wait', ms: 150 },
  { name: 'no damage in the air', action: 'expect', expect: { expression: `${g}.health.halfHearts === window.__hp`, equals: true } },

  // --- grunts ---
  step('landed', `${g}.jump.mode === 'ground'`),
  { name: 'new faces', action: 'eval', code: `${calm} ${safe} ${to(15, 140)} ${g}.camState = { y: ${140 * 16 - 230}, bestY: ${140 * 16 - 230} }; const e = ${D}.enemies; ['clerk','crow','gargoyle','poisonSlime','stitched'].forEach((k, i) => e.create({ kind: k, at: { x: 150 + i * 46, y: 140 * 16 - (k === 'gargoyle' ? 190 : 110) }, spawned: true }));` },
  { name: 'settle', action: 'wait', ms: 1200 },
  { name: 'the far gargoyle is stone', action: 'expect', expect: { expression: `${D}.enemies.list.find((e) => e.def.id === 'gargoyle').intangible`, equals: true } },
  step('poison on the floor', `${D}.enemies.puddles.length > 0`, 4000),
  shot('grunts'),
  { name: 'clear', action: 'eval', code: calm },

  // --- a felled office zombie warns that it will get up ---
  { name: 'fell a clerk', action: 'eval', code: `const d = ${D}; d.enemies.create({ kind: 'clerk', at: { x: ${g}.player.feet.x, y: ${g}.player.feet.y - 80 }, spawned: true }); const e = d.enemies.list.at(-1); d.onKill(d.enemies.hit(e.id, 999, { x: 0, y: -1 }), true);` },
  { name: 'lie', action: 'wait', ms: 300 },
  { name: 'it lies', action: 'expect', expect: { expression: `${D}.enemies.list.at(-1).ai.phase === 'down'`, equals: true } },
  ...hold('revive-warning'),
  { name: 'clear again', action: 'eval', code: calm },

  // --- stitched giant ---
  { name: 'mid boss', action: 'eval', code: `${calm} ${g}.camState = { y: 82 * 16, bestY: 82 * 16 }; ${to(15, 98)}` },
  step('the giant is here', `${D}.boss.def?.id === 'giant'`),
  step('a shock wave', `${D}.boss.waves.length > 0 && ${D}.boss.waves[0].r > 60`, 15000),
  ...hold('giant'),
  { name: 'finish it', action: 'eval', code: `${D}.boss.hit(9999)` },
  step('the gate opens', `!${g}.gate`, 15000),

  // --- reaper ---
  { name: 'boss', action: 'eval', code: `${calm} ${g}.camState = { y: 0, bestY: 0 }; ${to(15, 16)}` },
  step('the reaper is here', `${D}.boss.def?.id === 'reaper'`),
  step('one scythe', `${D}.boss.heads.length === 1 && ${D}.boss.heads[0].t > 0.5`, 15000),
  ...hold('reaper'),
  { name: 'half HP', action: 'eval', code: `${D}.boss.hit(750)` },
  step('two scythes', `${D}.boss.heads.length === 2 && ${D}.boss.heads[0].t > 0.5`, 20000),
  ...hold('two-scythes'),
  { name: 'finish it', action: 'eval', code: `${D}.boss.hit(9999)` },
  step('result', `game.scene.isActive('Result')`, 20000),
  { name: 'stage select', action: 'eval', code: `for (const s of game.scene.getScenes(false)) game.scene.stop(s.scene.key); game.scene.start('StageSelect', {});` },
  { name: 'wait', action: 'wait', ms: 800 },
  shot('select'),
];
