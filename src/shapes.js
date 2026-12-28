// Finding places on a map by their real outline.
import { mapById } from './map.js';

/** Is a point inside an outline? Rings are flat lists: x, y, x, y, ... */
export function inside(rings, { x, y }) {
  let hit = false;
  for (const ring of rings) {
    for (let i = 0, j = ring.length - 2; i < ring.length; j = i, i += 2) {
      if ((ring[i + 1] > y) !== (ring[j + 1] > y) &&
        x < ((ring[j] - ring[i]) * (y - ring[i + 1])) / (ring[j + 1] - ring[i + 1]) + ring[i]) hit = !hit;
    }
  }
  return hit;
}

const SLACK = 12; // map units of forgiveness around a place, for thumbs

/** The place under a finger, or the one it nearly touches, or null. */
export function regionAt(match, p) {
  const { regions } = mapById(match.mapId);
  const exact = match.regions.find((r) => inside(regions[r.id].rings, p));
  if (exact) return exact;
  let best = null;
  let nearest = SLACK;
  for (const r of match.regions) {
    const d = Math.hypot(p.x - r.x, p.y - r.y) - r.r;
    if (d < nearest) [best, nearest] = [r, d];
  }
  return best;
}
