import { test } from 'node:test';
import assert from 'node:assert/strict';
import { Coordinates } from '../vendor/adhan.esm.js';
import { prayerTimes } from '../src/events.js';
import { dedupe, groupMosques, fetchTiles, snapshotDate } from '../tools/mosque-cells.js';

const YEAR = 2026;
const DATES = [[3, 20], [6, 21], [9, 22], [12, 21]];
const KEYS = ['fajr', 'sunrise', 'dhuhr', 'asr', 'maghrib', 'isha'];
// 20 m and 200 m expressed in degrees of latitude.
const M20 = 20 / 111195, M200 = 200 / 111195;

// Unrounded times of one point on the four reference dates (24 numbers, NaN where missing).
const times = ({ lat, lon }) => DATES.flatMap(([m, d]) => {
  const pt = prayerTimes(new Coordinates(lat, lon), YEAR, m, d, true);
  return KEYS.map(k => pt[k].getTime());
});
const within60s = (a, b) => {
  const tb = times(b);
  return times(a).every((t, i) => Number.isNaN(t) || Number.isNaN(tb[i]) || Math.abs(t - tb[i]) <= 60000);
};

test('a node and a way centre 20 m apart are one mosque; 200 m apart they are two', () => {
  const node = { type: 'node', id: 1, lat: 10, lon: 20 };
  assert.equal(dedupe([node, { type: 'way', id: 2, center: { lat: 10 + M20, lon: 20 } }]).length, 1);
  assert.equal(dedupe([node, { type: 'way', id: 2, center: { lat: 10 + M200, lon: 20 } }]).length, 2);
});

test('far from the prime meridian, two elements 45 m apart north-south are one mosque', () => {
  const M45 = 45 / 111195;
  // At 60N 177E a 45 m step north moves lon*cos(lat) by over two 0.0005-degree buckets.
  assert.equal(dedupe([{ type: 'node', id: 1, lat: 60, lon: 177 }, { type: 'node', id: 2, lat: 60 + M45, lon: 177 }]).length, 1);
  assert.equal(dedupe([{ type: 'node', id: 1, lat: -60, lon: -177 }, { type: 'node', id: 2, lat: -60 - M45, lon: -177 }]).length, 1);
});

test('a chain of elements 30 m apart merges into one mosque at their mean position', () => {
  const M30 = 30 / 111195;
  const chain = [0, 1, 2].map(i => ({ type: 'node', id: i, lat: 10 + i * M30, lon: 20 }));
  const merged = dedupe(chain);
  assert.equal(merged.length, 1);
  assert.ok(Math.abs(merged[0].lat - (10 + M30)) < 1e-12 && merged[0].lon === 20);
});

test('the same element from two overlapping tiles counts once', () => {
  const e = { type: 'node', id: 7, lat: -6.2, lon: 106.8 };
  assert.equal(dedupe([e, { ...e }]).length, 1);
});

test('a site outline and the mosque building inside it, 20 m apart, are one mosque', () => {
  const site = { type: 'way', id: 10, center: { lat: 30, lon: 31 } };
  const building = { type: 'way', id: 11, center: { lat: 30, lon: 31 + M20 / Math.cos(Math.PI / 6) } };
  assert.equal(dedupe([site, building]).length, 1);
});

test('two mosques 1 km apart near the equator share one place within 60 s on every reference date', () => {
  const ms = [{ lat: 0.1, lon: 10.1 }, { lat: 0.109, lon: 10.1 }];
  const { places } = groupMosques(ms, YEAR);
  assert.equal(places.length, 1);
  for (const m of ms) assert.ok(within60s(m, places[0]));
});

test('AE4: mosques spread across a 0.25 degree cell at 45N split, and each keeps a place within 60 s', () => {
  const ms = [];
  for (let i = 0; i < 5; i++) for (let j = 0; j < 5; j++) ms.push({ lat: 45.01 + i * 0.055, lon: 10.01 + j * 0.055 });
  const { places, worstSec } = groupMosques(ms, YEAR);
  assert.ok(places.length > 1 && places.length < ms.length, `${places.length}`);
  assert.ok(worstSec <= 60, `${worstSec}`);
  for (const m of ms) assert.ok(places.some(p => within60s(m, p)), JSON.stringify(m));
});

test('a cell that still fails at the smallest size yields one place per mosque', () => {
  // Near the Arctic Circle a time near sunrise/sunset moves by hours over 0.015 deg of latitude.
  const ms = [{ lat: 66.5314, lon: 10 }, { lat: 66.5468, lon: 10 }];
  assert.ok(!within60s(ms[0], ms[1]));
  const { places } = groupMosques(ms, YEAR);
  assert.deepEqual(places, ms);
});

