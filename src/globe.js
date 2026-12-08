// globe.gl globe, green adzan lights and the sun-following camera. Uses the global `Globe`, set by index.html from the CDN.
import { MECCA, FOLLOW_ALTITUDE_M, targetLongitude, followState, lerpAngleDeg } from './camera-follow.js';

const RISE_MS = 500;
const LIFE_MS = 2000;
const EARTH_RADIUS_M = 6_371_000; // globe.gl altitudes are in Earth radii
const LIGHT_ALT = 400_000 / EARTH_RADIUS_M;
const FOLLOW_ALT = FOLLOW_ALTITUDE_M / EARTH_RADIUS_M;
const EARTH_IMAGE = 'https://cdn.jsdelivr.net/npm/three-globe@2.45.7/example/img/earth-blue-marble.jpg'; // NASA Blue Marble, public domain

/**
 * Creates the globe in the element with id `containerId`.
 * Returns { viewer, addLight, advanceLights, clearLights, applyCamera }.
 */
export function createGlobe(containerId) {
  const el = document.getElementById(containerId);
  const viewer = new window.Globe(el)
    .globeImageUrl(EARTH_IMAGE)
    .pointLng('lon')
    .pointAltitude('alt')
    .pointColor('color')
    .pointRadius(0.6)
    .pointsTransitionDuration(0);
  const fit = () => viewer.width(el.clientWidth).height(el.clientHeight);
  fit();
  window.addEventListener('resize', fit);

  let live = []; // { lat, lon, born, alt, color }

  /** Raises a green light at {lat, lon}, born at real time nowMs (default: now). */
  function addLight({ lat, lon }, nowMs = performance.now()) {
    live.push({ lat, lon, born: nowMs, alt: 0, color: 'rgba(34,255,102,1)' });
  }

  /** Animates live lights to real time nowMs (rise 0.5 s, gone by 2 s) and drops dead ones. */
  function advanceLights(nowMs = performance.now()) {
    live = live.filter((l) => nowMs - l.born < LIFE_MS);
    for (const l of live) {
      const age = nowMs - l.born;
      l.alt = LIGHT_ALT * Math.max(0.01, Math.min(1, age / RISE_MS));
      // Alpha in tenths: three-globe makes one material per distinct colour string.
      const alpha = age < RISE_MS ? 1 : Math.ceil(10 * (1 - (age - RISE_MS) / (LIFE_MS - RISE_MS))) / 10;
      l.color = `rgba(34,255,102,${alpha})`;
    }
    viewer.pointsData(live);
  }

  function clearLights() {
    live = [];
    viewer.pointsData(live);
  }

  // Canvas input feeds the follow state machine: pointer down/up (mouse and touch) and wheel.
  let lastInputMs = null;
  const pressed = new Set(); // pointer ids currently down on the canvas
  const onInput = () => { lastInputMs = performance.now(); };
  const canvas = viewer.renderer().domElement;
  canvas.addEventListener('pointerdown', (e) => { pressed.add(e.pointerId); onInput(); });
  for (const type of ['pointerup', 'pointercancel', 'lostpointercapture']) {
    canvas.addEventListener(type, (e) => { if (pressed.delete(e.pointerId)) onInput(); });
  }
  canvas.addEventListener('wheel', onInput, { passive: true });

  let easeFrom = null; // camera pose captured when Easing began
  let easeFor = null; // the input whose idle period easeFrom belongs to

  /** Points the camera for simulated minute simMinute at real time nowMs; returns the follow mode. */
  function applyCamera(simMinute, nowMs = performance.now()) {
    const { mode, ease } = followState(lastInputMs, nowMs, pressed.size > 0);
    if (mode === 'Easing' && easeFor !== lastInputMs) {
      easeFor = lastInputMs;
      easeFrom = viewer.pointOfView();
    }
    if (mode === 'UserControl') return mode;

    const lng = targetLongitude(simMinute);
    if (mode === 'Following') {
      viewer.pointOfView({ lat: MECCA.lat, lng, altitude: FOLLOW_ALT });
      return mode;
    }
    // The orbit camera always looks at the globe's centre, so only position eases (no heading, pitch or roll).
    const lerp = (a, b) => a + (b - a) * ease;
    viewer.pointOfView({
      lat: lerp(easeFrom.lat, MECCA.lat),
      lng: lerpAngleDeg(easeFrom.lng, lng, ease),
      altitude: lerp(easeFrom.altitude, FOLLOW_ALT),
    });
    return mode;
  }

  viewer.pointOfView({ lat: MECCA.lat, lng: MECCA.lon, altitude: FOLLOW_ALT });
  return { viewer, addLight, advanceLights, clearLights, applyCamera };
}
