import * as THREE from 'three';
import { buildTerrain, createTerrainSampler, gradeRoadCorridors, upsampleTerrain, benchRoadCarriageways } from './terrain.js';
import { buildBuildings } from './buildings.js';
import { buildRoads } from './roads.js';
import { buildLandmarks, createZoneLabels, createDiningLabels } from './landmarks.js';
import { AppleMapController } from './cameraController.js';
import { initUI, createHongKongOpenChecker } from './ui/index.js';
import {
  CLASSIC_LIGHTING,
  evaluateLighting,
  formatMinutesHHMM,
  verifySolarPositions,
  createStreetLampLayer,
} from './lighting.js';

const ASSET_VER = new URL(import.meta.url).searchParams.get('v') || 'atlas-9';
const DEBUG_MODE = new URLSearchParams(window.location.search).get('debug') === '1';

function perfMark(name) {
  try { performance.mark(name); } catch { /* ignore */ }
}
function perfMeasure(name, startMark, endMark) {
  try {
    if (endMark) performance.measure(name, startMark, endMark);
    else performance.measure(name, startMark);
  } catch { /* ignore */ }
}

function scheduleIdle(fn, timeout = 300) {
  if (typeof requestIdleCallback === 'function') {
    requestIdleCallback(() => fn(), { timeout });
  } else {
    setTimeout(fn, 24);
  }
}

const loadingEl = document.getElementById('loading-screen');
const loadingStatus = document.getElementById('loading-status');
const loadingFill = document.getElementById('loading-fill');

function setProgress(pct, text) {
  if (loadingFill) loadingFill.style.width = `${pct}%`;
  if (loadingStatus && text) loadingStatus.textContent = text;
}

const POWER_KEY = 'cuhk.energySaving';
function initialPowerMode() {
  try {
    const saved = localStorage.getItem(POWER_KEY);
    if (saved === 'on' || saved === 'off') return saved === 'on';
  } catch { /* Storage can be unavailable in a private session. */ }
  const mobileTouch = navigator.maxTouchPoints > 0 &&
    (matchMedia('(pointer: coarse)').matches || /Android|iPhone|iPad|Mobile/i.test(navigator.userAgent));
  return navigator.hardwareConcurrency <= 4 || navigator.deviceMemory <= 4 || mobileTouch;
}

// Compute University Station anchor directly from rail lines so #rail-marker
// appears on frame 1 without eagerly importing eastRail.js.
function computeRailStationAnchor(rails, sampler) {
  let sumX = 0, sumZ = 0, count = 0;
  for (const line of rails || []) {
    let bestD = Infinity, bx = 0, bz = 0;
    for (const [x, z] of line) {
      const d = Math.hypot(x - 340, z - 625);
      if (d < bestD) { bestD = d; bx = x; bz = z; }
    }
    if (bestD < 10) {
      sumX += bx;
      sumZ += bz;
      count++;
    }
  }
  const sx = count ? sumX / count : 341.5;
  const sz = count ? sumZ / count : 625.0;
  return new THREE.Vector3(sx, sampler.sampleRaw(sx, sz) + 6, sz);
}

// Spawn geoWorker.js off the main thread for Stage 1 (terrain grid + mesh buffers)
// and Stage 2 (ground road buffers), returning two separate promises so main thread
// can build campus buildings + UI in parallel while the worker generates roads.
function startGeoWorker(terrainData, featuresData) {
  if (typeof Worker === 'undefined') return null;
  try {
    const workerUrl = new URL(`./geoWorker.js?v=${encodeURIComponent(ASSET_VER)}`, import.meta.url);
    const worker = new Worker(workerUrl, { type: 'module' });
    let resTerrain, rejTerrain, resRoads, rejRoads;
    const terrainPromise = new Promise((res, rej) => { resTerrain = res; rejTerrain = rej; });
    const roadsPromise = new Promise((res, rej) => { resRoads = res; rejRoads = rej; });

    worker.onmessage = (e) => {
      const msg = e.data;
      if (msg.type === 'progress') {
        setProgress(msg.pct, msg.text);
      } else if (msg.type === 'terrain') {
        resTerrain(msg);
      } else if (msg.type === 'roads') {
        resRoads(msg);
        worker.terminate();
      } else if (msg.type === 'error') {
        const err = new Error(msg.message);
        rejTerrain(err);
        rejRoads(err);
        worker.terminate();
      }
    };
    worker.onerror = (ev) => {
      const err = new Error(ev?.message || 'GeoWorker failed');
      rejTerrain(err);
      rejRoads(err);
      worker.terminate();
    };

    const campusBuildings = (featuresData.buildings || []).filter((b) => b.campus);
    worker.postMessage({
      terrainData,
      roads: featuresData.roads,
      campusOutline: featuresData.campusOutline,
      campusBuildings,
    });
    return { terrainPromise, roadsPromise, worker };
  } catch {
    return null;
  }
}

async function boot() {
  try {
    perfMark('cuhk:boot:start');
    setProgress(10, '正在載入地形與校園核心數據…');
    perfMark('cuhk:download:start');
    const [terrainRes, featuresRes, metaRes] = await Promise.all([
      fetch('./data/terrain.json'),
      fetch(`./data/features.json?v=${encodeURIComponent(ASSET_VER)}`),
      fetch(`./data/buildingMeta.json?v=${encodeURIComponent(ASSET_VER)}`).catch(() => null),
    ]);

    if (!terrainRes.ok || !featuresRes.ok) {
      throw new Error('無法載入本地數據文件，請確認已透過 HTTP 伺服器開啟專案');
    }

    const [terrainText, featuresText, metaText] = await Promise.all([
      terrainRes.text(),
      featuresRes.text(),
      metaRes && metaRes.ok ? metaRes.text() : Promise.resolve('{}'),
    ]);
    perfMark('cuhk:download:end');
    perfMeasure('cuhk:download', 'cuhk:download:start', 'cuhk:download:end');

    setProgress(34, '正在解析校園建築與路網數據…');
    perfMark('cuhk:parse:start');
    const terrainData = JSON.parse(terrainText);
    const featuresData = JSON.parse(featuresText);
    let buildingMeta = {};
    try { buildingMeta = JSON.parse(metaText || '{}'); } catch { buildingMeta = {}; }
    perfMark('cuhk:parse:end');
    perfMeasure('cuhk:jsonParse', 'cuhk:parse:start', 'cuhk:parse:end');

    if (buildingMeta && typeof buildingMeta === 'object') {
      for (const b of featuresData.buildings || []) {
        if (buildingMeta[b.id]) b.meta = buildingMeta[b.id];
      }
    }

    await startScene(terrainData, featuresData);
  } catch (err) {
    console.error(err);
    if (loadingStatus) loadingStatus.textContent = `載入失敗：${err.message}`;
    if (loadingFill) loadingFill.style.background = '#c0392b';
  }
}

