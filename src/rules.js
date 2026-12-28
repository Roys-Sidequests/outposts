// The rules of the game. No drawing, no input, no browser: just plain data in, plain data out.
// The whole match is one JSON-friendly object, which is what makes saving and testing simple.
//
// Where later features plug in:
//   power-ups  -> new command types in applyCommand, and modifiers in grown / speedOf
//   forts      -> a new region kind, handled in grown / resolveArrival
//   sounds     -> listen to the events returned by step(), like the renderer does
import { DOT_GAP, GROUP_SPEED, GROWTH, HUMAN, MARCH_TIME, MEET_DISTANCE, NEUTRAL, ROW_DOTS, ROWS } from './config.js';

export const STATE_VERSION = 4;

export function createMatch({ map, levels, boosts = [], mode = 'standard', difficulty, seed }) {
  return {
    version: STATE_VERSION,
    seed,
    time: 0,
    status: 'playing', // 'playing' | 'won' | 'lost'
    difficulty,
    mode,
    mapId: map.id,
    width: map.width,
    height: map.height,
    regions: map.regions,
    groups: [],
    nextGroupId: 1,
    nextMarchId: 1,
    // players[i].level is null for a human, otherwise a key of AI_LEVELS.
    players: levels.map((level, i) => ({ level, boost: boosts[i] ?? 'none', nextThink: 0 })),
  };
}

/** Troops a place has after growing undisturbed for some seconds, if `owner` holds it. */
export function grown(state, region, troops, seconds, owner = region.owner) {
  if (owner === NEUTRAL) return troops;
  const { rate, cap } = region;
  const bend = cap * GROWTH.bend;
  let left = seconds;
  if (troops < bend) {
    const time = (bend - troops) / rate;
    if (left <= time) return troops + rate * left;
    [troops, left] = [bend, left - time];
  }
  if (troops < cap) {
    // From here the speed falls evenly with every troop added, down to the slowest speed at the limit.
    const drop = (rate * (1 - GROWTH.slowest)) / (cap - bend);
    const still = bend + rate / drop; // where it would come to rest if there were no limit
    const time = Math.log((still - troops) / (still - cap)) / drop;
    if (left < time) return still - (still - troops) * Math.exp(-drop * left);
    [troops, left] = [cap, left - time];
  }
  return state.players[owner].boost === 'nolimit' ? troops + rate * GROWTH.overLimit * left : troops;
}

export const speedOf = (state, group) => GROUP_SPEED;

/** Whole troops in a region: the number shown on screen, and the number that fights. */
export const troopsIn = (region) => Math.floor(region.troops + 1e-9);

/** Troops ordered out of a region whose row has not set off yet. Until then they still defend it. */
export const leaving = (state, region) =>
  state.groups.reduce((sum, g) => (g.from === region.id && g.wait > 0 ? sum + g.count : sum), 0);

/** Whole troops that are still free to be sent. None while everybody is already on the way out. */
export const freeTroops = (state, region) =>
  state.groups.some((g) => g.all && g.from === region.id && g.wait > 0) ? 0 : Math.max(0, troopsIn(region) - leaving(state, region));

/** Troops set off and arrive halfway between the middle of a region and its edge. */
const doorstep = (region) => region.r / 2;

/** Distance a row walks between two regions. */
export const pathLength = (a, b) => Math.max(0, Math.hypot(b.x - a.x, b.y - a.y) - doorstep(a) - doorstep(b));

/** Seconds until a row reaches its target, including the wait for the rows ahead of it. */
export const arrivalOf = (group) => group.wait + group.left / GROUP_SPEED;

/** Soldiers side by side in a row, as drawn and as they bump into others. */
export const dotsIn = (count) => Math.min(ROW_DOTS, count);

/** Splits troops into rows as evenly as possible, fuller rows first: 100 is ten rows of 10. */
export function rowsOf(count, most = ROWS) {
  const rows = Math.min(most, count);
  return Array.from({ length: rows }, (_, i) => Math.floor(count / rows) + (i < count % rows ? 1 : 0));
}

/** One-for-one fight. Returns who is left on each side (at least one side is always 0). */
export function fight(attackers, defenders) {
  const lost = Math.min(attackers, defenders);
  return { attackers: attackers - lost, defenders: defenders - lost };
}

/** Everything a player can do goes through here, human and computer alike. */
export function applyCommand(state, command) {
  if (state.status !== 'playing') return [];
  switch (command.type) {
    case 'send':
      return send(state, command);
    default:
      throw new Error(`Unknown command: ${command.type}`);
  }
}

function send(state, { owner, from, to, half }) {
  const target = state.regions[to];
  const events = [];
  if (!target) return events;
  for (const id of new Set(from)) {
    const source = state.regions[id];
    if (!source || id === to || source.owner !== owner) continue;
    const whole = freeTroops(state, source);
    const count = half ? Math.floor(whole / 2) : whole;
    if (count < 1) continue;
    const d = Math.hypot(target.x - source.x, target.y - source.y);
    const dx = (target.x - source.x) / d;
    const dy = (target.y - source.y) / d;
    const march = state.nextMarchId++;
    const rows = rowsOf(count, state.rows);
    rows.forEach((row, i) => {
      const group = {
        id: state.nextGroupId++, march, owner, from: id, to, count: row, all: !half, wait: i && (i * MARCH_TIME) / (rows.length - 1),
        x: source.x + dx * doorstep(source), y: source.y + dy * doorstep(source),
        dx, dy, left: pathLength(source, target),
      };
      state.groups.push(group);
    });
    depart(state, state.groups.find((g) => g.march === march));
    events.push({ type: 'sent', owner, from: id, to, count });
  }
  return events;
}

