---
title: Adzan Globe Simulation - Plan
type: feat
date: 2026-12-08
topic: adzan-globe-simulation
artifact_contract: ce-unified-plan/v1
product_contract_source: ce-brainstorm
execution: code
---

# Adzan Globe Simulation - Plan

## Goal Capsule

- **Objective:** Anyone who opens the page, or watches a recording of it, can see one simulated day of adzan sweeping around the globe and get a clear TRUE or FALSE answer to "adzan is called somewhere every minute, 24/7", with the assumption behind that answer stated on screen.
- **Means:** A static page with a CesiumJS globe, prayer times computed in the browser, and an AlAdhan spot check (KTD1, KTD2, KTD9).
- **Product authority:** The Product Contract below owns behavior; the Planning Contract owns mechanism within it. It covers the land-grid version only; place sets based on mosques or Muslim population are later work and not active scope.
- **Stop conditions:** Stop and report if the vendored `adhan` times disagree with AlAdhan by more than one minute for a spot-check city, or if the page cannot run without a private token.
- **Execution profile:** Small static web app, no build step; pure logic in ES modules covered by Node's built-in test runner, the globe verified in a browser.
- **Who finishes:** `ce-work` implements all units; shipping follows the invoking pipeline.
- **Open blockers:** None.

---

## Product Contract

Product Contract preservation: Product Contract unchanged, except the "Deferred to Planning" questions are now answered by KTD1–KTD9 and the section is removed.

### Summary

A static web page with a 3D globe that plays one simulated day, starting at Mecca's Fajr. The camera follows the sun westward, and a green light rises from each land-grid point when its adzan time arrives. A live tally counts covered minutes and the longest silence, and a TRUE or FALSE verdict appears at the end of the day. The verdict always states its assumptions, and viewers can change the grid density. Prayer times are calculated in the browser and spot-checked against the public AlAdhan API, and the interface is in English and Bahasa Indonesia.

### Problem Frame

A common claim is that, because Muslims live at every longitude and pray five times a day, adzan is being called somewhere on Earth every minute without a break. It is easy to repeat and hard to check: checking it means knowing every place's prayer times for a whole day in one shared clock, and then finding out whether any minute has no adzan anywhere.

An earlier prototype in this folder tried this and cannot answer the question. It reads each place's local prayer times as UTC (`main.js:104-106`), so the order of events is wrong. It uses only the first 100 grid points (`main.js:83`), which all lie on latitude −60, in the Southern Ocean. It has no land filter, no verdict, and no start from Mecca. It also hardcodes a Cesium Ion token (`main.js:2`), which rules out sharing it as a public link.

The result is meant for three uses at once: the owner settling the question for themselves, a link shared with friends or a mosque community, and a screen recording for social media. Viewers in the last two groups were not part of this design discussion, so the page has to explain itself.

### Key Decisions

- **Places are a uniform grid of points over land.** Every land point at the chosen spacing is treated as a place where adzan is called. With a dense grid the claim is easy to pass, and that is accepted for this version. Governs R7, R8. (session-settled: user-directed — chosen over Muslim-presence cities, all major world cities, and OpenStreetMap mosque locations: the user wants the astronomical sweep first, with real-place sets as the next step.)
- **Prayer times are calculated in the browser and spot-checked against AlAdhan.** This loads instantly and works at any grid density, while showing that the numbers agree with a public API. Governs R9, R10. (session-settled: user-approved — chosen over a pre-built file of AlAdhan results and live AlAdhan calls on every page load: about 4,700 points at 2° would mean thousands of calls, a slow page, and rate limits.)
- **The camera follows the sun from Mecca, and the user can take over.** It starts on Mecca and turns west at the Earth's rotation rate. Dragging overrides it, and it eases back after a short idle time. Governs R5, R6. (session-settled: user-directed — chosen over flying to a featured adzan every few seconds and a fixed camera the user drags, after comparing rough animated sketches of all three.)
- **The verdict builds during playback and is declared at the end of the day.** Governs R12, R14. (session-settled: user-approved — chosen over showing the verdict before playback and a live tally with a "show verdict now" button: a verdict at the end gives viewers and recordings a payoff.)
- **The verdict states its assumption, and viewers can change the grid density.** This answers the risk that a dense grid looks rigged or overclaims. Governs R8, R15. (session-settled: user-directed — chosen over accepting the dense-grid result without comment: mosque and Muslim-population place sets follow later.)
- **The interface is bilingual, with a toggle.** Governs R17. (session-settled: user-directed — chosen over English only and Bahasa Indonesia only, for an audience that includes an Indonesian mosque community.)
- **One standard calculation method is used everywhere: Muslim World League.** Fajr and Isha can differ by 10 to 20 minutes between methods, so the method is stated with the verdict rather than hidden. Governs R9, R15.
- **Every prayer gets the same green light.** This follows the original request. The prototype's per-prayer colours, prayer filter and "show the mark" button are dropped. Governs R3.
- **The simulated day is today, as dated in Mecca.** It starts at Mecca's Fajr and runs 24 hours. Governs R1.

