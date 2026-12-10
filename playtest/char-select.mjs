// Screenshot of the character select cards (portraits).
export default [
  { name: 'open CharacterSelect', action: 'eval', code: `for (const s of game.scene.getScenes(false)) game.scene.stop(s.scene.key); game.scene.start('CharacterSelect', { stage: 1 });` },
  { name: 'settle', action: 'wait', ms: 800 },
  { name: 'char-select', action: 'screenshot' },
];
