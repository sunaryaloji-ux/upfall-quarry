// A small seeded random number generator (xorshift32): the same seed always lays out the same two
// islands, which is what makes a screenshot scene repeatable between runs.

export function createRandom(seed) {
  let state = (seed >>> 0) || 0x1f123bb5;

  function next() {
    state ^= state << 13;
    state >>>= 0;
    state ^= state >>> 17;
    state ^= state << 5;
    state >>>= 0;
    return state / 4294967296;
  }

  /** A whole number in [0, n). */
  next.int = (n) => Math.floor(next() * n);
  /** A whole number in [lo, hi]. */
  next.between = (lo, hi) => lo + Math.floor(next() * (hi - lo + 1));
  return next;
}
