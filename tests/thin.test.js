import { test } from 'node:test';
import assert from 'node:assert/strict';
import { pickEvenly } from '../src/thin.js';

const nine = [1, 2, 3, 4, 5, 6, 7, 8, 9];

test('picking 3 from 9 returns the 1st, 4th and 7th, in order', () => {
  assert.deepEqual(pickEvenly(nine, 3), [1, 4, 7]);
});

test('picking 5 from 3 returns all 3', () => {
  assert.deepEqual(pickEvenly([1, 2, 3], 5), [1, 2, 3]);
});

test('picking 0 returns an empty list', () => {
  assert.deepEqual(pickEvenly(nine, 0), []);
});

test('picked items keep their original order', () => {
  const picked = pickEvenly(nine, 4);
  assert.equal(picked.length, 4);
  assert.ok(picked.every((v, i) => i === 0 || picked[i - 1] < v));
});
