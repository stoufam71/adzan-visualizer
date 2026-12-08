// globe.gl globe, adzan lights and the sun-following camera. Uses the global `Globe`, set by vendor/globe.gl.min.js.
import { MECCA, FOLLOW_ALTITUDE_M, targetLongitude, followState, lerpAngleDeg } from './camera-follow.js';
import { subsolarPoint } from './sun.js';

const RISE_MS = 500;
const LIFE_MS = 2000;
const EARTH_RADIUS_M = 6_371_000; // globe.gl altitudes are in Earth radii
const LIGHT_ALT = 150_000 / EARTH_RADIUS_M; // short and thin (below), so neighbouring lights stay apart
const FOLLOW_ALT = FOLLOW_ALTITUDE_M / EARTH_RADIUS_M;
// Light colour per prayer as 'r,g,b': cool before dawn and after dusk, warm by day, pink at sunset.
export const PRAYER_RGB = { fajr: '64,224,255', dhuhr: '255,235,59', asr: '255,152,0', maghrib: '255,79,163', isha: '167,139,250' };
const MAX_LIGHTS = 1500; // more live lights than this cannot be drawn smoothly
const EARTH_IMAGE = 'vendor/earth-blue-marble.jpg'; // NASA Blue Marble, public domain, from three-globe@2.45.7's examples; index.html preloads it

/**
 * Creates the globe in the element with id `containerId`.
 * Returns { viewer, addLight, freeLights, advanceLights, clearLights, applyCamera, setSun }.
 */
export function createGlobe(containerId) {
  const el = document.getElementById(containerId);
  const viewer = new window.Globe(el)
    .globeImageUrl(EARTH_IMAGE)
    .pointLng('lon')
    .pointAltitude('alt')
    .pointColor('color')
    .pointRadius(0.25) // degrees
    .pointsTransitionDuration(0);
  const fit = () => viewer.width(el.clientWidth).height(el.clientHeight);
  fit();
  let resizeFrame = 0; // one fit per frame, however many resize events arrive
  window.addEventListener('resize', () => { resizeFrame ||= requestAnimationFrame(() => { resizeFrame = 0; fit(); }); });

  // Sunlight: the scene's directional light shines from the subsolar point, and a patch to the globe's
  // own shader dims its night side. The adzan lights use their own materials, so they stay bright at night.
  const sunLight = viewer.lights().find((l) => l.isDirectionalLight);
  const sunDir = { value: { x: 0, y: 1, z: 0 } }; // unit vector to the sun, world space
  const night = { value: 0.2 }; // night-side brightness; 1 turns the dimming off
  viewer.globeMaterial().onBeforeCompile = (shader) => {
    shader.uniforms.sunDir = sunDir;
    shader.uniforms.night = night;
    shader.vertexShader = 'varying vec3 vSunNormal;\n' + shader.vertexShader.replace('#include <begin_vertex>',
      '#include <begin_vertex>\nvSunNormal = normalize(mat3(modelMatrix) * normal);');
    shader.fragmentShader = 'uniform vec3 sunDir;\nuniform float night;\nvarying vec3 vSunNormal;\n' + shader.fragmentShader.replace('#include <dithering_fragment>',
      '#include <dithering_fragment>\ngl_FragColor.rgb *= mix(night, 1.0, smoothstep(-0.1, 0.1, dot(normalize(vSunNormal), sunDir)));');
  };

  /** Lights the globe as the sun does at `date`; null turns sunlight off (even light from above, no night side). */
  function setSun(date) {
    night.value = date ? 0.2 : 1;
    if (!date) {
      sunLight.position.set(0, 1, 0); // three.js's default directional light
      return;
    }
    const { lat, lon } = subsolarPoint(date);
    const p = viewer.getCoords(lat, lon, 0);
    const r = Math.hypot(p.x, p.y, p.z);
    sunDir.value = { x: p.x / r, y: p.y / r, z: p.z / r };
    sunLight.position.set(p.x, p.y, p.z); // a directional light only uses the direction to its target, the origin
  }

  let live = []; // { lat, lon, born, rgb, alt, color }

  /** How many more lights may be raised now under the cap. */
  const freeLights = () => MAX_LIGHTS - live.length;

  /** Raises a light in the colour of `prayer` at {lat, lon}, born at real time nowMs. */
  function addLight({ lat, lon }, nowMs, prayer) {
    const rgb = PRAYER_RGB[prayer];
    live.push({ lat, lon, born: nowMs, rgb, alt: 0, color: `rgba(${rgb},1)` });
  }

  /** Animates live lights to real time nowMs (rise 0.5 s, gone by 2 s) and drops dead ones. */
  function advanceLights(nowMs = performance.now()) {
    live = live.filter((l) => nowMs - l.born < LIFE_MS);
    for (const l of live) {
      const age = nowMs - l.born;
      l.alt = LIGHT_ALT * Math.max(0.01, Math.min(1, age / RISE_MS));
      // Alpha in tenths: three-globe makes one material per distinct colour string.
      const alpha = age < RISE_MS ? 1 : Math.ceil(10 * (1 - (age - RISE_MS) / (LIFE_MS - RISE_MS))) / 10;
      l.color = `rgba(${l.rgb},${alpha})`;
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
  return { viewer, addLight, freeLights, advanceLights, clearLights, applyCamera, setSun };
}
