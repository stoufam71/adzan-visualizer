// globe.gl globe, adzan lights and the sun-following camera. Uses the global `Globe`, set by vendor/globe.gl.min.js.
import { MECCA, FOLLOW_ALTITUDE_M, targetLongitude, followState, lerpAngleDeg } from './camera-follow.js';
import { subsolarPoint } from './sun.js';

const RISE_MS = 500;
const LIFE_MS = 2000;
const EARTH_RADIUS_M = 6_371_000; // globe.gl altitudes are in Earth radii
const SPIKE_HEIGHT_M = 300_000;
const SPIKE_RADIUS_M = 25_000; // at the base; the cone narrows to a point and fades out towards its tip
const FOLLOW_ALT = FOLLOW_ALTITUDE_M / EARTH_RADIUS_M;
// Light colour per prayer as 'r,g,b': cool before dawn and after dusk, warm by day, pink at sunset.
export const PRAYER_RGB = { fajr: '64,224,255', dhuhr: '255,235,59', asr: '255,152,0', maghrib: '255,79,163', isha: '167,139,250' };
const MAX_LIGHTS = 1500; // more live lights than this cannot be drawn smoothly
const EARTH_IMAGE = 'vendor/earth-blue-marble.jpg'; // NASA Blue Marble, public domain, from three-globe@2.45.7's examples; index.html preloads it

// The Kaaba, as a small icon over Mecca. Clicks and drags pass through to the globe.
function meccaMarker() {
  const el = document.createElement('div');
  el.className = 'mecca-marker';
  el.innerHTML = `<svg viewBox="0 0 24 24" width="22" height="22" aria-hidden="true">
    <path d="M12 3 21 7v11l-9 4-9-4V7z" fill="#111" stroke="#d4af37" stroke-width="1.2" stroke-linejoin="round" />
    <path d="M3 9.5 12 13.5 21 9.5" fill="none" stroke="#d4af37" stroke-width="1.6" />
    <path d="M12 13.5V22" stroke="#d4af37" stroke-width="0.8" />
  </svg>`;
  return el;
}

/**
 * Creates the globe in the element with id `containerId`.
 * Returns { viewer, addLight, freeLights, advanceLights, clearLights, applyCamera, setSun }.
 */
export function createGlobe(containerId) {
  const el = document.getElementById(containerId);
  const viewer = new window.Globe(el)
    .globeImageUrl(EARTH_IMAGE)
    .htmlElementsData([MECCA])
    .htmlLng('lon')
    .htmlElement(meccaMarker);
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

  // Adzan lights are glowing cones. globe.gl does not expose its three.js, so the classes come from its own objects.
  const scene = viewer.scene();
  const anyMesh = scene.getObjectByProperty('isMesh', true);
  const Mesh = anyMesh.constructor;
  let BufferGeometry = anyMesh.geometry.constructor;
  while (Object.getPrototypeOf(BufferGeometry).prototype?.setAttribute) BufferGeometry = Object.getPrototypeOf(BufferGeometry); // up from any subclass
  const PhongMaterial = viewer.globeMaterial().constructor;
  const unitsPerM = Math.hypot(...Object.values(viewer.getCoords(0, 0, 0))) / EARTH_RADIUS_M;

  // Unit cone along +z: base ring of radius 1 at z = 0, opaque; apex at z = 1, transparent.
  const SEGMENTS = 12;
  const position = [{ x: 0, y: 0, z: 1 }];
  const color = [1, 1, 1, 0];
  const index = [];
  for (let i = 0; i < SEGMENTS; i++) {
    const a = (2 * Math.PI * i) / SEGMENTS;
    position.push({ x: Math.cos(a), y: Math.sin(a), z: 0 });
    color.push(1, 1, 1, 1);
    index.push(0, 1 + i, 1 + ((i + 1) % SEGMENTS));
  }
  const spike = new BufferGeometry().setFromPoints(position);
  const Float32Attribute = spike.attributes.position.constructor;
  spike.setAttribute('color', new Float32Attribute(color, 4));
  spike.setIndex(index);
  spike.computeVertexNormals();
  // Black diffuse and specular leave only the emissive colour, so sunlight never dims a light; additive blending
  // (2) makes overlapping lights glow brighter, and the vertex alpha fades each cone towards its tip.
  const newSpike = () => new Mesh(spike, new PhongMaterial({
    color: 0, specular: 0, vertexColors: true, transparent: true, depthWrite: false, blending: 2, side: 2,
  }));

  let live = []; // { mesh, born }
  const spare = []; // meshes of dead lights, reused so materials are never recompiled

  /** How many more lights may be raised now under the cap. */
  const freeLights = () => MAX_LIGHTS - live.length;

  /** Raises a light in the colour of `prayer` at {lat, lon}, born at real time nowMs. */
  function addLight({ lat, lon }, nowMs, prayer) {
    const mesh = spare.pop() ?? newSpike();
    mesh.material.emissive.set(`rgb(${PRAYER_RGB[prayer]})`);
    const p = viewer.getCoords(lat, lon, 0);
    mesh.position.set(p.x, p.y, p.z);
    mesh.lookAt(2 * p.x, 2 * p.y, 2 * p.z); // +z points straight up from the surface
    mesh.scale.setScalar(0);
    scene.add(mesh);
    live.push({ mesh, born: nowMs });
  }

  function removeLight({ mesh }) {
    scene.remove(mesh);
    spare.push(mesh);
  }

  /** Animates live lights to real time nowMs (rise 0.5 s, gone by 2 s) and drops dead ones. */
  function advanceLights(nowMs = performance.now()) {
    for (const l of live) if (nowMs - l.born >= LIFE_MS) removeLight(l);
    live = live.filter((l) => nowMs - l.born < LIFE_MS);
    for (const { mesh, born } of live) {
      const age = nowMs - born;
      const r = SPIKE_RADIUS_M * unitsPerM;
      mesh.scale.set(r, r, SPIKE_HEIGHT_M * unitsPerM * Math.max(0.01, Math.min(1, age / RISE_MS)));
      mesh.material.opacity = age < RISE_MS ? 1 : 1 - (age - RISE_MS) / (LIFE_MS - RISE_MS);
    }
  }

  function clearLights() {
    live.forEach(removeLight);
    live = [];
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
