// The SHOP pad is easy to find: a pad on the floor, a bobbing arrow above it after the mid boss, and an edge arrow when it is off screen.
const g = `game.scene.getScene('Game')`;
const hud = `game.scene.getScene('Hud')`;
export default [
  { name: 'start Game', action: 'eval', code: `
    for (const s of game.scene.getScenes(false)) game.scene.stop(s.scene.key);
    game.scene.start('Game', { stage: 1, character: 'tiger' });` },
  { name: 'Game up', action: 'waitFor', expression: `!!${g}.director && ${g}.shopArrows.length === 1`, timeout: 5000 },
  { name: 'field clear, god mode', action: 'eval', code: `${g}.director.enemies.spawns.forEach((s) => (s.spawned = true)); ${g}.health = { ...${g}.health, invincibleLeft: 1e6 }; ${g}.player.place({ x: 240, y: 1500 });` },
  { name: 'before the mid boss: no arrow', action: 'expect', expect: { expression: `${g}.shopArrows[0].visible`, equals: false } },
  { name: 'the mid boss is cleared', action: 'eval', code: `${g}.arenas.find((a) => a.def.kind === 'mid').phase = 'cleared'` },
  { name: 'the pad is above the view: the edge arrow points up', action: 'waitFor', expression: `${g}.shopHint === 'up' && ${hud}.children.list.some((c) => c.type === 'Container' && c.visible && c.y === 70)`, timeout: 3000, poll: 50 },
  { name: 'hint-edge', action: 'screenshot' },
  { name: 'walk near the pad', action: 'eval', code: `${g}.player.place({ x: 240, y: 1260 })` },
  { name: 'the pad is in view: no edge arrow, the world arrow shows', action: 'waitFor', expression: `${g}.shopHint === null && ${g}.shopArrows[0].visible`, timeout: 3000, poll: 50 },
  { name: 'hint-near', action: 'screenshot' },
  { name: 'step on the pad', action: 'eval', code: `${g}.player.place({ x: ${'240'}, y: ${g}.shopAt[0].y })` },
  { name: 'the shop opens and the hint is over', action: 'waitFor', expression: `game.scene.isActive('Shop') && ${g}.shopVisited && !${g}.shopArrows[0].visible`, timeout: 3000, poll: 50 },
];
