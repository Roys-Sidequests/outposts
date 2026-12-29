import test from 'node:test';
import assert from 'node:assert/strict';
import { AREA_GROWTH, BOOSTS, MARCH_TIME, NEUTRAL, SUPPLY_EVERY } from '../src/config.js';
import { forecast } from '../src/ai.js';
import { applyCommand, arrivalOf, createMatch, fight, grown, heldUp, rowsOf, step, troopsIn } from '../src/rules.js';

/** A small hand-made match. Each region is [owner, troops, x, y, changes]. Nothing grows unless a test says so. */
function match(...list) {
  const regions = list.map(([owner, troops, x, y = 100, changes = {}], id) =>
    ({ id, owner, troops, x, y, size: 'medium', r: 27, rate: 0, cap: 1000, ...changes }));
  return createMatch({ map: { id: 'test', width: 400, height: 600, regions }, levels: [null, null, null], difficulty: 'easy', seed: 1 });
}
const run = (m, seconds) => {
  const events = [];
  for (let i = 0; i < seconds * 60; i++) events.push(...step(m, 1 / 60));
  return events;
};
const send = (m, owner, from, to, half = false) => applyCommand(m, { type: 'send', owner, from, to, half });
const far = [2, 30, 350, 550]; // keeps a match going when the first rival is beaten

test('troops cancel one for one', () => {
  assert.deepEqual(fight(10, 4), { attackers: 6, defenders: 0 });
  assert.deepEqual(fight(4, 10), { attackers: 0, defenders: 6 });
  assert.deepEqual(fight(7, 7), { attackers: 0, defenders: 0 });
});

test('troops march in 10 rows, one behind the other', () => {
  assert.deepEqual(rowsOf(100), Array(10).fill(10));
  assert.deepEqual(rowsOf(12), [2, 2, 1, 1, 1, 1, 1, 1, 1, 1]);
  assert.deepEqual(rowsOf(3), [1, 1, 1]);
  const m = match([0, 10, 50], [NEUTRAL, 50, 350], far);
  send(m, 0, [0], 1);
  run(m, MARCH_TIME + 0.5);
  const xs = m.groups.map((g) => g.x);
  assert.equal(xs.length, 10);
  for (let i = 1; i < 10; i++) assert.ok(xs[i - 1] - xs[i] > 5, 'each row walks clear of the next');
});

test('rows hit one after another, and leftover attackers capture the region', () => {
  const m = match([0, 20, 50], [NEUTRAL, 8, 150], far); // 10 rows of 2 against 8: the fifth row takes it
  send(m, 0, [0], 1);
  const seen = [];
  while (m.groups.length) for (const e of step(m, 1 / 60)) if (e.region === 1) seen.push(e.type);
  assert.deepEqual(seen, [...Array(4).fill('hit'), 'captured', ...Array(5).fill('reinforced')]);
  assert.equal(m.regions[1].owner, 0);
  assert.equal(m.regions[1].troops, 12);
});

test('an emptied region is still yours and starts again from 0', () => {
  const m = match([0, 20.9, 50], [NEUTRAL, 8, 150], far);
  send(m, 0, [0], 1);
  run(m, MARCH_TIME + 0.05);
  assert.deepEqual([m.regions[0].owner, troopsIn(m.regions[0])], [0, 0]);
  m.regions[0].rate = 1;
  run(m, 3.01);
  assert.equal(troopsIn(m.regions[0]), 3);
});

test('the number counts down row by row, exactly as the troops walk out', () => {
  const m = match([0, 20, 50], [NEUTRAL, 50, 350], far);
  send(m, 0, [0], 1);
  const seen = [troopsIn(m.regions[0])];
  for (let i = 0; i < (MARCH_TIME + 0.05) * 60; i++) {
    step(m, 1 / 60);
    const onTheRoad = m.groups.filter((g) => g.wait === 0).reduce((sum, g) => sum + g.count, 0);
    assert.equal(troopsIn(m.regions[0]) + onTheRoad, 20, 'nobody is counted twice or lost');
    if (troopsIn(m.regions[0]) !== seen.at(-1)) seen.push(troopsIn(m.regions[0]));
  }
  assert.deepEqual(seen, [18, 16, 14, 12, 10, 8, 6, 4, 2, 0]);
});

