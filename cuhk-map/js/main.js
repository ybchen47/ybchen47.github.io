import { bindExperiences } from './experiences.js';
import * as THREE from 'three';
import { createZoneLabels, createDiningLabels, createSportsLabels } from './landmarks.js';
import { AppleMapController } from './cameraController.js';
import { initUI, createHongKongOpenChecker } from './ui/index.js';
import { setProgress, showStartupError, dismissSplash, revealMap, revealLayer } from './ui/startup.js';
import { prepareOpening } from './openingFlight.js';
import { buildCampusScene } from './campusScene.js';
import { perfMark, perfMeasure, reportPerfSummary } from './mapPerformance.js';
import { bindMapPicking } from './mapPicking.js';
import { createMapLayout } from './mapLayout.js';
import { createRenderLoop } from './renderLoop.js';
import { createLightingController } from './lightingController.js';
import { createLocationUI } from './locationUI.js';
import { createRouteController } from './routeController.js';

const ASSET_VER = new URL(import.meta.url).searchParams.get('v') || '0.10.33';
const DEBUG_MODE = new URLSearchParams(window.location.search).get('debug') === '1';
const DEBUG_NOW_PARAM = DEBUG_MODE ? new URLSearchParams(window.location.search).get('now') : null;
if (DEBUG_NOW_PARAM) {
  const m = /^(\d{4})-(\d{2})-(\d{2})[T ](\d{2}):(\d{2})(?::(\d{2}))?/.exec(DEBUG_NOW_PARAM.trim());
  if (m) {
    window.__CUHK_DEBUG_NOW_MS = Date.UTC(Number(m[1]), Number(m[2]) - 1, Number(m[3]), Number(m[4]) - 8, Number(m[5]), Number(m[6] || 0));
  }
}

