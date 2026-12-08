// Builds data/mosques.json and data/mosques.LICENSE.md from OpenStreetMap via public Overpass mirrors.
// Run once: node tools/build-mosques.mjs   (raw responses are cached in tools/.overpass-cache/, not committed)
import { mkdirSync, readFileSync, writeFileSync, statSync } from 'node:fs';
import { fetchTiles, snapshotDate, dedupe, groupMosques } from './mosque-cells.js';

const ENDPOINTS = [
  'https://maps.mail.ru/osm/tools/overpass/api/interpreter',
  'https://overpass-api.de/api/interpreter',
  'https://overpass.kumi.systems/api/interpreter',
];
const QUERY = '[out:json][timeout:180];(nwr["amenity"="place_of_worship"]["religion"="muslim"]({{bbox}});nwr["building"="mosque"]({{bbox}}););out ids center;';
const TILE_DEG = 30;
const MAX_BYTES = 8 * 1024 * 1024;
const cacheDir = new URL('./.overpass-cache/', import.meta.url);
const out = name => new URL(`../data/${name}`, import.meta.url);

mkdirSync(cacheDir, { recursive: true });
const cache = {
  get: key => {
    try {
      return JSON.parse(readFileSync(new URL(`${key}.json`, cacheDir)));
    } catch {
      return undefined; // missing, or truncated by an interrupted run: fetch it again
    }
  },
  set: (key, json) => writeFileSync(new URL(`${key}.json`, cacheDir), JSON.stringify(json)),
};

async function fetchTile(endpoint, [s, w, n, e]) {
  const res = await fetch(endpoint, {
    method: 'POST',
    headers: { 'User-Agent': 'adzan-visualizer-research/0.1', Accept: 'application/json', 'Content-Type': 'application/x-www-form-urlencoded' },
    body: `data=${encodeURIComponent(QUERY.replaceAll('{{bbox}}', `${s},${w},${n},${e}`))}`,
    signal: AbortSignal.timeout(240_000),
  });
  if (!res.ok) throw new Error(`HTTP ${res.status}`);
  return res.json();
}

const tiles = [];
for (let s = -90; s < 90; s += TILE_DEG) for (let w = -180; w < 180; w += TILE_DEG) tiles.push([s, w, s + TILE_DEG, w + TILE_DEG]);

const responses = await fetchTiles(tiles, {
  fetchTile, cache, endpoints: ENDPOINTS,
  sleep: ms => new Promise(r => setTimeout(r, ms)),
  log: msg => console.log(msg),
});
const snapshot = snapshotDate(responses);
const mosques = dedupe(responses.flatMap(r => r.elements));
console.log(`${responses.length} tiles, snapshot ${snapshot}, ${mosques.length} mosques after de-duplication`);

const { places, cells, singles, minCellDeg, worstSec } = groupMosques(mosques, Number(snapshot.slice(0, 4)));
console.log(`${places.length} places; cells per size ${JSON.stringify(cells)}; single-mosque fallbacks ${singles}; worst difference ${worstSec.toFixed(1)} s`);
if (worstSec > 60) throw new Error(`worst difference ${worstSec} s exceeds the 60 s bound`);

const file = {
  snapshot,
  source: '© OpenStreetMap contributors, ODbL 1.0, via the Overpass API',
  query: QUERY,
  mosqueCount: mosques.length,
  minCellDeg,
  places: places.flatMap(p => [p.lat, p.lon]),
};
writeFileSync(out('mosques.json'), JSON.stringify(file));
const bytes = statSync(out('mosques.json')).size;
console.log(`data/mosques.json: ${(bytes / 1e6).toFixed(2)} MB`);
if (bytes > MAX_BYTES) throw new Error('data/mosques.json exceeds 8 MB');

writeFileSync(out('mosques.LICENSE.md'), `# Mosque places: licence and source

\`mosques.json\` is a derivative database of OpenStreetMap data.

- **Attribution:** © OpenStreetMap contributors. https://www.openstreetmap.org/copyright
- **Licence:** Open Database License (ODbL) 1.0, https://opendatacommons.org/licenses/odbl/1-0/. You may copy, distribute and adapt it, provided you attribute OpenStreetMap contributors and share adapted databases under the ODbL.
- **Snapshot:** ${snapshot} (the oldest \`timestamp_osm_base\` among the Overpass responses).
- **Query** (run per ${TILE_DEG}°×${TILE_DEG}° tile, \`{{bbox}}\` = south,west,north,east; failed tiles split into four):

\`\`\`
${QUERY}
\`\`\`

- **Processing:** elements are unique by OSM type and id; elements whose centres lie within 50 m are one mosque (${mosques.length} mosques). Mosques are grouped into ${places.length} places by adaptive square cells (0.25° down to ${minCellDeg}°) so that no mosque's six daily times move by more than 60 seconds on the equinoxes and solstices of ${snapshot.slice(0, 4)}. Coordinates are rounded to 4 decimals.
- **Rebuild:** \`node tools/build-mosques.mjs\`
`);
