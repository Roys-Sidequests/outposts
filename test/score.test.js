import test from 'node:test';
import assert from 'node:assert/strict';
import { BARS, notesAt } from '../src/score.js';

test('the theme fills every bar, stays in key and only adds drums during a match', () => {
  const scale = [2, 4, 5, 7, 9, 10, 0, 1]; // D minor, with the C sharp of the A chord
  for (const lively of [true, false]) {
    for (let bar = 0; bar < BARS * 2; bar++) {
      const notes = Array.from({ length: 16 }, (_, i) => notesAt(bar * 16 + i, lively)).flat();
      const has = (voice) => notes.some((n) => n.voice === voice);
      assert.ok(has('pad') && has('bass') && has('pluck'));
      assert.equal(has('kick') || has('snare') || has('hat'), lively);
      if (lively || bar < BARS) assert.ok(has('lead'));
      for (const n of notes) {
        assert.ok(n.length > 0 && n.volume > 0);
        if (n.note) assert.ok(scale.includes(n.note % 12), `${n.voice} ${n.note} in bar ${bar + 1}`);
      }
    }
  }
});
