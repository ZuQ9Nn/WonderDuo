import '@fontsource/dotgothic16/400.css';

// DotGothic16 is a 16px-grid pixel font: only use multiples of 16 (docs/tech/R6-japanese-font.md)
export const FONT_FAMILY = '"DotGothic16", sans-serif';
export const FONT_SIZE = { body: 16, heading: 32 } as const;

/** Loads every unicode-range subset needed for `sample` before any Text is drawn. */
export async function loadFonts(sample: string): Promise<void> {
  try {
    await document.fonts.load(`${FONT_SIZE.body}px "DotGothic16"`, sample);
  } catch {
    // Fall back to sans-serif rather than blocking the game
  }
}
