// Stars earned on the ladder, remembered on the phone. Levels are counted from 1.
import { LADDER, SETS } from './ladder.js';

const KEY = 'outposts.ladder';

export const starsFor = (level, time) => {
  const [three, two] = LADDER[level - 1].stars;
  return time <= three ? 3 : time <= two ? 2 : 1;
};

/** Best stars per level: a list as long as the ladder, 0 for not won yet. Anything odd counts as 0. */
export function readStars(text) {
  let saved = null;
  try { saved = JSON.parse(text); } catch { /* start afresh */ }
  return LADDER.map((_, i) => ([1, 2, 3].includes(saved?.[i]) ? saved[i] : 0));
}

/** The first level of a set is open, and every one whose predecessor was won. */
export const isOpen = (stars, level) => SETS.some(([first]) => level === first) || stars[level - 2] > 0;

/** Which set a level belongs to. */
export const setOf = (level) => SETS.findIndex(([first, last]) => level >= first && level <= last);

/** The level to play next in a set: the first one not won yet, or the last one when all are won. */
export function nextLevel(stars, set = 0) {
  const [first, last] = SETS[set];
  for (let level = first; level < last; level++) if (!stars[level - 1]) return level;
  return last;
}

let kept = null; // also counts when nothing can be stored
export function loadStars() {
  if (!kept) {
    let text = null;
    try { text = localStorage.getItem(KEY); } catch { /* not remembered */ }
    kept = readStars(text);
  }
  return kept;
}

/** Note a win. Returns the stars it earned; a better earlier result is kept. */
export function recordWin(level, time) {
  const stars = starsFor(level, time);
  const all = loadStars();
  all[level - 1] = Math.max(all[level - 1], stars);
  try { localStorage.setItem(KEY, JSON.stringify(all)); } catch { /* not remembered */ }
  return stars;
}