### Requirements

**Playback**

- R1. Pressing Play, at the bottom of the screen, starts a simulated day at Mecca's Fajr on today's date in Mecca and runs it forward for 24 hours.
- R2. The viewer can play, pause and reset, and can change the playback speed. The default speed plays the whole day in a few minutes.
- R3. When a place's adzan time arrives in the simulation, a green light rises from that place. All five prayers use the same green.
- R4. The current simulated time is always visible.

**Camera**

- R5. The camera starts over Mecca, then turns westward at the Earth's rotation rate, so it stays at the same position relative to the sun.
- R6. The viewer can drag and zoom the globe at any time. After a few seconds with no input, the camera eases back to following the sun.

**Places and prayer times**

- R7. The places are evenly spaced grid points on land. Antarctica and polar areas where the sun does not rise or set that day are left out.
- R8. The viewer can choose a grid spacing of 2°, 5° or 10°, and 2° is the default. Changing the spacing resets the simulation and the tally.
- R9. Times for all five prayers are calculated in the browser for every place, using the Muslim World League method. Places where twilight never fully ends get the standard high-latitude adjustment, so every place still has five prayer times.
- R10. On load, the page compares its own times for Mecca and a few other places against the AlAdhan API, using the same method, and shows the result as matching, differing (with the differences), or unavailable. Playback never waits for this check.
- R11. The set of places is a single replaceable input. A later set, such as mosques or population-weighted cities, can replace the grid without changing playback, the camera or the verdict.

**Verdict**

- R12. During playback, a live tally shows the minutes elapsed, how many of those minutes had at least one adzan, and the longest silence so far.
- R13. A minute counts as covered when at least one adzan in the active set of places falls in that UTC minute of the simulated day. The day has 1,440 minutes.
- R14. When the day ends, a verdict appears. It is TRUE when all 1,440 minutes are covered. Otherwise it is FALSE and lists the silent minutes and the longest silence.
- R15. The tally and the verdict always show their assumption: land-grid places at the current spacing, the calculation method, and the date.

**Sharing and language**

- R16. The app runs as a static page, with no server of its own and no private keys or tokens in the source.
- R17. All on-screen text is available in English and Bahasa Indonesia, with a toggle. This includes the controls, the tally, the verdict, the assumption and the spot-check result.
- R18. The verdict, tally and assumption can be read on screen without opening a panel, so a screen recording explains itself.

### Key Flows

- F1. Watch the day and get the verdict
  - **Trigger:** A viewer opens the page and presses Play.
  - **Steps:** The spot check runs in the background and shows its result. The clock starts at Mecca's Fajr and the camera sits over Mecca. Green lights rise as places reach their adzan times while the camera follows the sun west. The tally updates every simulated minute. The viewer may drag the globe, and the camera resumes following after a short idle time. At 24 hours the verdict appears with its assumption.
  - **Outcome:** The viewer has seen the full day and has a TRUE or FALSE answer that states what it assumed.
  - **Covered by:** R1, R3, R4, R5, R6, R10, R12, R14, R15

### Acceptance Examples

- AE1. **Covers R1, R5.** **Given** the page has loaded, **when** the viewer presses Play, **then** the simulated clock shows today's Mecca Fajr time and the camera is over Mecca.
- AE2. **Covers R6.** **Given** playback is running, **when** the viewer drags the globe to the Americas and lets go, **then** the camera stays there for a few seconds, then eases back to the sun-following position.
- AE3. **Covers R8, R15.** **Given** a simulation is half-way through at 2°, **when** the viewer switches to 10°, **then** the simulation and tally reset and the assumption shows 10°.
- AE4. **Covers R14.** **Given** a spacing that leaves some minutes with no adzan, **when** the day ends, **then** the verdict is FALSE and lists those minutes and the longest silence.
- AE5. **Covers R10.** **Given** AlAdhan cannot be reached, **when** the page loads, **then** playback works normally and the spot check shows as unavailable.
- AE6. **Covers R17.** **Given** playback is running in English, **when** the viewer switches to Bahasa Indonesia, **then** all on-screen text changes language and playback continues without resetting.

