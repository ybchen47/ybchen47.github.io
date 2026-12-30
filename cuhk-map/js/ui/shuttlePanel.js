import { escapeHtml, isCjkCode, usesDarkBadge } from './dom.js';

let routeDiagramModPromise = null;
const loadRouteDiagramMod = () => (routeDiagramModPromise ||= import('./routeDiagram.js'));

const BUS_SECTION_ORDER = [
  {
    key: 'shuttle',
    label: '穿梭校巴服務',
    href: 'https://transport.cuhk.edu.hk/wp-content/uploads/documents/Shuttle.pdf',
    title: '查看官方日間穿梭校巴路線圖及時間表 (PDF)',
    extraLinks: [
      {
        label: '晚間假日',
        href: 'https://transport.cuhk.edu.hk/wp-content/uploads/documents/NH.pdf',
        title: '查看官方晚間及假日穿梭校巴路線圖及時間表 (PDF)',
      },
    ],
  },
  {
    key: 'meet_class',
    label: '轉堂校巴服務',
    href: 'https://transport.cuhk.edu.hk/wp-content/uploads/documents/Meet-Class.pdf',
    title: '查看官方轉堂校巴路線圖及時間表 (PDF)',
  },
  {
    key: 'paid_minibus',
    label: '收費穿梭小巴',
    href: 'https://transport.cuhk.edu.hk/wp-content/uploads/documents/PSLB.pdf',
    title: '查看官方收費穿梭小巴路線圖及時間表 (PDF)',
  },
];

const BUS_TILE_SHORT_NAMES = {
  '1': '本部線',
  '2': '新聯線',
  '2S': '新聯線(S)',
  '3': '逸夫線',
  '4': '環迴線',
  '8': '西部線',
  'N': '晚間線',
  'H': '假日線',
  '5': '上行線',
  '6A': '下行(敬文)',
  '6B': '下行(新聯)',
  '7': '下行(逸夫)',
  '上行': '收費上行',
  '下行': '收費下行',
};

const ROUTE_OFFICIAL_URLS = {
  '1': 'https://transport.cuhk.edu.hk/tc/route/1/',
  '2': 'https://transport.cuhk.edu.hk/tc/route/2/',
  '2S': 'https://transport.cuhk.edu.hk/tc/route/2s/',
  '3': 'https://transport.cuhk.edu.hk/tc/route/3/',
  '4': 'https://transport.cuhk.edu.hk/tc/route/4/',
  '8': 'https://transport.cuhk.edu.hk/tc/route/8/',
  'N': 'https://transport.cuhk.edu.hk/tc/route/n/',
  'H': 'https://transport.cuhk.edu.hk/tc/route/h/',
  '5': 'https://transport.cuhk.edu.hk/tc/route/5/',
  '6A': 'https://transport.cuhk.edu.hk/tc/route/6a/',
  '6B': 'https://transport.cuhk.edu.hk/tc/route/6b/',
  '7': 'https://transport.cuhk.edu.hk/tc/route/7/',
  '上行': 'https://transport.cuhk.edu.hk/tc/transport-item/paid-shuttle-light-bus-up/',
  '下行': 'https://transport.cuhk.edu.hk/tc/transport-item/paid-shuttle-light-bus-down/',
};

