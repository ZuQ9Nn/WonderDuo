// Tiger balance (GDD 4.2-4.4): the gauge fills 1.3x faster, the claws last 2 s on a lone target (about 180 damage),
// and the transformed tiger's beams are golden.
const g = `game.scene.getScene('Game')`;
const d = `${g}.director`;
const start = (character) => [
  { name: `start (${character})`, action: 'eval', code: `
    for (const s of game.scene.getScenes(false)) game.scene.stop(s.scene.key);
    game.scene.start('Game', { stage: 1, character: '${character}' });` },
  { name: 'Game up', action: 'waitFor', expression: `!!${d}.enemies`, timeout: 8000 },
  { name: 'calm', action: 'eval', code: `${g}.hurt = () => {}; ${d}.enemies.spawns.forEach((p) => (p.spawned = true));` },
];
const gaugeAfterHit = `(() => { ${d}.gauges = { ...${d}.gauges, special: 0 }; ${d}.addGauge(2); return ${d}.gauges.special; })()`;
export default [
  ...start('tiger'),
  { name: 'tiger: one beam hit gives 2.6', action: 'expect', expect: { expression: `Math.round(${gaugeAfterHit} * 10) / 10`, equals: 2.6 } },
  ...start('dragon'),
  { name: 'dragon: one beam hit gives 2', action: 'expect', expect: { expression: gaugeAfterHit, equals: 2 } },

  ...start('tiger'),
  { name: 'one tough enemy in front', action: 'eval', code: `
    for (const x of ${d}.enemies.list) { x.host.destroy(); x.visual.destroy(); x.shadow.destroy(); } ${d}.enemies.list.length = 0;
    const f = ${g}.player.feet; ${d}.enemies.summon('slime', { x: f.x, y: f.y - 60 }); const e = ${d}.enemies.list[0]; e.hp = 99999; e.def = { ...e.def, hp: 99999 };
    window.__e = e; window.__claw = 0; const orig = ${d}.damageEnemy.bind(${d}); ${d}.damageEnemy = (id, amount, dir, push, byBeam) => { if (!byBeam) window.__claw += amount; return orig(id, amount, dir, push, byBeam); };` },
  { name: 'transform + full gauge, claws', action: 'eval', code: `${d}.debugTransform(); ${d}.debugFillGauge(); ${g}.pendingSpecial = true; window.__t0 = performance.now();` },
  { name: 'claws start', action: 'waitFor', expression: `${d}.specials.id === 'claws' && (window.__c0 = ${g}.time.now) > 0`, timeout: 5000, poll: 20 },
  { name: 'golden beams', action: 'wait', ms: 400 },
  { name: 'claws', action: 'screenshot' },
  { name: 'claws end', action: 'waitFor', expression: `!${d}.specials.playing && (window.__c1 = ${g}.time.now) > 0`, timeout: 5000, poll: 50 },
  { name: 'it took about 2 s', action: 'expect', expect: { expression: `(window.__c1 - window.__c0) / 1000 > 1.5 && (window.__c1 - window.__c0) / 1000 < 2.6`, equals: true } },
  { name: 'a lone target took about 180', action: 'expect', expect: { expression: `Math.round(window.__claw)`, equals: 180 } },
  { name: 'beam is golden', action: 'wait', ms: 600 },
  { name: 'gold', action: 'screenshot' },
  { name: 'the tint is on the live beams', action: 'expect', expect: { expression: `${d}.beams.empowered`, equals: true } },
];
