// Set Cesium Ion access token
Cesium.Ion.defaultAccessToken = 'REDACTED';
// Initialize CesiumJS viewer
const viewer = new Cesium.Viewer('globeContainer', {
  timeline: false,
  animation: false,
  baseLayerPicker: false,
  geocoder: false,
  homeButton: false,
  sceneModePicker: false,
  navigationHelpButton: false,
  infoBox: false,
  selectionIndicator: false,
  terrainProvider: new Cesium.EllipsoidTerrainProvider()
});

// Remove all default imagery layers and add OpenStreetMap
viewer.imageryLayers.removeAll();
viewer.imageryLayers.addImageryProvider(
  new Cesium.UrlTemplateImageryProvider({
    url: 'https://a.tile.openstreetmap.org/{z}/{x}/{y}.png'
  })
);

// Center the globe on Mecca
const mecca = { lat: 21.4225, lon: 39.8262 };
viewer.camera.flyTo({
  destination: Cesium.Cartesian3.fromDegrees(mecca.lon, mecca.lat, 20000000),
  duration: 0
});

// Prepare for simulation logic
const playBtn = document.getElementById('playBtn');
const info = document.getElementById('info');
const speedRange = document.getElementById('speedRange');
const speedValue = document.getElementById('speedValue');
let speedMultiplier = 1;

speedRange.addEventListener('input', () => {
  speedMultiplier = parseInt(speedRange.value, 10);
  speedValue.textContent = speedMultiplier + 'x';
});

// --- Prayer Times Data Fetching ---
const GRID_STEP = 2; // degrees
const MAX_REQUESTS = 100; // Limit for demo, adjust as needed
const today = new Date();
const yyyy = today.getUTCFullYear();
const mm = String(today.getUTCMonth() + 1).padStart(2, '0');
const dd = String(today.getUTCDate()).padStart(2, '0');
const dateStr = `${dd}-${mm}-${yyyy}`;

let adzanEvents = [];

async function fetchPrayerTimes(lat, lon) {
  // AlAdhan API: timings for a given lat/lon and date
  const url = `https://api.aladhan.com/v1/timings/${dateStr}?latitude=${lat}&longitude=${lon}&method=2`;
  try {
    const res = await fetch(url);
    const data = await res.json();
    if (data.code === 200) {
      return {
        lat, lon,
        timings: data.data.timings
      };
    }
  } catch (e) {
    // Ignore errors for now
  }
  return null;
}

async function loadPrayerTimesGrid() {
  info.textContent = 'Loading prayer times grid...';
  const coords = [];
  for (let lat = -60; lat <= 60; lat += GRID_STEP) {
    for (let lon = -180; lon <= 180; lon += GRID_STEP) {
      coords.push({ lat, lon });
    }
  }
  // Remove shuffle and limit for demo
  // coords.sort(() => Math.random() - 0.5);
  const limitedCoords = coords.slice(0, MAX_REQUESTS); // or use coords for all

  const results = [];
  for (let i = 0; i < limitedCoords.length; i++) {
    const { lat, lon } = limitedCoords[i];
    info.textContent = `Fetching prayer times: ${i + 1} / ${limitedCoords.length}`;
    // eslint-disable-next-line no-await-in-loop
    const pt = await fetchPrayerTimes(lat, lon);
    if (pt) results.push(pt);
  }
  info.textContent = 'Prayer times loaded!';
  return results;
}

// --- Simulation Preparation ---
async function prepareSimulation() {
  adzanEvents = [];
  const gridData = await loadPrayerTimesGrid();
  // Flatten all adzan times into a single array of events
  for (const loc of gridData) {
    for (const [prayer, timeStr] of Object.entries(loc.timings)) {
      // Parse timeStr (e.g., "05:12") as UTC for simplicity
      const [h, m] = timeStr.split(":").map(Number);
      const eventDate = new Date(Date.UTC(yyyy, today.getUTCMonth(), today.getUTCDate(), h, m));
      adzanEvents.push({
        lat: loc.lat,
        lon: loc.lon,
        prayer,
        time: eventDate
      });
    }
  }
  // Sort by time
  adzanEvents.sort((a, b) => a.time - b.time);
}

