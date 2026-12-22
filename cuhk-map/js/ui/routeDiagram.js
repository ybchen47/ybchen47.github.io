import { CONDITIONAL_STOPS, isConditionalStop } from '../liveSchedule.js';
import { escapeHtml } from './dom.js';

// Full-width white notch chevrons slicing cleanly across the colored track (official PDF style)
const CHEV_RIGHT_SVG = `<svg class="u-chev u-chev-top" viewBox="0 0 11 10" aria-hidden="true"><polygon points="0,0 4.2,5 0,10 6.2,10 10.4,5 6.2,0" fill="#ffffff"/></svg>`;
const CHEV_UP_SVG = (cls) =>
  `<svg class="u-chev ${cls}" viewBox="0 0 10 11" aria-hidden="true"><polygon points="0,4.8 5,0.6 10,4.8 10,11 5,6.8 0,11" fill="#ffffff"/></svg>`;
const CHEV_DOWN_SVG = (cls) =>
  `<svg class="u-chev ${cls}" viewBox="0 0 10 11" aria-hidden="true"><polygon points="0,0 5,4.2 10,0 10,6.2 5,10.4 0,6.2" fill="#ffffff"/></svg>`;
const DETOUR_LEFT_SVG = `<svg class="u-detour-loop u-detour-left" viewBox="0 0 24 30" aria-hidden="true"><path d="M 24 4 L 11 4 A 7 11 0 0 0 11 26 L 24 26" fill="none" stroke="var(--rc)" stroke-width="2.6" stroke-dasharray="4.5 3.2" stroke-linecap="butt"/></svg>`;
const DETOUR_RIGHT_SVG = `<svg class="u-detour-loop u-detour-right" viewBox="0 0 24 30" aria-hidden="true"><path d="M 0 4 L 13 4 A 7 11 0 0 1 13 26 L 0 26" fill="none" stroke="var(--rc)" stroke-width="2.6" stroke-dasharray="4.5 3.2" stroke-linecap="butt"/></svg>`;
const COND_LEGEND_SVG = `<svg class="u-legend-detour" width="17" height="14" viewBox="0 0 22 18" aria-hidden="true"><line x1="18" y1="0" x2="18" y2="18" stroke="var(--rc)" stroke-width="4"/><path d="M 16 3 L 9 3 A 4.5 6 0 0 0 9 15 L 16 15" fill="none" stroke="var(--rc)" stroke-width="2" stroke-dasharray="3 2"/><circle cx="5.5" cy="9" r="3.6" fill="#ffffff" stroke="#111111" stroke-width="1.8"/></svg>`;
const FIRST_STOP_SVG = (cls, size = 15) =>
  `<svg class="${cls}" width="${size}" height="${size}" viewBox="0 0 24 24" aria-hidden="true"><circle cx="12" cy="12" r="10.2" fill="#ffffff" stroke="#111111" stroke-width="2.6"/><circle cx="12" cy="12" r="5.6" fill="#111111"/></svg>`;
const LAST_STOP_SVG = (cls, w = 9, h = 20) =>
  `<svg class="${cls}" width="${w}" height="${h}" viewBox="0 0 14 30" aria-hidden="true"><rect x="2" y="2" width="10" height="26" rx="5" fill="#9ca3af" stroke="#111111" stroke-width="2.6"/></svg>`;

