import test from 'node:test';
import assert from 'node:assert/strict';
import { MECCA, IDLE_MS, EASE_MS, targetLongitude, followState, lerpAngleDeg } from '../src/camera-follow.js';

const close = (a, b) => assert.ok(Math.abs(a - b) < 1e-9, `${a} != ${b}`);

test('target longitude starts at Mecca and moves 15 deg west per hour', () => {
  close(targetLongitude(0), MECCA.lon);
  close(targetLongitude(60), MECCA.lon - 15);
});

test('target longitude wraps across -180 into [-180, 180)', () => {
  // Mecca 39.8262 -> -180 after (219.8262 / 0.25) minutes; 4 hours later it is 60 deg further west.
  const lon = targetLongitude((219.8262 + 60) / 0.25);
  close(lon, 120);
  for (let m = 0; m < 3 * 1440; m += 7) {
    const l = targetLongitude(m);
    assert.ok(l >= -180 && l < 180, `minute ${m}: ${l}`);
  }
  close(targetLongitude(1440), MECCA.lon); // one simulated day = full turn
});

test('no input yet -> Following with full ease', () => {
  assert.deepEqual(followState(null, 12345), { mode: 'Following', ease: 1 });
});

test('AE2: input switches to UserControl, eases back after 5 s idle, then Following', () => {
  assert.equal(IDLE_MS, 5000);
  assert.equal(followState(0, 0).mode, 'UserControl');
  assert.equal(followState(0, 4000).mode, 'UserControl');
  const atStart = followState(0, 5000);
  assert.equal(atStart.mode, 'Easing');
  assert.equal(atStart.ease, 0);
  const mid = followState(0, 5000 + EASE_MS / 2);
  assert.equal(mid.mode, 'Easing');
  assert.ok(mid.ease > 0 && mid.ease < 1);
  assert.deepEqual(followState(0, 5000 + EASE_MS), { mode: 'Following', ease: 1 });
});

test('input during Easing returns to UserControl', () => {
  const t = 5000 + EASE_MS / 2;
  assert.equal(followState(0, t).mode, 'Easing');
  assert.equal(followState(t, t).mode, 'UserControl');
});

test('a press held still for a minute stays UserControl', () => {
  assert.deepEqual(followState(0, 60000, true), { mode: 'UserControl', ease: 0 });
});

test('after release the 5 s idle counts from the release input', () => {
  assert.equal(followState(60000, 64000, false).mode, 'UserControl');
  assert.equal(followState(60000, 65000 + EASE_MS / 2, false).mode, 'Easing');
});

test('lerpAngleDeg takes the short way across the antimeridian', () => {
  close(lerpAngleDeg(170, -170, 0.5), -180);
  close(lerpAngleDeg(-170, 170, 0.25), -175);
  close(lerpAngleDeg(10, 30, 0.5), 20);
  close(lerpAngleDeg(10, 30, 1), 30);
});
