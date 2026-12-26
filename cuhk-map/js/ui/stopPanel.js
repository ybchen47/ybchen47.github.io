import { escapeHtml, isCjkCode, usesDarkBadge } from './dom.js';

let arrivalsModPromise = null;
let stopSignModPromise = null;
const loadArrivalsMod = () => (arrivalsModPromise ||= import('../arrivals.js'));
const loadStopSignMod = () => (stopSignModPromise ||= import('../stopSign.js'));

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
  const railBoardEl = doc.querySelector('.rail-board');
  const railStatusEl = railBoardEl.querySelector('.rail-status');
  const railTimesEl = railBoardEl.querySelector('.rail-times');
  const railCloseBtn = railBoardEl.querySelector('.rail-close');
  let arrivals = null;
  let railWanted = false;
  railCloseBtn.addEventListener('click', () => {
    railWanted = false;
    if (arrivals) arrivals.hide();
    else railBoardEl.classList.add('hidden');
  });
  const transfer = sign.querySelector('.rail-transfer');
  transfer.addEventListener('click',callbacks.onFocusRail);
  let activeSignStop = null;
  let stopEtaTimer = null;

  // Measure after the panel becomes visible, and again on font or viewport changes.
  const departures = new ResizeObserver(entries => {
    for (const { target } of entries) {
      const text = target.matches('small') ? target.firstElementChild : target;
      const overflow = text.offsetWidth - text.parentElement.clientWidth;
      text.classList.toggle('scrolling', overflow > 0);
      if (overflow > 0) {
        text.style.setProperty('--travel', -overflow + 'px');
        text.style.setProperty('--duration', Math.max(3, overflow / 18) + 's');
      }
    }
  });

  function createRow(route) {
    const row = doc.createElement('button');
    row.type = 'button';
    row.className = 'stop-eta-row';
    row.dataset.code = route.code;
    row.innerHTML = `
      <span class="stop-eta-badge ${usesDarkBadge(route) ? 'dark-text' : ''} ${isCjkCode(route.code) ? 'is-cjk' : ''}">${escapeHtml(route.code)}</span>
      <span class="stop-eta-info">
        <strong>${escapeHtml(route.zh)}</strong>
        <small><span></span></small>
      </span>
      <span class="stop-eta-time"></span>
    `;
    row.querySelector('.stop-eta-badge').style.background = route.color;
    row.addEventListener('click', () => selectRoute(route.code));
    const line = row.querySelector('small');
    departures.observe(line);
    departures.observe(line.firstElementChild);
    return row;
  }

  function renderStopEtas(stop) {
    if (!stop || !stopEtaListEl || !callbacks.getStopLiveEtas) return;
    const { clockText, liveMode: isLive, items } = callbacks.getStopLiveEtas(stop.id);
    if (stopEtaClockEl) {
      stopEtaClockEl.textContent = `${clockText.slice(0, 5)}\n${isLive ? '實時' : '時刻預估'}`;
    }
    if (!items.length) {
      departures.disconnect();
      stopEtaListEl.innerHTML = '<div class="stop-eta-empty">暫無路線資料</div>';
      return;
    }
    // Keep the focused button and departure animation through ten-second updates.
    const rows = stopEtaListEl.children;
    if (items.length !== rows.length || items.some(({ route }, i) => rows[i].dataset.code !== route.code)) {
      const scrollTop = stopEtaListEl.scrollTop;
      departures.disconnect();
      stopEtaListEl.replaceChildren(...items.map(({ route }) => createRow(route)));
      stopEtaListEl.scrollTop = scrollTop;
    }
    for (const [i, { route: r, eta }] of items.entries()) {
      const row = rows[i];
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

      const departure = row.querySelector('.stop-eta-info small span');
      if (departure.textContent !== subMeta) {
        departure.classList.remove('scrolling');
        departure.textContent = subMeta;
        // New departure text can be exactly as wide as the old text.
        departures.unobserve(departure);
        departures.observe(departure);
      }
      const time = row.querySelector('.stop-eta-time');
      time.className = 'stop-eta-time ' + etaCls;
      time.innerHTML = `<strong>${escapeHtml(etaMain)}</strong>${etaSub ? `<small>${escapeHtml(etaSub)}</small>` : ''}`;
    }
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
    railWanted = true;
    if (arrivals) {
      arrivals.show();
      return;
    }
    railBoardEl.classList.remove('hidden');
    railTimesEl.replaceChildren();
    railStatusEl.classList.remove('alert');
    railStatusEl.textContent = '正在載入港鐵班次模組…';
    loadArrivalsMod()
      .then(({ arrivalsBoard }) => {
        if (!arrivals) arrivals = arrivalsBoard(railBoardEl);
        if (railWanted) arrivals.show();
      })
      .catch(() => {
        if (railWanted) {
          railStatusEl.classList.add('alert');
          railStatusEl.textContent = '未能載入港鐵班次模組';
        }
      });
  }
  function hideStop() {
    railWanted = false;
    if (arrivals) arrivals.hide();
    else railBoardEl.classList.add('hidden');
    clearStopEtaTimer();
    activeSignStop = null;
    sign.classList.add('hidden');
    delete sign.dataset.kind;
  }
  function showStop(stop) {
    railWanted = false;
    if (arrivals) arrivals.hide();
    else railBoardEl.classList.add('hidden');
    transfer.hidden = !['station','pslb_station','piazza'].includes(stop.id);
    hideInspector();
    hideTooltip();
    if (compact.matches) collapseDrawer(true);
    sign.querySelector('.stop-nameplate strong').textContent = stop.zh;
    sign.querySelector('.stop-nameplate span').textContent = stop.en || '';
    if (activeSignStop?.id !== stop.id) stopEtaListEl.scrollTop = 0;
    activeSignStop = stop;
    renderStopEtas(stop);
    clearStopEtaTimer();
    stopEtaTimer = setInterval(refreshStopEtas, 10000);
    sign.dataset.kind = stop.kind;
    sign.classList.remove('hidden');
    loadStopSignMod()
      .then(({ paintSign, STOP_COLORS }) => {
        if (activeSignStop?.id !== stop.id) return;
        sign.style.setProperty('--stop-rim', STOP_COLORS[stop.kind]);
        const { en } = paintSign(signFace, stop, 3, { roundOnly: true });
        sign.querySelector('.stop-nameplate span').textContent = en;
      })
      .catch(() => {});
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
