import * as THREE from 'three';
import { buildTerrain, createTerrainSampler, gradeRoadCorridors } from './terrain.js';
import { buildBuildings } from './buildings.js';
import { buildRoads } from './roads.js';
import { buildLandmarks, createZoneLabels, createDiningLabels } from './landmarks.js';
import { buildShuttleSystem } from './buses.js';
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
      fetch('./data/features.json'),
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
    central: '#9562e2', chung_chi: '#17bb79', new_asia: '#ff733c',
    united: '#3884f5', shaw: '#ffb21e', morningside: '#e950ba',
    sh_ho: '#fa465b', wu_yee_sun: '#00babe', lee_woo_sing: '#9dbb24',
    cw_chu: '#5654d9', area39: '#219dcf', east_station: '#6584ac',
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

  // --- Build World Layers ---
  const displayGrid = gradeRoadCorridors(terrainData, featuresData.roads);
  const sampler = createTerrainSampler(displayGrid);

  const terrain = buildTerrain(displayGrid);
  scene.add(terrain.group);

  const roads = buildRoads(featuresData.roads, featuresData.campusOutline, sampler);
  scene.add(roads.group);

  const landmarks = buildLandmarks(featuresData, sampler);
  scene.add(landmarks.group);

  const bldgs = buildBuildings(featuresData, sampler, Number(document.getElementById('exag-slider').max));
  scene.add(bldgs.group);

  let currentExag = 1.0;
  let followedBus = null;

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

  const shuttle = buildShuttleSystem(featuresData, sampler, stopLabelsLayer, (s) => {
    stopFollowBus();
    mapCtrl.flyTo({
      x: s.x,
      z: s.z,
      distance: mapCtrl.is3D() ? 240 : 420,
      durationMs: 700,
    });
  });
  scene.add(shuttle.group);
  shuttle.setViewHeight(window.innerHeight);

  // --- Navigation Helpers ---
  function stopFollowBus() {
    if (!followedBus) return;
    followedBus = null;
    ui.updateFollowHud(null);
  }

  function startFollowBus(busEntry) {
    if (!busEntry) return;
    followedBus = busEntry;
    ui.updateFollowHud(busEntry);
  }

  function focusBuilding(b) {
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
    onContoursToggle: (v) => terrain.setContoursVisible(v),
    onLabelsToggle: (v) => zoneLabels.setVisible(v),
    onDiningLabelsToggle: (v) => diningLabels.setVisible(v),
    onDiningOnlyToggle: (v) => bldgs.setDiningOnly(v),
    onFootpathsToggle: (v) => roads.setFootpathsVisible(v),
    onContextToggle: (v) => {
      bldgs.setContextVisible(v);
      renderer.shadowMap.needsUpdate = true;
    },
    onExaggerationChange: (exag) => {
      currentExag = exag;
      renderer.shadowMap.needsUpdate = true;
      mapCtrl.setExaggeration(exag);
      terrain.setExaggeration(exag);
      roads.setExaggeration(exag);
      landmarks.setExaggeration(exag);
      bldgs.setExaggeration(exag);
      shuttle.setExaggeration(exag);
      zoneLabels.setExaggeration(exag);
      diningLabels.setExaggeration(exag);
    },
    onZoneFilterChange: (zoneKey, shouldFly) => {
      bldgs.setZoneFilter(zoneKey);
      if (zoneKey && shouldFly) {
        focusZone(zoneKey);
      }
    },
    onSelectViewpoint: (lm) => {
      stopFollowBus();
      if (lm.key === 'overview') {
        mapCtrl.flyTo({
          x: 40,
          z: 40,
          distance: mapCtrl.is3D() ? 1420 : 2150,
          azimuth: mapCtrl.is3D() ? 0.45 : 0,
          durationMs: 820,
        });
        return;
      }
      const off = lm.camOffset || [240, 170, 240];
      const baseDist = Math.hypot(off[0], off[1], off[2]);
      mapCtrl.flyTo({
        x: lm.x,
        z: lm.z,
        distance: mapCtrl.is3D() ? baseDist : Math.max(520, baseDist * 1.45),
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
    onStopsToggle: (v) => shuttle.setStopsVisible(v),
    onBusPauseToggle: (paused) => shuttle.setPaused(paused),
    onBusSpeedChange: (speed) => shuttle.setSpeed(speed),
    onCategoryChange: (cat) => {
      stopFollowBus();
      shuttle.setCategory(cat);
    },
    onRouteSelect: (code, shouldFrame) => {
      shuttle.setActiveRoute(code);
      if (!code) {
        stopFollowBus();
      } else if (shouldFrame) {
        frameRoute(code);
      }
    },
    onFocusStop: (stopId) => {
      const s = shuttle.getStopById(stopId);
      if (!s) return;
      stopFollowBus();
      mapCtrl.flyTo({
        x: s.x,
        z: s.z,
        distance: mapCtrl.is3D() ? 240 : 420,
        durationMs: 700,
      });
    },
    onStartFollowRoute: (code) => {
      const bus = shuttle.getFirstBus(code);
      if (bus) startFollowBus(bus);
    },
    onStopFollowBus: () => stopFollowBus(),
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

    const bldgHits = raycaster.intersectObjects(bldgs.campusMeshes, false);
    if (bldgHits.length > 0) {
      return { kind: 'building', mesh: bldgHits[0].object };
    }
    return null;
  }

  renderer.domElement.addEventListener('pointermove', (e) => {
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
      bldgs.setSelected(null);
      ui.hideInspector();
      return;
    }

    if (hit.kind === 'bus') {
      ui.setDrawerTab('shuttle');
      ui.setActiveRoute(hit.entry.route.code, false);
      startFollowBus(hit.entry);
    } else if (hit.kind === 'stop') {
      stopFollowBus();
      mapCtrl.flyTo({
        x: hit.stop.x,
        z: hit.stop.z,
        distance: mapCtrl.is3D() ? 240 : 420,
        durationMs: 700,
      });
    } else {
      bldgs.setSelected(hit.mesh);
      ui.showInspector(hit.mesh.userData.building);
    }
  });

  // Expose debug handle
  window.__CUHK_MAP__ = {
    scene,
    camera,
    controller: mapCtrl,
    shuttle,
    featuresMeta: featuresData.meta,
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
  const badges = document.querySelectorAll('.zone-label, .dining-map-pill, .stop-map-label');
  const panels = document.querySelectorAll(
    '.sidebar-panel, .search-results, .inspector, .map-controls-dock, .viewpoints-bar, .follow-hud, .attribution'
  );
  const sizes = new Map();
  for (const el of badges) el.style.display = 'inline-flex';
  for (const el of badges) sizes.set(el, [el.offsetWidth, el.offsetHeight]);
  for (const el of badges) el.style.display = 'none';

  const occupied = [];
  function place(el, x, y) {
    const [w, h] = sizes.get(el);
    const left = x - w / 2 - 4, right = x + w / 2 + 4, top = y - h - 4, bottom = y + 4;
    const blocked = left < 0 || right > innerWidth || top < 0 || bottom > innerHeight ||
      occupied.some(r => left < r.right && right > r.left && top < r.bottom && bottom > r.top);
    el.style.display = blocked ? 'none' : 'inline-flex';
    if (blocked) return;
    occupied.push({ left, right, top, bottom });
    el.style.left = x + 'px';
    el.style.top = y + 'px';
  }

  const drawer = document.getElementById('drawer-body');
  const inspector = document.getElementById('inspector');
  const diningTab = document.getElementById('tab-dining');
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
    const rise = innerWidth <= 760 && innerHeight > 600 && !inspector.classList.contains('hidden')
      ? Math.max(0, Math.round((inspector.offsetHeight - 100) / 2)) : 0;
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

    shuttle.update(dt);

    if (followedBus) {
      mapCtrl.followVehicle(followedBus.worldPos, followedBus.forward, dt);
      ui.updateFollowHud(followedBus);
    } else {
      mapCtrl.update(now, dt);
    }

    const diningFocus = layoutMap();
    if (now - lastShadow >= 80 || renderer.shadowMap.needsUpdate) {
      renderer.shadowMap.needsUpdate = true;
      lastShadow = now;
    }
    renderer.render(scene, camera);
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

  requestAnimationFrame(animate);
}

boot();
