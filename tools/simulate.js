// Plays many matches without a screen, to check balance and match length.
// Seat 0 is played by a stand-in for a decent human: quick, but not perfect.
// Usage: node tools/simulate.js [matches] [difficulty] [opponents] [map]
import { AI_LEVELS } from '../src/config.js';
import { MAPS } from '../src/maps.js';
import { advance, newMatch } from '../src/match.js';

AI_LEVELS.standin = { think: [1.3, 2.3], sources: 3, actions: 1, defend: 0.8, foresight: false, patience: false, margin: 2, edge: 1.5, guard: 1, pickFrom: 1, regroup: true };

const matches = Number(process.argv[2] ?? 40);
const difficulties = process.argv[3] ? [process.argv[3]] : ['easy', 'normal', 'hard'];
const counts = process.argv[4] ? [Number(process.argv[4])] : [1, 2, 3];
for (const difficulty of difficulties) {
  for (const opponents of counts) {
    const times = [];
    let won = 0;
    let unfinished = 0;
    for (let i = 0; i < matches; i++) {
      const match = newMatch({ opponents, difficulty, seed: 1000 + i, mapId: process.argv[5] ?? MAPS[i % MAPS.length].id });
      match.players[0].level = 'standin';
      while (match.status === 'playing' && match.time < 900) advance(match, 1 / 30);
      if (match.status === 'playing') unfinished++;
      if (match.status === 'won') won++;
      times.push(match.time);
    }
    times.sort((a, b) => a - b);
    const at = (p) => Math.round(times[Math.floor((times.length - 1) * p)]);
    console.log(`${difficulty} x${opponents}: stand-in wins ${Math.round((won / matches) * 100)}%, seconds ${at(0.1)}/${at(0.5)}/${at(0.9)} (short/typical/long), unfinished ${unfinished}`);
  }
}
