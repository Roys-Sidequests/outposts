// Every finished match, remembered on the phone, and the numbers on the stats screen.
import { MODES } from './config.js';
import { dayNumber } from './daily.js';

const KEY = 'outposts.history';
const LEVELS = ['easy', 'normal', 'hard'];

/** Stored as short lists to save room: [map, difficulty, mode, rivals, won, seconds, day of a daily challenge or 0]. */
export function readHistory(text) {
  let saved = null;
  try { saved = JSON.parse(text); } catch { /* start afresh */ }
  if (!Array.isArray(saved)) return [];
  return saved.filter((e) => Array.isArray(e) && typeof e[0] === 'string' && LEVELS.includes(e[1]) && Object.hasOwn(MODES, e[2]) &&
    [1, 2, 3].includes(e[3]) && [0, 1].includes(e[4]) && Number.isFinite(e[5]) && (e[6] === 0 || !Number.isNaN(dayNumber(e[6]))));
}

export const entryOf = (match, day) =>
  [match.mapId, match.difficulty, match.mode, match.players.length - 1, match.status === 'won' ? 1 : 0, Math.round(match.time * 10) / 10, day ?? 0];

/** Played, won, streaks and best times of some matches, oldest first. A best time is null until there is a win. */
export function tally(entries) {
  const sum = { played: entries.length, won: 0, streak: 0, longest: 0, best: { standard: null, extended: null } };
  for (const [, , mode, , won, time] of entries) {
    sum.streak = won ? sum.streak + 1 : 0;
    sum.longest = Math.max(sum.longest, sum.streak);
    if (!won) continue;
    sum.won++;
    sum.best[mode] = Math.min(sum.best[mode] ?? Infinity, time);
  }
  return sum;
}

/** The daily challenge: best time on `today`, and on how many days in a row it was won. Today may still be open. */
export function dailyRecord(entries, today) {
  const wins = entries.filter((e) => e[6] && e[4]);
  const days = [...new Set(wins.map((e) => dayNumber(e[6])))].sort((a, b) => a - b);
  let [run, longest] = [0, 0];
  days.forEach((d, i) => { run = d - 1 === days[i - 1] ? run + 1 : 1; longest = Math.max(longest, run); });
  const times = wins.filter((e) => e[6] === today).map((e) => e[5]);
  return { best: times.length ? Math.min(...times) : null, streak: days.length && days.at(-1) >= dayNumber(today) - 1 ? run : 0, longest };
}

let kept = null; // also counts when nothing can be stored
export function loadHistory() {
  if (!kept) {
    let text = null;
    try { text = localStorage.getItem(KEY); } catch { /* not remembered */ }
    kept = readHistory(text);
  }
  return kept;
}
export function remember(match, day) {
  const all = loadHistory();
  all.push(entryOf(match, day));
  try { localStorage.setItem(KEY, JSON.stringify(all)); } catch { /* not remembered */ }
}
