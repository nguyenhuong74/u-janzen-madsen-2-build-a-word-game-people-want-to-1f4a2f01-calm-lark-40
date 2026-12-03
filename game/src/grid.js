// The letter board: a grid of tiles that refill from the top after words are taken.
// A tile holds one letter, or a wild star that counts as any letter.

import { GRID, WILD_CHANCE } from './config.js';
import { LETTER_BAG, WORDS_BY_FIRST } from './words.js';
import { pick } from './random.js';

export const WILD = '*';

/** Deal one fresh tile letter. */
export function dealLetter(rand) {
  if (rand() < WILD_CHANCE) return WILD;
  return pick(rand, LETTER_BAG);
}

/** A fresh board of GRID.rows x GRID.cols tiles. */
export function createBoard(rand) {
  const tiles = [];
  for (let row = 0; row < GRID.rows; row += 1) {
    for (let col = 0; col < GRID.cols; col += 1) {
      tiles.push({ row, col, letter: dealLetter(rand) });
    }
  }
  return { tiles };
}

/** The tile at (row, col), or null outside the board. */
export function tileAt(board, row, col) {
  if (row < 0 || row >= GRID.rows || col < 0 || col >= GRID.cols) return null;
  return board.tiles[row * GRID.cols + col];
}

/** Are two tiles neighbours (including diagonals)? */
export function areNeighbours(a, b) {
  const dr = Math.abs(a.row - b.row);
  const dc = Math.abs(a.col - b.col);
  return dr <= 1 && dc <= 1 && !(dr === 0 && dc === 0);
}

/**
 * Remove the tiles of a played path and let the tiles above fall, dealing fresh
 * letters in at the top. `path` is a list of tiles, bottom-up order irrelevant.
 */
export function clearPath(board, path, rand) {
  const taken = new Set(path.map((t) => t.row * GRID.cols + t.col));
  for (let col = 0; col < GRID.cols; col += 1) {
    let write = GRID.rows - 1;
    for (let row = GRID.rows - 1; row >= 0; row -= 1) {
      const tile = tileAt(board, row, col);
      if (!taken.has(row * GRID.cols + col)) {
        if (write !== row) {
          const target = tileAt(board, write, col);
          target.letter = tile.letter;
        }
        write -= 1;
      }
    }
    for (let row = write; row >= 0; row -= 1) {
      tileAt(board, row, col).letter = dealLetter(rand);
    }
  }
}

/**
 * Find a playable word path on the board, for the autopilot and for hints.
 * `firstLetter` (optional) forces the word to start with that letter — the chain
 * rule. Returns { word, path } or null when nothing is found. It searches the
 * board for any listed word that can be spelled along neighbouring tiles, trying
 * longer words first so the autopilot plays interesting words.
 */
export function findWordPath(board, firstLetter = null) {
  // Only words whose letters all appear on the board (a wild star covers any
  // one missing letter) can possibly be spelled; the rest are skipped outright.
  const onBoard = new Set(board.tiles.map((t) => t.letter));
  const hasWild = onBoard.has('*');
  const spellable = (word) => {
    let missing = 0;
    for (const letter of word.toUpperCase()) {
      if (!onBoard.has(letter)) {
        missing += 1;
        if (!hasWild || missing > 1) return false;
      }
    }
    return true;
  };
  const candidates = [];
  if (firstLetter) {
    for (const word of WORDS_BY_FIRST.get(firstLetter) ?? []) {
      if (spellable(word)) candidates.push(word);
    }
  } else {
    for (const list of WORDS_BY_FIRST.values()) {
      for (const word of list) {
        if (spellable(word)) candidates.push(word);
      }
    }
  }
  candidates.sort((a, b) => b.length - a.length);
  for (const word of candidates) {
    const path = spellOnBoard(board, word);
    if (path) return { word, path };
  }
  return null;
}

/** A path of neighbouring tiles spelling `word` (wild stars match any letter), or null. */
export function spellOnBoard(board, word) {
  const letters = word.toUpperCase().split('');
  const path = [];
  const used = new Set();
  function walk(index, row, col) {
    const tile = tileAt(board, row, col);
    if (!tile) return false;
    const key = row * GRID.cols + col;
    if (used.has(key)) return false;
    if (tile.letter !== WILD && tile.letter !== letters[index]) return false;
    used.add(key);
    path.push(tile);
    if (index === letters.length - 1) return true;
    for (let dr = -1; dr <= 1; dr += 1) {
      for (let dc = -1; dc <= 1; dc += 1) {
        if (dr === 0 && dc === 0) continue;
        if (walk(index + 1, row + dr, col + dc)) return true;
      }
    }
    used.delete(key);
    path.pop();
    return false;
  }
  for (let row = 0; row < GRID.rows; row += 1) {
    for (let col = 0; col < GRID.cols; col += 1) {
      if (walk(0, row, col)) return path.slice();
    }
  }
  return null;
}
