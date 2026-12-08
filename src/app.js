// Page wiring: builds places and events, runs the frame loop, renders the panel and verdict.
import { landGrid } from './places.js';
import { mosquePlaces } from './place-sets.js';
import { meccaDay, buildEventsSliced } from './events.js';
import { pickEvenly } from './thin.js';
import { tally, verdict } from './verdict.js';
import { spotCheck } from './spot-check.js';
import { defaultLanguage, t } from './i18n.js';
import { createGlobe } from './globe.js';
import { createClock, DAY_MINUTES } from './playback.js';

const METHOD = 'Muslim World League';
const $ = (id) => document.getElementById(id);
const ui = { speed: $('speed'), set: $('set'), spacing: $('spacing'), lang: $('lang'), play: $('play'), reset: $('reset') };
const GRID_SPACINGS = [2, 5, 10];
const SET_KEYS = ['mosques', ...GRID_SPACINGS]; // summary order

let lang = defaultLanguage(navigator.language);
let spot = { status: 'checking' };
const sets = {}; // key -> { events, counts }, all built once at load
let mosqueInfo = null; // { mosqueCount, snapshot }
let counts = new Uint16Array(DAY_MINUTES);
let clock = createClock([], new Date());
let shownMinute = -1;

const day = meccaDay(new Date());
let globe; // created in the boot block so a missing Cesium shows the error line
const timeFormat = (timeZone) => new Intl.DateTimeFormat('en-GB', { hour: '2-digit', minute: '2-digit', hourCycle: 'h23', timeZone });
const utc = timeFormat('UTC');
const mecca = timeFormat('Asia/Riyadh');
const atMinute = (m) => new Date(day.t0.getTime() + m * 60000);
const activeKey = () => (ui.set.value === 'mosques' ? 'mosques' : Number(ui.spacing.value));
const setName = (key) => (key === 'mosques' ? t(lang, 'setMosques') : `${t(lang, 'setGrid')} ${key}°`);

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
  box.hidden = !clock.ended;
  if (!clock.ended) return;
  const v = verdict(counts);
  const headline = v.allCovered ? t(lang, 'verdictTrue', DAY_MINUTES) : t(lang, 'verdictFalse', v.silentMinutes);
  box.classList.toggle('false', !v.allCovered);
  $('verdictHeadline').textContent = headline;
  $('verdictLive').textContent = headline;
  $('verdictLongest').textContent = t(lang, 'longestSilence', v.longestSilence);
  $('verdictAssumption').textContent = $('assumption').textContent;
  $('summary').replaceChildren(...SET_KEYS.map((key) => {
    const li = document.createElement('li');
    const s = verdict(sets[key].counts);
    li.textContent = t(lang, 'summaryLine', setName(key), s.allCovered, s.silentMinutes);
    if (key === activeKey()) {
      const tag = document.createElement('strong');
      tag.textContent = ` (${t(lang, 'playing')})`;
      li.append(tag);
    }
    return li;
  }));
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
  for (const el of document.querySelectorAll('[data-i18n]')) el.textContent = t(lang, el.dataset.i18n);
  const key = activeKey();
  $('spacingLabel').hidden = key === 'mosques';
  if (key !== 'mosques') $('assumption').textContent = t(lang, 'assumption', key, METHOD, day.date);
  else $('assumption').textContent = mosqueInfo ? t(lang, 'assumptionMosques', mosqueInfo.mosqueCount, mosqueInfo.snapshot, METHOD, day.date) : '';
  renderPanel();
  renderVerdict();
  renderSpot();
}

// Restarts the day with the selected place set.
function start() {
  const set = sets[activeKey()];
  ({ counts } = set);
  clock = createClock(set.events, day.t0);
  clock.speed = Number(ui.speed.value);
  globe.clearLights();
  render();
}

async function getJson(url) {
  const res = await fetch(url);
  if (!res.ok) throw new Error(`${url}: HTTP ${res.status}`);
  return res.json();
}

let last = performance.now();
function frame(now) {
  const { crossed, ended } = clock.tick(now - last);
  last = now;
  globe.advanceLights(now); // first, so lights that just died free their slots
  if (crossed.length) for (const e of pickEvenly(crossed, globe.freeLights())) globe.addLight(e.place, now);
  globe.applyCamera(clock.minute, now); // keeps running while paused so the camera can ease back
  if (ended) render();
  else if (Math.floor(clock.minute) !== shownMinute) renderPanel();
  requestAnimationFrame(frame);
}

ui.play.addEventListener('click', () => {
  if (clock.ended) {
    clock.reset();
    globe.clearLights();
  }
  clock.playing = !clock.playing;
  render();
});
ui.reset.addEventListener('click', () => {
  clock.reset();
  globe.clearLights();
  render();
});
ui.speed.addEventListener('change', () => { clock.speed = Number(ui.speed.value); });
ui.set.addEventListener('change', start);
ui.spacing.addEventListener('change', start);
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
for (const el of Object.values(ui)) el.disabled = true;
$('loading').hidden = false;
render();
const [year, month, dayOfMonth] = day.date.split('-').map(Number);
spotCheck(fetch.bind(globalThis), { year, month, day: dayOfMonth }).then((r) => { spot = r; renderSpot(); }); // never awaited
try {
  globe = createGlobe('globe');
  const [land, mosqueData] = await Promise.all([getJson('data/ne_110m_land.geojson'), getJson('data/mosques.json')]);
  const mosques = mosquePlaces(mosqueData);
  mosqueInfo = { mosqueCount: mosques.mosqueCount, snapshot: mosques.snapshot };
  const pause = () => new Promise((r) => setTimeout(r)); // lets the loading text and globe paint between slices
  sets.mosques = await buildEventsSliced(mosques.places, day, { pause });
  for (const s of GRID_SPACINGS) sets[s] = await buildEventsSliced(landGrid(land, s), day, { pause });
  for (const el of Object.values(ui)) el.disabled = false;
  $('loading').hidden = true;
  start();
  requestAnimationFrame(frame);
} catch (err) {
  showLoadError(err);
}
