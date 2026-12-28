// Computer players. They only look at what is on screen and only return commands a human could give.
import { AI_LEVELS, BOOSTS, MARCH_TIME, MODES, NEUTRAL } from './config.js';
import { between, random } from './random.js';
import { applyCommand, armorOf, arrivalOf, freeTroops, grown, leaving, pathLength, speedOf, step, strike, troopsIn } from './rules.js';

/** Let every computer player whose thinking time has come act. */
export function runComputerPlayers(state) {
  const events = [];
  state.players.forEach((player, owner) => {
    if (!player.level || state.time < player.nextThink) return;
    const level = AI_LEVELS[player.level];
    player.nextThink = state.time + between(state, ...level.think) * MODES[state.mode].pace;
    for (const command of decide(state, owner, level)) events.push(...applyCommand(state, command));
  });
  return events;
}

const GUARD_TIME = 16; // seconds: rivals closer than this are a threat to an empty region
const WAIT_BIAS = 0.98;

/** How much a place is worth having: mostly what it grows, and a little for how much it can hold. */
const worth = (region) => region.rate + region.cap / 250;
const unitOf = (state) => MODES[state.mode].unit;
/** Hardly growing any more. With the No limit boost that point never really comes, so it lies further out. */
const nearlyFull = (state, region) =>
  region.troops >= region.cap * (BOOSTS[state.players[region.owner].boost].overLimit ? 1.25 : 0.75);

/** Seconds the owner of `a` needs to walk from there to `b`. */
const eta = (state, a, b) => pathLength(a, b) / speedOf(state, a.owner);

/** Who will hold a region, with how many troops, `t` seconds from now, given the groups on their way. */
export function forecast(state, region, t, groups = state.groups) {
  let { owner } = region;
  let troops = Math.max(0, region.troops - leaving(state, region));
  let now = 0;
  const grow = (until) => {
    troops = grown(state, region, troops, until - now, owner);
    now = until;
  };
  const arrivals = groups
    .filter((g) => g.to === region.id && arrivalOf(state, g) <= t)
    .sort((a, b) => arrivalOf(state, a) - arrivalOf(state, b));
  for (const g of arrivals) {
    grow(arrivalOf(state, g));
    if (g.owner === owner) troops += g.count;
    else ({ owner, troops } = strike(state, owner, troops, g.owner, g.count));
  }
  grow(t);
  return { owner, troops: Math.floor(troops) };
}

export function decide(state, me, level) {
  const mine = state.regions.filter((r) => r.owner === me);
  const busy = new Set(); // regions already used, or needed at home, this time
  const commands = [];
  const send = (sources, to, half = false) => {
    commands.push({ type: 'send', owner: me, from: sources.map((r) => r.id), to: to.id, half });
    sources.forEach((r) => busy.add(r.id));
  };

  defend(state, me, level, mine, busy, send);
  for (let i = 0; i < level.actions; i++) {
    const plans = findAttacks(state, me, level, mine, busy, commands);
    const shelling = i === 0 && shell(state, me, level, mine, busy, plans);
    let plan;
    if (level.lookahead) plan = bestByLookahead(state, me, level, shelling ? [shelling, ...plans] : plans, commands);
    else plan = shelling || plans[Math.floor(random(state) * Math.min(level.pickFrom, plans.length))];
    if (!plan) break;
    if (plan.bombard) commands.push({ type: 'bombard', owner: me, to: plan.target.id });
    send(plan.sources, plan.target, plan.half);
  }
  if (!commands.length && level.regroup) regroup(state, me, mine, busy, send);
  return commands;
}

