// Page wiring: builds places and events, runs the frame loop, renders the panel and verdict.
import { landRows } from './places.js';
import { meccaDay, buildEventsSliced } from './events.js';
import { tally, verdict } from './verdict.js';
import { spotCheck } from './spot-check.js';
import { defaultLanguage, prayerName, t } from './i18n.js';
import { createGlobe, PRAYER_RGB } from './globe.js';
import { createClock, DAY_MINUTES } from './playback.js';

// Popover is newer than the rest of the page's APIs; the polyfill applies itself and loads only where it's missing.
if (!Object.hasOwn(HTMLElement.prototype, 'popover')) await import('../vendor/popover-polyfill.min.js');

const METHOD = 'Muslim World League';
const $ = (id) => document.getElementById(id);
const ui = { speed: $('speed'), spacing: $('spacing'), lang: $('lang'), play: $('play'), reset: $('reset'), sun: $('sun') };

let lang = defaultLanguage(navigator.language);
let spot = { status: 'checking' };
let spacing = Number(ui.spacing.value);
let counts = new Uint16Array(DAY_MINUTES);
let clock = createClock([], new Date());
let shownMinute = -1;

const day = meccaDay(new Date());
let globe; // created in the boot block so a missing globe.gl shows the error line
const timeFormat = (timeZone) => new Intl.DateTimeFormat('en-GB', { hour: '2-digit', minute: '2-digit', hourCycle: 'h23', timeZone });
const utc = timeFormat('UTC');
const mecca = timeFormat('Asia/Riyadh');
const atMinute = (m) => new Date(day.t0.getTime() + m * 60000);

function renderPanel() {
  shownMinute = Math.floor(clock.minute);
  const now = atMinute(clock.minute);
  $('clock').textContent = `${utc.format(now)} ${t(lang, 'utcTime')} · ${mecca.format(now)} ${t(lang, 'meccaTime')}`;
  const s = tally(counts, shownMinute);
  $('tally').textContent = t(lang, 'tally', s.elapsed, s.covered, s.longestSilence);
  ui.play.textContent = t(lang, clock.playing ? 'pause' : 'play');
}

function renderVerdict() {
  const box = $('verdict');
  $('showVerdict').hidden = !clock.ended; // stays visible while the dialog is open, so closing returns focus to it
  if (!clock.ended) return box.close(); // no-op when already closed
  const v = verdict(counts);
  const headline = v.allCovered ? t(lang, 'verdictTrue', DAY_MINUTES) : t(lang, 'verdictFalse', v.silentMinutes);
  box.classList.toggle('false', !v.allCovered);
  $('verdictHeadline').textContent = headline;
  $('verdictLive').textContent = headline;
  $('verdictLongest').textContent = t(lang, 'longestSilence', v.longestSilence);
  $('verdictAssumption').textContent = $('assumption').textContent;
  $('silent').hidden = v.allCovered;
  // Ranges are inclusive minutes since t0, shown as UTC clock times.
  $('silentList').replaceChildren(...v.silent.map(([a, b]) => {
    const li = document.createElement('li');
    li.textContent = a === b ? utc.format(atMinute(a)) : `${utc.format(atMinute(a))}–${utc.format(atMinute(b))}`;
    return li;
  }));
}

function renderSpot() {
  const keys = { checking: 'spotChecking', match: 'spotMatch', unavailable: 'spotUnavailable' };
  $('spot').textContent = spot.status === 'differs' ? t(lang, 'spotDiffers', spot.differences) : t(lang, keys[spot.status]);
}

// Re-renders every piece of text; the simulation is untouched.
function render() {
  document.documentElement.lang = lang;
  document.title = t(lang, 'title');
  $('globe').setAttribute('aria-label', t(lang, 'globeLabel'));
  for (const el of document.querySelectorAll('[data-i18n]')) el.textContent = t(lang, el.dataset.i18n);
  $('assumption').textContent = t(lang, 'assumption', spacing, METHOD, day.date);
  $('legend').replaceChildren(...Object.entries(PRAYER_RGB).map(([prayer, rgb]) => {
    const key = document.createElement('span');
    const swatch = document.createElement('i');
    swatch.style.background = `rgb(${rgb})`;
    key.append(swatch, prayerName(lang, prayer));
    return key;
  }));
  renderPanel();
  renderVerdict();
  renderSpot();
}

