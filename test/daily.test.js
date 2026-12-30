import test from 'node:test';
import assert from 'node:assert/strict';
import { challenge, CYCLE, dailyOf, dayNumber, dayOf } from '../src/daily.js';
import { DAILY_SEEDS } from '../src/dailies.js';
import { dailyRecord, entryOf, readHistory, tally } from '../src/history.js';
import { newMatch } from '../src/match.js';

test('the daily challenge is the same for everybody all day, and another one tomorrow', () => {
  assert.equal(dayOf(new Date(2026, 2, 9, 0, 1)), '2026-03-09');
  assert.equal(dayOf(new Date(2026, 2, 9, 23, 59)), '2026-03-09');
  assert.deepEqual(newMatch(dailyOf('2026-03-09')), newMatch(dailyOf('2026-03-09')));
  assert.notEqual(dailyOf('2026-03-09').mapId, dailyOf('2026-03-10').mapId);
  assert.equal(dayNumber('2027-01-01') - dayNumber('2026-12-31'), 1);
  for (const bad of ['', '2026-3-9', '2026-13-01', null, undefined]) assert.ok(Number.isNaN(dayNumber(bad)), String(bad));
});

test('weekends are hard, Mondays easy, and every board comes round equally often', () => {
  assert.deepEqual(['2026-03-07', '2026-03-08', '2026-03-09', '2026-03-11'].map((d) => dailyOf(d).difficulty), ['hard', 'hard', 'easy', 'normal']);
  const count = {};
  for (let n = 0; n < CYCLE; n++) count[challenge(n).mapId] = (count[challenge(n).mapId] ?? 0) + 1;
  assert.deepEqual(Object.values(count), Array(15).fill(14));
  assert.equal(new Set(DAILY_SEEDS).size, CYCLE);
  assert.equal(DAILY_SEEDS.length, CYCLE);
});

const win = (time, day = 0, mode = 'standard') => ['east', 'easy', mode, 1, 1, time, day];
const loss = ['east', 'easy', 'standard', 1, 0, 50, 0];

test('stats count wins, streaks and best times', () => {
  assert.deepEqual(tally([]), { played: 0, won: 0, streak: 0, longest: 0, best: { standard: null, extended: null } });
  assert.deepEqual(tally([win(90), win(70), win(300, 0, 'extended'), loss, win(80)]),
    { played: 5, won: 4, streak: 1, longest: 3, best: { standard: 70, extended: 300 } });
});

test('winning the daily on days in a row counts up, also while today is still open', () => {
  const list = [win(90, '2026-02-27'), win(95, '2026-02-28'), win(80, '2026-02-28'), win(99, '2026-03-01'), loss];
  assert.deepEqual(dailyRecord(list, '2026-03-01'), { best: 99, streak: 3, longest: 3 });
  assert.deepEqual(dailyRecord(list, '2026-03-02'), { best: null, streak: 3, longest: 3 });
  assert.deepEqual(dailyRecord(list, '2026-03-03'), { best: null, streak: 0, longest: 3 });
  assert.equal(dailyRecord(list, '2026-02-28').best, 80);
});

test('history survives being stored, and damaged history is left out', () => {
  const match = { ...newMatch({ opponents: 2, difficulty: 'hard', seed: 5 }), status: 'won', time: 61.23 };
  const entry = entryOf(match, '2026-03-09');
  assert.deepEqual(readHistory(JSON.stringify([entry, null, 7, ['east'], [...entry.slice(0, 6), 'x'], entryOf(match, null)])), [entry, entryOf(match, null)]);
  for (const text of [null, '', 'x', '{}', '7']) assert.deepEqual(readHistory(text), []);
});