test('troops already ordered out cannot be sent twice', () => {
  const m = match([0, 20, 50], [NEUTRAL, 50, 350], far);
  send(m, 0, [0], 1);
  assert.deepEqual(send(m, 0, [0], 1), []);
  run(m, 3);
  assert.equal(m.groups.reduce((sum, g) => sum + g.count, 0), 20);
});

test('troops still inside defend; if the region falls, they never leave', () => {
  const m = match([0, 20, 50], [1, 40, 150], [NEUTRAL, 50, 350, 500]);
  send(m, 1, [1], 0);
  while (!m.groups.some((g) => g.left < 1)) step(m, 1 / 60);
  m.regions[0].troops = 20;
  send(m, 0, [0], 2); // most are still inside when the first attackers arrive
  const seen = [];
  while (m.regions[0].owner === 0) seen.push(...step(m, 1 / 60).filter((e) => e.region === 0));
  assert.ok(seen.filter((e) => e.type === 'hit').length >= 1);
  assert.ok(!m.groups.some((g) => g.owner === 0 && g.wait > 0));
});

test('too few attackers only weaken the region', () => {
  const m = match([0, 5, 50], [NEUTRAL, 8, 150], far);
  send(m, 0, [0], 1);
  run(m, 10);
  assert.equal(m.regions[1].owner, NEUTRAL);
  assert.equal(m.regions[1].troops, 3);
});

test('an exact tie leaves the defender in place with nobody left; one more troop takes it', () => {
  const m = match([0, 8, 50], [NEUTRAL, 8, 150], far);
  send(m, 0, [0], 1);
  run(m, 10);
  assert.equal(m.regions[1].owner, NEUTRAL);
  assert.equal(m.regions[1].troops, 0);
  m.regions[0].troops = 1;
  send(m, 0, [0], 1);
  run(m, 10);
  assert.equal(m.regions[1].owner, 0);
});

test('troops sent to an own region are added, even above its limit', () => {
  const m = match([0, 20, 50], [0, 50, 150, 100, { rate: 1, cap: 50 }], far);
  send(m, 0, [0], 1);
  run(m, 10);
  assert.equal(m.regions[1].troops, 70);
});

test('hostile groups that meet on the way cancel one for one', () => {
  const m = match([0, 20, 50], [1, 12, 350], far);
  send(m, 0, [0], 1);
  send(m, 1, [1], 0);
  while (m.groups.some((g) => g.owner === 1)) step(m, 1 / 60);
  assert.deepEqual(m.groups.reduce((sum, g) => ({ ...sum, [g.owner]: (sum[g.owner] ?? 0) + g.count }), {}), { 0: 8 });
});

test('armies whose paths cross fight one for one, even if neither was sent against the other', () => {
  // Player 0 walks left to right, player 1 top to bottom; their paths cross in the middle.
  for (const [mine, theirs] of [[100, 60], [10, 10], [3, 40], [20, 1]]) {
    const m = match([0, mine, 50, 300], [NEUTRAL, 15, 350, 300], [1, theirs, 200, 150], [NEUTRAL, 15, 200, 450]);
    send(m, 0, [0], 1);
    send(m, 1, [2], 3);
    let clashes = 0;
    while (m.groups.every((g) => g.left > 5)) {
      clashes += step(m, 1 / 60).filter((e) => e.type === 'clash').length;
      if (!m.groups.length) break;
    }
    const left = (owner) => m.groups.filter((g) => g.owner === owner).reduce((sum, g) => sum + g.count, 0);
    assert.ok(clashes > 0, `${mine} and ${theirs} met`);
    assert.equal(mine - left(0), theirs - left(1), 'both lose the same number');
  }
});

test('rows fight where their edges touch, and pass when they do not', () => {
  const pass = (apart) => {
    const m = match([0, 40, 50, 300], [NEUTRAL, 15, 350, 300], [1, 40, 350, 300 + apart], [NEUTRAL, 15, 50, 300 + apart]);
    send(m, 0, [0], 1);
    send(m, 1, [2], 3);
    return run(m, 9).some((e) => e.type === 'clash');
  };
  assert.equal(pass(22), true); // 4 soldiers are 19.5 wide, so these brush past each other
  assert.equal(pass(40), false);
});

