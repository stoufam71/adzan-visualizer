import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { mosquePlaces } from '../src/place-sets.js';

const file = (over = {}) => ({
  snapshot: '2026-12-08', source: 'OSM', query: 'q', mosqueCount: 3, minCellDeg: 0.015625,
  places: [21.4225, 39.8262, -6.2, 106.8], ...over,
});

test('a two-place file yields two {lat, lon} in order, plus its count and snapshot date', () => {
  assert.deepEqual(mosquePlaces(file()), {
    places: [{ lat: 21.4225, lon: 39.8262 }, { lat: -6.2, lon: 106.8 }],
    mosqueCount: 3,
    snapshot: '2026-12-08',
  });
});

test('an odd-length places array throws', () => {
  assert.throws(() => mosquePlaces(file({ places: [1, 2, 3] })), /places/);
});

test('a latitude of 95 throws', () => {
  assert.throws(() => mosquePlaces(file({ places: [95, 10] })), /places/);
});

test('a non-numeric coordinate throws', () => {
  for (const bad of [null, true, '', '12']) assert.throws(() => mosquePlaces(file({ places: [bad, 10] })), /places/, String(bad));
});

test('a missing snapshot throws, naming the field', () => {
  const { snapshot, ...rest } = file();
  assert.throws(() => mosquePlaces(rest), /snapshot/);
});

test('the committed data/mosques.json validates and holds 10,000 to 400,000 places', () => {
  const data = JSON.parse(readFileSync(new URL('../data/mosques.json', import.meta.url)));
  const { places, mosqueCount } = mosquePlaces(data);
  assert.ok(places.length >= 10000 && places.length <= 400000, `${places.length}`);
  assert.ok(mosqueCount >= places.length);
});
