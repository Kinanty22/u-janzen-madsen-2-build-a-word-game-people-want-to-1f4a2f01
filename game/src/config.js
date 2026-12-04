// Every tuning number and colour in one place. The playfield is a fixed 1280x720 logical
// area; the renderer scales it to the window, so no rule below depends on the screen size.
// Theme: a lone lighthouse on a night sea. Warm amber lamp against deep blue dark.

export const FIELD = { width: 1280, height: 720, seaY: 560 };

/** The simulation's fixed step, in seconds: 60 updates a second whatever the display's rate. */
export const STEP = 1 / 60;

/** The lamp's fuel: 0 is dark (game over), 100 is a full beam. */
export const FUEL = { start: 70, max: 100, darkAt: 0 };

/** Fuel gained for a correct word: base + per-letter. */
export const WORD_FUEL = { base: 4, perLetter: 2 };
/** Fuel lost for a word that is not in the book, and for a word the tray cannot spell. */
export const MISS_FUEL = { notAWord: 9, notInTray: 4 };
/** Fuel cost of dealing a fresh tray of letters. */
export const NEW_TRAY_FUEL = 5;

/** Score for a word of length L with streak S: L*L*10 + S*5. */
export const SCORE = { perLetterSquared: 10, perStreak: 5 };
/** A word must be at least this long to count. */
export const MIN_WORD = 3;
/** Letters on the tray at once. */
export const TRAY_SIZE = 7;

/** Fuel drained per second, per mode. Calm is gentle, Storm is harsh, Eclipse pays double. */
export const MODES = {
  calm: { name: 'CALM NIGHT', drain: 0.85, multiplier: 1, blurb: 'Slow burn. Learn the ropes.' },
  storm: { name: 'STORM NIGHT', drain: 1.55, multiplier: 1.5, blurb: 'Fast drain, 1.5x points. For keepers.' },
  eclipse: { name: 'ECLIPSE', drain: 1.15, multiplier: 2, blurb: 'Rare letters, 2x points. High risk.' },
};
export const MODE_ORDER = ['calm', 'storm', 'eclipse'];

/** Every 6 words the night deepens: drain grows and the sea gets rougher. */
export const LEVEL = { wordsPerLevel: 6, drainGrowth: 0.15, max: 9 };

/** A storm gust arrives this often and must be answered with a word before it lands. */
export const STORM = { everySeconds: 35, warnSeconds: 10, hitFuel: 12 };

/** The twelve medals, in the order they are checked. */
export const MEDALS = [
  { id: 'first-light', name: 'First Light', test: (s) => s.words >= 1 },
  { id: 'keeper', name: 'Keeper', test: (s) => s.words >= 10 },
  { id: 'veteran', name: 'Veteran Keeper', test: (s) => s.words >= 25 },
  { id: 'legend', name: 'Legend of the Light', test: (s) => s.words >= 50 },
  { id: 'long-word', name: 'Long Word', test: (s) => s.bestLength >= 7 },
  { id: 'wordsmith', name: 'Wordsmith', test: (s) => s.score >= 1000 },
  { id: 'beacon', name: 'Beacon', test: (s) => s.score >= 5000 },
  { id: 'hot-streak', name: 'Hot Streak', test: (s) => s.bestStreak >= 5 },
  { id: 'full-beam', name: 'Full Beam', test: (s) => s.fullBeam },
  { id: 'storm-rider', name: 'Storm Rider', test: (s) => s.stormsSurvived >= 1 },
  { id: 'night-owl', name: 'Night Owl', test: (s) => s.level >= 5 },
  { id: 'flawless', name: 'Flawless Night', test: (s) => s.words >= 12 && s.misses === 0 },
];

export const PALETTE = {
  backdrop: '#070b1a',
  skyTop: '#0a1230',
  skyBottom: '#1b2a52',
  sea: '#0d1f3c',
  seaLight: '#16345f',
  moon: '#f4ead0',
  tower: '#e8ddc4',
  towerShade: '#b7a982',
  towerRoof: '#8c2f2f',
  lampGlow: '#ffbf3f',
  lampCore: '#fff3c4',
  beam: 'rgba(255, 205, 90, 0.20)',
  tile: '#f2e8cf',
  tileUsed: '#5a5470',
  tileText: '#20243a',
  panel: '#101a33',
  panelEdge: '#3a4a75',
  text: '#f4ead0',
  muted: '#9aa7c7',
  good: '#7fd08a',
  bad: '#e5534b',
  gold: '#ffbf3f',
};

export const FONT = 'Georgia, "Times New Roman", serif';
export const UI_FONT = 'system-ui, -apple-system, "Segoe UI", sans-serif';

/** Where the best score is kept between visits (this browser only). */
export const BEST_KEY = 'lantern-keeper.best';
