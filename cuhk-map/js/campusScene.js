import * as THREE from 'three';
import { buildTerrain, createTerrainSampler, gradeRoadCorridors, upsampleTerrain, benchRoadCarriageways, isOverpassSpan } from './terrain.js';
import { bakeGroundAoField } from './aoField.js';
import { createAmbientOcclusion } from './ambientOcclusion.js';
import { buildBuildings } from './buildings.js';
import { buildRoads } from './roads.js';
import { buildTerraces } from './terraces.js';
import { createWater } from './water.js';
import { gradeWater, waterFeatures } from './waterGrid.js';
import { gradeSportsTerraces } from './sportsGrid.js';
import { buildLandmarks } from './landmarks.js';
import { perfMark, perfMeasure } from './mapPerformance.js';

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

// Spawn geoWorker.js off the main thread for Stage 1 (terrain grid + mesh buffers)
// and Stage 2 (ground road buffers), returning two separate promises so main thread
// can build campus buildings + UI in parallel while the worker generates roads.
function startGeoWorker(terrainData, featuresData, assetVersion, setProgress, approach, aoSize) {
  if (typeof Worker === 'undefined') return null;
  try {
    const workerUrl = new URL(`./geoWorker.js?v=${encodeURIComponent(assetVersion)}`, import.meta.url);
    const worker = new Worker(workerUrl, { type: 'module' });
    let resTerrain, rejTerrain, resRoads;
    const terrainPromise = new Promise((res, rej) => { resTerrain = res; rejTerrain = rej; });
    // Terrain can fail before the caller awaits roads. Resolve null to use buildRoads locally.
    const roadsPromise = new Promise((res) => { resRoads = res; });

    function fail(message) {
      rejTerrain(new Error(message));
      resRoads(null);
      worker.terminate();
    }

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
        fail(msg.message);
      }
    };
    worker.onerror = (ev) => fail(ev?.message || 'GeoWorker failed');

    const campusBuildings = (featuresData.buildings || []).filter((b) => b.campus);
    worker.postMessage({
      terrainData,
      roads: featuresData.roads,
      campusOutline: featuresData.campusOutline,
      campusBuildings,
      approach,
      basins: waterFeatures(featuresData),
      pitches: featuresData.pitches,
      aoSize,
    });
    return { terrainPromise, roadsPromise };
  } catch {
    return null;
  }
}

