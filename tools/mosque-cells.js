// Offline mosque snapshot logic: tiled Overpass fetching, de-duplication and grouping. Pure apart from injected I/O.
import { Coordinates } from '../vendor/adhan.esm.js';
import { prayerTimes, IN_ORDER } from '../src/events.js';

const SAME_MOSQUE_M = 50;
const BUCKET_DEG = 0.0005; // about 55 m of latitude, so a 50 m neighbour is at most one row away
const START_CELL_DEG = 0.25;
const MIN_CELL_DEG = 0.01;
const BOUND_MS = 60000;
const REF_DATES = [[3, 20], [6, 21], [9, 22], [12, 21]]; // equinoxes and solstices
const M_PER_DEG = 111195;

// A tile fails on a runtime-error remark: Overpass then answers 200 with a truncated element list.
const tileFailed = json =>
  !Array.isArray(json?.elements) || typeof json.osm3s?.timestamp_osm_base !== 'string' || /error/i.test(json.remark ?? '');

const splitTile = ([s, w, n, e]) => {
  const ms = (s + n) / 2, mw = (w + e) / 2;
  return [[s, w, ms, mw], [s, mw, ms, e], [ms, w, n, mw], [ms, mw, n, e]];
};

/**
 * Fetches every tile [s, w, n, e], from the cache when present. A tile that fails on every attempt
 * (three rounds over the endpoints, with capped exponential backoff) is never cached; it is split into four and retried.
 */
export async function fetchTiles(tiles, { fetchTile, cache, endpoints, sleep, attempts = 3 * endpoints.length, minTileDeg = 0.5, log = () => {} }) {
  const queue = [...tiles];
  const responses = [];
  while (queue.length) {
    const tile = queue.shift();
    const key = tile.join('_');
    let json = cache.get(key);
    for (let a = 0; !json && a < attempts; a++) {
      const endpoint = endpoints[a % endpoints.length];
      try {
        const got = await fetchTile(endpoint, tile);
        if (!tileFailed(got)) { json = got; cache.set(key, got); break; }
        log(`tile ${key}: ${got?.remark ?? 'no elements'} (${endpoint})`);
      } catch (err) {
        log(`tile ${key}: ${err.message} (${endpoint})`);
      }
      if (a < attempts - 1) await sleep(Math.min(30000, 1000 * 2 ** a)); // mirror load comes and goes, so retry before splitting
    }
    if (json) responses.push(json);
    else if (tile[2] - tile[0] > minTileDeg) queue.push(...splitTile(tile));
    else throw new Error(`tile ${key} failed on every endpoint`);
  }
  return responses;
}

/** Oldest `timestamp_osm_base` as YYYY-MM-DD: mirrors can lag the main database. */
export const snapshotDate = responses => responses.map(r => r.osm3s.timestamp_osm_base).sort()[0].slice(0, 10);

/**
 * One {lat, lon} per mosque: unique by OSM type and id, and any elements whose centres lie
 * within 50 m of each other (transitively) merge into one, at their mean position.
 */
export function dedupe(elements) {
  const byId = new Map();
  for (const e of elements) {
    const p = e.center ?? e;
    if (Number.isFinite(p.lat) && Number.isFinite(p.lon)) byId.set(`${e.type}/${e.id}`, { lat: p.lat, lon: p.lon });
  }
  const pts = [...byId.values()];
  const parent = pts.map((_, i) => i);
  const root = i => { while (parent[i] !== i) i = parent[i] = parent[parent[i]]; return i; };
  // shortcut: x ignores the antimeridian wrap, so two elements 50 m apart across it stay separate; negligible.
  const buckets = new Map();
  pts.forEach((p, i) => {
    const y = Math.floor(p.lat / BUCKET_DEG), x = Math.floor(p.lon / BUCKET_DEG);
    // A longitude bucket narrows to BUCKET_DEG * cos(lat) metres-wise, so 50 m spans up to 1/cos(lat) buckets.
    const reach = Math.ceil(1 / Math.cos(Math.min(89.9, Math.abs(p.lat) + 0.01) * Math.PI / 180));
    for (let dy = -1; dy <= 1; dy++) for (let dx = -reach; dx <= reach; dx++) {
      for (const j of buckets.get(`${y + dy},${x + dx}`) ?? []) if (metres(p, pts[j]) <= SAME_MOSQUE_M) parent[root(i)] = root(j);
    }
    const k = `${y},${x}`;
    if (buckets.has(k)) buckets.get(k).push(i); else buckets.set(k, [i]);
  });
  const sums = new Map();
  pts.forEach((p, i) => {
    const s = sums.get(root(i)) ?? sums.set(root(i), { lat: 0, lon: 0, n: 0 }).get(root(i));
    s.lat += p.lat; s.lon += p.lon; s.n++;
  });
  return [...sums.values()].map(s => ({ lat: s.lat / s.n, lon: s.lon / s.n }));
}

