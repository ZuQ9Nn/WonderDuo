// Visual tour of the temporary art: every grunt next to the player, the pit band with the bridge, chests, pickups. Screenshots only.
const g = `game.scene.getScene('Game')`;
const sp = (kind, x, y) => `${g}.director.enemies.create({ kind: '${kind}', at: { x: ${x}, y: ${y} }, spawned: true })`;
export default [
  { name: 'start Game (dragon)', action: 'eval', code: `
    for (const s of game.scene.getScenes(false)) game.scene.stop(s.scene.key);
    game.scene.start('Game', { stage: 1, character: 'dragon' });` },
  { name: 'Game up', action: 'waitFor', expression: `!!${g}.director.enemies`, timeout: 5000 },
  { name: 'park the player at the pit band', action: 'eval', code: `${g}.arenas.forEach((a) => (a.phase = 'cleared')); ${g}.director.enemies.spawns.forEach((s) => (s.spawned = true)); ${g}.player.place({ x: 240, y: 2060 });` },
  { name: 'the grunts', action: 'eval', code: ['slime','goblin','kobold','bee','wolf','spiderling'].map((k, i) => sp(k, 130 + i * 40, 1990)).join(';') },
  { name: 'settle', action: 'wait', ms: 700 },
  { name: 'tour-pits-grunts', action: 'screenshot' },
  { name: 'player to the start area', action: 'eval', code: `${g}.player.place({ x: 240, y: 2380 })` },
  { name: 'settle', action: 'wait', ms: 700 },
  { name: 'tour-start', action: 'screenshot' },
];
