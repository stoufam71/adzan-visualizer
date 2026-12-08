# Adzan every minute?

It is often said that somewhere on Earth the adzan (call to prayer) is being called every minute of the day. This web app tests that claim. It plays one day on a 3D globe, starting at Fajr in Mecca. Each time a place's prayer time arrives, a light in that prayer's colour rises from it. At the end of the day the app gives a verdict: TRUE if every one of the 1,440 minutes had at least one adzan somewhere, otherwise FALSE with the silent minutes listed.

**Live:** https://stoufam71.github.io/adzan-visualizer/

![The globe while playing: Fajr lights moving across Europe and Africa](docs/preview-playing.png)

![The end-of-day verdict for every place set](docs/preview-verdict.png)

## Result

Using the 289,201 mosques mapped in OpenStreetMap (snapshot of 2026-12-08), the claim is **TRUE**: the adzan is called somewhere in every minute of the day. The app also plays an even grid of points on land, to show how much the answer depends on where people live:

| Places | Verdict |
| --- | --- |
| Mosques (OpenStreetMap) | TRUE |
| Land grid, every 2° | TRUE |
| Land grid, every 5° | FALSE, 271 minutes silent |
| Land grid, every 10° | FALSE, 963 minutes silent |

Prayer times are computed in the browser with the Muslim World League method. On load, the app checks a few cities against the [AlAdhan API](https://aladhan.com/prayer-times-api) and shows whether they match.

## Run it

It is a static page with no build step. Serve the folder with any static web server, for example:

```sh
python -m http.server 8000
```

Then open http://127.0.0.1:8000/. Press **Play**. **Settings** changes the speed, the place set (Mosques or Land grid), sunlight and the language (English or Bahasa Indonesia).

## Tests

```sh
npm test
```

Uses Node's built-in test runner; there are no dependencies to install.

## Deploy

`.github/workflows/pages.yml` runs the tests and publishes the page to GitHub Pages on every push to `main`. It needs a one-time setting in the repository: **Settings → Pages → Source: GitHub Actions**.

## Mosque data

`data/mosques.json` is built from OpenStreetMap through the Overpass API. To refresh it:

```sh
node tools/build-mosques.mjs
```

The build:

- fetches mosques in tiles;
- merges map entries less than 50 m apart into one mosque;
- groups nearby mosques into shared places, so that no mosque's prayer time moves by more than 60 seconds.

`data/mosques.LICENSE.md` records the query and the details. Raw responses are cached in `tools/.overpass-cache/`. Delete that folder if you change the query.

## Credits and licences

- Mosque locations: © [OpenStreetMap contributors](https://www.openstreetmap.org/copyright), under the ODbL 1.0 (see `data/mosques.LICENSE.md`).
- Land outlines: [Natural Earth](https://www.naturalearthdata.com/) 1:110m land, public domain.
- Earth texture: NASA Blue Marble, public domain.
- [adhan-js](https://github.com/batoulapps/adhan-js) for prayer times, MIT (`vendor/adhan.LICENSE`).
- [globe.gl](https://github.com/vasturiano/globe.gl) for the globe, MIT (`vendor/globe.gl.LICENSE`).
- [Popover polyfill](https://github.com/oddbird/popover-polyfill) by OddBird, BSD-3-Clause (`vendor/popover-polyfill.LICENSE`).
