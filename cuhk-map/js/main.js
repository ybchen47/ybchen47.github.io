import * as THREE from 'three';
import { buildTerrain, createTerrainSampler, gradeRoadCorridors, upsampleTerrain, benchRoadCarriageways } from './terrain.js';
import { buildBuildings } from './buildings.js';
import { buildEastRail } from './eastRail.js';
import { createMtrLiveFeed } from './arrivals.js';
import { buildRoads } from './roads.js';
import { buildLandmarks, createZoneLabels, createDiningLabels } from './landmarks.js';
import { buildShuttleSystem } from './buses.js';
import { createDriverView } from './driverView.js';
import { AppleMapController } from './cameraController.js';
import { initUI, createHongKongOpenChecker } from './ui.js';

const loadingEl = document.getElementById('loading-screen');
const loadingStatus = document.getElementById('loading-status');
const loadingFill = document.getElementById('loading-fill');

function setProgress(pct, text) {
  loadingFill.style.width = `${pct}%`;
  loadingStatus.textContent = text;
}

async function boot() {
  try {
    setProgress(22, '正在讀取香港地政總署 5m 地形網格…');
    const [terrainRes, featuresRes] = await Promise.all([
      fetch('./data/terrain.json'),
      fetch('./data/features.json?v=atlas-17'),
    ]);

    if (!terrainRes.ok || !featuresRes.ok) {
      throw new Error('無法載入本地數據文件，請確認已透過 HTTP 伺服器開啟專案');
    }

    setProgress(52, '正在解析校園建築、路網與校巴路線…');
    const [terrainData, featuresData] = await Promise.all([
      terrainRes.json(),
      featuresRes.json(),
    ]);

    setProgress(78, '正在構建校園地形、道路與校巴系統…');
    startScene(terrainData, featuresData);

    setProgress(100, '完成！');
    setTimeout(() => {
      loadingEl.classList.add('fade-out');
      setTimeout(() => loadingEl.remove(), 500);
    }, 180);
  } catch (err) {
    console.error(err);
    loadingStatus.textContent = `載入失敗：${err.message}`;
    loadingFill.style.background = '#c0392b';
  }
}

