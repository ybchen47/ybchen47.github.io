import { initDiningPanel } from './diningPanel.js';
import { initInspector } from './inspector.js';
import { initMapControls } from './mapControls.js';
import { createHongKongOpenChecker } from './openHours.js';
import { initSearch } from './search.js';
import { initShuttlePanel } from './shuttlePanel.js';
import { initStopPanel } from './stopPanel.js';

export { createHongKongOpenChecker };

export function initUI(featuresData, callbacks, isRestaurantOpen) {
  const doc = document;
  const checkOpen = isRestaurantOpen || createHongKongOpenChecker(featuresData.holidays);
  const { zones, buildings } = featuresData;
  const campusBuildings = buildings.filter((b) => b.campus);
  const restaurants = campusBuildings.flatMap(b => (b.restaurants || []).map(r => ({ b, r })));
  const launcher = doc.getElementById('drawer-launcher');
  launcher.querySelector('img').src = doc.getElementById('map-icon').href;
  const drawerToggle = doc.getElementById('drawer-toggle');
  const drawerBody = doc.getElementById('drawer-body');
  const sidebarScroll = doc.getElementById('sidebar-scroll');

  // --- Drawer tabs & collapse ---
  const drawerTabs = doc.querySelectorAll('.drawer-tab');
  const tabShuttle = doc.getElementById('tab-shuttle');
  const tabDining = doc.getElementById('tab-dining');
  const tabSports = doc.getElementById('tab-sports');
  const tabCampus = doc.getElementById('tab-campus');
  const tabRoute = doc.getElementById('tab-route');

  const compact = doc.defaultView.matchMedia('(max-width: 760px), (max-height: 520px)');
  function collapseDrawer(collapsed) {
    drawerBody.classList.toggle('collapsed', collapsed);
    launcher.title = collapsed ? '展開搜尋及地圖面板' : '收起面板';
    launcher.setAttribute('aria-label', launcher.title);
    launcher.setAttribute('aria-expanded', String(!collapsed));
    if (collapsed) doc.getElementById('search-results').classList.add('hidden');
    drawerToggle.setAttribute('aria-expanded', String(!collapsed));
  }
  collapseDrawer(true);
  compact.addEventListener('change', () => {
    if (compact.matches) collapseDrawer(true);
  });

  function setDrawerTab(tabName) {
    drawerTabs.forEach((btn) => {
      btn.classList.toggle('active', btn.dataset.tab === tabName);
      btn.setAttribute('aria-pressed', String(btn.dataset.tab === tabName));
    });
    tabShuttle.classList.toggle('hidden', tabName !== 'shuttle');
    tabDining.classList.toggle('hidden', tabName !== 'dining');
    tabSports?.classList.toggle('hidden', tabName !== 'sports');
    tabCampus.classList.toggle('hidden', tabName !== 'campus');
    tabRoute?.classList.toggle('hidden', tabName !== 'route');
    collapseDrawer(false);
    if (tabName === 'dining') dining.ensureRendered();
    if (tabName === 'shuttle') callbacks.onEnsureShuttle?.();
    if (tabName === 'sports') callbacks.onEnsureSports?.();
    if (tabName === 'route') callbacks.onEnsureRouting?.();
    if (sidebarScroll) sidebarScroll.scrollTop = 0;
  }

  drawerTabs.forEach((btn) => {
    btn.addEventListener('click', () => setDrawerTab(btn.dataset.tab));
  });

  const common = { doc, callbacks, compact, collapseDrawer };
  const controls = initMapControls({ ...common, zones, campusBuildings });
  const inspector = initInspector({ ...common, zones, checkOpen, toggleZone: controls.toggleZone });
  const stops = initStopPanel({
    ...common,
    hideInspector: inspector.hideInspector,
    hideTooltip: inspector.hideTooltip,
    selectRoute(code) {
      setDrawerTab('shuttle');
      shuttle.setActiveRoute(code, true);
    },
  });
  const shuttle = initShuttlePanel({
    ...common, checkOpen, sidebarScroll,
    allRoutes: featuresData.shuttleRoutes || [],
    refreshStopEtas: stops.refreshStopEtas,
  });
  const dining = initDiningPanel({ doc, callbacks, checkOpen, sidebarScroll, restaurants });
  const search = initSearch({
    doc, callbacks, checkOpen, campusBuildings, restaurants, zones, setDrawerTab, collapseDrawer,
    openDiningDetail: dining.openDiningDetail,
  });

  function toggleDrawer() {
    if (compact.matches && drawerBody.classList.contains('collapsed')) callbacks.onCompactDrawerOpen?.();
    if (compact.matches && inspector.isVisible()) {
      inspector.hideInspector();
      callbacks.onClearSelection();
    }
    if (compact.matches) stops.hideStop();
    collapseDrawer(!drawerBody.classList.contains('collapsed'));
  }
  launcher.addEventListener('click', toggleDrawer);
  drawerToggle.addEventListener('click', () => {
    toggleDrawer();
    launcher.focus({ preventScroll: true });
  });

  const LAYER_TOGGLE_IDS = {
    context: ['toggle-context'],
    dining: ['toggle-dining'],
    sports: ['toggle-sports'],
    shuttle: ['toggle-shuttle', 'toggle-stops', 'toggle-bus-stops', 'toggle-minibus-stops'],
  };
  function setLayerLoading(layerKey, isLoading) {
    const ids = LAYER_TOGGLE_IDS[layerKey] || [];
    for (const id of ids) {
      const input = doc.getElementById(id);
      const label = input?.closest('label');
      if (!label) continue;
      let tag = label.querySelector('.layer-loading-tag');
      if (isLoading) {
        if (!tag) {
          tag = doc.createElement('em');
          tag.className = 'layer-loading-tag';
          tag.textContent = '載入中';
          label.appendChild(tag);
        }
      } else if (tag) {
        tag.remove();
      }
    }
  }

  return {
    showRail: stops.showRail,
    showStop: stops.showStop,
    hideStop: stops.hideStop,
    showInspector(b, opts) {
      stops.hideStop();
      inspector.showInspector(b, opts);
    },
    hideInspector: inspector.hideInspector,
    setTargetFloor: inspector.setTargetFloor,
    applyHashQuery: search.applyHashQuery,
    hydrateShuttle: shuttle.hydrateRoutes,
    hydrateSports(sportsData) {
      const facilities = sportsData?.facilities || [];
      const byBldg = new Map();
      for (const f of facilities) {
        if (!f.buildingId) continue;
        if (!byBldg.has(f.buildingId)) byBldg.set(f.buildingId, []);
        byBldg.get(f.buildingId).push(f);
      }
      for (const b of campusBuildings) {
        b.sportsFacilities = byBldg.get(b.id) || [];
      }
      search.setSportsFacilities(facilities);
    },
    ensureDiningGrid: dining.ensureRendered,
    setLayerLoading,
    showTooltip: inspector.showTooltip,
    showBusTooltip: inspector.showBusTooltip,
    showStopTooltip: inspector.showStopTooltip,
    hideTooltip: inspector.hideTooltip,
    setActiveZone: controls.setActiveZone,
    setActiveRoute: shuttle.setActiveRoute,
    setLiveMode: shuttle.setLiveMode,
    setDrawerTab,
    collapseDrawer,
    updateFollowHud: shuttle.updateFollowHud,
    updateLiveStatus: shuttle.updateLiveStatus,
    setDriverMode: shuttle.setDriverMode,
    updateDriverHud: shuttle.updateDriverHud,
    syncExaggerationUI: controls.syncExaggerationUI,
    updateCameraControls: controls.updateCameraControls,
  };
}
