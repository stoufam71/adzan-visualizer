import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { landGrid } from '../src/places.js';

const land = JSON.parse(readFileSync(new URL('../data/ne_110m_land.geojson', import.meta.url)));
const fc = (...coordinates) => ({ type: 'FeatureCollection', features: [{ type: 'Feature', geometry: { type: 'Polygon', coordinates } }] });
const has = (places, lat, lon) => places.some(p => p.lat === lat && p.lon === lon);

test('point inside a square polygon is land, points outside are not', () => {
  const square = fc([[5, 5], [15, 5], [15, 15], [5, 15], [5, 5]]);
  assert.deepEqual(landGrid(square, 10), [{ lat: 10, lon: 10 }]);
});

test('point inside a polygon hole is not land', () => {
  const outer = [[5, 5], [35, 5], [35, 35], [5, 35], [5, 5]];
  const hole = [[15, 15], [25, 15], [25, 25], [15, 25], [15, 15]];
  const places = landGrid(fc(outer, hole), 10);
  assert.equal(has(places, 20, 20), false);
  assert.equal(places.length, 8);
});

test('real land file: (22, 40) near Mecca is land, (0, -30) Atlantic is not', () => {
  const places = landGrid(land, 2);
  assert.equal(has(places, 22, 40), true);
  assert.equal(has(places, 0, -30), false);
});

test('no returned point is at or south of -60', () => {
  for (const s of [2, 5, 10]) assert.ok(landGrid(land, s).every(p => p.lat > -60 && p.lat < 84));
});

test('at 10 degrees every lat and lon is a multiple of 10', () => {
  assert.ok(landGrid(land, 10).every(p => p.lat % 10 === 0 && p.lon % 10 === 0));
});

test('counts shrink with spacing and 2 degrees is in the low thousands', () => {
  const [n2, n5, n10] = [2, 5, 10].map(s => landGrid(land, s).length);
  assert.ok(n2 > n5 && n5 > n10, `${n2} ${n5} ${n10}`);
  assert.ok(n2 >= 1000 && n2 < 10000, `${n2}`);
});
