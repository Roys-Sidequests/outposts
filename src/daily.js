// The daily challenge: one match per calendar day, the same on every phone, without any internet.
import { DAILY_SEEDS } from './dailies.js';
import { MAPS } from './maps.js';
import { random } from './random.js';

// After this many days the challenges start over. It fits whole weeks and whole rounds of the first 15 maps.
export const CYCLE = 210;
const WEEK = ['hard', 'easy', 'easy', 'normal', 'normal', 'normal', 'hard']; // from Sunday to Saturday

/** The phone's own calendar day, such as '2026-03-09'. */
export const dayOf = (date) => [date.getFullYear(), date.getMonth() + 1, date.getDate()].map((n) => String(n).padStart(2, '0')).join('-');

/** Counts days, so that the next day is always one more. NaN for anything that is not a day. */
export const dayNumber = (day) => (/^\d{4}-\d\d-\d\d$/.test(day) ? Date.parse(`${day}T00:00:00Z`) / 86400000 : NaN);

/** What kind of match the n-th challenge is. Changing this changes everybody's challenges: rerun tools/dailies.js. */
export function challenge(n) {
  const dice = { seed: n * 7919 + 1 };
  const difficulty = WEEK[(n + 4) % 7]; // day 0 was a Thursday
  return {
    mapId: MAPS[(n * 4 + Math.floor(n / 15)) % 15].id,
    difficulty,
    opponents: 1 + Math.floor(random(dice) * (difficulty === 'hard' ? 2 : 3)),
    mode: random(dice) < 0.3 ? 'extended' : 'standard',
    fog: random(dice) < 0.25,
  };
}

export function dailyOf(day) {
  const n = dayNumber(day) % CYCLE;
  return { ...challenge(n), seed: DAILY_SEEDS[n] };
}
