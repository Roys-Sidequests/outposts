// Measures candidate levels for the ladder: how often, and how fast, does a decent stand-in player win?
// Usage: node tools/ladder.js [part] [parts] [tries] [check]   prints one JSON line per level.
// With 'check' it measures the current ladder instead of trying out new levels.
// Pick from the results by hand (or script) and write the chosen ones to src/ladder.js.
import { AI_LEVELS } from '../src/config.js';
import { LADDER } from '../src/ladder.js';
import { MAPS } from '../src/maps.js';
import { advance, newMatch } from '../src/match.js';

const [part = 0, parts = 1, tries = 12] = process.argv.slice(2).map(Number);
AI_LEVELS.standin = { ...AI_LEVELS.normal, think: [1.3, 2.3], defend: 0.8, margin: 2, pickFrom: 1, turn: 0.8, supply: true };

// Without src/ladder.js levels to check, try a wide range of them.
const candidates = process.argv[5] === 'check' ? LADDER : [];
if (!candidates.length) {
  for (const mode of ['standard', 'extended']) for (const difficulty of ['easy', 'normal', 'hard']) for (const opponents of [1, 2, 3]) {
    for (const { id: mapId } of MAPS) for (const n of [1, 2]) candidates.push({ mapId, mode, difficulty, opponents, seed: 100 * n + candidates.length });
  }
}
for (const [i, level] of candidates.entries()) {
  if (i % parts !== part) continue;
  const times = [];
  for (let t = 0; t < tries; t++) {
    const match = newMatch({ ...level, boost: 'nolimit' });
    match.seed += t * 7919; // the same level, but everybody's dice fall differently
    match.players[0].level = 'standin';
    while (match.status === 'playing' && match.time < 1200) advance(match, 1 / 20);
    if (match.status === 'won') times.push(Math.round(match.time));
  }
  console.log(JSON.stringify({ ...level, wins: times.length / tries, times: times.sort((a, b) => a - b) }));
}
