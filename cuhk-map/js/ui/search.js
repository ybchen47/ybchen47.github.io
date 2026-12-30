import { escapeHtml } from './dom.js';
import {
  buildCodeIndex,
  normalizeSearchText,
  parseCodeQuery,
} from './codeQuery.js';

export function initSearch({
  doc, callbacks, checkOpen, campusBuildings, restaurants, zones, setDrawerTab, collapseDrawer, openDiningDetail,
}) {
  const win = doc.defaultView;
  const searchInput = doc.getElementById('search-input');
  const searchClear = doc.getElementById('search-clear');
  const searchResults = doc.getElementById('search-results');

  const codeIndex = buildCodeIndex(campusBuildings);

  function setShareHash(q) {
    try {
      const trimmed = String(q || '').trim();
      const target = trimmed
        ? `#q=${encodeURIComponent(trimmed)}`
        : `${win.location.pathname}${win.location.search}`;
      win.history.replaceState(null, '', target);
    } catch { /* ignore history restrictions */ }
  }

  // --- Bilingual + Code + Alias + Simplified/Traditional Search ---
  const searchableBuildings = campusBuildings
    .filter((b) => b.zh || b.en || b.meta?.code)
    .map((b) => {
      const z = zones[b.zone] || zones.central;
      const code = b.meta?.code || '';
      const altCodes = b.meta?.altCodes || [];
      const aliases = b.meta?.aliases || [];
      const baseTitle = b.zh || b.en || code;
      const title = code ? `${code} · ${baseTitle}` : baseTitle;
      const subParts = [];
      if (b.zh && b.en) subParts.push(b.en);
      if (aliases.length) {
        const extra = aliases.filter((a) => a !== b.zh && a !== b.en && a !== code).slice(0, 2);
        if (extra.length) subParts.push(extra.join(' / '));
      }
      const normTitle = normalizeSearchText(baseTitle);
      const normAliases = aliases.map((a) => normalizeSearchText(a));
      const haystack = normalizeSearchText(
        `${code} ${altCodes.join(' ')} ${b.zh || ''} ${b.en || ''} ${aliases.join(' ')} ${z.zh || ''} ${z.en || ''}`
      );
      return {
        kind: 'building',
        b,
        code,
        baseTitle,
        title,
        normTitle,
        normAliases,
        sub: subParts.join(' · '),
        badge: z.zh.replace('（北部科研區）', ''),
        haystack,
      };
    });

  const searchableRestaurants = restaurants.map(({ b, r }) => {
    const aliases = (r.aliases || []).join(' ');
    const types = (r.types || []).join(' ');
    const code = b.meta?.code || '';
    return {
      kind: 'restaurant',
      b,
      r,
      title: r.name,
      normTitle: normalizeSearchText(r.name),
      sub: `${b.zh || b.en}${r.location ? ` · ${r.location}` : ''}`,
      haystack: normalizeSearchText(
        `${r.name} ${aliases} ${types} ${r.location || ''} ${b.zh || ''} ${b.en || ''} ${code}`
      ),
    };
  });

  const railStation = {
    kind: 'rail',
    title: '大學站',
    normTitle: normalizeSearchText('大學站'),
    badge: '東鐵綫',
    sub: 'University Station · 列車到站時間',
    haystack: normalizeSearchText(
      '大學站 大学站 港鐵 港铁 東鐵綫 東鐵線 东铁线 east rail line mtr university station uni'
    ),
  };
  let searchableSports = [];
  let searchable = [railStation, ...searchableRestaurants, ...searchableBuildings];

  function setSportsFacilities(facilities) {
    searchableSports = (facilities || []).map((f) => ({
      kind: 'sport',
      f,
      title: f.code ? `${f.code} · ${f.name}` : f.name,
      normTitle: normalizeSearchText(f.name),
      normAliases: (f.aliases || []).map((a) => normalizeSearchText(a)),
      sub: `${(f.sports || []).slice(0, 4).join(' · ')}${f.location ? ` · ${f.location.split('（')[0]}` : ''}`,
      haystack: normalizeSearchText(
        `${f.code || ''} ${f.name || ''} ${f.en || ''} ${(f.aliases || []).join(' ')} ${(f.sports || []).join(' ')} ${f.location || ''} 體育 体育 運動 运动`
      ),
    }));
    searchable = [railStation, ...searchableRestaurants, ...searchableSports, ...searchableBuildings];
  }

  function buildMatches(query) {
    const qNorm = normalizeSearchText(query);
    if (!qNorm) return [];

    const results = [];
    const seenBuildingIds = new Set();

    // 1. Building code + room parser (pinned strictly at top)
    const parsed = parseCodeQuery(query, codeIndex);
    if (parsed?.kind === 'exact') {
      const z = zones[parsed.b.zone] || zones.central;
      seenBuildingIds.add(parsed.b.id);
      results.push({
        kind: 'code_match',
        b: parsed.b,
        code: parsed.code,
        room: parsed.room,
        floor: parsed.floor,
        targetLabel: parsed.targetLabel,
        queryHash: parsed.queryHash,
        title: parsed.displayTitle,
        sub: parsed.b.en || z.en || '',
        badge: parsed.floor ? parsed.floor : (parsed.room ? '樓層未知' : z.zh.replace('（北部科研區）', '')),
        badgeKind: parsed.room ? (parsed.floor ? 'floor' : 'unknown') : 'code',
      });
    } else if (parsed?.kind === 'prefix') {
      for (const cand of parsed.candidates.slice(0, 8)) {
        const z = zones[cand.b.zone] || zones.central;
        seenBuildingIds.add(cand.b.id);
        const bName = cand.b.zh || cand.b.en || cand.code;
        results.push({
          kind: 'code_prefix',
          b: cand.b,
          code: cand.code,
          queryHash: cand.code,
          title: `${cand.code} · ${bName}`,
          sub: cand.b.en || z.en || '',
          badge: z.zh.replace('（北部科研區）', ''),
          badgeKind: 'code',
        });
      }
    }

    // 2. General bilingual / alias / S2T haystack search
    const general = searchable
      .filter((item) => {
        if (item.kind === 'building' && seenBuildingIds.has(item.b.id)) return false;
        return item.haystack.includes(qNorm);
      })
      .sort((a, b) => {
        if (a.kind === 'rail' || b.kind === 'rail') return Number(b.kind === 'rail') - Number(a.kind === 'rail');
        const aStarts =
          a.normTitle.startsWith(qNorm) ||
          (a.normAliases && a.normAliases.some((al) => al.startsWith(qNorm)))
            ? 0
            : 1;
        const bStarts =
          b.normTitle.startsWith(qNorm) ||
          (b.normAliases && b.normAliases.some((al) => al.startsWith(qNorm)))
            ? 0
            : 1;
        const aKind = a.kind === 'restaurant' || a.kind === 'sport' ? 0 : 1;
        const bKind = b.kind === 'restaurant' || b.kind === 'sport' ? 0 : 1;
        return aStarts - bStarts || aKind - bKind || (b.b?.area || 0) - (a.b?.area || 0);
      });

    return [...results, ...general].slice(0, 14);
  }

  let suppressFocusUntil = 0;

  function selectMatch(item, { updateHash = true } = {}) {
    suppressFocusUntil = Date.now() + 250;
    searchResults.classList.add('hidden');
    searchResults.innerHTML = '';
    searchInput.blur();
    searchInput.value = item.queryHash || item.title;
    searchClear.classList.remove('hidden');

    if (item.kind === 'rail') {
      if (updateHash) setShareHash(item.title);
      callbacks.onFocusRail();
    } else if (item.kind === 'restaurant') {
      if (updateHash) setShareHash(item.title);
      setDrawerTab('dining');
      openDiningDetail({ r: item.r, b: item.b }, true);
    } else if (item.kind === 'sport') {
      if (updateHash) setShareHash(item.f.code || item.f.name);
      callbacks.onSelectSportFacility?.(item.f);
    } else {
      if (updateHash) setShareHash(item.queryHash || item.code || item.baseTitle || item.title);
      callbacks.onSearchSelectBuilding(item.b, {
        targetFloor: item.targetLabel || null,
        room: item.room || null,
        floor: item.floor || null,
      });
    }
  }

  function renderSearch(query) {
    const q = query.trim();
    searchClear.classList.toggle('hidden', !q);
    if (!q) {
      searchResults.classList.add('hidden');
      searchResults.innerHTML = '';
      return;
    }

    const matches = buildMatches(q);
    if (!matches.length) {
      searchResults.innerHTML = `<div class="search-item"><span class="si-en">未找到符合「${escapeHtml(query)}」的樓宇、餐廳或體育設施</span></div>`;
      searchResults.classList.remove('hidden');
      return;
    }

    searchResults.innerHTML = '';
    for (const item of matches) {
      const row = doc.createElement('div');
      row.className = 'search-item';
      const isRest = item.kind === 'restaurant';
      const isSport = item.kind === 'sport';
      const restSt = isRest && checkOpen.getStatus ? checkOpen.getStatus(item.r) : null;
      const sportSt = isSport && checkOpen.getSportStatus ? checkOpen.getSportStatus(item.f) : null;
      let statusBadge;
      if (isRest) {
        statusBadge =
          restSt && restSt.state === 'green'
            ? `<span class="si-zone dining">餐廳 · ${escapeHtml(restSt.label)}</span>`
            : `<span class="si-zone">餐廳 · ${escapeHtml(restSt ? restSt.label : '今日關閉')}</span>`;
      } else if (isSport) {
        statusBadge =
          sportSt && sportSt.state === 'green'
            ? `<span class="si-zone sport">體育 · ${escapeHtml(sportSt.label)}</span>`
            : `<span class="si-zone">體育 · ${escapeHtml(sportSt ? sportSt.label : '今日關閉')}</span>`;
      } else if (item.badgeKind === 'floor') {
        statusBadge = `<span class="si-zone floor">${escapeHtml(item.badge)}</span>`;
      } else if (item.badgeKind === 'unknown') {
        statusBadge = `<span class="si-zone unknown">${escapeHtml(item.badge)}</span>`;
      } else {
        statusBadge = `<span class="si-zone">${escapeHtml(item.badge)}</span>`;
      }
      row.innerHTML = `
        <div class="si-row">
          <span class="si-zh">${escapeHtml(item.title)}</span>
          ${statusBadge}
        </div>
        ${item.sub ? `<div class="si-en">${escapeHtml(item.sub)}</div>` : ''}
      `;
      row.addEventListener('click', () => selectMatch(item, { updateHash: true }));
      searchResults.appendChild(row);
    }
    searchResults.classList.remove('hidden');
  }

  function applyHashQuery() {
    const m = String(win.location.hash || '').match(/^#q=(.+)$/);
    if (!m) return false;
    let decoded = '';
    try {
      decoded = decodeURIComponent(m[1]).trim();
    } catch {
      return false;
    }
    if (!decoded) return false;
    searchInput.value = decoded;
    searchClear.classList.remove('hidden');
    const matches = buildMatches(decoded);
    if (matches.length) {
      selectMatch(matches[0], { updateHash: false });
      return true;
    }
    if (collapseDrawer) collapseDrawer(false);
    renderSearch(decoded);
    return false;
  }

  searchInput.addEventListener('input', () => renderSearch(searchInput.value));
  searchInput.addEventListener('keydown', (e) => {
    if (e.key === 'Enter' && !e.isComposing) {
      const q = searchInput.value.trim();
      if (!q) return;
      const matches = buildMatches(q);
      if (matches.length) {
        e.preventDefault();
        selectMatch(matches[0], { updateHash: true });
      }
    }
  });
  searchInput.addEventListener('focus', () => {
    if (Date.now() < suppressFocusUntil) return;
    if (searchInput.value.trim()) renderSearch(searchInput.value);
  });
  searchClear.addEventListener('click', () => {
    searchInput.value = '';
    setShareHash('');
    renderSearch('');
    searchInput.focus();
  });
  doc.addEventListener('click', (e) => {
    if (!e.target.closest('.search-wrap')) {
      searchResults.classList.add('hidden');
    }
  });
  win.addEventListener('hashchange', () => applyHashQuery());

  return { applyHashQuery, clearShareHash: () => setShareHash(''), setSportsFacilities };
}