async function build(land) {
  $('loading').hidden = false;
  for (const el of Object.values(ui)) el.disabled = true;
  await new Promise((r) => requestAnimationFrame(() => setTimeout(r))); // let the loading text paint
  // Grid and events are built in ~20 ms pieces (on desktop), yielding in between so the page stays responsive.
  const pause = () => globalThis.scheduler?.yield?.() ?? new Promise((r) => setTimeout(r));
  const places = [];
  let rows = 0;
  for (const row of landRows(land, spacing)) {
    places.push(...row);
    if (++rows % 10 === 0) await pause();
  }
  const built = await buildEventsSliced(places, day, { slice: 300, pause });
  counts = built.counts;
  clock = createClock(built.events, day.t0);
  clock.speed = Number(ui.speed.value);
  globe.clearLights();
  for (const el of Object.values(ui)) el.disabled = false;
  $('loading').hidden = true;
  render();
}

let last = performance.now();
function frame(now) {
  const { crossed, ended } = clock.tick(now - last);
  last = now;
  for (const e of crossed) globe.addLight(e.place, now, e.prayer);
  globe.advanceLights(now);
  globe.applyCamera(clock.minute, now); // keeps running while paused so the camera can ease back
  globe.setSun(ui.sun.checked ? atMinute(clock.minute) : null); // read every frame, so toggling never restarts the run
  if (ended) {
    render();
    $('verdict').show(); // only when the day ends, so a closed verdict stays closed across re-renders
  } else if (Math.floor(clock.minute) !== shownMinute) renderPanel();
  requestAnimationFrame(frame);
}

function restart() {
  clock.reset();
  globe.clearLights();
}
ui.play.addEventListener('click', () => {
  if (clock.ended) restart();
  clock.playing = !clock.playing;
  render();
});
$('showVerdict').addEventListener('click', () => $('verdict').show()); // no-op if already open
// A non-modal dialog ignores Esc (closedby would fix that, but Safari lacks it), so close it here.
// Page-wide, since the user may be on the globe or the bar; close() returns focus to where it was before.
document.addEventListener('keydown', (e) => {
  if (e.key !== 'Escape' || e.defaultPrevented || !$('verdict').open) return;
  if ($('settings').matches(':popover-open')) return; // that Esc closes the settings popover; one layer per press
  $('verdict').close();
});
// The dialog's buttons close it through <form method="dialog">; returnValue says which one.
$('verdict').addEventListener('close', () => {
  const again = $('verdict').returnValue === 'again';
  $('verdict').returnValue = ''; // Esc or close() set no value, so clear it for next time
  if (!again) return;
  restart();
  clock.playing = true;
  render();
});
ui.reset.addEventListener('click', () => {
  restart();
  render();
});
ui.speed.addEventListener('change', () => { clock.speed = Number(ui.speed.value); });
ui.lang.addEventListener('change', () => { lang = ui.lang.value; render(); });

// Controls stay disabled and the loading box turns into an error line.
function showLoadError(err) {
  console.error(err);
  for (const el of Object.values(ui)) el.disabled = true;
  $('loading').dataset.i18n = 'loadFailed';
  $('loading').textContent = t(lang, 'loadFailed');
  $('loading').hidden = false;
}

ui.lang.value = lang;
$('more').open = matchMedia('(min-width: 601px)').matches; // folded on phones, where the globe needs the room
for (const el of Object.values(ui)) el.disabled = true;
$('loading').hidden = false;
render();
const [year, month, dayOfMonth] = day.date.split('-').map(Number);
spotCheck(fetch.bind(globalThis), { year, month, day: dayOfMonth }).then((r) => { spot = r; renderSpot(); }); // never awaited
try {
  globe = createGlobe('globe');
  const res = await fetch('data/ne_110m_land.geojson');
  if (!res.ok) throw new Error(`land data: HTTP ${res.status}`);
  const land = await res.json();
  ui.spacing.addEventListener('change', () => { spacing = Number(ui.spacing.value); build(land).catch(showLoadError); });
  await build(land);
  requestAnimationFrame(frame);
} catch (err) {
  showLoadError(err);
}
