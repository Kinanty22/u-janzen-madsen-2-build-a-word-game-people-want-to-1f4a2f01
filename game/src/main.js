// Boot and the one loop: input is read every frame, the world advances in fixed 1/60 s
// steps (several in a slow frame, none in a fast one), and the renderer paints what is
// there. The game moves between four screens: title, play, paused and game over.
//
// ?seed=N fixes the letter trays. ?shot=start|play|end (with &seed=N) stages that scene
// instead of running the loop, paints it twice and sets window.__shotReady for a screenshot.
import { BEST_KEY, FIELD, MODE_ORDER, STEP } from './config.js';
import { createRandom } from './random.js';
import { createWorld, EVENT_MEDAL, EVENT_MISS, EVENT_OVER, EVENT_WORD } from './world.js';
import {
  ACTION_CLEAR, ACTION_CONFIRM, ACTION_NEW_TRAY, ACTION_PAUSE, ACTION_SHUFFLE,
  ACTION_SUBMIT, createInput,
} from './input.js';
import {
  buttonRects, createRenderer, SCREEN_OVER, SCREEN_PAUSED, SCREEN_PLAY, SCREEN_TITLE,
  tileRect,
} from './render.js';
import { stageShot } from './shots.js';

/** The longest frame the loop catches up on; a longer stall (a hidden tab) is dropped, not replayed. */
const MAX_FRAME = 0.25;

const params = new URLSearchParams(window.location.search);
const shot = params.get('shot');
const seedParam = Number.parseInt(params.get('seed') ?? '', 10);
const seed = Number.isInteger(seedParam) ? seedParam : Math.floor(Math.random() * 4294967296);

const canvas = document.getElementById('game');
const status = document.getElementById('status');
const world = createWorld(createRandom(seed));
const renderer = createRenderer(canvas);

function readBest() {
  try {
    return Number.parseInt(window.localStorage.getItem(BEST_KEY) ?? '0', 10) || 0;
  } catch {
    return 0;
  }
}

function saveBest(value) {
  try {
    window.localStorage.setItem(BEST_KEY, String(value));
  } catch {
    // Storage can be off (private windows): the best score then lasts this visit only.
  }
}

function runShot(name) {
  const scene = stageShot(name, world);
  let painted = 0;
  function paint() {
    renderer.draw(world.state, scene.screen, scene.best, world);
    painted += 1;
    if (painted < 2) requestAnimationFrame(paint);
    else window.__shotReady = true;
  }
  requestAnimationFrame(paint);
}

/** Map a click in CSS pixels to logical playfield coordinates. */
function toLogical(click) {
  const scale = Math.min(click.w / FIELD.width, click.h / FIELD.height);
  const ox = (click.w - FIELD.width * scale) / 2;
  const oy = (click.h - FIELD.height * scale) / 2;
  return { x: (click.x - ox) / scale, y: (click.y - oy) / scale };
}

function inside(point, rect) {
  return point.x >= rect.x && point.x <= rect.x + rect.w && point.y >= rect.y && point.y <= rect.y + rect.h;
}

function runGame() {
  const input = createInput(canvas);
  let screen = SCREEN_TITLE;
  let best = readBest();
  let accumulator = 0;
  let last = performance.now();

  // Screen readers (and anyone watching the page's text) hear the screen changes and each word.
  function announce(message) {
    status.textContent = message;
  }

  function startGame() {
    world.reset();
    accumulator = 0;
    screen = SCREEN_PLAY;
    announce(`Playing. Keep the lamp lit. ${world.state.tray.map((t) => t.letter).join(' ')}`);
  }

  function endGame() {
    screen = SCREEN_OVER;
    if (world.state.score > best) {
      best = world.state.score;
      saveBest(best);
    }
    announce(`The lamp went dark. Score ${world.state.score}. Best ${best}.`);
  }

  function handleClicks() {
    for (const click of input.takeClicks()) {
      if (screen !== SCREEN_PLAY) continue;
      const point = toLogical(click);
      const buttons = buttonRects();
      if (inside(point, buttons.submit)) {
        world.submitWord();
        continue;
      }
      if (inside(point, buttons.clear)) {
        world.clearTyped();
        continue;
      }
      if (inside(point, buttons.shuffle)) {
        world.shuffleTray();
        continue;
      }
      if (inside(point, buttons.newTray)) {
        world.newTray();
        continue;
      }
      for (let i = 0; i < world.state.tray.length; i += 1) {
        if (inside(point, tileRect(i))) {
          world.typeLetter(world.state.tray[i].letter);
          break;
        }
      }
    }
  }

  function handleActions() {
    const actions = input.takeActions();
    for (const mode of input.takeModes()) {
      if (screen === SCREEN_TITLE) world.setMode(MODE_ORDER[mode]);
    }
    const letters = input.takeLetters();
    if (screen === SCREEN_PLAY) {
      for (const ch of letters) world.typeLetter(ch);
      if (actions & ACTION_CLEAR) world.backspace();
      if (actions & ACTION_SHUFFLE) world.shuffleTray();
      if (actions & ACTION_NEW_TRAY) world.newTray();
      if (actions & ACTION_SUBMIT) {
        const events = world.submitWord();
        if (events & EVENT_WORD) announce(`"${world.state.lastWord}" for ${world.state.lastPoints} points. Fuel ${Math.round(world.state.fuel)}.`);
        else if (events & EVENT_MISS) announce(`Not a word. Fuel ${Math.round(world.state.fuel)}.`);
        else if (events & EVENT_MEDAL) announce(`Medal earned. ${world.state.medals.length} of 12.`);
        if (events & EVENT_OVER) endGame();
      }
    }
    if ((actions & (ACTION_CONFIRM | ACTION_SUBMIT)) && (screen === SCREEN_TITLE || screen === SCREEN_OVER)) startGame();
    else if (actions & ACTION_PAUSE && screen === SCREEN_PLAY) {
      screen = SCREEN_PAUSED;
      announce('Paused.');
    } else if (actions & (ACTION_PAUSE | ACTION_CONFIRM) && screen === SCREEN_PAUSED) {
      screen = SCREEN_PLAY;
      announce('Playing.');
    }
    handleClicks();
  }

  function step() {
    if (screen === SCREEN_TITLE) {
      world.step(STEP, true);
      return;
    }
    const events = world.step(STEP, false);
    if (events & EVENT_OVER) endGame();
  }

  function frame(now) {
    requestAnimationFrame(frame);
    accumulator += Math.min((now - last) / 1000, MAX_FRAME);
    last = now;
    handleActions();
    if (screen === SCREEN_TITLE || screen === SCREEN_PLAY) {
      while (accumulator >= STEP && (screen === SCREEN_TITLE || screen === SCREEN_PLAY)) {
        step();
        accumulator -= STEP;
      }
    } else {
      accumulator = 0;
    }
    renderer.draw(world.state, screen, best, world);
  }

  // Leaving the tab pauses a running game rather than letting the lamp burn unseen.
  document.addEventListener('visibilitychange', () => {
    if (document.hidden && screen === SCREEN_PLAY) {
      screen = SCREEN_PAUSED;
      announce('Paused.');
    }
  });

  announce('The Lantern Keeper. Press Space or click to start.');
  requestAnimationFrame(frame);
}

if (shot) runShot(shot);
else runGame();
