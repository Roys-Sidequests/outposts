import test from 'node:test';
import assert from 'node:assert/strict';
import { MARCH_TIME, NEUTRAL } from '../src/config.js';
import { applyCommand, createMatch, fight, rowsOf, step, troopsIn } from '../src/rules.js';

/** A small hand-made match. Each region is [owner, troops, x, y, size]. */
function match(...list) {
  const regions = list.map(([owner, troops, x, y = 100, size = 'medium'], id) =>
    ({ id, owner, troops, x, y, size, r: 27 }));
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

test('troops march in 5 rows, one behind the other', () => {
  assert.deepEqual(rowsOf(10), [2, 2, 2, 2, 2]);
  assert.deepEqual(rowsOf(100), [20, 20, 20, 20, 20]);
  assert.deepEqual(rowsOf(12), [3, 3, 2, 2, 2]);
  assert.deepEqual(rowsOf(3), [1, 1, 1]);
  const m = match([0, 10, 50], [NEUTRAL, 50, 350], far);
  send(m, 0, [0], 1);
  run(m, 4);
  const xs = m.groups.map((g) => g.x);
  assert.equal(xs.length, 5);
  for (let i = 1; i < 5; i++) assert.ok(xs[i - 1] - xs[i] > 5, 'each row walks clear of the next');
});

test('rows hit one after another, and leftover attackers capture the region', () => {
  const m = match([0, 20, 50], [NEUTRAL, 8, 150], far); // 5 rows of 4 against 8: the third row takes it
  send(m, 0, [0], 1);
  const seen = [];
  while (m.groups.length) for (const e of step(m, 1 / 60)) if (e.region === 1) seen.push(e.type);
  assert.deepEqual(seen, ['hit', 'hit', 'captured', 'reinforced', 'reinforced']);
  assert.equal(m.regions[1].owner, 0);
  assert.ok(m.regions[1].troops >= 12 && m.regions[1].troops < 13.5); // 12, plus growth since the capture
});

test('an emptied region is still yours and starts again from 0', () => {
  const m = match([0, 20.9, 50], [NEUTRAL, 8, 150], far);
  send(m, 0, [0], 1);
  run(m, MARCH_TIME + 0.05);
  assert.deepEqual([m.regions[0].owner, troopsIn(m.regions[0])], [0, 0]);
  run(m, 3);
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
  assert.deepEqual(seen, [16, 12, 8, 4, 0]);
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
  send(m, 0, [0], 2); // 16 are still inside when the first 8 attackers arrive
  const seen = [];
  while (m.regions[0].owner === 0) seen.push(...step(m, 1 / 60).filter((e) => e.region === 0));
  assert.ok(seen.filter((e) => e.type === 'hit').length >= 1);
  assert.ok(!m.groups.some((g) => g.owner === 0 && g.wait > 0));
});

test('too few attackers only weaken the region', () => {
  const m = match([0, 5, 50], [NEUTRAL, 8, 150], far);
  send(m, 0, [0], 1);
  run(m, 6);
  assert.equal(m.regions[1].owner, NEUTRAL);
  assert.equal(m.regions[1].troops, 3);
});

test('an exact tie leaves the defender in place with nobody left; one more troop takes it', () => {
  const m = match([0, 8, 50], [NEUTRAL, 8, 150], far);
  send(m, 0, [0], 1);
  run(m, 6);
  assert.equal(m.regions[1].owner, NEUTRAL);
  assert.equal(m.regions[1].troops, 0);
  send(m, 0, [0], 1);
  run(m, 6);
  assert.equal(m.regions[1].owner, 0);
});

test('troops sent to an own region are added, even above 50', () => {
  const m = match([0, 20, 50], [0, 50, 150], far);
  send(m, 0, [0], 1);
  run(m, 6);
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

test('regions grow by size and stop at 50; neutral regions never grow', () => {
  const m = match([0, 10, 50, 100, 'small'], [0, 10, 150, 100, 'medium'], [0, 10, 250, 100, 'large'], [NEUTRAL, 10, 350], [1, 49, 50, 500]);
  run(m, 10);
  const grown = m.regions.map((r) => Math.round(r.troops * 10) / 10);
  assert.deepEqual(grown, [17, 20, 25, 10, 50]);
});

test('All sends every troop, Half sends half rounded down', () => {
  const m = match([0, 11, 50], [NEUTRAL, 8, 150], [0, 11, 50, 300], far);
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
  run(m, 6);
  assert.equal(m.status, 'lost');
  assert.equal(troopsIn(m.regions[0]) > 0, true);
});
