// Drawing only: the world's state and the current screen in, pixels out. The 1280x720
// playfield is scaled to fit the window and centred, the margin filled with the backdrop
// colour. A night sea, a stone lighthouse with a turning beam, letter tiles adrift like
// driftwood, and a HUD that always shows the score formula, the countdown to dark, the
// next target and the keeper's log.
import { FIELD, FONT, FUEL, MEDALS, MODES, PALETTE, UI_FONT } from './config.js';

export const SCREEN_TITLE = 'title';
export const SCREEN_PLAY = 'play';
export const SCREEN_PAUSED = 'paused';
export const SCREEN_OVER = 'over';

const TILE = { size: 64, gap: 10, y: 606 };
const TILE_COUNT = 7;
const TILE_ROW_WIDTH = TILE_COUNT * TILE.size + (TILE_COUNT - 1) * TILE.gap;
const TILE_X0 = (FIELD.width - TILE_ROW_WIDTH) / 2;

export function tileRect(index) {
  return { x: TILE_X0 + index * (TILE.size + TILE.gap), y: TILE.y, w: TILE.size, h: TILE.size };
}

export function buttonRects() {
  return {
    submit: { x: 936, y: 596, w: 150, h: 40 },
    clear: { x: 936, y: 644, w: 150, h: 40 },
    shuffle: { x: 40, y: 596, w: 150, h: 40 },
    newTray: { x: 40, y: 644, w: 150, h: 40 },
  };
}

const LAMP = { x: 196, y: 168 };
const TOWER_TOP = 196;
const TOWER_BOTTOM = FIELD.seaY;

function starAt(i) {
  const x = ((i * 137.5) % 1280 + 1280) % 1280;
  const y = ((i * 89.3) % 300 + 300) % 300;
  const r = 0.6 + ((i * 7) % 10) / 12;
  return { x, y, r };
}

