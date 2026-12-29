// Plays many matches without a screen, to check balance and match length.
// Seat 0 is played by a stand-in for a decent human: quick, but not perfect.
// Usage: node tools/simulate.js [matches] [difficulty] [opponents] [map or any] [mode] [boost]
// The stand-in uses the No limit boost unless told otherwise; rivals draw theirs at random.
import { AI_LEVELS } from '../src/config.js';
import { MAPS } from '../src/maps.js';
import { advance, newMatch } from '../src/match.js';

AI_LEVELS.standin = { ...AI_LEVELS.normal, think: [1.3, 2.3], defend: 0.8, margin: 2, pickFrom: 1, turn: 0.8, supply: true };

const mode = process.argv[6] ?? 'standard';
const matches = Number(process.argv[2] ?? 40);
const difficulties = process.argv[3] ? [process.argv[3]] : ['easy', 'normal', 'hard'];
const counts = process.argv[4] ? [Number(process.argv[4])] : [1, 2, 3];
for (const difficulty of difficulties) {
  for (const opponents of counts) {
    const times = [];
    let won = 0;
    let unfinished = 0;
    for (let i = 0; i < matches; i++) {
      const match = newMatch({ opponents, difficulty, seed: 1000 + i, mapId: MAPS.some((m) => m.id === process.argv[5]) ? process.argv[5] : MAPS[i % MAPS.length].id, mode, boost: process.argv[7] ?? 'nolimit' });
      match.players[0].level = 'standin';
      while (match.status === 'playing' && match.time < 1500) advance(match, 1 / 30);
      if (match.status === 'playing') unfinished++;
      if (match.status === 'won') won++;
      times.push(match.time);
    }
    times.sort((a, b) => a - b);
    const at = (p) => Math.round(times[Math.floor((times.length - 1) * p)]);
    console.log(`${mode} ${difficulty} x${opponents}: stand-in wins ${Math.round((won / matches) * 100)}%, seconds ${at(0.1)}/${at(0.5)}/${at(0.9)} (short/typical/long), unfinished ${unfinished}`);
  }
}