### Success Criteria

- For every spot-checked place, the computed times match AlAdhan's to within one minute.
- Running the same date, spacing and method twice gives the same verdict and the same silent minutes.

### Scope Boundaries

- Place sets based on OpenStreetMap mosques or on Muslim population, which are the next piece of work (see How This Work Fits Together).
- A date picker; the simulation always uses today in Mecca.
- A calculation-method picker.
- Per-prayer colours and a prayer filter.
- Adzan audio.
- Hosting and deployment beyond the page being static.

<!-- ce-section: work-relationships -->
### How This Work Fits Together

This plan covers the land-grid simulation and verdict. The later areas below are the current understanding, not a committed roadmap.

- Real-place sets: mosque locations from OpenStreetMap, and cities weighted by Muslim population.
  - Depends on R11, the replaceable set of places.
  - Shares the verdict rules in R13 and R14, so the answers can be compared across place sets.
  - Still to decide: the data sources, and whether viewers switch between place sets inside the app.

### Dependencies / Assumptions

- The AlAdhan public API stays reachable for the spot check. Playback does not depend on it (R10).
- Viewers use a modern desktop or mobile browser with WebGL.
- A public base-map imagery source can be used without a private token (R16).

### Sources / Research

- Existing prototype: `index.html`, `main.js`, `style.css`. The defects named in the Problem Frame were confirmed against the source at the lines cited there.
- AlAdhan prayer-times API (`api.aladhan.com`): the public source for the spot check.

---

## Planning Contract

### Key Technical Decisions

