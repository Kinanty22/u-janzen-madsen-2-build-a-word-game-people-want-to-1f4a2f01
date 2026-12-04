// The game's rules and state, with no drawing and no browser in it: the lamp's fuel, the
// letter tray, the typed word, the score, the streak, the log of why the lamp dimmed, the
// medals and the storm. step() advances one fixed step and returns what happened as bit
// flags, so the caller can react without the world knowing about screens or sound.
import {
  FIELD, FUEL, LEVEL, MEDALS, MIN_WORD, MISS_FUEL, MODES, MODE_ORDER, NEW_TRAY_FUEL,
  SCORE, STORM, TRAY_SIZE, WORD_FUEL,
} from './config.js';
import { ALL_WORDS, SOURCE_WORDS } from './words.js';
import { shuffle } from './random.js';

export const EVENT_WORD = 1;
export const EVENT_MISS = 2;
export const EVENT_MEDAL = 4;
export const EVENT_STORM_WARN = 8;
export const EVENT_STORM_HIT = 16;
export const EVENT_LEVEL = 32;
export const EVENT_OVER = 64;

/** A storm gust is this many seconds of play from the last one. */
const STORM_GAP = STORM.everySeconds;

function canSpell(word, tray) {
  // The word must be a sub-multiset of the tray's letters, used or not: letters the
  // player already typed still sit on their tiles, so they count toward the word.
  const counts = new Map();
  for (const tile of tray) {
    counts.set(tile.letter, (counts.get(tile.letter) ?? 0) + 1);
  }
  for (const ch of word) {
    const left = counts.get(ch) ?? 0;
    if (left === 0) return false;
    counts.set(ch, left - 1);
  }
  return true;
}

/** The longest word in the book this tray can spell (the autopilot's answer). */
export function bestWordForTray(tray) {
  let best = '';
  for (const word of ALL_WORDS) {
    if (word.length < MIN_WORD || word.length <= best.length) continue;
    if (canSpell(word, tray)) best = word;
  }
  return best;
}

