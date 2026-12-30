import test from 'node:test';
import assert from 'node:assert/strict';
import { advance, newMatch } from '../src/match.js';
import { pack, unpack } from '../src/save.js';

const midMatch = (difficulty = 'hard', seconds = 20, mode = 'standard') => {
  const match = newMatch({ opponents: 3, mode, boost: 'nolimit', difficulty, seed: 42 });
  for (let i = 0; i < seconds * 60 && match.status === 'playing'; i++) advance(match, 1 / 60);
  return match;
};

test('a saved match comes back exactly, with troops on the march and the Half/All choice', () => {
  const match = midMatch();
  while (!match.groups.length) advance(match, 1 / 60);
  assert.deepEqual(unpack(pack(match, true)), { match, half: true, level: null, day: null });
  assert.equal(unpack(pack(match, true, 4)).level, 4);
  assert.equal(unpack(pack(match, true, null, '2026-03-09')).day, '2026-03-09');
  for (const odd of ['2026-3-9', 'today', 7, {}, '2026-99-99']) assert.equal(unpack(pack(match, true, null, odd)).day, null);
  for (const odd of [0, 99, 'length', '4x', {}]) assert.equal(unpack(pack(match, true, odd)).level, null);
  assert.equal(unpack(JSON.stringify({ match, half: true })).level, null, 'saved before the ladder');
  assert.equal(unpack(pack(match, false)).half, false);
  const long = midMatch('normal', 20, 'extended');
  assert.deepEqual(unpack(pack(long, false)).match, long);
});

for (const difficulty of ['easy', 'normal', 'hard']) {
  test(`a resumed ${difficulty} match plays on just as if it had never been closed`, () => {
    const match = midMatch(difficulty);
    const { match: resumed } = unpack(pack(match, false));
    for (let i = 0; i < 20 * 60; i++) {
      advance(match, 1 / 60);
      advance(resumed, 1 / 60);
    }
    assert.deepEqual(resumed, match);
  });
}

test('a match saved by the last few versions can still be resumed', () => {
  const match = midMatch();
  while (!match.groups.length) advance(match, 1 / 60);
  match.players.forEach((p) => { p.boost = 'nolimit'; p.shots = 0; });
  match.regions.forEach((r) => { r.fort = false; });
  match.groups.forEach((g) => { g.turned = false; g.supply = false; g.landing = false; });
  match.regions.forEach((r) => Object.assign(r, { supply: null, keep: 0, supplyWait: 0 }));
  const old = structuredClone(match);
  old.version = 7;
  old.groups.forEach((g) => { delete g.landing; });
  assert.deepEqual(unpack(pack(old, false)).match, match);
  old.version = 6;
  delete old.fog;
  old.regions.forEach((r) => { delete r.supply; delete r.keep; delete r.supplyWait; });
  old.groups.forEach((g) => { delete g.supply; });
  assert.deepEqual(unpack(pack(old, false)).match, match);
  old.version = 5;
  old.regions.forEach((r) => { delete r.fort; delete r.area; });
  old.groups.forEach((g) => { delete g.turned; });
  assert.deepEqual(unpack(pack(old, false)).match, match);
  old.version = 4;
  old.players.forEach((p) => { delete p.shots; });
  assert.deepEqual(unpack(pack(old, false)).match, match);
});

test('fog and supply lines survive closing the app, and the match plays on the same', () => {
  const match = newMatch({ opponents: 2, difficulty: 'normal', fog: true, seed: 8 });
  while (!match.regions.some((r) => r.supply !== null) && match.time < 300) advance(match, 1 / 30);
  assert.ok(match.regions.some((r) => r.supply !== null), 'a rival set up a line');
  const { match: resumed } = unpack(pack(match, false));
  for (let i = 0; i < 600; i++) { advance(match, 1 / 60); advance(resumed, 1 / 60); }
  assert.deepEqual(resumed, match);
});

test('a finished match is not offered again', () => {
  assert.equal(unpack(pack({ ...midMatch(), status: 'won' }, false)), null);
});

test('damaged or outdated saves are refused instead of crashing', () => {
  for (const text of ['', 'null', '{}', '[]', '7', '{"match":null}', '{"match":{}}', pack(midMatch(), false).slice(0, -40)]) {
    assert.equal(unpack(text), null, text.slice(0, 30));
  }
  const spoil = (change) => {
    const match = midMatch();
    while (!match.groups.length) advance(match, 1 / 60);
    change(match);
    assert.equal(unpack(pack(match, false)), null, String(change));
  };
  spoil((m) => { m.version = 0; });
  spoil((m) => { m.mapId = 'atlantis'; });
  spoil((m) => { m.groups[0].wait = null; });
  spoil((m) => { m.time = NaN; });
  spoil((m) => { m.seed = null; });
  spoil((m) => { m.regions[2].troops = null; });
  spoil((m) => { m.regions[2].troops = '12'; });
  spoil((m) => { m.regions[2].owner = 9; });
  spoil((m) => { m.regions[2].size = 'huge'; });
  spoil((m) => { m.regions[2].rate = null; });
  spoil((m) => { m.regions[2].cap = 0; });
  spoil((m) => { m.regions[2].kind = 'magic'; });
  spoil((m) => { m.mode = 'endless'; });
  spoil((m) => { m.players[0].boost = 'toString'; });
  spoil((m) => { delete m.groups[0].all; });
  spoil((m) => { m.players[0].shots = 2; });
  spoil((m) => { m.players[1].shots = -1; });
  spoil((m) => { m.regions[2].fort = 1; });
  spoil((m) => { m.regions[2].area = 7; });
  spoil((m) => { m.regions[2].supply = 99; });
  spoil((m) => { m.regions[2].keep = null; });
  spoil((m) => { m.fog = 'yes'; });
  spoil((m) => { m.regions.pop(); m.groups[0].to = m.regions.length; });
  spoil((m) => { m.groups[0].count = 0; });
  spoil((m) => { m.players[1].level = 'toString'; });
  spoil((m) => { m.players.length = 1; });
  spoil((m) => { m.regions.forEach((r) => { r.owner = 1; }); m.groups = []; });
});

test('a match saved on the old Europe map moves over to the new borders', () => {
  const match = newMatch({ mapId: 'europe', opponents: 2, difficulty: 'normal', seed: 3 });
  while (!match.groups.some((g) => g.wait === 0) && match.time < 60) advance(match, 1 / 30);
  const old = structuredClone(match);
  old.version = 7;
  old.height += 9;
  old.regions.forEach((r) => { r.x += 5; r.y -= 7; });
  old.groups.forEach((g) => { delete g.landing; g.x += 5; g.y -= 7; });
  const { match: moved } = unpack(pack(old, false));
  assert.deepEqual(moved.regions, match.regions);
  moved.groups.forEach((g, i) => assert.ok(Math.hypot(g.x - match.groups[i].x, g.y - match.groups[i].y) < 0.01));
  for (let i = 0; i < 600; i++) advance(moved, 1 / 30);
});
