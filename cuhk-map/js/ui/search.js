import { escapeHtml } from './dom.js';

export function initSearch({
  doc, callbacks, checkOpen, campusBuildings, restaurants, zones, setDrawerTab, openDiningDetail,
}) {
  const searchInput = doc.getElementById('search-input');
  const searchClear = doc.getElementById('search-clear');
  const searchResults = doc.getElementById('search-results');

  // --- Bilingual Building & Restaurant Search ---
  const searchableBuildings = campusBuildings
    .filter((b) => b.zh || b.en)
    .map((b) => {
      const z = zones[b.zone] || zones.central;
      return {
        kind: 'building',
        b,
        title: b.zh || b.en,
        sub: b.zh && b.en ? b.en : '',
        badge: z.zh.replace('（北部科研區）', ''),
        haystack: `${b.zh} ${b.en} ${z.zh} ${z.en}`.toLowerCase(),
      };
    });

  const searchableRestaurants = restaurants.map(({ b, r }) => {
    const aliases = (r.aliases || []).join(' ');
    const types = (r.types || []).join(' ');
    return {
      kind: 'restaurant', b, r,
      title: r.name,
      sub: `${b.zh || b.en}${r.location ? ` · ${r.location}` : ''}`,
      haystack: `${r.name} ${aliases} ${types} ${r.location || ''} ${b.zh} ${b.en}`.toLowerCase(),
    };
  });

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
      const row = doc.createElement('div');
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
  doc.addEventListener('click', (e) => {
    if (!e.target.closest('.search-wrap')) {
      searchResults.classList.add('hidden');
    }
  });
}
