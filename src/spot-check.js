import { CalculationMethod, Coordinates, PrayerTimes, HighLatitudeRule } from '../vendor/adhan.esm.js';

export const SPOT_CITIES = [
  { name: 'Mecca', lat: 21.4225, lon: 39.8262 },
  { name: 'Jakarta', lat: -6.2088, lon: 106.8456 },
  { name: 'Cairo', lat: 30.0444, lon: 31.2357 },
  { name: 'Istanbul', lat: 41.0082, lon: 28.9784 },
  { name: 'Dakar', lat: 14.7167, lon: -17.4677 },
];
const PRAYERS = ['Fajr', 'Dhuhr', 'Asr', 'Maghrib', 'Isha'];
const pad = (n) => String(n).padStart(2, '0');

/**
 * Compares adhan (MWL) with AlAdhan method=3 sequentially; date is {year, month (1-12), day}.
 * Resolves { status: 'match' } | { status: 'differs', differences: [{city, prayer, minutes}] } | { status: 'unavailable' };
 * minutes = AlAdhan minus app. Differences of 1 minute or less count as a match.
 */
export async function spotCheck(fetchFn, { year, month, day }, cities = SPOT_CITIES) {
  const differences = [];
  try {
    for (const { name, lat, lon } of cities) {
      const url = `https://api.aladhan.com/v1/timings/${pad(day)}-${pad(month)}-${year}?latitude=${lat}&longitude=${lon}&method=3&iso8601=true`;
      const res = await fetchFn(url);
      if (!res.ok) return { status: 'unavailable' };
      const body = await res.json();
      const timings = body.code === 200 && body.data?.timings;
      if (!timings) return { status: 'unavailable' };
      const coords = new Coordinates(lat, lon);
      const params = CalculationMethod.MuslimWorldLeague();
      params.highLatitudeRule = HighLatitudeRule.recommended(coords);
      const mine = new PrayerTimes(coords, new Date(year, month - 1, day), params);
      for (const prayer of PRAYERS) {
        const theirs = new Date(timings[prayer]).getTime();
        if (Number.isNaN(theirs)) return { status: 'unavailable' };
        const minutes = Math.round((theirs - mine[prayer.toLowerCase()].getTime()) / 60000);
        if (Math.abs(minutes) > 1) differences.push({ city: name, prayer, minutes });
      }
    }
  } catch {
    return { status: 'unavailable' };
  }
  return differences.length ? { status: 'differs', differences } : { status: 'match' };
}
