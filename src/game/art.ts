import Phaser from 'phaser';

// The temporary pixel art (Assets/imags/temp/*.html -> npm run art -> public/assets/temp/*.png).
// Frame sizes here must match the pages; `tests/art.test.ts`-style checks read manifest.json in the playtest.
export const SHEET_SIZES = {
  hero_tiger: { w: 48, h: 32 },
  hero_dragon: { w: 48, h: 32 },
  hero_tiger_beast: { w: 48, h: 32 }, // transformed
  hero_dragon_beast: { w: 48, h: 32 }, // transformed: wider for the wings
  cutin_tiger: { w: 96, h: 112 }, // the transformation cut-in (cutin.html)
  cutin_dragon: { w: 96, h: 112 },
  fx_spear: { w: 48, h: 16 }, // special moves (items.html)
  fx_bolt: { w: 32, h: 56 },
  fx_wave: { w: 32, h: 24 },
  fx_sword: { w: 16, h: 40 },
  fx_flame: { w: 96, h: 64 },
  fx_claw: { w: 32, h: 32 },
  fx_focus: { w: 64, h: 64 }, // radial focus lines for the pull charge (not used yet)
  slime: { w: 16, h: 16 },
  goblin: { w: 16, h: 16 },
  kobold: { w: 16, h: 16 },
  bee: { w: 16, h: 16 },
  wolf: { w: 32, h: 20 },
  spiderling: { w: 12, h: 12 },
  boss_spider: { w: 48, h: 40 },
  boss_witch: { w: 40, h: 56 },
  redSlime: { w: 16, h: 16 },
  archer: { w: 16, h: 16 },
  blackWolf: { w: 32, h: 20 },
  orc: { w: 16, h: 16 },
  ogre: { w: 24, h: 24 },
  skeleton: { w: 16, h: 16 },
  boss_golem: { w: 48, h: 48 },
  boss_king: { w: 40, h: 48 },
  tiles_ruins: { w: 16, h: 16 },
  far_ruins: { w: 128, h: 128 },
  thumb_ruins: { w: 72, h: 56 },
  zombie: { w: 16, h: 16 },
  bat: { w: 16, h: 16 },
  ghost: { w: 16, h: 16 },
  armor: { w: 16, h: 16 },
  pumpkin: { w: 16, h: 16 },
  boss_knight: { w: 48, h: 48 },
  knight_head: { w: 16, h: 16 },
  boss_count: { w: 32, h: 48 },
  boss_countBat: { w: 64, h: 48 },
  tiles_town: { w: 16, h: 16 },
  far_town: { w: 128, h: 128 },
  thumb_town: { w: 72, h: 56 },
  clerk: { w: 16, h: 16 },
  crow: { w: 16, h: 16 },
  gargoyle: { w: 16, h: 16 },
  poisonSlime: { w: 16, h: 16 },
  stitched: { w: 24, h: 24 },
  boss_giant: { w: 48, h: 48 },
  boss_reaper: { w: 32, h: 48 },
  scythe: { w: 24, h: 24 },
  car: { w: 40, h: 24 },
  tiles_city: { w: 16, h: 16 },
  far_city: { w: 128, h: 128 },
  thumb_city: { w: 72, h: 56 },
  mechaSlime: { w: 16, h: 16 },
  mechaWolf: { w: 32, h: 20 },
  mechaOgre: { w: 24, h: 24 },
  drone: { w: 16, h: 16 },
  trooper: { w: 16, h: 16 },
  boss_tank: { w: 56, h: 48 },
  boss_mecha: { w: 64, h: 72 },
  boss_brain: { w: 64, h: 64 },
  tiles_cyber: { w: 16, h: 16 },
  far_cyber: { w: 128, h: 128 },
  thumb_cyber: { w: 72, h: 56 },
  blueprint: { w: 24, h: 18 },
  end_bg: { w: 180, h: 200 },
  end_plan: { w: 96, h: 56 },
  people: { w: 16, h: 24 },
  beasts: { w: 16, h: 16 },
  tiles_forest: { w: 16, h: 16 },
  // standing scenery over the wall cells and low decoration on the floor (R15)
  props_forest: { w: 40, h: 48 },
  decor_forest: { w: 16, h: 16 },
  props_ruins: { w: 24, h: 40 },
  decor_ruins: { w: 16, h: 16 },
  props_town: { w: 24, h: 40 },
  decor_town: { w: 16, h: 16 },
  props_city: { w: 24, h: 40 },
  decor_city: { w: 16, h: 16 },
  props_cyber: { w: 24, h: 40 },
  decor_cyber: { w: 16, h: 16 },
  far_forest: { w: 256, h: 256 }, // parallax: the land far below (R9)
  clouds: { w: 352, h: 352 }, // parallax: clouds between the ledges and the land
  shop_pad: { w: 32, h: 32 },
  hint_arrow: { w: 16, h: 16 },
  coin: { w: 8, h: 8 },
  pickup_heart: { w: 12, h: 11 },
  crystal: { w: 12, h: 12 },
  chests: { w: 20, h: 20 },
  beams: { w: 12, h: 12 },
  crescents: { w: 48, h: 48 },
  bullet: { w: 8, h: 8 },
  web: { w: 12, h: 12 },
  hud_hearts: { w: 12, h: 11 },
  hud_coin: { w: 10, h: 10 },
  hud_crystals: { w: 12, h: 12 },
  face_tiger: { w: 56, h: 56 },
  face_dragon: { w: 56, h: 56 },
  portrait_tiger: { w: 104, h: 136 }, // character select card
  portrait_dragon: { w: 104, h: 136 },
  shop_icons: { w: 32, h: 40 },
  lock: { w: 24, h: 28 },
  thumb_forest: { w: 72, h: 56 },
} as const;
export type SheetKey = keyof typeof SHEET_SIZES;

