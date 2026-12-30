import test from 'node:test';
import assert from 'node:assert/strict';
import { NEUTRAL } from '../src/config.js';
import { troopTotals } from '../src/fog.js';
import { newMatch } from '../src/match.js';
import { applyCommand, step, troopsIn } from '../src/rules.js';

const fresh = (fog) => newMatch({ opponents: 1, difficulty: 'easy', seed: 5, boost: 'none', fog });

test('the bar counts troops, not places, and marching troops too', () => {
  const match = fresh(false);
  match.regions.forEach((r, i) => { r.owner = i < 2 ? 0 : i === 2 ? 1 : NEUTRAL; r.troops = i < 2 ? 10 : i === 2 ? 60 : 5; });
  const neutral = (match.regions.length - 3) * 5;
  assert.deepEqual(troopTotals(match, 0), [20, 60, neutral]);
  applyCommand(match, { type: 'send', owner: 0, from: [0], to: 1 });
  assert.equal(troopTotals(match, 0)[0], 20, 'ordered, not yet gone');
  for (let i = 0; i < 20; i++) step(match, 1 / 20);
  assert.ok(troopsIn(match.regions[0]) < 10, 'some are on the road');
  assert.ok(troopTotals(match, 0)[0] >= 20);
});

test('in fog the bar gives nothing away about hidden places, until the match is over', () => {
  const match = fresh(true);
  const rival = match.regions.find((r) => r.owner === 1);
  const before = troopTotals(match, 0);
  rival.troops += 30;
  assert.deepEqual(troopTotals(match, 0), before);
  match.status = 'lost';
  assert.equal(troopTotals(match, 0)[1], troopsIn(rival));
});
