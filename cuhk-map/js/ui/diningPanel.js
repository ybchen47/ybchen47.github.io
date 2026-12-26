import { escapeHtml, scheduleRowsHtml } from './dom.js';
import { restaurantStatus } from './openHours.js';

const UEAT_ZONE_ORDER = [
  { key: 'Front', label: '前山（崇基／善衡／晨興／大學站）' },
  { key: 'Central', label: '中央校園（本部／范克廉／富爾敦）' },
  { key: 'Peak', label: '山頂（新亞／聯合）' },
  { key: 'Back', label: '後山（逸夫／敬文／伍宜孫／和聲）' },
];

export function initDiningPanel({ doc, callbacks, checkOpen, sidebarScroll, restaurants }) {
  const diningGridView = doc.getElementById('dining-grid-view');
  const diningOpenSummary = doc.getElementById('dining-open-summary');
  const diningSectionsEl = doc.getElementById('dining-sections');
  const diningDetailEl = doc.getElementById('dining-detail');
  const diningBackBtn = doc.getElementById('dining-back-btn');
  const toggleOpenOnly = doc.getElementById('toggle-open-only');
  const ddStatusEl = doc.getElementById('dd-status');
  const ddLogoEl = doc.getElementById('dd-logo');
  const ddNameEl = doc.getElementById('dd-name');
  const ddAliasEl = doc.getElementById('dd-alias');
  const ddZoneEl = doc.getElementById('dd-zone');
  const ddBuildingEl = doc.getElementById('dd-building');
  const ddLocationEl = doc.getElementById('dd-location');
  const ddTypesEl = doc.getElementById('dd-types');
  const ddPriceRatingEl = doc.getElementById('dd-price-rating');
  const ddHoursEl = doc.getElementById('dd-hours');
  const ddFocusBtn = doc.getElementById('dd-focus-btn');
  const ddOpenInspBtn = doc.getElementById('dd-open-insp-btn');
  let activeDiningItem = null;

  function openDiningDetail(item, shouldFocus = true) {
    activeDiningItem = item;
    const { r, b } = item;
    const st = restaurantStatus(checkOpen, r);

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

    ddHoursEl.innerHTML = scheduleRowsHtml(r.scheduleRows);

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
    const totalOpen = restaurants.filter(({ r }) => checkOpen(r)).length;
    diningOpenSummary.textContent = `營業中 ${totalOpen} / ${restaurants.length}`;

    diningSectionsEl.innerHTML = '';
    let renderedCount = 0;

    for (const zDef of UEAT_ZONE_ORDER) {
      const zoneItems = restaurants.filter(({ r }) => {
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
      const groupEl = doc.createElement('div');
      groupEl.className = 'icon-section-group';

      const hdr = doc.createElement('div');
      hdr.className = 'icon-section-header';
      hdr.innerHTML = `<span>${escapeHtml(zDef.label)}</span><span>${escapeHtml(openInZone)}/${escapeHtml(zoneItems.length)} 營業中</span>`;
      groupEl.appendChild(hdr);

      const grid = doc.createElement('div');
      grid.className = 'icon-tile-grid';

      for (const item of zoneItems) {
        const { r } = item;
        const st = restaurantStatus(checkOpen, r);
        const tile = doc.createElement('button');
        tile.type = 'button';
        tile.className = 'icon-tile';
        tile.title = `${r.name} · ${st.label}${r.location ? ` · ${r.location}` : ''}`;
        tile.innerHTML = `
          <div class="rest-tile-logo-wrap">
            <img src="${escapeHtml(r.logo)}" alt="${escapeHtml(r.shortName)}" loading="lazy" />
            <span class="tile-status-dot ${escapeHtml(st.state)}" aria-label="${escapeHtml(st.label)}"></span>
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

  let hasRendered = false;
  function ensureRendered() {
    if (hasRendered) return;
    hasRendered = true;
    renderDiningGrid();
  }

  toggleOpenOnly.addEventListener('change', () => {
    hasRendered = true;
    renderDiningGrid();
  });
  diningBackBtn.addEventListener('click', () => closeDiningDetail());
  ddFocusBtn.addEventListener('click', () => {
    if (activeDiningItem) callbacks.onFocusBuilding(activeDiningItem.b);
  });
  ddOpenInspBtn.addEventListener('click', () => {
    if (activeDiningItem) callbacks.onSelectRestaurantBuilding(activeDiningItem.b, true);
  });

  return { openDiningDetail, ensureRendered };
}
