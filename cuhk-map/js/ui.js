import { arrivalsBoard } from './arrivals.js';
import { paintSign } from './stopSign.js';
import { CONDITIONAL_STOPS, isConditionalStop } from './liveSchedule.js';
/**
 * Manages interactive UI:
 * - Building inspector card (Chinese/English name, College/Zone, height, elevation, area)
 * - Bilingual search across all campus buildings & zones
 * - Color mode switcher, layer toggles, terrain exaggeration slider
 * - 9 Colleges + Campus Zone interactive filter list
 * - Campus overview control & hover tooltip
 */

const CATEGORY_LABELS = {
  academic: '教學 / 行政建築',
  dormitory: '學生 / 教職員宿舍',
  library: '圖書館',
  sports: '體育與康樂設施',
  dining: '餐飲 / 膳堂',
  medical: '醫療設施',
  transport: '交通樞紐',
  landmark: '校園地標 / 文化設施',
  campus_other: '校園配套建築',
  context: '周邊背景建築',
};

const ZONE_ORDER = [
  'central',
  'chung_chi',
  'new_asia',
  'united',
  'shaw',
  'morningside',
  'sh_ho',
  'wu_yee_sun',
  'lee_woo_sing',
  'cw_chu',
  'area39',
  'east_station',
];

const HK_WEEKDAYS = ['sun', 'mon', 'tue', 'wed', 'thu', 'fri', 'sat'];

/**
 * Evaluates whether a ueatwhat.com restaurant is currently open using Hong Kong Time (UTC+8).
 */
export function createHongKongOpenChecker(holidaysList = []) {
  const holidaySet = new Set(holidaysList || []);

  function getHKNowParts() {
    try {
      const fmt = new Intl.DateTimeFormat('en-CA', {
        timeZone: 'Asia/Hong_Kong',
        year: 'numeric',
        month: '2-digit',
        day: '2-digit',
        weekday: 'short',
        hour: '2-digit',
        minute: '2-digit',
        hour12: false,
      });
      const parts = {};
      for (const p of fmt.formatToParts(new Date())) {
        parts[p.type] = p.value;
      }
      const dateStr = `${parts.year}-${parts.month}-${parts.day}`;
      const wdMap = { Sun: 'sun', Mon: 'mon', Tue: 'tue', Wed: 'wed', Thu: 'thu', Fri: 'fri', Sat: 'sat' };
      const dayKey = wdMap[parts.weekday] || HK_WEEKDAYS[new Date().getDay()];
      const hh = parseInt(parts.hour, 10) % 24;
      const mm = parseInt(parts.minute, 10) || 0;
      return { dateStr, dayKey, mins: hh * 60 + mm };
    } catch {
      const d = new Date();
      return {
        dateStr: d.toISOString().slice(0, 10),
        dayKey: HK_WEEKDAYS[d.getDay()],
        mins: d.getHours() * 60 + d.getMinutes(),
      };
    }
  }

  function toMins(hhmm) {
    if (!hhmm || !hhmm.includes(':')) return -1;
    const [h, m] = hhmm.split(':').map(Number);
    return h * 60 + m;
  }

  function evalSlots(mins, slots, texts) {
    if (!slots || slots.length === 0) {
      return { open: false, state: 'red', label: texts.closedDay };
    }
    const sorted = [...slots].sort((a, b) => String(a.start).localeCompare(String(b.start)));
    for (const s of sorted) {
      const a = toMins(s.start);
      const b = toMins(s.end);
      if (a >= 0 && b >= 0 && mins >= a && mins <= b) {
        if (texts.closingSoon && b - mins <= 30 && s.end !== '23:59') {
          return { open: false, state: 'red', label: texts.closingSoon };
        }
        return { open: true, state: 'green', label: texts.open };
      }
    }
    const last = sorted[sorted.length - 1];
    const lastEnd = toMins(last.end);
    if (lastEnd >= 0 && mins > lastEnd) {
      return { open: false, state: 'red', label: texts.endedToday };
    }
    return { open: false, state: 'yellow', label: texts.laterToday };
  }

  function getStatus(rest) {
    const { dateStr, dayKey, mins } = getHKNowParts();
    const texts = {
      open: '營業中',
      closingSoon: '可能已停止點餐',
      laterToday: '稍後營業',
      endedToday: '今日已結束營業',
      closedDay: '今日休息',
    };
    const reg = rest.regularHours || {};
    if (!Object.values(reg).some((arr) => arr && arr.length > 0)) {
      return { open: false, state: 'red', label: '已停止營業' };
    }
    if (holidaySet.has(dateStr) && rest.holidayHours) {
      const hol = rest.holidayHours;
      if (hol.type === 'closed') return { open: false, state: 'red', label: '今日休息' };
      if (hol.type === 'special') return evalSlots(mins, hol.slots || [], texts);
    }
    return evalSlots(mins, reg[dayKey] || [], texts);
  }

  function getRouteStatus(route) {
    const { dateStr, dayKey, mins } = getHKNowParts();
    const isHol = holidaySet.has(dateStr);
    const isSun = dayKey === 'sun';
    const isSat = dayKey === 'sat';
    const isWeekday = !isSun && !isSat && !isHol;
    const isMonSatNonHol = !isSun && !isHol;
    const code = route.code;

    let slots = [];
    if (code === 'H') {
      slots = isSun || isHol ? [{ start: '08:20', end: '23:20' }] : [];
    } else if (code === 'N') {
      slots = isMonSatNonHol ? [{ start: '19:00', end: '23:30' }] : [];
    } else if (code === '上行') {
      slots = [{ start: '08:30', end: '23:00' }];
    } else if (code === '下行') {
      slots = isMonSatNonHol
        ? [{ start: '07:00', end: '08:15' }, { start: '08:45', end: '21:15' }]
        : [{ start: '08:45', end: '21:15' }];
    } else if (route.category === 'meet_class') {
      if (!isHol && !isSun) {
        if (code === '5') {
          slots = isWeekday ? [{ start: '09:18', end: '17:26' }] : isSat ? [{ start: '09:18', end: '13:26' }] : [];
        } else if (code === '6A') {
          slots = isWeekday ? [{ start: '09:10', end: '17:10' }] : isSat ? [{ start: '09:10', end: '13:10' }] : [];
        } else if (code === '6B') {
          slots = isWeekday ? [{ start: '12:20', end: '17:20' }] : [];
        } else if (code === '7') {
          slots = isWeekday ? [{ start: '08:18', end: '17:18' }] : isSat ? [{ start: '08:18', end: '13:18' }] : [];
        }
      }
    } else if (isMonSatNonHol && route.hours) {
      const m = route.hours.match(/(\d{2}:\d{2})\s*[–-]\s*(\d{2}:\d{2})/);
      if (m) slots = [{ start: m[1], end: m[2] }];
    }

    // Shuttle buses strictly show 2 states: 服務正常 (green) vs 服務時間已過 (red)
    for (const s of slots) {
      const a = toMins(s.start);
      const b = toMins(s.end);
      if (a >= 0 && b >= 0 && mins >= a && mins <= b) {
        return { open: true, state: 'green', label: '服務正常' };
      }
    }
    return { open: false, state: 'red', label: '服務時間已過' };
  }

  function isOpenNow(rest) {
    return getStatus(rest).open;
  }
  isOpenNow.getStatus = getStatus;
  isOpenNow.getRouteStatus = getRouteStatus;
  return isOpenNow;
}

