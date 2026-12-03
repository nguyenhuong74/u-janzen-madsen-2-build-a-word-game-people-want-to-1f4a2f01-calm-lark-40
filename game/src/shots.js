// The screenshot scenes behind ?shot=start|play|end. Each one plays the real rules
// forward from a fresh board: an autopilot finds a real word on the board (honouring
// the chain rule), selects its tiles and submits it, so every frame is what a short
// game really looks like, and the same seed always gives the same frame.

import { SCREEN_OVER, SCREEN_PLAY, SCREEN_TITLE, startRound, submitSelection, tick } from './game.js';
import { findWordPath } from './grid.js';

const START_SECONDS = 5;
const PLAY_WORDS = 6;
const END_WORDS = 40;

/** Play one autopilot word on `game`, preferring the chain rule, else any word. */
function playOneWord(game) {
  const found = findWordPath(game.board, game.chainLetter) ?? findWordPath(game.board, null);
  if (!found) return false;
  game.selection = found.path.slice();
  submitSelection(game);
  return true;
}

/**
 * Set `game` to the named scene (start, play or end; any other name is start) and
 * return the best score to show. The play scene plays a few real words; the end
 * scene plays until the clock runs out, so it shows the game-over screen.
 */
export function stageShot(name, game) {
  startRound(game);
  if (name !== 'play' && name !== 'end') {
    tick(game, START_SECONDS);
    game.screen = SCREEN_TITLE;
    return { screen: SCREEN_TITLE, best: 0 };
  }
  const words = name === 'end' ? END_WORDS : PLAY_WORDS;
  let played = 0;
  for (let i = 0; i < words; i += 1) {
    if (!playOneWord(game)) break;
    played += 1;
    tick(game, 3);
  }
  if (name === 'end') {
    // Run the clock out so the game-over screen shows.
    tick(game, 120);
    return { screen: SCREEN_OVER, best: game.score };
  }
  return { screen: SCREEN_PLAY, best: game.score, played };
}
