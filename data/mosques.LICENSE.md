# Mosque places: licence and source

`mosques.json` is a derivative database of OpenStreetMap data.

- **Attribution:** © OpenStreetMap contributors. https://www.openstreetmap.org/copyright
- **Licence:** Open Database License (ODbL) 1.0, https://opendatacommons.org/licenses/odbl/1-0/. You may copy, distribute and adapt it, provided you attribute OpenStreetMap contributors and share adapted databases under the ODbL.
- **Snapshot:** 2026-12-08 (the oldest `timestamp_osm_base` among the Overpass responses).
- **Query** (run per 30°×30° tile, `{{bbox}}` = south,west,north,east; failed tiles split into four):

```
[out:json][timeout:180];(nwr["amenity"="place_of_worship"]["religion"="muslim"]({{bbox}});nwr["building"="mosque"]({{bbox}}););out ids center;
```

- **Processing:** elements are unique by OSM type and id; elements whose centres lie within 50 m are one mosque (289201 mosques). Mosques are grouped into 24333 places by adaptive square cells (0.25° down to 0.0625°) so that no mosque's six daily times move by more than 60 seconds on the equinoxes and solstices of 2026. Coordinates are rounded to 4 decimals.
- **Rebuild:** `node tools/build-mosques.mjs`
