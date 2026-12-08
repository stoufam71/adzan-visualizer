import { test } from 'node:test';
import assert from 'node:assert/strict';
import { createClock } from '../src/playback.js';

const t0 = Date.UTC(2026, 11, 8, 2, 27);
const at = (minute) => ({ time: new Date(t0 + minute * 60000) });

test('a 250 ms tick at 480x advances 2 simulated minutes', () => {
  const c = createClock([], t0);
  c.playing = true;
  c.tick(250);
  assert.equal(c.minute, 2);
});

test('a 10 s tick is clamped to 250 ms of real time', () => {
  const c = createClock([], t0);
  c.playing = true;
  c.tick(10_000);
  assert.equal(c.minute, 2);
});

test('paused ticks do not advance', () => {
  const c = createClock([at(0)], t0);
  assert.deepEqual(c.tick(250), { crossed: [], ended: false });
  assert.equal(c.minute, 0);
});

test('stops exactly at minute 1440 and reports the end once', () => {
  const c = createClock([], t0);
  c.playing = true;
  c.speed = 960; // 4 min per 250 ms tick
  let ends = 0;
  for (let i = 0; i < 400; i++) if (c.tick(250).ended) ends++;
  assert.equal(c.minute, 1440);
  assert.equal(ends, 1);
  assert.equal(c.ended, true);
  assert.equal(c.playing, false);
});

test('reset returns to minute 0 and clears the ended state', () => {
  const events = [at(0), at(5)];
  const c = createClock(events, t0);
  c.playing = true;
  c.speed = 960;
  for (let i = 0; i < 400; i++) c.tick(250);
  c.reset();
  assert.equal(c.minute, 0);
  assert.equal(c.ended, false);
  assert.equal(c.playing, false);
  c.playing = true;
  assert.deepEqual(c.tick(250).crossed, [events[0]]); // events are reported again after reset
});

test('events crossed are reported exactly once, including at tick boundaries', () => {
  const events = [at(0), at(1.5), at(2), at(3.99), at(4), at(1439.5)];
  const c = createClock(events, t0);
  c.playing = true;
  const seen = [];
  for (let i = 0; i < 800; i++) seen.push(...c.tick(250).crossed);
  assert.deepEqual(seen, events);
});

test('the first tick reports the events at minute 0 to 2', () => {
  const events = [at(0), at(1.5), at(2)];
  const c = createClock(events, t0);
  c.playing = true;
  assert.deepEqual(c.tick(250).crossed, events.slice(0, 2)); // minute 2 belongs to the next tick
});