/** A row steps out: only now does it come off the region's number. */
function depart(state, group) {
  const source = state.regions[group.from];
  if (group.all) {
    // Everybody goes, also those who joined meanwhile: each row takes an equal share of who is left.
    const others = state.groups.filter((g) => g.from === group.from && g.wait > 0 && g !== group);
    const rowsBehind = others.filter((g) => g.march === group.march).length;
    const promised = others.filter((g) => g.march !== group.march).reduce((sum, g) => sum + g.count, 0);
    group.count = Math.ceil(Math.max(0, troopsIn(source) - promised) / (rowsBehind + 1));
    source.troops -= group.count;
    if (!rowsBehind && source.troops < 1) source.troops = 0; // an emptied region starts again from 0
  } else {
    group.count = Math.min(group.count, troopsIn(source)); // some may have fallen defending it
    source.troops -= group.count;
  }
}

/** Advance the match by dt seconds. Returns what happened, for visuals (and later, sounds). */
export function step(state, dt) {
  const events = [];
  if (state.status !== 'playing') return events;
  state.time += dt;

  for (const region of state.regions) region.troops = grown(state, region, region.troops, dt);
  for (const group of state.groups) {
    // A row that is still waiting its turn stays put; it uses what is left of this step to walk.
    const walking = Math.max(0, dt - group.wait);
    if (group.wait > 0) {
      group.wait = Math.max(0, group.wait - dt);
      if (group.wait === 0) depart(state, group);
    }
    const move = Math.min(group.left, speedOf(state, group) * walking);
    group.x += group.dx * move;
    group.y += group.dy * move;
    group.left -= move;
  }

  resolveMeetings(state, events);
  for (const group of state.groups) {
    if (group.count > 0 && group.wait <= 0 && group.left <= 0) resolveArrival(state, group, events);
  }
  state.groups = state.groups.filter((g) => g.count > 0);

  const alive = (owner) => isAlive(state, owner);
  if (!alive(HUMAN)) state.status = 'lost';
  else if (!state.players.some((_, i) => i !== HUMAN && alive(i))) state.status = 'won';
  if (state.status !== 'playing') events.push({ type: 'ended', status: state.status });
  return events;
}

export const isAlive = (state, owner) =>
  state.regions.some((r) => r.owner === owner) || state.groups.some((g) => g.owner === owner);

/** The two ends of a row, which stands square to the way it walks. */
function endsOf(group) {
  const half = ((dotsIn(group.count) - 1) * DOT_GAP) / 2;
  return [
    { x: group.x - group.dy * half, y: group.y + group.dx * half },
    { x: group.x + group.dy * half, y: group.y - group.dx * half },
  ];
}

function pointToLine(p, [a, b]) {
  const [dx, dy] = [b.x - a.x, b.y - a.y];
  const t = Math.max(0, Math.min(1, ((p.x - a.x) * dx + (p.y - a.y) * dy) / (dx * dx + dy * dy || 1)));
  return Math.hypot(a.x + dx * t - p.x, a.y + dy * t - p.y);
}

const NEARBY = MEET_DISTANCE + ROW_DOTS * DOT_GAP; // rows further apart than this cannot touch

/** Do two rows touch anywhere along their width? */
function touching(a, b) {
  const [one, two] = [endsOf(a), endsOf(b)];
  const side = (p, [s, e]) => Math.sign((e.x - s.x) * (p.y - s.y) - (e.y - s.y) * (p.x - s.x));
  if (side(one[0], two) * side(one[1], two) < 0 && side(two[0], one) * side(two[1], one) < 0) return true;
  return Math.min(...one.map((p) => pointToLine(p, two)), ...two.map((p) => pointToLine(p, one))) < MEET_DISTANCE;
}

/** Rows of different players that run into each other fight, wherever each of them was headed. */
function resolveMeetings(state, events) {
  const rows = state.groups.filter((g) => g.count > 0 && g.wait <= 0);
  for (let i = 0; i < rows.length; i++) {
    const a = rows[i];
    for (let j = i + 1; j < rows.length && a.count > 0; j++) {
      const b = rows[j];
      if (a.owner === b.owner || b.count === 0) continue;
      const dx = a.x - b.x;
      const dy = a.y - b.y;
      if (dx * dx + dy * dy > NEARBY * NEARBY || !touching(a, b)) continue;
      const result = fight(a.count, b.count);
      a.count = result.attackers;
      b.count = result.defenders;
      events.push({ type: 'clash', x: (a.x + b.x) / 2, y: (a.y + b.y) / 2 });
    }
  }
}

function resolveArrival(state, group, events) {
  const region = state.regions[group.to];
  if (region.owner === group.owner) {
    region.troops += group.count;
    events.push({ type: 'reinforced', region: region.id, owner: group.owner });
  } else {
    const defenders = troopsIn(region);
    const result = fight(group.count, defenders);
    if (result.attackers > 0) {
      const previous = region.owner;
      region.owner = group.owner;
      region.troops = result.attackers;
      // Rows that had not left yet fell with the region.
      for (const g of state.groups) if (g.from === region.id && g.wait > 0) g.count = 0;
      events.push({ type: 'captured', region: region.id, owner: group.owner, previous });
    } else {
      region.troops -= defenders - result.defenders;
      events.push({ type: 'hit', region: region.id, owner: group.owner });
    }
  }
  group.count = 0;
}