function startScene(terrainData, featuresData) {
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

  const wrap = document.getElementById('canvas-wrap');
  const stopLabelsLayer = document.getElementById('stop-labels-layer');
  const diningLabelsLayer = document.getElementById('dining-labels-layer');
  const labelsLayer = document.getElementById('labels-layer');

  // --- Renderer ---
  const renderer = new THREE.WebGLRenderer({
    antialias: true,
    powerPreference: 'high-performance',
  });
  renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, 2));
  renderer.setSize(window.innerWidth, window.innerHeight);
  renderer.shadowMap.enabled = true;
  // The light and campus are fixed while navigating. Only the small bus
  // shadows move, so refresh those less frequently than the camera.
  renderer.shadowMap.autoUpdate = false;
  renderer.shadowMap.needsUpdate = true;
  renderer.shadowMap.type = THREE.PCFSoftShadowMap;
  renderer.toneMapping = THREE.ACESFilmicToneMapping;
  renderer.toneMappingExposure = 1.04;
  wrap.appendChild(renderer.domElement);

  // --- Scene & Atmospheric Mist ---
  const scene = new THREE.Scene();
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
  sunLight.castShadow = true;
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

  // --- Build World Layers (gradeRoadCorridors 16m -> upsampleTerrain 5m -> benchRoadCarriageways -> sampler / terrain / roads / buildings / shuttle) ---
  const tBuildStart = performance.now();
  const graded10m = gradeRoadCorridors(terrainData, featuresData.roads, 16.0, 4.0);
  const tGradeEnd = performance.now();
  const upsampled5m = upsampleTerrain(graded10m, 2);
  const tUpsampleEnd = performance.now();
  const displayGrid = benchRoadCarriageways(upsampled5m, terrainData, featuresData.roads, featuresData.buildings);
  const tBenchEnd = performance.now();
  const sampler10m = createTerrainSampler(graded10m);
  const sampler = createTerrainSampler(displayGrid);

  const terrain = buildTerrain(displayGrid, graded10m);
  scene.add(terrain.group);

  const roads = buildRoads(featuresData.roads, featuresData.campusOutline, sampler);
  scene.add(roads.group);
  const rail = buildEastRail(featuresData.roads.rail, sampler);
  scene.add(rail.group);
  const mtrLiveFeed = createMtrLiveFeed((feed) => {
    rail.setLiveSchedule(feed);
    if (ui && ui.updateLiveStatus) ui.updateLiveStatus(feed);
  });
  const railMarker = document.getElementById('rail-marker');
  const railProjection = new THREE.Vector3();
  railMarker.addEventListener('click', focusRail);
  function focusRail() {
    if (driverView.isActive()) return;
    stopFollowBus();
    bldgs.setSelected(null);
    bldgs.setHovered(null);
    ui.showRail();
    // Look across the station from campus, clear of the hospital roof.
    mapCtrl.flyTo({
      x: rail.station.x, z: rail.station.z, distance: 245,
      azimuth: -2.10, pitchRad: Math.PI * .27, durationMs: 800,
    });
  }

  const landmarks = buildLandmarks(featuresData, sampler);
  scene.add(landmarks.group);

  const bldgs = buildBuildings(featuresData, sampler, Number(document.getElementById('exag-slider').max));
  scene.add(bldgs.group);

  let currentExag = 1.0;
  let followedBus = null;
  let labelsSuppressed = false;
  let userLabelsPref = { zone: true, dining: true, busStops: true, miniStops: true };

  function applyExaggeration(exag) {
    currentExag = exag;
    renderer.shadowMap.needsUpdate = true;
    mapCtrl.setExaggeration(exag);
    terrain.setExaggeration(exag);
    roads.setExaggeration(exag);
    rail.setExaggeration(exag);
    landmarks.setExaggeration(exag);
    bldgs.setExaggeration(exag);
    shuttle.setExaggeration(exag);
    zoneLabels.setExaggeration(exag);
    diningLabels.setExaggeration(exag);
    if (ui) ui.syncExaggerationUI(exag);
  }

  function setLabelsSuppressed(suppressed) {
    labelsSuppressed = Boolean(suppressed);
    if (labelsSuppressed) {
      zoneLabels.setVisible(false);
      diningLabels.setVisible(false);
      stopLabelsLayer.style.display = 'none';
      if (ui) ui.hideTooltip();
    } else {
      zoneLabels.setVisible(userLabelsPref.zone);
      diningLabels.setVisible(userLabelsPref.dining);
      shuttle.setStopsVisible(userLabelsPref.busStops, userLabelsPref.miniStops);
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
    onChange: (state) => {
      if (ui) ui.updateCameraControls(state);
    },
  });

  function focusStop(stop) {
    if (!stop) return;
    stopFollowBus();
    bldgs.setSelected(null);
    bldgs.setHovered(null);
    ui.showStop(stop);
    mapCtrl.flyTo({
      x: stop.x, z: stop.z,
      distance: mapCtrl.is3D() ? 120 : 285,
      durationMs: 700,
    });
  }
  const shuttle = buildShuttleSystem(featuresData, sampler, stopLabelsLayer, focusStop);
  scene.add(shuttle.group);
  shuttle.setViewHeight(window.innerHeight);

  // --- Navigation Helpers ---
  function stopFollowBus() {
    if (driverView && driverView.isActive()) {
      driverView.exit(false);
    }
    if (!followedBus) return;
    followedBus = null;
    ui.updateFollowHud(null);
  }

  function startFollowBus(busEntry) {
    if (!busEntry) return;
    ui.hideStop();
    followedBus = busEntry;
    ui.updateFollowHud(busEntry);
  }

  var driverView = createDriverView({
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
    onHudUpdate: (busEntry) => {
      if (ui) ui.updateDriverHud(busEntry, shuttle.getSpeedMul(), shuttle.isPaused());
    },
    onModeChange: (active, busEntry) => {
      if (!active) {
        lastShift = undefined;
        lastRise = undefined;
      }
      if (ui) {
        ui.setDriverMode(active);
        if (active && busEntry) {
          ui.updateDriverHud(busEntry, shuttle.getSpeedMul(), shuttle.isPaused());
        } else if (!active && followedBus) {
          ui.updateFollowHud(followedBus);
        }
      }
    },
  });

  window.addEventListener('keydown', (e) => {
    if (e.key === 'Escape' && driverView.isActive()) {
      driverView.exit(false);
    }
  });

  function focusBuilding(b) {
    ui.hideStop();
    stopFollowBus();
    const dist = mapCtrl.is3D()
      ? Math.max(220, Math.min(380, Math.sqrt(b.area) * 5.2 + b.h * 3.5))
      : Math.max(360, Math.min(620, Math.sqrt(b.area) * 8.0));
    mapCtrl.flyTo({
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
    mapCtrl.flyTo({
      x: anchor[0],
      z: anchor[2],
      distance: mapCtrl.is3D() ? 420 : 680,
      durationMs: 800,
    });
  }

  function frameRoute(code) {
    bldgs.setHovered(null);
    ui.hideTooltip();
    stopFollowBus();
    const b = shuttle.getRouteBounds(code);
    if (!b) return;
    // Fit the actual route in camera space. The end nearest the eye
    // needs extra room at high pitch, especially on an exaggerated slope.
    const { azimuth, pitch } = mapCtrl.target;
    const rotation = new THREE.Quaternion().setFromEuler(
      new THREE.Euler(pitch - Math.PI / 2, azimuth, 0, 'YXZ')
    ).invert();
    const side = innerWidth > 760 ? document.getElementById('control-drawer').offsetWidth + 96 : 36;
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
    mapCtrl.flyTo({
      x: b.cx,
      z: b.cz,
      distance: dist,
      durationMs: 820,
    });
  }

  // --- 3D Projected Zone & Dining Labels ---
  const isRestaurantOpen = createHongKongOpenChecker(featuresData.holidays);

  const zoneLabels = createZoneLabels(featuresData, labelsLayer, (zoneKey) => {
    ui.setDrawerTab('campus');
    ui.setActiveZone(zoneKey, true);
  });

  const diningLabels = createDiningLabels(
    featuresData,
    diningLabelsLayer,
    isRestaurantOpen,
    bldgs.roofHeight,
    (b) => {
      bldgs.setSelected(b.id);
      ui.showInspector(b);
      focusBuilding(b);
    }
  );

  // --- UI Wiring ---
  var ui = initUI(featuresData, {
    onFocusRail: focusRail,
    onContoursToggle: (v) => terrain.setContoursVisible(v),
    onLabelsToggle: (v) => {
      userLabelsPref.zone = v;
      if (!labelsSuppressed) zoneLabels.setVisible(v);
    },
    onDiningLabelsToggle: (v) => {
      userLabelsPref.dining = v;
      if (!labelsSuppressed) diningLabels.setVisible(v);
    },
    onDiningOnlyToggle: (v) => bldgs.setDiningOnly(v),
    onFootpathsToggle: (v) => roads.setFootpathsVisible(v),
    onContextToggle: (v) => {
      bldgs.setContextVisible(v);
      renderer.shadowMap.needsUpdate = true;
    },
    onExaggerationChange: (exag) => applyExaggeration(exag),
    onZoneFilterChange: (zoneKey, shouldFly) => {
      bldgs.setZoneFilter(zoneKey);
      if (zoneKey && shouldFly) {
        focusZone(zoneKey);
      }
    },
    onOverview: () => {
      ui.hideStop();
      stopFollowBus();
      mapCtrl.flyTo({
        x: 40,
        z: 40,
        distance: mapCtrl.is3D() ? 1420 : 2150,
        azimuth: mapCtrl.is3D() ? 0.45 : 0,
        durationMs: 820,
      });
    },
    onFocusBuilding: (b) => focusBuilding(b),
    onClearSelection: () => bldgs.setSelected(null),
    onSearchSelectBuilding: (b) => {
      bldgs.setZoneFilter(null);
      bldgs.setSelected(b.id);
      ui.showInspector(b);
      focusBuilding(b);
    },
    onSelectRestaurantBuilding: (b, openInspector) => {
      bldgs.setSelected(b.id);
      focusBuilding(b);
      if (openInspector) {
        ui.showInspector(b);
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
      mapCtrl.zoomByFactor(1.33);
    },
    // Shuttle Bus & Paid Minibus callbacks
    onShuttleToggle: (v) => {
      shuttle.setVisible(v);
      if (!v) stopFollowBus();
    },
    onStopsToggle: (bus, mini) => {
      userLabelsPref.busStops = bus;
      userLabelsPref.miniStops = mini;
      if (!labelsSuppressed) shuttle.setStopsVisible(bus, mini);
    },
    onBusPauseToggle: (paused) => shuttle.setPaused(paused),
    onBusSpeedChange: (speed) => shuttle.setSpeed(speed),
    onLiveModeToggle: (enabled) => {
      shuttle.setLiveMode(enabled);
      rail.setLiveMode(enabled);
      mtrLiveFeed.setEnabled(enabled);
      if (enabled && followedBus && !followedBus.liveActive) {
        stopFollowBus();
      }
    },
    onCategoryChange: (cat) => {
      stopFollowBus();
      shuttle.setCategory(cat);
    },
    onRouteSelect: (code, shouldFrame) => {
      ui.hideStop();
      shuttle.setActiveRoute(code);
      if (!code) {
        stopFollowBus();
      } else if (shouldFrame) {
        frameRoute(code);
      }
    },
    onFocusStop: (id) => focusStop(shuttle.getStopById(id)),
    getStopLiveEtas: (id) => shuttle.getStopLiveEtas(id),
    onStartFollowRoute: (code) => {
      const bus = shuttle.getFirstBus(code);
      if (bus) startFollowBus(bus);
    },
    onStopFollowBus: () => stopFollowBus(),
    onEnterDriverView: () => {
      if (followedBus) driverView.enter(followedBus);
    },
    onExitDriverView: () => {
      driverView.exit(false);
    },
  }, isRestaurantOpen);

  // Sync initial 2D UI state
  ui.updateCameraControls({
    is3D: mapCtrl.is3D(),
    pitchDeg: mapCtrl.getTargetPitchDeg(),
    azimuth: mapCtrl.getAzimuth(),
  });

  // --- Raycasting: Hover & Click Picking (Buses -> Stops -> Campus Buildings) ---
  const raycaster = new THREE.Raycaster();
  const pointer = new THREE.Vector2();
  let pointerDownPos = null;

  function pickInteractive(clientX, clientY) {
    const rect = renderer.domElement.getBoundingClientRect();
    pointer.x = ((clientX - rect.left) / rect.width) * 2 - 1;
    pointer.y = -((clientY - rect.top) / rect.height) * 2 + 1;
    raycaster.setFromCamera(pointer, camera);

    if (shuttle.group.visible) {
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

    const railHit = raycaster.intersectObject(rail.stationTarget, false)[0];
    const bldgHits = raycaster.intersectObjects(bldgs.campusMeshes, false);
    if (railHit && (!bldgHits.length || railHit.distance < bldgHits[0].distance)) {
      return { kind: 'rail' };
    }
    if (bldgHits.length > 0) {
      return { kind: 'building', mesh: bldgHits[0].object };
    }
    return null;
  }

  renderer.domElement.addEventListener('pointermove', (e) => {
    if (driverView.isActive()) {
      ui.hideTooltip();
      renderer.domElement.style.cursor = e.buttons !== 0 ? 'grabbing' : 'grab';
      return;
    }
    if (e.buttons !== 0) {
      ui.hideTooltip();
      renderer.domElement.style.cursor = 'grabbing';
      return;
    }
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
  });

  renderer.domElement.addEventListener('pointerleave', () => {
    bldgs.setHovered(null);
    ui.hideTooltip();
  });

  const stage = document.getElementById('map-stage');
  stage.addEventListener('pointerdown', (e) => {
    // A second finger invalidates the pending tap, including when it
    // lands on a label. Lifting it must not select a building or a bus.
    pointerDownPos = e.target === renderer.domElement && e.isPrimary && e.button === 0
      ? { x: e.clientX, y: e.clientY, id: e.pointerId } : null;
  });
  stage.addEventListener('pointercancel', () => { pointerDownPos = null; });

  renderer.domElement.addEventListener('pointerup', (e) => {
    if (e.button !== 0 || pointerDownPos?.id !== e.pointerId) return;
    const dist = Math.hypot(e.clientX - pointerDownPos.x, e.clientY - pointerDownPos.y);
    pointerDownPos = null;
    if (dist > 5) return;

    const hit = pickInteractive(e.clientX, e.clientY);
    if (!hit) {
      if (driverView.isActive()) return;
      bldgs.setSelected(null);
      ui.hideInspector();
      ui.hideStop();
      return;
    }

    if (hit.kind === 'bus') {
      if (driverView.isActive() && hit.entry !== driverView.getActiveBus()) {
        driverView.exit(false);
      }
      ui.setDrawerTab('shuttle');
      ui.setActiveRoute(hit.entry.route.code, false);
      startFollowBus(hit.entry);
    } else if (hit.kind === 'stop') {
      if (driverView.isActive()) return;
      focusStop(hit.stop);
    } else if (hit.kind === 'rail') {
      focusRail();
    } else {
      if (driverView.isActive()) {
        stopFollowBus();
      }
      bldgs.setSelected(hit.mesh);
      ui.showInspector(hit.mesh.userData.building);
    }
  });

  // Expose debug handle & verification metrics
  window.__CUHK_MAP__ = {
    scene,
    camera,
    controller: mapCtrl,
    shuttle,
    driverView,
    featuresMeta: featuresData.meta,
  };
  window.__cuhkMetrics = {
    gradeMs: +(tGradeEnd - tBuildStart).toFixed(1),
    upsampleMs: +(tUpsampleEnd - tGradeEnd).toFixed(1),
    benchMs: +(tBenchEnd - tUpsampleEnd).toFixed(1),
    totalBuildMs: +(performance.now() - tBuildStart).toFixed(1),
    terrain10mVertices: terrainData.cols * terrainData.rows,
    terrain5mVertices: displayGrid.cols * displayGrid.rows,
    verifyOriginalNodes() {
      const s5Raw = createTerrainSampler(upsampled5m);
      let maxDiff = 0;
      const { cols, rows, step, xMin, zMin } = graded10m;
      for (let r = 0; r < rows; r++) {
        const z = zMin + r * step;
        for (let c = 0; c < cols; c++) {
          const x = xMin + c * step;
          const d = Math.abs(s5Raw.sampleRaw(x, z) - sampler10m.sampleRaw(x, z));
          if (d > maxDiff) maxDiff = d;
        }
      }
      return { checkedNodes: cols * rows, maxDiff };
    },
  };

  // --- Resize Handling ---
  window.addEventListener('resize', () => {
    lastShift = undefined;
    shuttle.setViewHeight(window.innerHeight);
    camera.aspect = window.innerWidth / window.innerHeight;
    camera.updateProjectionMatrix();
    renderer.setSize(window.innerWidth, window.innerHeight);
  });

  // All projected labels share screen space. Measure once after insertion
  // and reserve the current panel bounds before placing any map badges.
  const badges = document.querySelectorAll('#rail-marker, .zone-label, .dining-map-pill, .stop-map-label');
  const panels = document.querySelectorAll(
    '.sidebar-panel, .search-results, .inspector, .rail-board, .stop-detail, .map-controls-dock, .follow-hud, .attribution'
  );
  const sizes = new Map();
  for (const el of badges) el.style.display = 'inline-flex';
  for (const el of badges) sizes.set(el, [el.offsetWidth, el.offsetHeight]);
  for (const el of badges) el.style.display = 'none';

  const occupied = [];
  function place(el, x, y, size = sizes.get(el)) {
    const [w, h] = size;
    const left = x - w / 2 - 4, right = x + w / 2 + 4, top = y - h - 4, bottom = y + 4;
    const blocked = left < 0 || right > innerWidth || top < 0 || bottom > innerHeight ||
      occupied.some(r => left < r.right && right > r.left && top < r.bottom && bottom > r.top);
    el.style.display = blocked ? 'none' : 'inline-flex';
    if (blocked) return false;
    occupied.push({ left, right, top, bottom });
    el.style.left = x + 'px';
    el.style.top = y + 'px';
    return true;
  }

  const drawer = document.getElementById('drawer-body');
  const inspector = document.getElementById('inspector');
  const diningTab = document.getElementById('tab-dining');
  const railBoard = document.querySelector('.rail-board');
  let lastShift, lastRise;
  function layoutMap() {
    occupied.length = 0;
    for (const panel of panels) {
      const rect = panel.getBoundingClientRect();
      if (rect.width && rect.height) occupied.push(rect);
    }
    const expanded = !drawer.classList.contains('collapsed');
    const shift = expanded && innerWidth > 760 && inspector.classList.contains('hidden')
      ? Math.round((occupied[0].right - 60) / 2) : 0;
    const sheet = railBoard.classList.contains('hidden') ? inspector : railBoard;
    const rise = innerWidth <= 760 && innerHeight > 520 && !sheet.classList.contains('hidden')
      ? Math.max(0, Math.round((sheet.offsetHeight - 100) / 2)) : 0;
    if (shift !== lastShift || rise !== lastRise) {
      camera.setViewOffset(innerWidth, innerHeight, -shift, rise, innerWidth, innerHeight);
      lastRise = rise;
      lastShift = shift;
    }
    return expanded && !diningTab.classList.contains('hidden');
  }

  // --- Render Loop ---
  let lastTime = performance.now(), lastShadow = 0;

  function animate(now) {
    requestAnimationFrame(animate);
    const dt = (now - lastTime) * 0.001;
    lastTime = now;

    rail.update(dt);
    shuttle.update(dt);

    if (driverView.isActive()) {
      driverView.update(dt);
      shuttle.orientSigns(camera, true);
      renderer.render(scene, camera);
      return;
    }

    if (followedBus) {
      mapCtrl.followVehicle(followedBus.worldPos, followedBus.forward, dt);
      ui.updateFollowHud(followedBus);
    } else {
      mapCtrl.update(now, dt);
    }

    const diningFocus = layoutMap();
    shuttle.orientSigns(camera);
    if (now - lastShadow >= 80 || renderer.shadowMap.needsUpdate) {
      renderer.shadowMap.needsUpdate = true;
      lastShadow = now;
    }
    renderer.render(scene, camera);
    if (!labelsSuppressed) {
      railProjection.copy(rail.station).project(camera);
      if (Math.abs(railProjection.z) < 1 && Math.abs(railProjection.x) < 1) {
        const x = (1 + railProjection.x) * innerWidth / 2;
        const y = (1 - railProjection.y) * innerHeight / 2 - 6;
        // On narrow screens the zoom dock can cover the station at overview.
        const offset = !place(railMarker, x, y) && x > innerWidth - 110;
        if (offset) place(railMarker, x - 76, y);
        railMarker.classList.toggle('offset', offset);
      } else railMarker.style.display = 'none';
      if (diningFocus) diningLabels.update(camera, innerWidth, innerHeight, place, true);
      const routeFocus = shuttle.hasSelection();
      if (routeFocus) shuttle.updateStopLabels(camera, innerWidth, innerHeight, place);
      zoneLabels.update(camera, innerWidth, innerHeight, place);
      if (!routeFocus) shuttle.updateStopLabels(camera, innerWidth, innerHeight, place);
      if (!diningFocus) diningLabels.update(camera, innerWidth, innerHeight, place, false);
      ui.updateCameraControls({
        is3D: mapCtrl.is3D(),
        pitchDeg: mapCtrl.getPitchDeg(),
        azimuth: mapCtrl.getAzimuth(),
      });
    }
  }

  requestAnimationFrame(animate);
}

boot();
