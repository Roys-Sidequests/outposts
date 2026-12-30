// Finds a fair setup for every daily challenge: one that a decent stand-in player can win.
// Usage: node tools/dailies.js [part] [parts]   prints "number seed wins" per challenge; tools/dailies.js write FILE... stores them.
import { readFileSync, writeFileSync } from 'node:fs';
import { AI_LEVELS } from '../src/config.js';
import { challenge, CYCLE } from '../src/daily.js';
import { advance, newMatch } from '../src/match.js';

if (process.argv[2] === 'write') {
  const seeds = [];
  for (const file of process.argv.slice(3)) for (const line of readFileSync(file, 'utf8').trim().split('\n')) {
    const [n, seed] = line.split(' ').map(Number);
    seeds[n] = seed;
  }
  if (seeds.length !== CYCLE || Object.keys(seeds).length !== CYCLE) throw new Error('Some challenges are missing');
  writeFileSync(new URL('../src/dailies.js', import.meta.url), `// Made by tools/dailies.js: a winnable setup for every daily challenge.\nexport const DAILY_SEEDS = ${JSON.stringify(seeds)};\n`);
} else {
  const [part = 0, parts = 1] = process.argv.slice(2).map(Number);
  AI_LEVELS.standin = { ...AI_LEVELS.normal, think: [1.3, 2.3], defend: 0.8, margin: 2, pickFrom: 1, turn: 0.8, supply: true };
  for (let n = part; n < CYCLE; n += parts) {
    let best = [-1, 0];
    for (let attempt = 0; attempt < 10 && best[0] < 3; attempt++) {
      const seed = 100000 + n * 10 + attempt;
      const start = newMatch({ ...challenge(n), seed, boost: 'none' });
      let wins = 0;
      for (let t = 0; t < 8 && wins < 3 && wins + 8 - t > best[0]; t++) {
        const match = structuredClone(start);
        match.seed += t * 7919;
        match.players[0].level = 'standin';
        while (match.status === 'playing' && match.time < 900) advance(match, 1 / 20);
        if (match.status === 'won') wins++;
      }
      if (wins > best[0]) best = [wins, seed];
    }
    console.log(n, best[1], best[0]);
  }
}