test('friendly groups pass each other', () => {
  const m = match([0, 20, 50], [0, 12, 350], far);
  send(m, 0, [0], 1);
  send(m, 0, [1], 0);
  run(m, 20);
  assert.equal(m.groups.length, 0);
  assert.ok(m.regions[0].owner === 0 && m.regions[1].owner === 0);
});

test('every place grows at its own speed; neutral places never grow', () => {
  const m = match([0, 10, 50, 100, { rate: 0.5 }], [0, 10, 150, 100, { rate: 2 }], [NEUTRAL, 10, 350, 100, { rate: 2 }], far);
  run(m, 10);
  assert.deepEqual(m.regions.slice(0, 3).map((r) => Math.round(r.troops * 10) / 10), [15, 30, 10]);
});

test('growth is at full speed up to half the limit, then slows down and stops at the limit', () => {
  const m = match([0, 0, 50, 100, { rate: 2, cap: 100 }], [1, 5, 350], far);
  const at = (seconds) => grown(m, m.regions[0], 0, seconds);
  assert.equal(at(25), 50);
  const gains = [25, 30, 35, 40, 45].map((t) => at(t + 5) - at(t));
  assert.ok(gains[0] < 10, 'slower than the first half');
  for (let i = 1; i < gains.length; i++) assert.ok(gains[i] < gains[i - 1], 'slower and slower');
  assert.ok(at(60) < 100 && at(100) === 100 && at(1000) === 100);
});

test('with the No limit boost a place grows on past its limit, more slowly', () => {
  const m = match([0, 100, 50, 100, { rate: 2, cap: 100 }], [1, 100, 350, 100, { rate: 2, cap: 100 }], far);
  m.players[0].boost = 'nolimit';
  run(m, 20);
  assert.ok(Math.abs(m.regions[0].troops - (100 + 20 * 2 * BOOSTS.nolimit.overLimit)) < 0.001);
  assert.equal(m.regions[1].troops, 100);
});

test('growth adds up the same in many small steps as in one big one', () => {
  const m = match([0, 3, 50, 100, { rate: 1.5, cap: 40 }], far);
  m.players[0].boost = 'nolimit';
  let troops = 3;
  for (let i = 0; i < 6000; i++) troops = grown(m, m.regions[0], troops, 1 / 60);
  assert.ok(troops > 45 && Math.abs(troops - grown(m, m.regions[0], 3, 100)) < 0.001);
});

test('it always takes 5 seconds until everybody has left, however many there are', () => {
  for (const troops of [2, 7, 40, 900]) {
    const m = match([0, troops, 50], [NEUTRAL, 9999, 350], far);
    send(m, 0, [0], 1);
    run(m, 4.9);
    assert.ok(troopsIn(m.regions[0]) > 0, `${troops}: the last ones are still inside`);
    run(m, 0.15);
    assert.equal(troopsIn(m.regions[0]), 0);
  }
});

test('troops who join while everybody is leaving go along, so the place really ends up empty', () => {
  const m = match([0, 40, 50, 100, { rate: 2, cap: 100 }], [NEUTRAL, 9999, 350], far);
  send(m, 0, [0], 1);
  run(m, 2);
  m.regions[0].troops += 10; // friends who walk in meanwhile
  run(m, MARCH_TIME - 2 + 0.02);
  assert.ok(m.regions[0].troops < 0.1);
  const marching = m.groups.reduce((sum, g) => sum + g.count, 0);
  assert.equal(marching, 50);
});

test('All sends every troop, Half sends half rounded down', () => {
  const m = match([0, 11, 50], [NEUTRAL, 8, 350], [0, 11, 50, 300], far);
  send(m, 0, [0], 1);
  send(m, 0, [2], 1, true);
  assert.equal(m.groups.filter((g) => g.from === 0).reduce((n, g) => n + g.count, 0), 11);
  assert.equal(m.groups.filter((g) => g.from === 2).reduce((n, g) => n + g.count, 0), 5);
  while (m.groups.some((g) => g.wait > 0)) step(m, 1 / 60);
  assert.deepEqual(m.regions.slice(0, 3).map(troopsIn), [0, 8, 6]);
});

