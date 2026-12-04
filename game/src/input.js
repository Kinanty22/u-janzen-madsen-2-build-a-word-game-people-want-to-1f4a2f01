// Keyboard and pointer input. Letters type, one-shot presses (start, submit, pause,
// shuffle, new tray, mode pick) are queued as bit flags and taken once by the loop, so a
// press between two frames is never lost and never counted twice. Pointer clicks are
// queued as logical playfield positions for the loop to map onto tiles and buttons.
export const ACTION_CONFIRM = 1;
export const ACTION_PAUSE = 2;
export const ACTION_SUBMIT = 4;
export const ACTION_CLEAR = 8;
export const ACTION_SHUFFLE = 16;
export const ACTION_NEW_TRAY = 32;

const CONFIRM = new Set(['Space', 'Enter']);
// Pause is Escape only: P is a letter, and every letter key types.
const PAUSE = new Set(['Escape']);

export function createInput(target) {
  let actions = 0;
  let letters = '';
  const clicks = [];
  const modes = [];

  window.addEventListener('keydown', (event) => {
    if (event.code === 'Enter') {
      if (!event.repeat) actions |= ACTION_SUBMIT;
      event.preventDefault();
      return;
    }
    if (CONFIRM.has(event.code)) {
      if (!event.repeat) actions |= ACTION_CONFIRM;
      event.preventDefault();
      return;
    }
    if (PAUSE.has(event.code)) {
      if (!event.repeat) actions |= ACTION_PAUSE;
      event.preventDefault();
      return;
    }
    if (event.code === 'Backspace') {
      if (!event.repeat) actions |= ACTION_CLEAR;
      event.preventDefault();
      return;
    }
    // Tab shuffles the tray: every letter key types a letter, so the shuffle key must
    // not be a letter (S and N are letters first). A fresh tray is the button's job.
    if (event.code === 'Tab') {
      if (!event.repeat) actions |= ACTION_SHUFFLE;
      event.preventDefault();
      return;
    }
    if (event.code === 'Digit1' || event.code === 'Digit2' || event.code === 'Digit3') {
      if (!event.repeat) modes.push(Number(event.code.slice(5)) - 1);
      return;
    }
    if (event.code.startsWith('Key') && event.code.length === 4) {
      const ch = event.code.slice(3).toLowerCase();
      if (!event.repeat && !event.ctrlKey && !event.metaKey) letters += ch;
      event.preventDefault();
    }
  });
  // A key released while the tab is hidden never sends keyup: nothing here is held, so
  // there is nothing to let go of on blur.
  target.addEventListener('pointerdown', (event) => {
    const rect = target.getBoundingClientRect();
    clicks.push({ x: event.clientX - rect.left, y: event.clientY - rect.top, w: rect.width, h: rect.height });
    actions |= ACTION_CONFIRM;
  });

  return {
    /** The letters typed since the last call, in order. */
    takeLetters() {
      const taken = letters;
      letters = '';
      return taken;
    },
    /** The one-shot presses since the last call, as ACTION_* flags. */
    takeActions() {
      const taken = actions;
      actions = 0;
      return taken;
    },
    /** Click positions since the last call, in CSS pixels relative to the canvas. */
    takeClicks() {
      return clicks.splice(0, clicks.length);
    },
    /** Mode picks (0, 1 or 2) since the last call, from keys 1, 2 and 3. */
    takeModes() {
      return modes.splice(0, modes.length);
    },
  };
}
