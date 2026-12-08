// Pure camera-follow logic (no Cesium, no DOM) so it runs in Node tests.

export const MECCA = { lat: 21.4225, lon: 39.8262 };
export const FOLLOW_ALTITUDE_M = 20_000_000; // hemisphere-wide view
export const IDLE_MS = 5000;
export const EASE_MS = 1500;

const wrapLon = (lon) => ((((lon + 180) % 360) + 360) % 360) - 180;

/** Longitude under the sun-following camera: Mecca's, moving 0.25 deg west per simulated minute, in [-180, 180). */
export function targetLongitude(simMinute) {
  return wrapLon(MECCA.lon - 0.25 * simMinute);
}

/**
 * Follow state from the time of the last canvas input (null if none yet), the current time (both in ms),
 * and whether a pointer is still pressed on the globe (a held press never hands control back).
 * Returns { mode: 'Following' | 'UserControl' | 'Easing', ease } where ease (0..1) blends the
 * pose captured when easing began (0) toward the follow target (1).
 */
export function followState(lastInputMs, nowMs, pressed = false) {
  if (pressed) return { mode: 'UserControl', ease: 0 };
  if (lastInputMs == null) return { mode: 'Following', ease: 1 };
  const idle = nowMs - lastInputMs;
  if (idle < IDLE_MS) return { mode: 'UserControl', ease: 0 };
  const t = (idle - IDLE_MS) / EASE_MS;
  if (t >= 1) return { mode: 'Following', ease: 1 };
  return { mode: 'Easing', ease: t * t * (3 - 2 * t) };
}

/** Interpolates angles in degrees along the shorter arc; result wrapped to [-180, 180). */
export function lerpAngleDeg(a, b, t) {
  return wrapLon(a + wrapLon(b - a) * t);
}