- KTD1. **Keep CesiumJS from the CDN, with no Ion token and a bundled base map.** The prototype already loads CesiumJS 1.113 from `cesium.com` (`index.html:9-13`), and that build ships the Natural Earth II imagery under `Assets/Textures/NaturalEarthII` (verified reachable). Use it as the base layer and turn off every Ion-backed widget (geocoder, base-layer picker), so no token is needed and no OpenStreetMap tile policy applies to shared traffic. Governs R16. Rejected: globe.gl, because the prototype and the request both name CesiumJS and nothing in the requirements needs a switch.
- KTD2. **Vendor the `adhan` 4.4.6 single-file ESM bundle.** `adhan` (MIT) ships `lib/bundles/adhan.esm.js` (38 KB), which runs unchanged in the browser and in Node tests. Its Muslim World League times matched AlAdhan `method=3` within one minute for Mecca, Jakarta, Cairo, Dakar and Istanbul on 2026-12-08 (Dhuhr is +1 min because `adhan` adds a 1-minute Dhuhr adjustment for this method). Use `HighLatitudeRule.recommended` and leave polar-circle resolution at its default (unresolved), so a place with no sunrise or sunset yields invalid times. Governs R9, R7.
- KTD3. **Decide land with a vendored Natural Earth 110m land GeoJSON and a point-in-polygon test at load.** The file is public domain and 138 KB. Grid points sit on multiples of the spacing, latitude above −60° (which removes Antarctica) and below 84°. A point counts when it falls inside any land polygon, then is dropped if any of its five prayers or its sunrise/sunset is invalid (the polar case). A bounding-box prefilter keeps about 16,000 candidate tests at 2° fast enough for page load. Governs R7, R8.
- KTD4. **Build the whole day's events once per spacing, then play them back.** `t0` is Mecca's Fajr instant on today's Mecca date (derived through the `Asia/Riyadh` time zone). For each place, compute prayer times for that place's calendar dates D−1, D and D+1 and keep the instants in `[t0, t0 + 24h)`; a single local date misses events for places far east or west of Mecca. Sort the events and fill a 1,440-slot per-minute count array, with minute index `floor((t − t0) / 60s)`. These are R13's "UTC minutes of the simulated day": `adhan` rounds times to whole minutes, so `t0` and every slot boundary fall on whole UTC minutes. The tally and verdict read only that array. Pass each calendar date to `adhan` as a `Date` built from local year, month and day components, because `adhan` reads `getFullYear`/`getMonth`/`getDate` in the runtime's time zone; a UTC-midnight date shifts a day back for viewers west of UTC. Governs R1, R13, R14.
- KTD5. **The place set is one array produced by one place-source function.** Events, verdict, playback and globe consume `{lat, lon}` items and never know about grids. Swapping in another source later touches only that function. Governs R11.
- KTD6. **Draw lights with Cesium primitive collections, not Entities, with a real-time lifetime.** Each light rises for about 0.5 s and fades out by about 2 s of real time, whatever the playback speed; a lifetime in simulated minutes would last under half a second at 480× and read as flicker. At 2° and 480× that is roughly 16 events per simulated minute × 8 simulated minutes per second × 2 s, about 250 live lights, and about 500 at 960×. A reused polyline (glow material) or point primitive pool avoids the per-Entity overhead the prototype has. Governs R3.
- KTD7. **The app owns a simulation clock driven by `requestAnimationFrame`.** Speed presets of 60×, 240×, 480× and 960× are offered, with 480× as the default (one day in 3 minutes). Each frame's real delta is clamped to 250 ms so a backgrounded tab does not jump hours forward. The clock stops exactly at `t0 + 24h` and triggers the verdict. Governs R2, R4.
- KTD8. **Camera following is a small pure state machine fed by input events.** The target longitude is Mecca's longitude minus 0.25° per simulated minute (the Earth's 15° per hour), at Mecca's latitude and a hemisphere-wide altitude. Input is pointer-down, pointer-move while a pointer is pressed, pointer-up, wheel or pinch on the canvas; any of them switches to user control. The camera eases back over about 1.5 seconds once 5 seconds pass after the last input, so a long drag is never interrupted and the wait starts when the viewer lets go. Governs R5, R6.
- KTD9. **The spot check makes five sequential AlAdhan calls with `method=3&iso8601=true`.** The cities are Mecca, Jakarta, Cairo, Istanbul and Dakar. ISO timestamps carry the offset, which avoids the prototype's UTC bug, and the API allows browser calls (`Access-Control-Allow-Origin: *`, limit 12 requests per second). A difference over one minute is reported as "differs"; any network or parse failure is reported as "unavailable". Governs R10.
- KTD10. **Translations live in one dictionary module with English and Bahasa Indonesia keys.** The default language follows `navigator.language` (Indonesian for `id*`, otherwise English). Toggling re-renders the text and leaves the simulation alone. Governs R17.
- KTD11. **Tests use Node's built-in test runner with no dependencies.** A minimal `package.json` sets `"type": "module"` so the browser modules load unchanged in Node. Cesium-bound code stays thin, and its logic (camera follow, playback clock) sits in pure modules that are tested. Governs R16 through the no-build static shape.
- KTD12. **Replace the prototype rather than extend it.** `main.js` holds the Ion token, the UTC bug and the per-prayer UI, so it is deleted and the new modules live in `src/`. `index.html` and `style.css` are rewritten. Governs R16.

### High-Level Technical Design

Data flow from places to screen. Everything left of the playback clock is computed once per spacing.

```mermaid
flowchart TB
  L[Land GeoJSON + spacing] --> P[Place source: land grid]
  P --> E[Event builder: adhan times in t0..t0+24h]
  E --> C[Per-minute counts, 1440 slots]
  E --> S[Sorted events]
  K[Playback clock] --> G[Globe: lights + camera]
  S --> G
  K --> T[Tally + verdict panel]
  C --> T
  X[AlAdhan spot check] --> T
  I[i18n dictionary] --> T
```

Playback and camera states. The camera states run only while playback is running or paused.

```mermaid
stateDiagram-v2
  [*] --> Ready
  Ready --> Playing: Play
  Playing --> Paused: Pause
  Paused --> Playing: Play
  Playing --> Ended: clock reaches t0+24h
  Playing --> Ready: Reset or spacing change
  Paused --> Ready: Reset or spacing change
  Ended --> Ready: Reset or spacing change
  Ended --> Playing: Play (restarts day)
  state Camera {
    [*] --> Following
    Following --> UserControl: pointer, wheel or pinch
    UserControl --> UserControl: more input
    UserControl --> Easing: 5 s idle
    Easing --> Following: ease done
    Easing --> UserControl: input
  }
```

### Output Structure

