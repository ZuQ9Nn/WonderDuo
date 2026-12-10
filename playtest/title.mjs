// Screenshot of the title screen.
export default [
  { name: 'open Title', action: 'eval', code: `for (const s of game.scene.getScenes(false)) game.scene.stop(s.scene.key); game.scene.start('Title', {});` },
  { name: 'settle', action: 'wait', ms: 1200 },
  { name: 'title', action: 'screenshot' },
];
