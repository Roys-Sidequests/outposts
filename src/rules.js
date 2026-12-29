// The rules of the game. No drawing, no input, no browser: just plain data in, plain data out.
// The whole match is one JSON-friendly object, which is what makes saving and testing simple.
//
// Where later features plug in:
//   boosts     -> an entry in BOOSTS; its effects are read in grown, speedOf, strike and bombard
//   forts      -> region.fort; its armor is read in armorOf, its higher limit is set in map.js
//   supply     -> region.supply is the place it feeds; runSupplies in step does the work
//   fog        -> hides nothing here; fog.js says who can see what
//   areas      -> region.area; its bonus is read in grown
//   sounds     -> listen to the events returned by step(), like the renderer does
import { AREA_GROWTH, BOOSTS, DOT_GAP, FORT, GROUP_SPEED, GROWTH, HUMAN, MARCH_TIME, MEET_DISTANCE, NEUTRAL, ROW_DOTS, ROWS, SUPPLY_EVERY } from './config.js';

export const STATE_VERSION = 8;

export function createMatch({ map, levels, boosts = [], mode = 'standard', fog = false, difficulty, seed }) {
  return {
    version: STATE_VERSION,
    seed,
    time: 0,
    status: 'playing', // 'playing' | 'won' | 'lost'
    difficulty,
    mode,
    fog,
    mapId: map.id,
    width: map.width,
    height: map.height,
    regions: map.regions.map((r) => ({ ...r, supply: null, keep: 0, supplyWait: 0 })),
    groups: [],
    nextGroupId: 1,
    nextMarchId: 1,
    // players[i].level is null for a human, otherwise a key of AI_LEVELS.
    players: levels.map((level, i) => {
      const boost = boosts[i] ?? 'none';
      return { level, boost, shots: BOOSTS[boost].shots ?? 0, nextThink: 0 };
    }),
  };
}

const boostOf = (state, owner) => (owner === NEUTRAL ? BOOSTS.none : BOOSTS[state.players[owner].boost]);

/** Who holds every place of an area, or null. */
export function holderOf(state, area) {
  let holder = null;
  for (const r of state.regions) {
    if (r.area !== area) continue;
    if (r.owner === NEUTRAL || (holder !== null && r.owner !== holder)) return null;
    holder = r.owner;
  }
  return holder;
}

/** Troops a place has after growing undisturbed for some seconds, if `owner` holds it. */
export function grown(state, region, troops, seconds, owner = region.owner) {
  if (owner === NEUTRAL) return troops;
  const boost = boostOf(state, owner);
  const { cap } = region;
  const held = region.owner === owner && holderOf(state, region.area) === owner;
  const rate = region.rate * (boost.growth ?? 1) * (held ? AREA_GROWTH : 1);
  const slowest = boost.slowest ?? GROWTH.slowest;
  const bend = cap * GROWTH.bend;
  let left = seconds;
  if (troops < bend) {
    const time = (bend - troops) / rate;
    if (left <= time) return troops + rate * left;
    [troops, left] = [bend, left - time];
  }
  if (troops < cap) {
    // From here the speed falls evenly with every troop added, down to the slowest speed at the limit.
    const drop = (rate * (1 - slowest)) / (cap - bend);
    const still = bend + rate / drop; // where it would come to rest if there were no limit
    const time = Math.log((still - troops) / (still - cap)) / drop;
    if (left < time) return still - (still - troops) * Math.exp(-drop * left);
    [troops, left] = [cap, left - time];
  }
  return boost.overLimit ? troops + rate * boost.overLimit * left : troops;
}

export const speedOf = (state, owner) => GROUP_SPEED * (boostOf(state, owner).speed ?? 1);

/** How many attackers one defender takes down in this place, if `owner` holds it. */
export const armorOf = (state, region, owner = region.owner) => (boostOf(state, owner).armor ?? 1) * (region.fort ? FORT.armor : 1);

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
export const arrivalOf = (state, group) => group.wait + group.left / speedOf(state, group.owner);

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

/** Attackers hit a place where `owner` has `troops` (part-grown ones included). Returns who holds it now, with how many. */
export function strike(state, region, owner, troops, attacker, count) {
  const armor = armorOf(state, region, owner);
  const needed = Math.floor(troops + 1e-9) * armor;
  // Winning always leaves at least one soldier to hold the place.
  if (count > needed) return { owner: attacker, troops: Math.max(1, Math.floor(count - needed + 1e-9)) };
  return { owner, troops: Math.max(0, troops - count / armor) };
}

/**
 * Places that grow nothing right now, because a march is still walking out of them or into them.
 * It does not matter whose march it is. The small groups on a supply line do not count.
 */
export function heldUp(state) {
  const places = new Set();
  for (const g of state.groups) {
    if (g.supply) continue;
    if (g.wait > 0) places.add(g.from);
    if (g.landing) places.add(g.to); // the rows ahead of it are in already
  }
  return places;
}

/** Everything a player can do goes through here, human and computer alike. */
export function applyCommand(state, command) {
  if (state.status !== 'playing') return [];
  switch (command.type) {
    case 'send':
      return send(state, command);
    case 'bombard':
      return bombard(state, command);
    case 'supply':
      return setSupply(state, command);
    case 'redirect':
      return redirect(state, command);
    default:
      throw new Error(`Unknown command: ${command.type}`);
  }
}

