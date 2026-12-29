// Fog of war: who can see what. Owners are always known; troop numbers and marching rivals only nearby.
// Nobody is exempt: computer players decide on viewOf(), which has the hidden numbers taken out.
import { FORT, MODES, NEUTRAL, SIGHT, SIZES } from './config.js';

/** What `owner` can see: a test for places and one for groups. */
export function sightOf(state, owner) {
  if (!state.fog) return { place: () => true, group: () => true };
  const eyes = state.regions.filter((r) => r.owner === owner).map((r) => ({ x: r.x, y: r.y, far: r.r + SIGHT }));
  for (const g of state.groups) if (g.owner === owner && g.wait === 0) eyes.push({ x: g.x, y: g.y, far: SIGHT });
  const near = (x, y, r) => eyes.some((e) => (e.x - x) ** 2 + (e.y - y) ** 2 <= (e.far + r) ** 2);
  return {
    place: (region) => region.owner === owner || near(region.x, region.y, region.r),
    group: (group) => group.owner === owner || (group.wait === 0 && near(group.x, group.y, 0)),
  };
}

/** A guess anybody could make: neutral places as they usually start, rivals about 40% full. */
function guess(state, region) {
  if (region.owner !== NEUTRAL) return Math.round(region.cap * 0.4);
  const [low, high] = SIZES[region.size].neutral;
  return Math.round(((low + high) / 2) * MODES[state.mode].neutral * (region.fort ? FORT.neutral : 1));
}

/** The match as `owner` knows it: a copy with guesses for hidden numbers and without hidden troops. */
export function viewOf(state, owner) {
  const sight = sightOf(state, owner);
  return {
    ...state,
    fog: false, // whoever thinks ahead from here has only this view to go on
    regions: state.regions.map((r) => (sight.place(r) ? { ...r } : { ...r, troops: guess(state, r), supply: null })),
    groups: state.groups.filter(sight.group).map((g) => ({ ...g })),
  };
}
