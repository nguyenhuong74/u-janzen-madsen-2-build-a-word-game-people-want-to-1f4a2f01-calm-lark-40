// Wordweave's rules and state: the board, the chain, the score, the clock and the
// words already found. Pure logic — no drawing and no input here, so the same code
// runs the live game and the screenshot autopilot.

import { GRID, ROUND, basePoints } from './config.js';
import { isWord } from './words.js';
import { WILD, areNeighbours, clearPath, createBoard } from './grid.js';

export const SCREEN_TITLE = 'title';
export const SCREEN_PLAY = 'play';
export const SCREEN_OVER = 'over';

/** A fresh game state. `rand` deals the board. */
export function createGame(rand) {
  return {
    rand,
    board: createBoard(rand),
    screen: SCREEN_TITLE,
    score: 0,
    level: 1,
    target: ROUND.levelTarget,
    timeLeft: ROUND.seconds,
    chain: 0,
    chainLetter: null,
    bestWord: '',
    bestWordPoints: 0,
    found: [],
    selection: [],
    message: '',
    messageGood: true,
    messageUntil: 0,
    elapsed: 0,
    hintPath: null,
    hintUntil: 0,
  };
}

/** Start (or restart) a round. */
export function startRound(game) {
  game.board = createBoard(game.rand);
  game.screen = SCREEN_PLAY;
  game.score = 0;
  game.level = 1;
  game.target = ROUND.levelTarget;
  game.timeLeft = ROUND.seconds;
  game.chain = 0;
  game.chainLetter = null;
  game.bestWord = '';
  game.bestWordPoints = 0;
  game.found = [];
  game.selection = [];
  game.message = 'Spell a word — drag across neighbours!';
  game.messageGood = true;
  game.messageUntil = 0;
  game.elapsed = 0;
  game.hintPath = null;
  game.hintUntil = 0;
}

/** Advance the clock by dt seconds; ends the round at zero. */
export function tick(game, dt) {
  if (game.screen !== SCREEN_PLAY) return;
  game.elapsed += dt;
  game.timeLeft -= dt;
  if (game.timeLeft <= 0) {
    game.timeLeft = 0;
    game.screen = SCREEN_OVER;
    game.selection = [];
  }
}

/** The word the current selection spells (wild stars shown as ★). */
export function selectionWord(game) {
  return game.selection
    .map((t) => (t.letter === WILD ? '★' : t.letter))
    .join('');
}

/** The word the selection spells for checking, with wilds as their guessed letter. */
export function selectionSpelling(game, wildGuesses) {
  return game.selection
    .map((t, i) => (t.letter === WILD ? (wildGuesses[i] ?? 'A') : t.letter))
    .join('')
    .toLowerCase();
}

/** Add a tile to the selection: first tile free, later ones must neighbour the last. */
export function selectTile(game, tile) {
  if (game.screen !== SCREEN_PLAY) return false;
  if (game.selection.includes(tile)) return false;
  const last = game.selection[game.selection.length - 1];
  if (last && !areNeighbours(last, tile)) return false;
  game.selection.push(tile);
  return true;
}

/** Drop the last tile from the selection. */
export function undoSelection(game) {
  game.selection.pop();
}

/** Clear the whole selection. */
export function clearSelection(game) {
  game.selection = [];
}

/**
 * Submit the current selection as a word. Returns a result object describing
 * what happened, so the renderer and the announcer can show it.
 */
export function submitSelection(game) {
  const path = game.selection.slice();
  game.selection = [];
  if (path.length < GRID.minWord) {
    return fail(game, `Too short — words need ${GRID.minWord}+ letters.`);
  }
  const wildCount = path.filter((t) => t.letter === WILD).length;
  const spelled = path
    .map((t) => (t.letter === WILD ? '·' : t.letter))
    .join('')
    .toLowerCase();
  if (!isWord(spelled, wildCount)) {
    return fail(game, `"${displayWord(path)}" is not in the word list.`);
  }
  // The chain rule: after the first word, each word must start with the last
  // letter of the previous word. A word that breaks the chain still scores,
  // but the multiplier resets to x1.
  const firstLetter = path[0].letter === WILD ? null : path[0].letter.toLowerCase();
  const chained = game.chainLetter === null || firstLetter === null || firstLetter === game.chainLetter;
  if (chained) game.chain += 1;
  else game.chain = 1;
  const multiplier = game.chain;
  const points = basePoints(path.length) * multiplier;
  game.score += points;
  const word = displayWord(path);
  game.found.push({ word, points, chained, multiplier });
  if (points > game.bestWordPoints) {
    game.bestWord = word;
    game.bestWordPoints = points;
  }
  const lastTile = path[path.length - 1];
  game.chainLetter = lastTile.letter === WILD ? game.chainLetter : lastTile.letter.toLowerCase();
  clearPath(game.board, path, game.rand);
  game.hintPath = null;
  // Levelling up: reaching the target adds time and raises the next target.
  let levelled = false;
  if (game.score >= game.target) {
    game.level += 1;
    game.target += ROUND.targetGrowth * game.level;
    game.timeLeft += ROUND.timeBonusOnLevel;
    levelled = true;
  }
  game.message = levelled
    ? `LEVEL ${game.level}! +${ROUND.timeBonusOnLevel}s — ${word} +${points}`
    : chained && multiplier > 1
      ? `${word} +${points} — chain x${multiplier}!`
      : `${word} +${points}`;
  game.messageGood = true;
  game.messageUntil = game.elapsed + 2.5;
  return { ok: true, word, points, chained, multiplier, levelled };
}

function fail(game, text) {
  game.message = text;
  game.messageGood = false;
  game.messageUntil = game.elapsed + 2.5;
  return { ok: false, message: text };
}

function displayWord(path) {
  return path.map((t) => (t.letter === WILD ? '★' : t.letter)).join('');
}

/** Is `word` already found this round? */
export function alreadyFound(game, word) {
  return game.found.some((entry) => entry.word === word);
}
