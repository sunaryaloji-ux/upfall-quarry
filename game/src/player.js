// The digger: a box that walks, jumps and falls through the block grid along whichever way is down.
// Collision is resolved one axis at a time, and the same code serves both orientations, so a body
// standing on the floor island and one hanging from the ceiling island use one set of rules.
import { PLAYER } from './config.js';

export function createPlayer(world) {
  const body = {
    x: 0, y: 0, vx: 0, vy: 0,
    onGround: false, facing: 1, dir: 1, walkPhase: 0, justJumped: false,
  };

  function blocked(x, y) {
    const x0 = Math.floor(x);
    const x1 = Math.floor(x + PLAYER.width - 1e-4);
    const y0 = Math.floor(y);
    const y1 = Math.floor(y + PLAYER.height - 1e-4);
    for (let cy = y0; cy <= y1; cy += 1) {
      for (let cx = x0; cx <= x1; cx += 1) if (world.solid(cx, cy)) return true;
    }
    return false;
  }

  /** Set the body down on the island that is down right now: the floor's top or the ceiling's mouth. */
  function spawn(x, dir) {
    body.x = x + 0.5 - PLAYER.width / 2;
    body.vx = 0;
    body.vy = 0;
    body.dir = dir;
    body.onGround = true;
    if (dir > 0) body.y = world.topOf(x) - PLAYER.height - 0.001;
    else body.y = world.undersideOf(x) + 1 + 0.001;
  }

  /** Advance one step; returns true while the body is still inside the world's rectangle. */
  function update(dt, dir, move, jump) {
    body.dir = dir;
    body.vx = move * PLAYER.speed;
    body.justJumped = false;
    if (move !== 0) body.facing = move;
    body.walkPhase = move !== 0 && body.onGround ? body.walkPhase + dt * 9 : 0;

    if (jump && body.onGround) {
      body.vy = -dir * PLAYER.jump;
      body.onGround = false;
      body.justJumped = true;
    }
    body.vy += dir * PLAYER.gravity * dt;
    body.vy = Math.max(-PLAYER.maxFall, Math.min(PLAYER.maxFall, body.vy));

    const nx = body.x + body.vx * dt;
    if (!blocked(nx, body.y)) body.x = nx;
    else if (body.onGround && !blocked(nx, body.y - dir * PLAYER.step) && !blocked(body.x, body.y - dir * PLAYER.step)) {
      // A one-block step up (or down, when the ceiling is the ground): walk onto it instead of stopping.
      body.y -= dir * PLAYER.step;
      body.x = nx;
    } else body.vx = 0;

    const ny = body.y + body.vy * dt;
    body.onGround = false;
    if (!blocked(body.x, ny)) {
      body.y = ny;
    } else {
      if (body.vy > 0) body.y = Math.floor(ny + PLAYER.height) - PLAYER.height - 0.001;
      else if (body.vy < 0) body.y = Math.floor(ny) + 1 + 0.001;
      body.onGround = body.vy * dir > 0;
      body.vy = 0;
    }

    // A block that fell or was built into the body: give it room along the way down.
    for (let i = 0; i < 4 && blocked(body.x, body.y); i += 1) body.y -= dir * 0.35;

    return body.x + PLAYER.width > 0 && body.x < world.width && body.y + PLAYER.height > 0 && body.y < world.height;
  }

  /** Whether a cell is within arm's reach of the body's middle. */
  function reaches(cx, cy) {
    const mx = body.x + PLAYER.width / 2;
    const my = body.y + PLAYER.height / 2;
    return Math.hypot(cx + 0.5 - mx, cy + 0.5 - my) <= PLAYER.reach;
  }

  /** Whether a cell overlaps the body (no building a block inside yourself). */
  function overlaps(cx, cy) {
    return cx + 1 > body.x && cx < body.x + PLAYER.width && cy + 1 > body.y && cy < body.y + PLAYER.height;
  }

  function center() {
    return { x: body.x + PLAYER.width / 2, y: body.y + PLAYER.height / 2 };
  }

  return { body, spawn, update, reaches, overlaps, center, blocked };
}
