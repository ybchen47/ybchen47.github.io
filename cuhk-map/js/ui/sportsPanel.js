import { escapeHtml, scheduleRowsHtml } from './dom.js';
import { sportStatus } from './openHours.js';

const SPORT_ICONS = {
  dumbbell: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="M6.5 6.5v11M17.5 6.5v11M3.5 9v6M20.5 9v6M6.5 12h11"/></svg>',
  indoor: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.9" stroke-linecap="round" stroke-linejoin="round"><circle cx="12" cy="12" r="8.5"/><path d="M3.5 12h17M12 3.5a12.5 12.5 0 0 1 0 17M12 3.5a12.5 12.5 0 0 0 0 17"/></svg>',
  squash: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.9" stroke-linecap="round" stroke-linejoin="round"><ellipse cx="14" cy="9" rx="5" ry="6.2" transform="rotate(35 14 9)"/><path d="M10.5 14.2 5 20"/><circle cx="7" cy="7.5" r="1.4" fill="currentColor" stroke="none"/></svg>',
  track: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.9" stroke-linecap="round" stroke-linejoin="round"><rect x="3" y="6" width="18" height="12" rx="6"/><rect x="6.5" y="9.2" width="11" height="5.6" rx="2.8"/></svg>',
  tennis: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.9" stroke-linecap="round" stroke-linejoin="round"><circle cx="12" cy="12" r="8.5"/><path d="M5.5 6.8a7.8 7.8 0 0 1 0 10.4M18.5 6.8a7.8 7.8 0 0 0 0 10.4"/></svg>',
  swim: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.9" stroke-linecap="round" stroke-linejoin="round"><path d="M3 16c1.5 1.2 3 1.2 4.5 0s3-1.2 4.5 0 3 1.2 4.5 0 3-1.2 4.5 0M3 20c1.5 1.2 3 1.2 4.5 0s3-1.2 4.5 0 3 1.2 4.5 0 3-1.2 4.5 0"/><circle cx="15.5" cy="6.5" r="2"/><path d="m7 13 3.2-3 3.3 1.5 2.5-2"/></svg>',
  sail: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.9" stroke-linecap="round" stroke-linejoin="round"><path d="M12 4v11m0-11 6.5 9.5H12M12 6.5 6.5 13.5H12M4 17.5h16l-2 2.8H6z"/></svg>',
};

const ICON_TONE = {
  dumbbell: 'is-fitness',
  indoor: 'is-indoor',
  squash: 'is-squash',
  track: 'is-outdoor',
  tennis: 'is-tennis',
  swim: 'is-aquatic',
  sail: 'is-aquatic',
};

