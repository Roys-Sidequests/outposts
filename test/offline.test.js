import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { stamped } from '../tools/stamp.js';

test('the offline copy lists every current file (if this fails: npm run stamp)', () => {
  const file = new URL('../sw.js', import.meta.url);
  assert.equal(readFileSync(file, 'utf8'), stamped());
});
