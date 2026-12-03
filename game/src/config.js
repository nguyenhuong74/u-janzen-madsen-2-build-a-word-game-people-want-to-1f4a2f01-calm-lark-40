// Every tuning number and colour for Wordweave, in one place. The playfield is a fixed
// 1280x720 logical area; the renderer scales it to the window, so no rule below depends on
// the screen size.

export const FIELD = { width: 1280, height: 720 };

export const GRID = {
  cols: 6,
  rows: 6,
  // Board geometry inside the 1280x720 field.
  x: 470,
  y: 118,
  cell: 62,
  gap: 8,
  minWord: 3,
};

export const ROUND = {
  seconds: 90,
  levelTarget: 150,
  targetGrowth: 120,
  timeBonusOnLevel: 10,
};

/** Points for a word of a given length, before the chain multiplier. */
export function basePoints(length) {
  if (length <= 3) return 10;
  if (length === 4) return 20;
  if (length === 5) return 35;
  if (length === 6) return 55;
  return 80;
}

/** Chance a freshly spawned tile is a wild star. */
export const WILD_CHANCE = 0.06;

export const PALETTE = {
  backdrop: '#171226',
  panel: '#221a38',
  panelEdge: '#3a2d5e',
  board: '#1d1630',
  tile: '#2e2350',
  tileEdge: '#4a3a7d',
  tileWild: '#5b3a8c',
  tileSelected: '#f2c94c',
  tileSelectedEdge: '#ffd94d',
  tileHint: '#7ee081',
  text: '#f4eefc',
  muted: '#a99ec7',
  accent: '#f2c94c',
  good: '#7ee081',
  bad: '#ff6b6b',
  chain: '#ff9de2',
  button: '#3a2d5e',
  buttonEdge: '#6b52a8',
};

export const FONT = 'system-ui, -apple-system, "Segoe UI", sans-serif';

/** Where the best score is kept between visits (this browser only). */
export const BEST_KEY = 'wordweave.best';
export const BEST_WORD_KEY = 'wordweave.bestword';
