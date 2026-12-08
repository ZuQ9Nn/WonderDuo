// Phase 1 exit condition (ARCHITECTURE 10) + acceptance F1-F8.
// Run with the default desktop viewport (1280x720): the 360x640 world is shown at 720/640 scale.
const S = 720 / 640;
const at = (x, y) => ({ x: Math.round(x * S), y: Math.round(y * S) });
const active = (key) => `game.scene.isActive('${key}')`;
const waitActive = (key) => ({ name: `${key} active`, action: 'waitFor', expression: active(key), timeout: 3000 });
const savedField = (expr) => `JSON.parse(localStorage.getItem('wonderduo.save') ?? '{}')${expr}`;

const reset = `
  localStorage.removeItem('wonderduo.save');
  game.registry.set('save', { version: 1, unlockedStage: 1, bestRank: {}, settings: { bgm: true, sfx: true, lang: 'ja', jumpControl: 'doubletap' } });
  for (const s of game.scene.getScenes(false)) if (s.scene.key !== 'Title') game.scene.stop(s.scene.key);
  game.scene.start('Title');
`;

export default [
  { name: 'reset to a fresh save on Title', action: 'eval', code: reset },
  waitActive('Title'),

  // F2: settings modal, language switch persists
  { name: 'open settings', action: 'click', ...at(180, 560) },
  waitActive('Settings'),
  { name: 'switch language', action: 'click', ...at(250, 316) },
  { name: 'language saved as en', action: 'waitFor', expression: savedField('.settings?.lang') + ` === 'en'`, timeout: 3000 },
  { name: 'settings-en', action: 'screenshot' },
  { name: 'switch back to ja', action: 'click', ...at(250, 316) },
  { name: 'language saved as ja', action: 'waitFor', expression: savedField('.settings?.lang') + ` === 'ja'`, timeout: 3000 },
  // Jump control switch (double tap <-> button) persists; the flick jump was dropped (docs/tech/R7)
  { name: 'switch jump control', action: 'click', ...at(250, 372) },
  { name: 'jump control saved as button', action: 'waitFor', expression: savedField('.settings?.jumpControl') + ` === 'button'`, timeout: 3000 },
  { name: 'switch jump control back to the start', action: 'click', ...at(250, 372) },
  { name: 'jump control saved as doubletap', action: 'waitFor', expression: savedField('.settings?.jumpControl') + ` === 'doubletap'`, timeout: 3000 },
  // Slow motion while pulling (R8) is a setting, off by default
  { name: 'switch slow aim on', action: 'click', ...at(250, 428) },
  { name: 'slow aim saved as on', action: 'waitFor', expression: savedField('.settings?.slowAim') + ` === true`, timeout: 3000 },
  { name: 'switch slow aim off', action: 'click', ...at(250, 428) },
  { name: 'slow aim saved as off', action: 'waitFor', expression: savedField('.settings?.slowAim') + ` === false`, timeout: 3000 },
  { name: 'settings', action: 'screenshot' },
  { name: 'close settings', action: 'click', ...at(180, 492) },
  { name: 'Title resumed', action: 'waitFor', expression: `${active('Title')} && !game.scene.isActive('Settings')`, timeout: 3000 },

  // F1, F3, F4
  { name: 'tap title', action: 'click', ...at(180, 300) },
  waitActive('StageSelect'),
  { name: 'stage-select-locked', action: 'screenshot' },
  { name: 'tap locked stage 2', action: 'click', ...at(180, 208) },
  { name: 'still on stage select', action: 'expect', expect: { expression: active('StageSelect'), equals: true } },
  { name: 'tap stage 1', action: 'click', ...at(180, 112) },
  waitActive('CharacterSelect'),
  { name: 'pick dragon', action: 'click', ...at(95, 320) },
  { name: 'Game + Hud running', action: 'waitFor', expression: `${active('Game')} && ${active('Hud')}`, timeout: 3000 },

  // F7: pause -> resume
  { name: 'press pause', action: 'click', ...at(334, 24) },
  waitActive('Pause'),
  { name: 'resume', action: 'click', ...at(180, 296) },
  { name: 'Game running again', action: 'waitFor', expression: `!game.scene.isActive('Pause') && !game.scene.isPaused('Game')`, timeout: 3000 },

  // F8: auto pause when the page is hidden
  { name: 'simulate hidden page', action: 'eval', code: `game.events.emit('hidden')` },
  waitActive('Pause'),
  { name: 'resume again', action: 'click', ...at(180, 296) },
  { name: 'Game running after hidden', action: 'waitFor', expression: `!game.scene.isPaused('Game')`, timeout: 3000 },

  // F6: game over -> retry restarts the same stage
  { name: 'open debug menu', action: 'click', ...at(15, 55) },
  waitActive('Debug'),
  { name: 'debug-menu', action: 'screenshot' },
  { name: 'debug game over', action: 'click', ...at(180, 182) },
  waitActive('GameOver'),
  { name: 'game-over', action: 'screenshot' },
  { name: 'retry', action: 'click', ...at(180, 268) },
  { name: 'Game restarted', action: 'waitFor', expression: `${active('Game')} && ${active('Hud')} && !game.scene.isActive('GameOver') && !game.scene.isPaused('Game')`, timeout: 3000 },

  // Exit condition: clear -> Result -> StageSelect with unlock, saved
  { name: 'open debug menu again', action: 'click', ...at(15, 55) },
  waitActive('Debug'),
  { name: 'debug clear', action: 'click', ...at(180, 137) },
  waitActive('Result'),
  { name: 'result', action: 'screenshot' },
  { name: 'next', action: 'click', ...at(180, 504) },
  { name: 'back on stage select, game stopped', action: 'waitFor', expression: `${active('StageSelect')} && !${active('Game')} && !${active('Hud')}`, timeout: 3000 },
  { name: 'unlock animation', action: 'wait', ms: 1500 },
  { name: 'stage-select-unlocked', action: 'screenshot' },
  { name: 'stage 2 unlocked in storage', action: 'expect', expect: { expression: savedField('.unlockedStage'), equals: 2 } },
  // The debug clear now rates the real run: full hearts but no kills and no coins = B
  { name: 'best rank stored', action: 'expect', expect: { expression: savedField('.bestRank?.["1"]'), equals: 'B' } },

  // Persistence across reload
  { name: 'reload page', action: 'eval', code: `setTimeout(() => location.reload(), 0)` },
  { name: 'let the reload finish', action: 'wait', ms: 1500 },
  { name: 'reloaded game sees stage 2', action: 'waitFor', expression: `window.__PHASER_GAME__?.registry.get('save')?.unlockedStage === 2`, timeout: 10000 },
];
