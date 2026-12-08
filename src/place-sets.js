// Mosque place source: turns the shipped data/mosques.json into places, refusing a malformed file.
export function mosquePlaces(data) {
  const fail = (field) => { throw new Error(`data/mosques.json: bad ${field}`); };
  if (typeof data?.snapshot !== 'string' || !/^\d{4}-\d{2}-\d{2}$/.test(data.snapshot)) fail('snapshot');
  for (const field of ['source', 'query']) if (typeof data[field] !== 'string') fail(field);
  if (!Number.isInteger(data.mosqueCount) || data.mosqueCount < 0) fail('mosqueCount');
  if (!(data.minCellDeg > 0)) fail('minCellDeg');
  const flat = data.places;
  if (!Array.isArray(flat) || flat.length % 2 !== 0) fail('places');
  const places = [];
  for (let i = 0; i < flat.length; i += 2) {
    const lat = flat[i], lon = flat[i + 1];
    if (typeof lat !== 'number' || typeof lon !== 'number' || !(Math.abs(lat) <= 90 && Math.abs(lon) <= 180)) fail('places');
    places.push({ lat, lon });
  }
  return { places, mosqueCount: data.mosqueCount, snapshot: data.snapshot };
}