function defend(state, me, level, mine, busy, send) {
  for (const region of mine) {
    const hostile = state.groups.filter((g) => g.to === region.id && g.owner !== me);
    if (!hostile.length || random(state) > level.defend) continue;
    busy.add(region.id); // keep its garrison at home
    const last = Math.max(...hostile.map((g) => arrivalOf(state, g)));
    const helpers = mine
      .filter((r) => r !== region && !busy.has(r.id) && freeTroops(state, r) >= 4 * unitOf(state))
      .sort((a, b) => eta(state, a, region) - eta(state, b, region));
    const sent = [];
    let help = 0;
    for (const helper of helpers) {
      const outcome = forecast(state, region, Math.max(last, eta(state, helper, region)) + 0.05);
      if (outcome.owner === me && help === 0) break; // it will hold on its own
      sent.push(helper);
      help += freeTroops(state, helper);
      if (help > outcome.troops + level.margin * unitOf(state)) {
        send(sent, region);
        break;
      }
      if (sent.length >= level.sources) break; // cannot be saved
    }
  }
}

/**
 * The Bombard boost: spend a shot when it opens the way for an attack that is out of reach without it.
 * The troops set off right after the shot, before the rival can recover.
 */
function shell(state, me, level, mine, busy, without) {
  if (!(state.players[me].shots > 0)) return null;
  const worthIt = state.regions
    .filter((r) => r.owner !== me && r.owner !== NEUTRAL && troopsIn(r) >= r.cap * 0.25)
    .sort((a, b) => troopsIn(b) - troopsIn(a))
    .slice(0, 3);
  if (!worthIt.length) return null;
  for (const target of worthIt) {
    if (without.some((p) => p.target === target)) continue;
    const weakened = { ...target, troops: target.troops * (1 - BOOSTS.bombard.damage) };
    const imagined = { ...state, regions: state.regions.map((r) => (r === target ? weakened : r)) };
    const plan = findAttacks(imagined, me, level, mine, busy, []).find((p) => p.target === weakened);
    if (plan) return { ...plan, bombard: true };
  }
  return null;
}

function findAttacks(state, me, level, mine, busy, commands) {
  const { unit, settle } = MODES[state.mode];
  const ready = mine.filter((r) => !busy.has(r.id) && freeTroops(state, r) >= 3 * unit);
  if (!ready.length) return [];
  const visible = level.foresight ? state.groups : state.groups.filter((g) => g.owner === me);
  // Places that are nearly full hardly grow any more. Once most of ours are full, stop being careful and let as
  // many as needed team up. This is also what keeps evenly matched rivals from staring at each other.
  const full = mine.filter((r) => nearlyFull(state, r)).length;
  const bold = full >= mine.length / 2;
  const maxSources = bold ? Math.max(level.sources, Math.min(4, full)) : level.sources;
  const edge = bold ? 1 : level.edge;
  const guard = bold ? 0 : level.guard;

  // Early on, grow into cheap neutral ground. Rivals become targets once there is something to fight with.
  const settling = state.time < settle || (mine.length < 3 && state.time < settle * 2);

  const plans = [];
  for (const target of state.regions) {
    if (target.owner === me || commands.some((c) => c.to === target.id)) continue;
    if (settling && target.owner !== NEUTRAL) continue;
    const rivals = state.groups.filter((g) => g.to === target.id && g.owner !== me && g.owner !== target.owner);
    const sources = [];
    let strength = 0;
    for (const source of [...ready].sort((a, b) => eta(state, a, target) - eta(state, b, target)).slice(0, maxSources)) {
      sources.push(source);
      strength += freeTroops(state, source);
      const time = eta(state, source, target) + MARCH_TIME; // when the last row is in
      // Patience: somebody else is about to hit this region, so arrive after them, not before.
      if (level.patience && rivals.some((g) => arrivalOf(state, g) > eta(state, source, target) - 0.3)) continue;
      const outcome = forecast(state, target, time, visible);
      if (outcome.owner === me) break; // already on its way to being ours
      // Against a rival, wait until clearly stronger: they can send help too.
      const need = outcome.troops * armorOf(state, outcome.owner) * (target.owner === NEUTRAL ? 1 : edge) + level.margin * unit + 1;
      if (strength < need) continue;
      const half = sources.reduce((sum, r) => sum + Math.floor(freeTroops(state, r) / 2), 0) >= need;
      if (!half && random(state) < guard && sources.some((r) => exposed(state, me, r, target))) continue;
      let score = worth(target) / (need + (time * 2 + 2) * unit);
      if (target.owner !== NEUTRAL) score *= 1.5; // also takes growth away from a rival
      if (level.patience && rivals.length) score *= 1.3;
      plans.push({ target, sources: [...sources], half, score });
      break;
    }
  }
  return plans.sort((a, b) => b.score - a.score);
}