export function initUI(featuresData, callbacks, isRestaurantOpen) {
  const checkOpen = isRestaurantOpen || createHongKongOpenChecker(featuresData.holidays);
  const { zones, buildings } = featuresData;
  const campusBuildings = buildings.filter((b) => b.campus);

  // Count buildings per zone
  const zoneCounts = {};
  for (const b of campusBuildings) {
    zoneCounts[b.zone] = (zoneCounts[b.zone] || 0) + 1;
  }

  // DOM refs
  const tooltipEl = document.getElementById('hover-tooltip');
  const ttZh = document.getElementById('tt-zh');
  const ttEn = document.getElementById('tt-en');
  const ttMeta = document.getElementById('tt-meta');

  const inspectorEl = document.getElementById('inspector');
  const inspZoneDot = document.getElementById('insp-zone-dot');
  const inspZoneName = document.getElementById('insp-zone-name');
  const inspZh = document.getElementById('insp-zh');
  const inspEn = document.getElementById('insp-en');
  const inspDesc = document.getElementById('insp-zone-desc');
  const inspCat = document.getElementById('insp-cat');
  const inspHeight = document.getElementById('insp-height');
  const inspElev = document.getElementById('insp-elev');
  const inspArea = document.getElementById('insp-area');
  const inspDining = document.getElementById('insp-dining');
  const inspDiningTitle = document.getElementById('insp-dining-title');
  const inspDiningList = document.getElementById('insp-dining-list');
  const inspClose = document.getElementById('insp-close');
  const inspFocus = document.getElementById('insp-focus');
  const inspZoneFilter = document.getElementById('insp-zone-filter');

  const searchInput = document.getElementById('search-input');
  const searchClear = document.getElementById('search-clear');
  const searchResults = document.getElementById('search-results');

  const drawerToggle = document.getElementById('drawer-toggle');
  const drawerBody = document.getElementById('drawer-body');
  const sidebarScroll = document.getElementById('sidebar-scroll');
  const zoneListEl = document.getElementById('zone-list');
  const zoneResetBtn = document.getElementById('zone-reset');
  const compassBtn = document.getElementById('compass-btn');
  const compassNeedle = document.getElementById('compass-needle');
  const btn3DToggle = document.getElementById('btn-3d-toggle');
  const pitchSlider = document.getElementById('pitch-slider');
  const pitchReadout = document.getElementById('pitch-readout');
  const btnZoomIn = document.getElementById('btn-zoom-in');
  const btnZoomOut = document.getElementById('btn-zoom-out');

  // Shuttle DOM refs
  const shuttleGridView = document.getElementById('shuttle-grid-view');
  const busOpenSummary = document.getElementById('bus-open-summary');
  const routeSectionsEl = document.getElementById('route-sections');
  const routeDetailEl = document.getElementById('route-detail');
  const routeBackBtn = document.getElementById('route-back-btn');
  const rdLivePill = document.getElementById('rd-live-pill');
  const rdBadgeEl = document.getElementById('rd-badge');
  const rdTitleEl = document.getElementById('rd-title');
  const rdEnEl = document.getElementById('rd-en');
  const rdDaysEl = document.getElementById('rd-days');
  const rdHoursEl = document.getElementById('rd-hours');
  const rdFreqEl = document.getElementById('rd-freq');
  const rdFareEl = document.getElementById('rd-fare');
  const rdNotesEl = document.getElementById('rd-notes');
  const rdStopsHeadEl = document.getElementById('rd-stops-head');
  const rdStopsEl = document.getElementById('rd-stops');
  const rdFollowBtn = document.getElementById('rd-follow-btn');
  const busPauseBtn = document.getElementById('bus-pause-btn');
  const followHudEl = document.getElementById('follow-hud');
  const fhBadgeEl = document.getElementById('fh-badge');
  const fhTitleEl = document.getElementById('fh-title');
  const fhSubEl = document.getElementById('fh-sub');
  const fhDriverBtn = document.getElementById('fh-driver-btn');
  const fhExitBtn = document.getElementById('fh-exit');

  // Driver's View HUD refs
  const driverHudEl = document.getElementById('driver-hud');
  const dvStopBannerEl = document.getElementById('dv-stop-banner');
  const dvBadgeEl = document.getElementById('dv-badge');
  const dvRouteNameEl = document.getElementById('dv-route-name');
  const dvSpeedEl = document.getElementById('dv-speed');
  const dvNextStopEl = document.getElementById('dv-next-stop');
  const dvNextDistEl = document.getElementById('dv-next-dist');
  const dvPauseBtn = document.getElementById('dv-pause-btn');
  const dvExitBtn = document.getElementById('dv-exit-btn');

  // Dining Tab DOM refs
  const diningGridView = document.getElementById('dining-grid-view');
  const diningOpenSummary = document.getElementById('dining-open-summary');
  const diningSectionsEl = document.getElementById('dining-sections');
  const diningDetailEl = document.getElementById('dining-detail');
  const diningBackBtn = document.getElementById('dining-back-btn');
  const toggleOpenOnly = document.getElementById('toggle-open-only');
  const ddStatusEl = document.getElementById('dd-status');
  const ddLogoEl = document.getElementById('dd-logo');
  const ddNameEl = document.getElementById('dd-name');
  const ddAliasEl = document.getElementById('dd-alias');
  const ddZoneEl = document.getElementById('dd-zone');
  const ddBuildingEl = document.getElementById('dd-building');
  const ddLocationEl = document.getElementById('dd-location');
  const ddTypesEl = document.getElementById('dd-types');
  const ddPriceRatingEl = document.getElementById('dd-price-rating');
  const ddHoursEl = document.getElementById('dd-hours');
  const ddFocusBtn = document.getElementById('dd-focus-btn');
  const ddOpenInspBtn = document.getElementById('dd-open-insp-btn');

  let currentBuilding = null;
  let activeZoneKey = null;
  let activeRouteCode = null;
  let activeDiningItem = null;
  let isPaused = false;
  let isFollowing = false;

  // --- Drawer tabs & collapse ---
  const drawerTabs = document.querySelectorAll('.drawer-tab');
  const tabShuttle = document.getElementById('tab-shuttle');
  const tabDining = document.getElementById('tab-dining');
  const tabCampus = document.getElementById('tab-campus');

  const compact = window.matchMedia('(max-width: 760px), (max-height: 520px)');
  function collapseDrawer(collapsed) {
    drawerBody.classList.toggle('collapsed', collapsed);
    drawerToggle.title = collapsed ? '展開面板' : '收起面板';
    drawerToggle.setAttribute('aria-label', drawerToggle.title);
    drawerToggle.setAttribute('aria-expanded', String(!collapsed));
  }
  collapseDrawer(compact.matches);
  compact.addEventListener('change', () => collapseDrawer(compact.matches));

  function setDrawerTab(tabName) {
    drawerTabs.forEach((btn) => {
      btn.classList.toggle('active', btn.dataset.tab === tabName);
      btn.setAttribute('aria-pressed', String(btn.dataset.tab === tabName));
    });
    tabShuttle.classList.toggle('hidden', tabName !== 'shuttle');
    tabDining.classList.toggle('hidden', tabName !== 'dining');
    tabCampus.classList.toggle('hidden', tabName !== 'campus');
    collapseDrawer(false);
    if (sidebarScroll) sidebarScroll.scrollTop = 0;
  }

  drawerTabs.forEach((btn) => {
    btn.addEventListener('click', () => setDrawerTab(btn.dataset.tab));
  });

  drawerToggle.addEventListener('click', () => {
    if (compact.matches && !inspectorEl.classList.contains('hidden')) {
      hideInspector();
      callbacks.onClearSelection();
    }
    if (compact.matches) hideStop();
    collapseDrawer(!drawerBody.classList.contains('collapsed'));
  });

  // --- Shuttle Bus Controls (Sectioned 3-Column Icon Tiles + Detail Sub-view) ---
  document.getElementById('toggle-shuttle').addEventListener('change', (e) => {
    callbacks.onShuttleToggle(e.target.checked);
  });
  const allStops = document.getElementById('toggle-stops');
  const busStops = document.getElementById('toggle-bus-stops');
  const miniStops = document.getElementById('toggle-minibus-stops');
  function syncStopLayers() {
    allStops.checked = busStops.checked && miniStops.checked;
    allStops.indeterminate = busStops.checked !== miniStops.checked;
    callbacks.onStopsToggle(busStops.checked, miniStops.checked);
  }
  busStops.addEventListener('change', syncStopLayers);
  miniStops.addEventListener('change', syncStopLayers);
  allStops.addEventListener('change', () => {
    busStops.checked = miniStops.checked = allStops.checked;
    syncStopLayers();
  });
  syncStopLayers();

  const busLiveBtn = document.getElementById('bus-live-btn');
  const liveSyncStatusEl = document.getElementById('live-sync-status');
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
  if (busLiveBtn) {
    busLiveBtn.addEventListener('click', () => {
      isLiveMode = !isLiveMode;
      busLiveBtn.classList.toggle('active', isLiveMode);
      busLiveBtn.setAttribute('aria-pressed', String(isLiveMode));
      if (playbackBarEl) playbackBarEl.classList.toggle('is-live', isLiveMode);
      if (isLiveMode) {
        renderLiveStatus();
        if (!liveClockTimer) liveClockTimer = setInterval(renderLiveStatus, 1000);
      } else {
        clearInterval(liveClockTimer);
        liveClockTimer = null;
        liveSyncStatusEl?.classList.add('hidden');
      }
      if (callbacks.onLiveModeToggle) callbacks.onLiveModeToggle(isLiveMode);
      if (activeSignStop && !sign.classList.contains('hidden')) renderStopEtas(activeSignStop);
    });
  }

  function syncPlaybackUI() {
    const lbl = isPaused ? '播放' : '暫停';
    busPauseBtn.textContent = lbl;
    if (dvPauseBtn) dvPauseBtn.textContent = lbl;
  }

  busPauseBtn.addEventListener('click', () => {
    isPaused = !isPaused;
    syncPlaybackUI();
    callbacks.onBusPauseToggle(isPaused);
  });

  if (dvPauseBtn) {
    dvPauseBtn.addEventListener('click', () => {
      isPaused = !isPaused;
      syncPlaybackUI();
      callbacks.onBusPauseToggle(isPaused);
    });
  }

  function setSpeedUI(speedVal) {
    document.querySelectorAll('.speed-btn').forEach((b) => {
      b.classList.toggle('active', parseFloat(b.dataset.speed) === speedVal);
    });
  }

  document.querySelectorAll('.speed-btn').forEach((btn) => {
    btn.addEventListener('click', () => {
      const s = parseFloat(btn.dataset.speed);
      setSpeedUI(s);
      callbacks.onBusSpeedChange(s);
    });
  });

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

  const allRoutes = featuresData.shuttleRoutes || [];
  const routeCards = new Map();
  const routesByCode = new Map();
  for (const r of allRoutes) routesByCode.set(r.code, r);

  const totalOpenBuses = allRoutes.filter(
    (r) => (checkOpen.getRouteStatus ? checkOpen.getRouteStatus(r).open : true)
  ).length;
  busOpenSummary.textContent = `服務中 ${totalOpenBuses} / ${allRoutes.length}`;

  routeSectionsEl.innerHTML = '';
  for (const sec of BUS_SECTION_ORDER) {
    const secRoutes = allRoutes.filter((r) => r.category === sec.key);
    if (!secRoutes.length) continue;

    const openInSec = secRoutes.filter(
      (r) => (checkOpen.getRouteStatus ? checkOpen.getRouteStatus(r).open : true)
    ).length;

    const groupEl = document.createElement('div');
    groupEl.className = 'icon-section-group';

    const hdr = document.createElement('div');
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
    hdr.innerHTML = `${titleHtml}<span class="section-open-count">${openInSec}/${secRoutes.length} 服務中</span>`;
    groupEl.appendChild(hdr);

    const grid = document.createElement('div');
    grid.className = 'icon-tile-grid bus-grid-4';

    for (const r of secRoutes) {
      const st = checkOpen.getRouteStatus ? checkOpen.getRouteStatus(r) : { state: 'green', label: '服務正常' };
      const tile = document.createElement('button');
      tile.className = 'icon-tile';
      tile.type = 'button';
      tile.title = `${r.code} ${r.zh} · ${st.label}`;
      const isCjk = /[\u4e00-\u9fff]/.test(r.code);
      const shortTitle = BUS_TILE_SHORT_NAMES[r.code] || r.zh;
      tile.innerHTML = `
        <div class="bus-tile-shield ${(r.textDark || ['2S', '下行'].includes(r.code)) ? 'dark-text' : ''}" style="background:${r.color}">
          <span class="bus-tile-code ${isCjk ? 'is-cjk' : ''}">${escapeHtml(r.code)}</span>
          <span class="tile-status-dot ${st.state}" aria-label="${escapeHtml(st.label)}"></span>
        </div>
        <div class="tile-title">${escapeHtml(shortTitle)}</div>
      `;
      tile.addEventListener('click', () => setActiveRoute(r.code, true));
      grid.appendChild(tile);
      routeCards.set(r.code, tile);
    }

    groupEl.appendChild(grid);
    routeSectionsEl.appendChild(groupEl);
  }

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
    fhDriverBtn.addEventListener('click', () => callbacks.onEnterDriverView?.());
  }
  if (dvExitBtn) {
    dvExitBtn.addEventListener('click', () => callbacks.onExitDriverView?.());
  }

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

  function setActiveRoute(code, shouldFrame = false) {
    activeRouteCode = code || null;
    if (activeRouteCode && routesByCode.has(activeRouteCode)) {
      const r = routesByCode.get(activeRouteCode);
      const st = checkOpen.getRouteStatus ? checkOpen.getRouteStatus(r) : { state: 'green', label: '服務正常' };
      rdLivePill.textContent = st.label;
      rdLivePill.className = `detail-live-pill ${st.state}`;
      rdBadgeEl.textContent = r.code;
      rdBadgeEl.style.background = r.gradient;
      rdBadgeEl.classList.toggle('dark-text', Boolean(r.textDark));
      rdBadgeEl.classList.toggle('is-cjk', /[\u4e00-\u9fff]/.test(r.code));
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

      renderOfficialUDiagram(rdStopsEl, r, (stopId) => callbacks.onFocusStop(stopId));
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

  // --- Campus Dining Tab (Sectioned 3-Column Icon Grid · ueatwhat.com 4 Zones) ---
  const UEAT_ZONE_ORDER = [
    { key: 'Front', label: '前山（崇基／善衡／晨興／大學站）' },
    { key: 'Central', label: '中央校園（本部／范克廉／富爾敦）' },
    { key: 'Peak', label: '山頂（新亞／聯合）' },
    { key: 'Back', label: '後山（逸夫／敬文／伍宜孫／和聲）' },
  ];

  const allRestaurants = [];
  for (const b of campusBuildings) {
    for (const r of b.restaurants || []) {
      allRestaurants.push({ r, b });
    }
  }

  function openDiningDetail(item, shouldFocus = true) {
    activeDiningItem = item;
    const { r, b } = item;
    const st = checkOpen.getStatus
      ? checkOpen.getStatus(r)
      : { open: checkOpen(r), state: checkOpen(r) ? 'green' : 'red', label: checkOpen(r) ? '營業中' : '今日關閉' };

    ddStatusEl.textContent = st.label;
    ddStatusEl.className = `rest-status ${st.state}`;
    ddStatusEl.style.background = '';
    ddStatusEl.style.color = '';

    ddLogoEl.src = r.logo || '';
    ddLogoEl.alt = r.name;
    ddNameEl.textContent = r.name;
    ddAliasEl.textContent = r.aliases && r.aliases.length ? `別稱：${r.aliases.join(' / ')}` : '';
    ddAliasEl.style.display = r.aliases && r.aliases.length ? 'block' : 'none';
    ddZoneEl.textContent = `位置分區：${r.ueatZoneZh || '校園'}`;

    ddBuildingEl.textContent = b.zh || b.en || '校園樓宇';
    ddLocationEl.textContent = r.location || '—';
    ddTypesEl.textContent = (r.types && r.types.join(' · ')) || '校園餐飲';
    const prParts = [];
    if (r.avgPrice) prParts.push(`人均 $${r.avgPrice}`);
    if (r.score && r.reviews > 0) prParts.push(`★ ${r.score} (${r.reviews})`);
    ddPriceRatingEl.textContent = prParts.length ? prParts.join(' · ') : '—';

    ddHoursEl.innerHTML = (r.scheduleRows || [])
      .map(
        (row) =>
          `<div class="rest-hour-row"><span>${escapeHtml(row.days)}</span><strong>${escapeHtml(row.hours)}</strong></div>`
      )
      .join('');

    diningGridView.classList.add('hidden');
    diningDetailEl.classList.remove('hidden');
    if (sidebarScroll) sidebarScroll.scrollTop = 0;

    if (shouldFocus) {
      callbacks.onSelectRestaurantBuilding(b, false);
    }
  }

  function closeDiningDetail() {
    activeDiningItem = null;
    diningDetailEl.classList.add('hidden');
    diningGridView.classList.remove('hidden');
  }

  function renderDiningGrid() {
    const openOnly = toggleOpenOnly.checked;
    const totalOpen = allRestaurants.filter(({ r }) => checkOpen(r)).length;
    diningOpenSummary.textContent = `營業中 ${totalOpen} / ${allRestaurants.length}`;

    diningSectionsEl.innerHTML = '';
    let renderedCount = 0;

    for (const zDef of UEAT_ZONE_ORDER) {
      const zoneItems = allRestaurants.filter(({ r }) => {
        if (r.ueatZone !== zDef.key) return false;
        if (openOnly && !checkOpen(r)) return false;
        return true;
      });
      if (!zoneItems.length) continue;
      renderedCount += zoneItems.length;

      const stateRank = { green: 0, yellow: 1, red: 2 };
      zoneItems.sort((a, b) => {
        const sa = checkOpen.getStatus ? stateRank[checkOpen.getStatus(a.r).state] ?? 2 : checkOpen(a.r) ? 0 : 2;
        const sb = checkOpen.getStatus ? stateRank[checkOpen.getStatus(b.r).state] ?? 2 : checkOpen(b.r) ? 0 : 2;
        return sa - sb;
      });

      const openInZone = zoneItems.filter(({ r }) => checkOpen(r)).length;
      const groupEl = document.createElement('div');
      groupEl.className = 'icon-section-group';

      const hdr = document.createElement('div');
      hdr.className = 'icon-section-header';
      hdr.innerHTML = `<span>${escapeHtml(zDef.label)}</span><span>${openInZone}/${zoneItems.length} 營業中</span>`;
      groupEl.appendChild(hdr);

      const grid = document.createElement('div');
      grid.className = 'icon-tile-grid';

      for (const item of zoneItems) {
        const { r, b } = item;
        const st = checkOpen.getStatus
          ? checkOpen.getStatus(r)
          : { open: checkOpen(r), state: checkOpen(r) ? 'green' : 'red', label: checkOpen(r) ? '營業中' : '今日關閉' };
        const tile = document.createElement('button');
        tile.type = 'button';
        tile.className = 'icon-tile';
        tile.title = `${r.name} · ${st.label}${r.location ? ` · ${r.location}` : ''}`;
        tile.innerHTML = `
          <div class="rest-tile-logo-wrap">
            <img src="${escapeHtml(r.logo)}" alt="${escapeHtml(r.shortName)}" loading="lazy" />
            <span class="tile-status-dot ${st.state}" aria-label="${escapeHtml(st.label)}"></span>
          </div>
          <div class="tile-title">${escapeHtml(r.shortName || r.name)}</div>
        `;
        tile.addEventListener('click', () => openDiningDetail(item, true));
        grid.appendChild(tile);
      }

      groupEl.appendChild(grid);
      diningSectionsEl.appendChild(groupEl);
    }

    if (renderedCount === 0) {
      diningSectionsEl.innerHTML = '<div class="search-item"><span class="si-en">目前時段暫無營業中餐廳</span></div>';
    }
  }

  toggleOpenOnly.addEventListener('change', () => renderDiningGrid());
  diningBackBtn.addEventListener('click', () => closeDiningDetail());
  ddFocusBtn.addEventListener('click', () => {
    if (activeDiningItem) callbacks.onFocusBuilding(activeDiningItem.b);
  });
  ddOpenInspBtn.addEventListener('click', () => {
    if (activeDiningItem) callbacks.onSelectRestaurantBuilding(activeDiningItem.b, true);
  });

  renderDiningGrid();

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

  // --- Layer toggles ---
  document.getElementById('toggle-contours').addEventListener('change', (e) => {
    callbacks.onContoursToggle(e.target.checked);
  });
  document.getElementById('toggle-labels').addEventListener('change', (e) => {
    callbacks.onLabelsToggle(e.target.checked);
  });
  document.getElementById('toggle-dining').addEventListener('change', (e) => {
    callbacks.onDiningLabelsToggle(e.target.checked);
  });
  document.getElementById('toggle-footpaths').addEventListener('change', (e) => {
    callbacks.onFootpathsToggle(e.target.checked);
  });
  document.getElementById('toggle-context').addEventListener('change', (e) => {
    callbacks.onContextToggle(e.target.checked);
  });

  const diningOnlyBtn = document.getElementById('dining-only-btn');
  let diningOnlyActive = false;
  function syncDiningOnlyUI(active) {
    diningOnlyActive = Boolean(active);
    diningOnlyBtn.classList.toggle('active', diningOnlyActive);
    diningOnlyBtn.setAttribute('aria-pressed', String(diningOnlyActive));
    diningOnlyBtn.textContent = diningOnlyActive ? '顯示全部樓宇' : '顯示餐飲樓宇';
    if (diningOnlyActive) {
      activeZoneKey = null;
      zoneChips.forEach((btn) => btn.classList.remove('active'));
      zoneResetBtn.classList.add('hidden');
    }
    callbacks.onDiningOnlyToggle(diningOnlyActive);
  }
  diningOnlyBtn.addEventListener('click', () => syncDiningOnlyUI(!diningOnlyActive));

  // --- Exaggeration slider ---
  const exagSlider = document.getElementById('exag-slider');
  const exagVal = document.getElementById('exag-val');
  exagSlider.addEventListener('input', () => {
    const val = parseFloat(exagSlider.value);
    const pct = 100 * (val - exagSlider.min) / (exagSlider.max - exagSlider.min);
    exagSlider.style.setProperty('--progress', pct + '%');
    exagVal.textContent = `${val.toFixed(1)}×`;
    callbacks.onExaggerationChange(val);
  });

  // --- Zone chips ---
  const zoneChips = new Map();
  for (const zKey of ZONE_ORDER) {
    const zInfo = zones[zKey];
    if (!zInfo) continue;
    const btn = document.createElement('button');
    btn.className = 'zone-chip';
    btn.type = 'button';
    btn.innerHTML = `
      <span class="zone-dot" style="background:${zInfo.accent}"></span>
      <span>${zInfo.zh.replace('（北部科研區）', '')}</span>
      <span class="zone-chip-count">${zoneCounts[zKey] || 0}</span>
    `;
    btn.addEventListener('click', () => {
      const next = activeZoneKey === zKey ? null : zKey;
      setActiveZone(next, true);
    });
    zoneListEl.appendChild(btn);
    zoneChips.set(zKey, btn);
  }

  zoneResetBtn.addEventListener('click', () => setActiveZone(null, false));

  function setActiveZone(zoneKey, flyToZone = false) {
    activeZoneKey = zoneKey;
    if (zoneKey && diningOnlyActive) syncDiningOnlyUI(false);
    zoneChips.forEach((btn, key) => {
      btn.classList.toggle('active', key === zoneKey);
    });
    zoneResetBtn.classList.toggle('hidden', !zoneKey);
    if (flyToZone && compact.matches) collapseDrawer(true);
    callbacks.onZoneFilterChange(zoneKey, flyToZone);
  }

  document.getElementById('btn-overview').addEventListener('click', () => {
    if (compact.matches) collapseDrawer(true);
    callbacks.onOverview();
  });

  // --- Apple Maps Draggable Compass (drag left/right to rotate, click to reset North) ---
  let compassDrag = null;
  compassBtn.addEventListener('pointerdown', (e) => {
    e.stopPropagation();
    compassDrag = { startX: e.clientX, lastX: e.clientX, moved: false };
    compassBtn.setPointerCapture?.(e.pointerId);
  });
  compassBtn.addEventListener('pointermove', (e) => {
    if (!compassDrag) return;
    const dx = e.clientX - compassDrag.lastX;
    compassDrag.lastX = e.clientX;
    if (Math.abs(e.clientX - compassDrag.startX) > 4) {
      compassDrag.moved = true;
    }
    if (compassDrag.moved) {
      callbacks.onRotateDelta(dx * 0.015);
    }
  });
  const endCompassDrag = (e) => {
    if (!compassDrag) return;
    const wasClick = !compassDrag.moved;
    compassDrag = null;
    if (compassBtn.hasPointerCapture?.(e.pointerId)) {
      compassBtn.releasePointerCapture(e.pointerId);
    }
    if (wasClick) callbacks.onResetNorth();
  };
  compassBtn.addEventListener('pointerup', endCompassDrag);
  compassBtn.addEventListener('pointercancel', endCompassDrag);

  // --- 3D Toggle & Pitch Angle Slider ---
  btn3DToggle.addEventListener('click', () => callbacks.onToggle3D());
  pitchSlider.addEventListener('input', () => {
    callbacks.onPitchChange(parseFloat(pitchSlider.value));
  });

  // --- Zoom +/- ---
  btnZoomIn.addEventListener('click', () => callbacks.onZoomIn());
  btnZoomOut.addEventListener('click', () => callbacks.onZoomOut());

  // Avoid rewriting the toolbar and forcing Safari to lay it out again
  // on every animation frame while only the buses are moving.
  let lastHeading, lastMode, lastPitch;
  function updateCameraControls({ is3D, pitchDeg, azimuth }) {
    const heading = (azimuth * 180 / Math.PI).toFixed(1);
    if (lastHeading !== heading) {
      compassNeedle.style.transform = `rotate(${heading}deg)`;
      lastHeading = heading;
    }
    if (lastMode !== is3D) {
      btn3DToggle.classList.toggle('active', is3D);
      btn3DToggle.textContent = is3D ? '2D' : '3D';
      btn3DToggle.title = is3D ? '切換回 2D 俯視地圖' : '切換至 3D 立體視角';
      lastMode = is3D;
    }
    const pitch = Math.max(0, Math.min(72, Math.round(pitchDeg)));
    if (lastPitch !== pitch) {
      pitchReadout.textContent = `${pitch}°`;
      lastPitch = pitch;
    }
    if (document.activeElement !== pitchSlider && pitchSlider.valueAsNumber !== pitch) {
      pitchSlider.value = String(pitch);
    }
  }

  // --- Station sign & per-route estimated arrival times ---
  const sign = document.getElementById('stop-detail');
  const signFace = sign.querySelector('canvas');
  const stopEtaListEl = document.getElementById('stop-eta-list');
  const stopEtaClockEl = document.getElementById('stop-eta-clock');
  const arrivals = arrivalsBoard(document.querySelector('.rail-board'));
  const transfer = sign.querySelector('.rail-transfer');
  transfer.addEventListener('click',callbacks.onFocusRail);
  let activeSignStop = null;
  let stopEtaTimer = null;

  function renderStopEtas(stop) {
    if (!stop || !stopEtaListEl || !callbacks.getStopLiveEtas) return;
    const { clockText, liveMode: isLive, items } = callbacks.getStopLiveEtas(stop.id);
    if (stopEtaClockEl) {
      stopEtaClockEl.textContent = `${clockText.slice(0, 5)}${isLive ? ' · 實時' : ' · 時刻預估'}`;
    }
    if (!items.length) {
      stopEtaListEl.innerHTML = '<div class="stop-eta-empty">暫無路線資料</div>';
      return;
    }
    stopEtaListEl.innerHTML = '';
    for (const item of items) {
      const r = item.route;
      const eta = item.eta;
      const row = document.createElement('button');
      row.type = 'button';
      row.className = 'stop-eta-row';
      const darkText = Boolean(r.textDark || ['2S', '下行'].includes(r.code));
      const isCjk = /[\u4e00-\u9fff]/.test(r.code);

      let etaMain = '服務已過';
      let etaSub = '';
      let etaCls = 'is-ended';
      let subMeta = r.hours || '';
      if (eta) {
        if (eta.waitSec <= 45) {
          etaMain = '即將到達';
          etaCls = 'is-soon';
        } else if (eta.etaMin < 60) {
          etaMain = `約 ${eta.etaMin} 分`;
          etaSub = eta.arrTimeLabel;
          etaCls = 'is-upcoming';
        } else {
          etaMain = eta.arrTimeLabel;
          etaSub = '稍後班次';
          etaCls = 'is-later';
        }
        const metaParts = [`${eta.depLabel} 開出`];
        if (eta.variantLabel) metaParts.push(eta.variantLabel);
        subMeta = metaParts.join(' · ');
      }

      row.innerHTML = `
        <span class="stop-eta-badge ${darkText ? 'dark-text' : ''} ${isCjk ? 'is-cjk' : ''}" style="background:${r.color}">${escapeHtml(r.code)}</span>
        <span class="stop-eta-info">
          <strong>${escapeHtml(r.zh)}</strong>
          <small>${escapeHtml(subMeta)}</small>
        </span>
        <span class="stop-eta-time ${etaCls}">
          <strong>${escapeHtml(etaMain)}</strong>
          ${etaSub ? `<small>${escapeHtml(etaSub)}</small>` : ''}
        </span>
      `;
      row.addEventListener('click', () => {
        setDrawerTab('shuttle');
        setActiveRoute(r.code, true);
      });
      stopEtaListEl.appendChild(row);
    }
  }

  function clearStopEtaTimer() {
    if (stopEtaTimer) {
      clearInterval(stopEtaTimer);
      stopEtaTimer = null;
    }
  }

  function showRail() {
    hideInspector();
    hideTooltip();
    clearStopEtaTimer();
    activeSignStop = null;
    sign.classList.add('hidden');
    delete sign.dataset.kind;
    if (compact.matches) collapseDrawer(true);
    arrivals.show();
  }
  function hideStop() {
    arrivals.hide();
    clearStopEtaTimer();
    activeSignStop = null;
    sign.classList.add('hidden');
    delete sign.dataset.kind;
  }
  function showStop(stop) {
    arrivals.hide();
    transfer.hidden = !['station','pslb_station','piazza'].includes(stop.id);
    hideInspector();
    hideTooltip();
    if (compact.matches) collapseDrawer(true);
    paintSign(signFace, stop, 3);
    activeSignStop = stop;
    renderStopEtas(stop);
    clearStopEtaTimer();
    stopEtaTimer = setInterval(() => {
      if (activeSignStop && !sign.classList.contains('hidden')) renderStopEtas(activeSignStop);
    }, 10000);
    sign.dataset.kind = stop.kind;
    sign.classList.remove('hidden');
  }
  sign.querySelector('.sign-close').addEventListener('click', hideStop);
  for (const input of [allStops, busStops, miniStops]) {
    input.addEventListener('change', () => {
      if (sign.dataset.kind === 'bus' && !busStops.checked ||
          sign.dataset.kind === 'minibus' && !miniStops.checked) hideStop();
    });
  }
  document.addEventListener('keydown', e => {
    if (e.key === 'Escape') hideStop();
  });

  // --- Inspector ---
  inspClose.addEventListener('click', () => {
    hideInspector();
    callbacks.onClearSelection();
  });

  inspFocus.addEventListener('click', () => {
    if (currentBuilding) callbacks.onFocusBuilding(currentBuilding);
  });

  inspZoneFilter.addEventListener('click', () => {
    if (!currentBuilding) return;
    const z = currentBuilding.zone;
    setActiveZone(activeZoneKey === z ? null : z, false);
  });

  function showInspector(b) {
    hideStop();
    if (compact.matches) collapseDrawer(true);
    currentBuilding = b;
    const zInfo = zones[b.zone] || zones.central;

    inspZoneDot.style.background = zInfo.accent;
    inspZoneName.textContent = `${zInfo.zh} · ${zInfo.en}`;
    inspZh.textContent = b.zh || b.en || `${zInfo.zh}建築`;
    inspEn.textContent = b.zh && b.en ? b.en : b.en ? '' : zInfo.en;
    inspDesc.textContent = zInfo.desc || '';

    inspCat.textContent = CATEGORY_LABELS[b.cat] || '校園建築';
    inspHeight.textContent = b.lv ? `${b.lv} 層 · 約 ${b.h} m` : `約 ${b.h} m`;
    inspElev.textContent = `${b.gElev.toFixed(1)} m PD`;
    inspArea.textContent = `${b.area.toLocaleString()} m²`;

    // Render embedded ueatwhat.com restaurants & opening hours if present in this building
    const rests = b.restaurants || [];
    inspectorEl.classList.toggle('has-dining', rests.length > 0);
    if (rests.length > 0) {
      const openCnt = rests.filter((r) => checkOpen(r)).length;
      inspDiningTitle.textContent = `樓內餐廳（${rests.length} 間 · 營業中 ${openCnt}）`;
      inspDiningList.innerHTML = rests
        .map((r) => {
          const st = checkOpen.getStatus
            ? checkOpen.getStatus(r)
            : { state: checkOpen(r) ? 'green' : 'red', label: checkOpen(r) ? '營業中' : '今日關閉' };
          const statusCls = st.state;
          const statusTxt = st.label;
          const aliasHtml =
            r.aliases && r.aliases.length
              ? `<span class="rest-alias">（${escapeHtml(r.aliases.join(' / '))}）</span>`
              : '';
          const metaParts = [];
          if (r.types && r.types.length) metaParts.push(r.types.join(' · '));
          if (r.avgPrice) metaParts.push(`人均 $${r.avgPrice}`);
          if (r.score && r.reviews > 0) metaParts.push(`★ ${r.score} (${r.reviews})`);

          const rowsHtml = (r.scheduleRows || [])
            .map(
              (row) =>
                `<div class="rest-hour-row"><span>${escapeHtml(row.days)}</span><strong>${escapeHtml(row.hours)}</strong></div>`
            )
            .join('');

          return `
            <div class="rest-card">
              <div class="rest-top">
                <div class="rest-name">${escapeHtml(r.name)}${aliasHtml}</div>
                <span class="rest-status ${statusCls}">${statusTxt}</span>
              </div>
              ${r.location ? `<div class="rest-loc">位置：${escapeHtml(r.location)}</div>` : ''}
              ${metaParts.length ? `<div class="rest-meta">${escapeHtml(metaParts.join(' · '))}</div>` : ''}
              <div class="rest-hours">${rowsHtml}</div>
            </div>
          `;
        })
        .join('');
      inspDining.classList.remove('hidden');
    } else {
      inspDining.classList.add('hidden');
      inspDiningList.innerHTML = '';
    }

    inspectorEl.classList.remove('hidden');
  }

  function hideInspector() {
    currentBuilding = null;
    inspectorEl.classList.add('hidden');
  }

  // --- Hover Tooltip (Building, Bus, or Bus Stop) ---
  function positionTooltip(clientX, clientY) {
    tooltipEl.classList.remove('hidden');
    const maxX = window.innerWidth - 280;
    const maxY = window.innerHeight - 96;
    tooltipEl.style.left = `${Math.min(clientX, maxX)}px`;
    tooltipEl.style.top = `${Math.min(clientY, maxY)}px`;
  }

  function showTooltip(b, clientX, clientY) {
    const zInfo = zones[b.zone] || zones.central;
    ttZh.textContent = b.zh || b.en || `${zInfo.zh}建築`;
    ttEn.textContent = b.zh && b.en ? b.en : '';
    ttEn.style.display = b.zh && b.en ? 'block' : 'none';
    const rests = b.restaurants || [];
    if (rests.length > 0) {
      const openCnt = rests.filter((r) => checkOpen(r)).length;
      ttMeta.textContent = `${zInfo.zh} · 內設 ${rests.length} 間餐廳（營業中 ${openCnt}）· 點擊查營業時間`;
    } else {
      ttMeta.textContent = `${zInfo.zh} · 海拔 ${b.gElev.toFixed(0)}m · 點擊查看詳情`;
    }
    positionTooltip(clientX, clientY);
  }

  function showBusTooltip(busEntry, clientX, clientY) {
    const r = busEntry.route;
    const veh = r.vehicle === 'minibus' ? '收費小巴' : '校巴';
    ttZh.textContent = `${veh} ${r.code} · ${r.zh}`;
    const etaStr =
      busEntry.nextStopEtaSec != null && busEntry.dwellTimer <= 0
        ? `（約 ${Math.max(1, Math.round(busEntry.nextStopEtaSec / 60))} 分鐘）`
        : '';
    const sub =
      busEntry.dwellTimer > 0
        ? `停靠中：${busEntry.currentStopName}`
        : `下一站：${busEntry.nextStop ? `${busEntry.nextStop.zh}${etaStr}` : r.en}`;
    ttEn.textContent = sub;
    ttEn.style.display = 'block';
    if (busEntry.depLabel) {
      const vPart = busEntry.variantLabel ? ` · ${busEntry.variantLabel}` : '';
      ttMeta.textContent = `${busEntry.depLabel} 開出${vPart} · 點擊跟隨`;
    } else if (busEntry.variantLabel) {
      ttMeta.textContent = `本班次：${busEntry.variantLabel} · 點擊跟隨`;
    } else {
      ttMeta.textContent = `${r.hours} · ${r.fare.split('（')[0]} · 點擊跟隨`;
    }
    positionTooltip(clientX, clientY);
  }

  function showStopTooltip(stop, clientX, clientY) {
    const isMinibus = stop.kind === 'minibus';
    ttZh.textContent = stop.zh;
    ttEn.textContent = stop.en || '';
    ttEn.style.display = stop.en ? 'block' : 'none';
    const routePrefix = isMinibus ? '收費穿梭小巴' : '途經校巴路線';
    ttMeta.textContent = `${routePrefix}：${(stop.routes || []).join(' · ')}`;
    positionTooltip(clientX, clientY);
  }

  function hideTooltip() {
    tooltipEl.classList.add('hidden');
  }

  // --- Bilingual Building & Restaurant Search ---
  const searchableBuildings = campusBuildings
    .filter((b) => b.zh || b.en)
    .map((b) => {
      const z = zones[b.zone] || zones.central;
      return {
        kind: 'building',
        b,
        z,
        title: b.zh || b.en,
        sub: b.zh && b.en ? b.en : '',
        badge: z.zh.replace('（北部科研區）', ''),
        haystack: `${b.zh} ${b.en} ${z.zh} ${z.en}`.toLowerCase(),
      };
    });

  const searchableRestaurants = [];
  for (const b of campusBuildings) {
    const z = zones[b.zone] || zones.central;
    for (const r of b.restaurants || []) {
      const aliases = (r.aliases || []).join(' ');
      const types = (r.types || []).join(' ');
      searchableRestaurants.push({
        kind: 'restaurant',
        b,
        r,
        z,
        title: r.name,
        sub: `${b.zh || b.en}${r.location ? ` · ${r.location}` : ''}`,
        badge: '餐廳',
        haystack: `${r.name} ${aliases} ${types} ${r.location || ''} ${b.zh} ${b.en}`.toLowerCase(),
      });
    }
  }

  const railStation = {
    kind: 'rail', title: '大學站', badge: '東鐵綫', sub: 'University Station · 列車到站時間',
    haystack: '大學站 大学站 港鐵 港铁 東鐵綫 東鐵線 东铁线 east rail line mtr university station uni',
  };
  const searchable = [railStation, ...searchableRestaurants, ...searchableBuildings];

  function renderSearch(query) {
    const q = query.trim().toLowerCase();
    searchClear.classList.toggle('hidden', !q);
    if (!q) {
      searchResults.classList.add('hidden');
      searchResults.innerHTML = '';
      return;
    }

    const matches = searchable
      .filter((item) => item.haystack.includes(q))
      .sort((a, b) => {
        const aStarts = a.title.toLowerCase().startsWith(q) ? 0 : 1;
        const bStarts = b.title.toLowerCase().startsWith(q) ? 0 : 1;
        const aKind = a.kind === 'restaurant' ? 0 : 1;
        const bKind = b.kind === 'restaurant' ? 0 : 1;
        if (a.kind === 'rail' || b.kind === 'rail') return Number(b.kind==='rail')-Number(a.kind==='rail');
        return aStarts - bStarts || aKind - bKind || b.b.area - a.b.area;
      })
      .slice(0, 14);

    if (!matches.length) {
      searchResults.innerHTML = `<div class="search-item"><span class="si-en">未找到符合「${escapeHtml(query)}」的樓宇或餐廳</span></div>`;
      searchResults.classList.remove('hidden');
      return;
    }

    searchResults.innerHTML = '';
    for (const item of matches) {
      const row = document.createElement('div');
      row.className = 'search-item';
      const isRest = item.kind === 'restaurant';
      const restSt = isRest && checkOpen.getStatus ? checkOpen.getStatus(item.r) : null;
      const statusBadge = isRest
        ? restSt && restSt.state === 'green'
          ? `<span class="si-zone dining">餐廳 · ${escapeHtml(restSt.label)}</span>`
          : `<span class="si-zone">餐廳 · ${escapeHtml(restSt ? restSt.label : '今日關閉')}</span>`
        : `<span class="si-zone">${escapeHtml(item.badge)}</span>`;
      row.innerHTML = `
        <div class="si-row">
          <span class="si-zh">${escapeHtml(item.title)}</span>
          ${statusBadge}
        </div>
        ${item.sub ? `<div class="si-en">${escapeHtml(item.sub)}</div>` : ''}
      `;
      row.addEventListener('click', () => {
        searchResults.classList.add('hidden');
        searchInput.blur();
        searchInput.value = item.title;
        searchClear.classList.remove('hidden');
        if (item.kind === 'rail') {
          callbacks.onFocusRail();
        } else if (item.kind === 'restaurant') {
          setDrawerTab('dining');
          openDiningDetail({ r: item.r, b: item.b }, true);
        } else {
          callbacks.onSearchSelectBuilding(item.b);
        }
      });
      searchResults.appendChild(row);
    }
    searchResults.classList.remove('hidden');
  }

  searchInput.addEventListener('input', () => renderSearch(searchInput.value));
  searchInput.addEventListener('focus', () => {
    if (searchInput.value.trim()) renderSearch(searchInput.value);
  });
  searchClear.addEventListener('click', () => {
    searchInput.value = '';
    renderSearch('');
    searchInput.focus();
  });
  document.addEventListener('click', (e) => {
    if (!e.target.closest('.search-wrap')) {
      searchResults.classList.add('hidden');
    }
  });

  function setDriverMode(active) {
    document.body.classList.toggle('driver-mode', Boolean(active));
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

  function syncExaggerationUI(val) {
    exagSlider.value = String(val);
    const pct = 100 * (Number(val) - exagSlider.min) / (exagSlider.max - exagSlider.min);
    exagSlider.style.setProperty('--progress', pct + '%');
    exagVal.textContent = `${Number(val).toFixed(1)}×`;
  }

  return {
    showRail,
    showStop,
    hideStop,
    showInspector,
    hideInspector,
    showTooltip,
    showBusTooltip,
    showStopTooltip,
    hideTooltip,
    setActiveZone,
    setActiveRoute,
    setDrawerTab,
    updateFollowHud,
    updateLiveStatus(feed) {
      lastMtrFeed = feed;
      if (isLiveMode) renderLiveStatus();
    },
    setDriverMode,
    updateDriverHud,
    syncExaggerationUI,
    updateCameraControls,
  };
}

function renderOfficialUDiagram(container, route, onClickStop) {
  const diag = route.diagram;
  container.innerHTML = '';
  if (!diag) return;

  // Full-width white notch chevrons slicing cleanly across the colored track (official PDF style)
  const CHEV_RIGHT_SVG = `<svg class="u-chev u-chev-top" viewBox="0 0 11 10" aria-hidden="true"><polygon points="0,0 4.2,5 0,10 6.2,10 10.4,5 6.2,0" fill="#ffffff"/></svg>`;
  const CHEV_UP_SVG = (cls) =>
    `<svg class="u-chev ${cls}" viewBox="0 0 10 11" aria-hidden="true"><polygon points="0,4.8 5,0.6 10,4.8 10,11 5,6.8 0,11" fill="#ffffff"/></svg>`;
  const CHEV_DOWN_SVG = (cls) =>
    `<svg class="u-chev ${cls}" viewBox="0 0 10 11" aria-hidden="true"><polygon points="0,0 5,4.2 10,0 10,6.2 5,10.4 0,6.2" fill="#ffffff"/></svg>`;
  const DETOUR_LEFT_SVG = `<svg class="u-detour-loop u-detour-left" viewBox="0 0 24 30" aria-hidden="true"><path d="M 24 4 L 11 4 A 7 11 0 0 0 11 26 L 24 26" fill="none" stroke="var(--rc)" stroke-width="2.6" stroke-dasharray="4.5 3.2" stroke-linecap="butt"/></svg>`;
  const DETOUR_RIGHT_SVG = `<svg class="u-detour-loop u-detour-right" viewBox="0 0 24 30" aria-hidden="true"><path d="M 0 4 L 13 4 A 7 11 0 0 1 13 26 L 0 26" fill="none" stroke="var(--rc)" stroke-width="2.6" stroke-dasharray="4.5 3.2" stroke-linecap="butt"/></svg>`;
  const COND_LEGEND_SVG = `<svg class="u-legend-detour" width="17" height="14" viewBox="0 0 22 18" aria-hidden="true"><line x1="18" y1="0" x2="18" y2="18" stroke="var(--rc)" stroke-width="4"/><path d="M 16 3 L 9 3 A 4.5 6 0 0 0 9 15 L 16 15" fill="none" stroke="var(--rc)" stroke-width="2" stroke-dasharray="3 2"/><circle cx="5.5" cy="9" r="3.6" fill="#ffffff" stroke="#111111" stroke-width="1.8"/></svg>`;
  const FIRST_STOP_SVG = (cls, size = 15) =>
    `<svg class="${cls}" width="${size}" height="${size}" viewBox="0 0 24 24" aria-hidden="true"><circle cx="12" cy="12" r="10.2" fill="#ffffff" stroke="#111111" stroke-width="2.6"/><circle cx="12" cy="12" r="5.6" fill="#111111"/></svg>`;
  const LAST_STOP_SVG = (cls, w = 9, h = 20) =>
    `<svg class="${cls}" width="${w}" height="${h}" viewBox="0 0 14 30" aria-hidden="true"><rect x="2" y="2" width="10" height="26" rx="5" fill="#9ca3af" stroke="#111111" stroke-width="2.6"/></svg>`;

  const root = document.createElement('div');
  root.className = 'cuhk-u-diagram';
  root.style.setProperty('--rc', route.borderColor || route.color || '#822E6B');

  // 1. Official Top U-Arch with compact white Directional Chevrons inside the track
  const topArch = document.createElement('div');
  topArch.className = 'u-top-arch';
  topArch.innerHTML = `${CHEV_RIGHT_SVG}${CHEV_UP_SVG('u-chev-tl')}${CHEV_DOWN_SVG('u-chev-tr')}`;
  root.appendChild(topArch);

  // 2. 3-Column Body: Stop Labels Strictly OUTSIDE the Left/Right Colored Tracks
  const body = document.createElement('div');
  body.className = 'u-body';

  const condCfg = CONDITIONAL_STOPS[route.code] || null;
  let hasCondStop = false;
  const formatStopLabel = (s) => {
    if (isConditionalStop(route.code, s.id)) {
      hasCondStop = true;
      const tip = condCfg ? ` title="${escapeHtml(condCfg.shortNote)}"` : '';
      return `<span class="u-cond-box"${tip}>${escapeHtml(s.zh)}</span>`;
    }
    return `<span>${escapeHtml(s.zh)}</span>`;
  };

  const leftCol = document.createElement('div');
  leftCol.className = 'u-col u-col-left';
  // Left track travels UPWARD (bottom -> top), so reverse for top-to-bottom DOM rendering
  const leftDisplay = [...(diag.leftUp || [])].reverse();
  for (const s of leftDisplay) {
    const cond = isConditionalStop(route.code, s.id);
    const btn = document.createElement('button');
    btn.type = 'button';
    btn.className = `u-stop-btn${cond ? ' is-conditional' : ''}`;
    btn.innerHTML = `${formatStopLabel(s)}${cond ? DETOUR_LEFT_SVG : ''}<span class="u-stop-dot"></span>`;
    btn.addEventListener('click', () => onClickStop(s.id));
    leftCol.appendChild(btn);
  }

  const centerVoid = document.createElement('div');
  centerVoid.className = 'u-center-void';

  const rightCol = document.createElement('div');
  rightCol.className = 'u-col u-col-right';
  // Right track travels DOWNWARD (top -> bottom)
  for (const s of diag.rightDown || []) {
    const cond = isConditionalStop(route.code, s.id);
    const btn = document.createElement('button');
    btn.type = 'button';
    btn.className = `u-stop-btn${cond ? ' is-conditional' : ''}`;
    btn.innerHTML = `${cond ? DETOUR_RIGHT_SVG : ''}<span class="u-stop-dot"></span>${formatStopLabel(s)}`;
    btn.addEventListener('click', () => onClickStop(s.id));
    rightCol.appendChild(btn);
  }

  body.appendChild(leftCol);
  body.appendChild(centerVoid);
  body.appendChild(rightCol);
  root.appendChild(body);

  // 3. Official Bottom Inward Hooks + White Cutout Arrows + First Stop (◎) & Last Stop (⬮)
  // For Route 8, also branch out the official PDF dashed Non-Teaching-Day spur (大學站廣場 -> 崇基教學樓)
  const isRoute8Branch = route.code === '8';
  const bottomArea = document.createElement('div');
  bottomArea.className = `u-bottom-area${isRoute8Branch ? ' has-branch' : ''}`;

  const bottomHooks = document.createElement('div');
  bottomHooks.className = 'u-bottom-hooks';
  bottomHooks.innerHTML = `
    <div class="u-hook-left">${CHEV_UP_SVG('u-chev-bl')}${FIRST_STOP_SVG('u-icon-start', 15)}</div>
    <div class="u-hook-right">${CHEV_DOWN_SVG('u-chev-br')}${LAST_STOP_SVG('u-icon-end', 9, 20)}</div>
  `;
  bottomArea.appendChild(bottomHooks);

  if (isRoute8Branch) {
    hasCondStop = true;
    const branchEl = document.createElement('div');
    branchEl.className = 'u-alt-branch';
    branchEl.innerHTML = `
      <svg class="u-alt-branch-svg" viewBox="0 0 24 58" aria-hidden="true">
        <path d="M 0 5 L 11 5 Q 17 5 17 12 L 17 50" fill="none" stroke="var(--rc)" stroke-width="2.6" stroke-dasharray="4.5 3.2" stroke-linecap="butt"/>
      </svg>
      <div class="u-alt-tag">非教學日</div>
      <button type="button" class="u-alt-stop is-mid" data-stop-id="piazza" title="非教學日停靠">
        <span class="u-alt-dot"></span><span>大學站廣場</span>
      </button>
      <button type="button" class="u-alt-stop is-end" data-stop-id="cct" title="非教學日終點">
        ${LAST_STOP_SVG('u-alt-end-icon', 8, 17)}<span>崇基教學樓</span>
      </button>
    `;
    branchEl.querySelectorAll('.u-alt-stop').forEach((b) => {
      b.addEventListener('click', () => onClickStop(b.dataset.stopId));
    });
    bottomArea.appendChild(branchEl);
  }
  root.appendChild(bottomArea);

  // 4. Bottom Terminus Name(s) neatly close underneath the hooks
  const bottomLabels = document.createElement('div');
  bottomLabels.className = `u-bottom-labels ${diag.sameTerminus ? '' : 'two-stops'}${isRoute8Branch ? ' has-branch' : ''}`;

  if (diag.sameTerminus) {
    const cond = isConditionalStop(route.code, diag.start.id);
    const btn = document.createElement('button');
    btn.type = 'button';
    btn.className = `u-term-btn${cond ? ' is-conditional' : ''}`;
    btn.innerHTML = formatStopLabel(diag.start);
    btn.addEventListener('click', () => onClickStop(diag.start.id));
    bottomLabels.appendChild(btn);
  } else {
    const startCond = isConditionalStop(route.code, diag.start.id);
    const startBtn = document.createElement('button');
    startBtn.type = 'button';
    startBtn.className = `u-term-btn${startCond ? ' is-conditional' : ''}`;
    startBtn.innerHTML = formatStopLabel(diag.start);
    startBtn.addEventListener('click', () => onClickStop(diag.start.id));

    const endCond = isConditionalStop(route.code, diag.end.id);
    const endBtn = document.createElement('button');
    endBtn.type = 'button';
    endBtn.className = `u-term-btn${endCond ? ' is-conditional' : ''}`;
    endBtn.innerHTML = isRoute8Branch
      ? `${formatStopLabel(diag.end)}<small class="u-term-sub">教學日</small>`
      : formatStopLabel(diag.end);
    endBtn.addEventListener('click', () => onClickStop(diag.end.id));

    bottomLabels.appendChild(startBtn);
    bottomLabels.appendChild(endBtn);
  }
  root.appendChild(bottomLabels);

  // 5. Official CUHK Legend Key (matching transport.cuhk.edu.hk PDFs)
  const legend = document.createElement('div');
  legend.className = 'u-legend';
  const condKeyHtml = hasCondStop
    ? `<span class="u-legend-item" title="${escapeHtml(condCfg ? condCfg.shortNote : '')}">${COND_LEGEND_SVG}部分班次</span>`
    : '';
  legend.innerHTML = `
    <div class="u-legend-keys">
      <span class="u-legend-item">${FIRST_STOP_SVG('', 13)}起點</span>
      <span class="u-legend-item">${LAST_STOP_SVG('', 7, 15)}終點</span>
      ${condKeyHtml}
    </div>
    <span class="u-legend-hint">點擊站名定位</span>
  `;
  root.appendChild(legend);

  container.appendChild(root);
}

function escapeHtml(str) {
  return String(str)
    .replaceAll('&', '&amp;')
    .replaceAll('<', '&lt;')
    .replaceAll('>', '&gt;')
    .replaceAll('"', '&quot;');
}
