import { CalculationMethod, Coordinates, HighLatitudeRule, PrayerTimes, Rounding } from '../vendor/adhan.esm.js';

const MECCA = new Coordinates(21.4225, 39.8262);
const PRAYERS = ['fajr', 'dhuhr', 'asr', 'maghrib', 'isha'];
export const IN_ORDER = ['fajr', 'sunrise', 'dhuhr', 'asr', 'maghrib', 'isha'];
const DAY_MS = 24 * 60 * 60 * 1000;

// exact: keep seconds instead of rounding to the nearest minute.
export function prayerTimes(coords, y, m, d, exact = false) {
  const params = CalculationMethod.MuslimWorldLeague();
  params.highLatitudeRule = HighLatitudeRule.recommended(coords);
  if (exact) params.rounding = Rounding.None;
  // adhan reads getFullYear/getMonth/getDate in the runtime zone, so build the date from local parts.
  return new PrayerTimes(coords, new Date(y, m - 1, d), params);
}

const parts = date => date.split('-').map(Number);

// Today's Mecca date (YYYY-MM-DD) and its Fajr instant t0, which starts the simulated day.
export function meccaDay(now) {
  const date = new Intl.DateTimeFormat('sv-SE', { timeZone: 'Asia/Riyadh' }).format(now);
  return { date, t0: prayerTimes(MECCA, ...parts(date)).fajr };
}

// Pushes each place's prayer events in [t0, t0 + 24h) onto `events`, unsorted.
function collectEvents(places, { date, t0 }, events) {
  const [y, m, d] = parts(date);
  for (const place of places) {
    const coords = new Coordinates(place.lat, place.lon);
    // A place far east or west of Mecca has window prayers on its D-1 or D+1.
    const days = [d - 1, d, d + 1].map(dd => prayerTimes(coords, y, m, dd));
    // Polar: no sunrise/sunset (NaN), or near the polar circle the times come out of order (Asr before Dhuhr).
    // NaN fails every comparison, so one strict-order check drops both.
    if (!days.every(pt => IN_ORDER.every((k, i) => i === 0 || pt[IN_ORDER[i - 1]] < pt[k]))) continue;
    for (const pt of days) {
      for (const prayer of PRAYERS) {
        const time = pt[prayer];
        if (time >= t0 && time - t0 < DAY_MS) events.push({ place, prayer, time });
      }
    }
  }
}

// Sorts events by time (stable, so equal times keep place order) and counts them per minute since t0.
function finish(events, t0) {
  events.sort((a, b) => a.time - b.time);
  const counts = new Uint16Array(1440);
  for (const e of events) counts[Math.floor((e.time - t0) / 60000)]++;
  return { events, counts };
}

// Prayer events in [t0, t0 + 24h), sorted by time, plus per-minute counts since t0.
export function buildEvents(places, day) {
  const events = [];
  collectEvents(places, day, events);
  return finish(events, day.t0);
}

/**
 * Same result as buildEvents, built `slice` places at a time with `await pause()` between slices,
 * so a page can paint while large place sets build.
 */
export async function buildEventsSliced(places, day, { slice = 5000, pause }) {
  const events = [];
  for (let i = 0; i < places.length; i += slice) {
    if (i > 0) await pause();
    collectEvents(places.slice(i, i + slice), day, events);
  }
  return finish(events, day.t0);
}