test('a mosque at 70N, where some times are missing, is grouped without a violation', () => {
  const { places, worstSec } = groupMosques([{ lat: 70.0001, lon: 25.0001 }], YEAR);
  assert.equal(places.length, 1);
  assert.ok(worstSec <= 60);
});

test('places are in range and rounded to 4 decimals', () => {
  const ms = [{ lat: -33.123456, lon: 151.987654 }, { lat: 59.98765, lon: -179.99991 }, { lat: 1.5, lon: 103.8 }];
  const { places } = groupMosques(ms, YEAR);
  for (const { lat, lon } of places) {
    assert.ok(lat >= -90 && lat <= 90 && lon >= -180 && lon <= 180);
    assert.equal(lat, Math.round(lat * 1e4) / 1e4);
    assert.equal(lon, Math.round(lon * 1e4) / 1e4);
  }
});

const ok = (base, elements = []) => ({ osm3s: { timestamp_osm_base: base }, elements });

test('a 200 response whose remark reports a runtime error is not cached, and its tile is split and retried', async () => {
  const stored = new Map();
  const cache = { get: k => stored.get(k), set: (k, v) => stored.set(k, v) };
  const asked = [];
  const fetchTile = async (endpoint, [s, w, n, e]) => {
    asked.push([s, w, n, e]);
    return n - s > 20 ? { ...ok('2026-12-08T06:00:00Z'), remark: 'runtime error: Query timed out in "query" at line 3 after 180 seconds.' }
      : ok('2026-12-08T06:00:00Z', [{ type: 'node', id: asked.length, lat: s, lon: w }]);
  };
  const responses = await fetchTiles([[0, 0, 30, 30]], { fetchTile, cache, endpoints: ['a', 'b'], sleep: async () => {} });
  assert.equal(responses.length, 4);
  assert.equal(stored.size, 4);
  assert.ok(![...stored.keys()].includes('0_0_30_30'));
  assert.deepEqual(responses.map(r => r.elements[0].lat).sort(), [0, 0, 15, 15]);
});

test('a cached tile is not fetched again', async () => {
  const cache = { get: () => ok('2026-12-01T00:00:00Z'), set: () => assert.fail('no write') };
  const responses = await fetchTiles([[0, 0, 30, 30]], { fetchTile: () => assert.fail('no fetch'), cache, endpoints: ['a'], sleep: async () => {} });
  assert.equal(responses.length, 1);
});

test('the snapshot date is the oldest base timestamp across responses', () => {
  assert.equal(snapshotDate([ok('2026-12-08T06:58:57Z'), ok('2026-12-07T23:10:00Z'), ok('2026-12-08T01:00:00Z')]), '2026-12-07');
});

test('a tile at the smallest size that fails on every endpoint stops the build', async () => {
  const cache = { get: () => undefined, set: () => assert.fail('no write') };
  await assert.rejects(
    fetchTiles([[0, 0, 0.5, 0.5]], { fetchTile: async () => { throw new Error('HTTP 504'); }, cache, endpoints: ['a', 'b'], sleep: async () => {} }),
    /failed on every endpoint/,
  );
});

test('a failed endpoint is followed by the next one after a backoff pause', async () => {
  const stored = new Map();
  const cache = { get: k => stored.get(k), set: (k, v) => stored.set(k, v) };
  let pauses = 0;
  const fetchTile = async (endpoint) => { if (endpoint === 'a') throw new Error('HTTP 504'); return ok('2026-12-08T06:00:00Z'); };
  const responses = await fetchTiles([[0, 0, 30, 30]], { fetchTile, cache, endpoints: ['a', 'b'], sleep: async () => { pauses++; } });
  assert.equal(responses.length, 1);
  assert.equal(pauses, 1);
  assert.equal(stored.size, 1);
});

test('a response without a base timestamp is a failed tile, not cached', async () => {
  const stored = new Map();
  const cache = { get: k => stored.get(k), set: (k, v) => stored.set(k, v) };
  let calls = 0;
  const fetchTile = async () => (++calls === 1 ? { elements: [] } : ok('2026-12-08T06:00:00Z'));
  const responses = await fetchTiles([[0, 0, 30, 30]], { fetchTile, cache, endpoints: ['a'], sleep: async () => {} });
  assert.equal(responses.length, 1);
  assert.equal(responses[0].osm3s.timestamp_osm_base, '2026-12-08T06:00:00Z');
});
