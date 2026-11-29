// Every tuning number of Upfall Quarry in one place: the two islands' size and depth, the block
// palette, the six gem tiers, the digger's body, the flip clock and the sky phases that follow it.
// Tiles are the unit of length; seconds are the unit of time.

/** The fixed simulation step, in seconds. */
export const STEP = 1 / 60;
/** The drawing surface, in pixels; the canvas is scaled to fit the window. */
export const VIEW = { width: 1280, height: 720 };
/** One tile on screen, in pixels. */
export const TILE = 32;
/**
 * The world in tiles. A ceiling island hangs from the top rows and a floor island stands on the
 * bottom rows, with open air between them: the fall the flip turns into a climb.
 */
export const WORLD = { width: 96, height: 40, floor: 27, ceiling: 9, margin: 6 };
/** How long one gravity phase lasts, and how long before a flip the warning shimmer starts. */
export const FLIP_EVERY = 20;
export const FLIP_WARNING = 3;
/** How many hearts a run has. */
export const HEARTS = 3;
/** Every this many seconds each loose block falls one tile toward the current down. */
export const FALL_EVERY = 0.09;

export const AIR = 0;
export const GRASS = 1;
export const DIRT = 2;
export const STONE = 3;
export const DEEPSLATE = 4;
export const SAND = 5;
export const GRAVEL = 6;
export const BEDROCK = 7;
export const GEM_QUARTZ = 8;
export const GEM_AMBER = 9;
export const GEM_EMERALD = 10;
export const GEM_AMETHYST = 11;
export const GEM_COBALT = 12;
export const GEM_VOID = 13;
export const SHARD = 14;
export const BEACON = 15;

/**
 * Each block kind: its name, its colour and the lighter edge that gives it grain, whether it stops
 * the digger, and whether it is loose (falls toward the current down when nothing holds it).
 */
export const BLOCKS = [
  { name: 'Air', color: null, edge: null, solid: false, loose: false },
  { name: 'Moss', color: '#4c8f43', edge: '#6bb85a', solid: true, loose: false },
  { name: 'Dirt', color: '#7d5433', edge: '#96673f', solid: true, loose: false },
  { name: 'Stone', color: '#6f737d', edge: '#8a8f99', solid: true, loose: false },
  { name: 'Deepslate', color: '#3c3f4c', edge: '#555a6b', solid: true, loose: false },
  { name: 'Sand', color: '#d9c178', edge: '#eddba0', solid: true, loose: true },
  { name: 'Gravel', color: '#8d8b8f', edge: '#a9a7ab', solid: true, loose: true },
  { name: 'Bedrock', color: '#22242c', edge: '#33363f', solid: true, loose: false },
  { name: 'Quartz', color: '#eaf2fb', edge: '#b9cfe6', solid: true, loose: false },
  { name: 'Amber', color: '#f7b23c', edge: '#b06f12', solid: true, loose: false },
  { name: 'Emerald', color: '#3fdc86', edge: '#137a45', solid: true, loose: false },
  { name: 'Amethyst', color: '#ab7bf5', edge: '#5b2e9e', solid: true, loose: false },
  { name: 'Cobalt', color: '#3f86f7', edge: '#123f8f', solid: true, loose: false },
  { name: 'Void Opal', color: '#ff5ec4', edge: '#7d1552', solid: true, loose: false },
  { name: 'Flip Shard', color: '#79e8d0', edge: '#2a8d7c', solid: true, loose: false },
  { name: 'Beacon', color: '#ffe9a8', edge: '#f0a93c', solid: true, loose: false },
];

/** The six gems, common to rare, each with its own colour, sparkle and point value. */
export const GEM_TIERS = [
  { id: GEM_QUARTZ, name: 'Quartz', color: '#eaf2fb', rim: '#b9cfe6', sparkle: '#ffffff', points: 10 },
  { id: GEM_AMBER, name: 'Amber', color: '#f7b23c', rim: '#b06f12', sparkle: '#ffe6a8', points: 25 },
  { id: GEM_EMERALD, name: 'Emerald', color: '#3fdc86', rim: '#137a45', sparkle: '#c8ffe2', points: 45 },
  { id: GEM_AMETHYST, name: 'Amethyst', color: '#ab7bf5', rim: '#5b2e9e', sparkle: '#eadcff', points: 70 },
  { id: GEM_COBALT, name: 'Cobalt', color: '#3f86f7', rim: '#123f8f', sparkle: '#cfe4ff', points: 105 },
  { id: GEM_VOID, name: 'Void Opal', color: '#ff5ec4', rim: '#7d1552', sparkle: '#ffe1f5', points: 160 },
];

/** The blocks the player carries and places, in hotbar order (keys 1 to 4). */
export const HOTBAR = [DIRT, STONE, SAND, GRAVEL];

/** The digger: a box that walks, jumps and falls along whichever way is down. */
export const PLAYER = { width: 0.8, height: 1.6, speed: 5.6, jump: 11, gravity: 30, reach: 5.2, maxFall: 27, step: 1 };

/** The sky follows the flips: day, dusk, night, dawn, and round again. */
export const SKY_PHASES = [
  { name: 'Day', top: '#6fbdea', bottom: '#cfe9f7', tint: 'rgba(255,244,206,0.05)', stars: 0 },
  { name: 'Dusk', top: '#e2804a', bottom: '#4e3768', tint: 'rgba(255,146,74,0.1)', stars: 0.2 },
  { name: 'Night', top: '#080d24', bottom: '#1d2752', tint: 'rgba(52,74,164,0.22)', stars: 1 },
  { name: 'Dawn', top: '#4a78bb', bottom: '#f3c58f', tint: 'rgba(255,198,142,0.1)', stars: 0.12 },
];

export const BEST_KEY = 'upfall-quarry-best';
