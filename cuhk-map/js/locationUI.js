// Keep permission requests in the gesture handler, before loading locate.js.
export function createLocationUI({
  campus, featuresData, mapCtrl, ui, layers, lighting, debugMode, isRestaurantOpen,
  ensureShuttle, ensureRouting, focusBuilding, invalidateScene, invalidateLayers, invalidateLayout,
}) {
  const { scene, sampler, bldgs } = campus;
  let locate = null;
  let locatePromise = null;
  let iosOrientationRequested = false;
  let iosOrientationPermPromise = null;

  // --- "Where Am I" Lazy Geolocation, Compass, Blue-Dot Card & Toast ---
  const locateBtn = document.getElementById('btn-locate');
  const locateBtnLabel = document.getElementById('locate-btn-label');
  const locIcoCrosshair = locateBtn?.querySelector('.loc-ico-crosshair');
  const locIcoHeading = locateBtn?.querySelector('.loc-ico-heading');
  const locIcoSpin = locateBtn?.querySelector('.loc-ico-spin');
  const mapToastEl = document.getElementById('map-toast');
  const locateCardEl = document.getElementById('locate-card');
  const lcTitleEl = document.getElementById('lc-title');
  const lcSubEl = document.getElementById('lc-sub');
  const lcStopNameEl = document.getElementById('lc-stop-name');
  const lcStopEtaEl = document.getElementById('lc-stop-eta');
  const lcDiningListEl = document.getElementById('lc-dining-list');
  const lcCloseBtn = document.getElementById('lc-close');
  const lcFromHereBtn = document.getElementById('lc-from-here');
  const lcNearbyDiningBtn = document.getElementById('lc-nearby-dining');
  const lcStopBtn = document.getElementById('lc-stop-btn');

  // Parse ?debug=1&mockgps=lat,lon[,heading[,accuracy]] & ?debug=1&mockerr=code
  let debugMockGps = null;
  let debugMockErr = null;
  if (debugMode) {
    const qp = new URLSearchParams(window.location.search);
    const mg = qp.get('mockgps');
    if (mg) {
      const parts = mg.split(',').map((s) => Number(s.trim()));
      if (Number.isFinite(parts[0]) && Number.isFinite(parts[1])) {
        debugMockGps = {
          lat: parts[0],
          lon: parts[1],
          heading: Number.isFinite(parts[2]) ? parts[2] : null,
          accuracy: Number.isFinite(parts[3]) ? parts[3] : 12,
        };
      }
    }
    const me = qp.get('mockerr');
    if (me && Number.isFinite(Number(me))) debugMockErr = Number(me);
  }

  // Hide locate button when browser lacks Geolocation API (unless ?debug=1 mock is set)
  const hasGeoSupport = typeof navigator !== 'undefined' && 'geolocation' in navigator;
  if (!hasGeoSupport && !debugMockGps && !debugMockErr) {
    locateBtn?.classList.add('hidden');
  }

  let toastTimer = null;
  function showMapToast(message, level = 'info', durationMs = 3600) {
    if (!mapToastEl || !message) return;
    clearTimeout(toastTimer);
    mapToastEl.textContent = message;
    mapToastEl.classList.remove('hidden', 'is-warn', 'is-error');
    if (level === 'warn') mapToastEl.classList.add('is-warn');
    else if (level === 'error') mapToastEl.classList.add('is-error');
    toastTimer = setTimeout(() => mapToastEl.classList.add('hidden'), durationMs);
  }
  mapToastEl?.addEventListener('click', () => {
    clearTimeout(toastTimer);
    mapToastEl.classList.add('hidden');
  });

  function requestIosOrientationInGesture() {
    // Must be called synchronously inside the user's tap handler before any await import()
    if (
      typeof DeviceOrientationEvent !== 'undefined' &&
      typeof DeviceOrientationEvent.requestPermission === 'function' &&
      !iosOrientationRequested
    ) {
      iosOrientationRequested = true;
      iosOrientationPermPromise = DeviceOrientationEvent.requestPermission().catch(() => 'denied');
    }
  }

  function syncLocateButton({ state = 'off', hasHeading = false, isMockWalking = false } = {}) {
    if (!locateBtn) return;
    locateBtn.dataset.locState = state;
    locIcoCrosshair?.classList.toggle('hidden', state === 'locating' || state === 'heading');
    locIcoHeading?.classList.toggle('hidden', state !== 'heading');
    locIcoSpin?.classList.toggle('hidden', state !== 'locating');
    if (locateBtnLabel) {
      locateBtnLabel.textContent =
        state === 'locating' ? '定位中' :
        state === 'follow' ? '跟隨' :
        state === 'heading' ? '朝向' :
        state === 'free' ? '已定位' : '定位';
    }
    locateBtn.title =
      state === 'off' ? '定位我在哪（點擊開始，長按關閉）' :
      state === 'locating' ? '正在取得你的位置…（長按取消）' :
      state === 'follow' ? (hasHeading ? '跟隨中 · 點擊切換朝向旋轉 · 長按關閉' : '跟隨中 · 長按關閉定位') :
      state === 'heading' ? '跟隨並依朝向旋轉 · 點擊返回跟隨 · 長按關閉' :
      '定位開啟中 · 點擊重新置中跟隨 · 長按關閉';
    layers.walkRouting?.panel.setMockWalkActive?.(isMockWalking);
  }

  function hideLocateCard() {
    locateCardEl?.classList.add('hidden');
    lcDiningListEl?.classList.add('hidden');
    invalidateLayout();
  }

  function renderLocateStopInfo(x, z) {
    if (!lcStopNameEl || !lcStopEtaEl) return;
    const { shuttle } = layers;
    if (!shuttle) {
      lcStopNameEl.textContent = '載入中…';
      lcStopEtaEl.textContent = '';
      ensureShuttle().then((s) => {
        if (s && locateCardEl && !locateCardEl.classList.contains('hidden')) {
          const latest = locate?.getLocationInfo();
          if (latest) renderLocateStopInfo(latest.x, latest.z);
        }
      });
      return;
    }
    const near = shuttle.getNearestStop?.(x, z);
    if (!near) {
      lcStopNameEl.textContent = '附近暫無校巴站';
      lcStopEtaEl.textContent = '';
      return;
    }
    lcStopNameEl.textContent = `${near.stop.zh}（約 ${Math.round(near.distM)} m）`;
    const etaData = shuttle.getStopLiveEtas(near.stop.id);
    lcStopEtaEl.innerHTML = '';
    const upcoming = (etaData.items || []).filter((it) => it.eta && Number.isFinite(it.waitSec)).slice(0, 2);
    if (!upcoming.length) {
      lcStopEtaEl.textContent = '目前時段暫無即將到站班次';
      return;
    }
    for (const item of upcoming) {
      const badge = document.createElement('span');
      badge.className = `lc-eta-badge ${item.route.textDark ? 'dark-text' : ''}`;
      badge.style.background = item.route.color || '#6b3fa0';
      badge.textContent = item.code;
      const txt = document.createElement('span');
      const mins = Math.max(0, Math.round(item.waitSec / 60));
      txt.textContent = mins === 0 ? '即將到站' : `${mins} 分鐘`;
      lcStopEtaEl.append(badge, txt);
    }
  }

  function openLocateCard() {
    const info = locate?.getLocationInfo();
    if (!info || !locateCardEl) return;
    ui.hideInspector();
    ui.hideStop();
    lcTitleEl.textContent = info.nearestBuilding
      ? `你在 ${info.nearestBuilding.zh || info.nearestBuilding.en} 附近`
      : '香港中文大學校園內';
    lcSubEl.textContent =
      `地面海拔 ${info.elev.toFixed(1)} m · 精度 ±${Math.round(info.accuracy)} m` +
      (info.accuracy > 100 ? '（較低）' : '');
    renderLocateStopInfo(info.x, info.z);
    lcDiningListEl?.classList.add('hidden');
    locateCardEl.classList.remove('hidden');
    invalidateLayout();
  }

  lcCloseBtn?.addEventListener('click', hideLocateCard);
  lcStopBtn?.addEventListener('click', () => {
    hideLocateCard();
    locate?.stop();
  });
  lcFromHereBtn?.addEventListener('click', () => {
    const info = locate?.getLocationInfo();
    hideLocateCard();
    if (!info) return;
    ui.setDrawerTab('route');
    ensureRouting().then((rt) => rt?.panel.setFromMyLocation(info.x, info.z));
  });
  lcNearbyDiningBtn?.addEventListener('click', () => {
    const info = locate?.getLocationInfo();
    if (!info || !lcDiningListEl) return;
    if (!lcDiningListEl.classList.contains('hidden')) {
      lcDiningListEl.classList.add('hidden');
      return;
    }
    lcDiningListEl.innerHTML = '';
    if (!info.nearbyDining.length) {
      const empty = document.createElement('div');
      empty.className = 'lc-sub';
      empty.textContent = '附近暫無餐飲資料';
      lcDiningListEl.appendChild(empty);
    } else {
      for (const { b, distM } of info.nearbyDining) {
        const openN = b.restaurants.filter((r) => isRestaurantOpen(r)).length;
        const row = document.createElement('button');
        row.type = 'button';
        row.className = 'lc-dining-item';
        const left = document.createElement('span');
        left.textContent = b.zh || b.en;
        const right = document.createElement('small');
        right.textContent = `約 ${Math.round(distM)}m · 營業 ${openN}/${b.restaurants.length}`;
        row.append(left, right);
        row.addEventListener('click', () => {
          hideLocateCard();
          bldgs.setSelected(b.id);
          ui.showInspector(b);
          focusBuilding(b);
        });
        lcDiningListEl.appendChild(row);
      }
    }
    lcDiningListEl.classList.remove('hidden');
  });

  function ensureLocate() {
    if (locate) return Promise.resolve(locate);
    if (!locatePromise) {
      locatePromise = import('./locate.js').then(({ createLocationController }) => {
        locate = createLocationController({
          scene,
          sampler,
          featuresData,
          mapCtrl,
          debugMode,
          onStateChange: (st) => {
            syncLocateButton(st);
            if (st.state === 'off') hideLocateCard();
            invalidateLayers();
          },
          onPositionUpdate: (pos) => {
            layers.walkRouting?.panel.onUserLocationMoved?.(pos.x, pos.z);
            if (locateCardEl && !locateCardEl.classList.contains('hidden')) {
              openLocateCard();
            }
            invalidateLayers();
          },
          onToast: showMapToast,
          onInvalidate: invalidateScene,
        });
        locate.setExaggeration(layers.exaggeration);
        locate.setNightFactor(lighting.current.nightFactor);
        locate.setSuppressed(Boolean(layers.driverView?.isActive()));
        if (window.__CUHK_MAP__) window.__CUHK_MAP__.locate = locate;
        return locate;
      });
    }
    return locatePromise;
  }

  // Locate button click (cycle modes) & long-press >= 550ms (turn off)
  let locLongPressTimer = null;
  let locLongPressed = false;
  locateBtn?.addEventListener('pointerdown', (e) => {
    if (e.button === 2) return;
    locLongPressed = false;
    clearTimeout(locLongPressTimer);
    if (locate?.isActive()) {
      locLongPressTimer = setTimeout(() => {
        locLongPressed = true;
        hideLocateCard();
        locate?.stop();
      }, 550);
    }
  });
  const clearLocPress = () => clearTimeout(locLongPressTimer);
  locateBtn?.addEventListener('pointerup', clearLocPress);
  locateBtn?.addEventListener('pointercancel', clearLocPress);
  locateBtn?.addEventListener('pointerleave', clearLocPress);
  locateBtn?.addEventListener('contextmenu', (e) => {
    e.preventDefault();
    if (locate?.isActive()) {
      hideLocateCard();
      locate.stop();
    }
  });
  locateBtn?.addEventListener('click', (e) => {
    e.stopPropagation();
    if (locLongPressed) {
      locLongPressed = false;
      return;
    }
    requestIosOrientationInGesture();
    ensureLocate().then((loc) => {
      if (debugMockErr && !loc.isActive()) {
        loc.injectMockError(debugMockErr);
      } else {
        loc.cycleMode({
          orientationPermPromise: iosOrientationPermPromise,
          mockCoords: debugMockGps,
        });
      }
    });
  });

  if (debugMode) {
    window.__cuhkLocateDebug = {
      ensureLocate,
      injectMockPosition: (lat, lon, hdg = null, acc = 12) =>
        ensureLocate().then((loc) => loc.injectMockPosition(lat, lon, hdg, acc)),
      injectMockError: (code) => ensureLocate().then((loc) => loc.injectMockError(code)),
      startMockWalk: (speedMps = 1.4) =>
        ensureLocate().then((loc) => {
          const r = layers.walkRouting?.panel.getLastRoute?.();
          if (r?.fullPts?.length >= 2) return loc.startMockWalk(r.fullPts, speedMps);
          return false;
        }),
      stopMockWalk: () => locate?.stopMockWalk(),
      getState: () => locate?.getState() || 'unloaded',
      verifyGeo: () => ensureLocate().then((loc) => loc.verifyGeo()),
    };
  }

  function requestMyLocation() {
    requestIosOrientationInGesture();
    return ensureLocate().then((loc) =>
      loc.requestCurrentPosition({
        orientationPermPromise: iosOrientationPermPromise,
        mockCoords: debugMockGps,
      })
    );
  }

  function startDebugLocation() {
    if (debugMode && (debugMockGps || debugMockErr)) {
      setTimeout(() => {
        ensureLocate().then((loc) => {
          if (debugMockErr) loc.injectMockError(debugMockErr);
          else if (debugMockGps) loc.start({ mockCoords: debugMockGps });
        });
      }, 350);
    }
  }

  return {
    get controller() { return locate; },
    ensureLocate, requestMyLocation, openLocateCard, hideLocateCard, showMapToast, startDebugLocation,
  };
}