```text
index.html
style.css
package.json
data/ne_110m_land.geojson
vendor/adhan.esm.js
src/
  app.js            UI wiring, controls, tally/verdict panel
  places.js         land test + grid place source
  events.js         day window, event list, per-minute counts
  verdict.js        tally and verdict from counts
  playback.js       simulation clock
  camera-follow.js  camera target + follow state machine
  globe.js          Cesium viewer, base layer, light pool, camera apply
  spot-check.js     AlAdhan comparison
  i18n.js           English / Bahasa Indonesia strings
tests/
  places.test.js
  events.test.js
  verdict.test.js
  playback.test.js
  camera-follow.test.js
  spot-check.test.js
  i18n.test.js
```

### Assumptions

- Default speed 480× (3 minutes per day), idle delay 5 seconds and ease-back of about 1.5 seconds are reasonable readings of "a few minutes" (R2) and "a few seconds" (R6).
- The 110m land data misses very small islands; at 2° spacing almost none of them would hold a grid point anyway.
- The language choice is not remembered between visits; nothing in the requirements asks for it.
- The project folder is not yet a git repository; implementation may initialize one so units can be committed.
- The page is served over HTTP (any static server) because ES modules and the GeoJSON fetch do not load from `file://`.

### Risks

- At 2° the event build runs about 4,700 places × 3 days of `adhan` calculations on load. If it blocks the main thread noticeably, show a loading state; moving it to a worker is deferred unless measured load exceeds a few seconds.
- The Cesium CDN pin (1.113) is old but stable; bumping it is out of scope.

---

## Implementation Units

### U1. Scaffold the static app and vendor its data

**Goal:** Put the no-build project shape in place: module type, test command, vendored `adhan` and land data, and the prototype removed.

**Requirements:** R16; KTD2, KTD3, KTD11, KTD12.

**Dependencies:** None.

