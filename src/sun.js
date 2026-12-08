// Where the sun is overhead, from the Astronomical Almanac's low-precision formulas (about 0.01 deg, plenty for shading).

const rad = Math.PI / 180;
const wrapLon = (lon) => ((((lon + 180) % 360) + 360) % 360) - 180;

/** Subsolar point { lat, lon } in degrees at `date`; lon in [-180, 180). */
export function subsolarPoint(date) {
  const n = (date.getTime() - Date.UTC(2000, 0, 1, 12)) / 86_400_000; // days since J2000.0
  const g = (357.528 + 0.9856003 * n) * rad; // mean anomaly
  const lambda = (280.46 + 0.9856474 * n + 1.915 * Math.sin(g) + 0.02 * Math.sin(2 * g)) * rad; // ecliptic longitude
  const eps = (23.439 - 0.0000004 * n) * rad; // obliquity
  const ra = Math.atan2(Math.cos(eps) * Math.sin(lambda), Math.cos(lambda)) / rad;
  const gmst = 280.46061837 + 360.98564736629 * n; // Greenwich sidereal time, deg
  return { lat: Math.asin(Math.sin(eps) * Math.sin(lambda)) / rad, lon: wrapLon(ra - gmst) };
}