export function initSportsPanel({
  doc,
  sportsData,
  campusBuildings,
  checkOpen,
  sidebarScroll,
  onFocusFacility,
  onRouteToFacility,
  onOpenBuildingInspector,
  onToggleSportsHighlight,
}) {
  const gridView = doc.getElementById('sports-grid-view');
  const openSummaryEl = doc.getElementById('sports-open-summary');
  const sectionsEl = doc.getElementById('sports-sections');
  const detailEl = doc.getElementById('sports-detail');
  const backBtn = doc.getElementById('sports-back-btn');
  const openOnlyToggle = doc.getElementById('toggle-sports-open-only');
  const highlightBtn = doc.getElementById('sports-only-btn');

  const sdStatusEl = doc.getElementById('sd-status');
  const sdIconBox = doc.getElementById('sd-icon-box');
  const sdNameEl = doc.getElementById('sd-name');
  const sdEnEl = doc.getElementById('sd-en');
  const sdSeasonEl = doc.getElementById('sd-season');
  const sdCodeEl = doc.getElementById('sd-code');
  const sdLocationEl = doc.getElementById('sd-location');
  const sdSportsEl = doc.getElementById('sd-sports');
  const sdBookingEl = doc.getElementById('sd-booking');
  const sdNoteEl = doc.getElementById('sd-note');
  const sdHoursEl = doc.getElementById('sd-hours');
  const sdFocusBtn = doc.getElementById('sd-focus-btn');
  const sdRouteBtn = doc.getElementById('sd-route-btn');
  const sdInspBtn = doc.getElementById('sd-insp-btn');
  const sdBookLink = doc.getElementById('sd-book-link');

  const categories = sportsData?.categories || [];
  const facilities = sportsData?.facilities || [];
  const bookingUrl = sportsData?.meta?.bookingUrl || 'https://booking.peu.cuhk.edu.hk/peu_booking/';
  const byBuildingId = new Map((campusBuildings || []).map((b) => [b.id, b]));

  let activeFacility = null;
  let sportsOnlyHighlight = false;

  if (sdBookLink) sdBookLink.href = bookingUrl;

  function renderScheduleHtml(fac, activeSeasonKey) {
    const sr = fac.scheduleRows || {};
    if (fac.scheduleType === 'winter_summer') {
      const blocks = [
        { key: 'winter', title: '冬令時段（9月1日 – 5月31日）', rows: sr.winter || [] },
        { key: 'summer', title: '夏令時段（6月1日 – 8月31日）', rows: sr.summer || [] },
      ];
      return blocks
        .map(
          (blk) => `
          <div class="sd-season-group ${blk.key === activeSeasonKey ? 'is-current' : ''}">
            <div class="sd-season-title">${escapeHtml(blk.title)}${blk.key === activeSeasonKey ? ' <em>目前適用</em>' : ''}</div>
            ${scheduleRowsHtml(blk.rows)}
          </div>
        `
        )
        .join('');
    }
    return scheduleRowsHtml(sr.yearRound || []);
  }

  function openDetail(fac, shouldFocus = true) {
    if (!fac) return;
    activeFacility = fac;
    const st = sportStatus(checkOpen, fac);
    const bldg = fac.buildingId ? byBuildingId.get(fac.buildingId) : null;

    sdStatusEl.textContent = st.label;
    sdStatusEl.className = `rest-status ${st.state}`;

    sdIconBox.className = `sd-icon-box ${ICON_TONE[fac.icon] || 'is-indoor'}`;
    sdIconBox.innerHTML = SPORT_ICONS[fac.icon] || SPORT_ICONS.indoor;

    sdNameEl.textContent = fac.name;
    sdEnEl.textContent = fac.en || '';
    sdSeasonEl.textContent = st.seasonLabel || '中大體育部設施';

    sdCodeEl.textContent = fac.code || '—';
    sdLocationEl.textContent = fac.location || '—';
    sdSportsEl.innerHTML = (fac.sports || [])
      .map((s) => `<span class="sd-sport-chip">${escapeHtml(s)}</span>`)
      .join('');
    sdBookingEl.textContent = fac.booking || '透過中大體育部網上訂場系統預約';
    sdNoteEl.textContent = fac.note || '';
    sdNoteEl.classList.toggle('hidden', !fac.note);
    sdHoursEl.innerHTML = renderScheduleHtml(fac, st.seasonKey);

    sdInspBtn?.classList.toggle('hidden', !bldg);

    gridView.classList.add('hidden');
    detailEl.classList.remove('hidden');
    if (sidebarScroll) sidebarScroll.scrollTop = 0;

    if (shouldFocus) onFocusFacility?.(fac, bldg);
  }

  function closeDetail() {
    activeFacility = null;
    detailEl.classList.add('hidden');
    gridView.classList.remove('hidden');
  }

  function renderGrid() {
    const openOnly = Boolean(openOnlyToggle?.checked);
    const totalOpen = facilities.filter((f) => sportStatus(checkOpen, f).open).length;
    if (openSummaryEl) openSummaryEl.textContent = `開放中 ${totalOpen} / ${facilities.length}`;

    sectionsEl.innerHTML = '';
    let renderedCount = 0;
    const stateRank = { green: 0, yellow: 1, red: 2 };

    for (const cat of categories) {
      const items = facilities.filter((f) => {
        if (f.category !== cat.key) return false;
        if (openOnly && !sportStatus(checkOpen, f).open) return false;
        return true;
      });
      if (!items.length) continue;
      renderedCount += items.length;

      items.sort((a, b) => {
        const sa = stateRank[sportStatus(checkOpen, a).state] ?? 2;
        const sb = stateRank[sportStatus(checkOpen, b).state] ?? 2;
        return sa - sb;
      });

      const openInCat = items.filter((f) => sportStatus(checkOpen, f).open).length;
      const groupEl = doc.createElement('div');
      groupEl.className = 'icon-section-group';

      const hdr = doc.createElement('div');
      hdr.className = 'icon-section-header';
      hdr.innerHTML = `<span>${escapeHtml(cat.label)}</span><span>${openInCat}/${items.length} 開放中</span>`;
      groupEl.appendChild(hdr);

      const grid = doc.createElement('div');
      grid.className = 'icon-tile-grid';

      for (const fac of items) {
        const st = sportStatus(checkOpen, fac);
        const tile = doc.createElement('button');
        tile.type = 'button';
        tile.className = 'icon-tile';
        tile.title = `${fac.name} (${fac.code}) · ${st.label}`;
        tile.innerHTML = `
          <div class="sport-tile-icon-wrap ${ICON_TONE[fac.icon] || 'is-indoor'}">
            ${SPORT_ICONS[fac.icon] || SPORT_ICONS.indoor}
            <span class="sport-code-tag">${escapeHtml(fac.code)}</span>
            <span class="tile-status-dot ${escapeHtml(st.state)}" aria-label="${escapeHtml(st.label)}"></span>
          </div>
          <div class="tile-title">${escapeHtml(fac.shortName || fac.name)}</div>
        `;
        tile.addEventListener('click', () => openDetail(fac, true));
        grid.appendChild(tile);
      }

      groupEl.appendChild(grid);
      sectionsEl.appendChild(groupEl);
    }

    if (renderedCount === 0) {
      sectionsEl.innerHTML = '<div class="search-item"><span class="si-en">目前時段暫無開放中之體育設施</span></div>';
    }
  }

  openOnlyToggle?.addEventListener('change', () => renderGrid());
  backBtn?.addEventListener('click', () => closeDetail());

  highlightBtn?.addEventListener('click', () => {
    sportsOnlyHighlight = !sportsOnlyHighlight;
    highlightBtn.classList.toggle('active', sportsOnlyHighlight);
    highlightBtn.setAttribute('aria-pressed', String(sportsOnlyHighlight));
    highlightBtn.textContent = sportsOnlyHighlight ? '取消高亮場館' : '顯示體育場館';
    onToggleSportsHighlight?.(sportsOnlyHighlight);
  });

  sdFocusBtn?.addEventListener('click', () => {
    if (!activeFacility) return;
    const bldg = activeFacility.buildingId ? byBuildingId.get(activeFacility.buildingId) : null;
    onFocusFacility?.(activeFacility, bldg);
  });

  sdRouteBtn?.addEventListener('click', () => {
    if (!activeFacility) return;
    const bldg = activeFacility.buildingId ? byBuildingId.get(activeFacility.buildingId) : null;
    onRouteToFacility?.(activeFacility, bldg);
  });

  sdInspBtn?.addEventListener('click', () => {
    if (!activeFacility?.buildingId) return;
    const bldg = byBuildingId.get(activeFacility.buildingId);
    if (bldg) onOpenBuildingInspector?.(bldg);
  });

  renderGrid();

  return {
    openDetail,
    closeDetail,
    refresh: () => {
      renderGrid();
      if (activeFacility) openDetail(activeFacility, false);
    },
    getFacilities: () => facilities,
  };
}