export function createWorld(random) {
  const state = {
    mode: 'calm',
    fuel: FUEL.start,
    score: 0,
    words: 0,
    misses: 0,
    streak: 0,
    bestStreak: 0,
    bestLength: 0,
    level: 1,
    elapsed: 0,
    typed: '',
    tray: [],
    log: [],
    medals: [],
    fullBeam: false,
    stormsSurvived: 0,
    stormIn: STORM_GAP,
    stormWarn: 0,
    beamAngle: 0,
    flash: 0,
    flashGood: true,
    lastWord: '',
    lastPoints: 0,
    over: false,
    whyLost: '',
  };

  function log(message) {
    state.log.unshift(message);
    if (state.log.length > 5) state.log.length = 5;
  }

  function refillLetter() {
    // Refills come from the letters of a real long word, drawn fresh for each tile, so
    // the tray stays word-rich instead of decaying into one stale set of consonants.
    // The book is all lowercase, so refills are lowercase too.
    const source = SOURCE_WORDS[Math.floor(random() * SOURCE_WORDS.length)];
    return source[Math.floor(random() * source.length)].toLowerCase();
  }

  /** A tray with no vowels hides no word, and a tray of nothing but vowels hides none
   * either, so the tray always keeps at least two vowels and three consonants. */
  function ensureBalance() {
    const vowels = 'aeiou';
    const consonants = 'tttnnnsssrrrlllddgggbbccmmppffhhvvwwyykjxqz';
    let vowelCount = 0;
    let consonantCount = 0;
    for (const tile of state.tray) {
      if (vowels.includes(tile.letter)) vowelCount += 1;
      else consonantCount += 1;
    }
    while (vowelCount < 2 && consonantCount > 0) {
      const picks = [];
      for (let i = 0; i < state.tray.length; i += 1) {
        if (!vowels.includes(state.tray[i].letter)) picks.push(i);
      }
      const idx = picks[Math.floor(random() * picks.length)];
      state.tray[idx].letter = vowels[Math.floor(random() * vowels.length)];
      state.tray[idx].used = false;
      vowelCount += 1;
      consonantCount -= 1;
    }
    while (consonantCount < 3 && vowelCount > 0) {
      const picks = [];
      for (let i = 0; i < state.tray.length; i += 1) {
        if (vowels.includes(state.tray[i].letter)) picks.push(i);
      }
      const idx = picks[Math.floor(random() * picks.length)];
      state.tray[idx].letter = consonants[Math.floor(random() * consonants.length)];
      state.tray[idx].used = false;
      consonantCount += 1;
      vowelCount -= 1;
    }
  }

  function dealTray() {
    const source = SOURCE_WORDS[Math.floor(random() * SOURCE_WORDS.length)];
    const letters = shuffle(random, source.split(''));
    state.tray = [];
    for (let i = 0; i < TRAY_SIZE; i += 1) {
      const letter = letters[i] ?? refillLetter();
      state.tray.push({ letter, used: false });
    }
    ensureBalance();
    state.typed = '';
  }

  function drainPerSecond() {
    const mode = MODES[state.mode];
    return mode.drain * (1 + LEVEL.drainGrowth * (state.level - 1));
  }

  /** Seconds of fuel left at the current drain — the "DARK IN Ns" countdown. */
  function secondsToDark() {
    return Math.max(0, Math.ceil(state.fuel / drainPerSecond()));
  }

  function checkMedals() {
    const events = [];
    for (const medal of MEDALS) {
      if (state.medals.includes(medal.id)) continue;
      if (medal.test(state)) {
        state.medals.push(medal.id);
        log(`MEDAL — ${medal.name}!`);
        events.push(EVENT_MEDAL);
      }
    }
    return events;
  }

  function reset() {
    state.fuel = FUEL.start;
    state.score = 0;
    state.words = 0;
    state.misses = 0;
    state.streak = 0;
    state.bestStreak = 0;
    state.bestLength = 0;
    state.level = 1;
    state.elapsed = 0;
    state.typed = '';
    state.log = [];
    state.medals = [];
    state.fullBeam = false;
    state.stormsSurvived = 0;
    state.stormIn = STORM_GAP;
    state.stormWarn = 0;
    state.beamAngle = 0;
    state.flash = 0;
    state.lastWord = '';
    state.lastPoints = 0;
    state.over = false;
    state.whyLost = '';
    dealTray();
    log('Night falls. Keep the lamp lit.');
  }

  /** Mark the tray tiles the typed word uses, so the renderer can dim them. */
  function markUsed() {
    for (const tile of state.tray) tile.used = false;
    const counts = new Map();
    for (const ch of state.typed) counts.set(ch, (counts.get(ch) ?? 0) + 1);
    for (const tile of state.tray) {
      const left = counts.get(tile.letter) ?? 0;
      if (left > 0) {
        tile.used = true;
        counts.set(tile.letter, left - 1);
      }
    }
  }

  /** Type one letter, if the tray still holds a free copy of it. Returns true when taken. */
  function typeLetter(ch) {
    if (state.over) return false;
    if (state.typed.length >= TRAY_SIZE) return false;
    const probe = state.typed + ch;
    if (!canSpell(probe, state.tray)) return false;
    state.typed = probe;
    markUsed();
    return true;
  }

  function backspace() {
    if (state.typed.length === 0) return;
    state.typed = state.typed.slice(0, -1);
    markUsed();
  }

  function clearTyped() {
    state.typed = '';
    markUsed();
  }

  /** Replace the tiles a word used with fresh letters from the sea. */
  function replaceUsedTiles() {
    for (const tile of state.tray) {
      if (tile.used) {
        tile.letter = refillLetter();
        tile.used = false;
      }
    }
    ensureBalance();
  }

  /**
   * Submit the typed word. A word in the book, spelled from the tray, adds fuel and points;
   * anything else dims the lamp. Returns the events that happened.
   */
  function submitWord() {
    if (state.over) return 0;
    const word = state.typed;
    let events = 0;
    if (word.length < MIN_WORD) {
      state.fuel = Math.max(0, state.fuel - MISS_FUEL.notInTray);
      state.misses += 1;
      state.streak = 0;
      log(`Too short — needs ${MIN_WORD}+ letters.`);
      state.flash = 1;
      state.flashGood = false;
      clearTyped();
      return EVENT_MISS;
    }
    if (!ALL_WORDS.has(word)) {
      state.fuel = Math.max(0, state.fuel - MISS_FUEL.notAWord);
      state.misses += 1;
      state.streak = 0;
      log(`Not a word: "${word.toUpperCase()}" — lamp dims.`);
      state.flash = 1;
      state.flashGood = false;
      clearTyped();
      return EVENT_MISS;
    }
    const mode = MODES[state.mode];
    const points = Math.round((word.length * word.length * SCORE.perLetterSquared + state.streak * SCORE.perStreak) * mode.multiplier);
    const fuelGain = WORD_FUEL.base + word.length * WORD_FUEL.perLetter;
    state.score += points;
    state.fuel = Math.min(FUEL.max, state.fuel + fuelGain);
    if (state.fuel >= FUEL.max) state.fullBeam = true;
    state.words += 1;
    state.streak += 1;
    state.bestStreak = Math.max(state.bestStreak, state.streak);
    state.bestLength = Math.max(state.bestLength, word.length);
    state.lastWord = word;
    state.lastPoints = points;
    state.flash = 1;
    state.flashGood = true;
    log(`"${word.toUpperCase()}" +${points} pts, +${fuelGain} oil.`);
    replaceUsedTiles();
    state.typed = '';
    const newLevel = Math.min(LEVEL.max, 1 + Math.floor(state.words / LEVEL.wordsPerLevel));
    if (newLevel > state.level) {
      state.level = newLevel;
      log(`Night deepens — level ${newLevel}.`);
      events |= EVENT_LEVEL;
    }
    if (state.stormWarn > 0) {
      state.stormWarn = 0;
      state.stormIn = STORM_GAP;
      state.stormsSurvived += 1;
      log('Storm answered — ships safe.');
    }
    events |= EVENT_WORD;
    events |= checkMedals().reduce((a, b) => a | b, 0);
    return events;
  }

  /** Shuffle the tray's letters (free); deal a fresh tray for oil. */
  function shuffleTray() {
    if (state.over) return;
    const letters = shuffle(random, state.tray.map((t) => t.letter));
    state.tray.forEach((tile, i) => { tile.letter = letters[i]; tile.used = false; });
    state.typed = '';
  }

  function newTray() {
    if (state.over) return false;
    if (state.fuel <= NEW_TRAY_FUEL) return false;
    state.fuel -= NEW_TRAY_FUEL;
    dealTray();
    log(`Fresh letters dealt (−${NEW_TRAY_FUEL} oil).`);
    return true;
  }

  function setMode(mode) {
    if (MODE_ORDER.includes(mode)) state.mode = mode;
  }

  /** The next target the HUD shows: the length that pays the most right now. */
  function nextTarget() {
    const want = Math.min(8, 3 + Math.floor(state.words / 4) + 1);
    const mode = MODES[state.mode];
    const points = Math.round(want * want * SCORE.perLetterSquared * mode.multiplier);
    return { length: want, points };
  }

  /**
   * One fixed step. `harmless` runs the backdrop (title screen): the beam turns, the sea
   * moves, but the lamp never drains. Returns the events that happened.
   */
  function step(dt, harmless) {
    let events = 0;
    state.elapsed += dt;
    state.beamAngle += dt * 0.55;
    if (state.flash > 0) state.flash = Math.max(0, state.flash - dt * 2);
    if (harmless || state.over) return events;

    state.fuel -= drainPerSecond() * dt;
    state.stormIn -= dt;
    if (state.stormIn <= STORM.warnSeconds && state.stormWarn === 0) {
      state.stormWarn = STORM.warnSeconds;
      log('STORM GUST — spell a word, fast!');
      events |= EVENT_STORM_WARN;
    }
    if (state.stormWarn > 0) state.stormWarn -= dt;
    if (state.stormIn <= 0) {
      state.fuel = Math.max(0, state.fuel - STORM.hitFuel);
      state.stormIn = STORM_GAP;
      state.stormWarn = 0;
      state.streak = 0;
      log(`The gust hit — −${STORM.hitFuel} oil.`);
      events |= EVENT_STORM_HIT;
    }
    if (state.fuel <= FUEL.darkAt) {
      state.fuel = 0;
      state.over = true;
      const last = state.log[0] ?? 'The lamp ran dry.';
      state.whyLost = `The lamp went dark with ${state.words} words spelled. Last thing that happened: ${last}`;
      events |= EVENT_OVER;
    }
    return events;
  }

  reset();
  return {
    state, reset, step, typeLetter, backspace, clearTyped, submitWord, shuffleTray, newTray,
    setMode, secondsToDark, nextTarget, bestWordForTray: () => bestWordForTray(state.tray),
    drainPerSecond,
  };
}
