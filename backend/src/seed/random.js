/*
 * Repeatable "random" choices for the seed, so every run builds the same
 * clinic (same people, same visits) and results are easy to compare.
 */
export function createRandom(seed = 20261229) {
  let state = seed >>> 0;
  const next = () => {
    // mulberry32
    state = (state + 0x6d2b79f5) >>> 0;
    let t = state;
    t = Math.imul(t ^ (t >>> 15), t | 1);
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
  const int = (min, max) => min + Math.floor(next() * (max - min + 1));
  return {
    next,
    int,
    /** true with the given probability (0–1). */
    chance: (probability) => next() < probability,
    pick: (list) => list[Math.floor(next() * list.length)],
    /** n different items from the list. */
    sample: (list, n) => {
      const copy = [...list];
      for (let i = copy.length - 1; i > 0; i -= 1) {
        const j = Math.floor(next() * (i + 1));
        [copy[i], copy[j]] = [copy[j], copy[i]];
      }
      return copy.slice(0, n);
    },
    /** A number around `mean`, spread by `spread`, rounded to `digits`. */
    around: (mean, spread, digits = 0) => Number((mean + (next() * 2 - 1) * spread).toFixed(digits)),
  };
}