// --- Simulation Loop ---
let simulationActive = false;
let simulationRequestId = null;

const pauseBtn = document.getElementById('pauseBtn');
const resetBtn = document.getElementById('resetBtn');
const prayerSelect = document.getElementById('prayerSelect');
const showMarksBtn = document.getElementById('showMarksBtn');

// Prayer colors
const PRAYER_COLORS = {
  Fajr: Cesium.Color.CYAN.withAlpha(0.9),
  Dhuhr: Cesium.Color.YELLOW.withAlpha(0.9),
  Asr: Cesium.Color.ORANGE.withAlpha(0.9),
  Maghrib: Cesium.Color.RED.withAlpha(0.9),
  Isha: Cesium.Color.PURPLE.withAlpha(0.9),
  Default: Cesium.Color.LIME.withAlpha(0.8)
};

let filteredEvents = [];
let simulationPaused = false;
let eventIdx = 0;
let simTime = 0;
let lastReal = 0;

function getSelectedPrayers() {
  const selected = Array.from(prayerSelect.selectedOptions).map(opt => opt.value);
  if (selected.includes('All') || selected.length === 0) {
    return ['Fajr', 'Dhuhr', 'Asr', 'Maghrib', 'Isha'];
  }
  return selected;
}

function filterEvents() {
  const selectedPrayers = getSelectedPrayers();
  filteredEvents = adzanEvents.filter(ev => selectedPrayers.includes(ev.prayer));
}
prayerSelect.addEventListener('change', () => {
  filterEvents();
  if (!simulationActive) {
    info.textContent = `Ready to simulate! (${filteredEvents.length} events)`;
  }
});

function showAnimatedBeam(lat, lon, color) {
  // Animated beam: cylinder growing up
  const height = 200000;
  const entity = viewer.entities.add({
    position: Cesium.Cartesian3.fromDegrees(lon, lat, height / 2),
    cylinder: {
      length: 1,
      topRadius: 20000,
      bottomRadius: 20000,
      material: color,
      outline: false
    }
  });
  // Animate the beam
  let t = 0;
  const duration = 1000; // ms
  function animateBeam(ts) {
    if (!entity.cylinder) return;
    t += 16;
    const frac = Math.min(1, t / duration);
    entity.cylinder.length = 1 + frac * height;
    if (frac < 1) {
      setTimeout(() => animateBeam(ts), 16);
    } else {
      setTimeout(() => viewer.entities.remove(entity), 1200);
    }
  }
  animateBeam();
}

function showAdzanBeam(lat, lon, prayer) {
  // Add a colored point and animated beam
  const color = PRAYER_COLORS[prayer] || PRAYER_COLORS.Default;
  viewer.entities.add({
    position: Cesium.Cartesian3.fromDegrees(lon, lat, 0),
    point: {
      pixelSize: 16,
      color,
      outlineColor: Cesium.Color.WHITE,
      outlineWidth: 2
    }
  });
  showAnimatedBeam(lat, lon, color);
}

async function showAllAdzanMarks() {
  info.textContent = 'Loading all adzan marks...';
  // Fetch all grid points (no limit)
  const coords = [];
  for (let lat = -60; lat <= 60; lat += GRID_STEP) {
    for (let lon = -180; lon <= 180; lon += GRID_STEP) {
      coords.push({ lat, lon });
    }
  }
  const results = [];
  for (let i = 0; i < coords.length; i++) {
    const { lat, lon } = coords[i];
    info.textContent = `Fetching prayer times: ${i + 1} / ${coords.length}`;
    // eslint-disable-next-line no-await-in-loop
    const pt = await fetchPrayerTimes(lat, lon);
    if (pt) results.push(pt);
  }
  info.textContent = 'Displaying all adzan marks...';
  viewer.entities.removeAll();
  const selectedPrayers = getSelectedPrayers();
  for (const loc of results) {
    for (const [prayer, timeStr] of Object.entries(loc.timings)) {
      if (!selectedPrayers.includes(prayer)) continue;
      const color = PRAYER_COLORS[prayer] || PRAYER_COLORS.Default;
      viewer.entities.add({
        position: Cesium.Cartesian3.fromDegrees(loc.lon, loc.lat, 0),
        point: {
          pixelSize: 10,
          color,
          outlineColor: Cesium.Color.WHITE,
          outlineWidth: 1
        }
      });
    }
  }
  info.textContent = `All adzan marks displayed (${results.length} locations).`;
}

