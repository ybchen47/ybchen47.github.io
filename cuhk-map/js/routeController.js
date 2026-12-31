import * as THREE from 'three';

// Coordinate the two lazy route packs. Neither planner is needed for the first frame.
export function createRouteController({
  campus, featuresData, layers, ui, locationUI, mapCtrl, shuttlePref,
  loadShuttleData, ensureShuttle, getMtrFeed, setMockMtrFeed, ensureMtrPolling,
  startFollowBus, stopFollowBus, flyTo, invalidateLayers, invalidateScene,
  assetVersion, debugMode, debugNow,
}) {
  const { camera, sampler, scene, bldgs } = campus;
  let walkRouting = null;
  let walkRoutingPromise = null;
  let transitBundle = null;
  let transitBundlePromise = null;

  function framePath(bounds, minDistance, zoom, durationMs) {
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
    let dist = minDistance;
    for (const [x, z] of bounds.path) {
      point.set(x - bounds.cx, sampler.sample(x, z, layers.exaggeration) - bounds.cy, z - bounds.cz);
      point.applyQuaternion(rotation);
      dist = Math.max(dist, point.z + Math.max(Math.abs(point.x) / halfW, Math.abs(point.y) / halfH));
    }
    const offset = drawerWidth / 2 * metresPerPixel * dist;
    flyTo({
      x: bounds.cx - offset * Math.cos(azimuth),
      z: bounds.cz + offset * Math.sin(azimuth),
      distance: dist * zoom,
      durationMs,
    });
  }

  function frameRoute(code) {
    const { shuttle } = layers;
    if (!shuttle) return;
    bldgs.setHovered(null);
    ui.hideTooltip();
    stopFollowBus();
    const b = shuttle.getRouteBounds(code);
    if (!b) return;
    framePath(b, 460, 1, 820);
  }

  function frameWalkRoute(bounds) {
    if (!bounds || !bounds.path?.length) return;
    bldgs.setHovered(null);
    ui.hideTooltip();
    stopFollowBus();
    framePath(bounds, 240, 1.15, 780);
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

  // On-demand lazy loader for Unified Multimodal Transit (RAPTOR) pack
  let onPlanSelectedHook = null;
  function ensureTransit({ onHashDirty, onPlanSelected } = {}) {
    if (onPlanSelected) onPlanSelectedHook = onPlanSelected;
    if (transitBundle) return Promise.resolve(transitBundle.panel);
    if (!transitBundlePromise) {
      const shuttleDataReq = loadShuttleData();

      const calReq = fetch(`./data/academicCalendar.json?v=${encodeURIComponent(assetVersion)}`)
        .then((r) => (r.ok ? r.json() : null))
        .catch(() => null);

      transitBundlePromise = Promise.all([
        ensureRouting(),
        shuttleDataReq,
        calReq,
        import('./liveSchedule.js'),
        import('./transitPlanner.js'),
        import('./ui/transitPanel.js'),
      ])
        .then(([rt, shuttleData, academicCalendar, liveMod, { createTransitPlanner }, { initTransitPanel }]) => {
          if (!rt) throw new Error('walk routing unavailable');
          if (debugNow) {
            const ms = liveMod.parseHKDateTimeMs(debugNow);
            if (Number.isFinite(ms)) liveMod.setDebugNowOverride(ms);
          }

          const planner = createTransitPlanner({
            router: rt.router,
            shuttleRoutes: shuttleData.shuttleRoutes || [],
            shuttleStops: shuttleData.shuttleStops || [],
            holidaySet: new Set(featuresData.holidays || []),
            academicCalendar,
            getRouteScheduleInfo: (code) => layers.shuttle?.getRouteScheduleInfo?.(code) || null,
            getRouteLaneSegment: (code, bDist, aDist, o) => layers.shuttle?.getRouteLaneSegment?.(code, bDist, aDist, o) || null,
            debugMode,
          });

          const panel = initTransitPanel({
            doc: document,
            planner,
            getMtrFeed, ensureMtrPolling,
            canFollowBusTrip: (code, depLabel) => Boolean(layers.shuttle?.findActiveBusByDeparture?.(code, depLabel)),
            onSelectPlan: (plan, { frame = true } = {}) => {
              if (plan && shuttlePref.activeRoute) {
                ui.setActiveRoute(null, false);
              }
              rt.renderer.setMultimodalPlan(plan);
              onPlanSelectedHook?.(plan);
              invalidateLayers();
              if (frame) frameWalkRoute(rt.renderer.getBounds());
            },
            onClearPlan: () => {
              rt.renderer.clear();
              onPlanSelectedHook?.(null);
              invalidateLayers();
            },
            onFocusPos: (pos) => {
              if (!pos) return;
              stopFollowBus();
              flyTo({
                x: pos.x,
                z: pos.z,
                distance: pos.span ? Math.max(150, Math.min(340, pos.span * 2.4 + 100)) : 210,
                durationMs: 650,
              });
            },
            onFollowBusTrip: async (code, depLabel) => {
              const s = await ensureShuttle();
              if (!s) return;
              const bus = s.findActiveBusByDeparture?.(code, depLabel);
              if (bus) {
                ui.setActiveRoute(code, false);
                startFollowBus(bus);
              } else {
                locationUI.showMapToast('該班次目前未在地圖上行駛，請稍後再試或切換至實時模式。', 'info');
              }
            },
            onHashDirty,
          });

          transitBundle = { planner, panel };
          if (debugMode) {
            window.__cuhkTransitDebug = {
              planner,
              panel,
              setNow: (iso) => {
                const ms = iso ? liveMod.parseHKDateTimeMs(iso) : null;
                liveMod.setDebugNowOverride(ms);
                return liveMod.getHKTime();
              },
              injectMockMtrFeed: (feed) => {
                setMockMtrFeed(feed);
                panel.onMtrFeedUpdated(feed);
              },
              getMtrFeed,
            };
          }
          return panel;
        })
        .catch((err) => {
          console.error('Transit pack load error:', err);
          transitBundlePromise = null;
          return null;
        });
    }
    return transitBundlePromise;
  }

  // On-demand lazy loader for slope/stair walking routing pack (walkGraph.json + routing.js + routeRenderer.js + routePanel.js)
  function ensureRouting() {
    if (walkRouting) return Promise.resolve(walkRouting);
    if (!walkRoutingPromise) {
      const statusEl = document.getElementById('route-status');
      if (statusEl) statusEl.textContent = '正在載入校園步行路網與高程數據…';
      walkRoutingPromise = Promise.all([
        fetch(`./data/walkGraph.json?v=${encodeURIComponent(assetVersion)}`).then((r) => {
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
          walkRenderer.setViewHeight(window.innerHeight);
          walkRenderer.setExaggeration(layers.exaggeration);
          walkRenderer.setVisible(!layers.driverView?.isActive());
          scene.add(walkRenderer.group);

          const campusBuildings = (featuresData.buildings || []).filter((b) => b.campus);
          const panel = initRoutePanel({
            doc: document,
            router,
            campusBuildings,
            zones: featuresData.zones,
            debugMode,
            onEnsureTransit: ensureTransit,
            getCachedMyLocation: () => locationUI.controller?.getLocationInfo?.() || null,
            onRouteCleared: () => {
              locationUI.controller?.stopMockWalk();
              walkRenderer.clear();
              invalidateLayers();
            },
            onHoverProfile: (pt) => {
              if (pt) walkRenderer.setHoverPoint(pt.x, pt.z);
              else walkRenderer.setHoverPoint(NaN, NaN);
              invalidateScene();
            },
            onFocusSegment: (seg) => focusWalkSegment(seg),
            onRequestMyLocation: locationUI.requestMyLocation,
            onToggleMockWalk: (route) => {
              if (!debugMode) return;
              locationUI.ensureLocate().then((loc) => {
                if (loc.isMockWalking()) {
                  loc.stopMockWalk();
                  panel.setMockWalkActive(false);
                } else if (route?.fullPts?.length >= 2) {
                  const ok = loc.startMockWalk(route.fullPts, 1.4);
                  panel.setMockWalkActive(ok);
                }
              });
            },
          });
          walkRouting = { router, renderer: walkRenderer, panel };
          if (statusEl && !panel.getLastRoute()) {
            statusEl.textContent = '預設由「📍 我的位置」出發，請選擇終點（支援樓宇代碼如 YIA、LSB，或長按地圖）';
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

  return {
    ensureRouting, frameRoute,
    get walking() { return walkRouting; },
    get transitPanel() { return transitBundle?.panel; },
  };
}
