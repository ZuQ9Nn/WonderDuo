// The tree gate across the top of the mid-boss arena: solid until the mid boss is defeated, then open.
const g = `game.scene.getScene('Game')`;
const feet = `${g}.player.feet`;
const GATE_BOTTOM = 84 * 16; // row 83 is the gate row: its bottom edge in world px
export default [
  { name: 'start Game (dragon, the slow one)', action: 'eval', code: `
    for (const s of game.scene.getScenes(false)) game.scene.stop(s.scene.key);
    game.scene.start('Game', { stage: 1, character: 'dragon' });` },
  { name: 'Game up', action: 'waitFor', expression: `!!${g}.director && !!${g}.gate`, timeout: 5000 },
  { name: 'arena off (we test only the gate), field clear, god mode', action: 'eval', code: `${g}.arenas.forEach((a) => (a.phase = 'cleared')); ${g}.director.enemies.spawns.forEach((s) => (s.spawned = true)); ${g}.health = { ...${g}.health, invincibleLeft: 1e6 }; ${g}.player.place({ x: 240, y: ${GATE_BOTTOM + 20} });` },
  { name: 'walk up into the gate', action: 'key', key: 'ArrowUp', duration: 900 },
  { name: 'the trees stop the player', action: 'expect', expect: { expression: `${feet}.y >= ${GATE_BOTTOM}`, equals: true } },
  { name: 'gate-closed', action: 'screenshot' },
  { name: 'the mid boss falls', action: 'eval', code: `${g}.onBossDefeated('mid')` },
  { name: 'the gate is gone', action: 'waitFor', expression: `${g}.gate === null`, timeout: 1000, poll: 30 },
  { name: 'walk up through it', action: 'key', key: 'ArrowUp', duration: 900 },
  { name: 'the player is past the gate row', action: 'expect', expect: { expression: `${feet}.y < ${GATE_BOTTOM - 16}`, equals: true } },
  { name: 'gate-open', action: 'screenshot' },
];