test('nobody can send from a region they do not own, or from a region to itself', () => {
  const m = match([0, 20, 50], [1, 20, 150], far);
  send(m, 0, [1], 0);
  send(m, 0, [0], 0);
  assert.equal(m.groups.length, 0);
  send(m, 0, [0, 0, 1], 2); // listed twice counts once
  assert.equal(new Set(m.groups.map((g) => g.march)).size, 1);
});

test('you win when no rival regions or troops are left, not before', () => {
  const m = match([0, 40, 50], [1, 5, 150], [NEUTRAL, 14, 350, 550]);
  send(m, 1, [1], 2); // the rival still has troops on the road
  send(m, 0, [0], 1);
  while (m.regions[1].owner !== 0) step(m, 1 / 60);
  assert.equal(m.status, 'playing');
  run(m, 30);
  assert.equal(m.status, 'won');
});

test('you lose when you have no regions and no troops left', () => {
  const m = match([0, 2, 50], [1, 40, 150]);
  send(m, 1, [1], 0);
  run(m, 10);
  assert.equal(m.status, 'lost');
  assert.equal(troopsIn(m.regions[0]) > 0, true);
});

/** Gives a player of a hand-made match a boost, as createMatch would. */
const boost = (m, owner, id) => Object.assign(m.players[owner], { boost: id, shots: BOOSTS[id].shots ?? 0 });

test('No limit: full speed nearly all the way up to the limit', () => {
  const m = match([0, 0, 50, 100, { rate: 2, cap: 100 }], [1, 0, 350, 100, { rate: 2, cap: 100 }], far);
  boost(m, 0, 'nolimit');
  run(m, 50);
  assert.ok(m.regions[0].troops > 95 && m.regions[1].troops < 90);
});

test('War Drums: grows faster, but not past the limit', () => {
  const m = match([0, 0, 50, 100, { rate: 1, cap: 100 }], far);
  boost(m, 0, 'drums');
  assert.ok(Math.abs(grown(m, m.regions[0], 0, 10) - 10 * BOOSTS.drums.growth) < 1e-9);
  assert.equal(grown(m, m.regions[0], 0, 9999), 100);
});

test('Forced March: arrives sooner, but everybody still takes 5 seconds to leave', () => {
  const firstHit = (id) => {
    const m = match([0, 20, 50], [NEUTRAL, 500, 350], far);
    boost(m, 0, id);
    send(m, 0, [0], 1);
    run(m, 4.9);
    assert.ok(troopsIn(m.regions[0]) > 0);
    while (m.regions[1].troops === 500) step(m, 1 / 60);
    return m.time;
  };
  assert.ok(Math.abs(firstHit('none') / firstHit('march') - BOOSTS.march.speed) < 0.02);
});

test('Rampart: 5 attackers fall for every 4 defenders, whatever the size of the rows', () => {
  const attack = (attackers) => {
    const m = match([1, attackers, 50], [0, 40, 150], [0, 1, 350, 550], far);
    boost(m, 0, 'rampart');
    send(m, 1, [0], 1);
    run(m, 12);
    return m.regions[1];
  };
  assert.deepEqual([attack(25).owner, Math.round(attack(25).troops)], [0, 20]);
  assert.equal(attack(48).owner, 0);
  assert.equal(attack(52).owner, 1);
  const beaten = attack(100);
  assert.ok(beaten.owner === 1 && Math.abs(beaten.troops - 50) <= 2, String(beaten.troops));
  assert.ok(Number.isInteger(beaten.troops));
});

test('Rampart protects places only, not troops on the road, and not your targets', () => {
  const m = match([0, 20, 50], [1, 12, 350], far);
  boost(m, 0, 'rampart');
  send(m, 0, [0], 1);
  send(m, 1, [1], 0);
  while (m.groups.some((g) => g.owner === 1)) step(m, 1 / 60);
  assert.equal(m.groups.reduce((sum, g) => sum + g.count, 0), 8);
});

