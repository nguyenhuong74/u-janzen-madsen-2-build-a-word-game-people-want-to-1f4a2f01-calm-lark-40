// Boot and the one loop: the world advances in real time while the player plays,
// and the renderer paints what is there. The game moves between three screens:
// title, play and game over.
//
// ?seed=N fixes the dealt letters. ?shot=start|play|end (with &seed=N) stages that
// scene instead of running the loop, paints it twice and sets window.__shotReady
// for a screenshot.
import { BEST_KEY, BEST_WORD_KEY } from './config.js';
import { createRandom } from './random.js';
import { createGame, SCREEN_OVER, SCREEN_PLAY, SCREEN_TITLE, startRound, submitSelection, tick } from './game.js';
import { findWordPath } from './grid.js';
import { createInput } from './input.js';
import { createRenderer } from './render.js';
import { stageShot } from './shots.js';

const params = new URLSearchParams(window.location.search);
const shot = params.get('shot');
const seedParam = Number.parseInt(params.get('seed') ?? '', 10);
const seed = Number.isInteger(seedParam) ? seedParam : Math.floor(Math.random() * 4294967296);

const canvas = document.getElementById('game');
const status = document.getElementById('status');
const game = createGame(createRandom(seed));
const renderer = createRenderer(canvas);

function readBest() {
  try {
    return Number.parseInt(window.localStorage.getItem(BEST_KEY) ?? '0', 10) || 0;
  } catch {
    return 0;
  }
}

function saveBest(value, bestWord) {
  try {
    window.localStorage.setItem(BEST_KEY, String(value));
    if (bestWord) window.localStorage.setItem(BEST_WORD_KEY, bestWord);
  } catch {
    // Storage can be off (private windows): the best score then lasts this visit only.
  }
}

function runShot(name) {
  const scene = stageShot(name, game);
  let painted = 0;
  function paint() {
    renderer.draw(game, scene.best);
    painted += 1;
    if (painted < 2) requestAnimationFrame(paint);
    else window.__shotReady = true;
  }
  requestAnimationFrame(paint);
}

function runGame() {
  let best = readBest();
  let last = performance.now();

  function announce(message) {
    status.textContent = message;
  }

  function onSubmit() {
    const result = submitSelection(game);
    if (result.ok) {
      announce(`${result.word} scores ${result.points} points. Score ${game.score}.`);
    } else {
      announce(result.message);
    }
  }

  function onHint() {
    const found = findWordPath(game.board, game.chainLetter) ?? findWordPath(game.board, null);
    if (!found) {
      game.message = 'No word found — try clearing a word first!';
      game.messageGood = false;
      game.messageUntil = game.elapsed + 2.5;
      return;
    }
    game.hintPath = found.path;
    game.hintUntil = game.elapsed + 4;
    game.message = `Hint: a ${found.word.length}-letter word starts here…`;
    game.messageGood = true;
    game.messageUntil = game.elapsed + 4;
  }

  function start() {
    startRound(game);
    announce(`Playing. ${90} seconds. Spell a word to start the chain.`);
  }

  createInput(canvas, renderer, game, {
    startRound: start,
    onSubmit,
    onHint,
  });

  function frame(now) {
    const dt = Math.min(0.25, (now - last) / 1000);
    last = now;
    const wasOver = game.screen === SCREEN_OVER;
    tick(game, dt);
    if (game.screen === SCREEN_OVER && !wasOver) {
      if (game.score > best) {
        best = game.score;
        saveBest(best, game.bestWord);
      }
      announce(`Time's up. Score ${game.score}. Best ${best}.`);
    }
    renderer.draw(game, best);
    requestAnimationFrame(frame);
  }
  requestAnimationFrame(frame);
}

if (shot) runShot(shot);
else runGame();
