import test from 'node:test';
import assert from 'node:assert/strict';
import { decide } from '../src/ai.js';
import { AREAS } from '../src/areas.js';
import { AI_LEVELS, BOOSTS, HUMAN, MODES, NEUTRAL } from '../src/config.js';
import { sightOf, viewOf } from '../src/fog.js';
import { MAPS } from '../src/maps.js';
import { advance, drawBoosts, newMatch } from '../src/match.js';
import { inside, regionAt } from '../src/shapes.js';

test('every map can be played: right starts, sensible troops, all outlines in place', () => {
  for (const map of MAPS) {
    assert.ok(map.regions.length >= 12 && map.regions.length <= 20, map.name);
    for (const r of map.regions) {
      assert.ok(inside(r.rings, r), `${r.name}: its number sits inside its borders`);
      assert.ok(r.rings.flat().every((v, i) => v >= 0 && v <= (i % 2 ? map.height : map.width)), r.name);
    }
    for (let seed = 0; seed < 12; seed++) {
      const opponents = 1 + (seed % 3);
      const mode = seed % 2 ? 'extended' : 'standard';
      const scale = MODES[mode];
      const match = newMatch({ mapId: map.id, mode, opponents, difficulty: 'easy', seed });
      for (const r of match.regions) {
        assert.equal(regionAt(match, r).id, r.id, 'touching a number finds that place');
        if (r.owner === NEUTRAL) assert.ok(r.troops >= 3 * scale.neutral && r.troops <= 15 * scale.neutral);
        else assert.deepEqual([r.troops, r.kind], [scale.start, 'steady'], 'nobody starts with an advantage');
        assert.ok(r.rate > 0 && r.cap > r.troops, 'there is room to grow everywhere');
      }
      assert.ok(new Set(match.regions.map((r) => r.kind)).size === 3, 'fast, steady and deep places on every map');
      const forts = match.regions.filter((r) => r.fort);
      assert.ok(forts.length >= 1 && forts.length <= 2 && forts.every((r) => r.owner === NEUTRAL));
      for (let owner = 0; owner <= opponents; owner++) assert.equal(match.regions.filter((r) => r.owner === owner).length, 1);
      assert.ok(match.regions.find((r) => r.owner === HUMAN).y > map.height / 2, 'you start in the south');
    }
  }
});

for (const difficulty of Object.keys(AI_LEVELS)) {
  test(`${difficulty} computer players only make moves a human could make`, () => {
    const match = newMatch({ opponents: 3, difficulty, rivalBoosts: ['bombard', 'bombard', 'bombard'], seed: 7 });
    let moves = 0;
    for (let i = 0; i < 60 * 60 && match.status === 'playing'; i++) {
      if (i % 60 === 0) {
        for (let me = 1; me <= 3; me++) {
          for (const c of decide(structuredClone(match), me, AI_LEVELS[difficulty])) {
            moves++;
            if (c.type === 'bombard') {
              assert.ok(c.owner === me && ![me, NEUTRAL].includes(match.regions[c.to].owner) && match.players[me].shots > 0);
              continue;
            }
            if (c.type === 'supply') {
              assert.ok(c.owner === me && [c.from, c.to].every((id) => match.regions[id].owner === me));
              continue;
            }
            if (c.type === 'redirect') {
              assert.ok(c.owner === me && match.regions[c.to] && match.groups.some((g) => g.march === c.march && g.owner === me));
              continue;
            }
            assert.deepEqual(Object.keys(c).sort(), ['from', 'half', 'owner', 'to', 'type']);
            assert.ok(c.type === 'send' && c.owner === me && c.from.every((id) => match.regions[id].owner === me));
          }
        }
      }
      advance(match, 1 / 60);
    }
    assert.ok(moves > 0);
  });
}

test('you get the boost you picked, and each rival a different one from the same list', () => {
  const match = newMatch({ opponents: 2, difficulty: 'normal', boost: 'nolimit', rivalBoosts: ['bombard', 'march'], seed: 3 });
  assert.deepEqual(match.players.map((p) => [p.boost, p.shots]), [['nolimit', 0], ['bombard', 2], ['march', 0]]);
  assert.equal(newMatch({ opponents: 1, difficulty: 'easy', seed: 3 }).players[0].boost, 'none');
  const seen = new Set();
  for (let seed = 0; seed < 60; seed++) {
    const drawn = drawBoosts(3, seed);
    assert.equal(new Set(drawn).size, 3);
    drawn.forEach((id) => seen.add(id));
  }
  assert.deepEqual([...seen].sort(), Object.keys(BOOSTS).filter((id) => id !== 'none').sort());
});

test('every place belongs to exactly one area of its map', () => {
  for (const map of MAPS) {
    const listed = AREAS[map.id].flatMap((a) => a.places).sort();
    assert.deepEqual(listed, map.regions.map((r) => r.short).sort(), map.name);
  }
});

test('in fog, rivals decide without knowing anything they cannot see', () => {
  for (const difficulty of ['normal', 'hard']) {
    const match = newMatch({ opponents: 2, difficulty, fog: true, seed: 21 });
    for (let round = 0; round < 6; round++) {
      for (let i = 0; i < 12 * 30; i++) advance(match, 1 / 30);
      if (match.status !== 'playing') break;
      const sight = sightOf(match, 1);
      const other = structuredClone(match);
      // Change everything that is hidden from rival 1: its choices must stay the same.
      other.regions.forEach((r) => { if (!sight.place(r)) { r.troops = r.troops * 3 + 40; r.supply = null; } });
      other.groups = other.groups.filter(sight.group);
      assert.deepEqual(decide(viewOf(other, 1), 1, AI_LEVELS[difficulty]), decide(viewOf(match, 1), 1, AI_LEVELS[difficulty]));
      assert.ok(match.regions.every((r) => r.owner !== 1 || sight.place(r)));
    }
  }
});

test('fog lifts around your places and your troops on the road, and is gone without the setting', () => {
  const match = newMatch({ opponents: 1, difficulty: 'easy', fog: true, seed: 4 });
  const seen = () => match.regions.filter(sightOf(match, HUMAN).place).length;
  const atStart = seen();
  assert.ok(atStart > 1 && atStart < match.regions.length / 2);
  const mine = match.regions.find((r) => r.owner === HUMAN);
  const far = match.regions.filter((r) => !sightOf(match, HUMAN).place(r))[0];
  match.groups.push({ owner: HUMAN, wait: 0, x: far.x, y: far.y });
  assert.ok(sightOf(match, HUMAN).place(far) && mine);
  match.fog = false;
  assert.equal(seen(), match.regions.length);
});
