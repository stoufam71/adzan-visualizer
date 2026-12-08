---
title: Mosque Place Set - Plan
type: feat
date: 2026-12-08
topic: mosque-place-set
artifact_contract: ce-unified-plan/v1
product_contract_source: ce-brainstorm
execution: code
---

# Mosque Place Set - Plan

## Goal Capsule

- **Objective:** A viewer of the adzan globe can see whether adzan is called somewhere every minute, measured against mosques mapped in the real world rather than every patch of land, and can compare that answer with the land-grid answer without replaying the day.
- **Means:** An offline-built, grouped snapshot of OpenStreetMap mosques shipped with the static page (KTD1, KTD3), with every set's counts built once at load (KTD6).
- **Product authority:** The Product Contract below owns behavior; the Planning Contract owns mechanism within it. It covers the mosque place set and the cross-set summary only. Muslim-population cities and a whole-year scan are later work and not active scope. It builds on `docs/plans/2026-12-08-1116-feat-adzan-globe-simulation-plan.md`, whose requirements stay in force unless a requirement here changes them.
- **Stop conditions:** Stop and report if no Overpass endpoint can deliver the worldwide snapshot after the retries in KTD1, if the grouped mosque file exceeds 8 MB, or if the one-minute bound in R4 cannot be met even with single-mosque places.
- **Execution profile:** Static web app with no build step for the page. One offline Node script produces the data file. Pure logic stays in ES modules tested with Node's built-in runner; the page is verified in a browser.
- **Who finishes:** `ce-work` implements all units; shipping follows the invoking pipeline. The repository has no git remote, so shipping is local commits only.
- **Open blockers:** None.

---

## Product Contract

Product Contract preservation: Product Contract unchanged, except the "Deferred to Planning" questions are now answered by KTD1–KTD10 and the Outstanding Questions section is removed.

### Summary

A new "Mosques" place set, built from a dated snapshot of mosques mapped in OpenStreetMap, joins the existing land grid. The viewer picks which set plays on the globe; the page opens on Mosques. Every finished day ends with the playing set's verdict plus a short summary of TRUE/FALSE for every set, so the contrast is visible without replaying.

### Problem Frame

The current page answers the "adzan every minute" claim with a uniform land grid. At 2° spacing it comes out TRUE, but it counts empty desert, tundra and forest as places where adzan is called. A skeptical viewer, such as the mosque community the link is shared with or someone watching a recording, can fairly say the TRUE proves nothing about real mosques. At 5° and 10° the grid comes out FALSE, which shows the answer depends on what counts as a place. Nothing on the page today ties that answer to places where adzan is actually called.

### Key Decisions

- **Mosques come first; Muslim-population cities come later.** Mosques are where adzan is actually called, and a city-based test has already been published (see Sources). Governs R1, R3. (session-settled: user-directed — chosen over mosques and cities together in this work and over cities alone: mosques are the literal test and the new contribution; cities are deferred.)
- **Every mapped mosque counts, with nearby mosques grouped into one place.** A FALSE then means a real gap among mapped mosques, not an artifact of sampling. Governs R3, R4. (session-settled: user-directed — chosen over keeping only land-grid points that contain a mosque, which can shift adzan times by up to about 4 minutes at 2°, and over a fixed random sample of about 20,000 mosques, where a FALSE could just be a sampling gap.)
- **Each finished day shows a summary of every set's verdict.** Governs R8, R9. (session-settled: user-directed — chosen over switching sets and replaying with only one verdict shown, and over making mosques the only visible set with the others behind an advanced toggle.)
- **The land grid stays as a selectable set.** It becomes the point of comparison rather than the headline. Governs R1, R5.
- **The page opens on Mosques.** It is the headline answer. Governs R2.
- **Only mapped mosques count, and the page says so.** OpenStreetMap coverage is uneven between countries and nobody has measured it, so the assumption line names the source and snapshot date rather than claiming every mosque. Governs R10.
- **Lights may be thinned; the count never is.** Hundreds of thousands of mosques can call in the same minute, more than the globe can draw smoothly. Governs R11.
- **Carried forward from the land-grid plan:** prayer times are calculated in the browser with the Muslim World League method (not an API call per place), the assumption is always stated on screen, and the interface is bilingual English / Bahasa Indonesia. Those decisions are recorded with their provenance in `docs/plans/2026-12-08-1116-feat-adzan-globe-simulation-plan.md`. Governs R7, R10, R15.

