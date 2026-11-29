// The rules of a run: the two islands and the digger, the flip clock that turns gravity over, the
// blocks carried, the six gems, the hearts, the Beacon, and how a run ends. One step moves the flip
// clock on, settles the loose blocks toward the current down, advances the body and does the dig or
// place the mouse asked for.
import {
  AIR, BEACON, BLOCKS, DEEPSLATE, DIRT, FLIP_EVERY, FLIP_WARNING, GEM_TIERS, GRAVEL, HEARTS, HOTBAR,
  SAND, SHARD, STONE, TILE, VIEW,
} from './config.js';
import { createWorld } from './world.js';
import { createPlayer } from './player.js';

export const MODE_TITLE = 'title';
export const MODE_PLAY = 'play';
export const MODE_PAUSED = 'paused';
export const MODE_WON = 'won';
export const MODE_LOST = 'lost';

const BEACON_SLOT = HOTBAR.length;
const MAX_PARTICLES = 260;

export function createGame(random, audio) {
  const world = createWorld(random);
  const player = createPlayer(world);
  const camera = { x: 0, y: 0, locked: false };
  const particles = [];

  const run = {
    mode: MODE_TITLE,
    time: 0,
    hearts: HEARTS,
    gems: 0,
    gemTaken: [false, false, false, false, false, false],
    score: 0,
    shards: 0,
    flips: 0,
    gravityDir: 1,
    flipClock: FLIP_EVERY,
    warnTick: -1,
    warning: false,
    shake: 0,
    flash: 0,
    slot: 0,
    carried: { [DIRT]: 14, [STONE]: 0, [SAND]: 8, [GRAVEL]: 3 },
    placed: 0,
    dug: 0,
    message: '',
    messageTime: 0,
    beaconReady: false,
    beaconPlaced: false,
    beacon: { x: -1, y: -1 },
    invuln: 0,
    digCooldown: 0,
    placeCooldown: 0,
    muted: false,
  };

  function say(text, seconds = 2.6) {
    run.message = text;
    run.messageTime = seconds;
  }

  function reset() {
    world.generate();
    player.spawn(Math.floor(world.width / 2), 1);
    Object.assign(run, {
      time: 0,
      hearts: HEARTS,
      gems: 0,
      gemTaken: [false, false, false, false, false, false],
      score: 0,
      shards: 0,
      flips: 0,
      gravityDir: 1,
      flipClock: FLIP_EVERY,
      warnTick: -1,
      warning: false,
      shake: 0,
      flash: 0,
      slot: 0,
      carried: { [DIRT]: 14, [STONE]: 0, [SAND]: 8, [GRAVEL]: 3 },
      placed: 0,
      dug: 0,
      message: '',
      messageTime: 0,
      beaconReady: false,
      beaconPlaced: false,
      beacon: { x: -1, y: -1 },
      invuln: 0,
      digCooldown: 0,
      placeCooldown: 0,
    });
    particles.length = 0;
    camera.locked = false;
    snapCamera();
    placeStockPiles();
  }

  /** A few loose blocks on both islands, so the first flip has something to rain. */
  function placeStockPiles() {
    for (let i = 0; i < 5; i += 1) {
      const x = 14 + i * 15;
      if (world.state.surface[x] >= 0) world.set(x, world.state.surface[x] - 2, i % 2 ? SAND : GRAVEL);
      if (world.state.mouth[x] >= 0) world.set(x + 6, world.state.mouth[x] + 2, i % 2 ? GRAVEL : SAND);
    }
  }

  /** Center the camera on the digger at once, as a fresh run does. */
  function snapCamera() {
    const b = player.body;
    camera.x = (b.x + 0.4) * TILE - VIEW.width / 2;
    camera.y = (b.y + 0.8) * TILE - VIEW.height / 2;
    clampCamera();
  }

  function clampCamera() {
    camera.x = Math.max(0, Math.min(world.width * TILE - VIEW.width, camera.x));
    camera.y = Math.max(0, Math.min(world.height * TILE - VIEW.height, camera.y));
  }

  /** Ease the camera toward the digger, kept inside the world. */
  function followCamera(dt) {
    if (camera.locked) return;
    const b = player.body;
    const k = 1 - Math.exp(-9 * dt);
    camera.x += ((b.x + 0.4) * TILE - VIEW.width / 2 - camera.x) * k;
    camera.y += ((b.y + 0.8) * TILE - VIEW.height / 2 - camera.y) * k;
    clampCamera();
  }

  /** The cell under a point of the screen. */
  function cellAt(px, py) {
    return { x: Math.floor((px + camera.x) / TILE), y: Math.floor((py + camera.y) / TILE) };
  }

  function burst(x, y, color, count, power = 42) {
    for (let i = 0; i < count && particles.length < MAX_PARTICLES; i += 1) {
      const angle = Math.random() * Math.PI * 2;
      const speed = power * (0.35 + Math.random() * 0.85);
      particles.push({
        x: x + Math.random(),
        y: y + Math.random(),
        vx: Math.cos(angle) * speed / TILE,
        vy: Math.sin(angle) * speed / TILE,
        life: 0.35 + Math.random() * 0.5,
        max: 0.85,
        color,
        size: 1 + Math.random() * 2.5,
      });
    }
  }

  /** Turn gravity over: everything loose, the digger included, changes which way it falls. */
  function flip(early) {
    run.gravityDir *= -1;
    run.flips += 1;
    run.flipClock = FLIP_EVERY;
    run.warnTick = -1;
    run.warning = false;
    run.shake = 0.65;
    audio.play('flip');
    say(early ? 'Flip Shard spent: gravity reversed early' : 'Gravity flipped: mind the ceiling', 3);
    for (let i = 0; i < 26; i += 1) {
      burst(20 + Math.random() * (world.width - 40), 12 + Math.random() * 20, run.gravityDir > 0 ? '#9fd8ff' : '#ffd7a3', 1, 60);
    }
  }

  /** The column nearest the middle that has island of the given side to stand on. */
  function safeColumn(dir) {
    const mid = Math.floor(world.width / 2);
    for (let i = 0; i < 34; i += 1) {
      const x = mid + (i % 2 === 0 ? i : -i);
      if (x < 2 || x >= world.width - 2) continue;
      if (dir > 0 ? world.state.surface[x] >= 0 : world.state.mouth[x] >= 0) return x;
    }
    return mid;
  }

  /** Lose a heart to the void, then drop back onto whichever island is down right now. */
  function fall() {
    run.hearts -= 1;
    run.shake = 0.8;
    run.flash = 0.55;
    audio.play('hurt');
    if (run.hearts <= 0) {
      run.hearts = 0;
      run.mode = MODE_LOST;
      say('Out of hearts', 999);
      return;
    }
    player.spawn(safeColumn(run.gravityDir), run.gravityDir);
    run.invuln = 2;
    snapCamera();
    say(`Off the edge: ${run.hearts} ${run.hearts === 1 ? 'heart' : 'hearts'} left`, 3);
  }

  function digAt(cx, cy) {
    if (!player.reaches(cx, cy)) return false;
    const id = world.dig(cx, cy);
    if (id === AIR) return false;
    run.dug += 1;
    burst(cx, cy, BLOCKS[id].color ?? '#ffffff', 7);
    const tier = GEM_TIERS.findIndex((gem) => gem.id === id);
    if (tier >= 0) {
      if (!run.gemTaken[tier]) {
        run.gemTaken[tier] = true;
        run.gems += 1;
        run.score += GEM_TIERS[tier].points;
      }
      audio.play('gem');
      burst(cx, cy, GEM_TIERS[tier].sparkle, 16, 90);
      say(`${GEM_TIERS[tier].name}  +${GEM_TIERS[tier].points}`, 2.4);
      if (run.gems === 6) {
        run.beaconReady = true;
        say('All six gems: the Beacon Core is ready. Press 5, then place it on an island', 5);
        audio.play('beacon');
      }
    } else if (id === SHARD) {
      run.shards += 1;
      audio.play('shard');
      burst(cx, cy, BLOCKS[SHARD].edge, 14, 80);
      say('Flip Shard: press F to flip gravity early', 3.4);
    } else {
      const carried = id === DEEPSLATE ? STONE : id;
      if (carried in run.carried) run.carried[carried] += 1;
      audio.play('dig');
    }
    return true;
  }

  function placeAt(cx, cy) {
    if (!player.reaches(cx, cy) || player.overlaps(cx, cy)) return false;
    if (run.slot === BEACON_SLOT) {
      if (!run.beaconReady || run.beaconPlaced) return false;
      if (!world.solid(cx, cy + run.gravityDir)) return false;
      if (!world.place(cx, cy, BEACON)) return false;
      run.beaconPlaced = true;
      run.beacon = { x: cx, y: cy };
      run.score += 500;
      run.mode = MODE_WON;
      run.shake = 0.5;
      audio.play('win');
      burst(cx, cy, '#ffe9a8', 40, 120);
      return true;
    }
    const id = HOTBAR[run.slot];
    if (!id || (run.carried[id] ?? 0) <= 0) return false;
    if (!world.place(cx, cy, id)) return false;
    run.carried[id] -= 1;
    run.placed += 1;
    audio.play('place');
    burst(cx, cy, BLOCKS[id].color, 4, 26);
    return true;
  }

  /** Pick a hotbar slot, clamped to the two islands' rule: the Beacon Core only once all gems are in. */
  function chooseSlot(index) {
    if (index < 0) return;
    if (index === BEACON_SLOT && !run.beaconReady) {
      say('The Beacon Core needs all six gems', 2);
      return;
    }
    run.slot = Math.min(index, BEACON_SLOT);
  }

  function step(dt, controls) {
    if (run.mode !== MODE_PLAY) return;
    run.time += dt;
    run.messageTime = Math.max(0, run.messageTime - dt);
    run.shake = Math.max(0, run.shake - dt * 2.2);
    run.flash = Math.max(0, run.flash - dt * 1.6);
    run.invuln = Math.max(0, run.invuln - dt);
    run.digCooldown = Math.max(0, run.digCooldown - dt);
    run.placeCooldown = Math.max(0, run.placeCooldown - dt);

    run.flipClock -= dt;
    if (run.flipClock <= FLIP_WARNING) {
      run.warning = true;
      const tick = Math.max(1, Math.ceil(run.flipClock));
      if (tick !== run.warnTick) {
        run.warnTick = tick;
        audio.play('warn');
      }
    }
    if (run.flipClock <= 0) flip(false);

    world.settle(dt, run.gravityDir);

    const inside = player.update(dt, run.gravityDir, controls.move, controls.jump);
    if (!inside) fall();

    for (let i = particles.length - 1; i >= 0; i -= 1) {
      const p = particles[i];
      p.x += p.vx * dt;
      p.y += p.vy * dt;
      p.vy += (run.gravityDir * 12 * dt) / TILE * 0.35;
      p.life -= dt;
      if (p.life <= 0) particles.splice(i, 1);
    }

    if (controls.slot >= 0) chooseSlot(controls.slot);

    const cell = cellAt(controls.mouse.x, controls.mouse.y);
    if (controls.dig && run.digCooldown <= 0) {
      const dug = digAt(cell.x, cell.y);
      run.digCooldown = dug ? 0.15 : 0.06;
    }
    if (controls.place && run.placeCooldown <= 0) {
      const built = placeAt(cell.x, cell.y);
      run.placeCooldown = built ? 0.12 : 0.06;
    }

    followCamera(dt);
  }

  reset();
  return {
    world,
    player,
    run,
    camera,
    particles,
    reset,
    step,
    flip,
    digAt,
    placeAt,
    cellAt,
    chooseSlot,
    say,
    burst,
    snapCamera,
    followCamera,
    BEACON_SLOT,
  };
}