export function createRenderer(canvas) {
  const context = canvas.getContext('2d');
  const view = { scale: 1, x: 0, y: 0 };

  function resize() {
    const ratio = window.devicePixelRatio || 1;
    const width = Math.round(window.innerWidth * ratio);
    const height = Math.round(window.innerHeight * ratio);
    canvas.width = width;
    canvas.height = height;
    view.scale = Math.min(width / FIELD.width, height / FIELD.height);
    view.x = (width - FIELD.width * view.scale) / 2;
    view.y = (height - FIELD.height * view.scale) / 2;
  }

  const fonts = new Map();
  function text(value, x, y, size, color, align, font) {
    const key = `${size}|${font ?? UI_FONT}`;
    if (!fonts.has(key)) fonts.set(key, `${size}px ${font ?? UI_FONT}`);
    context.font = fonts.get(key);
    context.fillStyle = color;
    context.textAlign = align;
    context.textBaseline = 'top';
    context.fillText(value, x, y);
  }

  function roundRect(x, y, w, h, r) {
    context.beginPath();
    context.moveTo(x + r, y);
    context.arcTo(x + w, y, x + w, y + h, r);
    context.arcTo(x + w, y + h, x, y + h, r);
    context.arcTo(x, y + h, x, y, r);
    context.arcTo(x, y, x + w, y, r);
    context.closePath();
  }

  function drawSky(state) {
    const grad = context.createLinearGradient(0, 0, 0, FIELD.seaY);
    grad.addColorStop(0, PALETTE.skyTop);
    grad.addColorStop(1, PALETTE.skyBottom);
    context.fillStyle = grad;
    context.fillRect(0, 0, FIELD.width, FIELD.seaY);
    for (let i = 0; i < 90; i += 1) {
      const s = starAt(i);
      const twinkle = 0.5 + 0.5 * Math.sin(state.elapsed * 1.3 + i);
      context.fillStyle = `rgba(244, 234, 208, ${0.25 + 0.55 * twinkle})`;
      context.beginPath();
      context.arc(s.x, s.y, s.r, 0, Math.PI * 2);
      context.fill();
    }
    // Moon, kept clear of the keeper's log panel on the right.
    context.fillStyle = PALETTE.moon;
    context.beginPath();
    context.arc(860, 70, 34, 0, Math.PI * 2);
    context.fill();
    context.fillStyle = PALETTE.skyTop;
    context.beginPath();
    context.arc(874, 60, 30, 0, Math.PI * 2);
    context.fill();
  }

  function drawSea(state) {
    context.fillStyle = PALETTE.sea;
    context.fillRect(0, FIELD.seaY, FIELD.width, FIELD.height - FIELD.seaY);
    context.strokeStyle = PALETTE.seaLight;
    context.lineWidth = 2;
    for (let row = 0; row < 4; row += 1) {
      const y = FIELD.seaY + 22 + row * 34;
      context.beginPath();
      for (let x = 0; x <= FIELD.width; x += 16) {
        const wave = Math.sin(x / 90 + state.elapsed * 1.1 + row * 1.7) * 5;
        if (x === 0) context.moveTo(x, y + wave);
        else context.lineTo(x, y + wave);
      }
      context.stroke();
    }
    // Two ships on the horizon, waiting on the light.
    for (let s = 0; s < 2; s += 1) {
      const shipX = ((state.elapsed * (6 + s * 4) + s * 520) % 1500) - 120;
      const shipY = FIELD.seaY - 8 - s * 4;
      context.fillStyle = '#05070f';
      context.fillRect(shipX, shipY - 14, 74, 12);
      context.fillRect(shipX + 30, shipY - 34, 5, 22);
      context.fillRect(shipX + 44, shipY - 26, 4, 14);
    }
  }

  function drawLighthouse(state) {
    const glow = state.fuel / FUEL.max;
    // Rock
    context.fillStyle = '#232a3d';
    context.beginPath();
    context.moveTo(120, FIELD.seaY);
    context.lineTo(160, 500);
    context.lineTo(232, 500);
    context.lineTo(272, FIELD.seaY);
    context.closePath();
    context.fill();
    // Tower (stone, slightly tapered)
    context.fillStyle = PALETTE.tower;
    context.beginPath();
    context.moveTo(158, TOWER_BOTTOM);
    context.lineTo(176, TOWER_TOP);
    context.lineTo(216, TOWER_TOP);
    context.lineTo(234, TOWER_BOTTOM);
    context.closePath();
    context.fill();
    context.fillStyle = PALETTE.towerShade;
    context.fillRect(176, 300, 10, 200);
    context.fillRect(188, 376, 16, 22);
    context.fillRect(188, 456, 16, 22);
    // Gallery + lamp room
    context.fillStyle = '#3a2f28';
    context.fillRect(164, TOWER_TOP - 16, 64, 16);
    context.fillStyle = PALETTE.towerRoof;
    context.beginPath();
    context.moveTo(160, TOWER_TOP - 16);
    context.lineTo(196, TOWER_TOP - 52);
    context.lineTo(232, TOWER_TOP - 16);
    context.closePath();
    context.fill();
    // The lamp itself: bright while fuel lasts, a dying ember when it runs low.
    const lampR = 13 + glow * 10;
    const lampGrad = context.createRadialGradient(LAMP.x, LAMP.y, 2, LAMP.x, LAMP.y, lampR + 46 * glow);
    lampGrad.addColorStop(0, PALETTE.lampCore);
    lampGrad.addColorStop(0.35, PALETTE.lampGlow);
    lampGrad.addColorStop(1, 'rgba(255, 191, 63, 0)');
    context.fillStyle = lampGrad;
    context.beginPath();
    context.arc(LAMP.x, LAMP.y, lampR + 46 * glow, 0, Math.PI * 2);
    context.fill();
    context.fillStyle = glow > 0.25 ? PALETTE.lampCore : '#c96a2e';
    context.beginPath();
    context.arc(LAMP.x, LAMP.y, lampR * 0.62, 0, Math.PI * 2);
    context.fill();
    // The turning beam sweeps the sea.
    if (glow > 0.03) {
      const a = state.beamAngle;
      const bx = Math.cos(a);
      const by = Math.sin(a) * 0.55;
      context.save();
      context.globalAlpha = 0.16 + 0.14 * glow;
      context.fillStyle = PALETTE.lampGlow;
      context.beginPath();
      context.moveTo(LAMP.x, LAMP.y);
      context.lineTo(LAMP.x + bx * 620 - by * 46, LAMP.y + by * 620 + bx * 46);
      context.lineTo(LAMP.x + bx * 620 + by * 46, LAMP.y + by * 620 - bx * 46);
      context.closePath();
      context.fill();
      context.restore();
    }
  }

  function drawHud(state, world) {
    const mode = MODES[state.mode];
    const target = world.nextTarget();
    // Top bar
    context.fillStyle = 'rgba(7, 11, 26, 0.72)';
    context.fillRect(0, 0, FIELD.width, 74);
    text(`SCORE ${state.score}`, 24, 10, 30, PALETTE.text, 'left', FONT);
    text(`SCORE = len²×10 + streak×5  (×${mode.multiplier} ${mode.name})`, 24, 48, 14, PALETTE.muted, 'left');
    // Fuel gauge in the middle, with the countdown to dark.
    const fx = 470;
    const fw = 340;
    text('LAMP OIL', fx, 10, 13, PALETTE.muted, 'left');
    context.fillStyle = '#0a0f22';
    roundRect(fx, 32, fw, 20, 10);
    context.fill();
    const fuelW = Math.max(0, (state.fuel / FUEL.max) * fw);
    const fuelColor = state.fuel > 40 ? PALETTE.lampGlow : state.fuel > 18 ? '#e8873a' : PALETTE.bad;
    context.fillStyle = fuelColor;
    if (fuelW > 0) {
      roundRect(fx, 32, fuelW, 20, 10);
      context.fill();
    }
    const darkIn = world.secondsToDark();
    text(state.over ? 'DARK' : `DARK IN ${darkIn}s`, fx + fw + 12, 30, 20, fuelColor, 'left');
    text(`NEXT: spell ${target.length}+ letters → +${target.points} pts`, 470, 56, 13, PALETTE.gold, 'left');
    // Right: level, words, streak.
    text(`LEVEL ${state.level}`, 1256, 12, 20, PALETTE.text, 'right');
    text(`${state.words} words · streak ${state.streak} · best ${state.bestStreak}`, 1256, 40, 14, PALETTE.muted, 'right');
  }

  function drawLog(state) {
    const x = 1004;
    const y = 92;
    const w = 252;
    const h = 196;
    context.fillStyle = 'rgba(16, 26, 51, 0.88)';
    roundRect(x, y, w, h, 10);
    context.fill();
    context.strokeStyle = PALETTE.panelEdge;
    context.lineWidth = 1;
    roundRect(x, y, w, h, 10);
    context.stroke();
    text("KEEPER'S LOG", x + 14, y + 16, 15, PALETTE.gold, 'left');
    for (let i = 0; i < state.log.length; i += 1) {
      const line = state.log[i];
      const wrapped = wrapLine(line, w - 28);
      let ly = y + 40 + i * 26;
      for (let j = 0; j < wrapped.length && j < 1; j += 1) {
        text(wrapped[j], x + 14, ly, 12, i === 0 ? PALETTE.text : PALETTE.muted, 'left');
        ly += 15;
      }
    }
    // Medals earned, as gold dots with a count.
    const medalNames = MEDALS.filter((m) => state.medals.includes(m.id)).map((m) => m.name);
    text(`MEDALS ${state.medals.length}/${MEDALS.length}`, x + 14, y + h - 24, 13, PALETTE.gold, 'left');
    if (medalNames.length > 0) text(medalNames[medalNames.length - 1], x + w - 14, y + h - 24, 13, PALETTE.muted, 'right');
  }

  function wrapLine(line, maxWidth) {
    const words = line.split(' ');
    const out = [];
    let current = '';
    for (const word of words) {
      const probe = current === '' ? word : `${current} ${word}`;
      if (context.measureText(probe).width > maxWidth && current !== '') {
        out.push(current);
        current = word;
      } else current = probe;
    }
    if (current !== '') out.push(current);
    return out;
  }

  function drawTiles(state) {
    // The word being spelled, big, above the tray.
    const typed = state.typed === '' ? '— spell a word —' : state.typed.toUpperCase();
    text(typed, FIELD.width / 2, 560, state.typed === '' ? 22 : 34, state.typed === '' ? PALETTE.muted : PALETTE.text, 'center', FONT);
    if (state.lastWord !== '' && !state.over) {
      text(`Last word: ${state.lastWord.toUpperCase()}  +${state.lastPoints} pts`, FIELD.width / 2, 512, 14, PALETTE.good, 'center');
    }
    for (let i = 0; i < state.tray.length; i += 1) {
      const tile = state.tray[i];
      const r = tileRect(i);
      context.fillStyle = tile.used ? PALETTE.tileUsed : PALETTE.tile;
      roundRect(r.x, r.y, r.w, r.h, 8);
      context.fill();
      context.strokeStyle = 'rgba(32, 36, 58, 0.35)';
      context.lineWidth = 2;
      roundRect(r.x, r.y, r.w, r.h, 8);
      context.stroke();
      text(tile.letter.toUpperCase(), r.x + r.w / 2, r.y + 15, 34, tile.used ? '#8b93a3' : PALETTE.tileText, 'center', FONT);
    }
    const buttons = buttonRects();
    drawButton(buttons.submit, 'SUBMIT ⏎', PALETTE.gold);
    drawButton(buttons.clear, 'CLEAR ⌫', '#3a4a75');
    drawButton(buttons.shuffle, 'SHUFFLE (Tab)', '#3a4a75');
    drawButton(buttons.newTray, 'NEW TRAY −5 oil', '#3a4a75');
  }

  function drawButton(rect, label, color) {
    context.fillStyle = 'rgba(16, 26, 51, 0.9)';
    roundRect(rect.x, rect.y, rect.w, rect.h, 8);
    context.fill();
    context.strokeStyle = color;
    context.lineWidth = 1.5;
    roundRect(rect.x, rect.y, rect.w, rect.h, 8);
    context.stroke();
    text(label, rect.x + rect.w / 2, rect.y + 12, 14, color, 'center');
  }

  function drawStorm(state) {
    if (state.stormWarn > 0 && !state.over) {
      const blink = Math.floor(state.elapsed * 3) % 2 === 0;
      text(`⚠ STORM GUST IN ${Math.ceil(state.stormWarn)}s — SPELL A WORD!`, FIELD.width / 2, 108, 22, blink ? PALETTE.bad : PALETTE.gold, 'center');
    }
  }

  function drawFlash(state) {
    if (state.flash <= 0) return;
    context.fillStyle = state.flashGood ? `rgba(127, 208, 138, ${state.flash * 0.12})` : `rgba(229, 83, 75, ${state.flash * 0.16})`;
    context.fillRect(0, 0, FIELD.width, FIELD.height);
  }

  function drawPanel(title, lines, prompt, titleColor) {
    const width = 720;
    const lineH = 26;
    // Wrap any line too wide for the panel before measuring the panel's height.
    const wrapped = [];
    for (const line of lines) {
      context.font = `18px ${UI_FONT}`;
      if (context.measureText(line).width <= width - 48 || line === '') wrapped.push(line);
      else {
        const words = line.split(' ');
        let current = '';
        for (const word of words) {
          const probe = current === '' ? word : `${current} ${word}`;
          if (context.measureText(probe).width > width - 48 && current !== '') {
            wrapped.push(current);
            current = word;
          } else current = probe;
        }
        if (current !== '') wrapped.push(current);
      }
    }
    const height = 120 + wrapped.length * lineH + 56;
    const x = (FIELD.width - width) / 2;
    const y = (FIELD.height - height) / 2;
    context.fillStyle = 'rgba(16, 26, 51, 0.96)';
    roundRect(x, y, width, height, 14);
    context.fill();
    context.strokeStyle = PALETTE.panelEdge;
    context.lineWidth = 2;
    roundRect(x, y, width, height, 14);
    context.stroke();
    text(title, FIELD.width / 2, y + 26, 44, titleColor ?? PALETTE.gold, 'center', FONT);
    for (let i = 0; i < wrapped.length; i += 1) {
      text(wrapped[i], FIELD.width / 2, y + 88 + i * lineH, 18, PALETTE.text, 'center');
    }
    text(prompt, FIELD.width / 2, y + height - 36, 20, PALETTE.gold, 'center');
  }

  function drawTitle(state, best) {
    const modeLines = [
      `THE TWIST: every word you spell is oil for the lamp.`,
      `A right word feeds the flame; a wrong word dims it. When the lamp dies, the night wins.`,
      ``,
      `HOW TO PLAY — Type letters (or click the tiles) to spell a word from the tray,`,
      `then press Enter. Words of 3+ letters from the keeper's book count.`,
      `SCORE = length² × 10 + streak × 5. A storm gust comes every 35s — answer it with a word.`,
      ``,
      `MODES — press 1 CALM (slow burn) · 2 STORM (fast drain, 1.5× points) · 3 ECLIPSE (2× points)`,
      `Now playing: ${MODES[state.mode].name} — ${MODES[state.mode].blurb}`,
      `Keys: letters type · Enter submit · Backspace undo · Tab shuffle · Esc pause`,
      `Medals: ${MEDALS.length} to earn — First Light, Long Word, Hot Streak, Full Beam, Storm Rider…`,
      ``,
      `Best score so far: ${best}`,
    ];
    drawPanel('THE LANTERN KEEPER', modeLines, 'Press Space or click to light the lamp');
  }

  function drawOver(state, best) {
    const medalNames = MEDALS.filter((m) => state.medals.includes(m.id)).map((m) => m.name);
    const lines = [
      `Score ${state.score}  ·  Best ${best}  ·  ${state.words} words spelled`,
      `Longest word: ${state.bestLength} letters  ·  Best streak: ${state.bestStreak}  ·  Night reached: level ${state.level}`,
      ``,
      `WHY THE LAMP WENT DARK:`,
      state.whyLost,
      ``,
      medalNames.length > 0 ? `Medals earned (${state.medals.length}/${MEDALS.length}): ${medalNames.join(', ')}` : 'No medals this night — the lamp went dark too soon.',
    ];
    drawPanel('THE LAMP WENT DARK', lines, 'Press Space or click to light it again', PALETTE.bad);
  }

  /** Paint one frame: the night, then the HUD or a panel for the screen the game is on. */
  function draw(state, screen, best, world) {
    context.setTransform(1, 0, 0, 1, 0, 0);
    context.fillStyle = PALETTE.backdrop;
    context.fillRect(0, 0, canvas.width, canvas.height);
    context.setTransform(view.scale, 0, 0, view.scale, view.x, view.y);
    drawSky(state);
    drawSea(state);
    drawLighthouse(state);
    if (screen === SCREEN_TITLE) {
      drawTitle(state, best);
      return;
    }
    drawHud(state, world);
    drawLog(state);
    drawStorm(state);
    drawTiles(state);
    drawFlash(state);
    if (screen === SCREEN_PAUSED) {
      drawPanel('PAUSED', ['The lamp waits for you. The sea does not.'], 'Press Esc to keep the light', PALETTE.text);
    } else if (screen === SCREEN_OVER) {
      drawOver(state, best);
    }
  }

  resize();
  window.addEventListener('resize', resize);
  return { draw };
}