test('Bombard: wipes out half the troops in a rival place, twice a match, and never captures', () => {
  const m = match([0, 20, 50], [1, 41, 150], [NEUTRAL, 10, 350], far);
  const fire = (to, owner = 0) => applyCommand(m, { type: 'bombard', owner, to });
  assert.deepEqual(fire(1), [], 'only with the boost');
  boost(m, 0, 'bombard');
  for (const to of [0, 2, 99]) assert.deepEqual(fire(to), [], 'not your own, not neutral, not nowhere');
  assert.equal(m.players[0].shots, 2, 'a shot that cannot be fired is not used up');
  assert.deepEqual(fire(1), [{ type: 'bombarded', region: 1, owner: 0, lost: 21 }]);
  assert.equal(m.regions[1].troops, 20);
  fire(1);
  assert.deepEqual([m.regions[1].owner, m.regions[1].troops, m.players[0].shots], [1, 10, 0]);
  assert.deepEqual(fire(1), []);
});

test('Bombard also hits those still waiting to leave: nobody is counted twice', () => {
  const m = match([1, 40, 50], [NEUTRAL, 500, 350], far);
  boost(m, 0, 'bombard');
  m.regions.push({ ...m.regions[1], id: 3, x: 50, y: 500, owner: 0, troops: 5 });
  send(m, 1, [0], 1);
  run(m, 2);
  const inside = troopsIn(m.regions[0]);
  applyCommand(m, { type: 'bombard', owner: 0, to: 0 });
  run(m, 4);
  assert.equal(m.groups.reduce((sum, g) => sum + g.count, 0), 40 - Math.ceil(inside / 2));
});

const redirect = (m, owner, march, to, half = false) => applyCommand(m, { type: 'redirect', owner, march, to, half });
const total = (m, test) => m.groups.filter(test).reduce((sum, g) => sum + g.count, 0);

test('troops on the road turn to a new target from where they are, and those still inside follow', () => {
  const m = match([0, 40, 50, 100], [NEUTRAL, 500, 350, 100], [NEUTRAL, 10, 200, 400], far);
  send(m, 0, [0], 1);
  run(m, 2.5);
  const front = m.groups[0];
  const { x, y } = front;
  assert.equal(redirect(m, 0, front.march, 2).length, 1);
  assert.deepEqual([front.x, front.y], [x, y], 'nobody jumps');
  assert.ok(m.groups.every((g) => g.to === 2) && m.groups.some((g) => g.wait > 0));
  assert.ok(Math.abs(front.left - (Math.hypot(200 - x, 400 - y) - 27 / 2)) < 1e-9);
  run(m, 20);
  assert.deepEqual([m.regions[2].owner, m.regions[2].troops, m.regions[1].troops, m.regions[0].troops], [0, 30, 500, 0]);
});

test('Half splits an army: the back turns, the front walks on', () => {
  const m = match([0, 40, 50, 100], [NEUTRAL, 500, 350, 100], [NEUTRAL, 500, 50, 500], far);
  send(m, 0, [0], 1);
  run(m, MARCH_TIME + 0.1);
  redirect(m, 0, m.groups[0].march, 2, true);
  assert.deepEqual([total(m, (g) => g.to === 1), total(m, (g) => g.to === 2)], [20, 20]);
  assert.equal(new Set(m.groups.map((g) => g.march)).size, 2, 'two armies now');
  const leftOf = (to) => m.groups.filter((g) => g.to === to).map((g) => g.id);
  assert.ok(Math.max(...leftOf(1)) < Math.min(...leftOf(2)));
  // A last single row splits down the middle, and a single soldier cannot be split.
  m.groups = [{ ...m.groups[0], count: 5 }];
  redirect(m, 0, m.groups[0].march, 2, true);
  assert.deepEqual(m.groups.map((g) => [g.to, g.count]), [[1, 3], [2, 2]]);
  m.groups = [{ ...m.groups[0], count: 1 }];
  assert.deepEqual(redirect(m, 0, m.groups[0].march, 2, true), []);
});

test('called back home: nobody is lost, wherever they were', () => {
  const m = match([0, 40, 50, 100], [NEUTRAL, 500, 350, 100], far);
  send(m, 0, [0], 1);
  run(m, 2.5);
  redirect(m, 0, m.groups[0].march, 0);
  assert.ok(m.groups.every((g) => g.wait === 0));
  assert.equal(troopsIn(m.regions[0]) + total(m, () => true), 40);
  run(m, 10);
  assert.equal(m.regions[0].troops, 40);
});

