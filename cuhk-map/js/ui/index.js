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
  const drawerToggle = doc.getElementById('drawer-toggle');
  const drawerBody = doc.getElementById('drawer-body');
  const sidebarScroll = doc.getElementById('sidebar-scroll');

  // --- Drawer tabs & collapse ---
  const drawerTabs = doc.querySelectorAll('.drawer-tab');
  const tabShuttle = doc.getElementById('tab-shuttle');
  const tabDining = doc.getElementById('tab-dining');
  const tabCampus = doc.getElementById('tab-campus');

  const compact = doc.defaultView.matchMedia('(max-width: 760px), (max-height: 520px)');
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
  initSearch({
    doc, callbacks, checkOpen, campusBuildings, restaurants, zones, setDrawerTab,
    openDiningDetail: dining.openDiningDetail,
  });

  drawerToggle.addEventListener('click', () => {
    if (compact.matches && inspector.isVisible()) {
      inspector.hideInspector();
      callbacks.onClearSelection();
    }
    if (compact.matches) stops.hideStop();
    collapseDrawer(!drawerBody.classList.contains('collapsed'));
  });

  return {
    showRail: stops.showRail,
    showStop: stops.showStop,
    hideStop: stops.hideStop,
    showInspector(b) {
      stops.hideStop();
      inspector.showInspector(b);
    },
    hideInspector: inspector.hideInspector,
    showTooltip: inspector.showTooltip,
    showBusTooltip: inspector.showBusTooltip,
    showStopTooltip: inspector.showStopTooltip,
    hideTooltip: inspector.hideTooltip,
    setActiveZone: controls.setActiveZone,
    setActiveRoute: shuttle.setActiveRoute,
    setDrawerTab,
    updateFollowHud: shuttle.updateFollowHud,
    updateLiveStatus: shuttle.updateLiveStatus,
    setDriverMode: shuttle.setDriverMode,
    updateDriverHud: shuttle.updateDriverHud,
    syncExaggerationUI: controls.syncExaggerationUI,
    updateCameraControls: controls.updateCameraControls,
  };
}
