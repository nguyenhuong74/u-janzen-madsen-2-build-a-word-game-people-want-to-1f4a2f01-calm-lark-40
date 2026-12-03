// Everything the player sees, painted on one canvas. The playfield is a fixed
// 1280x720 logical area scaled to the window; screens are title, play and over.

import { FIELD, GRID, PALETTE, FONT } from './config.js';
import { WILD } from './grid.js';
import { SCREEN_OVER, SCREEN_PLAY, SCREEN_TITLE, selectionWord } from './game.js';

export { SCREEN_OVER, SCREEN_PLAY, SCREEN_TITLE };

const BOARD = {
  x: GRID.x,
  y: GRID.y,
  cell: GRID.cell,
  gap: GRID.gap,
};

export function tileRect(tile) {
  return {
    x: BOARD.x + tile.col * (BOARD.cell + BOARD.gap),
    y: BOARD.y + tile.row * (BOARD.cell + BOARD.gap),
    size: BOARD.cell,
  };
}

export function tileAtPoint(game, x, y) {
  for (const tile of game.board.tiles) {
    const r = tileRect(tile);
    if (x >= r.x && x < r.x + r.size && y >= r.y && y < r.y + r.size) return tile;
  }
  return null;
}

/** Buttons the play screen shows, in logical coordinates. */
export function playButtons() {
  return [
    { id: 'submit', label: 'SUBMIT  (Enter)', x: 40, y: 560, w: 180, h: 52 },
    { id: 'clear', label: 'CLEAR  (Esc)', x: 232, y: 560, w: 180, h: 52 },
    { id: 'hint', label: 'HINT  (H)', x: 40, y: 622, w: 372, h: 44 },
  ];
}

