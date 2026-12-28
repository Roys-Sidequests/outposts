// Sets up a real map for a match: who starts where, and how strong the neutral places are.
import { HUMAN, NEUTRAL, SIZES, START_TROOPS } from './config.js';
import { MAPS } from './maps.js';
import { between, intBetween, random } from './random.js';

const dist = (a, b) => Math.hypot(a.x - b.x, a.y - b.y);
export const mapById = (id) => MAPS.find((m) => m.id === id);

/** Several possible set-ups of the same map. The borders are fixed; starts and troops vary. */
export function candidateSetups({ seed, opponents, mapId, make = 14 }) {
  const rng = { seed };
  return Array.from({ length: make }, () => setUp(rng, mapById(mapId), opponents));
}

function setUp(rng, map, opponents) {
  const regions = map.regions.map(({ x, y, room, size }, id) => ({
    id, x, y, size, r: Math.min(32, Math.max(12, room)), owner: NEUTRAL, troops: intBetween(rng, ...SIZES[size].neutral),
  }));
  // You start in one of the southernmost places, everyone else as far away as can be, give or take.
  const south = [...regions].sort((a, b) => b.y - a.y).slice(0, 3);
  const starts = [south[Math.floor(random(rng) * south.length)]];
  while (starts.length <= opponents) {
    const room = (r) => Math.min(...starts.map((s) => dist(r, s))) * between(rng, 0.8, 1);
    const [next] = regions.filter((r) => !starts.includes(r)).map((r) => [r, room(r)]).sort((a, b) => b[1] - a[1])[0];
    starts.push(next);
  }
  starts.forEach((region, owner) => Object.assign(region, { owner, troops: START_TROOPS }));
  return { id: map.id, width: map.width, height: map.height, regions };
}
