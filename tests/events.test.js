import { test } from 'node:test';
import assert from 'node:assert/strict';
import { execFileSync } from 'node:child_process';
import { meccaDay, buildEvents, buildEventsSliced } from '../src/events.js';

const now = new Date('2026-12-08T04:00:00Z');
const day = meccaDay(now);
const DAY = 24 * 60 * 60 * 1000;
const PRAYERS = ['asr', 'dhuhr', 'fajr', 'isha', 'maghrib'];
const MECCA = { lat: 21.4225, lon: 39.8262 };
const places = [MECCA, { lat: 0, lon: -170 }, { lat: -40, lon: 178 }, { lat: 40, lon: -74 }, { lat: 78, lon: 15 }];

test('t0 is Mecca Fajr on 2026-12-08 (AlAdhan 05:27 +03:00), within one minute', () => {
  assert.equal(day.date, '2026-12-08');
  assert.ok(Math.abs(day.t0 - Date.parse('2026-12-08T02:27:00Z')) <= 60000, day.t0.toISOString());
});

test('a place at Mecca yields its five prayers, the first at minute 0', () => {
  const { events, counts } = buildEvents([MECCA], day);
  assert.deepEqual(events.map(e => e.prayer).sort(), PRAYERS);
  assert.equal(events[0].prayer, 'fajr');
  assert.equal(counts[0], 1);
});

test('a place at longitude -170 still yields its five prayers in the window', () => {
  const { events } = buildEvents([{ lat: 0, lon: -170 }], day);
  assert.deepEqual(events.map(e => e.prayer).sort(), PRAYERS);
});

test('no event falls before t0 or at/after t0 + 24h, and events are sorted', () => {
  const { events } = buildEvents(places, day);
  assert.ok(events.every(e => e.time >= day.t0 && e.time - day.t0 < DAY));
  assert.ok(events.every((e, i) => i === 0 || events[i - 1].time <= e.time));
});

test('a place at 78N 15E in December is dropped', () => {
  assert.equal(buildEvents([{ lat: 78, lon: 15 }], day).events.length, 0);
});

test('a place at 67N 20E in December is dropped: its times are not NaN but Asr comes before Dhuhr', () => {
  assert.equal(buildEvents([{ lat: 67, lon: 20 }], day).events.length, 0);
  assert.equal(buildEvents([{ lat: 64, lon: 20 }], day).events.length, 5); // still in order, kept
});

test('count array has 1440 slots summing to the event count', () => {
  const { events, counts } = buildEvents(places, day);
  assert.equal(counts.length, 1440);
  assert.equal(counts.reduce((a, b) => a + b, 0), events.length);
  assert.equal(events.length, 20);
});

test('building twice gives identical results', () => {
  assert.deepEqual(buildEvents(places, meccaDay(now)), buildEvents(places, day));
});

test('results do not depend on the runtime time zone', () => {
  const script = `
    import { meccaDay, buildEvents } from ${JSON.stringify(new URL('../src/events.js', import.meta.url).href)};
    const day = meccaDay(new Date('2026-12-08T04:00:00Z'));
    const { events, counts } = buildEvents(${JSON.stringify(places)}, day);
    console.log(JSON.stringify({ t0: day.t0, events, counts: [...counts] }));`;
  const run = TZ => execFileSync(process.execPath, ['--input-type=module', '-e', script], { env: { ...process.env, TZ } }).toString();
  assert.equal(run('America/New_York'), run('Asia/Jakarta'));
});

const noPause = async () => {};

test('sliced building with slices of 2 gives the same events and counts as buildEvents', async () => {
  assert.deepEqual(await buildEventsSliced(places, day, { slice: 2, pause: noPause }), buildEvents(places, day));
});

test('sliced building pauses once between each pair of slices and not after the last', async () => {
  let pauses = 0;
  await buildEventsSliced(places, day, { slice: 2, pause: async () => { pauses++; } }); // 5 places -> 3 slices
  assert.equal(pauses, 2);
});

test('counts-only mode returns the same counts and no events', async () => {
  const { events, counts } = await buildEventsSliced(places, day, { slice: 2, pause: noPause, keepEvents: false });
  assert.deepEqual(counts, buildEvents(places, day).counts);
  assert.deepEqual(events, []);
});

test('AE5: sliced building drops a place at 67N 20E in December', async () => {
  assert.equal((await buildEventsSliced([{ lat: 67, lon: 20 }], day, { pause: noPause })).events.length, 0);
});

test('an empty place list gives zero counts and no events', async () => {
  const { events, counts } = await buildEventsSliced([], day, { pause: noPause });
  assert.deepEqual(events, []);
  assert.ok(counts.length === 1440 && counts.every(c => c === 0));
});
