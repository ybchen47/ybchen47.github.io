import { arrivalsBoard } from '../arrivals.js';
import { paintSign, STOP_COLORS } from '../stopSign.js';
import { escapeHtml, isCjkCode, usesDarkBadge } from './dom.js';

export function initStopPanel({
  doc, callbacks, compact, collapseDrawer, hideInspector, hideTooltip, selectRoute,
}) {
  const allStops = doc.getElementById('toggle-stops');
  const busStops = doc.getElementById('toggle-bus-stops');
  const miniStops = doc.getElementById('toggle-minibus-stops');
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

  // --- Station sign & per-route estimated arrival times ---
  const sign = doc.getElementById('stop-detail');
  const signFace = sign.querySelector('canvas');
  const stopEtaListEl = doc.getElementById('stop-eta-list');
  const stopEtaClockEl = doc.getElementById('stop-eta-clock');
  const arrivals = arrivalsBoard(doc.querySelector('.rail-board'));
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
    const scrollTop = stopEtaListEl.scrollTop;
    stopEtaListEl.replaceChildren();
    for (const item of items) {
      const r = item.route;
      const eta = item.eta;
      const row = doc.createElement('button');
      row.type = 'button';
      row.className = 'stop-eta-row';
      const darkText = usesDarkBadge(r);
      const isCjk = isCjkCode(r.code);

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
        <span class="stop-eta-badge ${darkText ? 'dark-text' : ''} ${isCjk ? 'is-cjk' : ''}">${escapeHtml(r.code)}</span>
        <span class="stop-eta-info">
          <strong>${escapeHtml(r.zh)}</strong>
          <small>${escapeHtml(subMeta)}</small>
        </span>
        <span class="stop-eta-time ${etaCls}">
          <strong>${escapeHtml(etaMain)}</strong>
          ${etaSub ? `<small>${escapeHtml(etaSub)}</small>` : ''}
        </span>
      `;
      row.querySelector('.stop-eta-badge').style.background = r.color;
      row.addEventListener('click', () => selectRoute(r.code));
      stopEtaListEl.appendChild(row);
    }
    stopEtaListEl.scrollTop = scrollTop;
  }

  function refreshStopEtas() {
    if (activeSignStop && !sign.classList.contains('hidden')) renderStopEtas(activeSignStop);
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
    sign.style.setProperty('--stop-rim', STOP_COLORS[stop.kind]);
    const { en } = paintSign(signFace, stop, 3, { roundOnly: true });
    sign.querySelector('.stop-nameplate strong').textContent = stop.zh;
    sign.querySelector('.stop-nameplate span').textContent = en;
    if (activeSignStop?.id !== stop.id) stopEtaListEl.scrollTop = 0;
    activeSignStop = stop;
    renderStopEtas(stop);
    clearStopEtaTimer();
    stopEtaTimer = setInterval(refreshStopEtas, 10000);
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
  doc.addEventListener('keydown', e => {
    if (e.key === 'Escape') hideStop();
  });

  return { showRail, showStop, hideStop, refreshStopEtas };
}
