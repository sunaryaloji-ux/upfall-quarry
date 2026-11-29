// The four screenshot scenes behind ?shot=title|flip|build|win. Each one lays out a fresh world from
// the seed, then poses the real game state (gravity, the digger, what has been built, what is
// falling) and leaves the camera where the scene reads best; main.js paints it and marks the page
// ready for a screenshot, so the same seed always gives the same frame.
import { BEACON, DIRT, GEM_TIERS, GRAVEL, SAND, STONE, TILE, VIEW } from './config.js';
import { MODE_PLAY, MODE_TITLE, MODE_WON } from './game.js';

/** Build a filled rectangle of anchored blocks, the way a player's placements would sit. */
function build(world, x0, y0, x1, y1, id) {
  for (let y = Math.min(y0, y1); y <= Math.max(y0, y1); y += 1) {
    for (let x = Math.min(x0, x1); x <= Math.max(x0, x1); x += 1) world.stamp(x, y, id);
  }
}

/** Point the camera at a cell, held there for the screenshot. */
function frame(game, cx, cy) {
  game.camera.locked = true;
  game.camera.x = cx * TILE - VIEW.width / 2;
  game.camera.y = cy * TILE - VIEW.height / 2;
  game.camera.x = Math.max(0, Math.min(game.world.width * TILE - VIEW.width, game.camera.x));
  game.camera.y = Math.max(0, Math.min(game.world.height * TILE - VIEW.height, game.camera.y));
}

/** Give the run the look of a dig in progress: some gems, some points, some blocks carried. */
function stock(game, gemCount, shards) {
  const { run } = game;
  run.gems = gemCount;
  for (let i = 0; i < gemCount; i += 1) run.gemTaken[i] = true;
  run.score = GEM_TIERS.slice(0, gemCount).reduce((sum, tier) => sum + tier.points, 0);
  run.shards = shards;
  run.dug = 34 + gemCount * 9;
  run.time = 96 + gemCount * 14;
}

function sceneTitle(game) {
  game.reset();
  game.run.mode = MODE_TITLE;
  frame(game, Math.floor(game.world.width / 2), 18);
}

function sceneFlip(game) {
  game.reset();
  const { world, player, run } = game;
  stock(game, 3, 1);
  run.mode = MODE_PLAY;
  run.flips = 1;
  run.gravityDir = -1;
  run.flipClock = 12.4;
  run.warning = false;
  run.slot = 1;
  run.carried[STONE] = 9;
  run.message = 'Gravity flipped: mind the ceiling';
  run.messageTime = 9;

  const cx = Math.floor(world.width / 2);
  // The digger, caught in the middle of the gap, on its way up to the ceiling island.
  player.body.x = cx - 0.4;
  player.body.y = 19.8;
  player.body.vx = 0;
  player.body.vy = -9.5;
  player.body.onGround = false;
  player.body.dir = -1;
  player.body.facing = 1;

  // Sand and gravel torn off both islands, raining the other way in ragged columns.
  const rain = [
    [cx - 13, 24], [cx - 13, 20], [cx - 13, 17],
    [cx - 7, 25], [cx - 7, 22], [cx - 7, 18],
    [cx + 4, 23], [cx + 4, 19], [cx + 4, 16],
    [cx + 9, 24], [cx + 9, 21], [cx + 9, 17],
    [cx + 14, 22], [cx + 14, 18],
    [cx - 18, 23], [cx - 18, 19],
    [cx + 18, 21],
    [cx - 3, 26], [cx + 1, 12], [cx + 12, 13],
  ];
  rain.forEach(([x, y], i) => {
    if (world.get(x, y) !== 0) return;
    world.set(x, y, i % 4 === 0 ? GRAVEL : SAND);
  });
  // A few blocks still on their way, drawn as a trail behind the digger.
  for (let i = 0; i < 18; i += 1) {
    game.particles.push({
      x: cx - 9 + (i * 3) % 19 + Math.random() * 0.5,
      y: 13 + (i * 5) % 13,
      vx: 0,
      vy: -2.4,
      life: 0.55,
      max: 0.8,
      color: i % 2 ? '#ffd9a2' : '#8fe3ff',
      size: 2 + Math.random() * 2,
    });
  }
  frame(game, cx, 18);
}

function sceneBuild(game) {
  game.reset();
  const { world, player, run } = game;
  stock(game, 4, 0);
  run.mode = MODE_PLAY;
  run.slot = 2;
  run.carried[DIRT] = 6;
  run.carried[STONE] = 14;
  run.carried[SAND] = 4;
  run.placed = 118;
  run.message = 'Built across the gap: anchored blocks never fall';
  run.messageTime = 9;

  const cx = Math.floor(world.width / 2);
  const floorTop = world.topOf(cx);
  const mouth = world.undersideOf(cx);
  const deck = Math.round((floorTop + mouth) / 2);

  // Two piers, one sunk into the floor island and one hung from the ceiling island, and a deck
  // between them: a structure that only makes sense once you can build both ways up.
  build(world, cx - 17, deck, cx + 17, deck + 1, STONE);
  for (let x = cx - 15; x <= cx + 15; x += 2) world.stamp(x, deck - 1, DIRT);
  for (let i = 0; i < 3; i += 1) {
    const left = cx - 17 + i;
    build(world, left, deck, left, world.topOf(left) - 1, STONE);
    const right = cx + 15 + i;
    build(world, right, world.undersideOf(right) + 1, right, deck + 1, STONE);
  }
  // Stair flights: one climbs out of the floor island, one is hung under the ceiling island.
  for (let i = 0; i < 7; i += 1) {
    world.stamp(cx - 16 + i, deck + 2 + i, STONE);
    world.stamp(cx + 12 - i, deck - 2 - i, DIRT);
  }
  // A little hut on the deck, with a sand ledge and a gravel stack the flip will not touch.
  build(world, cx + 3, deck - 4, cx + 7, deck - 1, DIRT);
  build(world, cx + 2, deck - 5, cx + 8, deck - 5, STONE);
  build(world, cx - 12, deck - 2, cx - 8, deck - 2, SAND);
  world.stamp(cx - 10, deck - 3, GRAVEL);

  player.body.x = cx - 2;
  player.body.y = deck - 1.6;
  player.body.vx = 0;
  player.body.vy = 0;
  player.body.onGround = true;
  player.body.dir = 1;
  player.body.facing = 1;
  frame(game, cx, deck + 1);
}

function sceneWin(game) {
  game.reset();
  const { world, player, run } = game;
  stock(game, 6, 0);
  run.beaconReady = true;
  const cx = Math.floor(world.width / 2) + 3;
  const y = world.topOf(cx) - 1;
  world.stamp(cx, y, BEACON);
  run.beaconPlaced = true;
  run.beacon = { x: cx, y };
  run.score += 500;
  run.placed = 32;
  run.dug = 96;
  run.mode = MODE_WON;
  run.time = 268;
  run.flips = 13;
  run.gravityDir = 1;
  run.slot = 4;

  player.body.x = cx - 2.4;
  player.body.y = world.topOf(cx - 2) - 1.6;
  player.body.vx = 0;
  player.body.vy = 0;
  player.body.onGround = true;
  player.body.dir = 1;
  player.body.facing = 1;
  frame(game, cx, world.topOf(cx) - 4);
}

/**
 * Stage the named scene (title, flip, build or win; any other name stages the title) and return the
 * best score the screen shows.
 */
export function stageShot(name, game) {
  if (name === 'flip') sceneFlip(game);
  else if (name === 'build') sceneBuild(game);
  else if (name === 'win') sceneWin(game);
  else sceneTitle(game);
  return 0;
}