showMarksBtn.addEventListener('click', showAllAdzanMarks);

function resetSimulation() {
  simulationActive = false;
  simulationPaused = false;
  if (simulationRequestId) cancelAnimationFrame(simulationRequestId);
  viewer.entities.removeAll();
  playBtn.disabled = false;
  pauseBtn.disabled = true;
  resetBtn.disabled = true;
  info.textContent = 'Simulation reset.';
}

function pauseSimulation() {
  simulationPaused = true;
  pauseBtn.textContent = 'Resume';
  info.textContent = 'Simulation paused.';
}

function resumeSimulation() {
  simulationPaused = false;
  pauseBtn.textContent = 'Pause';
  info.textContent = 'Simulation resumed.';
  lastReal = performance.now();
  simulationRequestId = requestAnimationFrame(stepSimulation);
}

function stepSimulation() {
  if (!simulationActive) return;
  if (simulationPaused) return;
  const nowReal = performance.now();
  const deltaReal = (nowReal - lastReal) / 1000; // seconds
  lastReal = nowReal;
  simTime += deltaReal * 1000 * speedMultiplier;

  // Show all events that have occurred up to simTime
  while (eventIdx < filteredEvents.length && filteredEvents[eventIdx].time.getTime() <= simTime) {
    const ev = filteredEvents[eventIdx];
    flyToLocation(ev.lat, ev.lon, 2000000, 1.2);
    showAdzanBeam(ev.lat, ev.lon, ev.prayer);
    info.textContent = `${ev.prayer} adzan at (${ev.lat.toFixed(2)}, ${ev.lon.toFixed(2)}) | ${ev.time.toUTCString()}`;
    eventIdx++;
  }
  if (eventIdx < filteredEvents.length) {
    simulationRequestId = requestAnimationFrame(stepSimulation);
  } else {
    info.textContent = 'Simulation complete!';
    simulationActive = false;
    playBtn.disabled = false;
    pauseBtn.disabled = true;
    resetBtn.disabled = false;
  }
}

async function runSimulation() {
  if (!filteredEvents.length) return;
  simulationActive = true;
  simulationPaused = false;
  info.textContent = 'Simulating...';
  viewer.entities.removeAll();
  eventIdx = 0;
  simTime = filteredEvents[0].time.getTime();
  lastReal = performance.now();
  playBtn.disabled = true;
  pauseBtn.disabled = false;
  resetBtn.disabled = false;
  pauseBtn.textContent = 'Pause';
  stepSimulation();
}

playBtn.addEventListener('click', async () => {
  info.textContent = 'Simulation starting...';
  playBtn.disabled = true;
  pauseBtn.disabled = true;
  resetBtn.disabled = true;
  await prepareSimulation();
  filterEvents();
  info.textContent = `Ready to simulate! (${filteredEvents.length} events)`;
  runSimulation();
});

pauseBtn.addEventListener('click', () => {
  if (!simulationActive) return;
  if (simulationPaused) {
    resumeSimulation();
  } else {
    pauseSimulation();
  }
});

resetBtn.addEventListener('click', () => {
  resetSimulation();
});

// Utility: Animate globe to a given lat/lon
function flyToLocation(lat, lon, height = 2000000, duration = 2) {
  viewer.camera.flyTo({
    destination: Cesium.Cartesian3.fromDegrees(lon, lat, height),
    duration
  });
} 