async function startScene(terrainData, featuresData) {
  perfMark('cuhk:scene:start');
  const tBuildStart = performance.now();

  // Share one palette between the buildings, map badges and zone legend.
  const accents = {
    central: '#ab92c7', chung_chi: '#70ad91', new_asia: '#dc926b',
    united: '#729bce', shaw: '#dbaf60', morningside: '#c685af',
    sh_ho: '#cf787d', wu_yee_sun: '#55a9af', lee_woo_sing: '#a7ae67',
    cw_chu: '#797ec2', area39: '#679eb4', east_station: '#889cad',
  };
  for (const [key, color] of Object.entries(accents)) {
    if (featuresData.zones[key]) featuresData.zones[key].accent = color;
  }

  // Kick off off-thread terrain + road geometry pipeline immediately so it runs
  // in parallel with WebGL context init and scene setup on the main thread.
  perfMark('cuhk:workerTerrain:start');
  const geoJob = startGeoWorker(terrainData, featuresData);

  const wrap = document.getElementById('canvas-wrap');
  const stopLabelsLayer = document.getElementById('stop-labels-layer');
  const diningLabelsLayer = document.getElementById('dining-labels-layer');
  const labelsLayer = document.getElementById('labels-layer');

  // Keep DOM changes separate from WebGL scene changes.
  let sceneDirty = true, labelsDirty = true, panelsDirty = true;
  function invalidateScene() { sceneDirty = true; }
  function invalidateLayers() { labelsDirty = sceneDirty = true; }
  function invalidateLayout() { panelsDirty = labelsDirty = true; }

  // --- Renderer ---
  const initialSaving = initialPowerMode();
  let saving = initialSaving;
  const pixelRatio = () => saving ? 1 : Math.min(window.devicePixelRatio || 1, 2);
  const renderer = new THREE.WebGLRenderer({
    antialias: !initialSaving,
    powerPreference: initialSaving ? 'low-power' : 'high-performance',
  });
  renderer.setPixelRatio(pixelRatio());
  renderer.setSize(window.innerWidth, window.innerHeight);
  renderer.shadowMap.enabled = !saving;
  // Static geometry casts directional shadows. Driver mode moves the light.
  renderer.shadowMap.autoUpdate = false;
  renderer.shadowMap.needsUpdate = true;
  renderer.shadowMap.type = THREE.PCFSoftShadowMap;
  renderer.toneMapping = THREE.ACESFilmicToneMapping;
  renderer.toneMappingExposure = 1.04;
  wrap.appendChild(renderer.domElement);

  // --- Scene & Atmospheric Mist ---
  const scene = new THREE.Scene();
  scene.matrixAutoUpdate = false; // The world origin never moves.
  scene.background = new THREE.Color('#e4ebf1');
  scene.fog = new THREE.FogExp2('#e4ebf1', 0.00018);

  // --- Camera ---
  const camera = new THREE.PerspectiveCamera(
    42,
    window.innerWidth / window.innerHeight,
    5,
    12000
  );

  // --- Architectural Daylight Lighting Rig ---
  const hemiLight = new THREE.HemisphereLight('#f6f9ff', '#b9c4be', 0.88);
  hemiLight.position.set(0, 800, 0);
  scene.add(hemiLight);

  const sunLight = new THREE.DirectionalLight('#fff6e8', 1.62);
  sunLight.position.set(920, 1280, 680);
  sunLight.castShadow = !saving;
  sunLight.shadow.mapSize.width = 2048;
  sunLight.shadow.mapSize.height = 2048;
  sunLight.shadow.camera.near = 150;
  sunLight.shadow.camera.far = 3600;
  const d = 1350;
  sunLight.shadow.camera.left = -d;
  sunLight.shadow.camera.right = d;
  sunLight.shadow.camera.top = d;
  sunLight.shadow.camera.bottom = -d;
  sunLight.shadow.bias = -0.00045;
  sunLight.shadow.normalBias = 0.6;
  scene.add(sunLight);

  const fillLight = new THREE.DirectionalLight('#c6dbf5', 0.44);
  fillLight.position.set(-900, 620, -750);
  scene.add(fillLight);

  // --- Stage 1: Await off-thread terrain grid & mesh buffers (with main-thread fallback) ---
  let graded10m, displayGrid, terrainBufs = null, workerTimings = null;
  let workerRoadsPromise = null;
  if (geoJob) {
    try {
      const tRes = await geoJob.terrainPromise;
      graded10m = tRes.graded10m;
      displayGrid = tRes.displayGrid;
      terrainBufs = tRes.terrainBufs;
      workerTimings = { ...tRes.timings };
      workerRoadsPromise = geoJob.roadsPromise;
      perfMark('cuhk:workerTerrain:end');
      perfMeasure('cuhk:workerTerrain', 'cuhk:workerTerrain:start', 'cuhk:workerTerrain:end');
    } catch {
      workerRoadsPromise = null;
    }
  }
  if (!displayGrid) {
    setProgress(48, '正在修整道路廊道並加密 5m 地形網格…');
    perfMark('cuhk:gradeRoads:start');
    graded10m = gradeRoadCorridors(terrainData, featuresData.roads, 16.0, 4.0);
    perfMark('cuhk:gradeRoads:end');
    perfMeasure('cuhk:gradeRoadCorridors', 'cuhk:gradeRoads:start', 'cuhk:gradeRoads:end');
    perfMark('cuhk:upsample:start');
    const upsampled5m = upsampleTerrain(graded10m, 2);
    perfMark('cuhk:upsample:end');
    perfMeasure('cuhk:upsampleTerrain', 'cuhk:upsample:start', 'cuhk:upsample:end');
    perfMark('cuhk:bench:start');
    displayGrid = benchRoadCarriageways(upsampled5m, terrainData, featuresData.roads, featuresData.buildings);
    perfMark('cuhk:bench:end');
    perfMeasure('cuhk:benchRoadCarriageways', 'cuhk:bench:start', 'cuhk:bench:end');
  }

  const sampler10m = createTerrainSampler(graded10m);
  const sampler = createTerrainSampler(displayGrid);

  setProgress(62, '正在構建校園地形、建築與地標…');
  perfMark('cuhk:buildTerrain:start');
  const terrain = buildTerrain(displayGrid, graded10m, terrainBufs);
  scene.add(terrain.group);
  perfMark('cuhk:buildTerrain:end');
  perfMeasure('cuhk:buildTerrain', 'cuhk:buildTerrain:start', 'cuhk:buildTerrain:end');

  // Build landmarks & campus-only buildings on main thread IN PARALLEL while
  // geoWorker finishes Stage 2 (ground road buffers) off-thread!
  perfMark('cuhk:buildLandmarks:start');
  const landmarks = buildLandmarks(featuresData, sampler);
  scene.add(landmarks.group);
  perfMark('cuhk:buildLandmarks:end');
  perfMeasure('cuhk:buildLandmarks', 'cuhk:buildLandmarks:start', 'cuhk:buildLandmarks:end');

  perfMark('cuhk:buildBuildings:start');
  const bldgs = buildBuildings(featuresData, sampler, Number(document.getElementById('exag-slider').max), invalidateScene);
  scene.add(bldgs.group);
  perfMark('cuhk:buildBuildings:end');
  perfMeasure('cuhk:buildBuildings', 'cuhk:buildBuildings:start', 'cuhk:buildBuildings:end');

  // --- Stage 2: Await off-thread road buffers & assemble RoadsGroup ---
  let prebuiltRoads = null;
  if (workerRoadsPromise) {
    perfMark('cuhk:workerRoadsWait:start');
    try {
      const rRes = await workerRoadsPromise;
      prebuiltRoads = rRes;
      if (workerTimings && rRes.timings) Object.assign(workerTimings, rRes.timings);
    } catch {
      prebuiltRoads = null;
    }
    perfMark('cuhk:workerRoadsWait:end');
    perfMeasure('cuhk:workerRoadsWait', 'cuhk:workerRoadsWait:start', 'cuhk:workerRoadsWait:end');
  }

  setProgress(86, '正在組裝校園路網與互動介面…');
  perfMark('cuhk:buildRoads:start');
  const roads = buildRoads(featuresData.roads, featuresData.campusOutline, sampler, prebuiltRoads);
  scene.add(roads.group);
  perfMark('cuhk:buildRoads:end');
  perfMeasure('cuhk:buildRoads', 'cuhk:buildRoads:start', 'cuhk:buildRoads:end');

  // --- Deferred & On-Demand Subsystem State ---
  let currentExag = 1.0;
  let followedBus = null;
  let labelsSuppressed = false;
  const userLabelsPref = { zone: true, dining: true, busStops: true, miniStops: true };
  let contextPref = true;
  const shuttlePref = {
    visible: true,
    paused: false,
    speed: 1.0,
    liveMode: false,
    category: 'all',
    activeRoute: null,
    shouldFrame: false,
  };

  let rail = null;
  let eastRailPromise = null;
  let mtrLiveFeed = null;
  let mtrFeedPromise = null;
  let shuttle = null;
  let shuttlePromise = null;
  let diningLabels = null;
  let driverView = null;
  let driverViewPromise = null;
  let walkRouting = null;
  let walkRoutingPromise = null;
  let streetLamps = null;
  let currentLighting = { ...CLASSIC_LIGHTING };
  let shadowRecomputeCount = 1;
  const lastShadowDir = new THREE.Vector3(...CLASSIC_LIGHTING.shadowDir);

  function requestShadowUpdate() {
    if (saving) return;
    if (!renderer.shadowMap.needsUpdate) shadowRecomputeCount++;
    renderer.shadowMap.needsUpdate = true;
  }

  const railStationPos = computeRailStationAnchor(featuresData.roads.rail, sampler);
  const railMarker = document.getElementById('rail-marker');
  const railProjection = new THREE.Vector3();

  function ensureEastRail() {
    if (rail) return Promise.resolve(rail);
    if (!eastRailPromise) {
      eastRailPromise = import('./eastRail.js').then(({ buildEastRail }) => {
        perfMark('cuhk:lazyEastRail:start');
        rail = buildEastRail(featuresData.roads.rail, sampler);
        rail.setExaggeration(currentExag);
        rail.setLiveMode(shuttlePref.liveMode);
        rail.setNightFactor(currentLighting.nightFactor);
        railStationPos.copy(rail.station);
        scene.add(rail.group);
        perfMark('cuhk:lazyEastRail:end');
        perfMeasure('cuhk:lazyEastRail', 'cuhk:lazyEastRail:start', 'cuhk:lazyEastRail:end');
        invalidateScene();
        if (window.__CUHK_MAP__) window.__CUHK_MAP__.rail = rail;
        return rail;
      });
    }
    return eastRailPromise;
  }

  function ensureMtrLiveFeed() {
    if (mtrLiveFeed) return Promise.resolve(mtrLiveFeed);
    if (!mtrFeedPromise) {
      mtrFeedPromise = import('./arrivals.js').then(({ createMtrLiveFeed }) => {
        mtrLiveFeed = createMtrLiveFeed((feed) => {
          rail?.setLiveSchedule(feed);
          ui?.updateLiveStatus(feed);
        });
        return mtrLiveFeed;
      });
    }
    return mtrFeedPromise;
  }

  function focusRail() {
    if (driverView?.isActive()) return;
    stopFollowBus();
    bldgs.setSelected(null);
    bldgs.setHovered(null);
    ui.showRail();
    ensureEastRail().catch((err) => console.error('EastRail load failed:', err));
    // Look across the station from campus, clear of the hospital roof.
    flyTo({
      x: railStationPos.x, z: railStationPos.z, distance: 245,
      azimuth: -2.10, pitchRad: Math.PI * .27, durationMs: 800,
    });
  }
  railMarker.addEventListener('click', focusRail);

  const powerToggle = document.getElementById('power-save');
  powerToggle.checked = saving;
  powerToggle.addEventListener('change', () => {
    saving = powerToggle.checked;
    nextFrame = 0;
    try { localStorage.setItem(POWER_KEY, saving ? 'on' : 'off'); } catch { /* Session only. */ }
    document.getElementById('aa-note').hidden = initialSaving === saving;
    renderer.setPixelRatio(pixelRatio());
    renderer.shadowMap.enabled = sunLight.castShadow = !saving;
    renderer.shadowMap.needsUpdate = !saving;
    const materials = new Set();
    scene.traverse(object => {
      if (!object.material) return;
      const list = Array.isArray(object.material) ? object.material : [object.material];
      for (const mat of list) {
        if (mat.isMeshStandardMaterial || mat.isMeshPhongMaterial || mat.isMeshLambertMaterial || mat.lights) {
          materials.add(mat);
        }
      }
    });
    for (const material of materials) material.needsUpdate = true;
    invalidateScene();
  });

  function applyExaggeration(exag) {
    invalidateLayers();
    currentExag = exag;
    requestShadowUpdate();
    mapCtrl.setExaggeration(exag);
    terrain.setExaggeration(exag);
    roads.setExaggeration(exag);
    railStationPos.y = sampler.sampleRaw(railStationPos.x, railStationPos.z) * exag + 6;
    rail?.setExaggeration(exag);
    landmarks.setExaggeration(exag);
    bldgs.setExaggeration(exag);
    shuttle?.setExaggeration(exag);
    streetLamps?.setExaggeration(exag);
    walkRouting?.renderer.setExaggeration(exag);
    zoneLabels.setExaggeration(exag);
    diningLabels?.setExaggeration(exag);
    if (ui) ui.syncExaggerationUI(exag);
  }

  function setLabelsSuppressed(suppressed) {
    invalidateLayers();
    invalidateLayout();
    labelsSuppressed = Boolean(suppressed);
    if (labelsSuppressed) {
      zoneLabels.setVisible(false);
      diningLabels?.setVisible(false);
      stopLabelsLayer.style.display = 'none';
      if (ui) ui.hideTooltip();
    } else {
      zoneLabels.setVisible(userLabelsPref.zone);
      diningLabels?.setVisible(userLabelsPref.dining);
      shuttle?.setStopsVisible(userLabelsPref.busStops, userLabelsPref.miniStops);
    }
  }

  // --- Apple Maps Style Camera Controller (Default: 2D Top-Down) ---
  const mapCtrl = new AppleMapController(camera, renderer.domElement, sampler, {
    cameraFloor: bldgs.cameraFloor,
    pickAnchor(raycaster) {
      const hits = raycaster.intersectObjects(bldgs.campusMeshes, false);
      const context = bldgs.group.getObjectByName('ContextBuildings');
      if (context?.visible) raycaster.intersectObject(context, false, hits);
      raycaster.intersectObject(terrain.terrainMesh, false, hits);
      return hits[0]?.point;
    },
    onUserInteract: () => {
      bldgs.setHovered(null);
      ui?.hideTooltip();
      if (followedBus) stopFollowBus();
    },
  });

  function focusStop(stop) {
    if (!stop) return;
    stopFollowBus();
    bldgs.setSelected(null);
    bldgs.setHovered(null);
    ui.showStop(stop);
    flyTo({
      x: stop.x, z: stop.z,
      distance: mapCtrl.is3D() ? 120 : 285,
      durationMs: 700,
    });
  }

  // --- Navigation Helpers ---
  // On phones the menu dismisses any open detail sheet. Retain its framing
  // across menu toggles until a new focus, sheet or viewport replaces it.
  let retainedRise = 0;
  function flyTo(options) {
    if (retainedRise) {
      retainedRise = 0;
      invalidateLayout();
    }
    mapCtrl.flyTo(options);
  }

  function stopFollowBus() {
    if (driverView?.isActive()) {
      driverView.exit(false);
    }
    if (!followedBus) return;
    followedBus = null;
    ui.updateFollowHud(null);
  }

  function startFollowBus(busEntry) {
    if (!busEntry) return;
    retainedRise = 0;
    invalidateLayout();
    ui.hideStop();
    followedBus = busEntry;
    ui.updateFollowHud(busEntry);
  }

  // On-demand Driver's View dynamic import (only when entering driver mode)
  function ensureDriverView() {
    if (driverView) return Promise.resolve(driverView);
    if (!driverViewPromise) {
      driverViewPromise = import('./driverView.js').then(({ createDriverView }) => {
        driverView = createDriverView({
          scene,
          camera,
          renderer,
          sunLight,
          mapCtrl,
          terrain,
          shuttle,
          getCurrentExag: () => currentExag,
          applyExaggeration,
          setLabelsSuppressed,
          getLightingState: () => currentLighting,
          onRestoreLighting: () => applyLighting({ forceShadow: true }),
          onHudUpdate: (busEntry) => {
            if (ui && shuttle) ui.updateDriverHud(busEntry, shuttle.getSpeedMul(), shuttle.isPaused());
          },
          onModeChange: (active, busEntry) => {
            if (!active) lastRise = undefined;
            walkRouting?.renderer.setVisible(!active);
            if (ui) {
              ui.setDriverMode(active);
              if (active && busEntry && shuttle) {
                ui.updateDriverHud(busEntry, shuttle.getSpeedMul(), shuttle.isPaused());
              } else if (!active && followedBus) {
                ui.updateFollowHud(followedBus);
              }
            }
          },
        });
        if (window.__CUHK_MAP__) window.__CUHK_MAP__.driverView = driverView;
        return driverView;
      });
    }
    return driverViewPromise;
  }

  window.addEventListener('keydown', (e) => {
    if (e.key === 'Escape' && driverView?.isActive()) {
      driverView.exit(false);
    }
  });

  function focusBuilding(b) {
    ui.hideStop();
    stopFollowBus();
    const dist = mapCtrl.is3D()
      ? Math.max(220, Math.min(380, Math.sqrt(b.area) * 5.2 + b.h * 3.5))
      : Math.max(360, Math.min(620, Math.sqrt(b.area) * 8.0));
    flyTo({
      x: b.cx,
      y: b.gElev * currentExag + Math.min(18, b.h * 0.35),
      z: b.cz,
      distance: dist,
      durationMs: 750,
    });
  }

  function focusZone(zoneKey) {
    ui.hideStop();
    stopFollowBus();
    const anchor = featuresData.zoneAnchors[zoneKey];
    if (!anchor) return;
    flyTo({
      x: anchor[0],
      z: anchor[2],
      distance: mapCtrl.is3D() ? 420 : 680,
      durationMs: 800,
    });
  }

  function frameRoute(code) {
    if (!shuttle) return;
    bldgs.setHovered(null);
    ui.hideTooltip();
    stopFollowBus();
    const b = shuttle.getRouteBounds(code);
    if (!b) return;
    const { azimuth, pitch } = mapCtrl.target;
    const rotation = new THREE.Quaternion().setFromEuler(
      new THREE.Euler(pitch - Math.PI / 2, azimuth, 0, 'YXZ')
    ).invert();
    const drawerWidth = innerWidth > 760 ? document.getElementById('control-drawer').offsetWidth : 0;
    const side = drawerWidth ? drawerWidth + 96 : 36;
    const metresPerPixel = 2 * Math.tan(THREE.MathUtils.degToRad(camera.fov / 2)) / innerHeight;
    const halfW = (innerWidth - side) * metresPerPixel / 2;
    const halfH = Math.max(100, innerHeight - 200) * metresPerPixel / 2;
    const point = new THREE.Vector3();
    let dist = 460;
    for (const [x, z] of b.path) {
      point.set(x - b.cx, sampler.sample(x, z, currentExag) - b.cy, z - b.cz);
      point.applyQuaternion(rotation);
      dist = Math.max(dist, point.z + Math.max(Math.abs(point.x) / halfW, Math.abs(point.y) / halfH));
    }
    const offset = drawerWidth / 2 * metresPerPixel * dist;
    flyTo({
      x: b.cx - offset * Math.cos(azimuth),
      z: b.cz + offset * Math.sin(azimuth),
      distance: dist,
      durationMs: 820,
    });
  }

  function frameWalkRoute(bounds) {
    if (!bounds || !bounds.path?.length) return;
    bldgs.setHovered(null);
    ui.hideTooltip();
    stopFollowBus();
    const { azimuth, pitch } = mapCtrl.target;
    const rotation = new THREE.Quaternion().setFromEuler(
      new THREE.Euler(pitch - Math.PI / 2, azimuth, 0, 'YXZ')
    ).invert();
    const drawerWidth = innerWidth > 760 ? document.getElementById('control-drawer').offsetWidth : 0;
    const side = drawerWidth ? drawerWidth + 96 : 36;
    const metresPerPixel = 2 * Math.tan(THREE.MathUtils.degToRad(camera.fov / 2)) / innerHeight;
    const halfW = (innerWidth - side) * metresPerPixel / 2;
    const halfH = Math.max(100, innerHeight - 200) * metresPerPixel / 2;
    const point = new THREE.Vector3();
    let dist = 240;
    for (const [x, z] of bounds.path) {
      point.set(x - bounds.cx, sampler.sample(x, z, currentExag) - bounds.cy, z - bounds.cz);
      point.applyQuaternion(rotation);
      dist = Math.max(dist, point.z + Math.max(Math.abs(point.x) / halfW, Math.abs(point.y) / halfH));
    }
    const offset = drawerWidth / 2 * metresPerPixel * dist;
    flyTo({
      x: bounds.cx - offset * Math.cos(azimuth),
      z: bounds.cz + offset * Math.sin(azimuth),
      distance: dist * 1.15,
      durationMs: 780,
    });
  }

  function focusWalkSegment(seg) {
    if (!seg) return;
    stopFollowBus();
    const dist = Math.max(150, Math.min(360, seg.span * 2.4 + 100));
    flyTo({
      x: seg.cx,
      z: seg.cz,
      distance: dist,
      durationMs: 650,
    });
  }

  // On-demand lazy loader for slope/stair walking routing pack (walkGraph.json + routing.js + routeRenderer.js + routePanel.js)
  function ensureRouting() {
    if (walkRouting) return Promise.resolve(walkRouting);
    if (!walkRoutingPromise) {
      const statusEl = document.getElementById('route-status');
      if (statusEl) statusEl.textContent = '正在載入校園步行路網與高程數據…';
      walkRoutingPromise = Promise.all([
        fetch(`./data/walkGraph.json?v=${encodeURIComponent(ASSET_VER)}`).then((r) => {
          if (!r.ok) throw new Error('walkGraph.json load failed');
          return r.json();
        }),
        import('./routing.js'),
        import('./routeRenderer.js'),
        import('./ui/routePanel.js'),
      ])
        .then(([graphData, { createRouter }, { createWalkRouteRenderer }, { initRoutePanel }]) => {
          const router = createRouter(graphData);
          const walkRenderer = createWalkRouteRenderer(sampler);
          walkRenderer.setExaggeration(currentExag);
          walkRenderer.setVisible(!driverView?.isActive());
          scene.add(walkRenderer.group);

          const campusBuildings = (featuresData.buildings || []).filter((b) => b.campus);
          const panel = initRoutePanel({
            doc: document,
            router,
            campusBuildings,
            zones: featuresData.zones,
            onRouteCalculated: (res, { frame = true } = {}) => {
              walkRenderer.setRoute(res);
              invalidateScene();
              if (frame) frameWalkRoute(walkRenderer.getBounds());
            },
            onRouteCleared: () => {
              walkRenderer.clear();
              invalidateScene();
            },
            onHoverProfile: (pt) => {
              if (pt) walkRenderer.setHoverPoint(pt.x, pt.z);
              else walkRenderer.setHoverPoint(NaN, NaN);
              invalidateScene();
            },
            onFocusSegment: (seg) => focusWalkSegment(seg),
          });
          walkRouting = { router, renderer: walkRenderer, panel };
          if (statusEl && !panel.getLastRoute()) {
            statusEl.textContent = '請選擇起點和終點（支援樓宇代碼如 YIA、LSB，或長按／右鍵地圖選點）';
          }
          if (window.__CUHK_MAP__) window.__CUHK_MAP__.walkRouting = walkRouting;
          return walkRouting;
        })
        .catch((err) => {
          console.error('Routing pack load error:', err);
          if (statusEl) statusEl.textContent = '未能載入步行導航模組，請稍後重試';
          walkRoutingPromise = null;
          return null;
        });
    }
    return walkRoutingPromise;
  }

  // --- Initial Screen Zone Labels (Dining labels deferred after frame 1) ---
  const isRestaurantOpen = createHongKongOpenChecker(featuresData.holidays);

  perfMark('cuhk:labels:start');
  const zoneLabels = createZoneLabels(featuresData, labelsLayer, (zoneKey) => {
    ui.setDrawerTab('campus');
    ui.setActiveZone(zoneKey, true);
  });
  perfMark('cuhk:labels:end');
  perfMeasure('cuhk:createZoneLabels', 'cuhk:labels:start', 'cuhk:labels:end');

  function refreshDiningHours() {
    if (!document.hidden && diningLabels?.refreshHours()) labelsDirty = true;
  }
  setInterval(refreshDiningHours, 60000);
  document.addEventListener('visibilitychange', refreshDiningHours);

  // Measure screen-space badge sizes dynamically as deferred label sets arrive
  const sizes = new Map();
  function measureBadgeElements(els) {
    for (const el of els) {
      if (sizes.has(el)) continue;
      el.style.display = 'inline-flex';
      sizes.set(el, [el.offsetWidth, el.offsetHeight]);
      el.style.display = 'none';
    }
  }

  // Deferred Shuttle System loader (triggered post-first-frame or immediately on Shuttle tab click)
  function ensureShuttle() {
    if (shuttle) return Promise.resolve(shuttle);
    if (!shuttlePromise) {
      shuttlePromise = Promise.all([
        fetch(`./data/shuttle.json?v=${encodeURIComponent(ASSET_VER)}`).then((r) => {
          if (!r.ok) throw new Error('shuttle.json load failed');
          return r.json();
        }),
        import('./buses.js'),
      ])
        .then(([shuttleData, { buildShuttleSystem }]) => {
          perfMark('cuhk:deferredShuttle:start');
          shuttle = buildShuttleSystem(
            {
              shuttleRoutes: shuttleData.shuttleRoutes || [],
              shuttleStops: shuttleData.shuttleStops || [],
              buildings: featuresData.buildings || [],
              holidays: featuresData.holidays || [],
            },
            sampler,
            stopLabelsLayer,
            focusStop
          );
          scene.add(shuttle.group);
          shuttle.setViewHeight(window.innerHeight);
          measureBadgeElements(stopLabelsLayer.querySelectorAll('.stop-map-label'));

          // Apply any user changes made while shuttle was still loading
          shuttle.setVisible(shuttlePref.visible);
          shuttle.setPaused(shuttlePref.paused);
          shuttle.setSpeed(shuttlePref.speed);
          shuttle.setCategory(shuttlePref.category);
          shuttle.setLiveMode(shuttlePref.liveMode);
          shuttle.setNightFactor(currentLighting.nightFactor);
          if (currentExag !== 1.0) shuttle.setExaggeration(currentExag);
          if (labelsSuppressed) {
            stopLabelsLayer.style.display = 'none';
          } else {
            shuttle.setStopsVisible(userLabelsPref.busStops, userLabelsPref.miniStops);
          }

          ui.hydrateShuttle(shuttleData.shuttleRoutes || []);
          ui.setLayerLoading('shuttle', false);

          if (shuttlePref.activeRoute) {
            shuttle.setActiveRoute(shuttlePref.activeRoute);
            if (shuttlePref.shouldFrame) frameRoute(shuttlePref.activeRoute);
          }
          if (window.__CUHK_MAP__) window.__CUHK_MAP__.shuttle = shuttle;

          perfMark('cuhk:deferredShuttle:end');
          perfMeasure('cuhk:deferredShuttle', 'cuhk:deferredShuttle:start', 'cuhk:deferredShuttle:end');
          invalidateLayers();
          return shuttle;
        })
        .catch((err) => {
          console.error('Deferred shuttle load error:', err);
          ui.setLayerLoading('shuttle', false);
          return null;
        });
    }
    return shuttlePromise;
  }

  // --- UI Wiring ---
  perfMark('cuhk:initUI:start');
  var ui = initUI(featuresData, {
    onFocusRail: focusRail,
    onEnsureShuttle: () => { ensureShuttle(); },
    onEnsureRouting: () => { ensureRouting(); },
    onRouteFromBuilding: (b) => {
      ui.setDrawerTab('route');
      ensureRouting().then((rt) => rt?.panel.setFromBuilding(b));
    },
    onRouteToBuilding: (b) => {
      ui.setDrawerTab('route');
      ensureRouting().then((rt) => rt?.panel.setToBuilding(b));
    },
    onCompactDrawerOpen: () => {
      retainedRise = lastRise ?? 0;
      invalidateLayout();
    },
    onContoursToggle: (v) => { terrain.setContoursVisible(v); invalidateLayers(); },
    onLabelsToggle: (v) => {
      invalidateLayers();
      userLabelsPref.zone = v;
      if (!labelsSuppressed) zoneLabels.setVisible(v);
    },
    onDiningLabelsToggle: (v) => {
      invalidateLayers();
      userLabelsPref.dining = v;
      if (!labelsSuppressed) diningLabels?.setVisible(v);
    },
    onDiningOnlyToggle: (v) => {
      invalidateLayers();
      bldgs.setDiningOnly(v);
    },
    onFootpathsToggle: (v) => { roads.setFootpathsVisible(v); invalidateLayers(); },
    onContextToggle: (v) => {
      invalidateScene();
      contextPref = v;
      bldgs.setContextVisible(v);
      requestShadowUpdate();
    },
    onExaggerationChange: (exag) => applyExaggeration(exag),
    onZoneFilterChange: (zoneKey, shouldFly) => {
      invalidateLayers();
      bldgs.setZoneFilter(zoneKey);
      if (zoneKey && shouldFly) {
        focusZone(zoneKey);
      }
    },
    onOverview: () => {
      ui.hideStop();
      stopFollowBus();
      flyTo({
        x: 40,
        z: 40,
        distance: mapCtrl.is3D() ? 1420 : 2150,
        azimuth: mapCtrl.is3D() ? 0.45 : 0,
        durationMs: 820,
      });
    },
    onFocusBuilding: (b) => focusBuilding(b),
    onClearSelection: () => { bldgs.setSelected(null); invalidateLayers(); },
    onSearchSelectBuilding: (b, opts = {}) => {
      invalidateLayers();
      bldgs.setZoneFilter(null);
      bldgs.setSelected(b.id);
      ui.showInspector(b, opts);
      focusBuilding(b);
    },
    onSelectRestaurantBuilding: (b, openInspector) => {
      invalidateLayers();
      bldgs.setSelected(b.id);
      focusBuilding(b);
      if (openInspector) {
        ui.showInspector(b);
      } else {
        ui.hideInspector();
      }
    },
    // Apple Maps right-side controls
    onToggle3D: () => {
      stopFollowBus();
      mapCtrl.toggle3D();
    },
    onPitchChange: (deg) => {
      stopFollowBus();
      mapCtrl.setPitchDeg(deg);
    },
    onRotateDelta: (rad) => {
      stopFollowBus();
      mapCtrl.rotateByRad(rad);
    },
    onResetNorth: () => {
      stopFollowBus();
      mapCtrl.resetNorth();
    },
    onZoomIn: () => {
      stopFollowBus();
      mapCtrl.zoomByFactor(0.75);
    },
    onZoomOut: () => {
      stopFollowBus();
      mapCtrl.zoomByFactor(1.32);
    },
    // Shuttle Bus & Paid Minibus controls (gracefully queued if still loading)
    onShuttleToggle: (v) => {
      invalidateLayers();
      shuttlePref.visible = v;
      shuttle?.setVisible(v);
      if (!v) stopFollowBus();
    },
    onStopsToggle: (bus, mini) => {
      invalidateLayers();
      userLabelsPref.busStops = bus;
      userLabelsPref.miniStops = mini;
      if (!labelsSuppressed) shuttle?.setStopsVisible(bus, mini);
    },
    onBusPauseToggle: (paused) => {
      shuttlePref.paused = paused;
      shuttle?.setPaused(paused);
      invalidateScene();
    },
    onBusSpeedChange: (speed) => {
      shuttlePref.speed = speed;
      shuttle?.setSpeed(speed);
    },
    onLiveModeToggle: (enabled) => {
      invalidateLayers();
      shuttlePref.liveMode = enabled;
      shuttle?.setLiveMode(enabled);
      rail?.setLiveMode(enabled);
      if (enabled) {
        ensureEastRail().then((r) => r.setLiveMode(true)).catch(() => {});
        ensureMtrLiveFeed().then((feed) => feed.setEnabled(true)).catch(() => {});
      } else {
        mtrLiveFeed?.setEnabled(false);
      }
      if (enabled && followedBus && !followedBus.liveActive) {
        stopFollowBus();
      }
    },
    onCategoryChange: (cat) => {
      invalidateLayers();
      stopFollowBus();
      shuttlePref.category = cat;
      shuttle?.setCategory(cat);
    },
    onRouteSelect: (code, shouldFrame) => {
      invalidateLayers();
      ui.hideStop();
      shuttlePref.activeRoute = code;
      shuttlePref.shouldFrame = Boolean(shouldFrame);
      if (!shuttle) {
        if (code) ensureShuttle();
        return;
      }
      shuttle.setActiveRoute(code);
      if (!code) {
        stopFollowBus();
      } else if (shouldFrame) {
        frameRoute(code);
      }
    },
    onFocusStop: (id) => {
      if (shuttle) focusStop(shuttle.getStopById(id));
      else ensureShuttle().then((s) => s && focusStop(s.getStopById(id)));
    },
    getStopLiveEtas: (id) => shuttle ? shuttle.getStopLiveEtas(id) : { clockText: '--:--', liveMode: false, items: [] },
    onStartFollowRoute: (code) => {
      const run = (s) => {
        const bus = s?.getFirstBus(code);
        if (bus) startFollowBus(bus);
      };
      if (shuttle) run(shuttle);
      else ensureShuttle().then(run);
    },
    onStopFollowBus: () => stopFollowBus(),
    onEnterDriverView: async () => {
      if (!followedBus) return;
      const dv = await ensureDriverView();
      if (followedBus && dv) dv.enter(followedBus);
    },
    onExitDriverView: () => {
      driverView?.exit(false);
    },
  }, isRestaurantOpen);
  perfMark('cuhk:initUI:end');
  perfMeasure('cuhk:initUI', 'cuhk:initUI:start', 'cuhk:initUI:end');

  // Show loading indicators on deferred layer toggles until post-first-frame batches complete
  ui.setLayerLoading('context', true);
  ui.setLayerLoading('shuttle', true);
  ui.setLayerLoading('dining', true);

  // --- Raycasting: Hover & Click Picking (Buses -> Stops -> East Rail -> Campus Buildings) ---
  const raycaster = new THREE.Raycaster();
  const pointer = new THREE.Vector2();
  let pointerDownPos = null;

  function pickInteractive(clientX, clientY) {
    const rect = renderer.domElement.getBoundingClientRect();
    pointer.x = ((clientX - rect.left) / rect.width) * 2 - 1;
    pointer.y = -((clientY - rect.top) / rect.height) * 2 + 1;
    raycaster.setFromCamera(pointer, camera);

    if (shuttle?.group.visible) {
      const busHits = raycaster.intersectObjects(shuttle.busPickMeshes, false);
      const visibleBusHit = busHits.find((h) => h.object.parent && h.object.parent.visible);
      if (visibleBusHit) {
        return { kind: 'bus', entry: visibleBusHit.object.userData.busEntry };
      }

      const stopHits = raycaster.intersectObjects(shuttle.stopPickMeshes, false);
      const visibleStopHit = stopHits.find((h) => h.object.parent && h.object.parent.visible);
      if (visibleStopHit) {
        return { kind: 'stop', stop: visibleStopHit.object.userData.stop };
      }
    }

    const railHit = rail ? raycaster.intersectObject(rail.stationTarget, false)[0] : null;
    const bldgHits = raycaster.intersectObjects(bldgs.campusMeshes, false);
    if (railHit && (!bldgHits.length || railHit.distance < bldgHits[0].distance)) {
      return { kind: 'rail' };
    }
    if (bldgHits.length > 0) {
      return { kind: 'building', mesh: bldgHits[0].object };
    }
    return null;
  }

  let pendingHover = null;
  renderer.domElement.addEventListener('pointermove', (e) => {
    pendingHover = null;
    if (e.pointerType === 'touch') return;
    if (driverView?.isActive()) {
      ui.hideTooltip();
      renderer.domElement.style.cursor = e.buttons !== 0 ? 'grabbing' : 'grab';
      return;
    }
    if (e.buttons !== 0) {
      ui.hideTooltip();
      renderer.domElement.style.cursor = 'grabbing';
      return;
    }
    pendingHover = e;
  });

  function pickHover(e) {
    const hit = pickInteractive(e.clientX, e.clientY);
    if (!hit) {
      bldgs.setHovered(null);
      renderer.domElement.style.cursor = 'grab';
      ui.hideTooltip();
      return;
    }

    renderer.domElement.style.cursor = 'pointer';
    if (hit.kind === 'bus') {
      bldgs.setHovered(null);
      ui.showBusTooltip(hit.entry, e.clientX, e.clientY);
    } else if (hit.kind === 'stop') {
      bldgs.setHovered(null);
      ui.showStopTooltip(hit.stop, e.clientX, e.clientY);
    } else if (hit.kind === 'rail') {
      bldgs.setHovered(null);
      ui.hideTooltip();
    } else {
      bldgs.setHovered(hit.mesh);
      ui.showTooltip(hit.mesh.userData.building, e.clientX, e.clientY);
    }
  }

  renderer.domElement.addEventListener('pointerleave', () => {
    pendingHover = null;
    bldgs.setHovered(null);
    ui.hideTooltip();
  });

  // --- Map Right-Click / Long-Press Quick Route Picker ---
  const routeMenuEl = document.getElementById('map-route-menu');
  const mrmFromBtn = document.getElementById('mrm-from');
  const mrmToBtn = document.getElementById('mrm-to');
  let routeMenuPoint = null;
  let rightDownPos = null;
  let longPressTimer = null;
  let longPressStart = null;

  function hideRouteMenu() {
    routeMenuEl?.classList.add('hidden');
    routeMenuPoint = null;
  }

  function pickGroundXZ(clientX, clientY) {
    const rect = renderer.domElement.getBoundingClientRect();
    pointer.x = ((clientX - rect.left) / rect.width) * 2 - 1;
    pointer.y = -((clientY - rect.top) / rect.height) * 2 + 1;
    raycaster.setFromCamera(pointer, camera);
    const hits = raycaster.intersectObjects([terrain.terrainMesh, ...bldgs.campusMeshes], false);
    if (!hits.length) return null;
    const p = hits[0].point;
    const bldg = hits[0].object?.userData?.building || null;
    return { x: p.x, z: p.z, bldg };
  }

  function openRouteMenu(clientX, clientY) {
    if (!routeMenuEl || driverView?.isActive()) return;
    const hit = pickGroundXZ(clientX, clientY);
    if (!hit) return;
    routeMenuPoint = hit;
    routeMenuEl.style.left = `${Math.min(window.innerWidth - 138, Math.max(8, clientX))}px`;
    routeMenuEl.style.top = `${Math.min(window.innerHeight - 92, Math.max(8, clientY))}px`;
    routeMenuEl.classList.remove('hidden');
  }

  mrmFromBtn?.addEventListener('click', () => {
    const pt = routeMenuPoint;
    hideRouteMenu();
    if (!pt) return;
    ui.setDrawerTab('route');
    ensureRouting().then((rt) => {
      if (!rt) return;
      if (pt.bldg) rt.panel.setFromBuilding(pt.bldg);
      else rt.panel.setFromPoint(pt.x, pt.z);
    });
  });

  mrmToBtn?.addEventListener('click', () => {
    const pt = routeMenuPoint;
    hideRouteMenu();
    if (!pt) return;
    ui.setDrawerTab('route');
    ensureRouting().then((rt) => {
      if (!rt) return;
      if (pt.bldg) rt.panel.setToBuilding(pt.bldg);
      else rt.panel.setToPoint(pt.x, pt.z);
    });
  });

  document.addEventListener('pointerdown', (e) => {
    if (routeMenuEl && !routeMenuEl.classList.contains('hidden') && !e.target.closest('#map-route-menu')) {
      hideRouteMenu();
    }
  });

  renderer.domElement.addEventListener('pointerdown', (e) => {
    if (e.button === 2) {
      rightDownPos = { x: e.clientX, y: e.clientY };
    } else if (e.pointerType === 'touch' && e.isPrimary) {
      clearTimeout(longPressTimer);
      longPressStart = { x: e.clientX, y: e.clientY };
      longPressTimer = setTimeout(() => {
        if (longPressStart) openRouteMenu(longPressStart.x, longPressStart.y);
      }, 550);
    }
  });
  renderer.domElement.addEventListener('pointermove', (e) => {
    if (longPressStart && Math.hypot(e.clientX - longPressStart.x, e.clientY - longPressStart.y) > 8) {
      clearTimeout(longPressTimer);
      longPressStart = null;
    }
  });
  renderer.domElement.addEventListener('pointerup', () => {
    clearTimeout(longPressTimer);
    longPressStart = null;
  });
  renderer.domElement.addEventListener('pointercancel', () => {
    clearTimeout(longPressTimer);
    longPressStart = null;
  });
  renderer.domElement.addEventListener('contextmenu', (e) => {
    e.preventDefault();
    if (rightDownPos && Math.hypot(e.clientX - rightDownPos.x, e.clientY - rightDownPos.y) <= 5) {
      openRouteMenu(e.clientX, e.clientY);
    }
    rightDownPos = null;
  });

  const stage = document.getElementById('map-stage');
  stage.addEventListener('pointerdown', (e) => {
    pendingHover = null;
    pointerDownPos = e.target === renderer.domElement && e.isPrimary && e.button === 0
      ? { x: e.clientX, y: e.clientY, id: e.pointerId } : null;
  });
  stage.addEventListener('pointercancel', () => { pointerDownPos = null; });

  renderer.domElement.addEventListener('pointerup', (e) => {
    if (e.button !== 0 || pointerDownPos?.id !== e.pointerId) return;
    const dist = Math.hypot(e.clientX - pointerDownPos.x, e.clientY - pointerDownPos.y);
    pointerDownPos = null;
    pendingHover = null;
    if (dist > 5) return;

    const hit = pickInteractive(e.clientX, e.clientY);
    if (!hit) {
      if (driverView?.isActive()) return;
      bldgs.setSelected(null);
      ui.hideInspector();
      ui.hideStop();
      return;
    }

    if (hit.kind === 'bus') {
      if (driverView?.isActive() && hit.entry !== driverView.getActiveBus()) {
        driverView.exit(false);
      }
      ui.setDrawerTab('shuttle');
      ui.setActiveRoute(hit.entry.route.code, false);
      startFollowBus(hit.entry);
    } else if (hit.kind === 'stop') {
      if (driverView?.isActive()) return;
      focusStop(hit.stop);
    } else if (hit.kind === 'rail') {
      focusRail();
    } else {
      if (driverView?.isActive()) {
        stopFollowBus();
      }
      bldgs.setSelected(hit.mesh);
      ui.showInspector(hit.mesh.userData.building);
    }
  });

  // --- Real Solar Lighting & Night Mode Controller ---
  const LIGHTING_KEY = 'cuhk.lighting';
  const SHADOW_ANGLE_COS = Math.cos((0.4 * Math.PI) / 180);
  const lightingPref = { mode: 'classic', minutes: 12 * 60 + 30, season: 'today' };

  try {
    const saved = JSON.parse(localStorage.getItem(LIGHTING_KEY) || 'null');
    if (saved && ['classic', 'live', 'custom'].includes(saved.mode)) {
      lightingPref.mode = saved.mode;
      if (Number.isFinite(saved.minutes)) lightingPref.minutes = Math.max(0, Math.min(1440, saved.minutes));
      if (['today', 'summer', 'winter'].includes(saved.season)) lightingPref.season = saved.season;
    }
  } catch { /* ignore storage restrictions */ }

  function parseTimeSpec(raw) {
    const val = String(raw || '').trim().toLowerCase();
    if (!val) return null;
    if (val === 'live') return { mode: 'live' };
    if (val === 'classic' || val === 'day') return { mode: 'classic' };
    const [timePart, seasonPart] = val.split(',');
    const m = /^(\d{1,2}):(\d{2})$/.exec(timePart || '');
    if (!m) return null;
    const hh = parseInt(m[1], 10);
    const mm = parseInt(m[2], 10);
    if (hh < 0 || hh > 24 || mm < 0 || mm > 59) return null;
    const out = { mode: 'custom', minutes: Math.min(1440, hh * 60 + mm) };
    if (seasonPart === 'summer' || seasonPart === 'winter' || seasonPart === 'today') {
      out.season = seasonPart;
    }
    return out;
  }

  function applyTimeHashOrQuery() {
    const hash = String(window.location.hash || '');
    let spec = null;
    const hm = /[#&]time=([^&]+)/i.exec(hash);
    if (hm) spec = parseTimeSpec(decodeURIComponent(hm[1]));
    if (!spec) {
      const qp = new URLSearchParams(window.location.search).get('time');
      if (qp) spec = parseTimeSpec(qp);
    }
    if (!spec) return false;
    lightingPref.mode = spec.mode;
    if (Number.isFinite(spec.minutes)) lightingPref.minutes = spec.minutes;
    if (spec.season) lightingPref.season = spec.season;
    return true;
  }

  function persistLightingPref() {
    try { localStorage.setItem(LIGHTING_KEY, JSON.stringify(lightingPref)); } catch { /* ignore */ }
  }

  function syncTimeHash() {
    const curHash = String(window.location.hash || '');
    // Do not overwrite an active #q= or #route= share hash unless already #time=
    if (curHash && !curHash.startsWith('#time=')) return;
    let next = '';
    if (lightingPref.mode === 'live') next = '#time=live';
    else if (lightingPref.mode === 'custom') {
      const hhmm = formatMinutesHHMM(lightingPref.minutes);
      next = lightingPref.season !== 'today' ? `#time=${hhmm},${lightingPref.season}` : `#time=${hhmm}`;
    }
    try {
      const url = window.location.pathname + window.location.search + next;
      history.replaceState(null, '', url);
    } catch { /* ignore */ }
  }

  const lpBtn = document.getElementById('btn-lighting');
  const lpIconSun = document.getElementById('lighting-icon-sun');
  const lpIconMoon = document.getElementById('lighting-icon-moon');
  const lpBtnTag = document.getElementById('lighting-btn-tag');
  const lpPopover = document.getElementById('lighting-popover');
  const lpClose = document.getElementById('lp-close');
  const lpAstro = document.getElementById('lp-astro');
  const lpTimeVal = document.getElementById('lp-time-val');
  const lpSunTimes = document.getElementById('lp-sun-times');
  const lpSlider = document.getElementById('lp-time-slider');
  const lpSeasonRow = document.getElementById('lp-season-row');
  const lpModeBtns = document.querySelectorAll('.lp-mode-btn');
  const lpPresetBtns = document.querySelectorAll('.lp-preset-btn');
  const lpSeasonBtns = document.querySelectorAll('.lp-season-btn');

  function azCompassZh(az) {
    const dirs = ['北', '東北', '東', '東南', '南', '西南', '西', '西北'];
    return dirs[Math.round((((az % 360) + 360) % 360) / 45) % 8];
  }

  function syncLightingUI(s) {
    const isNight = s.nightFactor > 0.55;
    lpIconSun?.classList.toggle('hidden', isNight);
    lpIconMoon?.classList.toggle('hidden', !isNight);
    lpBtn?.classList.toggle('is-night', isNight);
    if (lpBtnTag) {
      lpBtnTag.textContent =
        lightingPref.mode === 'classic' ? '日間' :
        lightingPref.mode === 'live' ? '實時' :
        formatMinutesHHMM(lightingPref.minutes);
    }
    if (lpAstro) {
      if (s.isClassic) {
        lpAstro.textContent = '經典沙盤固定光影';
      } else if (s.isMoon) {
        lpAstro.textContent = `月光夜景 · 太陽仰角 ${s.altDeg.toFixed(1)}°`;
      } else {
        lpAstro.textContent = `太陽仰角 ${s.altDeg.toFixed(1)}° · 方位 ${azCompassZh(s.azDeg)} (${Math.round(s.azDeg)}°)`;
      }
    }
    if (lpTimeVal) {
      lpTimeVal.textContent =
        lightingPref.mode === 'classic' ? '經典日間' :
        `${formatMinutesHHMM(s.minutesHKT)} HKT`;
    }
    if (lpSunTimes) {
      lpSunTimes.textContent = `日出 ${formatMinutesHHMM(s.sunriseMin)} · 日落 ${formatMinutesHHMM(s.sunsetMin)}`;
    }
    if (lpSlider && document.activeElement !== lpSlider) {
      lpSlider.value = String(Math.round(s.minutesHKT / 5) * 5);
    }
    lpModeBtns.forEach((btn) => {
      const active = btn.dataset.lmode === lightingPref.mode;
      btn.classList.toggle('active', active);
      btn.setAttribute('aria-pressed', String(active));
    });
    lpSeasonRow?.classList.toggle('hidden', lightingPref.mode !== 'custom');
    lpSeasonBtns.forEach((btn) => {
      const active = btn.dataset.season === lightingPref.season;
      btn.classList.toggle('active', active);
      btn.setAttribute('aria-pressed', String(active));
    });
    // Highlight preset only when custom mode matches preset target closely
    const round5 = (m) => Math.max(0, Math.min(1440, Math.round(m / 5) * 5));
    const presetTargets = {
      dawn: round5(s.sunriseMin + 15),
      noon: 750,
      dusk: round5(s.sunsetMin - 15),
      night: 1260,
    };
    lpPresetBtns.forEach((btn) => {
      const tgt = presetTargets[btn.dataset.preset];
      btn.classList.toggle('active', lightingPref.mode === 'custom' && Math.abs(lightingPref.minutes - tgt) <= 10);
    });
  }

  const tmpShadowDir = new THREE.Vector3();

  function applyLighting({ forceShadow = false, save = false, updateHash = false } = {}) {
    const s = evaluateLighting({
      mode: lightingPref.mode,
      season: lightingPref.season,
      minutesHKT: lightingPref.minutes,
    });
    currentLighting = s;

    hemiLight.color.set(s.hemiSky);
    hemiLight.groundColor.set(s.hemiGround);
    hemiLight.intensity = s.hemiIntensity;

    sunLight.color.set(s.sunColor);
    sunLight.intensity = s.sunIntensity;

    if (!driverView?.isActive()) {
      sunLight.position.set(s.sunPos[0], s.sunPos[1], s.sunPos[2]);
      tmpShadowDir.set(s.shadowDir[0], s.shadowDir[1], s.shadowDir[2]).normalize();
      if (forceShadow || lastShadowDir.dot(tmpShadowDir) < SHADOW_ANGLE_COS) {
        lastShadowDir.copy(tmpShadowDir);
        requestShadowUpdate();
      }
    }

    fillLight.color.set(s.fillColor);
    fillLight.intensity = s.fillIntensity;

    scene.background.set(s.bgColor);
    if (scene.fog) scene.fog.color.set(s.fogColor);
    renderer.toneMappingExposure = s.exposure;

    terrain.setLighting(s);
    roads.setNightFactor(s.nightFactor);
    landmarks.setNightFactor(s.nightFactor);
    bldgs.setNightFactor(s.nightFactor);
    shuttle?.setNightFactor(s.nightFactor);
    rail?.setNightFactor(s.nightFactor);
    driverView?.syncLighting(s);

    // Lazy-initialize single-draw-call streetlamps only when nightFactor > 0.05
    if (s.nightFactor > 0.05 && !streetLamps) {
      streetLamps = createStreetLampLayer(THREE, featuresData.roads, sampler, featuresData.buildings);
      if (currentExag !== 1.0) streetLamps.setExaggeration(currentExag);
      scene.add(streetLamps.points);
    }
    streetLamps?.setNightFactor(s.nightFactor);

    document.documentElement.dataset.theme = s.nightFactor > 0.55 ? 'night' : 'day';
    syncLightingUI(s);
    if (save) persistLightingPref();
    if (updateHash) syncTimeHash();
    invalidateScene();
  }

  function setLightingPopoverOpen(open) {
    lpPopover?.classList.toggle('hidden', !open);
    lpBtn?.classList.toggle('is-open', open);
    lpBtn?.setAttribute('aria-expanded', String(open));
  }

  lpBtn?.addEventListener('click', (e) => {
    e.stopPropagation();
    setLightingPopoverOpen(lpPopover.classList.contains('hidden'));
  });
  lpClose?.addEventListener('click', () => setLightingPopoverOpen(false));
  document.addEventListener('pointerdown', (e) => {
    if (lpPopover && !lpPopover.classList.contains('hidden') && !e.target.closest('.lighting-anchor')) {
      setLightingPopoverOpen(false);
    }
  });

  lpModeBtns.forEach((btn) => {
    btn.addEventListener('click', () => {
      lightingPref.mode = btn.dataset.lmode;
      applyLighting({ forceShadow: true, save: true, updateHash: true });
    });
  });

  lpSlider?.addEventListener('input', () => {
    lightingPref.mode = 'custom';
    lightingPref.minutes = Number(lpSlider.value);
    applyLighting({ forceShadow: true, save: true, updateHash: true });
  });

  lpPresetBtns.forEach((btn) => {
    btn.addEventListener('click', () => {
      lightingPref.mode = 'custom';
      const ref = evaluateLighting({ mode: 'custom', season: lightingPref.season, minutesHKT: 720 });
      const round5 = (m) => Math.max(0, Math.min(1440, Math.round(m / 5) * 5));
      const p = btn.dataset.preset;
      if (p === 'dawn') lightingPref.minutes = round5(ref.sunriseMin + 15);
      else if (p === 'noon') lightingPref.minutes = 750;
      else if (p === 'dusk') lightingPref.minutes = round5(ref.sunsetMin - 15);
      else if (p === 'night') lightingPref.minutes = 1260;
      applyLighting({ forceShadow: true, save: true, updateHash: true });
    });
  });

  lpSeasonBtns.forEach((btn) => {
    btn.addEventListener('click', () => {
      lightingPref.mode = 'custom';
      lightingPref.season = btn.dataset.season;
      applyLighting({ forceShadow: true, save: true, updateHash: true });
    });
  });

  // Live solar mode ticks once per 60 seconds (never recomputes shadows every frame)
  setInterval(() => {
    if (!document.hidden && lightingPref.mode === 'live') {
      applyLighting({ forceShadow: false });
    }
  }, 60000);
  document.addEventListener('visibilitychange', () => {
    if (!document.hidden && lightingPref.mode === 'live') {
      applyLighting({ forceShadow: false });
    }
  });

  applyTimeHashOrQuery();
  applyLighting({ forceShadow: false });

  if (DEBUG_MODE) {
    const solarCheck = verifySolarPositions();
    console.group('[CUHK Solar Self-Check]');
    console.table(solarCheck.rows);
    console.log('Solar assertion passed:', solarCheck.ok);
    console.groupEnd();

    window.__CUHK_MAP__ = {
      scene,
      camera,
      controller: mapCtrl,
      shuttle: null,
      rail: null,
      driverView: null,
      featuresMeta: featuresData.meta,
    };
    window.__cuhkLightingDebug = {
      solarCheck,
      getState: () => currentLighting,
      setLighting(opts = {}) {
        if (opts.mode) lightingPref.mode = opts.mode;
        if (Number.isFinite(opts.minutes)) lightingPref.minutes = opts.minutes;
        if (opts.season) lightingPref.season = opts.season;
        applyLighting({ forceShadow: true });
        return currentLighting;
      },
      getStats: () => ({
        programs: renderer.info.programs ? renderer.info.programs.length : 0,
        calls: renderer.info.render.calls,
        triangles: renderer.info.render.triangles,
        shadowRecomputes: shadowRecomputeCount,
        streetLampsCount: streetLamps ? streetLamps.count : 0,
        nightFactor: +currentLighting.nightFactor.toFixed(3),
        mode: currentLighting.mode,
        theme: document.documentElement.dataset.theme || 'day',
      }),
    };
    window.__cuhkMetrics = {
      workerTimings,
      totalBuildMs: +(performance.now() - tBuildStart).toFixed(1),
      terrain10mVertices: terrainData.cols * terrainData.rows,
      terrain5mVertices: displayGrid.cols * displayGrid.rows,
      verifyOriginalNodes() {
        let maxDiff = 0;
        const { cols, rows, step, xMin, zMin } = graded10m;
        for (let r = 0; r < rows; r++) {
          const z = zMin + r * step;
          for (let c = 0; c < cols; c++) {
            const x = xMin + c * step;
            const d = Math.abs(sampler.sampleRaw(x, z) - sampler10m.sampleRaw(x, z));
            if (d > maxDiff) maxDiff = d;
          }
        }
        return { checkedNodes: cols * rows, maxDiff };
      },
    };
  }

  // --- Resize Handling ---
  window.addEventListener('resize', () => {
    invalidateScene();
    invalidateLayout();
    lastRise = undefined;
    retainedRise = 0;
    shuttle?.setViewHeight(window.innerHeight);
    camera.aspect = window.innerWidth / window.innerHeight;
    camera.updateProjectionMatrix();
    renderer.setSize(window.innerWidth, window.innerHeight);
  });

  // All projected labels share screen space. Measure initial badges now;
  // deferred dining & bus-stop badges register via measureBadgeElements().
  measureBadgeElements(document.querySelectorAll('#rail-marker, .zone-label'));
  const panels = document.querySelectorAll(
    '.sidebar-panel, .search-results, .inspector, .rail-board, .stop-detail, .map-controls-dock, .follow-hud, .attribution'
  );

  const occupied = [];
  function place(el, x, y, size = sizes.get(el)) {
    if (!size) return false;
    const [w, h] = size;
    const left = x - w / 2 - 4, right = x + w / 2 + 4, top = y - h - 4, bottom = y + 4;
    const blocked = left < 0 || right > innerWidth || top < 0 || bottom > innerHeight ||
      occupied.some(r => left < r.right && right > r.left && top < r.bottom && bottom > r.top);
    el.style.display = blocked ? 'none' : 'inline-flex';
    if (blocked) return false;
    occupied.push({ left, right, top, bottom });
    const px = Math.floor(x * 64) / 64, py = Math.floor(y * 64) / 64;
    el.style.transform = `translate3d(${px}px, ${py}px, 0) translate(-50%, var(--badge-anchor, -100%)) scale(var(--badge-scale, 1))`;
    return true;
  }

  const drawer = document.getElementById('drawer-body');
  const inspector = document.getElementById('inspector');
  const diningTab = document.getElementById('tab-dining');
  const railBoard = document.querySelector('.rail-board');
  let lastRise, targetRise = 0;
  const panelRects = [];
  const resizeObserver = new ResizeObserver(invalidateLayout);
  const panelObserver = new MutationObserver(records => {
    if (records.some(r => r.oldValue !== r.target.className)) invalidateLayout();
  });
  for (const panel of panels) {
    resizeObserver.observe(panel);
    panel.addEventListener('animationend', invalidateLayout);
  }
  for (const el of [...panels, drawer, ...document.querySelectorAll('.tab-panel')]) {
    panelObserver.observe(el, { attributes: true, attributeOldValue: true, attributeFilter: ['class'] });
  }

  function measurePanels() {
    panelsDirty = false;
    panelRects.length = 0;
    let stopBounds;
    for (const panel of panels) {
      const rect = panel.getBoundingClientRect();
      if (!rect.width || !rect.height) continue;
      panelRects.push(rect);
      if (panel.id === 'stop-detail') stopBounds = rect;
    }
    const sheet = railBoard.classList.contains('hidden') ? inspector : railBoard;
    let rise = innerWidth <= 760 && innerHeight > 520 && !sheet.classList.contains('hidden')
      ? Math.max(0, Math.round((sheet.offsetHeight - 100) / 2)) : 0;
    if (stopBounds && innerHeight > 520 && stopBounds.left < innerWidth / 2 + 36) {
      rise = Math.min(0, Math.round(innerHeight / 2 - stopBounds.bottom - 54));
    }
    if (stopBounds || !sheet.classList.contains('hidden')) retainedRise = 0;
    targetRise = retainedRise || rise;
  }

  function positionSheet(dt) {
    if (lastRise === targetRise) return;
    const gap = targetRise - lastRise;
    lastRise = lastRise === undefined || Math.abs(gap) < .25
      ? targetRise : targetRise - gap * Math.exp(-20 * dt);
    camera.setViewOffset(innerWidth, innerHeight, 0, lastRise, innerWidth, innerHeight);
  }

  function layoutLabels() {
    occupied.length = 0;
    occupied.push(...panelRects);
    const diningFocus = !drawer.classList.contains('collapsed') && !diningTab.classList.contains('hidden');
    railProjection.copy(railStationPos).project(camera);
    if (Math.abs(railProjection.z) < 1 && Math.abs(railProjection.x) < 1) {
      const x = (1 + railProjection.x) * innerWidth / 2;
      const y = (1 - railProjection.y) * innerHeight / 2 - 6;
      const offset = !place(railMarker, x, y) && x > innerWidth - 110;
      if (offset) place(railMarker, x - 76, y);
      railMarker.classList.toggle('offset', offset);
    } else railMarker.style.display = 'none';
    if (diningFocus && diningLabels) diningLabels.update(camera, innerWidth, innerHeight, place, true);
    const routeFocus = Boolean(shuttle?.hasSelection());
    if (routeFocus && shuttle) shuttle.updateStopLabels(camera, innerWidth, innerHeight, place);
    zoneLabels.update(camera, innerWidth, innerHeight, place);
    if (!routeFocus && shuttle) shuttle.updateStopLabels(camera, innerWidth, innerHeight, place);
    if (!diningFocus && diningLabels) diningLabels.update(camera, innerWidth, innerHeight, place, false);
  }

  let lastMode, lastPitch, lastAzimuth;
  function syncControls() {
    const is3D = mapCtrl.is3D();
    const pitchDeg = THREE.MathUtils.radToDeg(mapCtrl.current.pitch);
    const azimuth = mapCtrl.getAzimuth();
    if (lastMode === is3D && Math.abs(pitchDeg - lastPitch) <= .1 &&
        Math.abs(azimuth - lastAzimuth) <= THREE.MathUtils.degToRad(.1)) return;
    ui.updateCameraControls({ is3D, pitchDeg: Math.round(pitchDeg), azimuth });
    lastMode = is3D;
    lastPitch = pitchDeg;
    lastAzimuth = azimuth;
  }

  // --- Post-first-frame deferred batches (Dining Labels -> Context Buildings -> Shuttle System) ---
  function startDeferredBatches() {
    // Batch 1: Dining map labels (pure DOM over already-loaded campus buildings)
    scheduleIdle(() => {
      perfMark('cuhk:deferredDining:start');
      diningLabels = createDiningLabels(
        featuresData,
        diningLabelsLayer,
        isRestaurantOpen,
        bldgs.roofHeight,
        (b) => {
          invalidateLayers();
          bldgs.setSelected(b.id);
          ui.showInspector(b);
          focusBuilding(b);
        }
      );
      measureBadgeElements(diningLabelsLayer.querySelectorAll('.dining-map-pill'));
      diningLabels.setExaggeration(currentExag);
      diningLabels.setVisible(!labelsSuppressed && userLabelsPref.dining);
      ui.setLayerLoading('dining', false);
      perfMark('cuhk:deferredDining:end');
      perfMeasure('cuhk:deferredDining', 'cuhk:deferredDining:start', 'cuhk:deferredDining:end');
      invalidateLayers();

      // Batch 2: Surrounding 552 context buildings (data/context.json)
      scheduleIdle(() => {
        perfMark('cuhk:deferredContext:start');
        fetch(`./data/context.json?v=${encodeURIComponent(ASSET_VER)}`)
          .then((r) => (r.ok ? r.json() : null))
          .then((ctxData) => {
            if (ctxData?.buildings?.length) {
              bldgs.loadContextBuildings(ctxData.buildings, currentExag);
              bldgs.setContextVisible(contextPref);
              requestShadowUpdate();
              invalidateScene();
            }
          })
          .catch((err) => console.error('Deferred context load error:', err))
          .finally(() => {
            ui.setLayerLoading('context', false);
            perfMark('cuhk:deferredContext:end');
            perfMeasure('cuhk:deferredContext', 'cuhk:deferredContext:start', 'cuhk:deferredContext:end');

            // Batch 3: Shuttle system (data/shuttle.json + dynamic import('./buses.js'))
            scheduleIdle(() => { ensureShuttle(); }, 200);
          });
      }, 200);
    }, 150);
  }

  const world = new THREE.Matrix4(), projection = new THREE.Matrix4();
  let lastTime = performance.now(), lastDraw = lastTime, nextFrame = 0;
  let firstFrameDone = false;
  const SHOW_STATS = DEBUG_MODE && new URLSearchParams(window.location.search).get('stats') === '1';
  let statsEl = null;
  let frameTimeAcc = 0, frameTimeCount = 0, avgFrameMs = 0, lastStatsPaint = 0;
  if (SHOW_STATS) {
    statsEl = document.createElement('div');
    statsEl.id = 'debug-stats-badge';
    statsEl.className = 'debug-stats-badge';
    document.body.appendChild(statsEl);
  }

  function reportPerfSummary() {
    const measures = performance.getEntriesByType('measure')
      .filter((m) => m.name.startsWith('cuhk:'))
      .map((m) => ({
        stage: m.name,
        startMs: +m.startTime.toFixed(1),
        durationMs: +m.duration.toFixed(1),
      }));
    const resources = performance.getEntriesByType('resource').map((r) => ({
      name: r.name.split('/').slice(-2).join('/'),
      encodedKB: +(r.encodedBodySize / 1024).toFixed(1),
      decodedKB: +(r.decodedBodySize / 1024).toFixed(1),
      durationMs: +r.duration.toFixed(1),
    }));
    const paints = Object.fromEntries(
      performance.getEntriesByType('paint').map((p) => [p.name, +p.startTime.toFixed(1)])
    );
    const nav = performance.getEntriesByType('navigation')[0];
    const summary = {
      firstRenderMs: +(performance.getEntriesByName('cuhk:firstRender:end')[0]?.startTime || 0).toFixed(1),
      interactiveMs: +(performance.getEntriesByName('cuhk:interactive')[0]?.startTime || 0).toFixed(1),
      domInteractiveMs: nav ? +nav.domInteractive.toFixed(1) : 0,
      paints,
      workerTimings,
      measures,
      resources,
    };
    if (DEBUG_MODE) {
      const tris = {};
      for (const child of scene.children) {
        if (!child.name) continue;
        let t = 0;
        child.traverse((o) => {
          if (!o.isMesh || !o.geometry) return;
          const g = o.geometry;
          const base = g.index ? g.index.count / 3 : (g.attributes.position?.count || 0) / 3;
          t += o.isInstancedMesh ? base * o.count : base;
        });
        if (t > 0) tris[child.name] = Math.round(t);
      }
      summary.triangles = tris;
      summary.totalEncodedKB = +(resources.reduce((s, r) => s + r.encodedKB, 0)).toFixed(1);
      summary.totalDecodedKB = +(resources.reduce((s, r) => s + r.decodedKB, 0)).toFixed(1);
      summary.resourceCount = resources.length;
      summary.programs = renderer.info.programs ? renderer.info.programs.length : 0;
    }
    window.__cuhkPerf = summary;
    if (DEBUG_MODE) {
      console.group('[CUHK Map Perf]');
      console.table(measures);
      console.table(resources);
      console.log('Summary:', {
        firstRenderMs: summary.firstRenderMs,
        interactiveMs: summary.interactiveMs,
        paints,
        workerTimings,
        triangles: summary.triangles,
        programs: summary.programs,
        totalEncodedKB: summary.totalEncodedKB,
      });
      console.groupEnd();
      const params = new URLSearchParams(window.location.search);
      if (params.get('beacon') === '1') {
        const tag = params.get('tag') || 'run';
        fetch('/__perf_beacon', {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({ tag, vw: window.innerWidth, vh: window.innerHeight, ...summary }),
        }).catch(() => {});
      }
    }
  }

  function animate(now) {
    requestAnimationFrame(animate);
    const driving = Boolean(driverView?.isActive());
    if (pendingHover) {
      if (!driving) pickHover(pendingHover);
      pendingHover = null;
    }
    if (now < nextFrame - .75) return;
    const interval = 1000 / (saving ? 30 : 60);
    nextFrame = (now - nextFrame >= interval ? now : nextFrame) + interval;

    const dt = (now - lastTime) * .001;
    lastTime = now;
    const tracking = driving || !!followedBus;
    if (tracking) {
      shuttle?.update(dt);
      if (driving) driverView.update(dt);
      else if (followedBus) {
        mapCtrl.followVehicle(followedBus.worldPos, followedBus.forward, dt);
        ui.updateFollowHud(followedBus);
      }
    } else {
      mapCtrl.update(now, dt);
    }

    if (!driving) {
      if (panelsDirty) measurePanels();
      positionSheet(dt);
    }
    camera.updateMatrixWorld();
    const moved = !world.equals(camera.matrixWorld) || !projection.equals(camera.projectionMatrix);
    if (moved || tracking || sceneDirty || shuttle?.isAnimating() || Boolean(rail && !shuttlePref.paused) || walkRouting?.renderer.hasRoute()) {
      const elapsed = (now - lastDraw) * .001;
      lastDraw = now;
      if (!tracking) shuttle?.update(elapsed);
      rail?.update(elapsed);
      walkRouting?.renderer.update(elapsed);
      if (moved || labelsDirty) shuttle?.orientSigns(camera, driving);
      if (!firstFrameDone) perfMark('cuhk:firstRender:start');
      const tRender0 = SHOW_STATS ? performance.now() : 0;
      renderer.render(scene, camera);
      if (SHOW_STATS) {
        frameTimeAcc += performance.now() - tRender0;
        frameTimeCount++;
        if (now - lastStatsPaint >= 350 && statsEl) {
          avgFrameMs = frameTimeAcc / Math.max(1, frameTimeCount);
          frameTimeAcc = 0;
          frameTimeCount = 0;
          lastStatsPaint = now;
          const progN = renderer.info.programs ? renderer.info.programs.length : 0;
          const calls = renderer.info.render.calls;
          const lamps = streetLamps ? streetLamps.count : 0;
          statsEl.textContent =
            `mode=${currentLighting.mode} time=${formatMinutesHHMM(currentLighting.minutesHKT)} alt=${currentLighting.altDeg}° night=${currentLighting.nightFactor.toFixed(2)}\n` +
            `programs=${progN} calls=${calls} shadowUpd=${shadowRecomputeCount} lamps=${lamps} renderMs=${avgFrameMs.toFixed(2)}`;
        }
      }
      if (!firstFrameDone) {
        firstFrameDone = true;
        perfMark('cuhk:firstRender:end');
        perfMeasure('cuhk:firstWebGLRender', 'cuhk:firstRender:start', 'cuhk:firstRender:end');
        perfMeasure('cuhk:totalToFirstRender', 'cuhk:boot:start', 'cuhk:firstRender:end');
        setProgress(100, '完成！');
        setTimeout(() => {
          loadingEl?.classList.add('fade-out');
          setTimeout(() => loadingEl?.remove(), 450);
        }, 120);
        setTimeout(() => {
          perfMark('cuhk:interactive');
          perfMeasure('cuhk:totalToInteractive', 'cuhk:boot:start', 'cuhk:interactive');
          reportPerfSummary();
          startDeferredBatches();
        }, 0);
      }
      world.copy(camera.matrixWorld);
      projection.copy(camera.projectionMatrix);
      sceneDirty = false;
    }
    if (!labelsSuppressed && (moved || labelsDirty)) {
      layoutLabels();
      labelsDirty = false;
    }
    if (!driving && (moved || lastMode !== mapCtrl.is3D())) syncControls();
  }

  setProgress(94, '正在渲染首幀 3D 校園場景…');
  // Apply initial share link query (#q=YIA%20404, #route=..., or #time=18:30 / #time=live)
  function applyInitialRouteHash() {
    if (String(window.location.hash || '').startsWith('#route=')) {
      ui.setDrawerTab('route');
      ensureRouting().then((rt) => rt?.panel.applyRouteHash(window.location.hash));
    }
  }
  window.addEventListener('hashchange', () => {
    applyInitialRouteHash();
    if (applyTimeHashOrQuery()) applyLighting({ forceShadow: true });
  });
  ui.applyHashQuery();
  applyInitialRouteHash();
  if (DEBUG_MODE) {
    const camParam = new URLSearchParams(window.location.search).get('cam');
    if (camParam) {
      const [cx, cz, cdist, caz, cpitch] = camParam.split(',').map(Number);
      if (Number.isFinite(cx) && Number.isFinite(cz)) {
        flyTo({
          x: cx,
          z: cz,
          distance: Number.isFinite(cdist) ? cdist : 340,
          azimuth: Number.isFinite(caz) ? caz : 0.3,
          pitchRad: Number.isFinite(cpitch) ? cpitch : 0.85,
          durationMs: 0,
        });
      }
    }
  }
  requestAnimationFrame(animate);
}

boot();
