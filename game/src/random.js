// FROZEN LIGHTHOUSE GP — random.js
// A tiny seeded generator: the same seed always deals the same snowfall,
// the same skid-mark fade, the same AI wobble. ?seed=N pins a run so a
// screenshot can be re-taken exactly.
export function createRandom(seed) {
  let s = (seed >>> 0) || 0x9e3779b9;
  return {
    next() {
      // mulberry32 — small, fast, good enough for weather and wobble.
      s = (s + 0x6d2b79f5) | 0;
      let t = Math.imul(s ^ (s >>> 15), 1 | s);
      t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
      return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
    },
    range(min, max) {
      return min + this.next() * (max - min);
    },
    pick(list) {
      return list[Math.floor(this.next() * list.length)];
    },
  };
}
