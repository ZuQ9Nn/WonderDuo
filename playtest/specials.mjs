// The transformed heroes and the eight special moves, driven from the debug helpers (screenshots to look at).
const g = `game.scene.getScene('Game')`;
const D = `${g}.director`;
const step = (name, expression, timeout = 8000) => ({ name, action: 'waitFor', expression, timeout, poll: 30 });
const eva = (name, code) => ({ name, action: 'eval', code });
const hold = (name) => [eva(`hold ${name}`, `${g}.scene.pause();`), { name: 'frame', action: 'wait', ms: 120 }, { name, action: 'screenshot' }, eva('resume', `${g}.scene.resume();`)];
const targets = `${D}.enemies.spawns.forEach((s) => (s.spawned = true)); { const L = ${D}.enemies.list; for (const e of L) { e.host.destroy(); e.visual.destroy(); e.shadow.destroy(); } L.length = 0; const f = ${g}.player.feet; for (const [dx, dy] of [[0, -90], [-45, -60], [45, -70], [0, -150]]) { ${D}.enemies.create({ kind: 'orc', at: { x: f.x + dx, y: f.y + dy }, spawned: true }); L.at(-1).hp = 99999; } } ${g}.health = { ...${g}.health, invincibleLeft: 999 };`;
const start = (c) => [
  eva(`start as ${c}`, `for (const s of game.scene.getScenes(false)) game.scene.stop(s.scene.key); game.scene.start('Game', { stage: 1, character: '${c}' });`),
  { name: 'wait', action: 'wait', ms: 900 },
  step('Game up', `!!${D} && !!game.scene.getScene('Hud').coinText`),
];
// `when` is a condition on the running move; the shot is taken as soon as it holds
const move = (label, id, tier, beast, when) => [
  eva(`ready ${label}`, `${targets} ${D}.tier = ${tier}; ${beast ? `${D}.debugTransform();` : ''} ${g}.facing = { x: 0, y: -1 }; ${D}.debugFillGauge();`),
  { name: 'settle', action: 'wait', ms: beast ? 900 : 300 },
  eva(`use ${label}`, `${g}.pendingSpecial = true;`),
  step(`${label} plays`, `${D}.specials.active?.id === '${id}' && (${when})`),
  ...hold(label),
  step(`${label} ends`, `!${D}.specials.playing`, 12000),
];
const A = `${D}.specials.active`;
const looks = (c) => [
  eva('transform', `${targets} ${D}.debugTransform();`),
  step('beast body', `${g}.player.appearance.texture === 'hero_${c}_beast'`),
  { name: 'wait', action: 'wait', ms: 900 },
  ...hold(`${c}-beast-front`),
  eva('face side', `${g}.player.look = 'side';`),
  { name: 'wait', action: 'wait', ms: 100 },
  ...hold(`${c}-beast-side`),
  eva('face up', `${g}.player.look = 'up';`),
  { name: 'wait', action: 'wait', ms: 100 },
  ...hold(`${c}-beast-back`),
];

export default [
  { name: 'boot', action: 'wait', ms: 2500 },
  ...start('dragon'),
  ...move('ring', 'ring', 1, false, `${A}.t > 0.15`),
  ...move('spear', 'spear', 2, false, `${A}.strikes.some((s) => s.done)`),
  ...move('tsunami', 'tsunami', 3, false, `${A}.t > 0.35`),
  ...looks('dragon'),
  ...move('breath', 'breath', 1, true, `${A}.t > 0.5`),
  ...start('tiger'),
  ...move('fan', 'fan', 1, false, `${A}.t > 0.08`),
  ...move('clones', 'clones', 2, false, `${A}.t > 0.4`),
  ...move('rain', 'rain', 3, false, `${A}.flashes.length > 1`),
  ...looks('tiger'),
  ...move('claws', 'claws', 1, true, `${A}.at && ${A}.t > 0.3`),
];