### Requirements

**Place sets**

- R1. The viewer can pick the place set that plays on the globe: Mosques or Land grid. Picking a set restarts the day with that set.
- R2. Mosques is selected when the page opens.
- R3. The Mosques set holds every mosque mapped in OpenStreetMap at the snapshot date, where a mosque is a feature tagged as a Muslim place of worship or a building tagged as a mosque, counted once even if it is mapped twice.
- R4. Mosques may be grouped into one place when they are close enough that grouping moves no mosque's adzan time by more than one minute.
- R5. The 2°, 5° and 10° spacing control applies only to the Land grid set and is not offered while Mosques is selected.
- R6. A place is dropped from every set when its prayer times are missing or out of order on any of the days computed for it (the rule already in force for the grid).

**Verdict and summary**

- R7. The covered-minute and verdict rules are the same for every set, as defined in R13 and R14 of the land-grid plan, so verdicts from different sets can be compared.
- R8. When the day ends, the page shows the playing set's verdict and a summary with one line each for Mosques, Land grid 2°, Land grid 5° and Land grid 10°, giving TRUE or FALSE and, when FALSE, the number of silent minutes.
- R9. Summary lines are computed without replaying the day and without slowing playback; a line that is not ready yet says so.
- R10. The assumption line names the active set. For Mosques it says the places are mosques mapped in OpenStreetMap, gives the snapshot date and the number of mosques, and keeps the method and date as today.

**Globe and attribution**

- R11. The tally and verdict count every place in the active set; the globe may show fewer lights than places when many places call in the same minute.
- R12. The page always shows "© OpenStreetMap contributors" linked to OpenStreetMap's copyright page.
- R13. The mosque data shipped with the page is offered under the ODbL, and the repo records its source query and snapshot date.

**Loading and language**

- R14. Loading the mosque data uses the existing loading state, and a failure shows the existing load-error line.
- R15. Every new piece of text exists in English and Bahasa Indonesia.

### Acceptance Examples

- AE1. **Covers R2, R5, R10, R12.** **Given** a first visit, **when** the page finishes loading, **then** Mosques is selected, no spacing control is offered, the assumption line names OpenStreetMap mosques with a snapshot date and mosque count, and the OpenStreetMap credit is visible.
- AE2. **Covers R8, R9.** **Given** Mosques is playing, **when** the day ends, **then** the Mosques verdict shows, and the summary lists Mosques and Land grid 2°, 5° and 10°, each TRUE or FALSE with silent minutes for FALSE.
- AE3. **Covers R1, R5.** **Given** Mosques is playing, **when** the viewer picks Land grid, **then** the day restarts on the grid at the current spacing and the spacing control appears.
- AE4. **Covers R4.** **Given** two mapped mosques a few hundred metres apart, **when** the Mosques set is built, **then** they may count as one place, and its adzan times are within one minute of each mosque's own.
- AE5. **Covers R6.** **Given** a mapped mosque at about 68°N in December, where Asr comes out before Dhuhr, **when** the day is built, **then** that mosque is dropped and the verdict ignores it.
- AE6. **Covers R14.** **Given** the mosque data fails to load, **when** the page boots, **then** the load-error line shows and the controls stay disabled.

### Success Criteria

- On a typical laptop, the page is ready to play the Mosques set within a few seconds of the data arriving, and playback stays smooth at the default speed.
- A viewer who sees a FALSE for Mosques can tell from the screen alone that it means "no mapped mosque", not "no mosque".

### Scope Boundaries

- Muslim-population cities as a place set.
- Checking every day of a year instead of today only.
- A view of the grid filtered to cells that contain a mosque.
- Fetching OpenStreetMap live from the page; the data is a shipped snapshot.
- Details about individual mosques, such as names or pop-ups.
- Other calculation methods, or a method picker.
- Considered and not built: a constant-time free-slot list for lights. The existing pool scan stays unless the browser check shows frame drops during a Mosques day.
- Considered and not built: a Web Worker for building events. Sliced building on the main thread (KTD6) is about 4 s of work by measurement. This would change if the browser load check exceeds 10 s on a laptop.

<!-- ce-section: work-relationships -->
### How This Work Fits Together

This plan covers the mosque place set and the cross-set summary. The breakdown below is the current understanding, not a committed roadmap.

