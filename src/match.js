// Glue between map, rules and computer players. Still no browser code.
import { SIZES } from './config.js';
import { candidateSetups } from './map.js';
import { MAPS } from './maps.js';
import { runComputerPlayers } from './ai.js';
import { createMatch, step, troopsIn } from './rules.js';

export function newMatch({ mapId = MAPS[0].id, opponents, difficulty, seed = (Math.random() * 2 ** 31) | 0 }) {
  const map = fairestSetup(candidateSetups({ seed, opponents, mapId }), opponents);
  const match = createMatch({ map, levels: [null, ...Array(opponents).fill(difficulty)], difficulty, seed });
  // A short, uneven head start so the computers do not all move in the first instant.
  match.players.forEach((p, i) => { p.nextThink = 1 + i * 0.4; });
  return match;
}

/**
 * Where you start can decide a match before it begins. So play the opening of each candidate set-up a
 * few times with equally skilled computers in every seat, and keep the one with the closest result.
 */
function fairestSetup(maps, opponents) {
  let best = null;
  let bestGap = Infinity;
  for (const map of maps) {
    const power = Array(opponents + 1).fill(0);
    for (let trial = 1; trial <= 6; trial++) {
      const regions = structuredClone(map.regions);
      const match = createMatch({ map: { ...map, regions }, levels: power.map(() => 'normal'), seed: trial * 7919 });
      match.players.forEach((p, i) => { p.nextThink = ((i + trial) % power.length) * 0.5; });
      while (match.time < 45 && match.status === 'playing') {
        runComputerPlayers(match);
        step(match, 0.2);
      }
      for (const r of match.regions) if (r.owner >= 0) power[r.owner] += troopsIn(r) + SIZES[r.size].growth * 20;
      for (const g of match.groups) if (g.wait === 0) power[g.owner] += g.count;
    }
    // What matters most is that the human's seat is average; then that the others are even too.
    const mean = power.reduce((a, b) => a + b, 0) / power.length;
    const gap = Math.abs(power[0] - mean) / mean + (Math.max(...power) - Math.min(...power)) / mean / 2;
    if (gap < bestGap) [best, bestGap] = [map, gap];
  }
  return best;
}

export function advance(match, dt) {
  const events = runComputerPlayers(match);
  events.push(...step(match, dt));
  return events;
}
