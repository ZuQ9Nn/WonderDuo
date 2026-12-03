// Phase 4 exit condition (ARCHITECTURE 10): defeating an enemy drops a coin; picking it up raises the HUD count.
// Enemies are created by hand next to the player so the test does not depend on the map layout.
const g = `game.scene.getScene('Game')`;
const hud = `game.scene.getScene('Hud')`;
const sp = (kind, x, y) => `${g}.director.enemies.create({ kind: '${kind}', at: { x: ${x}, y: ${y} }, spawned: true })`;
const last = `${g}.director.enemies.list[${g}.director.enemies.list.length - 1]`;
const clear = `{ const L = ${g}.director.enemies.list; for (const e of L) { e.host.destroy(); e.visual.destroy(); e.shadow.destroy(); } L.length = 0; }`;

export default [
  { name: 'start Game (tiger)', action: 'eval', code: `
    for (const s of game.scene.getScenes(false)) game.scene.stop(s.scene.key);
    game.scene.start('Game', { stage: 1, character: 'tiger' });` },
  { name: 'Game up', action: 'waitFor', expression: `!!${g}.director.enemies`, timeout: 5000 },
  { name: 'enemies from the map appear on screen at start', action: 'waitFor', expression: `${g}.director.enemies.list.length > 0`, timeout: 3000, poll: 50 },
  { name: 'screenshot with the map enemies', action: 'screenshot' },

  // Clean field, then a controlled fight
  { name: 'clear the field and the counters', action: 'eval', code: `${g}.director.enemies.spawns.forEach((s) => (s.spawned = true)); ${clear}
    ${g}.director.pickups.live.forEach((p) => { p.kind = 'coin'; p.age = 99; });
    ${g}.director.run.kills = 0; ${g}.director.run.coins = 0; ${g}.director.run.coinsPicked = 0; ${g}.bus.emit('coins-changed', { total: 0 });` },
  { name: 'old pickups gone', action: 'waitFor', expression: `${g}.director.pickups.live.length === 0`, timeout: 1000, poll: 30 },
  { name: 'player at a free spot', action: 'eval', code: `${g}.player.place({ x: 240, y: 2334 })` },
  { name: 'goblin 80px ahead', action: 'eval', code: sp('goblin', 240, 2254) },
  { name: 'beams fire on their own', action: 'waitFor', expression: `${g}.director.beams.activeCount > 0`, timeout: 1000, poll: 30 },
  { name: 'fight', action: 'screenshot' },
  { name: 'goblin defeated by beams', action: 'waitFor', expression: `${g}.director.run.kills === 1`, timeout: 3000, poll: 50 },
  { name: 'a coin dropped', action: 'expect', expect: { expression: `${g}.director.pickups.live.length`, equals: 1 } },
  { name: 'worth 12 coins (goblin)', action: 'expect', expect: { expression: `${g}.director.pickups.live[0].value`, equals: 12 } },
  { name: 'walk onto the coin', action: 'eval', code: `${g}.player.place(${g}.director.pickups.live[0].pos)` },
  { name: 'coin counted', action: 'waitFor', expression: `${g}.director.run.coins === 12`, timeout: 1000, poll: 30 },
  { name: 'HUD shows 12', action: 'waitFor', expression: `${hud}.coinText.text === '12'`, timeout: 1000, poll: 30 },
  { name: 'coin gone from the floor', action: 'expect', expect: { expression: `${g}.director.pickups.live.length`, equals: 0 } },
  { name: 'hud', action: 'screenshot' },

  // Contact damage + invincibility, then a heart heals
  { name: 'goblin on top of the player', action: 'eval', code: sp('goblin', 240, 2334) },
  { name: 'lost half a heart', action: 'waitFor', expression: `${g}.health.halfHearts === 9`, timeout: 800, poll: 30 },
  { name: 'invincible after the hit', action: 'expect', expect: { expression: `${g}.health.invincibleLeft > 0`, equals: true } },
  { name: 'only one hit during invincibility', action: 'wait', ms: 300 },
  { name: 'still 9', action: 'expect', expect: { expression: `${g}.health.halfHearts`, equals: 9 } },
  { name: 'clear 2', action: 'eval', code: clear },
  { name: 'heart on the floor', action: 'eval', code: `${g}.director.pickups.spawn('heart', ${g}.player.feet, 1)` },
  { name: 'healed back to 10', action: 'waitFor', expression: `${g}.health.halfHearts === 10`, timeout: 1000, poll: 30 },

  // A full-health player leaves hearts alone
  { name: 'another heart at full health', action: 'eval', code: `${g}.director.pickups.spawn('heart', ${g}.player.feet, 1)` },
  { name: 'wait', action: 'wait', ms: 300 },
  { name: 'heart not taken', action: 'expect', expect: { expression: `${g}.director.pickups.live.length`, equals: 1 } },

  // Kobold throws a stone after a telegraph
  { name: 'remove the leftover heart', action: 'eval', code: `${g}.director.pickups.live.forEach((p) => { p.kind = 'coin'; p.age = 99; })` },
  { name: 'wait for invincibility to end', action: 'wait', ms: 700 },
  { name: 'tough kobold 140px ahead', action: 'eval', code: `${sp('kobold', 240, 2194)}; ${last}.hp = 99999` },
  { name: 'kobold telegraphs', action: 'waitFor', expression: `${last}.ai.phase === 'windup'`, timeout: 4000, poll: 30 },
  { name: 'stone in the air', action: 'waitFor', expression: `${g}.director.bullets.live.length > 0`, timeout: 1000, poll: 20 },
  { name: 'stone', action: 'screenshot' },
  { name: 'stone hits the player', action: 'waitFor', expression: `${g}.health.halfHearts === 9`, timeout: 3000, poll: 50 },
  { name: 'clear 3', action: 'eval', code: clear },

  // Wolf: telegraph first, then a charge
  { name: 'wait for invincibility', action: 'wait', ms: 900 },
  { name: 'tough wolf 120px ahead', action: 'eval', code: `${sp('wolf', 240, 2214)}; ${last}.hp = 99999` },
  { name: 'wolf telegraphs', action: 'waitFor', expression: `${last}.ai.phase === 'telegraph'`, timeout: 2000, poll: 30 },
  { name: 'wolf charges', action: 'waitFor', expression: `${last}.ai.phase === 'charge'`, timeout: 1500, poll: 30 },
  { name: 'wolf retreats after contact', action: 'waitFor', expression: `${last}.ai.phase === 'retreat'`, timeout: 2000, poll: 30 },

  { name: 'frame rate has not collapsed', action: 'expect', expect: { expression: `game.loop.actualFps`, atLeast: 15 } },
];