- Muslim-population cities as another place set.
  - Depends on the place-set picker and summary from this plan (R1, R8).
  - Still to decide: what makes a city count, since no free city-level Muslim population data exists and Pew's country figures need an account and terms.
- A whole-year scan of a place set.
  - Shares the verdict rules (R7).
  - Can proceed independently of the cities set.
- Swap the CesiumJS globe for globe.gl (three.js). Requested by the user on 2026-12-08 as a follow-up after this plan ships.
  - Why: CesiumJS is several MB and slow to start on phones. Each light is its own polyline, which forces the 1,500-light cap (KTD7). A globe.gl point or ring layer could light far more places at once.
  - Scope: `src/globe.js` and the Cesium script tags in `index.html`. The rest of the page uses the globe only through `createGlobe`, `addLight`, `freeLights`, `advanceLights`, `clearLights` and `applyCamera`.
  - Still to decide: how to rebuild the sun-following camera and its ease-back (`src/camera-follow.js` stays as is), whether to keep or raise the light cap, and which base imagery to use.

### Dependencies / Assumptions

- OpenStreetMap had 345,380 objects tagged `religion=muslim` as of 2026-12-07; 295,145 of them are also tagged as places of worship and 96,417 as mosque buildings. The tags overlap, so the de-duplicated mosque count is unknown until the snapshot is taken.
- Mosque mapping completeness by country has not been measured by anyone we found. Countries with sparse mapping can produce silent minutes that real mosques would fill.
- Some features tagged as Muslim places of worship are prayer rooms where adzan may not be called. They are counted as mosques.
- The ODbL reading in R13 is ours, not legal advice.
- A one-time worldwide extract is assumed to be obtainable; a single public Overpass query for this volume has not been tried.

### Sources / Research

- Taginfo statistics for `religion=muslim`: https://taginfo.openstreetmap.org/api/4/tag/stats?key=religion&value=muslim and tag combinations: https://taginfo.openstreetmap.org/api/4/tag/combinations?key=religion&value=muslim
- OpenStreetMap attribution and ODbL guidance: https://osmfoundation.org/wiki/Licence/Attribution_Guidelines
- Overpass API usage policy and limits: https://wiki.openstreetmap.org/wiki/Overpass_API
- Prior real-data test of the claim, using about 23,000 cities with over 1,000 Muslims and a whole year: https://sulemankazi.github.io/projects/azan — no minute without adzan; the thinnest case was 11 minutes in the year with three cities calling.
- Seam for swapping place sets: R11 and KTD5 of `docs/plans/2026-12-08-1116-feat-adzan-globe-simulation-plan.md`; the place set enters the simulation only through `build()` in `src/app.js`.

---

## Planning Contract

### Key Technical Decisions

