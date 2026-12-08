// Stage 5 (docs/tech/R13-stage5.md): laser fences, machines, the walker tank, both forms of the last boss and the ending.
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

const E = `game.scene.getScene('Ending')`;
const picture = (n, wait) => [
  step(`picture ${n}`, `${E}.index === ${n - 1}`, 12000),
  { name: 'let it play', action: 'wait', ms: wait },
  shot(`ending-${n}`),
  { name: 'tap', action: 'eval', code: `if (${E}.index === ${n - 1}) ${E}.skip();` },
];

export default [
  { name: 'boot', action: 'wait', ms: 2500 },
  { name: 'start stage 5', action: 'eval', code: `for (const s of game.scene.getScenes(false)) game.scene.stop(s.scene.key); game.scene.start('Game', { stage: 5, character: 'dragon' });` },
  step('Game up', `!!${D} && !!game.scene.getScene('Hud').coinText`),
  step('stage 5 music', `${A}.wantedBgm === 'stage5'`),
  shot('start'),

  // --- laser: jumping does not clear it ---
  { name: 'stand before a fence', action: 'eval', code: `${calm} ${safe} ${to(15, 137)} ${g}.camState = { y: ${137 * 16 - 230}, bestY: ${137 * 16 - 230} };` },
  step('light on', `${g}.lasers.fences.find((f) => f.y === 135 * 16 + 8).on`, 8000),
  ...hold('laser'),
  { name: 'jump into it', action: 'eval', code: `window.__hp = ${g}.health.halfHearts; ${to(15, 135)} ${open} ${g}.jump = { ...${g}.jump, mode: 'air', t: 0, velocity: { x: 0, y: 0 } };` },
  step('it costs a heart', `${g}.health.halfHearts === window.__hp - 2`, 5000),

  // --- grunts ---
  step('landed', `${g}.jump.mode === 'ground'`),
  { name: 'machines', action: 'eval', code: `${calm} ${safe} ${to(15, 118)} ${g}.camState = { y: ${118 * 16 - 230}, bestY: ${118 * 16 - 230} }; const e = ${D}.enemies; ['mechaSlime','mechaWolf','mechaOgre','drone','trooper'].forEach((k, i) => e.create({ kind: k, at: { x: 150 + i * 46, y: 118 * 16 - 110 }, spawned: true }));` },
  { name: 'settle', action: 'wait', ms: 900 },
  ...hold('machines'),

  // --- walker tank ---
  { name: 'mid boss', action: 'eval', code: `${calm} ${g}.camState = { y: 82 * 16, bestY: 82 * 16 }; ${to(15, 98)}` },
  step('the tank is here', `${D}.boss.def?.id === 'tank'`),
  step('shelling', `${D}.boss.thornLeft > 0`, 15000),
  ...hold('tank'),
  { name: 'finish it', action: 'eval', code: `${D}.boss.hit(9999)` },
  step('the gate opens', `!${g}.gate`, 15000),

  // --- last boss ---
  { name: 'boss', action: 'eval', code: `${calm} ${g}.camState = { y: 0, bestY: 0 }; ${to(15, 16)}` },
  step('the armour is here', `${D}.boss.def?.id === 'mecha'`),
  step('it fights', `${D}.boss.state.phase === 'act'`, 15000),
  ...hold('mecha'),
  { name: 'break the armour', action: 'eval', code: `${D}.boss.hit(9999)` },
  step('the brain rises', `${D}.boss.def?.id === 'brain'`, 15000),
  { name: 'no result yet', action: 'expect', expect: { expression: `game.scene.isActive('Ending') || game.scene.isActive('Result')`, equals: false } },
  step('eye shut', `${D}.boss.state.phase === 'idle'`, 15000),
  { name: 'a shut eye takes nothing', action: 'eval', code: `window.__bhp = ${D}.boss.state.hp; ${D}.boss.hit(100);` },
  { name: 'still full', action: 'expect', expect: { expression: `${D}.boss.state.hp === window.__bhp`, equals: true } },
  ...hold('eye-shut'),
  step('eye open', `${D}.boss.state.phase === 'act'`, 15000),
  ...hold('eye-open'),
  { name: 'an open eye does', action: 'eval', code: `window.__bhp = ${D}.boss.state.hp; ${D}.boss.hit(100);` },
  { name: 'hurt', action: 'expect', expect: { expression: `${D}.boss.state.hp === window.__bhp - 100`, equals: true } },
  step('open again to finish', `${D}.boss.state.phase !== 'idle'`, 15000),
  { name: 'finish it', action: 'eval', code: `${D}.boss.hit(9999)` },

  // --- ending ---
  step('the ending', `game.scene.isActive('Ending')`, 20000),
  ...picture(1, 2000),
  ...picture(2, 1200),
  ...picture(3, 2800),
  ...picture(4, 4200),
  ...picture(5, 5200),
  ...picture(6, 4200),
  ...picture(7, 3500),
  step('then the result', `game.scene.isActive('Result')`, 12000),
  { name: 'wait', action: 'wait', ms: 2200 },
  shot('result'),
];
