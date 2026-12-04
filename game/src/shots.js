// The screenshot scenes behind ?shot=start|play|end. Each one plays the real rules
// forward from a fresh world for a fixed number of steps, steered by a simple autopilot
// that spells the longest word the tray can make, so the frame is what a short game
// really looks like and the same seed always gives the same frame.
import { STEP } from './config.js';
import { EVENT_OVER } from './world.js';
import { SCREEN_OVER, SCREEN_PLAY, SCREEN_TITLE } from './render.js';

const START_SECONDS = 5;
const PLAY_SECONDS = 30;
const END_LIMIT_SECONDS = 900;

/**
 * Set `world` to the named scene (start, play or end; any other name is start) and return
 * the screen to draw over it and the best score to show.
 */
export function stageShot(name, world) {
  world.reset();
  if (name !== 'play' && name !== 'end') {
    for (let index = 0; index < START_SECONDS / STEP; index += 1) world.step(STEP, true);
    return { screen: SCREEN_TITLE, best: 0 };
  }
  const playWell = name === 'play';
  const limit = playWell ? PLAY_SECONDS : END_LIMIT_SECONDS;
  // One step of play per frame tick: the pilot acts every 150 steps (2.5 s), about as
  // fast as a person reads a tray and spells a word, so the frame is a real mid-game.
  const ACT_EVERY = 150;
  let sinceAct = 0;
  let lastWordAt = -1e9;
  for (let index = 0; index < limit / STEP; index += 1) {
    const events = world.step(STEP, false);
    if (events & EVENT_OVER) break;
    sinceAct += 1;
    if (sinceAct < ACT_EVERY) continue;
    sinceAct = 0;
    if (playWell) {
      // The good keeper: spell the longest word the tray allows. A tray with no word
      // in it is dealt away (for oil) instead of stared at.
      const word = world.bestWordForTray();
      if (word !== '') {
        for (const ch of word) world.typeLetter(ch);
        world.submitWord();
      } else if (!world.newTray()) world.shuffleTray();
    } else {
      // The careless keeper: finds a word only about once every 25 seconds of play, so
      // the lamp drains, a storm gust lands unanswered, and the night ends in darkness,
      // as a hurried player finds — with a real score and real words behind it.
      if (world.state.elapsed - lastWordAt > 25) {
        const word = world.bestWordForTray();
        if (word !== '') {
          for (const ch of word) world.typeLetter(ch);
          world.submitWord();
          lastWordAt = world.state.elapsed;
        } else if (!world.newTray()) world.shuffleTray();
      }
    }
  }
  const over = world.state.over;
  return { screen: over ? SCREEN_OVER : SCREEN_PLAY, best: world.state.score };
}