- KTD1. **The snapshot is built offline by a Node script that queries Overpass in tiles.** The script queries `amenity=place_of_worship` with `religion=muslim`, plus `building=mosque`, over nodes, ways and relations, asking for centre points. It sets an explicit query timeout and tiles the world in 30°×30° boxes. A tile fails on a non-2xx response, a fetch timeout, or a 200 response whose JSON `remark` reports a runtime error, which Overpass returns when a query dies partway with a truncated element list. A failed tile is never cached; it is split into four and retried. It tries a list of public Overpass endpoints with exponential backoff, and it sends an identifying user agent with no personal details. On 2026-12-08 `overpass-api.de` was at capacity while `maps.mail.ru/osm/tools/overpass` answered an Indonesia count (83,106 objects) in seconds. Raw responses are cached in an ignored scratch folder and never committed. The snapshot date is the oldest `osm3s.timestamp_osm_base` among the responses, since mirrors can lag the main database. The page never contacts Overpass. Governs R3, R13.
- KTD2. **A mosque mapped twice counts once.** Every element is unique by OSM type and id. Any two elements, of any type, whose centres lie within 50 m are treated as the same mosque, which also merges a site outline and the building outline drawn inside it. The stored `mosqueCount` is the de-duplicated count shown on screen. Governs R3, R10.
- KTD3. **Grouping uses adaptive square cells checked against real prayer times.** Cells start at 0.25° and the place is the mean position of the cell's mosques. Each mosque's six times (Fajr, sunrise, Dhuhr, Asr, Maghrib, Isha) are compared with the place's on four reference dates (both equinoxes and both solstices of the snapshot year). A cell where any mosque differs by more than 60 seconds splits into four, down to 0.01°. Below that, each mosque stays its own place. The check computes times with adhan's rounding turned off, so the 60-second bound holds for the true times, not only the displayed minutes. A pair where either time is missing (polar) is skipped, because R6 drops those places at runtime. Measured on 2026-12-08: moving 0.1° in latitude shifts a time by up to about two minutes at 45°N, so 0.25° cells will split in places. Governs R4. (session-settled: user-directed — chosen over keeping only land-grid points that contain a mosque, which can shift adzan times by up to about 4 minutes at 2°, and over a fixed random sample of about 20,000 mosques: a FALSE must mean a real gap among mapped mosques.)
- KTD4. **The shipped file is compact JSON.** `data/mosques.json` holds `snapshot` (date), `source`, `query`, `mosqueCount`, `minCellDeg`, and `places` as a flat array of latitude and longitude rounded to 4 decimals. Its licence notice, attribution and the exact query live in `data/mosques.LICENSE.md`. The file is checked in as built and rebuilt only by re-running the script. Governs R3, R13.
- KTD5. **Place sets are named sources behind the existing seam.** A new pure module turns the mosque file into `{lat, lon}` places and validates its shape. The land grid keeps using `landGrid`. Events, verdict, playback and globe stay unaware of where places come from, per KTD5 of the land-grid plan. Governs R1, R7.
- KTD6. **All four sets are built once during loading, in slices that yield to the browser.** Mosques, plus the grid at 2°, 5° and 10°, are built before Play is enabled. Counts are kept for all four. Mosque events are kept after building; grid events are built for the grid set on screen and rebuilt when the spacing changes. Building runs in slices of a few thousand places, yielding between slices, so the loading text and the globe keep painting. Switching sets rebuilds only the cheap grid events, or reuses the cached mosque events. Measured in Node: 0.028 ms per place, so about 150,000 mosque places take roughly 4 s. A Web Worker was considered and not built (see Scope Boundaries). Governs R1, R8, R9.
- KTD7. **Live lights are capped and sampled evenly.** At most 1,500 lights are alive at once. When a frame crosses more events than the free slots, an even stride across that frame's events picks which ones light up. The existing pool lookup stays. Governs R11.
- KTD8. **Controls and credit placement.** A place-set select sits in the bottom controls before the spacing select, and the spacing label is hidden while Mosques is selected. The OpenStreetMap credit is a line at the bottom of the top-left panel, linked to `https://www.openstreetmap.org/copyright`. The summary is a compact four-row list inside the verdict box, one line per set, under the longest-silence line and above the silent-minutes section. The silent-minutes list stays the only scrolling region, and at widths up to 600px the verdict box's repeated assumption line is hidden to make room. The playing set's line carries a visible text label in both languages, not colour alone; for Land grid it marks the line for the selected spacing. Governs R5, R8, R12.
- KTD9. **Text keys.** The grid keeps its existing `assumption` text. Mosques get a new assumption entry that takes the mosque count, snapshot date, method and date. New entries cover the set picker label, the two set names, the summary heading and summary lines, in both languages. Governs R10, R15.
- KTD10. **Mosque loading joins the existing boot failure path.** The mosque file is fetched alongside the land file, checked for HTTP status, and validated. Any failure shows the existing load-error line. Governs R14.

### High-Level Technical Design

```mermaid
flowchart TB
  A[Overpass endpoints] -->|tiled queries, offline| B[build script: de-duplicate, KTD2]
  B --> C[adaptive grouping with prayer-time check, KTD3]
  C --> D[data/mosques.json + data/mosques.LICENSE.md]
  D -->|fetch at boot, KTD10| E[mosque place source, KTD5]
  F[data/ne_110m_land.geojson] --> G[landGrid 2, 5, 10]
  E --> H[sliced event building, KTD6]
  G --> H
  H --> I[counts per set: summary R8]
  H --> J[events of the set on screen]
  J --> K[clock and capped lights, KTD7]
```

### Assumptions

- The four reference dates bound the grouping error for every date of the year, because prayer-time sensitivity to position changes smoothly with season. This has not been tested on dates in between.
- About 150,000 places after grouping, a file of about 3 MB and roughly 750,000 events for Mosques. The real numbers come out of U1. The stop condition in the Goal Capsule covers the file size.
- Keeping event objects in their current shape stays within memory on a laptop. If the browser check shows heavy memory use or a load over 10 s, U3 may store event times as numbers instead of dates.
- The public Overpass mirrors in KTD1 remain usable for a one-off extract.

