// Cesium globe, pooled green adzan lights and the sun-following camera. Uses the global `Cesium` (CDN).
import { MECCA, FOLLOW_ALTITUDE_M, targetLongitude, followState, lerpAngleDeg } from './camera-follow.js';

const RISE_MS = 500;
const LIFE_MS = 2000;
const LIGHT_HEIGHT_M = 400_000;
const GREEN = '#22ff66';
const MAX_LIGHTS = 1500; // more live lights than this cannot be drawn smoothly

/**
 * Creates the viewer in the element with id `containerId`.
 * Returns { viewer, addLight, freeLights, advanceLights, clearLights, applyCamera }.
 */
export function createGlobe(containerId) {
  const C = window.Cesium;
  const viewer = new C.Viewer(containerId, {
    baseLayer: C.ImageryLayer.fromProviderAsync(
      C.TileMapServiceImageryProvider.fromUrl(C.buildModuleUrl('Assets/Textures/NaturalEarthII')),
    ),
    geocoder: false,
    baseLayerPicker: false,
    timeline: false,
    animation: false,
    homeButton: false,
    sceneModePicker: false,
    navigationHelpButton: false,
    infoBox: false,
    selectionIndicator: false,
    fullscreenButton: false,
  });
  const { camera } = viewer;
  const lines = viewer.scene.primitives.add(new C.PolylineCollection());
  const pool = []; // { line, lat, lon, born, alive }

  /** Raises a green light at {lat, lon}, born at real time nowMs (default: now). */
  function addLight({ lat, lon }, nowMs = performance.now()) {
    let light = pool.find((l) => !l.alive);
    if (!light) {
      const material = C.Material.fromType('PolylineGlow', { color: C.Color.fromCssColorString(GREEN), glowPower: 0.25 });
      light = { line: lines.add({ width: 8, material }) };
      pool.push(light);
    }
    Object.assign(light, { lat, lon, born: nowMs, alive: true, risen: false });
    drawLight(light, 0);
  }

  /** How many more lights may be raised now under the cap. */
  const freeLights = () => MAX_LIGHTS - pool.filter((l) => l.alive).length;

  function drawLight(light, age) {
    if (!light.risen) { // geometry is fixed once fully risen; only the alpha changes after that
      const h = LIGHT_HEIGHT_M * Math.max(0.01, Math.min(1, age / RISE_MS));
      light.line.positions = C.Cartesian3.fromDegreesArrayHeights([light.lon, light.lat, 0, light.lon, light.lat, h]);
      light.risen = age >= RISE_MS;
    }
    light.line.material.uniforms.color.alpha = age < RISE_MS ? 1 : 1 - (age - RISE_MS) / (LIFE_MS - RISE_MS);
    light.line.show = true;
  }

  /** Animates live lights to real time nowMs (rise 0.5 s, gone by 2 s) and recycles dead ones. */
  function advanceLights(nowMs = performance.now()) {
    for (const light of pool) {
      if (!light.alive) continue;
      const age = nowMs - light.born;
      if (age >= LIFE_MS) {
        light.alive = false;
        light.line.show = false;
      } else drawLight(light, age);
    }
  }

  function clearLights() {
    for (const light of pool) {
      light.alive = false;
      light.line.show = false;
    }
  }

  // Canvas input feeds the follow state machine. Native pointer events see every gesture,
  // including Ctrl/Shift drags and touch, which Cesium's handler keys by modifier.
  let lastInputMs = null;
  const pressed = new Set(); // pointer ids currently down on the canvas
  const onInput = () => { lastInputMs = performance.now(); };
  const canvas = viewer.scene.canvas;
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
      const p = camera.positionCartographic;
      easeFrom = { lon: C.Math.toDegrees(p.longitude), lat: C.Math.toDegrees(p.latitude), height: p.height,
        heading: camera.heading, pitch: camera.pitch, roll: camera.roll };
    }
    if (mode === 'UserControl') return mode;

    const lon = targetLongitude(simMinute);
    if (mode === 'Following') {
      camera.setView({ destination: C.Cartesian3.fromDegrees(lon, MECCA.lat, FOLLOW_ALTITUDE_M) });
      return mode;
    }
    const lerp = (a, b) => a + (b - a) * ease;
    const rad = (a, b) => C.Math.toRadians(lerpAngleDeg(C.Math.toDegrees(a), C.Math.toDegrees(b), ease));
    camera.setView({
      destination: C.Cartesian3.fromDegrees(lerpAngleDeg(easeFrom.lon, lon, ease), lerp(easeFrom.lat, MECCA.lat), lerp(easeFrom.height, FOLLOW_ALTITUDE_M)),
      orientation: { heading: rad(easeFrom.heading, 0), pitch: lerp(easeFrom.pitch, -C.Math.PI_OVER_TWO), roll: rad(easeFrom.roll, 0) },
    });
    return mode;
  }

  camera.setView({ destination: C.Cartesian3.fromDegrees(MECCA.lon, MECCA.lat, FOLLOW_ALTITUDE_M) });
  return { viewer, addLight, freeLights, advanceLights, clearLights, applyCamera };
}