export async function buildCampusScene({
  terrainData, featuresData, assetVersion, setProgress, invalidateScene, onPowerChange, approach,
}) {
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

  const initialSaving = initialPowerMode();
  let saving = initialSaving;
  const aoSize = initialSaving ? 512 : 1024;
  const aoEnabledInit = new URLSearchParams(window.location.search).get('ao') !== '0';

  // Kick off off-thread terrain + road geometry pipeline immediately so it runs
  // in parallel with WebGL context init and scene setup on the main thread.
  perfMark('cuhk:workerTerrain:start');
  const geoJob = startGeoWorker(terrainData, featuresData, assetVersion, setProgress, approach, aoSize);

  const wrap = document.getElementById('canvas-wrap');

  // --- Renderer ---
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
  let graded10m, displayGrid, terrainBufs = null, aoData = null, workerTimings = null;
  let workerRoadsPromise = null;
  if (geoJob) {
    try {
      const tRes = await geoJob.terrainPromise;
      graded10m = tRes.graded10m;
      displayGrid = tRes.displayGrid;
      terrainBufs = tRes.terrainBufs;
      aoData = tRes.aoData || null;
      workerTimings = { ...tRes.timings };
      workerRoadsPromise = geoJob.roadsPromise;
      perfMark('cuhk:workerTerrain:end');
      perfMeasure('cuhk:workerTerrain', 'cuhk:workerTerrain:start', 'cuhk:workerTerrain:end');
    } catch {
      workerRoadsPromise = null;
    }
  }
  if (!displayGrid) {
    setProgress(48, '建立山坡地形…');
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
    const basins = waterFeatures(featuresData);
    gradeWater(displayGrid, basins, featuresData.roads);
    gradeSportsTerraces(displayGrid, featuresData.pitches, featuresData.roads, (featuresData.buildings || []).filter((b) => b.campus), basins);
    perfMark('cuhk:bench:end');
    perfMeasure('cuhk:benchRoadCarriageways', 'cuhk:bench:start', 'cuhk:bench:end');
  }
  if (!aoData) {
    const tAo0 = performance.now();
    const campusBuildings = (featuresData.buildings || []).filter((b) => b.campus);
    aoData = bakeGroundAoField({
      terrainData,
      displayGrid,
      roads: featuresData.roads,
      campusBuildings,
      isOverpassSpan,
      size: aoSize,
    });
    if (!workerTimings) workerTimings = {};
    workerTimings.aoBakeMs = +(performance.now() - tAo0).toFixed(1);
  }

  const sampler10m = createTerrainSampler(graded10m);
  const sampler = createTerrainSampler(displayGrid);

  setProgress(62, '加入建築與地標…');
  perfMark('cuhk:buildTerrain:start');
  const water = createWater();
  const terrain = buildTerrain(displayGrid, graded10m, terrainBufs, water, {
    campusBuildings: (featuresData.buildings || []).filter((b) => b.campus),
    roads: featuresData.roads,
    basins: waterFeatures(featuresData),
  });
  terrain.setPowerSaving(saving);
  const ao = createAmbientOcclusion({
    aoData,
    heightTex: terrain.heightTex,
    contourSource: terrain.contourSource,
    terrainData,
    saving,
    initialEnabled: aoEnabledInit,
  });
  terrain.attachAO(ao.shared);
  scene.add(terrain.group);
  perfMark('cuhk:buildTerrain:end');
  perfMeasure('cuhk:buildTerrain', 'cuhk:buildTerrain:start', 'cuhk:buildTerrain:end');

  // Build landmarks & campus-only buildings on main thread IN PARALLEL while
  // geoWorker finishes Stage 2 (ground road buffers) off-thread!
  perfMark('cuhk:buildLandmarks:start');
  const landmarks = buildLandmarks(featuresData, sampler, water, ao);
  scene.add(landmarks.group);
  perfMark('cuhk:buildLandmarks:end');
  perfMeasure('cuhk:buildLandmarks', 'cuhk:buildLandmarks:start', 'cuhk:buildLandmarks:end');

  perfMark('cuhk:buildBuildings:start');
  const bldgs = buildBuildings(featuresData, sampler, 2.0, invalidateScene, ao);
  scene.add(bldgs.group);
  perfMark('cuhk:buildBuildings:end');
  perfMeasure('cuhk:buildBuildings', 'cuhk:buildBuildings:start', 'cuhk:buildBuildings:end');

  // --- Stage 2: Await off-thread road buffers & assemble RoadsGroup ---
  let prebuiltRoads = null;
  if (workerRoadsPromise) {
    perfMark('cuhk:workerRoadsWait:start');
    prebuiltRoads = await workerRoadsPromise;
    if (workerTimings && prebuiltRoads?.timings) Object.assign(workerTimings, prebuiltRoads.timings);
    perfMark('cuhk:workerRoadsWait:end');
    perfMeasure('cuhk:workerRoadsWait', 'cuhk:workerRoadsWait:start', 'cuhk:workerRoadsWait:end');
  }

  setProgress(86, '繪製校園地圖…');
  perfMark('cuhk:buildRoads:start');
  const roads = buildRoads(featuresData.roads, featuresData.campusOutline, sampler, prebuiltRoads, ao);
  scene.add(roads.group);
  perfMark('cuhk:buildRoads:end');
  perfMeasure('cuhk:buildRoads', 'cuhk:buildRoads:start', 'cuhk:buildRoads:end');

  perfMark('cuhk:buildTerraces:start');
  const terraces = buildTerraces({
    featuresData,
    sampler,
    bldgs,
    prebuilt: prebuiltRoads?.terraces || null,
    ao,
  });
  scene.add(terraces.group);
  perfMark('cuhk:buildTerraces:end');
  perfMeasure('cuhk:buildTerraces', 'cuhk:buildTerraces:start', 'cuhk:buildTerraces:end');

  const powerToggle = document.getElementById('power-save');
  powerToggle.checked = saving;
  powerToggle.addEventListener('change', () => {
    saving = powerToggle.checked;
    terrain.setPowerSaving(saving);
    ao.setPowerSaving(saving);
    onPowerChange();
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

  function publishMetrics() {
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

  return {
    scene, camera, renderer, hemiLight, sunLight, fillLight,
    terrain, roads, terraces, bldgs, landmarks, water, ao, sampler, featuresData, workerTimings, publishMetrics,
    get saving() { return saving; },
  };
}
