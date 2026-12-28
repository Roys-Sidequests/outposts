// The rules of the game. No drawing, no input, no browser: just plain data in, plain data out.
// The whole match is one JSON-friendly object, which is what makes saving and testing simple.
//
// Where later features plug in:
//   power-ups  -> new command types in applyCommand, and modifiers in growthOf / speedOf
//   forts      -> a new region kind, handled in growthOf / resolveArrival
//   sounds     -> listen to the events returned by step(), like the renderer does
import { DOT_GAP, GROUP_SPEED, HUMAN, MEET_DISTANCE, NEUTRAL, ROW_DOTS, ROW_GAP, ROWS, SIZES, TROOP_CAP } from './config.js';

export const STATE_VERSION = 3;

export function createMatch({ map, levels, difficulty, seed }) {
  return {
    version: STATE_VERSION,
    seed,
    time: 0,
    status: 'playing', // 'playing' | 'won' | 'lost'
    difficulty,
    mapId: map.id,
    width: map.width,
    height: map.height,
    regions: map.regions,
    groups: [],
    nextGroupId: 1,
    nextMarchId: 1,
    // players[i].level is null for a human, otherwise a key of AI_LEVELS.
    players: levels.map((level) => ({ level, nextThink: 0 })),
  };
}

export const growthOf = (state, region) => (region.owner === NEUTRAL ? 0 : SIZES[region.size].growth);
export const speedOf = (state, group) => GROUP_SPEED;

/** Whole troops in a region: the number shown on screen, and the number that fights. */
export const troopsIn = (region) => Math.floor(region.troops + 1e-9);

/** Troops ordered out of a region whose row has not set off yet. Until then they still defend it. */
export const leaving = (state, region) =>
  state.groups.reduce((sum, g) => (g.from === region.id && g.wait > 0 ? sum + g.count : sum), 0);

/** Whole troops that are still free to be sent. */
export const freeTroops = (state, region) => Math.max(0, troopsIn(region) - leaving(state, region));

/** Troops set off and arrive halfway between the middle of a region and its edge. */
const doorstep = (region) => region.r / 2;

/** Distance a row walks between two regions. */
export const pathLength = (a, b) => Math.max(0, Math.hypot(b.x - a.x, b.y - a.y) - doorstep(a) - doorstep(b));

/** Seconds until a row reaches its target, including the wait for the rows ahead of it. */
export const arrivalOf = (group) => group.wait + group.left / GROUP_SPEED;

/** Soldiers side by side in a row, as drawn and as they bump into others. */
export const dotsIn = (count) => Math.min(ROW_DOTS, count);

/** Splits troops into rows as evenly as possible, fuller rows first: 10 is 2,2,2,2,2 and 12 is 3,3,2,2,2. */
export function rowsOf(count) {
  const rows = Math.min(ROWS, count);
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
    rowsOf(count).forEach((row, i) => {
      const group = {
        id: state.nextGroupId++, march, owner, from: id, to, count: row, wait: i * ROW_GAP,
        x: source.x + dx * doorstep(source), y: source.y + dy * doorstep(source),
        dx, dy, left: pathLength(source, target),
      };
      state.groups.push(group);
      if (i === 0) depart(state, group);
    });
    events.push({ type: 'sent', owner, from: id, to, count });
  }
  return events;
}

/** A row steps out: only now does it come off the region's number. */
function depart(state, group) {
  const source = state.regions[group.from];
  group.count = Math.min(group.count, troopsIn(source)); // some may have fallen defending it
  source.troops -= group.count;
  if (source.troops < 1) source.troops = 0; // an emptied region starts again from 0
}

/** Advance the match by dt seconds. Returns what happened, for visuals (and later, sounds). */
export function step(state, dt) {
  const events = [];
  if (state.status !== 'playing') return events;
  state.time += dt;

  // A region does not grow while its troops are streaming out.
  const emptying = new Set(state.groups.filter((g) => g.wait > 0).map((g) => g.from));
  for (const region of state.regions) {
    if (region.troops < TROOP_CAP && !emptying.has(region.id)) {
      region.troops = Math.min(TROOP_CAP, region.troops + growthOf(state, region) * dt);
    }
  }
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

/** Do two rows touch anywhere along their width? */
function touching(a, b) {
  if (Math.hypot(a.x - b.x, a.y - b.y) > MEET_DISTANCE + ROW_DOTS * DOT_GAP) return false; // nowhere near
  const [one, two] = [endsOf(a), endsOf(b)];
  const side = (p, [s, e]) => Math.sign((e.x - s.x) * (p.y - s.y) - (e.y - s.y) * (p.x - s.x));
  if (side(one[0], two) * side(one[1], two) < 0 && side(two[0], one) * side(two[1], one) < 0) return true;
  return Math.min(...one.map((p) => pointToLine(p, two)), ...two.map((p) => pointToLine(p, one))) < MEET_DISTANCE;
}

/** Rows of different players that run into each other fight, wherever each of them was headed. */
function resolveMeetings(state, events) {
  const { groups } = state;
  for (let i = 0; i < groups.length; i++) {
    for (let j = i + 1; j < groups.length; j++) {
      const a = groups[i];
      const b = groups[j];
      if (a.owner === b.owner || a.count === 0 || b.count === 0 || a.wait > 0 || b.wait > 0) continue;
      if (!touching(a, b)) continue;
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
