// Land-grid place source: grid points on multiples of `spacing` that fall on land.
export function landGrid(land, spacing) {
  return [...landRows(land, spacing)].flat();
}

/** landGrid one latitude row at a time (south to north), so a caller can pause between rows. */
export function* landRows(land, spacing) {
  const polygons = land.features
    .flatMap(f => (f.geometry.type === 'Polygon' ? [f.geometry.coordinates] : f.geometry.coordinates))
    .map(rings => ({ rings, bbox: bbox(rings[0]) }));
  // Integer steps avoid float drift; latitude strictly inside (-60, 84), longitude in [-180, 180).
  for (let i = Math.floor(-60 / spacing) + 1; i * spacing < 84; i++) {
    const row = [];
    for (let j = -180 / spacing; j * spacing < 180; j++) {
      const lat = i * spacing, lon = j * spacing;
      if (polygons.some(p => inBox(p.bbox, lon, lat) && inRings(p.rings, lon, lat))) row.push({ lat, lon });
    }
    yield row;
  }
}

function bbox(ring) {
  const xs = ring.map(c => c[0]), ys = ring.map(c => c[1]);
  return [Math.min(...xs), Math.min(...ys), Math.max(...xs), Math.max(...ys)];
}

const inBox = ([x0, y0, x1, y1], x, y) => x >= x0 && x <= x1 && y >= y0 && y <= y1;

// Even-odd ray casting over all rings, so holes count as outside.
function inRings(rings, x, y) {
  let inside = false;
  for (const ring of rings) {
    for (let a = 0, b = ring.length - 1; a < ring.length; b = a++) {
      const [xa, ya] = ring[a], [xb, yb] = ring[b];
      if (ya > y !== yb > y && x < ((xb - xa) * (y - ya)) / (yb - ya) + xa) inside = !inside;
    }
  }
  return inside;
}