**Files:**
- Create `package.json` (module type, `test` script running Node's test runner over `tests/`, no dependencies)
- Create `vendor/adhan.esm.js` (from `adhan@4.4.6` `lib/bundles/adhan.esm.js`, keep its MIT header)
- Create `data/ne_110m_land.geojson` (Natural Earth 110m land, public domain)
- Delete `main.js` (the original request note `Web App that can simulate and visua.txt` stays)

**Approach:**
1. Add the vendored files with a one-line source and license note at the top of each where the format allows (not inside the GeoJSON).
2. Remove `main.js`; `index.html` is rewritten in U8, so the page is briefly broken between U1 and U8.

**Test expectation:** none -- scaffolding and vendored files; U2 and U3 tests exercise them.

**Verification:** Importing `vendor/adhan.esm.js` from Node works, the GeoJSON parses, and no file in the repo contains an Ion token.

### U2. Land-grid place source

**Goal:** Produce the list of land grid points for a given spacing.

**Requirements:** R7, R8, R11; KTD3, KTD5.

**Dependencies:** U1.

**Files:**
- Create `src/places.js`
- Create `tests/places.test.js`

**Approach:**
- One exported place-source function takes the parsed land GeoJSON and a spacing (2, 5 or 10) and returns `{lat, lon}` items on multiples of the spacing, latitude in (−60, 84), inside any land polygon (ray casting with bounding-box prefilter, holes respected).
- The polar drop (invalid prayer times) happens in U3, where times exist.

**Test scenarios:**
- A point inside a simple square polygon is land; a point outside is not.
- A point inside a polygon's hole is not land.
- With the real land file, Mecca's nearest 2° point (22°, 40°) is land and (0°, −30°) in the Atlantic is not.
- No returned point has latitude ≤ −60.
- At 10°, every point's latitude and longitude is a multiple of 10.
- Point counts shrink with spacing: 2° > 5° > 10°, and 2° lands in the low thousands.

**Verification:** Tests pass and the 2° count is plausible (several thousand).

### U3. Day window and adhan events

**Goal:** Turn a place list into the sorted events of the simulated day and the per-minute counts.

**Requirements:** R1, R7, R9, R13; KTD2, KTD4.

**Dependencies:** U1, U2.

**Files:**
- Create `src/events.js`
- Create `tests/events.test.js`

**Approach:**
- A function derives today's Mecca date from a given "now" (time zone `Asia/Riyadh`) and Mecca's Fajr instant `t0` for that date.
- A function computes, per place, Muslim World League times for local dates D−1, D and D+1 with the recommended high-latitude rule, drops the place if any needed time is invalid, and keeps the five prayers whose instants fall in `[t0, t0 + 24h)`.
- It returns events sorted by time (each with place, prayer name and instant) and a 1,440-length count array indexed by minute since `t0`.

**Test scenarios:**
- Covers AE1. For a fixed "now" of 2026-12-08 04:00 UTC, `t0` equals Mecca's Fajr on 2026-12-08 (05:27 +03:00 per AlAdhan, within one minute).
- A place at Mecca yields exactly five events inside the window, the first at minute 0.
- A place at longitude −170 still yields five events in the window (needs the D−1/D+1 dates).
- No event falls before `t0` or at/after `t0 + 24h`.
- A place inside the Arctic in December (e.g., 78°N, 15°E) is dropped as invalid.
- The sum of the count array equals the number of events.
- Running the build twice with the same inputs gives identical events and counts.
- With `process.env.TZ` set to `America/New_York`, `t0` and the events equal those of a run under `Asia/Jakarta`.

**Verification:** Tests pass; at 2° the event total is roughly five per place.

### U4. Tally and verdict

**Goal:** Compute the live tally and the end-of-day verdict from the per-minute counts.

**Requirements:** R12, R13, R14; KTD4.

**Dependencies:** U3.

**Files:**
- Create `src/verdict.js`
- Create `tests/verdict.test.js`

**Approach:**
- A tally function takes the count array and the number of elapsed minutes and returns minutes elapsed, covered minutes and the longest run of zero-count minutes so far.
- A verdict function returns TRUE when all 1,440 minutes are covered; otherwise FALSE with the silent minutes merged into ranges and the longest silence.

**Test scenarios:**
- All-ones counts: verdict TRUE, no silent ranges, longest silence 0.
- Covers AE4. Zeros at minutes 100–104 and 900: verdict FALSE, ranges [100–104] and [900], longest silence 5.
- Tally at elapsed 0 shows zero minutes and no silence.
- Tally at elapsed 102 with zeros starting at 100 reports a longest silence of 2 so far.
- A silence at the very end (minutes 1438–1439) is reported.

**Verification:** Tests pass.

### U5. AlAdhan spot check

**Goal:** Compare the app's own times with AlAdhan for five cities and summarize the result.

**Requirements:** R10; KTD9.

**Dependencies:** U1.

**Files:**
- Create `src/spot-check.js`
- Create `tests/spot-check.test.js`

**Approach:**
- Takes an injectable `fetch`, the Mecca date and the city list; calls AlAdhan sequentially with `method=3&iso8601=true`; compares each of the five prayers with `adhan` results.
- Returns `match`, `differs` (with city, prayer and minutes of difference) or `unavailable`.

**Test scenarios:**
- Covers AE5. A fetch that rejects gives `unavailable`.
- A non-200 response or a missing timings field gives `unavailable`.
- Responses equal to the `adhan` times give `match`.
- A response with Isha 3 minutes later than `adhan` gives `differs` naming that city, Isha and 3.
- A 1-minute Dhuhr difference still counts as `match`.

**Verification:** Tests pass with mocked fetch; one live run in the browser shows `match`.

### U6. Bilingual strings

**Goal:** Provide every on-screen string in English and Bahasa Indonesia.

**Requirements:** R17; KTD10.

**Dependencies:** None.

**Files:**
- Create `src/i18n.js`
- Create `tests/i18n.test.js`

**Approach:**
- One dictionary with `en` and `id` entries covering controls, clock label, tally, verdict text, assumption note, spot-check states and loading text; small formatting helpers for strings with numbers.
- A default-language helper reads a language tag.

**Test scenarios:**
- Every key in `en` exists in `id` and vice versa, and no value is empty.
- The default-language helper returns `id` for `id-ID` and `id`, and `en` for `en-US` and `ms`.
- The assumption string includes the spacing, method and date passed in, in both languages.

**Verification:** Tests pass.

### U7. Globe, lights and camera follow

**Goal:** Show the globe without a token, raise green lights for events and run the sun-following camera with user takeover.

**Requirements:** R3, R5, R6, R16; KTD1, KTD6, KTD8.

**Dependencies:** U1.

**Files:**
- Create `src/camera-follow.js`
- Create `src/globe.js`
- Create `tests/camera-follow.test.js`

**Approach:**
- `camera-follow.js` is pure: the target longitude for a simulated minute, and a follow state machine (Following, UserControl, Easing) that takes input timestamps and the current time and returns the mode and an ease factor.
- `globe.js` creates the Cesium viewer with the Natural Earth II base layer, Ion widgets off and the default terrain; keeps a primitive light pool; exposes "add light at place", "advance lights to simulated time" and "apply camera" calls; registers input handlers on the canvas that feed the follow state machine.

**Test scenarios:**
- Target longitude at minute 0 is Mecca's longitude; at minute 60 it is 15° further west; it wraps across −180°.
- Covers AE2. Input at t=0 switches to UserControl; at t=4 s still UserControl; at t=5 s Easing; after the ease duration Following.
- Input during Easing returns to UserControl.
- A drag with inputs at t=0 s and t=6 s (pointer still pressed) is still UserControl at t=7 s.

**Verification:** Tests pass; in the browser the globe loads with no token warning in the console, lights rise green and stay visible for about 2 seconds at every speed, and dragging then waiting 5 seconds brings the camera back.

### U8. Page shell, playback and panel wiring

**Goal:** Wire everything into the page: controls, simulation clock, tally and verdict panel, assumption note, spacing selector, language toggle and spot-check status.

**Requirements:** R1, R2, R4, R8, R12, R14, R15, R17, R18; KTD7, KTD10.

**Dependencies:** U2, U3, U4, U5, U6, U7.

**Files:**
- Create `src/playback.js`
- Create `src/app.js`
- Create `tests/playback.test.js`
- Rewrite `index.html`
- Rewrite `style.css`

**Approach:**
1. `playback.js` is a pure clock: speed, play, pause, reset, a `tick(realDeltaMs)` that clamps the delta to 250 ms and stops at the day's end, reporting the events crossed since the last tick.
2. `app.js` loads the land file, builds places and events for the current spacing (showing a loading state), starts the spot check without awaiting it, and runs the frame loop that ticks the clock, adds lights, applies the camera and updates the panel.
3. Spacing change rebuilds places and events and resets the clock, lights and tally; language toggle re-renders text only.
4. `index.html` puts Play/Pause/Reset, speed and spacing selectors, and the language toggle at the bottom as native buttons and selects; the clock, tally, assumption and spot-check line sit in an always-visible panel.
5. The clock shows the simulated time in UTC, the unit the tally and the silent-minute list use (R13), with Mecca time beside it so AE1's Mecca Fajr reads directly.
6. At day end the verdict shows as a large overlay above the globe that leaves the bottom controls usable. Its headline, longest silence and assumption stay in a fixed block, and the silent-minute ranges sit in a scrollable list. The verdict text is in a polite live region so screen readers announce it once.
7. Below about 600 px width the panel and controls stack and wrap so nothing overlaps.

**Test scenarios:**
- A tick of 250 ms at 480× advances 2 simulated minutes.
- A tick of 10,000 ms is clamped to 250 ms of real time.
- Paused ticks do not advance.
- The clock stops exactly at minute 1,440 and reports that the day ended once.
- Reset returns to minute 0 and clears the ended state.
- Events crossed between two ticks are reported exactly once, including events at the tick boundary.

**Verification:** Tests pass. In the browser: AE1, AE3 and AE6 behave as written, the verdict overlay appears at day end with its assumption while Reset and the spacing selector stay usable, and the panel is readable without opening anything at 1280×720 and at about 390 px phone width.

---

## Verification Contract

| Check | Command or action | Proves |
|---|---|---|
| Unit tests | `npm test` (Node's test runner over `tests/`) | U2–U8 pure logic, AE1, AE2, AE4, AE5 |
| No secrets | Search the repo for `defaultAccessToken` and JWT-like strings | R16 |
| Browser smoke | Serve the folder with any static server (for example `python -m http.server 8000`) and open it | Globe loads with no token, lights, camera follow, AE3, AE6 |
| Full day | Play at 960× to the end at 10° and at 2° | Verdict overlay, silent-minute listing when present, assumption text (R14, R15) |
| Spot check | Load the page online | `match` state for all five cities (Success Criteria) |

## Definition of Done

- Every unit's tests pass under `npm test`.
- The browser smoke and full-day checks above behave as described, in both languages.
- `main.js` and every Ion token are gone; the page needs no key to run.
- No abandoned or experimental code from approaches that were dropped remains in the diff.
- Each unit's Verification line holds.
