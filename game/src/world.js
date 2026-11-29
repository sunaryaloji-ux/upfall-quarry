// The block grid and the two islands: generation from a seed (a ragged ceiling island hanging from
// the top, a floor island standing on bedrock, sand and gravel pockets, flip shards and the six gems
// buried by depth), cell reads and writes, digging and placing, and the twist at its core: a loose
// block with nothing holding it falls one tile toward whichever way is down right now.
import {
  AIR, BEDROCK, BLOCKS, DEEPSLATE, DIRT, FALL_EVERY, GEM_TIERS, GRASS, GRAVEL, SAND, SHARD, STONE, WORLD,
} from './config.js';

/** How many flip shards a world hides, and how many loose pockets each island gets. */
const SHARDS = 3;

export function createWorld(random) {
  const w = WORLD.width;
  const h = WORLD.height;
  const cells = new Uint8Array(w * h);
  const anchored = new Uint8Array(w * h);
  const state = {
    cells,
    anchored,
    surface: new Int16Array(w),
    mouth: new Int16Array(w),
    gems: [],
    shards: [],
    fallClock: 0,
  };

  const index = (x, y) => y * w + x;
  const inside = (x, y) => x >= 0 && y >= 0 && x < w && y < h;
  const get = (x, y) => (inside(x, y) ? cells[index(x, y)] : AIR);
  const anchoredAt = (x, y) => inside(x, y) && anchored[index(x, y)] === 1;

  function set(x, y, id, held = false) {
    if (!inside(x, y)) return;
    cells[index(x, y)] = id;
    anchored[index(x, y)] = held ? 1 : 0;
  }

  const solid = (x, y) => BLOCKS[get(x, y)].solid;
  const loose = (x, y) => BLOCKS[get(x, y)].loose;

  /** Fill a small blob of `id` where the cells are already `only` (stone, say), leaving air alone. */
  function blob(cx, cy, rx, ry, id, only) {
    for (let dy = -ry; dy <= ry; dy += 1) {
      for (let dx = -rx; dx <= rx; dx += 1) {
        if (dx * dx * ry * ry + dy * dy * rx * rx > rx * rx * ry * ry) continue;
        if (only.includes(get(cx + dx, cy + dy))) set(cx + dx, cy + dy, id);
      }
    }
  }

  function generate() {
    cells.fill(AIR);
    anchored.fill(0);
    state.gems.length = 0;
    state.shards.length = 0;
    state.fallClock = 0;

    const leftEnd = 5 + random.int(3);
    const rightEnd = w - 6 - random.int(3);

    // The ceiling island: solid from row 0 down to a ragged mouth, its ends tapering away.
    let mouth = WORLD.ceiling;
    for (let x = 0; x < w; x += 1) {
      if (x < leftEnd || x > rightEnd) {
        state.mouth[x] = -1;
        continue;
      }
      const edge = Math.min(x - leftEnd, rightEnd - x);
      mouth += Math.round((random() - 0.5) * 1.7);
      mouth = Math.max(WORLD.ceiling - 2, Math.min(WORLD.ceiling + 3, mouth));
      const m = Math.max(4, Math.min(h - 2, mouth + (edge < 3 ? 3 - edge : 0)));
      state.mouth[x] = m;
      for (let y = 0; y <= m; y += 1) {
        const depth = m - y;
        const id = y === 0 ? BEDROCK : depth === 0 ? GRASS : depth <= 4 ? DIRT : depth <= 8 ? STONE : DEEPSLATE;
        set(x, y, id);
      }
    }

    // The floor island: a ragged surface over dirt, stone and deepslate, on a bedrock bottom.
    let surface = WORLD.floor;
    for (let x = 0; x < w; x += 1) {
      if (x < leftEnd || x > rightEnd) {
        state.surface[x] = -1;
        continue;
      }
      const edge = Math.min(x - leftEnd, rightEnd - x);
      surface += Math.round((random() - 0.5) * 1.9);
      surface = Math.max(WORLD.floor - 2, Math.min(WORLD.floor + 2, surface));
      const s = Math.max(18, Math.min(h - 8, surface + (edge < 3 ? (3 - edge) * 2 : 0)));
      state.surface[x] = s;
      for (let y = s; y < h; y += 1) {
        const depth = y - s;
        const id = y === h - 1 ? BEDROCK : depth === 0 ? GRASS : depth <= 3 ? DIRT : depth <= 9 ? STONE : DEEPSLATE;
        set(x, y, id);
      }
    }

    // Loose pockets: sand and gravel in both islands, close enough to the mouths to spill.
    for (let pocket = 0; pocket < 11; pocket += 1) {
      const cx = leftEnd + 3 + random.int(Math.max(1, rightEnd - leftEnd - 6));
      const floor = state.surface[cx] >= 0 && random() < 0.58;
      const deep = 2 + random.int(7);
      const cy = floor ? state.surface[cx] + deep : state.mouth[cx] - deep;
      blob(cx, cy, 1 + random.int(2), 1, random() < 0.55 ? SAND : GRAVEL, [STONE, DEEPSLATE, DIRT]);
    }

    // The flip shards: a rare deep ore, buried as deep as the island at that column allows.
    for (let shard = 0; shard < SHARDS; shard += 1) {
      const cx = leftEnd + 4 + random.int(Math.max(1, rightEnd - leftEnd - 8));
      const up = random() < 0.5;
      const room = up ? state.mouth[cx] - 2 : h - 3 - state.surface[cx];
      const depth = Math.max(2, Math.min(8, Math.round(room * 0.8)) + random.int(2) - 1);
      const cy = up ? state.mouth[cx] - depth : state.surface[cx] + depth;
      if (!inside(cx, cy)) continue;
      set(cx, cy, SHARD);
      state.shards.push({ x: cx, y: cy });
    }

    // The six gems, common to rare, laid in by depth: Quartz shallow, Void Opal deepest. Each one's
    // depth is a share of the room its island has at that column, so all six always find a home.
    const plan = [
      { tier: 0, ceiling: true, share: 0.45 },
      { tier: 1, ceiling: false, share: 0.4 },
      { tier: 2, ceiling: true, share: 0.75 },
      { tier: 3, ceiling: false, share: 0.7 },
      { tier: 4, ceiling: true, share: 1 },
      { tier: 5, ceiling: false, share: 1 },
    ];
    const span = Math.max(4, rightEnd - leftEnd - 6);
    plan.forEach((slot, i) => {
      const base = leftEnd + 3 + Math.round((span * (i + 0.5)) / plan.length);
      const cx = Math.max(leftEnd + 1, Math.min(rightEnd - 1, base + random.int(5) - 2));
      const room = slot.ceiling ? state.mouth[cx] - 2 : h - 3 - state.surface[cx];
      const depth = Math.max(2, Math.round(room * slot.share));
      const cy = slot.ceiling ? state.mouth[cx] - depth : state.surface[cx] + depth;
      set(cx, cy, GEM_TIERS[slot.tier].id);
      state.gems.push({ x: cx, y: cy, tier: slot.tier });
    });
  }

  /** Dig the cell; returns the block that was there (moss digs out as dirt), or AIR if nothing was dug. */
  function dig(x, y) {
    const id = get(x, y);
    if (!inside(x, y) || id === AIR || id === BEDROCK || !BLOCKS[id].solid) return AIR;
    set(x, y, AIR);
    return id === GRASS ? DIRT : id;
  }

  /** Place a block in an empty cell of the world; what the player builds stays anchored for good. */
  function place(x, y, id) {
    if (!inside(x, y) || get(x, y) !== AIR) return false;
    set(x, y, id, true);
    return true;
  }

  /**
   * The twist. Every loose block with nothing holding it falls one tile toward `dir` (1 down, -1 up).
   * Anchored cells never move, so what the player builds outlives every flip.
   */
  function settle(dt, dir) {
    state.fallClock += dt;
    if (state.fallClock < FALL_EVERY) return 0;
    state.fallClock -= FALL_EVERY;
    let fell = 0;
    if (dir > 0) {
      for (let y = h - 2; y >= 0; y -= 1) {
        for (let x = 0; x < w; x += 1) {
          if (!loose(x, y) || anchoredAt(x, y)) continue;
          if (get(x, y + 1) !== AIR) continue;
          set(x, y + 1, get(x, y));
          set(x, y, AIR);
          fell += 1;
        }
      }
    } else {
      for (let y = 1; y < h; y += 1) {
        for (let x = 0; x < w; x += 1) {
          if (!loose(x, y) || anchoredAt(x, y)) continue;
          if (get(x, y - 1) !== AIR) continue;
          set(x, y - 1, get(x, y));
          set(x, y, AIR);
          fell += 1;
        }
      }
    }
    return fell;
  }

  /** The row a floor column's surface sits on: the first air row above its solid stack (h if none). */
  function topOf(x) {
    for (let y = h - 1; y >= 0; y -= 1) if (!solid(x, y)) return y + 1;
    return h;
  }

  /** The lowest solid cell of a ceiling-island column (-1 when the column is all air). */
  function undersideOf(x) {
    let last = -1;
    for (let y = 0; y < h; y += 1) {
      if (!solid(x, y)) break;
      last = y;
    }
    return last;
  }

  /** A block of `id` dropped at a cell, for staging a screenshot scene. */
  function stamp(x, y, id) {
    set(x, y, id, true);
  }

  generate();
  return {
    state,
    width: w,
    height: h,
    get,
    set,
    stamp,
    solid,
    loose,
    anchoredAt,
    dig,
    place,
    settle,
    topOf,
    undersideOf,
    generate,
  };
}
