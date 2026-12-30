import test from 'node:test';
import assert from 'node:assert/strict';
import { AI_LEVELS, MODES } from '../src/config.js';
import { LADDER, SETS } from '../src/ladder.js';
import { mapById } from '../src/map.js';
import { newMatch } from '../src/match.js';
import { isOpen, nextLevel, readStars, starsFor } from '../src/progress.js';

test('every level can be played and has sensible star times', () => {
  assert.equal(new Set(LADDER.map((l) => l.seed)).size, LADDER.length);
  for (const l of LADDER) {
    assert.ok(mapById(l.mapId) && Object.hasOwn(AI_LEVELS, l.difficulty) && Object.hasOwn(MODES, l.mode));
    assert.ok([1, 2, 3].includes(l.opponents) && l.stars[0] >= 60 && l.stars[1] > l.stars[0]);
  }
});

test('a level is the same every time, whichever boost you bring', () => {
  const one = newMatch({ ...LADDER[9], boost: 'none' });
  const two = newMatch({ ...LADDER[9], boost: 'rampart' });
  assert.deepEqual(one.regions, two.regions);
  assert.deepEqual(one.players.slice(1), two.players.slice(1));
});

test('stars: 3 for a fast win, 2 for a good one, 1 for any', () => {
  const [three, two] = LADDER[0].stars;
  assert.deepEqual([three, three + 0.1, two, two + 0.1, 9999].map((t) => starsFor(1, t)), [3, 2, 2, 1, 1]);
});

test('winning a level opens the next one; damaged progress never opens too much or crashes', () => {
  const fresh = readStars(null);
  assert.deepEqual([fresh.length, nextLevel(fresh), isOpen(fresh, 1), isOpen(fresh, 2)], [LADDER.length, 1, true, false]);
  const some = readStars('[3,1]');
  assert.deepEqual([nextLevel(some), isOpen(some, 3), isOpen(some, 4)], [3, true, false]);
  assert.deepEqual([0, 1, 2].map((set) => nextLevel(LADDER.map(() => 1), set)), [25, 43, 61]);
  assert.deepEqual([SETS[0][0], SETS[1][0], SETS[2][0], SETS[2][1]], [1, SETS[0][1] + 1, SETS[1][1] + 1, LADDER.length]);
  assert.deepEqual([nextLevel(fresh, 1), isOpen(fresh, 26), isOpen(fresh, 27)], [26, true, false], 'the second set starts open');
  const before = readStars(JSON.stringify(Array(25).fill(2))); // stars from when there were 25 levels
  assert.deepEqual([before.length, before[24], before[25]], [LADDER.length, 2, 0]);
  for (const text of ['', 'x', '7', '{}', 'null', '[9,"3",null]']) assert.deepEqual(readStars(text), fresh, text);
});
