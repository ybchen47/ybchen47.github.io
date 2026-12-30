import { escapeHtml, scheduleRowsHtml } from './dom.js';
import { restaurantStatus, sportStatus } from './openHours.js';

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

export function initInspector({ doc, callbacks, zones, checkOpen, compact, collapseDrawer, toggleZone }) {
  const tooltipEl = doc.getElementById('hover-tooltip');
  const ttZh = doc.getElementById('tt-zh');
  const ttEn = doc.getElementById('tt-en');
  const ttMeta = doc.getElementById('tt-meta');

  const inspectorEl = doc.getElementById('inspector');
  const inspZoneDot = doc.getElementById('insp-zone-dot');
  const inspZoneName = doc.getElementById('insp-zone-name');
  const inspCodeBadge = doc.getElementById('insp-code-badge');
  const inspZh = doc.getElementById('insp-zh');
  const inspEn = doc.getElementById('insp-en');
  const inspTargetFloor = doc.getElementById('insp-target-floor');
  const inspDesc = doc.getElementById('insp-zone-desc');
  const inspCat = doc.getElementById('insp-cat');
  const inspHeight = doc.getElementById('insp-height');
  const inspElev = doc.getElementById('insp-elev');
  const inspArea = doc.getElementById('insp-area');
  const inspDining = doc.getElementById('insp-dining');
  const inspDiningTitle = doc.getElementById('insp-dining-title');
  const inspDiningList = doc.getElementById('insp-dining-list');
  const inspSports = doc.getElementById('insp-sports');
  const inspSportsTitle = doc.getElementById('insp-sports-title');
  const inspSportsList = doc.getElementById('insp-sports-list');
  const inspClose = doc.getElementById('insp-close');
  const inspFocus = doc.getElementById('insp-focus');
  const inspZoneFilter = doc.getElementById('insp-zone-filter');
  const inspRouteFrom = doc.getElementById('insp-route-from');
  const inspRouteTo = doc.getElementById('insp-route-to');
  let currentBuilding = null;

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
    toggleZone(currentBuilding.zone);
  });

  inspRouteFrom?.addEventListener('click', () => {
    if (currentBuilding) callbacks.onRouteFromBuilding?.(currentBuilding);
  });

  inspRouteTo?.addEventListener('click', () => {
    if (currentBuilding) callbacks.onRouteToBuilding?.(currentBuilding);
  });

  // Reserved interface for future floor-slicing; currently displays target floor/room banner.
  function setTargetFloor(label) {
    if (!inspTargetFloor) return;
    const text = label ? String(label).trim() : '';
    if (text) {
      inspTargetFloor.textContent = `目標：${text}`;
      inspTargetFloor.classList.remove('hidden');
    } else {
      inspTargetFloor.textContent = '';
      inspTargetFloor.classList.add('hidden');
    }
  }

  function showInspector(b, opts = {}) {
    if (compact.matches) collapseDrawer(true);
    currentBuilding = b;
    const zInfo = zones[b.zone] || zones.central;

    inspZoneDot.style.background = zInfo.accent;
    inspZoneName.textContent = `${zInfo.zh} · ${zInfo.en}`;
    if (inspCodeBadge) {
      if (b.meta?.code) {
        inspCodeBadge.textContent = b.meta.code;
        inspCodeBadge.title = b.meta.verified === false ? `${b.meta.code}（代碼待核實）` : `中大建築代碼 ${b.meta.code}`;
        inspCodeBadge.classList.remove('hidden');
      } else {
        inspCodeBadge.textContent = '';
        inspCodeBadge.classList.add('hidden');
      }
    }
    inspZh.textContent = b.zh || b.en || `${zInfo.zh}建築`;
    inspEn.textContent = b.zh && b.en ? b.en : b.en ? '' : zInfo.en;
    setTargetFloor(opts.targetFloor || null);
    inspDesc.textContent = zInfo.desc || '';

    inspCat.textContent = CATEGORY_LABELS[b.cat] || '校園建築';
    inspHeight.textContent = b.lv ? `${b.lv} 層 · 約 ${b.h} m` : `約 ${b.h} m`;
    inspElev.textContent = `${b.gElev.toFixed(1)} m PD`;
    inspArea.textContent = `${b.area.toLocaleString()} m²`;

    // Render embedded ueatwhat.com restaurants & opening hours if present in this building
    const rests = b.restaurants || [];
    const sports = b.sportsFacilities || [];
    inspectorEl.classList.toggle('has-dining', rests.length > 0 || sports.length > 0);
    if (rests.length > 0) {
      const openCnt = rests.filter((r) => checkOpen(r)).length;
      inspDiningTitle.textContent = `樓內餐廳（${rests.length} 間 · 營業中 ${openCnt}）`;
      inspDiningList.innerHTML = rests
        .map((r) => {
          const st = restaurantStatus(checkOpen, r);
          const aliasHtml =
            r.aliases && r.aliases.length
              ? `<span class="rest-alias">（${escapeHtml(r.aliases.join(' / '))}）</span>`
              : '';
          const metaParts = [];
          if (r.types && r.types.length) metaParts.push(r.types.join(' · '));
          if (r.avgPrice) metaParts.push(`人均 $${r.avgPrice}`);
          if (r.score && r.reviews > 0) metaParts.push(`★ ${r.score} (${r.reviews})`);

          const rowsHtml = scheduleRowsHtml(r.scheduleRows);

          return `
            <div class="rest-card">
              <div class="rest-top">
                <div class="rest-name">${escapeHtml(r.name)}${aliasHtml}</div>
                <span class="rest-status ${escapeHtml(st.state)}">${escapeHtml(st.label)}</span>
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

    if (inspSports && inspSportsList) {
      if (sports.length > 0) {
        const openS = sports.filter((f) => sportStatus(checkOpen, f).open).length;
        inspSportsTitle.textContent = `館內體育設施（${sports.length} 項 · 開放中 ${openS}）`;
        inspSportsList.innerHTML = sports
          .map((f) => {
            const st = sportStatus(checkOpen, f);
            const rows = f.scheduleType === 'winter_summer'
              ? (f.scheduleRows?.[st.seasonKey] || [])
              : (f.scheduleRows?.yearRound || []);
            return `
              <div class="rest-card is-sport-card">
                <div class="rest-top">
                  <div class="rest-name">${escapeHtml(f.name)}<span class="rest-alias">（${escapeHtml(f.code)}）</span></div>
                  <span class="rest-status ${escapeHtml(st.state)}">${escapeHtml(st.label)}</span>
                </div>
                ${f.sports?.length ? `<div class="rest-meta">${escapeHtml(f.sports.join(' · '))}${st.seasonLabel ? ` · ${escapeHtml(st.seasonLabel)}` : ''}</div>` : ''}
                <div class="rest-hours">${scheduleRowsHtml(rows)}</div>
              </div>
            `;
          })
          .join('');
        inspSports.classList.remove('hidden');
      } else {
        inspSports.classList.add('hidden');
        inspSportsList.innerHTML = '';
      }
    }

    inspectorEl.classList.remove('hidden');
  }

  function hideInspector() {
    currentBuilding = null;
    setTargetFloor(null);
    inspectorEl.classList.add('hidden');
  }

  // --- Hover Tooltip (Building, Bus, or Bus Stop) ---
  function positionTooltip(clientX, clientY) {
    tooltipEl.classList.remove('hidden');
    const maxX = doc.defaultView.innerWidth - 280;
    const maxY = doc.defaultView.innerHeight - 96;
    tooltipEl.style.left = `${Math.min(clientX, maxX)}px`;
    tooltipEl.style.top = `${Math.min(clientY, maxY)}px`;
  }

  function showTooltip(b, clientX, clientY) {
    const zInfo = zones[b.zone] || zones.central;
    const baseName = b.zh || b.en || `${zInfo.zh}建築`;
    ttZh.textContent = b.meta?.code ? `${b.meta.code} · ${baseName}` : baseName;
    ttEn.textContent = b.zh && b.en ? b.en : '';
    ttEn.style.display = b.zh && b.en ? 'block' : 'none';
    const rests = b.restaurants || [];
    const sports = b.sportsFacilities || [];
    if (rests.length > 0) {
      const openCnt = rests.filter((r) => checkOpen(r)).length;
      ttMeta.textContent = `${zInfo.zh} · 內設 ${rests.length} 間餐廳（營業中 ${openCnt}）· 點擊查營業時間`;
    } else if (sports.length > 0) {
      const openS = sports.filter((f) => sportStatus(checkOpen, f).open).length;
      ttMeta.textContent = `${zInfo.zh} · 內設 ${sports.length} 項體育設施（開放中 ${openS}）· 點擊查開放時間`;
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

  return {
    isVisible: () => !inspectorEl.classList.contains('hidden'),
    showInspector, hideInspector, setTargetFloor, showTooltip, showBusTooltip, showStopTooltip, hideTooltip,
  };
}
