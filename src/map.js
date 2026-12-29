// Sets up a real map for a match: who starts where, and how strong the neutral places are.
import { areaOf } from './areas.js';
import { FORT, KINDS, MODES, NEUTRAL, SIZES } from './config.js';
import { MAPS } from './maps.js';
import { between, intBetween, random } from './random.js';

const dist = (a, b) => Math.hypot(a.x - b.x, a.y - b.y);
export const mapById = (id) => MAPS.find((m) => m.id === id);

/** The size of the round middle of a place, where its number stands. */
export const radiusOf = ({ room }) => Math.min(32, Math.max(12, room));

/** Several possible set-ups of the same map. The borders are fixed; starts and troops vary. */
export function candidateSetups({ seed, opponents, mapId, mode, make = 14 }) {
  const rng = { seed };
  return Array.from({ length: make }, () => setUp(rng, mapById(mapId), opponents, MODES[mode]));
}

/** Growth and limit of a place, in round numbers. */
function character(kind, size, scale) {
  return {
    kind,
    rate: Math.round(KINDS[kind].rate * SIZES[size].rate * scale.rate * 10) / 10,
    cap: Math.round((KINDS[kind].cap * SIZES[size].cap * scale.cap) / 5) * 5,
  };
}

function setUp(rng, map, opponents, scale) {
  // About a third of the places grows fast but fills up early, a third grows slowly but holds a lot.
  const kinds = map.regions.map((_, i) => ['fast', 'steady', 'deep'][i % 3]);
  for (let i = kinds.length - 1; i > 0; i--) {
    const j = Math.floor(random(rng) * (i + 1));
    [kinds[i], kinds[j]] = [kinds[j], kinds[i]];
  }
  const regions = map.regions.map(({ x, y, room, size, short }, id) => ({
    id, x, y, size, area: areaOf(map.id, short), fort: false, r: radiusOf({ room }), ...character(kinds[id], size, scale),
    owner: NEUTRAL, troops: Math.round(intBetween(rng, ...SIZES[size].neutral) * scale.neutral),
  }));
  // You start in one of the southernmost places, everyone else as far away as can be, give or take.
  const south = [...regions].sort((a, b) => b.y - a.y).slice(0, 3);
  const starts = [south[Math.floor(random(rng) * south.length)]];
  while (starts.length <= opponents) {
    const room = (r) => Math.min(...starts.map((s) => dist(r, s))) * between(rng, 0.8, 1);
    const [next] = regions.filter((r) => !starts.includes(r)).map((r) => [r, room(r)]).sort((a, b) => b[1] - a[1])[0];
    starts.push(next);
  }
  // Everybody's first place is an average one, so nobody begins with an advantage.
  starts.forEach((region, owner) => Object.assign(region, character('steady', region.size, scale), { owner, troops: scale.start }));
  // One fort, or two on a big map, where there is room for it and nobody starts.
  const sites = regions.filter((r) => r.owner === NEUTRAL && r.r >= 21);
  for (let i = 0; i < (regions.length > 15 ? 2 : 1); i++) {
    const [site] = sites.splice(Math.floor(random(rng) * sites.length), 1);
    Object.assign(site, { fort: true, troops: Math.round(site.troops * FORT.neutral), cap: Math.round((site.cap * FORT.cap) / 5) * 5 });
  }
  return { id: map.id, width: map.width, height: map.height, regions };
}
