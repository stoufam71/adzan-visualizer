import test from 'node:test';
import assert from 'node:assert/strict';
import { CalculationMethod, Coordinates, PrayerTimes, HighLatitudeRule } from '../vendor/adhan.esm.js';
import { spotCheck, SPOT_CITIES } from '../src/spot-check.js';

const DATE = { year: 2026, month: 12, day: 8 };
const PRAYERS = ['Fajr', 'Dhuhr', 'Asr', 'Maghrib', 'Isha'];

// Reference: adhan's own output, turned into an AlAdhan-shaped body.
function aladhanBody(city, tweak = {}) {
  const c = new Coordinates(city.lat, city.lon);
  const p = CalculationMethod.MuslimWorldLeague();
  p.highLatitudeRule = HighLatitudeRule.recommended(c);
  const t = new PrayerTimes(c, new Date(DATE.year, DATE.month - 1, DATE.day), p);
  const timings = {};
  for (const k of PRAYERS) timings[k] = new Date(t[k.toLowerCase()].getTime() + (tweak[k] ?? 0) * 60000).toISOString();
  return { code: 200, data: { timings } };
}

const cityOf = (url) => SPOT_CITIES.find((c) => url.includes(`latitude=${c.lat}&`));
const okFetch = (tweaks = {}) => async (url) => {
  const city = cityOf(url);
  return { ok: true, json: async () => aladhanBody(city, tweaks[city.name]) };
};

test('rejecting fetch -> unavailable', async () => {
  const r = await spotCheck(async () => { throw new Error('offline'); }, DATE);
  assert.deepEqual(r, { status: 'unavailable' });
});

test('non-200 or missing timings -> unavailable', async () => {
  assert.deepEqual(await spotCheck(async () => ({ ok: false, json: async () => ({}) }), DATE), { status: 'unavailable' });
  assert.deepEqual(await spotCheck(async () => ({ ok: true, json: async () => ({ code: 200, data: {} }) }), DATE), { status: 'unavailable' });
  assert.deepEqual(await spotCheck(async () => ({ ok: true, json: async () => ({ code: 400 }) }), DATE), { status: 'unavailable' });
});

test('responses equal to adhan -> match, requested sequentially with the right URL', async () => {
  const urls = [];
  let inFlight = 0, maxInFlight = 0;
  const f = async (url) => {
    urls.push(url); inFlight++; maxInFlight = Math.max(maxInFlight, inFlight);
    await new Promise((r) => setTimeout(r, 1));
    inFlight--;
    return okFetch()(url);
  };
  assert.deepEqual(await spotCheck(f, DATE), { status: 'match' });
  assert.equal(urls.length, 5);
  assert.equal(maxInFlight, 1);
  assert.equal(urls[0], 'https://api.aladhan.com/v1/timings/08-12-2026?latitude=21.4225&longitude=39.8262&method=3&iso8601=true');
});

test('Isha 3 minutes later -> differs naming city, prayer, minutes', async () => {
  const r = await spotCheck(okFetch({ Cairo: { Isha: 3 } }), DATE);
  assert.deepEqual(r, { status: 'differs', differences: [{ city: 'Cairo', prayer: 'Isha', minutes: 3 }] });
});

test('1-minute Dhuhr difference -> still match', async () => {
  assert.deepEqual(await spotCheck(okFetch({ Mecca: { Dhuhr: 1 } }), DATE), { status: 'match' });
});