export function initShuttlePanel({
  doc, callbacks, checkOpen, sidebarScroll, compact, collapseDrawer, allRoutes, refreshStopEtas,
}) {
  const shuttleGridView = doc.getElementById('shuttle-grid-view');
  const busOpenSummary = doc.getElementById('bus-open-summary');
  const routeSectionsEl = doc.getElementById('route-sections');
  const routeDetailEl = doc.getElementById('route-detail');
  const routeBackBtn = doc.getElementById('route-back-btn');
  const rdLivePill = doc.getElementById('rd-live-pill');
  const rdBadgeEl = doc.getElementById('rd-badge');
  const rdTitleEl = doc.getElementById('rd-title');
  const rdEnEl = doc.getElementById('rd-en');
  const rdDaysEl = doc.getElementById('rd-days');
  const rdHoursEl = doc.getElementById('rd-hours');
  const rdFreqEl = doc.getElementById('rd-freq');
  const rdFareEl = doc.getElementById('rd-fare');
  const rdNotesEl = doc.getElementById('rd-notes');
  const rdStopsHeadEl = doc.getElementById('rd-stops-head');
  const rdStopsEl = doc.getElementById('rd-stops');
  const rdFollowBtn = doc.getElementById('rd-follow-btn');
  const busPauseBtn = doc.getElementById('bus-pause-btn');
  const followHudEl = doc.getElementById('follow-hud');
  const fhBadgeEl = doc.getElementById('fh-badge');
  const fhTitleEl = doc.getElementById('fh-title');
  const fhSubEl = doc.getElementById('fh-sub');
  const fhDriverBtn = doc.getElementById('fh-driver-btn');
  const fhExitBtn = doc.getElementById('fh-exit');

  // Driver's View HUD refs
  const driverHudEl = doc.getElementById('driver-hud');
  const dvStopBannerEl = doc.getElementById('dv-stop-banner');
  const dvBadgeEl = doc.getElementById('dv-badge');
  const dvRouteNameEl = doc.getElementById('dv-route-name');
  const dvSpeedEl = doc.getElementById('dv-speed');
  const dvNextStopEl = doc.getElementById('dv-next-stop');
  const dvNextDistEl = doc.getElementById('dv-next-dist');
  const dvPauseBtn = doc.getElementById('dv-pause-btn');
  const dvExitBtn = doc.getElementById('dv-exit-btn');
  let activeRouteCode = null;
  let isPaused = false;
  let isFollowing = false;

  doc.getElementById('toggle-shuttle').addEventListener('change', (e) => {
    callbacks.onShuttleToggle(e.target.checked);
  });
  const busLiveBtn = doc.getElementById('bus-live-btn');
  const liveSyncStatusEl = doc.getElementById('live-sync-status');
  const playbackBarEl = busPauseBtn ? busPauseBtn.closest('.playback-bar') : null;
  let isLiveMode = false;
  let lastMtrFeed = null;

  function renderLiveStatus() {
    if (!liveSyncStatusEl) return;
    if (!isLiveMode) {
      liveSyncStatusEl.classList.add('hidden');
      return;
    }
    liveSyncStatusEl.classList.remove('hidden');
    const hk = new Date(Date.now() + 8 * 3600 * 1000);
    const clock = `${String(hk.getUTCHours()).padStart(2, '0')}:${String(hk.getUTCMinutes()).padStart(2, '0')}:${String(hk.getUTCSeconds()).padStart(2, '0')}`;
    let mtrTxt = '港鐵同步中…';
    let warn = false;
    if (lastMtrFeed) {
      if (lastMtrFeed.error) {
        mtrTxt = `港鐵：${lastMtrFeed.error}`;
        warn = true;
      } else {
        const up0 = lastMtrFeed.up && lastMtrFeed.up[0];
        const dn0 = lastMtrFeed.down && lastMtrFeed.down[0];
        const upMin = up0 ? Math.max(0, Math.round((up0.etaMs - Date.now()) / 60000)) : null;
        const dnMin = dn0 ? Math.max(0, Math.round((dn0.etaMs - Date.now()) / 60000)) : null;
        const parts = [];
        if (upMin !== null) parts.push(`北行 ${upMin === 0 ? '即到' : upMin + '分'}`);
        if (dnMin !== null) parts.push(`南行 ${dnMin === 0 ? '即到' : dnMin + '分'}`);
        mtrTxt = parts.length ? `東鐵大學站 ${parts.join(' · ')}` : '東鐵暫無班次';
      }
    }
    liveSyncStatusEl.classList.toggle('is-warn', warn);
    liveSyncStatusEl.textContent = `香港時間 ${clock} · 校巴按官方時刻推算 · ${mtrTxt}`;
  }

  let liveClockTimer = null;
  function setLiveMode(enabled, { notify = true } = {}) {
    const next = Boolean(enabled);
    const changed = isLiveMode !== next;
    isLiveMode = next;
    if (busLiveBtn) {
      busLiveBtn.classList.toggle('active', isLiveMode);
      busLiveBtn.setAttribute('aria-pressed', String(isLiveMode));
    }
    if (playbackBarEl) playbackBarEl.classList.toggle('is-live', isLiveMode);
    if (isLiveMode) {
      renderLiveStatus();
      if (!liveClockTimer) liveClockTimer = setInterval(renderLiveStatus, 1000);
    } else {
      clearInterval(liveClockTimer);
      liveClockTimer = null;
      liveSyncStatusEl?.classList.add('hidden');
    }
    if (notify && changed && callbacks.onLiveModeToggle) {
      callbacks.onLiveModeToggle(isLiveMode);
    }
    refreshStopEtas();
  }

  if (busLiveBtn) {
    busLiveBtn.addEventListener('click', () => {
      setLiveMode(!isLiveMode, { notify: true });
    });
  }

  function syncPlaybackUI() {
    const lbl = isPaused ? '播放' : '暫停';
    busPauseBtn.textContent = lbl;
    if (dvPauseBtn) dvPauseBtn.textContent = lbl;
  }

  function togglePause() {
    isPaused = !isPaused;
    syncPlaybackUI();
    callbacks.onBusPauseToggle(isPaused);
  }
  busPauseBtn.addEventListener('click', togglePause);
  dvPauseBtn?.addEventListener('click', togglePause);

  function setSpeedUI(speedVal) {
    doc.querySelectorAll('.speed-btn').forEach((b) => {
      b.classList.toggle('active', parseFloat(b.dataset.speed) === speedVal);
    });
  }

  doc.querySelectorAll('.speed-btn').forEach((btn) => {
    btn.addEventListener('click', () => {
      const s = parseFloat(btn.dataset.speed);
      setSpeedUI(s);
      callbacks.onBusSpeedChange(s);
    });
  });

  const routeCards = new Map();
  const routesByCode = new Map();
  let pendingRouteReq = null;

  function routeStatus(route) {
    return checkOpen.getRouteStatus
      ? checkOpen.getRouteStatus(route)
      : { open: true, state: 'green', label: '服務正常' };
  }

  function hydrateRoutes(routesList = []) {
    routesByCode.clear();
    routeCards.clear();
    routeSectionsEl.innerHTML = '';

    if (!routesList.length) {
      busOpenSummary.textContent = '服務中 載入中…';
      routeSectionsEl.innerHTML = '<div class="search-item"><span class="si-en">正在載入校巴路線與實時班次…</span></div>';
      return;
    }

    for (const r of routesList) routesByCode.set(r.code, r);
    const totalOpenBuses = routesList.filter(r => routeStatus(r).open).length;
    busOpenSummary.textContent = `服務中 ${totalOpenBuses} / ${routesList.length}`;

    for (const sec of BUS_SECTION_ORDER) {
      const secRoutes = routesList.filter((r) => r.category === sec.key);
      if (!secRoutes.length) continue;

      const openInSec = secRoutes.filter(r => routeStatus(r).open).length;

      const groupEl = doc.createElement('div');
      groupEl.className = 'icon-section-group';

      const hdr = doc.createElement('div');
      hdr.className = 'icon-section-header';
      const primaryTitleHtml = sec.href
        ? `<a href="${escapeHtml(sec.href)}" target="_blank" rel="noopener noreferrer" class="section-title-link" title="${escapeHtml(sec.title || '')}">${escapeHtml(sec.label)}<span class="stl-arrow">↗</span></a>`
        : `<span>${escapeHtml(sec.label)}</span>`;
      const titleHtml =
        sec.extraLinks && sec.extraLinks.length
          ? `<span class="section-title-group">${primaryTitleHtml}${sec.extraLinks
              .map(
                (lnk) =>
                  `<a href="${escapeHtml(lnk.href)}" target="_blank" rel="noopener noreferrer" class="section-sub-link" title="${escapeHtml(lnk.title || '')}">${escapeHtml(lnk.label)}<span class="stl-arrow">↗</span></a>`
              )
              .join('')}</span>`
          : primaryTitleHtml;
      hdr.innerHTML = `${titleHtml}<span class="section-open-count">${escapeHtml(openInSec)}/${escapeHtml(secRoutes.length)} 服務中</span>`;
      groupEl.appendChild(hdr);

      const grid = doc.createElement('div');
      grid.className = 'icon-tile-grid bus-grid-4';

      for (const r of secRoutes) {
        const st = routeStatus(r);
        const tile = doc.createElement('button');
        tile.className = 'icon-tile';
        tile.type = 'button';
        tile.title = `${r.code} ${r.zh} · ${st.label}`;
        const isCjk = isCjkCode(r.code);
        const shortTitle = BUS_TILE_SHORT_NAMES[r.code] || r.zh;
        tile.innerHTML = `
          <div class="bus-tile-shield ${usesDarkBadge(r) ? 'dark-text' : ''}">
            <span class="bus-tile-code ${isCjk ? 'is-cjk' : ''}">${escapeHtml(r.code)}</span>
            <span class="tile-status-dot ${escapeHtml(st.state)}" aria-label="${escapeHtml(st.label)}"></span>
          </div>
          <div class="tile-title">${escapeHtml(shortTitle)}</div>
        `;
        tile.querySelector('.bus-tile-shield').style.background = r.color;
        tile.addEventListener('click', () => setActiveRoute(r.code, true));
        grid.appendChild(tile);
        routeCards.set(r.code, tile);
      }

      groupEl.appendChild(grid);
      routeSectionsEl.appendChild(groupEl);
    }

    if (pendingRouteReq) {
      const { code, shouldFrame } = pendingRouteReq;
      pendingRouteReq = null;
      setActiveRoute(code, shouldFrame);
    }
  }
  hydrateRoutes(allRoutes);

  routeBackBtn.addEventListener('click', () => setActiveRoute(null, false));

  rdFollowBtn.addEventListener('click', () => {
    if (!activeRouteCode) return;
    if (isFollowing) {
      callbacks.onStopFollowBus();
    } else {
      callbacks.onStartFollowRoute(activeRouteCode);
    }
  });

  fhExitBtn.addEventListener('click', () => callbacks.onStopFollowBus());
  if (fhDriverBtn) {
    fhDriverBtn.addEventListener('click', async () => {
      if (fhDriverBtn.disabled) return;
      const origLabel = fhDriverBtn.textContent;
      fhDriverBtn.disabled = true;
      fhDriverBtn.textContent = '載入中…';
      try {
        await callbacks.onEnterDriverView?.();
      } finally {
        fhDriverBtn.disabled = false;
        fhDriverBtn.textContent = origLabel;
      }
    });
  }
  if (dvExitBtn) {
    dvExitBtn.addEventListener('click', () => callbacks.onExitDriverView?.());
  }

  function setActiveRoute(code, shouldFrame = false) {
    if (code && !routesByCode.size) {
      pendingRouteReq = { code, shouldFrame };
      callbacks.onEnsureShuttle?.();
      return;
    }
    activeRouteCode = code || null;
    if (activeRouteCode && routesByCode.has(activeRouteCode)) {
      const r = routesByCode.get(activeRouteCode);
      const st = routeStatus(r);
      rdLivePill.textContent = st.label;
      rdLivePill.className = `detail-live-pill ${st.state}`;
      rdBadgeEl.textContent = r.code;
      rdBadgeEl.style.background = r.gradient;
      rdBadgeEl.classList.toggle('dark-text', Boolean(r.textDark));
      rdBadgeEl.classList.toggle('is-cjk', isCjkCode(r.code));
      const officialUrl = ROUTE_OFFICIAL_URLS[r.code] || 'https://transport.cuhk.edu.hk/tc/';
      rdTitleEl.href = officialUrl;
      rdTitleEl.title = `前往中大交通處查看 ${r.code} ${r.zh} 官方頁面`;
      rdTitleEl.innerHTML = `${escapeHtml(r.zh)}<span class="rd-title-arrow">↗</span>`;
      rdEnEl.textContent = `${r.en} · ${r.categoryZh}`;
      rdDaysEl.textContent = r.serviceDays;
      rdHoursEl.textContent = r.hours;
      rdFreqEl.textContent = r.frequency;
      rdFareEl.textContent = r.fare;
      rdNotesEl.textContent = r.notes || '';
      rdStopsHeadEl.textContent =
        r.vehicle === 'minibus'
          ? '官方小巴行車路線圖（點擊站名定位）'
          : '官方校巴行車路線圖（點擊站名定位）';
      rdFollowBtn.textContent = isFollowing
        ? '退出跟隨'
        : r.vehicle === 'minibus'
          ? '跟隨小巴'
          : '跟隨校巴';

      rdStopsEl.innerHTML = '<div class="search-item"><span class="si-en">正在載入路線圖…</span></div>';
      const targetCode = activeRouteCode;
      loadRouteDiagramMod()
        .then(({ renderOfficialUDiagram }) => {
          if (activeRouteCode === targetCode) {
            renderOfficialUDiagram(rdStopsEl, r, (stopId) => callbacks.onFocusStop(stopId));
          }
        })
        .catch(() => {
          if (activeRouteCode === targetCode) {
            rdStopsEl.innerHTML = '<div class="search-item"><span class="si-en">未能載入路線圖</span></div>';
          }
        });
      shuttleGridView.classList.add('hidden');
      routeDetailEl.classList.remove('hidden');
      if (sidebarScroll) sidebarScroll.scrollTop = 0;
    } else {
      routeDetailEl.classList.add('hidden');
      shuttleGridView.classList.remove('hidden');
    }

    routeCards.forEach((tile, c) => tile.classList.toggle('active', c === activeRouteCode));
    callbacks.onRouteSelect(activeRouteCode, shouldFrame);
  }

  function updateFollowHud(busEntry) {
    if (busEntry && !isFollowing && compact.matches) collapseDrawer(true);
    isFollowing = Boolean(busEntry);
    const curR = activeRouteCode ? routesByCode.get(activeRouteCode) : null;
    rdFollowBtn.textContent = isFollowing
      ? '退出跟隨'
      : curR && curR.vehicle === 'minibus'
        ? '跟隨小巴'
        : '跟隨校巴';
    rdFollowBtn.classList.toggle('following', isFollowing);

    if (!busEntry) {
      followHudEl.classList.add('hidden');
      return;
    }
    const r = busEntry.route;
    fhBadgeEl.textContent = r.code;
    fhBadgeEl.style.background = r.gradient;
    fhBadgeEl.style.color = r.textDark ? '#1e293b' : '#ffffff';
    const veh = r.vehicle === 'minibus' ? '收費小巴' : '校巴';
    fhTitleEl.textContent = `正在跟隨 ${r.code} ${r.zh}（${veh}）`;
    const statusText =
      busEntry.dwellTimer > 0
        ? `停靠中：${busEntry.currentStopName} · ${r.hours}`
        : `下一站：${busEntry.nextStop ? busEntry.nextStop.zh : '行駛中'} · ${r.hours}`;
    fhSubEl.textContent = statusText;
    followHudEl.classList.remove('hidden');
  }

  function setDriverMode(active) {
    doc.body.classList.toggle('driver-mode', Boolean(active));
    if (driverHudEl) driverHudEl.classList.toggle('hidden', !active);
    if (!active && dvStopBannerEl) {
      dvStopBannerEl.classList.remove('visible', 'arrived');
      dvStopBannerEl.textContent = '';
    }
  }

  function updateDriverHud(busEntry, speedMul = 1.0, paused = false) {
    if (!busEntry || !driverHudEl) return;
    const r = busEntry.route;
    dvBadgeEl.textContent = r.code;
    dvBadgeEl.style.background = r.gradient || r.color;
    dvBadgeEl.classList.toggle('dark-text', Boolean(r.textDark));
    dvRouteNameEl.textContent = `${r.zh} · ${r.vehicle === 'minibus' ? '收費小巴' : '校園校巴'}`;

    const kmh =
      busEntry.liveSpeedMps != null
        ? Math.round(busEntry.liveSpeedMps * 3.6)
        : paused
          ? 0
          : Math.round((r.speed || 28) * (busEntry.speedFactor ?? 1) * speedMul * 3.6);
    dvSpeedEl.textContent = String(kmh);

    const isArrived = busEntry.dwellTimer > 0;
    const nextName = isArrived
      ? busEntry.currentStopName || '車站'
      : busEntry.nextStop
        ? busEntry.nextStop.zh
        : '行駛中';
    const remM = Math.max(0, Math.round(busEntry.nextStopDist || 0));

    dvNextStopEl.textContent = nextName;
    dvNextDistEl.textContent = isArrived ? '停靠中' : `${remM} m`;

    if (isArrived) {
      dvStopBannerEl.textContent = `${nextName} 到了`;
      dvStopBannerEl.classList.add('visible', 'arrived');
    } else if (remM <= 150 && busEntry.nextStop) {
      dvStopBannerEl.textContent = `下一站：${nextName}`;
      dvStopBannerEl.classList.add('visible');
      dvStopBannerEl.classList.remove('arrived');
    } else {
      dvStopBannerEl.classList.remove('visible', 'arrived');
    }
  }

  function updateLiveStatus(feed) {
    lastMtrFeed = feed;
    if (isLiveMode) renderLiveStatus();
  }

  return { hydrateRoutes, setActiveRoute, setLiveMode, updateFollowHud, updateLiveStatus, setDriverMode, updateDriverHud };
}