test('an army can be split while it is still leaving, without counting anybody twice', () => {
  const m = match([0, 40, 50, 100, { rate: 1, cap: 100 }], [NEUTRAL, 500, 350, 100], [NEUTRAL, 500, 50, 500], far);
  send(m, 0, [0], 1);
  run(m, 1);
  redirect(m, 0, m.groups[0].march, 2, true);
  run(m, MARCH_TIME);
  assert.ok(m.regions[0].troops < 2.5);
  assert.equal(total(m, () => true), 40);
});

test('nobody can give orders to a rival army, to nowhere, or to one that is gone', () => {
  const m = match([0, 20, 50], [1, 20, 350], [NEUTRAL, 9, 200, 400], far);
  send(m, 1, [1], 0);
  const { march } = m.groups[0];
  for (const bad of [redirect(m, 0, march, 2), redirect(m, 1, march, 77), redirect(m, 1, 999, 2), redirect(m, 1, march, 0)]) assert.deepEqual(bad, []);
  assert.ok(m.groups.every((g) => g.to === 0));
});

test('a fort takes 3 attackers for every 2 defenders, whoever owns it, and Rampart adds to that', () => {
  const attack = (attackers, owner, id) => {
    const m = match([1, attackers, 50], [owner, 40, 150, 100, { fort: true }], [0, 1, 350, 550], far);
    boost(m, 0, id);
    send(m, 1, [0], 1);
    run(m, 12);
    return m.regions[1].owner;
  };
  for (const owner of [0, NEUTRAL]) assert.deepEqual([attack(57, owner, 'none'), attack(63, owner, 'none')], [owner, 1]);
  assert.deepEqual([attack(72, 0, 'rampart'), attack(79, 0, 'rampart')], [0, 1]);
});

test('holding a whole area makes it grow faster, until one place is lost', () => {
  const m = match([0, 0, 50, 100, { area: 0, rate: 1 }], [NEUTRAL, 5, 150, 100, { area: 0, rate: 1 }], [0, 0, 250, 100, { area: 1, rate: 1 }], [1, 9, 350, 100, { area: 1 }], [0, 30, 150, 300, { area: 2 }], [NEUTRAL, 5, 50, 500, { area: 2 }]);
  assert.equal(grown(m, m.regions[0], 0, 10), 10);
  send(m, 0, [4], 1);
  const events = run(m, 12);
  assert.deepEqual(events.filter((e) => e.type === 'area'), [{ type: 'area', area: 0, owner: 0 }]);
  assert.equal(grown(m, m.regions[0], 0, 10), 10 * AREA_GROWTH);
  assert.equal(grown(m, m.regions[2], 0, 10), 10, 'the other area is shared');
  m.regions[1].owner = 1;
  assert.equal(grown(m, m.regions[0], 0, 10), 10);
});

const supply = (m, owner, from, to) => applyCommand(m, { type: 'supply', owner, from, to });

test('a supply line passes on new troops and leaves the garrison at home', () => {
  const m = match([0, 20, 50, 100, { rate: 1, cap: 100 }], [0, 5, 200], far);
  assert.equal(supply(m, 0, 0, 1).length, 1);
  run(m, 30);
  assert.ok(m.regions[0].troops >= 20 && m.regions[0].troops < 20 + SUPPLY_EVERY + 1.1);
  const total = m.regions[0].troops + m.regions[1].troops + m.groups.reduce((sum, g) => sum + g.count, 0);
  assert.ok(Math.abs(total - 55) < 0.01, 'nobody lost, nobody counted twice');
  assert.ok(m.regions[1].troops > 20);
  supply(m, 0, 0, 0);
  run(m, 10);
  assert.equal(m.groups.length, 0);
  assert.ok(m.regions[0].troops > 29);
});

test('a full place keeps half its limit at home, so it grows at full speed again', () => {
  const m = match([0, 100, 50, 100, { rate: 1, cap: 100 }], [0, 5, 200], far);
  supply(m, 0, 0, 1);
  run(m, SUPPLY_EVERY + 0.1);
  assert.ok(m.regions[0].troops < 51.5);
});

