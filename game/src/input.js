// Mouse and keyboard input for Wordweave. Dragging across tiles builds a word;
// clicking a tile adds it; buttons and keys submit, clear or hint.

import { SCREEN_OVER, SCREEN_PLAY, SCREEN_TITLE, clearSelection, selectTile, submitSelection, undoSelection } from './game.js';
import { findWordPath } from './grid.js';
import { playButtons, tileAtPoint } from './render.js';

export const ACTION_CONFIRM = 'confirm';

/**
 * Wire input up. `hooks` carries what the game loop owns: startRound, onSubmit,
 * onGameOver and announce. Returns nothing; listeners live on the canvas/window.
 */
export function createInput(canvas, renderer, game, hooks) {
  let dragging = false;

  function logicalPoint(event) {
    return renderer.toLogical(event.clientX, event.clientY);
  }

  function buttonAt(point) {
    for (const button of playButtons()) {
      if (point.x >= button.x && point.x < button.x + button.w && point.y >= button.y && point.y < button.y + button.h) {
        return button.id;
      }
    }
    return null;
  }

  function pressButton(id) {
    if (id === 'submit') hooks.onSubmit();
    else if (id === 'clear') clearSelection(game);
    else if (id === 'hint') hooks.onHint();
  }

  function tileFromEvent(event) {
    const point = logicalPoint(event);
    return tileAtPoint(game, point.x, point.y);
  }

  canvas.addEventListener('pointerdown', (event) => {
    if (game.screen === SCREEN_TITLE) {
      hooks.startRound();
      return;
    }
    if (game.screen === SCREEN_OVER) return;
    const point = logicalPoint(event);
    const button = buttonAt(point);
    if (button) {
      pressButton(button);
      return;
    }
    const tile = tileAtPoint(game, point.x, point.y);
    if (tile) {
      dragging = true;
      clearSelection(game);
      selectTile(game, tile);
    }
  });

  canvas.addEventListener('pointermove', (event) => {
    if (!dragging || game.screen !== SCREEN_PLAY) return;
    const tile = tileFromEvent(event);
    if (tile) selectTile(game, tile);
  });

  function endDrag(event) {
    if (!dragging) return;
    dragging = false;
    if (game.screen !== SCREEN_PLAY) return;
    // A drag that ends off the board still submits what was spelled.
    if (event && event.type === 'pointerup' && game.selection.length > 0) {
      const point = logicalPoint(event);
      if (buttonAt(point)) return;
    }
  }

  canvas.addEventListener('pointerup', endDrag);
  canvas.addEventListener('pointercancel', endDrag);
  canvas.addEventListener('pointerleave', endDrag);

  window.addEventListener('keydown', (event) => {
    if (event.key === 'Enter') {
      if (game.screen === SCREEN_TITLE) hooks.startRound();
      else if (game.screen === SCREEN_OVER) hooks.startRound();
      else hooks.onSubmit();
    } else if (event.key === 'Escape') {
      clearSelection(game);
    } else if (event.key === 'Backspace') {
      undoSelection(game);
    } else if (event.key === 'h' || event.key === 'H') {
      if (game.screen === SCREEN_PLAY) hooks.onHint();
    }
  });
}