/**
 * Think ahead: imagine each promising attack, and also waiting, a few seconds into the future with
 * everybody playing sensibly, and keep whichever leaves us best off. The imagined match uses its
 * own dice, so this cannot peek at what will really happen.
 */
function bestByLookahead(state, me, level, plans, already) {
  const { seconds, candidates } = level.lookahead;
  const diceSeed = Math.floor(random(state) * 2 ** 31);
  const imagine = (plan) => {
    const copy = structuredClone(state);
    copy.seed = diceSeed;
    copy.rows = 3; // coarser marches: just as many troops in just as much time, but far less to work out
    for (const player of copy.players) {
      player.level = 'normal';
      player.nextThink = copy.time + between(copy, 0.3, 1.5);
    }
    for (const command of already) applyCommand(copy, command);
    if (plan?.bombard) applyCommand(copy, { type: 'bombard', owner: me, to: plan.target.id });
    if (plan) applyCommand(copy, { type: 'send', owner: me, from: plan.sources.map((r) => r.id), to: plan.target.id, half: plan.half });
    const end = copy.time + seconds;
    while (copy.time < end && copy.status === 'playing') {
      runComputerPlayers(copy);
      step(copy, 0.25);
    }
    return standing(copy, me);
  };
  let best = null;
  // In the imagined future we could always attack a moment later, so waiting tends to look equally
  // good. It has to be clearly better, or a winning player would wait forever.
  let bestValue = imagine(null) * WAIT_BIAS;
  for (const plan of plans.slice(0, candidates)) {
    const value = imagine(plan);
    if (value > bestValue) [best, bestValue] = [plan, value];
  }
  return best;
}

/** Our share of all power on the map: troops, plus the growth of the land held. */
function standing(state, me) {
  const power = state.players.map(() => 0);
  for (const r of state.regions) if (r.owner !== NEUTRAL) power[r.owner] += r.troops + worth(r) * 15;
  for (const g of state.groups) if (g.wait === 0) power[g.owner] += g.count;
  const rivals = power.filter((_, i) => i !== me);
  return power[me] / (power[me] + rivals.reduce((a, b) => a + b, 0) + 1);
}

/** Could a rival nearby walk straight in if this region sent all its troops away? */
function exposed(state, me, source, target) {
  return state.regions.some((r) => {
    if (r.owner === me || r.owner === NEUTRAL || r === target) return false;
    const time = eta(state, r, source);
    return time < GUARD_TIME && troopsIn(r) > source.rate * time + 5 * unitOf(state);
  });
}

/** Nothing to attack: move a big garrison from the back towards the front line. */
function regroup(state, me, mine, busy, send) {
  const enemies = state.regions.filter((r) => r.owner !== me && r.owner !== NEUTRAL);
  if (!enemies.length || mine.length < 2) return;
  const danger = (r) => Math.min(...enemies.map((e) => eta(state, r, e)));
  const front = mine.reduce((a, b) => (danger(b) < danger(a) ? b : a));
  const back = mine.find((r) => r !== front && !busy.has(r.id) && freeTroops(state, r) >= r.cap * 0.5 && danger(r) > danger(front) + 1);
  const coming = state.groups.filter((g) => g.owner === me && g.to === front.id).reduce((sum, g) => sum + g.count, 0);
  if (back && front.troops + coming < front.cap * 1.5) send([back], front);
}