function metres(a, b) {
  const dy = a.lat - b.lat;
  const dx = (a.lon - b.lon) * Math.cos(((a.lat + b.lat) / 2) * Math.PI / 180);
  return Math.hypot(dx, dy) * M_PER_DEG;
}

const round4 = v => Math.round(v * 1e4) / 1e4;

// The six unrounded times of a point on the four reference dates; NaN where a time is missing.
function refTimes({ lat, lon }, year) {
  const coords = new Coordinates(lat, lon);
  return REF_DATES.flatMap(([m, d]) => {
    const pt = prayerTimes(coords, year, m, d, true);
    return IN_ORDER.map(k => pt[k].getTime());
  });
}

// Largest gap in ms between two time lists; pairs with a missing time are skipped, since buildEvents drops such places.
function worstGap(a, b) {
  let worst = 0;
  for (let i = 0; i < a.length; i++) {
    const gap = Math.abs(a[i] - b[i]);
    if (gap > worst) worst = gap; // NaN fails the comparison, so missing pairs never count
  }
  return worst;
}

/**
 * Groups mosques into places: adaptive square cells from 0.25 deg, each place the mean of its cell
 * (rounded to 4 decimals), split into four while any mosque's time differs from the place's by
 * more than 60 s on a reference date. A cell still failing below 0.01 deg keeps one place per mosque.
 */
export function groupMosques(mosques, year) {
  const items = mosques.map(m => ({ lat: m.lat, lon: m.lon, times: refTimes(m, year) }));
  const places = [];
  const cells = {}; // cell size -> places made at that size
  let worst = 0;
  let singles = 0;

  const visit = (group, size) => {
    const buckets = new Map();
    for (const m of group) {
      const k = `${Math.floor(m.lat / size)},${Math.floor(m.lon / size)}`;
      if (buckets.has(k)) buckets.get(k).push(m); else buckets.set(k, [m]);
    }
    for (const cell of buckets.values()) {
      const place = { lat: round4(mean(cell, 'lat')), lon: round4(mean(cell, 'lon')) };
      const t = refTimes(place, year);
      let gap = 0;
      for (const m of cell) gap = Math.max(gap, worstGap(m.times, t));
      if (gap <= BOUND_MS) {
        places.push(place);
        cells[size] = (cells[size] ?? 0) + 1;
        worst = Math.max(worst, gap);
      } else if (size / 2 >= MIN_CELL_DEG) {
        visit(cell, size / 2);
      } else {
        for (const m of cell) {
          const own = { lat: round4(m.lat), lon: round4(m.lon) };
          places.push(own);
          worst = Math.max(worst, worstGap(m.times, refTimes(own, year)));
          singles++;
        }
      }
    }
  };
  visit(items, START_CELL_DEG);
  const minCellDeg = Math.min(START_CELL_DEG, ...Object.keys(cells).map(Number));
  return { places, cells, singles, minCellDeg, worstSec: worst / 1000 };
}

const mean = (list, key) => list.reduce((s, m) => s + m[key], 0) / list.length;