export function createRenderer(canvas) {
  const ctx = canvas.getContext('2d');
  let scale = 1;
  let offsetX = 0;
  let offsetY = 0;

  function resize() {
    const width = canvas.clientWidth || window.innerWidth;
    const height = canvas.clientHeight || window.innerHeight;
    const dpr = window.devicePixelRatio || 1;
    canvas.width = Math.round(width * dpr);
    canvas.height = Math.round(height * dpr);
    scale = Math.min(canvas.width / FIELD.width, canvas.height / FIELD.height);
    offsetX = (canvas.width - FIELD.width * scale) / 2;
    offsetY = (canvas.height - FIELD.height * scale) / 2;
  }
  resize();
  window.addEventListener('resize', resize);

  function toLogical(clientX, clientY) {
    const rect = canvas.getBoundingClientRect();
    const x = (clientX - rect.left) * (canvas.width / rect.width);
    const y = (clientY - rect.top) * (canvas.height / rect.height);
    return { x: (x - offsetX) / scale, y: (y - offsetY) / scale };
  }

  function roundRect(x, y, w, h, r) {
    ctx.beginPath();
    ctx.moveTo(x + r, y);
    ctx.arcTo(x + w, y, x + w, y + h, r);
    ctx.arcTo(x + w, y + h, x, y + h, r);
    ctx.arcTo(x, y + h, x, y, r);
    ctx.arcTo(x, y, x + w, y, r);
    ctx.closePath();
  }

  function text(str, x, y, size, color, align = 'left', weight = '600') {
    ctx.fillStyle = color;
    ctx.font = `${weight} ${size}px ${FONT}`;
    ctx.textAlign = align;
    ctx.textBaseline = 'alphabetic';
    ctx.fillText(str, x, y);
  }

  function drawTile(game, tile) {
    const r = tileRect(tile);
    const selected = game.selection.includes(tile);
    const hinted = game.hintPath && game.hintPath.includes(tile) && game.elapsed < game.hintUntil;
    ctx.fillStyle = tile.letter === WILD ? PALETTE.tileWild : PALETTE.tile;
    roundRect(r.x, r.y, r.size, r.size, 10);
    ctx.fill();
    ctx.lineWidth = selected ? 4 : hinted ? 3 : 2;
    ctx.strokeStyle = selected ? PALETTE.tileSelectedEdge : hinted ? PALETTE.tileHint : PALETTE.tileEdge;
    ctx.stroke();
    const label = tile.letter === WILD ? '★' : tile.letter;
    text(label, r.x + r.size / 2, r.y + r.size / 2 + 13, 30, selected ? '#1d1630' : PALETTE.text, 'center', '800');
    if (selected) {
      ctx.fillStyle = 'rgba(242, 201, 76, 0.25)';
      roundRect(r.x, r.y, r.size, r.size, 10);
      ctx.fill();
    }
  }

  function drawSelectionPath(game) {
    if (game.selection.length < 2) return;
    ctx.strokeStyle = PALETTE.tileSelected;
    ctx.lineWidth = 6;
    ctx.lineCap = 'round';
    ctx.lineJoin = 'round';
    ctx.beginPath();
    for (const tile of game.selection) {
      const r = tileRect(tile);
      const cx = r.x + r.size / 2;
      const cy = r.y + r.size / 2;
      if (tile === game.selection[0]) ctx.moveTo(cx, cy);
      else ctx.lineTo(cx, cy);
    }
    ctx.stroke();
  }

  function drawBoard(game) {
    ctx.fillStyle = PALETTE.board;
    roundRect(BOARD.x - 16, BOARD.y - 16, 6 * BOARD.cell + 5 * BOARD.gap + 32, 6 * BOARD.cell + 5 * BOARD.gap + 32, 16);
    ctx.fill();
    for (const tile of game.board.tiles) drawTile(game, tile);
    drawSelectionPath(game);
    // Re-draw selected tiles above the path line.
    for (const tile of game.selection) drawTile(game, tile);
  }

  function drawHud(game, best) {
    text('WORDWEAVE', 40, 64, 40, PALETTE.text, 'left', '800');
    text('chain the letters', 40, 92, 18, PALETTE.muted);
    // Timer bar.
    const barW = 380;
    const frac = Math.max(0, game.timeLeft / 90);
    ctx.fillStyle = PALETTE.panel;
    roundRect(40, 116, barW, 18, 9);
    ctx.fill();
    ctx.fillStyle = frac < 0.25 ? PALETTE.bad : PALETTE.accent;
    if (frac > 0) {
      roundRect(40, 116, barW * frac, 18, 9);
      ctx.fill();
    }
    text(`⏱ ${Math.ceil(game.timeLeft)}s`, 40, 158, 22, PALETTE.text, 'left', '700');
    text(`SCORE  ${game.score}`, 230, 158, 22, PALETTE.accent, 'left', '800');
    // Level progress.
    text(`LEVEL ${game.level} — target ${game.target}`, 40, 196, 18, PALETTE.muted);
    const levelFrac = Math.min(1, game.score / game.target);
    ctx.fillStyle = PALETTE.panel;
    roundRect(40, 206, barW, 10, 5);
    ctx.fill();
    ctx.fillStyle = PALETTE.chain;
    if (levelFrac > 0) {
      roundRect(40, 206, barW * levelFrac, 10, 5);
      ctx.fill();
    }
    // Chain status.
    const chainText = game.chainLetter
      ? `CHAIN x${game.chain} — next word must start with “${game.chainLetter.toUpperCase()}”`
      : 'CHAIN x0 — spell any word to start the chain';
    text(chainText, 40, 252, 18, PALETTE.chain, 'left', '700');
    // Current selection.
    const word = selectionWord(game);
    text(word === '' ? 'Drag across neighbours…' : word, 40, 296, 22, word === '' ? PALETTE.muted : PALETTE.text, 'left', '800');
    // Message toast.
    if (game.message && game.elapsed < game.messageUntil) {
      text(game.message, 40, 332, 17, game.messageGood ? PALETTE.good : PALETTE.bad, 'left', '600');
    }
    text(`Best score: ${best}`, 40, 690, 16, PALETTE.muted);
    text('Drag or click tiles • Enter submits • Esc clears • H hints', 676, 580, 15, PALETTE.muted, 'center');
  }

  function drawFound(game) {
    text('WORDS FOUND', 910, 150, 18, PALETTE.muted, 'left', '700');
    const recent = game.found.slice(-9);
    recent.forEach((entry, i) => {
      const y = 180 + i * 26;
      text(entry.word, 910, y, 19, PALETTE.text, 'left', '600');
      text(`+${entry.points}${entry.multiplier > 1 ? ` x${entry.multiplier}` : ''}`, 1222, y, 19, PALETTE.accent, 'right', '600');
    });
    if (game.found.length === 0) {
      text('No words yet —', 910, 180, 17, PALETTE.muted);
      text('your chain starts here.', 910, 204, 17, PALETTE.muted);
    }
    text('HOW THE TWIST WORKS', 910, 470, 18, PALETTE.muted, 'left', '700');
    text('Each new word must begin with', 910, 496, 16, PALETTE.text);
    text('the last letter of the last word.', 910, 518, 16, PALETTE.text);
    text('Chain links multiply points: x2, x3…', 910, 540, 16, PALETTE.chain);
    text('★ is wild — any letter you need.', 910, 562, 16, PALETTE.text);
  }

  function drawButtons(game) {
    for (const button of playButtons()) {
      ctx.fillStyle = PALETTE.button;
      roundRect(button.x, button.y, button.w, button.h, 10);
      ctx.fill();
      ctx.lineWidth = 2;
      ctx.strokeStyle = PALETTE.buttonEdge;
      ctx.stroke();
      text(button.label, button.x + button.w / 2, button.y + button.h / 2 + 6, 17, PALETTE.text, 'center', '700');
    }
  }

  function drawTitle(game, best) {
    ctx.fillStyle = PALETTE.backdrop;
    ctx.fillRect(0, 0, FIELD.width, FIELD.height);
    text('WORDWEAVE', 640, 150, 84, PALETTE.accent, 'center', '800');
    text('Chain the letters. Keep the chain alive.', 640, 196, 24, PALETTE.text, 'center', '600');
    // How-to-play panel.
    ctx.fillStyle = PALETTE.panel;
    roundRect(340, 230, 600, 250, 18);
    ctx.fill();
    ctx.lineWidth = 2;
    ctx.strokeStyle = PALETTE.panelEdge;
    ctx.stroke();
    text('HOW TO PLAY', 640, 268, 22, PALETTE.chain, 'center', '800');
    const lines = [
      'Drag across neighbouring letters (any direction) to spell a word.',
      'Words need 3+ letters and must be real English words.',
      'THE TWIST — the chain: every word after the first must start',
      'with the last letter of the previous word. Each link in the',
      'chain multiplies your points: x2, x3, x4… Break the chain and',
      'you fall back to x1. ★ tiles are wild — any letter you need.',
      '90 seconds a round. Reach the target to level up and earn +10s.',
    ];
    lines.forEach((line, i) => text(line, 640, 300 + i * 24, 17, PALETTE.text, 'center', '500'));
    text('Click or press Enter to play', 640, 540, 24, PALETTE.good, 'center', '700');
    text('Mouse to drag • Enter to submit • Esc to clear • H for a hint', 640, 576, 16, PALETTE.muted, 'center');
    if (best > 0) text(`Best score so far: ${best}`, 640, 620, 18, PALETTE.accent, 'center', '700');
  }

  function drawOver(game, best) {
    ctx.fillStyle = 'rgba(23, 18, 38, 0.92)';
    ctx.fillRect(0, 0, FIELD.width, FIELD.height);
    text('TIME’S UP!', 640, 180, 64, PALETTE.accent, 'center', '800');
    text(`Score  ${game.score}`, 640, 260, 40, PALETTE.text, 'center', '800');
    text(`Level reached: ${game.level}   •   Words found: ${game.found.length}`, 640, 310, 20, PALETTE.muted, 'center');
    if (game.bestWord) {
      text(`Best word: ${game.bestWord}  (+${game.bestWordPoints})`, 640, 350, 22, PALETTE.chain, 'center', '700');
    }
    const newBest = game.score > best;
    text(newBest ? '★ New best score! ★' : `Best score: ${Math.max(best, game.score)}`, 640, 400, 22, newBest ? PALETTE.good : PALETTE.accent, 'center', '700');
    text('Press Enter to play again', 640, 480, 24, PALETTE.good, 'center', '700');
  }

  function draw(game, best) {
    ctx.setTransform(1, 0, 0, 1, 0, 0);
    ctx.fillStyle = PALETTE.backdrop;
    ctx.fillRect(0, 0, canvas.width, canvas.height);
    ctx.setTransform(scale, 0, 0, scale, offsetX, offsetY);
    if (game.screen === SCREEN_TITLE) {
      drawTitle(game, best);
      return;
    }
    if (game.screen === SCREEN_OVER) {
      drawHud(game, best);
      drawBoard(game);
      drawFound(game);
      drawButtons(game);
      drawOver(game, best);
      return;
    }
    drawHud(game, best);
    drawBoard(game);
    drawFound(game);
    drawButtons(game);
  }

  return { draw, toLogical, resize };
}