test('a supply line ends when either end is lost, and only links your own places', () => {
  const m = match([0, 20, 50], [0, 5, 200], [1, 99, 350], [NEUTRAL, 5, 50, 500]);
  for (const [who, from, to] of [[0, 0, 2], [0, 0, 3], [1, 0, 1], [0, 2, 0], [0, 0, 99], [0, 0, 0]]) assert.deepEqual(supply(m, who, from, to), []);
  supply(m, 0, 0, 1);
  m.regions[1].owner = 1;
  run(m, 0.1);
  assert.equal(m.regions[0].supply, null);
  m.regions[1].owner = 0;
  supply(m, 0, 0, 1);
  send(m, 1, [2], 0);
  while (m.regions[0].owner === 0) step(m, 1 / 60);
  assert.equal(m.regions[0].supply, null);
});

test('two places cannot supply each other: the newer line wins', () => {
  const m = match([0, 20, 50], [0, 5, 200], far);
  supply(m, 0, 0, 1);
  supply(m, 0, 1, 0);
  assert.deepEqual(m.regions.slice(0, 2).map((r) => r.supply), [null, 0]);
});

test('sending everybody from a place with a supply line never sends anybody twice', () => {
  const m = match([0, 40, 50], [0, 5, 200], [NEUTRAL, 900, 350, 400], far);
  supply(m, 0, 0, 1);
  m.regions[0].keep = 10;
  send(m, 0, [0], 2);
  run(m, MARCH_TIME + 1);
  assert.equal(m.regions[0].troops + m.regions[1].troops - 5 + m.groups.reduce((sum, g) => sum + g.count, 0), 40);
});

test('a place grows nothing while a march walks out of it, and starts again when the last row has left', () => {
  const m = match([0, 40, 50, 100, { rate: 1, cap: 100 }], [0, 5, 350], far);
  applyCommand(m, { type: 'send', owner: 0, from: [0], to: 1, half: true });
  const all = () => m.regions[0].troops + m.groups.filter((g) => g.from === 0 && g.wait === 0).reduce((sum, g) => sum + g.count, 0);
  run(m, MARCH_TIME - 0.1);
  assert.ok(Math.abs(all() - 40) < 1e-6);
  run(m, 1.1);
  assert.ok(all() > 40.8);
});

test('a place grows nothing from the first row in to the last, whoever is walking in', () => {
  for (const attacker of [0, 1]) {
    const m = match([attacker, 20, 50], [0, 60, 150, 100, { rate: 1, cap: 200 }], far);
    send(m, attacker, [0], 1);
    const last = () => Math.max(...m.groups.map((g) => arrivalOf(m, g)));
    const first = () => Math.min(...m.groups.map((g) => arrivalOf(m, g)));
    run(m, first() - 0.05);
    assert.ok(m.regions[1].troops > 60, 'still growing while they are on the road');
    run(m, 0.1);
    const { troops } = m.regions[1];
    const landed = m.groups.reduce((sum, g) => sum + g.count, 0);
    assert.ok(heldUp(m).has(1));
    run(m, last() - 0.02);
    const now = m.groups.reduce((sum, g) => sum + g.count, 0);
    assert.ok(Math.abs(m.regions[1].troops - (troops + (attacker ? -1 : 1) * (landed - now))) < 1e-6);
    run(m, 0.5);
    assert.ok(!heldUp(m).has(1));
  }
});

test('troops that turn away let a place grow again, and supply lines never stop it', () => {
  const m = match([1, 20, 50], [0, 60, 150], far);
  send(m, 1, [0], 1);
  run(m, Math.min(...m.groups.map((g) => arrivalOf(m, g))) + 0.05);
  assert.ok(heldUp(m).has(1));
  applyCommand(m, { type: 'redirect', owner: 1, march: m.groups[0].march, to: 2, half: false });
  assert.ok(!heldUp(m).has(1));
  const s = match([0, 20, 50, 100, { rate: 2, cap: 100 }], [0, 5, 200], far);
  supply(s, 0, 0, 1);
  for (let i = 0; i < 1200; i++) { step(s, 1 / 60); assert.equal(heldUp(s).size, 0); }
});

test('the computer players foresee exactly what the pause does', () => {
  const m = match([1, 30, 50], [0, 60, 200, 100, { rate: 1, cap: 200 }], [0, 12, 350], far);
  send(m, 1, [0], 1);
  send(m, 0, [2], 1);
  const { troops } = forecast(m, m.regions[1], 12);
  run(m, 12);
  assert.ok(Math.abs(troops - m.regions[1].troops) <= 1.1, `${troops} foreseen, ${m.regions[1].troops} came true`);
});
