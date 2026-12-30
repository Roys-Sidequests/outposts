// Saves the current match so it can be resumed after the app was closed.
// A match is plain data, so saving is just JSON. Loading trusts nothing: anything that does not look
// like a playable match is thrown away rather than risking a broken game.
import { AREAS, areaOf } from './areas.js';
import { AI_LEVELS, BOOSTS, HUMAN, KINDS, MODES, NEUTRAL, SIZES } from './config.js';
import { dayNumber } from './daily.js';
import { LADDER } from './ladder.js';
import { mapById, radiusOf } from './map.js';
import { isAlive, pathLength, STATE_VERSION } from './rules.js';

const KEY = 'outposts.match';

export const pack = (match, half, level = null, day = null) => JSON.stringify({ match, half, level, day });

/** `level` is the ladder level being played, `day` that of the daily challenge; both null for a match of your own. Returns { match, half, level, day }, or null when the text is not a match that can be carried on. */
export function unpack(text) {
  try {
    const { match, half, level, day } = JSON.parse(text);
    upgrade(match);
    return playable(match) ? { match, half: half === true, level: Object.hasOwn(LADDER, level - 1) ? level : null, day: Number.isNaN(dayNumber(day)) ? null : day } : null;
  } catch {
    return null;
  }
}

/** Saves of the last few versions only miss what did not exist yet. */
function upgrade(match) {
  if (match.version === 4) { // before Bombard
    match.version = 5;
    for (const player of match.players) player.shots = 0;
  }
  if (match.version === 5) { // before forts, areas and new orders on the road
    match.version = 6;
    const places = mapById(match.mapId).regions;
    match.regions.forEach((r, i) => { r.fort = false; r.area = areaOf(match.mapId, places[i].short); });
    for (const group of match.groups) group.turned = false;
  }
  if (match.version === 6) { // before fog and supply lines
    match.version = 7;
    match.fog = false;
    for (const r of match.regions) Object.assign(r, { supply: null, keep: 0, supplyWait: 0 });
    for (const group of match.groups) group.supply = false;
  }
  if (match.version === 7) { // before places stood still while troops walk in or out
    match.version = 8;
    for (const group of match.groups) group.landing = false;
    if (match.mapId === 'europe') redrawn(match);
  }
}

/** The borders of a map changed since the match was saved: move everything along. */
function redrawn(match) {
  const map = mapById(match.mapId);
  const paths = match.groups.map((g) => pathLength(match.regions[g.from], match.regions[g.to]));
  Object.assign(match, { width: map.width, height: map.height });
  match.regions.forEach((r, i) => Object.assign(r, { x: map.regions[i].x, y: map.regions[i].y, r: radiusOf(map.regions[i]) }));
  match.groups.forEach((g, i) => { // just as far along its way as before
    const [from, to] = [match.regions[g.from], match.regions[g.to]];
    const d = Math.hypot(to.x - from.x, to.y - from.y) || 1;
    const left = pathLength(from, to) * Math.min(1, g.left / (paths[i] || 1));
    const back = left + to.r / 2;
    const [dx, dy] = [(to.x - from.x) / d, (to.y - from.y) / d];
    Object.assign(g, { dx, dy, left, x: to.x - dx * back, y: to.y - dy * back });
  });
}

const number = Number.isFinite;
const atLeast = (min, ...values) => values.every((v) => number(v) && v >= min);

function playable(m) {
  if (m.version !== STATE_VERSION || m.status !== 'playing') return false;
  if (!atLeast(0, m.time) || !atLeast(1, m.width, m.height, m.nextGroupId, m.nextMarchId) || !Number.isInteger(m.seed)) return false;
  if (!Object.hasOwn(AI_LEVELS, m.difficulty) || !Object.hasOwn(MODES, m.mode) || typeof m.fog !== 'boolean') return false;
  const { players, regions, groups } = m;
  if (players.length < 2 || players.length > 4) return false;
  if (!players.every((p, i) => number(p.nextThink) && Object.hasOwn(BOOSTS, p.boost) &&
    Number.isInteger(p.shots) && p.shots >= 0 && p.shots <= (BOOSTS[p.boost].shots ?? 0) && (i === HUMAN ? p.level === null : Object.hasOwn(AI_LEVELS, p.level)))) return false;
  const isPlayer = (owner) => Number.isInteger(owner) && owner >= 0 && owner < players.length;
  const isRegion = (id) => Number.isInteger(id) && id >= 0 && id < regions.length;
  return (
    regions.length === mapById(m.mapId)?.regions.length &&
    regions.every((r, i) => r.id === i && number(r.x) && number(r.y) && atLeast(1, r.r) && atLeast(0, r.troops) && atLeast(0.01, r.rate) && atLeast(1, r.cap) &&
      Object.hasOwn(SIZES, r.size) && Object.hasOwn(KINDS, r.kind) &&
      typeof r.fort === 'boolean' && (r.supply === null || isRegion(r.supply)) && atLeast(0, r.keep) && number(r.supplyWait) && Object.hasOwn(AREAS[m.mapId], r.area) && (r.owner === NEUTRAL || isPlayer(r.owner))) &&
    groups.every((g) => isPlayer(g.owner) && isRegion(g.from) && isRegion(g.to) && Number.isInteger(g.count) &&
      g.count > 0 && number(g.x) && number(g.y) && number(g.dx) && number(g.dy) && atLeast(0, g.left, g.wait) && Number.isInteger(g.march) && typeof g.all === 'boolean' && typeof g.turned === 'boolean' && typeof g.supply === 'boolean' && typeof g.landing === 'boolean') &&
    isAlive(m, HUMAN) &&
    players.some((_, i) => i !== HUMAN && isAlive(m, i))
  );
}

// Storage can be full or switched off (private browsing). The game must simply carry on without it.
export function saveMatch(match, half, level, day) {
  try { localStorage.setItem(KEY, pack(match, half, level, day)); } catch { /* no saving here */ }
}
export function loadMatch() {
  try {
    const text = localStorage.getItem(KEY);
    if (text === null) return null;
    const saved = unpack(text);
    if (!saved) clearMatch();
    return saved;
  } catch {
    return null;
  }
}
export function clearMatch() {
  try { localStorage.removeItem(KEY); } catch { /* nothing was saved */ }
}