/**
 * Illustrated sheets (public/assets/art/): texture pixels per game pixel. SHEET_SIZES stays in game pixels, the
 * texture frame is that times k, and every sprite is drawn at `artScale(key)` (= 1/k) so sizes in the game don't change.
 * Remove a key here to fall back to the temporary pixel art of the same name.
 */
export const HIRES: Partial<Record<SheetKey, number>> = {
  hero_tiger: 4, hero_dragon: 4, hero_tiger_beast: 4, hero_dragon_beast: 4, cutin_tiger: 3, cutin_dragon: 3, face_tiger: 2, face_dragon: 2, portrait_tiger: 2, portrait_dragon: 2, tiles_forest: 4, crescents: 4, beams: 4, fx_spear: 6, fx_bolt: 6, fx_wave: 6, fx_sword: 6, fx_flame: 4, fx_claw: 6, fx_focus: 2, hud_hearts: 8, hud_coin: 8, hud_crystals: 8, hint_arrow: 8, far_forest: 2, clouds: 4,
  slime: 8, goblin: 8, kobold: 8, bee: 8, wolf: 8, spiderling: 8, boss_spider: 6, boss_witch: 6,
  coin: 8, crystal: 8, pickup_heart: 8, chests: 8, bullet: 8, web: 8, props_forest: 8, decor_forest: 8,
};
/** Scale that turns a hi-res texture back into game pixels (1 for the temporary pixel art). */
export const artScale = (key: string): number => 1 / ((HIRES as Record<string, number | undefined>)[key] ?? 1);

/** Tile indices in tiles_forest (same order as Assets/imags/temp/backgrounds.html). */
export const TILE = { grass: [0, 1, 2, 3], ledge: 6, cliff1: 7, cliff2: 8, pitFar: 9, cliff1Cracked: 10, bridge: 11, cliffBottom: 12, crumble: 13, spikes: [13, 14, 15], road: [13, 14] } as const; // 13+: the stage's own gimmick ('=' crumbling floor, '^' spears, '-' road)
/** Chest frames: closed, open, gold closed, gold open. */
export const CHEST = { closed: 0, open: 1, goldClosed: 2, goldOpen: 3 } as const;
export const HERO_DIR_FRAME = { down: 0, up: 4, side: 8 } as const; // first of the 4 walk frames of each direction

export function preloadArt(scene: Phaser.Scene): void {
  for (const [key, s] of Object.entries(SHEET_SIZES)) {
    const k = HIRES[key as SheetKey] ?? 1;
    scene.load.setPath(k > 1 ? 'assets/art/' : 'assets/temp/');
    scene.load.spritesheet(key, `${key}.png`, { frameWidth: s.w * k, frameHeight: s.h * k });
  }
  scene.load.setPath('');
  scene.load.image('title_bg', 'assets/art/title_bg.jpg'); // title screen: key art (720x1280) and logo
  scene.load.image('title_logo', 'assets/art/title_logo.png');
}

/** Global animations (the animation manager is shared by every scene). */
export function createArtAnims(scene: Phaser.Scene): void {
  const make = (key: string, tex: SheetKey, start: number, end: number, frameRate: number): void => {
    scene.anims.create({ key, frames: scene.anims.generateFrameNumbers(tex, { start, end }), frameRate, repeat: -1 });
  };
  for (const c of ['tiger', 'dragon'] as const) {
    const tex = c === 'tiger' ? 'hero_tiger' : 'hero_dragon';
    for (const [dir, first] of Object.entries(HERO_DIR_FRAME)) {
      make(`${c}-${dir}`, tex, first, first + 3, 8.3); // 0.12 s per frame
      make(`${c}-beast-${dir}`, `${tex}_beast`, first, first + 3, 8.3);
    }
  }
  for (const id of ['slime', 'goblin', 'kobold', 'bee', 'wolf', 'spiderling', 'redSlime', 'archer', 'blackWolf', 'orc', 'ogre', 'skeleton', 'zombie', 'bat', 'ghost', 'armor', 'pumpkin', 'clerk', 'crow', 'gargoyle', 'poisonSlime', 'stitched', 'mechaSlime', 'mechaWolf', 'mechaOgre', 'drone', 'trooper'] as const) make(`${id}-move`, id, 0, 1, 6.7); // 0.15 s
  make('spider-idle', 'boss_spider', 0, 1, 4);
  make('witch-idle', 'boss_witch', 0, 1, 4);
  make('golem-idle', 'boss_golem', 0, 1, 3);
  make('king-idle', 'boss_king', 0, 1, 4);
  make('knight-idle', 'boss_knight', 0, 1, 3);
  make('count-idle', 'boss_count', 0, 1, 4);
  make('giant-idle', 'boss_giant', 0, 1, 3);
  make('reaper-idle', 'boss_reaper', 0, 1, 3);
  make('tank-idle', 'boss_tank', 0, 1, 4);
  make('mecha-idle', 'boss_mecha', 0, 1, 3);
  make('brain-idle', 'boss_brain', 0, 1, 3); // eye shut
  make('brain-open', 'boss_brain', 2, 3, 4);
  make('countBat-idle', 'boss_countBat', 0, 1, 8);
  make('coin-spin', 'coin', 0, 3, 10);
  make('crystal-glint', 'crystal', 0, 1, 3);
}