### Sequencing

U1 produces the data file that U2 reads. U3 and U4 are independent of each other and depend only on existing modules. U5 wires everything into the page and depends on U2, U3 and U4.

---

## Implementation Units

### U1. Mosque snapshot builder and data file

- **Goal:** Produce `data/mosques.json` and `data/mosques.LICENSE.md` from OpenStreetMap, de-duplicated and grouped within the one-minute bound.
- **Requirements:** R3, R4, R13; KTD1, KTD2, KTD3, KTD4.
- **Dependencies:** None.
- **Files:**
  - create `tools/mosque-cells.js` (pure de-duplication and grouping)
  - create `tools/build-mosques.mjs` (fetching, caching, writing)
  - create `tests/mosque-cells.test.js`
  - create `data/mosques.json`, `data/mosques.LICENSE.md`
  - modify `.gitignore` to ignore the raw cache folder
- **Approach:**
  1. Pure module: de-duplicate elements (KTD2), group into adaptive cells (KTD3), and return places plus counts. It uses the shared `prayerTimes` from `src/events.js`, so the check uses the same method and high-latitude rule as the page.
  2. Script: fetch tiles per KTD1 into the cache, feed every element to the pure module, and write the two data files. Print the counts, the number of cells per size, and the worst time difference found.
  3. Run the script once and commit its output.
- **Execution note:** Write the grouping tests first. The fetch is proven by running the script once.
- **Patterns to follow:** `src/places.js` for pure place-producing code; `tests/places.test.js` and `tests/events.test.js` for test style.
- **Test scenarios:**
  - A node and a way centre 20 m apart with Muslim worship tags count as one mosque; 200 m apart they count as two.
  - The same element id appearing in two overlapping tiles counts once.
  - Two way centres 20 m apart, one a worship-tagged site and one a mosque building, count as one mosque.
  - A 200 response whose `remark` reports a runtime error is treated as a failed tile: not cached, and split for retry.
  - The snapshot date is the oldest base timestamp across the responses.
  - Two mosques 1 km apart near the equator share one place, and every one of their six unrounded times is within 60 s of the place's on all four reference dates.
  - Covers AE4. Mosques spread across a 0.25° cell at 45°N split into smaller cells, and every resulting place meets the 60 s bound.
  - A cell that still fails at 0.01° yields one place per mosque.
  - A mosque at 70°N, where some times are missing, is grouped without error and not counted as a violation.
  - The output place list has even length, and every latitude and longitude is in range and rounded to 4 decimals.
- **Verification:** The unit tests pass. The script's printed worst difference is at most 60 s. `data/mosques.json` exists under 8 MB with a `mosqueCount` of the same order as taginfo's 295,145 worship-tagged objects.

### U2. Mosque place source

- **Goal:** Turn the shipped file into places the simulation accepts, and refuse a malformed file.
- **Requirements:** R1, R3, R10, R14; KTD5, KTD10.
- **Dependencies:** U1 (file shape).
- **Files:**
  - create `src/place-sets.js`
  - create `tests/place-sets.test.js`
- **Approach:** Export a function that validates the parsed file and returns `{ places, mosqueCount, snapshot }`, where `places` is `{lat, lon}[]`. Validation checks the fields KTD4 names, an even-length numeric `places`, and coordinate ranges. Any failure throws an error that names the field.
- **Patterns to follow:** `src/places.js` (pure, no DOM).
- **Test scenarios:**
  - A two-place file yields two `{lat, lon}` objects in order, plus its count and snapshot date.
  - An odd-length `places` array throws.
  - A latitude of 95 throws.
  - A missing `snapshot` throws, naming the field.
  - Integration: the committed `data/mosques.json` parses and validates, and its place count is between 10,000 and 400,000.
- **Verification:** Tests pass against both the fixtures and the committed data file.

### U3. Sliced event building

- **Goal:** Build counts and events for large place sets without freezing the page.
- **Requirements:** R6, R7, R9; KTD6.
- **Dependencies:** None.
- **Files:**
  - modify `src/events.js`
  - modify `tests/events.test.js`
