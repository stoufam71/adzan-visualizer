import test from 'node:test';
import assert from 'node:assert/strict';
import { subsolarPoint } from '../src/sun.js';

const near = (a, b, tol, what) => assert.ok(Math.abs(a - b) < tol, `${what}: ${a} vs ${b}`);

test('sun is over the equator at the March 2026 equinox and the tropic at the June solstice', () => {
  near(subsolarPoint(new Date('2026-03-20T14:46Z')).lat, 0, 0.05, 'equinox lat');
  near(subsolarPoint(new Date('2026-06-21T08:24Z')).lat, 23.44, 0.05, 'solstice lat');
});

test('at 12:00 UTC on 2026-12-08 the sun is about 2 deg west of Greenwich (solar noon there came ~8 min earlier)', () => {
  const { lat, lon } = subsolarPoint(new Date('2026-12-08T12:00Z'));
  near(lon, -2, 0.5, 'lon');
  near(lat, -22.7, 0.2, 'lat');
});

test('the subsolar point moves 15 deg west per hour and stays in [-180, 180)', () => {
  const t = Date.UTC(2026, 11, 8);
  for (let h = 0; h < 48; h++) {
    const a = subsolarPoint(new Date(t + h * 3_600_000)).lon;
    const b = subsolarPoint(new Date(t + (h + 1) * 3_600_000)).lon;
    assert.ok(a >= -180 && a < 180);
    near((((a - b) % 360) + 360) % 360, 15, 0.01, `hour ${h}`);
  }
});