function scheduleIdle(fn, timeout = 300) {
  if (typeof requestIdleCallback === 'function') {
    requestIdleCallback(() => fn(), { timeout });
  } else {
    setTimeout(fn, 24);
  }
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

async function boot() {
  try {
    perfMark('cuhk:boot:start');
    setProgress(10, '載入校園資料…');
    const startOpening = prepareOpening(ASSET_VER);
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

    setProgress(34, '整理校園資料…');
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

    await startScene(terrainData, featuresData, startOpening);
  } catch (err) {
    console.error(err);
    showStartupError(err);
  }
}

async function startScene(terrainData, featuresData, startOpening) {
  const loop = createRenderLoop();
  const { invalidateScene, invalidateLayout, invalidateLayers } = loop;
  const campus = await buildCampusScene({
    terrainData, featuresData, assetVersion: ASSET_VER, setProgress, invalidateScene, approach: Boolean(startOpening),
    onPowerChange: loop.resetFrameTime,
  });
  const { scene, camera, renderer, sunLight, terrain, roads, bldgs, landmarks, sampler } = campus;
  const stopLabelsLayer = document.getElementById('stop-labels-layer');
  const diningLabelsLayer = document.getElementById('dining-labels-layer');
  const sportsLabelsLayer = document.getElementById('sports-labels-layer');
  const labelsLayer = document.getElementById('labels-layer');

  // --- Deferred & On-Demand Subsystem State ---
  let ui;
  let currentExag = 1.0;
  let followedBus = null;
  let labelsSuppressed = false;
  const userLabelsPref = { zone: true, dining: true, sports: true, busStops: true, miniStops: true };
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
  let lastMtrFeedData = null;
  let transitNeedsMtr = false;
  let shuttle = null;
  let shuttlePromise = null;
  let shuttleDataPromise = null;
  let diningLabels = null;
  let sportsLabels = null;
  let sportsDataCache = null;
  let sportsDataPromise = null;
  let sportsPanel = null;
  let sportsPanelPromise = null;
  let driverView = null;
  let driverViewPromise = null;

  // Read deferred layers at event or frame time, after their imports have settled.
  const layers = {
    get shuttle() { return shuttle; },
    get rail() { return rail; },
    get driverView() { return driverView; },
    get followedBus() { return followedBus; },
    get locate() { return locationUI.controller; },
    get walkRouting() { return routes.walking; },
    get diningLabels() { return diningLabels; },
    get sportsLabels() { return sportsLabels; },
    get labelsSuppressed() { return labelsSuppressed; },
    get exaggeration() { return currentExag; },
  };

  const railStationPos = computeRailStationAnchor(featuresData.roads.rail, sampler);
  const railMarker = document.getElementById('rail-marker');
  const transitRailBadge = document.getElementById('transit-rail-badge');

  function syncMtrFeedPolling() {
    const want = Boolean(shuttlePref.liveMode || transitNeedsMtr);
    if (want) {
      ensureMtrLiveFeed().then((feed) => feed.setEnabled(true)).catch(() => {});
    } else {
      mtrLiveFeed?.setEnabled(false);
    }
  }

  function ensureEastRail() {
    if (rail) return Promise.resolve(rail);
    if (!eastRailPromise) {
      eastRailPromise = import('./eastRail.js').then(({ buildEastRail }) => {
        perfMark('cuhk:lazyEastRail:start');
        rail = buildEastRail(featuresData.roads.rail, sampler);
        rail.setExaggeration(currentExag);
        rail.setLiveMode(shuttlePref.liveMode);
        if (lastMtrFeedData) rail.setLiveSchedule(lastMtrFeedData);
        rail.setNightFactor(lighting.current.nightFactor);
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
          lastMtrFeedData = feed;
          rail?.setLiveSchedule(feed);
          ui?.updateLiveStatus(feed);
          routes.transitPanel?.onMtrFeedUpdated(feed);
        });
        return mtrLiveFeed;
      });
    }
    return mtrFeedPromise;
  }

  function focusRail() {
    if (driverView?.isActive()) return;
    stopFollowBus();
    layers.locate?.onUserManualInteract();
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
  transitRailBadge?.addEventListener('click', focusRail);

  function applyExaggeration(exag) {
    invalidateLayers();
    currentExag = exag;
    lighting.requestShadowUpdate();
    mapCtrl.setExaggeration(exag);
    terrain.setExaggeration(exag);
    campus.ao?.setExaggeration(exag);
    roads.setExaggeration(exag);
    campus.terraces?.setExaggeration(exag);
    railStationPos.y = sampler.sampleRaw(railStationPos.x, railStationPos.z) * exag + 6;
    rail?.setExaggeration(exag);
    landmarks.setExaggeration(exag);
    bldgs.setExaggeration(exag);
    shuttle?.setExaggeration(exag);
    lighting.setExaggeration(exag);
    layers.locate?.setExaggeration(exag);
    routes.walking?.renderer.setExaggeration(exag);
    zoneLabels.setExaggeration(exag);
    diningLabels?.setExaggeration(exag);
    sportsLabels?.setExaggeration(exag);
    if (ui) ui.syncExaggerationUI(exag);
  }

  function setLabelsSuppressed(suppressed) {
    invalidateLayers();
    invalidateLayout();
    labelsSuppressed = Boolean(suppressed);
    if (labelsSuppressed) {
      zoneLabels.setVisible(false);
      diningLabels?.setVisible(false);
      sportsLabels?.setVisible(false);
      stopLabelsLayer.style.display = 'none';
      transitRailBadge?.classList.add('hidden');
      if (ui) ui.hideTooltip();
    } else {
      zoneLabels.setVisible(userLabelsPref.zone);
      diningLabels?.setVisible(userLabelsPref.dining);
      sportsLabels?.setVisible(userLabelsPref.sports);
      shuttle?.setStopsVisible(userLabelsPref.busStops, userLabelsPref.miniStops);
    }
  }

  // --- Apple Maps Style Camera Controller (Default: 2D Top-Down) ---
  const mapCtrl = new AppleMapController(camera, renderer.domElement, sampler, {
    cameraFloor: bldgs.cameraFloor,
    pickAnchor(raycaster) {
      const hits = bldgs.pickBuildings(raycaster);
      const context = bldgs.group.getObjectByName('ContextBuildings');
      if (context?.visible) raycaster.intersectObject(context, false, hits);
      raycaster.intersectObject(terrain.terrainMesh, false, hits);
      hits.sort((a, b) => a.distance - b.distance);
      return hits[0]?.point;
    },
    onUserInteract: () => {
      loop.takeOverOpening();
      bldgs.setHovered(null);
      ui?.hideTooltip();
      if (followedBus) stopFollowBus();
      layers.locate?.onUserManualInteract();
    },
  });

  function focusStop(stop) {
    if (!stop) return;
    stopFollowBus();
    layers.locate?.onUserManualInteract();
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
  function flyTo(options) {
    layout.releaseOffset();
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
    layers.locate?.onUserManualInteract();
    layout.releaseOffset();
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
          getLightingState: () => lighting.current,
          onRestoreLighting: () => lighting.restore(),
          onHudUpdate: (busEntry) => {
            if (ui && shuttle) ui.updateDriverHud(busEntry, shuttle.getSpeedMul(), shuttle.isPaused());
          },
          onModeChange: (active, busEntry) => {
            if (!active) layout.resetOffset();
            routes.walking?.renderer.setVisible(!active);
            layers.locate?.setSuppressed(active);
            if (active) locationUI.hideLocateCard();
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
    layers.locate?.onUserManualInteract();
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
    layers.locate?.onUserManualInteract();
    const anchor = featuresData.zoneAnchors[zoneKey];
    if (!anchor) return;
    flyTo({
      x: anchor[0],
      z: anchor[2],
      distance: mapCtrl.is3D() ? 420 : 680,
      durationMs: 800,
    });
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

  function focusFacility(fac, bldg) {
    ui.hideStop();
    stopFollowBus();
    layers.locate?.onUserManualInteract();
    const hasCustomPos = fac && Number.isFinite(fac.x) && Number.isFinite(fac.z);
    const farFromBldg = hasCustomPos && bldg && Math.hypot(fac.x - bldg.cx, fac.z - bldg.cz) > 15;
    if (bldg && !farFromBldg) {
      bldgs.setSelected(bldg.id);
      focusBuilding(bldg);
    } else if (hasCustomPos) {
      bldgs.setSelected(bldg ? bldg.id : null);
      flyTo({
        x: fac.x,
        y: sampler.sample(fac.x, fac.z, currentExag) + 8,
        z: fac.z,
        distance: mapCtrl.is3D() ? 270 : 420,
        durationMs: 750,
      });
    }
  }

  function routeToFacility(fac, bldg) {
    if (!fac) return;
    ui.setDrawerTab('route');
    ensureRouting().then((rt) => {
      if (!rt) return;
      if (bldg) rt.panel.setToBuilding(bldg);
      else rt.panel.setToPoint(fac.x, fac.z, fac.name);
    });
  }

  function ensureSportsData() {
    if (sportsDataCache) return Promise.resolve(sportsDataCache);
    if (!sportsDataPromise) {
      sportsDataPromise = fetch(`./data/sports.json?v=${encodeURIComponent(ASSET_VER)}`)
        .then((r) => {
          if (!r.ok) throw new Error('sports.json load failed');
          return r.json();
        })
        .then((data) => {
          sportsDataCache = data;
          ui.hydrateSports(data);
          const campusById = new Map((featuresData.buildings || []).filter((b) => b.campus).map((b) => [b.id, b]));
          if (!sportsLabels && sportsLabelsLayer) {
            sportsLabels = createSportsLabels(
              data.facilities || [],
              campusById,
              sampler,
              sportsLabelsLayer,
              isRestaurantOpen,
              bldgs.roofHeight,
              (fac, bldg) => {
                ui.setDrawerTab('sports');
                ensureSportsPanel().then((sp) => sp?.openDetail(fac, true));
                if (!sportsPanel) focusFacility(fac, bldg);
              }
            );
            layout.measureBadgeElements(sportsLabelsLayer.querySelectorAll('.sports-map-pill'));
            sportsLabels.setExaggeration(currentExag);
            sportsLabels.setVisible(!labelsSuppressed && userLabelsPref.sports);
            revealLayer(sportsLabelsLayer);
          }
          ui.setLayerLoading('sports', false);
          invalidateLayers();
          return data;
        })
        .catch((err) => {
          console.error('Sports data load error:', err);
          ui.setLayerLoading('sports', false);
          sportsDataPromise = null;
          return null;
        });
    }
    return sportsDataPromise;
  }

  function ensureSportsPanel() {
    if (sportsPanel) return Promise.resolve(sportsPanel);
    if (!sportsPanelPromise) {
      sportsPanelPromise = Promise.all([ensureSportsData(), import('./ui/sportsPanel.js')])
        .then(([data, { initSportsPanel }]) => {
          if (!data) return null;
          const campusBuildings = (featuresData.buildings || []).filter((b) => b.campus);
          const sportBldgIds = new Set((data.facilities || []).map((f) => f.buildingId).filter(Boolean));
          sportsPanel = initSportsPanel({
            doc: document,
            sportsData: data,
            campusBuildings,
            checkOpen: isRestaurantOpen,
            sidebarScroll: document.getElementById('sidebar-scroll'),
            onFocusFacility: (fac, bldg) => {
              invalidateLayers();
              ui.hideInspector();
              focusFacility(fac, bldg);
            },
            onRouteToFacility: (fac, bldg) => routeToFacility(fac, bldg),
            onOpenBuildingInspector: (bldg) => {
              invalidateLayers();
              bldgs.setSelected(bldg.id);
              ui.showInspector(bldg);
              focusBuilding(bldg);
            },
            onToggleSportsHighlight: (on) => {
              invalidateLayers();
              bldgs.setSportsOnly(on, sportBldgIds);
            },
          });
          return sportsPanel;
        })
        .catch((err) => {
          console.error('Sports panel load error:', err);
          sportsPanelPromise = null;
          return null;
        });
    }
    return sportsPanelPromise;
  }

  function refreshDiningHours() {
    if (document.hidden) return;
    if (diningLabels?.refreshHours()) loop.invalidateLabels();
    if (sportsLabels?.refreshHours()) loop.invalidateLabels();
    sportsPanel?.refresh();
  }
  setInterval(refreshDiningHours, 60000);
  document.addEventListener('visibilitychange', refreshDiningHours);

  // The route planner and the animated shuttle layer share one in-flight request.
  function loadShuttleData() {
    if (!shuttleDataPromise) {
      shuttleDataPromise = fetch(`./data/shuttle.json?v=${encodeURIComponent(ASSET_VER)}`)
        .then((r) => {
          if (!r.ok) throw new Error('shuttle.json load failed');
          return r.json();
        })
        .catch((err) => {
          shuttleDataPromise = null;
          throw err;
        });
    }
    return shuttleDataPromise;
  }

  // Deferred Shuttle System loader (triggered post-first-frame or immediately on Shuttle tab click)
  function ensureShuttle() {
    if (shuttle) return Promise.resolve(shuttle);
    if (!shuttlePromise) {
      shuttlePromise = Promise.all([
        loadShuttleData(),
        import('./buses.js'),
        DEBUG_NOW_PARAM ? import('./liveSchedule.js') : Promise.resolve(null),
      ])
        .then(async ([shuttleData, { buildShuttleSystem }, liveMod]) => {
          if (liveMod && DEBUG_NOW_PARAM) {
            const ms = liveMod.parseHKDateTimeMs(DEBUG_NOW_PARAM);
            if (Number.isFinite(ms)) liveMod.setDebugNowOverride(ms);
          }
          perfMark('cuhk:deferredShuttle:start');
          shuttle = await buildShuttleSystem(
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
          if (!loop.approaching()) scene.add(shuttle.group);
          roads.addShuttleStopMarkings(shuttleData);
          shuttle.setViewHeight(window.innerHeight);
          layout.measureBadgeElements(stopLabelsLayer.querySelectorAll('.stop-map-label'));

          // Apply any user changes made while shuttle was still loading
          shuttle.setVisible(shuttlePref.visible);
          shuttle.setPaused(shuttlePref.paused);
          shuttle.setSpeed(shuttlePref.speed);
          shuttle.setCategory(shuttlePref.category);
          shuttle.setLiveMode(shuttlePref.liveMode);
          shuttle.setNightFactor(lighting.current.nightFactor);
          if (currentExag !== 1.0) shuttle.setExaggeration(currentExag);
          if (labelsSuppressed) {
            stopLabelsLayer.style.display = 'none';
          } else {
            shuttle.setStopsVisible(userLabelsPref.busStops, userLabelsPref.miniStops);
          }

          revealLayer(stopLabelsLayer);
          ui.hydrateShuttle(shuttleData.shuttleRoutes || []);
          ui.setLayerLoading('shuttle', false);

          if (shuttlePref.activeRoute) {
            shuttle.setActiveRoute(shuttlePref.activeRoute);
            if (shuttlePref.shouldFrame) routes.frameRoute(shuttlePref.activeRoute);
          }
          if (window.__CUHK_MAP__) window.__CUHK_MAP__.shuttle = shuttle;

          perfMark('cuhk:deferredShuttle:end');
          perfMeasure('cuhk:deferredShuttle', 'cuhk:deferredShuttle:start', 'cuhk:deferredShuttle:end');
          invalidateLayers();
          return shuttle;
        })
        .catch((err) => {
          console.error('Deferred shuttle load error:', err);
          shuttlePromise = null;
          ui.setLayerLoading('shuttle', false);
          return null;
        });
    }
    return shuttlePromise;
  }

  function applyTransitLiveMode(enabled) {
    const on = Boolean(enabled);
    invalidateLayers();
    shuttlePref.liveMode = on;
    shuttle?.setLiveMode(on);
    rail?.setLiveMode(on);
    if (on) {
      ensureShuttle().catch(() => {});
      ensureEastRail().then((r) => r.setLiveMode(true)).catch(() => {});
    }
    syncMtrFeedPolling();
    if (on && followedBus && !followedBus.liveActive) {
      stopFollowBus();
    }
    routes.transitPanel?.refreshView?.();
    lighting.syncGlobalLiveButton();
  }

  // --- UI Wiring ---
  perfMark('cuhk:initUI:start');
  ui = initUI(featuresData, {
    onFocusRail: focusRail,
    onEnsureShuttle: () => { ensureShuttle(); },
    onEnsureSports: () => { ensureSportsPanel(); },
    onEnsureRouting: () => { ensureRouting(); },
    onSelectSportFacility: (fac) => {
      ui.setDrawerTab('sports');
      ensureSportsPanel().then((sp) => sp?.openDetail(fac, true));
    },
    onRouteFromBuilding: (b) => {
      ui.setDrawerTab('route');
      ensureRouting().then((rt) => rt?.panel.setFromBuilding(b));
    },
    onRouteToBuilding: (b) => {
      ui.setDrawerTab('route');
      ensureRouting().then((rt) => rt?.panel.setToBuilding(b));
    },
    onCompactDrawerOpen: () => layout.retainOffset(),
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
    onSportsLabelsToggle: (v) => {
      invalidateLayers();
      userLabelsPref.sports = v;
      if (v && !sportsDataCache) ensureSportsData();
      if (!labelsSuppressed) sportsLabels?.setVisible(v);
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
      lighting.requestShadowUpdate();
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
      layers.locate?.onUserManualInteract();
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
      layers.locate?.onUserManualInteract();
      mapCtrl.toggle3D();
    },
    onPitchChange: (deg) => {
      stopFollowBus();
      layers.locate?.onUserManualInteract();
      mapCtrl.setPitchDeg(deg);
    },
    onRotateDelta: (rad) => {
      stopFollowBus();
      layers.locate?.onUserManualInteract();
      mapCtrl.rotateByRad(rad);
    },
    onResetNorth: () => {
      stopFollowBus();
      layers.locate?.onUserManualInteract();
      mapCtrl.resetNorth();
    },
    onZoomIn: () => {
      stopFollowBus();
      layers.locate?.onUserManualInteract();
      mapCtrl.zoomByFactor(0.75);
    },
    onZoomOut: () => {
      stopFollowBus();
      layers.locate?.onUserManualInteract();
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
      applyTransitLiveMode(enabled);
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
        routes.frameRoute(code);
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
  ui.setLayerLoading('sports', true);

  const layout = createMapLayout({
    campus, layers, zoneLabels, railMarker, railStationPos, transitRailBadge,
    invalidateScene, invalidateLayout,
  });
  const lighting = createLightingController({
    campus, featuresData, layers, ui, shuttlePref, applyTransitLiveMode, invalidateScene,
    debugMode: DEBUG_MODE,
  });
  const locationUI = createLocationUI({
    campus, featuresData, mapCtrl, ui, layers, lighting, debugMode: DEBUG_MODE, isRestaurantOpen,
    ensureShuttle, ensureRouting, focusBuilding, invalidateScene, invalidateLayers, invalidateLayout,
  });
  const routes = createRouteController({
    campus, featuresData, layers, ui, locationUI, mapCtrl, shuttlePref,
    loadShuttleData, ensureShuttle, startFollowBus, stopFollowBus, flyTo, invalidateLayers, invalidateScene,
    assetVersion: ASSET_VER, debugMode: DEBUG_MODE, debugNow: DEBUG_NOW_PARAM,
    getMtrFeed: () => lastMtrFeedData,
    setMockMtrFeed: (feed) => { lastMtrFeedData = feed; },
    ensureMtrPolling: (on) => {
      transitNeedsMtr = Boolean(on);
      syncMtrFeedPolling();
    },
  });
  function ensureRouting() {
    return routes.ensureRouting();
  }

  function openSportsFacilityById(facilityId) {
    if (!facilityId) return;
    ui.setDrawerTab('sports');
    ensureSportsPanel().then((sp) => {
      const fac = sp?.getFacilities?.().find((f) => f.id === facilityId);
      if (fac) sp.openDetail(fac, true);
    });
  }

  lighting.initialize();
  const flushHover = bindMapPicking({
    campus, layers, ui, locationUI, ensureRouting, startFollowBus, stopFollowBus, focusStop, focusRail, openSportsFacilityById,
  });

  if (DEBUG_MODE) {
    window.__CUHK_MAP__ = {
      scene,
      camera,
      controller: mapCtrl,
      shuttle: null,
      rail: null,
      driverView: null,
      featuresMeta: featuresData.meta,
      applyExaggeration,
    };
    campus.publishMetrics();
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
      layout.measureBadgeElements(diningLabelsLayer.querySelectorAll('.dining-map-pill'));
      diningLabels.setExaggeration(currentExag);
      diningLabels.setVisible(!labelsSuppressed && userLabelsPref.dining);
      revealLayer(diningLabelsLayer);
      ui.setLayerLoading('dining', false);
      perfMark('cuhk:deferredDining:end');
      perfMeasure('cuhk:deferredDining', 'cuhk:deferredDining:start', 'cuhk:deferredDining:end');
      invalidateLayers();

      // Batch 2: Surrounding 552 context buildings (data/context.json)
      scheduleIdle(() => {
        perfMark('cuhk:deferredContext:start');
        fetch(`./data/context.json?v=${encodeURIComponent(ASSET_VER)}`)
          .then((r) => (r.ok ? r.json() : null))
          .then(async (ctxData) => {
            if (ctxData?.buildings?.length) {
              // Fetch the next batch while the context yields. Leave construction
              // to the scheduled task, or to an explicit request from the UI.
              Promise.all([loadShuttleData(), import('./buses.js')]).catch(() => {});
              await bldgs.loadContextBuildings(ctxData.buildings, currentExag);
              campus.ao?.addContextBuildings(ctxData.buildings);
              bldgs.setContextVisible(contextPref);
              // The approach already refreshes shadows as the roofs settle.
              if (!loop.buildingShadowsPending) lighting.requestShadowUpdate();
              invalidateScene();
            }
          })
          .catch((err) => console.error('Deferred context load error:', err))
          .finally(() => {
            ui.setLayerLoading('context', false);
            perfMark('cuhk:deferredContext:end');
            perfMeasure('cuhk:deferredContext', 'cuhk:deferredContext:start', 'cuhk:deferredContext:end');

            // Batch 3: Shuttle system (data/shuttle.json + dynamic import('./buses.js'))
            // Batch 4: PEU Sports facilities metadata & map labels (data/sports.json)
            scheduleIdle(() => {
              ensureShuttle();
              scheduleIdle(() => { ensureSportsData(); }, 220);
            }, 200);
          });
      }, 200);
    }, 150);
  }

  function showInterface() {
    document.body.classList.remove('approaching');
    if (shuttle && !shuttle.group.parent) scene.add(shuttle.group);
    revealMap(campus.saving);
    invalidateLayers();
  }

  function onFirstFrame() {
    dismissSplash(campus.saving);
    setTimeout(() => {
      perfMark('cuhk:interactive');
      perfMeasure('cuhk:totalToInteractive', 'cuhk:boot:start', 'cuhk:interactive');
      reportPerfSummary(scene, renderer, campus.workerTimings, DEBUG_MODE);
      startDeferredBatches();
      locationUI.startDebugLocation();
    }, 0);
  }

  setProgress(94, '繪製校園地圖…');
  // Apply initial share link query (#q=YIA%20404, #route=..., or #time=18:30 / #time=live)
  function applyInitialRouteHash() {
    if (String(window.location.hash || '').startsWith('#route=')) {
      ui.setDrawerTab('route');
      ensureRouting().then((rt) => rt?.panel.applyRouteHash(window.location.hash));
    }
  }
  window.addEventListener('hashchange', () => {
    applyInitialRouteHash();
    lighting.syncFromUrl();
  });
  ui.applyHashQuery();
  applyInitialRouteHash();
  if (DEBUG_MODE) {
    const sp = new URLSearchParams(window.location.search);
    const exagParam = Number(sp.get('exag'));
    if (Number.isFinite(exagParam) && exagParam >= 0.5 && exagParam <= 2.5 && exagParam !== 1.0) {
      applyExaggeration(exagParam);
    }
    const camParam = sp.get('cam');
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
  const experiences = bindExperiences({ campus, mapCtrl, layout, layers, loop, stopFollowBus, collapseDrawer: ui.collapseDrawer });
  loop.start({
    experiences,
    campus, layers, mapCtrl, ui, shuttlePref, layout, lighting, flushHover, onFirstFrame,
    debugMode: DEBUG_MODE, opening: startOpening?.({ campus, mapCtrl, lighting }), onArrive: showInterface,
  });
}

boot();