/** The Bombard boost: wipes out part of the troops in a rival's place. It never captures anything. */
function bombard(state, { owner, to }) {
  const player = state.players[owner];
  const target = state.regions[to];
  if (!target || !(player.shots > 0) || target.owner === owner || target.owner === NEUTRAL) return [];
  player.shots--;
  const lost = Math.ceil(troopsIn(target) * BOOSTS.bombard.damage);
  target.troops -= lost;
  return [{ type: 'bombarded', region: to, owner, lost }];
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
        id: state.nextGroupId++, march, owner, from: id, to, count: row, all: !half, turned: false, supply: false, landing: false, wait: i && (i * MARCH_TIME) / (rows.length - 1),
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

/**
 * A supply line from one own place to another; pointing it at the place itself ends it.
 * What is there now stays as the garrison, up to the point where growth would slow down.
 */
function setSupply(state, { owner, from, to }) {
  const source = state.regions[from];
  const target = state.regions[to];
  if (!source || !target || source.owner !== owner || target.owner !== owner) return [];
  const next = from === to ? null : to;
  if (source.supply === next) return [];
  if (target.supply === from) target.supply = null; // two lines feeding each other would go nowhere
  Object.assign(source, { supply: next, keep: Math.min(troopsIn(source), Math.floor(source.cap * GROWTH.bend)), supplyWait: SUPPLY_EVERY });
  return [{ type: 'supply', owner, from, to: next }];
}

/** Every few seconds, whoever has joined beyond the garrison walks down the line as a single row. */
function runSupplies(state, dt) {
  for (const source of state.regions) {
    if (source.supply === null) continue;
    const target = state.regions[source.supply];
    if (target.owner !== source.owner) { // the line ends when either end is lost
      source.supply = null;
      continue;
    }
    source.supplyWait -= dt;
    if (source.supplyWait > 0) continue;
    source.supplyWait += SUPPLY_EVERY;
    const count = freeTroops(state, source) - source.keep;
    if (count < 1) continue;
    const row = {
      id: state.nextGroupId++, march: state.nextMarchId++, owner: source.owner, from: source.id, to: target.id,
      count, all: false, turned: false, supply: true, landing: false, wait: 0, x: source.x, y: source.y, dx: 1, dy: 0, left: 0,
    };
    // Set off like any other row that is about to leave.
    Object.assign(row, headingTo(state, { ...row, wait: 1 }, target));
    source.troops -= count;
    state.groups.push(row);
  }
}

/** The rows of a march that a new order would turn around: all of them, or the back half. Front row first. */
export function turning(state, march, half) {
  const rows = state.groups
    .filter((g) => g.march === march && g.count > 0)
    .sort((a, b) => a.wait - b.wait || a.left - b.left);
  return half && rows.length > 1 ? rows.slice(Math.ceil(rows.length / 2)) : rows;
}

/** Where a row walks once it is told to go to `target`, from wherever it is now. */
export function headingTo(state, row, target) {
  let { x, y } = row;
  if (row.wait > 0) { // not out yet: it will leave on the side that faces its new target
    const source = state.regions[row.from];
    const d = Math.hypot(target.x - source.x, target.y - source.y) || 1;
    x = source.x + ((target.x - source.x) / d) * doorstep(source);
    y = source.y + ((target.y - source.y) / d) * doorstep(source);
  }
  const d = Math.hypot(target.x - x, target.y - y);
  return {
    x, y, to: target.id, left: Math.max(0, d - doorstep(target)),
    dx: d ? (target.x - x) / d : row.dx, dy: d ? (target.y - y) / d : row.dy,
  };
}

/** New orders for troops on the march. Those who have not left home yet follow them too. */
function redirect(state, { owner, march, to, half }) {
  const target = state.regions[to];
  let rows = turning(state, march, half);
  if (!target || !rows.length || rows[0].owner !== owner || rows[0].to === to) return [];
  const id = half ? state.nextMarchId++ : march;
  if (half && state.groups.filter((g) => g.march === march && g.count > 0).length === 1) {
    // A single row splits down the middle.
    const [row] = rows;
    if (row.count < 2) return [];
    const back = { ...row, id: state.nextGroupId++, count: Math.floor(row.count / 2) };
    row.count -= back.count;
    state.groups.push(back);
    rows = [back];
  }
  for (const row of rows) {
    if (row.wait > 0 && row.from === to) row.count = 0; // called back before leaving: they just stay
    else Object.assign(row, headingTo(state, row, target), { march: id, turned: true, landing: false });
  }
  state.groups = state.groups.filter((g) => g.count > 0);
  return [{ type: 'redirected', owner, march: id, to }];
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

  const still = heldUp(state);
  for (const region of state.regions) if (!still.has(region.id)) region.troops = grown(state, region, region.troops, dt);
  runSupplies(state, dt);
  for (const group of state.groups) {
    // A row that is still waiting its turn stays put; it uses what is left of this step to walk.
    const walking = Math.max(0, dt - group.wait);
    if (group.wait > 0) {
      group.wait = Math.max(0, group.wait - dt);
      if (group.wait === 0) depart(state, group);
    }
    const move = Math.min(group.left, speedOf(state, group.owner) * walking);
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
  for (const g of state.groups) if (g !== group && g.march === group.march && g.to === group.to) g.landing = true;
  if (region.owner === group.owner) {
    region.troops += group.count;
    events.push({ type: 'reinforced', region: region.id, owner: group.owner });
  } else {
    const previous = region.owner;
    Object.assign(region, strike(state, region, region.owner, region.troops, group.owner, group.count));
    if (region.owner === group.owner) {
      region.supply = null;
      // Rows that had not left yet fell with the region.
      for (const g of state.groups) if (g.from === region.id && g.wait > 0) g.count = 0;
      events.push({ type: 'captured', region: region.id, owner: group.owner, previous });
      if (region.area !== undefined && holderOf(state, region.area) === group.owner) events.push({ type: 'area', area: region.area, owner: group.owner });
    } else {
      events.push({ type: 'hit', region: region.id, owner: group.owner });
    }
  }
  group.count = 0;
}
