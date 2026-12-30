import { escapeHtml } from './dom.js';
import { buildCodeIndex, normalizeSearchText, parseCodeQuery } from './codeQuery.js';

const UNIVERSITY_STATION_ENDPOINT = {
  kind: 'rail',
  id: 'station',
  label: '大學站 (MTR)',
  hashToken: 'station',
  x: 328.0,
  z: 616.0,
};

function formatDist(m) {
  return m >= 1000 ? `${(m / 1000).toFixed(2)} km` : `${Math.round(m)} m`;
}

function formatDuration(sec) {
  const mins = Math.max(1, Math.round(sec / 60));
  return `約 ${mins} 分鐘`;
}

export function initRoutePanel({
  doc,
  router,
  campusBuildings,
  zones,
  debugMode = false,
  onRouteCalculated,
  onRouteCleared,
  onHoverProfile,
  onFocusSegment,
  onRequestMyLocation,
  onToggleMockWalk,
  onEnsureTransit,
}) {
  const win = doc.defaultView;
  const topModeBtns = doc.querySelectorAll('.route-top-mode-btn');
  const fromInput = doc.getElementById('route-from-input');
  const toInput = doc.getElementById('route-to-input');
  const fromSuggest = doc.getElementById('route-from-suggest');
  const toSuggest = doc.getElementById('route-to-suggest');
  const swapBtn = doc.getElementById('route-swap-btn');
  const clearBtn = doc.getElementById('route-clear-btn');
  const shareBtn = doc.getElementById('route-share-btn');
  const actionsRow = doc.getElementById('route-actions-row');
  const mockWalkBtn = doc.getElementById('route-mock-walk-btn');
  const rerouteBanner = doc.getElementById('route-reroute-banner');
  const rerouteText = doc.getElementById('route-reroute-text');
  const rerouteApplyBtn = doc.getElementById('route-reroute-apply');
  const rerouteDismissBtn = doc.getElementById('route-reroute-dismiss');
  const modeBtns = doc.querySelectorAll('.route-mode-btn');
  const statusEl = doc.getElementById('route-status');
  const resultWrap = doc.getElementById('route-result');
  const sumDistEl = doc.getElementById('route-sum-dist');
  const sumTimeEl = doc.getElementById('route-sum-time');
  const sumClimbEl = doc.getElementById('route-sum-climb');
  const sumStepsEl = doc.getElementById('route-sum-steps');
  const noticeEl = doc.getElementById('route-notice');
  const elevSvg = doc.getElementById('route-elev-svg');
  const elevReadout = doc.getElementById('route-elev-readout');
  const stepsListEl = doc.getElementById('route-steps-list');

  const codeIndex = buildCodeIndex(campusBuildings);
  const byId = new Map(campusBuildings.map((b) => [b.id, b]));
  const byCode = new Map();
  for (const b of campusBuildings) {
    if (b.meta?.code) byCode.set(b.meta.code.toUpperCase(), b);
    for (const ac of b.meta?.altCodes || []) byCode.set(ac.toUpperCase(), b);
  }

  const searchable = [
    {
      endpoint: UNIVERSITY_STATION_ENDPOINT,
      title: '大學站',
      sub: 'University Station · 東鐵綫',
      haystack: normalizeSearchText('大學站 大学站 港鐵 東鐵綫 university station mtr'),
    },
    ...campusBuildings
      .filter((b) => b.zh || b.en || b.meta?.code)
      .map((b) => {
        const code = b.meta?.code || '';
        const base = b.zh || b.en || code;
        const z = zones[b.zone] || zones.central;
        const aliases = b.meta?.aliases || [];
        return {
          endpoint: {
            kind: 'building',
            b,
            id: b.id,
            label: code ? `${code} · ${base}` : base,
            hashToken: code || b.id,
          },
          title: code ? `${code} · ${base}` : base,
          sub: b.en || z.en || '',
          haystack: normalizeSearchText(`${code} ${(b.meta?.altCodes || []).join(' ')} ${b.zh || ''} ${b.en || ''} ${aliases.join(' ')} ${z.zh || ''}`),
        };
      }),
  ];

  let fromEndpoint = null;
  let toEndpoint = null;
  let topMode = 'walk'; // 'walk' | 'transit'
  let activeMode = 'fastest';
  let lastRoute = null;
  let transitApi = null;
  let latestUserPos = null;
  let dismissedReroutePos = null;

  function makeMyLocationEndpoint(x, z) {
    const hit = router.findNearestNode(x, z, { preferMain: true });
    const nx = hit ? router.graph.nodes[hit.node][0] : x;
    const nz = hit ? router.graph.nodes[hit.node][1] : z;
    return {
      kind: 'point',
      isMyLocation: true,
      rawX: x,
      rawZ: z,
      x: +(nx.toFixed(1)),
      z: +(nz.toFixed(1)),
      label: '📍 我的位置',
      hashToken: 'me', // Never write real GPS coordinates into URL hash
    };
  }

  function hideRerouteBanner() {
    rerouteBanner?.classList.add('hidden');
  }

  function syncMockWalkBtn(active = false) {
    if (!mockWalkBtn) return;
    mockWalkBtn.classList.toggle('hidden', !debugMode || !lastRoute?.ok);
    mockWalkBtn.classList.toggle('active', Boolean(active));
    mockWalkBtn.textContent = active ? '停止模擬步行' : '沿當前路線模擬步行';
  }

  function makeBuildingEndpoint(b) {
    const code = b.meta?.code || '';
    const base = b.zh || b.en || code || '校園建築';
    return {
      kind: 'building',
      b,
      id: b.id,
      label: code ? `${code} · ${base}` : base,
      hashToken: code || b.id,
    };
  }

  function makePointEndpoint(x, z, label = null) {
    const hit = router.findNearestNode(x, z, { preferMain: true });
    const nx = hit ? router.graph.nodes[hit.node][0] : x;
    const nz = hit ? router.graph.nodes[hit.node][1] : z;
    const rx = +(nx.toFixed(1));
    const rz = +(nz.toFixed(1));
    return {
      kind: 'point',
      x: rx,
      z: rz,
      label: label || `地圖選點 (${rx}, ${rz})`,
      hashToken: `pt:${rx},${rz}`,
    };
  }

  function searchEndpoints(query) {
    const qNorm = normalizeSearchText(query);
    const results = [];
    const seen = new Set();

    const myLocHaystack = '我的位置 現在位置 目前位置 定位 me my location';
    if (onRequestMyLocation && (!qNorm || myLocHaystack.includes(qNorm) || qNorm.includes('我') || qNorm === 'me')) {
      results.push({
        isMyLocAction: true,
        title: '📍 我的位置',
        sub: '使用即時定位（座標僅在本機使用）',
      });
    }
    if (!qNorm) return results;

    const parsed = parseCodeQuery(query, codeIndex);
    if (parsed?.kind === 'exact') {
      seen.add(parsed.b.id);
      results.push({
        endpoint: makeBuildingEndpoint(parsed.b),
        title: `${parsed.code} · ${parsed.b.zh || parsed.b.en}`,
        sub: parsed.b.en || '',
      });
    } else if (parsed?.kind === 'prefix') {
      for (const c of parsed.candidates.slice(0, 6)) {
        seen.add(c.b.id);
        results.push({
          endpoint: makeBuildingEndpoint(c.b),
          title: `${c.code} · ${c.b.zh || c.b.en}`,
          sub: c.b.en || '',
        });
      }
    }

    for (const item of searchable) {
      if (item.endpoint.id && seen.has(item.endpoint.id)) continue;
      if (item.haystack.includes(qNorm)) {
        results.push(item);
        if (results.length >= 8) break;
      }
    }
    return results.slice(0, 8);
  }

  function setRouteHash() {
    if (!fromEndpoint || !toEndpoint) return;
    try {
      const f = encodeURIComponent(fromEndpoint.hashToken);
      const t = encodeURIComponent(toEndpoint.hashToken);
      let h = `#route=from:${f},to:${t},mode:${topMode === 'transit' ? 'transit' : activeMode}`;
      if (topMode === 'transit' && transitApi) {
        const hp = transitApi.getHashParams();
        h += `,t:${encodeURIComponent(hp.t || 'now')}`;
        if (hp.who && hp.who !== 'cuhk') h += `,who:${hp.who}`;
        if (hp.railEndDir && hp.railEndDir !== 'none') h += `,rail:${hp.railEndDir}`;
        if (activeMode !== 'fastest') h += `,walk:${activeMode}`;
      }
      win.history.replaceState(null, '', h);
    } catch { /* ignore */ }
  }

  function clearRouteHash() {
    try {
      if (String(win.location.hash || '').startsWith('#route=')) {
        win.history.replaceState(null, '', `${win.location.pathname}${win.location.search}`);
      }
    } catch { /* ignore */ }
  }

  function renderElevationProfile(route) {
    if (!elevSvg) return;
    const pts = route.profile || [];
    if (pts.length < 2) {
      elevSvg.innerHTML = '';
      return;
    }
    const W = 280, H = 86, padL = 28, padR = 8, padT = 10, padB = 18;
    const maxD = Math.max(1, pts[pts.length - 1].d);
    let minE = Infinity, maxE = -Infinity;
    for (const p of pts) {
      if (p.elev < minE) minE = p.elev;
      if (p.elev > maxE) maxE = p.elev;
    }
    const ePad = Math.max(3, (maxE - minE) * 0.14);
    const eLo = Math.floor(minE - ePad * 0.4);
    const eHi = Math.ceil(maxE + ePad);
    const eSpan = Math.max(1, eHi - eLo);
    const xOf = (d) => padL + (d / maxD) * (W - padL - padR);
    const yOf = (e) => padT + (1 - (e - eLo) / eSpan) * (H - padT - padB);

    const lineD = pts.map((p, i) => `${i === 0 ? 'M' : 'L'}${xOf(p.d).toFixed(1)},${yOf(p.elev).toFixed(1)}`).join(' ');
    const areaD = `${lineD} L${xOf(maxD).toFixed(1)},${H - padB} L${padL},${H - padB} Z`;

    // Highlight stair intervals in amber-orange
    const stairBands = [];
    for (let i = 1; i < pts.length; i++) {
      if (pts[i].tier === 'steps') {
        const x0 = xOf(pts[i - 1].d), x1 = xOf(pts[i].d);
        if (x1 > x0) {
          stairBands.push(`<rect x="${x0.toFixed(1)}" y="${padT}" width="${Math.max(1.5, x1 - x0).toFixed(1)}" height="${H - padT - padB}" fill="rgba(234,88,12,0.22)" />`);
        }
      }
    }

    const baseLine = H - padB;
    elevSvg.innerHTML = `
      <defs>
        <linearGradient id="elevFill" x1="0" y1="0" x2="0" y2="1">
          <stop offset="0%" stop-color="#2563eb" stop-opacity="0.28"/>
          <stop offset="100%" stop-color="#2563eb" stop-opacity="0.03"/>
        </linearGradient>
      </defs>
      ${stairBands.join('')}
      <line x1="${padL}" y1="${padT}" x2="${W - padR}" y2="${padT}" stroke="rgba(100,116,139,0.18)" stroke-dasharray="2 2"/>
      <line x1="${padL}" y1="${baseLine}" x2="${W - padR}" y2="${baseLine}" stroke="rgba(100,116,139,0.28)"/>
      <path d="${areaD}" fill="url(#elevFill)" />
      <path d="${lineD}" fill="none" stroke="#2563eb" stroke-width="2" stroke-linejoin="round" stroke-linecap="round"/>
      <text x="${padL - 4}" y="${padT + 4}" text-anchor="end" class="elev-axis-lbl">${Math.round(eHi)}m</text>
      <text x="${padL - 4}" y="${baseLine}" text-anchor="end" class="elev-axis-lbl">${Math.round(eLo)}m</text>
      <text x="${padL}" y="${H - 4}" text-anchor="start" class="elev-axis-lbl">0m</text>
      <text x="${W - padR}" y="${H - 4}" text-anchor="end" class="elev-axis-lbl">${formatDist(maxD)}</text>
      <line id="elev-hover-line" x1="0" y1="${padT}" x2="0" y2="${baseLine}" stroke="#0891b2" stroke-width="1.2" stroke-dasharray="3 2" visibility="hidden"/>
      <circle id="elev-hover-dot" cx="0" cy="0" r="3.6" fill="#06b6d4" stroke="#fff" stroke-width="1.5" visibility="hidden"/>
    `;

    const hLine = elevSvg.querySelector('#elev-hover-line');
    const hDot = elevSvg.querySelector('#elev-hover-dot');

    function sampleAtFrac(frac) {
      const targetD = Math.max(0, Math.min(maxD, frac * maxD));
      let lo = 0, hi = pts.length - 1;
      while (hi - lo > 1) {
        const mid = (lo + hi) >> 1;
        if (pts[mid].d <= targetD) lo = mid;
        else hi = mid;
      }
      const a = pts[lo], b = pts[hi];
      const t = b.d > a.d ? (targetD - a.d) / (b.d - a.d) : 0;
      return {
        d: targetD,
        elev: a.elev + (b.elev - a.elev) * t,
        x: a.x + (b.x - a.x) * t,
        z: a.z + (b.z - a.z) * t,
        tier: b.tier,
      };
    }

    const onMove = (ev) => {
      const rect = elevSvg.getBoundingClientRect();
      if (!rect.width) return;
      const clientX = ev.touches ? ev.touches[0].clientX : ev.clientX;
      const svgX = ((clientX - rect.left) / rect.width) * W;
      const frac = Math.max(0, Math.min(1, (svgX - padL) / (W - padL - padR)));
      const pt = sampleAtFrac(frac);
      const sx = xOf(pt.d), sy = yOf(pt.elev);
      hLine.setAttribute('x1', sx.toFixed(1));
      hLine.setAttribute('x2', sx.toFixed(1));
      hLine.setAttribute('visibility', 'visible');
      hDot.setAttribute('cx', sx.toFixed(1));
      hDot.setAttribute('cy', sy.toFixed(1));
      hDot.setAttribute('visibility', 'visible');
      if (elevReadout) {
        elevReadout.textContent = `${Math.round(pt.d)} m · 海拔 ${pt.elev.toFixed(1)} m${pt.tier === 'steps' ? '（樓梯）' : ''}`;
      }
      onHoverProfile?.(pt);
    };
    const onLeave = () => {
      hLine.setAttribute('visibility', 'hidden');
      hDot.setAttribute('visibility', 'hidden');
      if (elevReadout) elevReadout.textContent = '懸停剖面圖查看地圖位置';
      onHoverProfile?.(null);
    };

    elevSvg.onpointermove = onMove;
    elevSvg.onpointerleave = onLeave;
  }

  function renderSteps(route) {
    stepsListEl.innerHTML = '';
    for (const seg of route.segments || []) {
      const btn = doc.createElement('button');
      btn.type = 'button';
      btn.className = `route-step-item ${seg.tierGroup === 'steps' ? 'is-steps' : ''}`;
      const badge = seg.tierGroup === 'steps' ? '樓梯' : seg.tierGroup === 'campus' ? '路邊' : '步道';
      btn.innerHTML = `
        <span class="rs-badge">${badge}</span>
        <span class="rs-text">${escapeHtml(seg.text)}</span>
        <span class="rs-time">${seg.timeSec >= 60 ? `${Math.round(seg.timeSec / 60)}分` : `${seg.timeSec}秒`}</span>
      `;
      btn.addEventListener('click', () => onFocusSegment?.(seg));
      stepsListEl.appendChild(btn);
    }
  }

  function computeAndRender({ updateHash = true, frame = true } = {}) {
    if (!fromEndpoint || !toEndpoint) {
      resultWrap.classList.add('hidden');
      actionsRow?.classList.add('hidden');
      hideRerouteBanner();
      syncMockWalkBtn(false);
      transitApi?.compute(fromEndpoint, toEndpoint, { walkMode: activeMode, frame: false });
      statusEl.textContent = !fromEndpoint ? '請選擇起點，或在右側樓宇卡片點擊「從這裡出發」' : '請選擇終點，或長按／右鍵地圖選點';
      statusEl.classList.remove('hidden', 'is-error');
      return null;
    }

    if (topMode === 'transit') {
      resultWrap.classList.add('hidden');
      syncMockWalkBtn(false);
      hideRerouteBanner();
      dismissedReroutePos = null;
      const runTransit = (tp) => {
        if (!tp || topMode !== 'transit') return null;
        transitApi = tp;
        tp.setActive(true);
        const tRes = tp.compute(fromEndpoint, toEndpoint, { walkMode: activeMode, frame });
        if (!tRes?.ok) {
          actionsRow?.classList.add('hidden');
          statusEl.textContent = tRes?.reason || '找不到可用綜合或步行路線';
          statusEl.classList.remove('hidden');
          statusEl.classList.add('is-error');
          onRouteCleared?.();
        } else {
          statusEl.classList.add('hidden');
          statusEl.classList.remove('is-error');
          actionsRow?.classList.remove('hidden');
          if (updateHash) setRouteHash();
        }
        return tRes;
      };
      if (transitApi) return runTransit(transitApi);
      statusEl.textContent = '正在載入綜合校巴／東鐵規劃模組…';
      statusEl.classList.remove('hidden', 'is-error');
      onEnsureTransit?.({ onHashDirty: setRouteHash }).then((tp) => runTransit(tp));
      return null;
    }

    transitApi?.setActive(false);
    const res = router.findRoute(fromEndpoint, toEndpoint, { mode: activeMode });
    lastRoute = res;

    if (!res.ok) {
      resultWrap.classList.add('hidden');
      actionsRow?.classList.add('hidden');
      hideRerouteBanner();
      syncMockWalkBtn(false);
      statusEl.textContent = res.reason || '找不到可用步行路線';
      statusEl.classList.remove('hidden');
      statusEl.classList.add('is-error');
      onRouteCleared?.();
      return res;
    }

    statusEl.classList.add('hidden');
    statusEl.classList.remove('is-error');
    resultWrap.classList.remove('hidden');
    actionsRow?.classList.remove('hidden');
    hideRerouteBanner();
    dismissedReroutePos = null;
    syncMockWalkBtn(false);

    sumDistEl.textContent = formatDist(res.totalDist);
    sumTimeEl.textContent = formatDuration(res.totalTimeSec);
    sumClimbEl.textContent = `+${Math.round(res.totalUp)}m / -${Math.round(res.totalDown)}m`;
    sumStepsEl.textContent = res.hasSteps ? `約 ${res.approxStepsCount} 級樓梯` : '全程無樓梯';
    sumStepsEl.classList.toggle('no-steps', !res.hasSteps);

    if (res.notice) {
      noticeEl.textContent = res.notice;
      noticeEl.classList.remove('hidden');
    } else {
      noticeEl.classList.add('hidden');
    }

    if (elevReadout) elevReadout.textContent = '懸停剖面圖查看地圖位置';
    renderElevationProfile(res);
    renderSteps(res);

    if (updateHash) setRouteHash();
    onRouteCalculated?.(res, { frame });
    return res;
  }

  async function pickMyLocation(isFrom, opts = {}) {
    if (!onRequestMyLocation) return null;
    const inp = isFrom ? fromInput : toInput;
    inp.value = '📍 我的位置（定位中…）';
    statusEl.textContent = '正在取得你的位置…';
    statusEl.classList.remove('hidden', 'is-error');
    const fix = await onRequestMyLocation();
    if (!fix || !fix.ok) {
      inp.value = isFrom ? (fromEndpoint?.label || '') : (toEndpoint?.label || '');
      statusEl.textContent = fix?.reason || '未能取得位置，請檢查定位權限';
      statusEl.classList.remove('hidden');
      statusEl.classList.add('is-error');
      return null;
    }
    latestUserPos = { x: fix.x, z: fix.z };
    const ep = makeMyLocationEndpoint(fix.x, fix.z);
    return isFrom ? setFrom(ep, opts) : setTo(ep, opts);
  }

  function bindEndpointInput(inputEl, suggestEl, isFrom) {
    function showSuggestions(q) {
      const list = searchEndpoints(q);
      if (!list.length) {
        suggestEl.classList.add('hidden');
        suggestEl.innerHTML = '';
        return;
      }
      suggestEl.innerHTML = '';
      for (const item of list) {
        const row = doc.createElement('button');
        row.type = 'button';
        row.className = `route-suggest-item ${item.isMyLocAction ? 'is-my-loc' : ''}`;
        row.innerHTML = `<strong>${escapeHtml(item.title)}</strong>${item.sub ? `<small>${escapeHtml(item.sub)}</small>` : ''}`;
        row.addEventListener('click', () => {
          suggestEl.classList.add('hidden');
          if (item.isMyLocAction) pickMyLocation(isFrom);
          else if (isFrom) setFrom(item.endpoint);
          else setTo(item.endpoint);
        });
        suggestEl.appendChild(row);
      }
      suggestEl.classList.remove('hidden');
    }

    inputEl.addEventListener('input', () => showSuggestions(inputEl.value));
    inputEl.addEventListener('focus', () => showSuggestions(inputEl.value));
    inputEl.addEventListener('keydown', (e) => {
      if (e.key === 'Enter' && !e.isComposing) {
        const list = searchEndpoints(inputEl.value);
        if (list.length) {
          e.preventDefault();
          suggestEl.classList.add('hidden');
          if (list[0].isMyLocAction) pickMyLocation(isFrom);
          else if (isFrom) setFrom(list[0].endpoint);
          else setTo(list[0].endpoint);
        }
      }
    });
  }

  bindEndpointInput(fromInput, fromSuggest, true);
  bindEndpointInput(toInput, toSuggest, false);
  doc.addEventListener('click', (e) => {
    if (!e.target.closest('.route-field')) {
      fromSuggest.classList.add('hidden');
      toSuggest.classList.add('hidden');
    }
  });

  function setFrom(ep, opts = {}) {
    fromEndpoint = ep;
    fromInput.value = ep ? ep.label : '';
    fromSuggest.classList.add('hidden');
    return computeAndRender(opts);
  }

  function setTo(ep, opts = {}) {
    toEndpoint = ep;
    toInput.value = ep ? ep.label : '';
    toSuggest.classList.add('hidden');
    return computeAndRender(opts);
  }

  function setTopMode(next, opts = {}) {
    if (next !== 'walk' && next !== 'transit') return;
    topMode = next;
    topModeBtns.forEach((btn) => {
      const on = btn.dataset.topmode === topMode;
      btn.classList.toggle('active', on);
      btn.setAttribute('aria-pressed', String(on));
    });
    if (topMode === 'transit') {
      resultWrap.classList.add('hidden');
      if (transitApi) {
        transitApi.setActive(true);
        if (fromEndpoint && toEndpoint) computeAndRender({ frame: true, ...opts });
      } else {
        onEnsureTransit?.({ onHashDirty: setRouteHash }).then((tp) => {
          if (!tp) return;
          transitApi = tp;
          if (topMode === 'transit') {
            tp.setActive(true);
            if (fromEndpoint && toEndpoint) computeAndRender({ frame: true, ...opts });
          }
        });
      }
    } else {
      transitApi?.setActive(false);
      if (fromEndpoint && toEndpoint) computeAndRender({ frame: true, ...opts });
    }
  }

  topModeBtns.forEach((btn) => {
    btn.addEventListener('click', () => setTopMode(btn.dataset.topmode));
  });

  function setMode(mode, opts = {}) {
    if (!['fastest', 'least_climb', 'accessible'].includes(mode)) return;
    activeMode = mode;
    modeBtns.forEach((btn) => {
      const on = btn.dataset.mode === activeMode;
      btn.classList.toggle('active', on);
      btn.setAttribute('aria-pressed', String(on));
    });
    if (fromEndpoint && toEndpoint) return computeAndRender({ frame: false, ...opts });
    return null;
  }

  modeBtns.forEach((btn) => {
    btn.addEventListener('click', () => setMode(btn.dataset.mode));
  });

  swapBtn?.addEventListener('click', () => {
    const tmp = fromEndpoint;
    fromEndpoint = toEndpoint;
    toEndpoint = tmp;
    fromInput.value = fromEndpoint ? fromEndpoint.label : '';
    toInput.value = toEndpoint ? toEndpoint.label : '';
    computeAndRender();
  });

  clearBtn?.addEventListener('click', () => {
    fromEndpoint = null;
    toEndpoint = null;
    lastRoute = null;
    fromInput.value = '';
    toInput.value = '';
    resultWrap.classList.add('hidden');
    actionsRow?.classList.add('hidden');
    transitApi?.clear();
    hideRerouteBanner();
    syncMockWalkBtn(false);
    statusEl.textContent = '請選擇起點和終點（支援樓宇代碼如 YIA、LSB，或長按／右鍵地圖選點）';
    statusEl.classList.remove('hidden', 'is-error');
    clearRouteHash();
    onRouteCleared?.();
  });

  rerouteApplyBtn?.addEventListener('click', () => {
    if (!latestUserPos) return;
    if (fromEndpoint?.isMyLocation) fromEndpoint = makeMyLocationEndpoint(latestUserPos.x, latestUserPos.z);
    if (toEndpoint?.isMyLocation) toEndpoint = makeMyLocationEndpoint(latestUserPos.x, latestUserPos.z);
    hideRerouteBanner();
    computeAndRender({ frame: false });
  });

  rerouteDismissBtn?.addEventListener('click', () => {
    if (latestUserPos) dismissedReroutePos = { ...latestUserPos };
    hideRerouteBanner();
  });

  mockWalkBtn?.addEventListener('click', () => {
    if (!debugMode || !lastRoute?.ok) return;
    onToggleMockWalk?.(lastRoute);
  });

  function onUserLocationMoved(x, z) {
    latestUserPos = { x, z };
    const hasActive = topMode === 'transit' ? Boolean(transitApi?.hasPlan()) : Boolean(lastRoute?.ok);
    if (!hasActive) return;
    const ep = fromEndpoint?.isMyLocation ? fromEndpoint : toEndpoint?.isMyLocation ? toEndpoint : null;
    if (!ep) return;
    const refX = dismissedReroutePos ? dismissedReroutePos.x : (ep.rawX ?? ep.x);
    const refZ = dismissedReroutePos ? dismissedReroutePos.z : (ep.rawZ ?? ep.z);
    const movedM = Math.hypot(x - refX, z - refZ);
    if (movedM > 25) {
      if (rerouteText) rerouteText.textContent = `位置已變更（約 ${Math.round(movedM)} m），重新規劃？`;
      rerouteBanner?.classList.remove('hidden');
    }
  }

  shareBtn?.addEventListener('click', () => {
    setRouteHash();
    const url = win.location.href;
    navigator.clipboard?.writeText(url).catch(() => {});
    const orig = shareBtn.textContent;
    shareBtn.textContent = '已複製連結';
    setTimeout(() => { shareBtn.textContent = orig; }, 1400);
  });

  function resolveHashToken(rawTok) {
    const tok = decodeURIComponent(String(rawTok || '')).trim();
    if (!tok) return null;
    if (tok.toLowerCase() === 'station' || tok === '大學站' || tok === '大学站') {
      return UNIVERSITY_STATION_ENDPOINT;
    }
    const ptM = tok.match(/^pt:(-?\d+(?:\.\d+)?),(-?\d+(?:\.\d+)?)$/i);
    if (ptM) {
      return makePointEndpoint(parseFloat(ptM[1]), parseFloat(ptM[2]));
    }
    const upper = tok.toUpperCase();
    if (byCode.has(upper)) return makeBuildingEndpoint(byCode.get(upper));
    if (byId.has(tok)) return makeBuildingEndpoint(byId.get(tok));
    const matches = searchEndpoints(tok);
    return matches.length ? matches[0].endpoint : null;
  }

  function applyRouteHash(hashStr = win.location.hash) {
    const m = String(hashStr || '').match(/^#route=(.+)$/);
    if (!m) return false;
    const body = m[1];
    const parts = {};
    for (const seg of body.split(',')) {
      const idx = seg.indexOf(':');
      if (idx > 0) parts[seg.slice(0, idx).trim().toLowerCase()] = decodeURIComponent(seg.slice(idx + 1).trim());
    }
    const fromM = body.match(/(?:^|,)from:([^,]+(?:,-?\d+(?:\.\d+)?)?)(?=,[a-z]+:|$)/i);
    const toM = body.match(/(?:^|,)to:([^,]+(?:,-?\d+(?:\.\d+)?)?)(?=,[a-z]+:|$)/i);
    const fTok = fromM ? fromM[1] : parts.from;
    const tTok = toM ? toM[1] : parts.to;
    const mode = (parts.mode || 'fastest').toLowerCase();
    const walkPref = (parts.walk || (mode === 'transit' ? 'fastest' : mode)).toLowerCase();

    const fromIsMe = String(fTok || '').trim().toLowerCase() === 'me';
    const toIsMe = String(tTok || '').trim().toLowerCase() === 'me';
    const fEp = fromIsMe ? null : resolveHashToken(fTok);
    const tEp = toIsMe ? null : resolveHashToken(tTok);
    if (['fastest', 'least_climb', 'accessible'].includes(walkPref)) {
      activeMode = walkPref;
      modeBtns.forEach((btn) => {
        const on = btn.dataset.mode === activeMode;
        btn.classList.toggle('active', on);
        btn.setAttribute('aria-pressed', String(on));
      });
    }
    if (fEp) { fromEndpoint = fEp; fromInput.value = fEp.label; }
    if (tEp) { toEndpoint = tEp; toInput.value = tEp.label; }

    if (mode === 'transit') {
      topMode = 'transit';
      topModeBtns.forEach((btn) => {
        const on = btn.dataset.topmode === 'transit';
        btn.classList.toggle('active', on);
        btn.setAttribute('aria-pressed', String(on));
      });
      onEnsureTransit?.({ onHashDirty: setRouteHash }).then((tp) => {
        if (!tp) return;
        transitApi = tp;
        tp.setActive(true);
        tp.applyHashParams({ t: parts.t || 'now', who: parts.who, railDir: parts.rail });
        if (fromIsMe || toIsMe) pickMyLocation(fromIsMe, { updateHash: false, frame: true });
        else if (fromEndpoint && toEndpoint) computeAndRender({ updateHash: false, frame: true });
      });
      return true;
    }

    topMode = 'walk';
    topModeBtns.forEach((btn) => {
      const on = btn.dataset.topmode === 'walk';
      btn.classList.toggle('active', on);
      btn.setAttribute('aria-pressed', String(on));
    });
    transitApi?.setActive(false);

    if (fromIsMe || toIsMe) {
      pickMyLocation(fromIsMe, { updateHash: false, frame: true });
      return true;
    }
    if (fromEndpoint && toEndpoint) {
      computeAndRender({ updateHash: false, frame: true });
      return true;
    }
    return false;
  }

  return {
    setFromBuilding: (b) => setFrom(makeBuildingEndpoint(b)),
    setToBuilding: (b) => setTo(makeBuildingEndpoint(b)),
    setFromPoint: (x, z, label) => setFrom(makePointEndpoint(x, z, label)),
    setToPoint: (x, z, label) => setTo(makePointEndpoint(x, z, label)),
    setFromMyLocation: (x, z) => {
      latestUserPos = { x, z };
      return setFrom(makeMyLocationEndpoint(x, z));
    },
    onUserLocationMoved,
    setMockWalkActive: syncMockWalkBtn,
    setTopMode,
    setMode,
    applyRouteHash,
    getLastRoute: () => lastRoute,
    getTopMode: () => topMode,
  };
}
