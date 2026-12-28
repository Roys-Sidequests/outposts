// Small seeded generator. The seed lives in the match state, so a saved match carries on identically.
export function random(holder) {
  holder.seed = (holder.seed + 0x6d2b79f5) | 0;
  let t = holder.seed;
  t = Math.imul(t ^ (t >>> 15), t | 1);
  t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
  return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
}
export const between = (h, lo, hi) => lo + random(h) * (hi - lo);
export const intBetween = (h, lo, hi) => Math.floor(between(h, lo, hi + 1));
