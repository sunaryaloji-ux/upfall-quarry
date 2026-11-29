// Boot and the one loop: input is read every frame, the run advances in fixed 1/60 s steps and the
// renderer paints whatever is there. Title, play, paused, won and lost screens share the loop.
//
// ?seed=N fixes the layout of both islands. ?shot=title|flip|build|win (with &seed=N) stages that
// scene instead of running the loop, paints it twice and sets window.__shotReady for a screenshot.
import { BEST_KEY, STEP, VIEW } from './config.js';
import { createRandom } from './random.js';
import { createAudio } from './audio.js';
import { ACTION_CONFIRM, ACTION_FLIP, ACTION_PAUSE, createInput } from './input.js';
import { createGame, MODE_LOST, MODE_PAUSED, MODE_PLAY, MODE_TITLE, MODE_WON } from './game.js';
import { createRenderer } from './render.js';
import { stageShot } from './shots.js';

const MAX_FRAME = 0.25;
const params = new URLSearchParams(window.location.search);
const shot = params.get('shot');
const seedParam = Number.parseInt(params.get('seed') ?? '', 10);
const seed = Number.isInteger(seedParam) ? seedParam : Math.floor(Math.random() * 4294967296);

const canvas = document.getElementById('game');
const audio = createAudio();
const game = createGame(createRandom(seed), audio);
const renderer = createRenderer(canvas);

function readBest() {
  try {
    return Number.parseInt(window.localStorage.getItem(BEST_KEY) ?? '0', 10) || 0;
  } catch {
    return 0;
  }
}

function writeBest(score) {
  try {
    window.localStorage.setItem(BEST_KEY, String(score));
  } catch {
    // Storage can be off; the best score then lasts this visit only.
  }
}

function runShot(name) {
  const best = stageShot(name, game);
  const mouse = { x: VIEW.width / 2 + 150, y: VIEW.height / 2 - 40, inside: false, dig: false, place: false };
  let painted = 0;
  function paint() {
    renderer.draw(game, mouse, best);
    painted += 1;
    if (painted < 2) requestAnimationFrame(paint);
    else {
      window.__shotReady = true;
      // A copy on the document too: some automation runs in a different JS realm and cannot see
      // properties set on `window` by the page, but it always sees an attribute.
      document.documentElement.dataset.shotReady = '1';
      document.documentElement.dataset.shotScene = name;
    }
  }
  requestAnimationFrame(paint);
}

function runGame() {
  const input = createInput(canvas, VIEW, () => audio.unlock());
  let best = readBest();
  let accumulator = 0;
  let last = performance.now();

  function finish() {
    const { run } = game;
    if (run.mode === MODE_WON && run.score > best) {
      best = run.score;
      writeBest(best);
    }
  }

  function frame(now) {
    requestAnimationFrame(frame);
    accumulator += Math.min((now - last) / 1000, MAX_FRAME);
    last = now;
    const actions = input.takeActions();
    const { run } = game;

    if (actions & ACTION_CONFIRM && (run.mode === MODE_TITLE || run.mode === MODE_WON || run.mode === MODE_LOST)) {
      game.reset();
      run.mode = MODE_PLAY;
      input.release();
    } else if (actions & ACTION_PAUSE && run.mode === MODE_PLAY) {
      run.mode = MODE_PAUSED;
      input.release();
    } else if (actions & (ACTION_PAUSE | ACTION_CONFIRM) && run.mode === MODE_PAUSED) {
      run.mode = MODE_PLAY;
      input.release();
    }

    if (actions & ACTION_FLIP && run.mode === MODE_PLAY) {
      if (run.shards > 0) {
        run.shards -= 1;
        game.flip(true);
      } else {
        game.say('No Flip Shard: dig deep for one, or wait for the flip', 2.4);
      }
    }

    while (accumulator >= STEP) {
      const before = run.mode;
      game.step(STEP, {
        move: input.move(),
        jump: input.jump(),
        slot: input.takeSlot(),
        dig: input.mouse.dig,
        place: input.mouse.place,
        mouse: input.mouse,
      });
      if (before === MODE_PLAY && run.mode !== MODE_PLAY) finish();
      accumulator -= STEP;
    }
    renderer.draw(game, input.mouse, best);
  }

  document.addEventListener('visibilitychange', () => {
    if (document.hidden && game.run.mode === MODE_PLAY) game.run.mode = MODE_PAUSED;
  });
  requestAnimationFrame(frame);
}

if (shot) runShot(shot);
else runGame();