export function renderOfficialUDiagram(container, route, onClickStop) {
  const doc = container.ownerDocument;
  const diag = route.diagram;
  container.innerHTML = '';
  if (!diag) return;

  const root = doc.createElement('div');
  root.className = 'cuhk-u-diagram';
  root.style.setProperty('--rc', route.borderColor || route.color || '#822E6B');

  // 1. Official Top U-Arch with compact white Directional Chevrons inside the track
  const topArch = doc.createElement('div');
  topArch.className = 'u-top-arch';
  topArch.innerHTML = `${CHEV_RIGHT_SVG}${CHEV_UP_SVG('u-chev-tl')}${CHEV_DOWN_SVG('u-chev-tr')}`;
  root.appendChild(topArch);

  // 2. 3-Column Body: Stop Labels Strictly OUTSIDE the Left/Right Colored Tracks
  const body = doc.createElement('div');
  body.className = 'u-body';

  const condCfg = CONDITIONAL_STOPS[route.code] || null;
  let hasCondStop = false;
  const formatStopLabel = (s) => {
    if (isConditionalStop(route.code, s.id)) {
      hasCondStop = true;
      const tip = condCfg ? ` title="${escapeHtml(condCfg.shortNote)}"` : '';
      return `<span class="u-cond-box"${tip}>${escapeHtml(s.zh)}</span>`;
    }
    return `<span>${escapeHtml(s.zh)}</span>`;
  };

  const leftCol = doc.createElement('div');
  leftCol.className = 'u-col u-col-left';
  // Left track travels UPWARD (bottom -> top), so reverse for top-to-bottom DOM rendering
  const leftDisplay = [...(diag.leftUp || [])].reverse();
  for (const s of leftDisplay) {
    const cond = isConditionalStop(route.code, s.id);
    const btn = doc.createElement('button');
    btn.type = 'button';
    btn.className = `u-stop-btn${cond ? ' is-conditional' : ''}`;
    btn.innerHTML = `${formatStopLabel(s)}${cond ? DETOUR_LEFT_SVG : ''}<span class="u-stop-dot"></span>`;
    btn.addEventListener('click', () => onClickStop(s.id));
    leftCol.appendChild(btn);
  }

  const centerVoid = doc.createElement('div');
  centerVoid.className = 'u-center-void';

  const rightCol = doc.createElement('div');
  rightCol.className = 'u-col u-col-right';
  // Right track travels DOWNWARD (top -> bottom)
  for (const s of diag.rightDown || []) {
    const cond = isConditionalStop(route.code, s.id);
    const btn = doc.createElement('button');
    btn.type = 'button';
    btn.className = `u-stop-btn${cond ? ' is-conditional' : ''}`;
    btn.innerHTML = `${cond ? DETOUR_RIGHT_SVG : ''}<span class="u-stop-dot"></span>${formatStopLabel(s)}`;
    btn.addEventListener('click', () => onClickStop(s.id));
    rightCol.appendChild(btn);
  }

  body.appendChild(leftCol);
  body.appendChild(centerVoid);
  body.appendChild(rightCol);
  root.appendChild(body);

  // 3. Official Bottom Inward Hooks + White Cutout Arrows + First Stop (◎) & Last Stop (⬮)
  // For Route 8, also branch out the official PDF dashed Non-Teaching-Day spur (大學站廣場 -> 崇基教學樓)
  const isRoute8Branch = route.code === '8';
  const bottomArea = doc.createElement('div');
  bottomArea.className = `u-bottom-area${isRoute8Branch ? ' has-branch' : ''}`;

  const bottomHooks = doc.createElement('div');
  bottomHooks.className = 'u-bottom-hooks';
  bottomHooks.innerHTML = `
    <div class="u-hook-left">${CHEV_UP_SVG('u-chev-bl')}${FIRST_STOP_SVG('u-icon-start', 15)}</div>
    <div class="u-hook-right">${CHEV_DOWN_SVG('u-chev-br')}${LAST_STOP_SVG('u-icon-end', 9, 20)}</div>
  `;
  bottomArea.appendChild(bottomHooks);

  if (isRoute8Branch) {
    hasCondStop = true;
    const branchEl = doc.createElement('div');
    branchEl.className = 'u-alt-branch';
    branchEl.innerHTML = `
      <svg class="u-alt-branch-svg" viewBox="0 0 24 58" aria-hidden="true">
        <path d="M 0 5 L 11 5 Q 17 5 17 12 L 17 50" fill="none" stroke="var(--rc)" stroke-width="2.6" stroke-dasharray="4.5 3.2" stroke-linecap="butt"/>
      </svg>
      <div class="u-alt-tag">非教學日</div>
      <button type="button" class="u-alt-stop is-mid" data-stop-id="piazza" title="非教學日停靠">
        <span class="u-alt-dot"></span><span>大學站廣場</span>
      </button>
      <button type="button" class="u-alt-stop is-end" data-stop-id="cct" title="非教學日終點">
        ${LAST_STOP_SVG('u-alt-end-icon', 8, 17)}<span>崇基教學樓</span>
      </button>
    `;
    branchEl.querySelectorAll('.u-alt-stop').forEach((b) => {
      b.addEventListener('click', () => onClickStop(b.dataset.stopId));
    });
    bottomArea.appendChild(branchEl);
  }
  root.appendChild(bottomArea);

  // 4. Bottom Terminus Name(s) neatly close underneath the hooks
  const bottomLabels = doc.createElement('div');
  bottomLabels.className = `u-bottom-labels ${diag.sameTerminus ? '' : 'two-stops'}${isRoute8Branch ? ' has-branch' : ''}`;

  if (diag.sameTerminus) {
    const cond = isConditionalStop(route.code, diag.start.id);
    const btn = doc.createElement('button');
    btn.type = 'button';
    btn.className = `u-term-btn${cond ? ' is-conditional' : ''}`;
    btn.innerHTML = formatStopLabel(diag.start);
    btn.addEventListener('click', () => onClickStop(diag.start.id));
    bottomLabels.appendChild(btn);
  } else {
    const startCond = isConditionalStop(route.code, diag.start.id);
    const startBtn = doc.createElement('button');
    startBtn.type = 'button';
    startBtn.className = `u-term-btn${startCond ? ' is-conditional' : ''}`;
    startBtn.innerHTML = formatStopLabel(diag.start);
    startBtn.addEventListener('click', () => onClickStop(diag.start.id));

    const endCond = isConditionalStop(route.code, diag.end.id);
    const endBtn = doc.createElement('button');
    endBtn.type = 'button';
    endBtn.className = `u-term-btn${endCond ? ' is-conditional' : ''}`;
    endBtn.innerHTML = isRoute8Branch
      ? `${formatStopLabel(diag.end)}<small class="u-term-sub">教學日</small>`
      : formatStopLabel(diag.end);
    endBtn.addEventListener('click', () => onClickStop(diag.end.id));

    bottomLabels.appendChild(startBtn);
    bottomLabels.appendChild(endBtn);
  }
  root.appendChild(bottomLabels);

  // 5. Official CUHK Legend Key (matching transport.cuhk.edu.hk PDFs)
  const legend = doc.createElement('div');
  legend.className = 'u-legend';
  const condKeyHtml = hasCondStop
    ? `<span class="u-legend-item" title="${escapeHtml(condCfg ? condCfg.shortNote : '')}">${COND_LEGEND_SVG}部分班次</span>`
    : '';
  legend.innerHTML = `
    <div class="u-legend-keys">
      <span class="u-legend-item">${FIRST_STOP_SVG('', 13)}起點</span>
      <span class="u-legend-item">${LAST_STOP_SVG('', 7, 15)}終點</span>
      ${condKeyHtml}
    </div>
    <span class="u-legend-hint">點擊站名定位</span>
  `;
  root.appendChild(legend);

  container.appendChild(root);
}