- **Approach:** Add an async builder that walks places in slices and awaits an injected yield function between slices. It gives exactly the same events and counts as `buildEvents`, and it can skip keeping events when only counts are wanted. `buildEvents` and its polar and order filter stay as they are.
- **Patterns to follow:** The existing `buildEvents` loop and its tests.
- **Test scenarios:**
  - For the test file's mixed places, the sliced builder with slices of 2 gives events and counts deep-equal to `buildEvents`.
  - The yield function is called once between each pair of slices, and not after the last.
  - Counts-only mode returns counts equal to `buildEvents` and no events.
  - Covers AE5. A place at 67°N 20°E is dropped in the sliced builder too.
  - An empty place list gives zero counts and no events.
- **Verification:** Tests pass, and the existing events tests are unchanged and passing.

### U4. Capped, evenly sampled lights

- **Goal:** Keep the globe smooth when thousands of places call in the same frame.
- **Requirements:** R11; KTD7.
- **Dependencies:** None.
- **Files:**
  - create `src/thin.js`
  - create `tests/thin.test.js`
  - modify `src/globe.js`
- **Approach:**
  - A pure helper picks `n` items from a list at an even stride, keeping order.
  - The globe exposes how many light slots are free under the 1,500 cap.
  - The frame loop (wired in U5) asks for the free count and lights the thinned subset.
- **Patterns to follow:** `src/camera-follow.js` for pure helpers beside `src/globe.js`.
- **Test scenarios:**
  - Picking 3 from 9 items returns the 1st, 4th and 7th.
  - Picking 5 from 3 items returns all 3.
  - Picking 0 returns an empty list.
  - The picked items keep their original order.
- **Verification:** Tests pass. In the browser, the light pool never exceeds 1,500 during a Mosques day.

### U5. Page wiring: set picker, summary, credit and text

- **Goal:** Let the viewer play either set, see the four-line summary at day end, and always see the credit and the right assumption, in both languages.
- **Requirements:** R1, R2, R5, R8, R9, R10, R11, R12, R14, R15; KTD6, KTD8, KTD9, KTD10.
- **Dependencies:** U2, U3, U4.
- **Files:**
  - modify `index.html`, `style.css`, `src/app.js`, `src/i18n.js`
  - modify `tests/i18n.test.js`
- **Approach:**
  1. Boot (inside the existing try block): fetch the land and mosque files together, then build all four sets with the sliced builder while the loading text shows (KTD6). Keep counts for all four and mosque events.
  2. The set and spacing selects pick which counts and events drive the clock. Switching restarts the day, per R1.
  3. The frame loop lights the thinned subset of crossed events (U4).
  4. The verdict box renders the summary from the cached counts using `verdict()`.
  5. The assumption, set names and summary come from new text entries in both languages.
  6. The credit line is plain markup with a link.
- **Patterns to follow:** The existing `render`, `renderPanel` and `renderVerdict` split in `src/app.js`; `[data-i18n]` elements; the `#x[hidden]` CSS rule.
- **Test scenarios:**
  - English and Indonesian both define every new key, as the existing key-parity test checks.
  - The Mosques assumption text includes the formatted mosque count, the snapshot date, the method and the date, in each language.
  - A summary line for a FALSE set includes its silent-minute count, and a TRUE line does not.
  - English and Indonesian both define the playing-set label.
- **Verification:** The browser checks in the Verification Contract pass for AE1, AE2, AE3 and AE6.

---

## Verification Contract

| Check | How | Proves |
|---|---|---|
| Unit tests | `npm test` | U1–U5 logic, text keys and parity |
| Data build | `node tools/build-mosques.mjs`, run once | Snapshot fetched, worst difference at most 60 s, file under 8 MB |
| Browser: first load | Serve the repo root over HTTP and open it in headless Chrome | AE1: Mosques selected, no spacing control, Mosques assumption, credit visible, no console errors |
| Browser: day end | Play Mosques at 960× to the end | AE2: verdict plus four summary lines |
| Browser: switching | Pick Land grid while playing | AE3: day restarts, spacing control appears |
| Browser: failure | Make `data/mosques.json` return 404 | AE6: load-error line, controls disabled |
| Load time | Time from page open to Play enabled, logged | Success Criteria: ready within a few seconds of the data arriving; above 10 s triggers the Assumptions fallback |

---

## Definition of Done

- Every unit's verification holds, and `npm test` passes in full.
- `data/mosques.json` and `data/mosques.LICENSE.md` are committed with the snapshot date, and the raw Overpass cache is not.
- The browser checks in the Verification Contract pass with no console errors.
- AE1–AE6 are each shown by a test or a browser check.
- Code from abandoned approaches is removed from the diff.
