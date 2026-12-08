import { test } from 'node:test';
import assert from 'node:assert/strict';
import { tally, verdict } from '../src/verdict.js';

const countsWithZeros = zeros => {
  const counts = new Uint16Array(1440).fill(1);
  for (const i of zeros) counts[i] = 0;
  return counts;
};

test('all minutes covered: verdict TRUE, no silent ranges, longest silence 0', () => {
  assert.deepEqual(verdict(countsWithZeros([])), { allCovered: true, silent: [], silentMinutes: 0, longestSilence: 0 });
});

test('zeros at 100-104 and 900: verdict FALSE with merged ranges, longest 5', () => {
  assert.deepEqual(verdict(countsWithZeros([100, 101, 102, 103, 104, 900])), {
    allCovered: false, silent: [[100, 104], [900, 900]], silentMinutes: 6, longestSilence: 5,
  });
});

test('tally at elapsed 0 is all zeros', () => {
  assert.deepEqual(tally(countsWithZeros([5]), 0), { elapsed: 0, covered: 0, longestSilence: 0 });
});

test('tally at elapsed 102 with zeros from 100 reports longest silence 2 so far', () => {
  assert.deepEqual(tally(countsWithZeros([100, 101, 102, 103, 104]), 102), { elapsed: 102, covered: 100, longestSilence: 2 });
});

test('silence at the very end (1438-1439) is reported', () => {
  const v = verdict(countsWithZeros([1438, 1439]));
  assert.equal(v.allCovered, false);
  assert.deepEqual(v.silent, [[1438, 1439]]);
  assert.equal(v.longestSilence, 2);
});
