import { escapeHtml } from './dom.js';

const ZONE_ORDER = [
  'central',
  'chung_chi',
  'new_asia',
  'united',
  'shaw',
  'morningside',
  'sh_ho',
  'wu_yee_sun',
  'lee_woo_sing',
  'cw_chu',
  'area39',
  'east_station',
];

export function initMapControls({ doc, callbacks, zones, campusBuildings, compact, collapseDrawer }) {
  const zoneListEl = doc.getElementById('zone-list');
  const zoneResetBtn = doc.getElementById('zone-reset');
  const compassBtn = doc.getElementById('compass-btn');
  const compassNeedle = doc.getElementById('compass-needle');
  const btn3DToggle = doc.getElementById('btn-3d-toggle');
  const pitchSlider = doc.getElementById('pitch-slider');
  const pitchReadout = doc.getElementById('pitch-readout');
  const btnZoomIn = doc.getElementById('btn-zoom-in');
  const btnZoomOut = doc.getElementById('btn-zoom-out');
  let activeZoneKey = null;

  // Count buildings per zone
  const zoneCounts = {};
  for (const b of campusBuildings) {
    zoneCounts[b.zone] = (zoneCounts[b.zone] || 0) + 1;
  }

  // --- Layer toggles ---
  doc.getElementById('toggle-contours').addEventListener('change', (e) => {
    callbacks.onContoursToggle(e.target.checked);
  });
  doc.getElementById('toggle-labels').addEventListener('change', (e) => {
    callbacks.onLabelsToggle(e.target.checked);
  });
  doc.getElementById('toggle-dining').addEventListener('change', (e) => {
    callbacks.onDiningLabelsToggle(e.target.checked);
  });
  doc.getElementById('toggle-sports')?.addEventListener('change', (e) => {
    callbacks.onSportsLabelsToggle?.(e.target.checked);
  });
  doc.getElementById('toggle-footpaths').addEventListener('change', (e) => {
    callbacks.onFootpathsToggle(e.target.checked);
  });
  doc.getElementById('toggle-context').addEventListener('change', (e) => {
    callbacks.onContextToggle(e.target.checked);
  });

  const diningOnlyBtn = doc.getElementById('dining-only-btn');
  let diningOnlyActive = false;
  function syncDiningOnlyUI(active) {
    diningOnlyActive = Boolean(active);
    diningOnlyBtn.classList.toggle('active', diningOnlyActive);
    diningOnlyBtn.setAttribute('aria-pressed', String(diningOnlyActive));
    diningOnlyBtn.textContent = diningOnlyActive ? '顯示全部樓宇' : '顯示餐飲樓宇';
    if (diningOnlyActive) {
      activeZoneKey = null;
      zoneChips.forEach((btn) => btn.classList.remove('active'));
      zoneResetBtn.classList.add('hidden');
    }
    callbacks.onDiningOnlyToggle(diningOnlyActive);
  }
  diningOnlyBtn.addEventListener('click', () => syncDiningOnlyUI(!diningOnlyActive));

  // --- Exaggeration slider ---
  const exagSlider = doc.getElementById('exag-slider');
  const exagVal = doc.getElementById('exag-val');
  exagSlider.addEventListener('input', () => {
    const val = parseFloat(exagSlider.value);
    syncExaggerationUI(val);
    callbacks.onExaggerationChange(val);
  });

  // --- Zone chips ---
  const zoneChips = new Map();
  for (const zKey of ZONE_ORDER) {
    const zInfo = zones[zKey];
    if (!zInfo) continue;
    const btn = doc.createElement('button');
    btn.className = 'zone-chip';
    btn.type = 'button';
    btn.innerHTML = `
      <span class="zone-dot"></span>
      <span>${escapeHtml(zInfo.zh.replace('（北部科研區）', ''))}</span>
      <span class="zone-chip-count">${escapeHtml(zoneCounts[zKey] || 0)}</span>
    `;
    btn.querySelector('.zone-dot').style.background = zInfo.accent;
    btn.addEventListener('click', () => toggleZone(zKey, true));
    zoneListEl.appendChild(btn);
    zoneChips.set(zKey, btn);
  }

  zoneResetBtn.addEventListener('click', () => setActiveZone(null, false));

  function setActiveZone(zoneKey, flyToZone = false) {
    activeZoneKey = zoneKey;
    if (zoneKey && diningOnlyActive) syncDiningOnlyUI(false);
    zoneChips.forEach((btn, key) => {
      btn.classList.toggle('active', key === zoneKey);
    });
    zoneResetBtn.classList.toggle('hidden', !zoneKey);
    if (flyToZone && compact.matches) collapseDrawer(true);
    callbacks.onZoneFilterChange(zoneKey, flyToZone);
  }

  doc.getElementById('btn-overview').addEventListener('click', () => {
    if (compact.matches) collapseDrawer(true);
    callbacks.onOverview();
  });

  // --- Apple Maps Draggable Compass (drag left/right to rotate, click to reset North) ---
  let compassDrag = null;
  compassBtn.addEventListener('pointerdown', (e) => {
    e.stopPropagation();
    compassDrag = { startX: e.clientX, lastX: e.clientX, moved: false };
    compassBtn.setPointerCapture?.(e.pointerId);
  });
  compassBtn.addEventListener('pointermove', (e) => {
    if (!compassDrag) return;
    const dx = e.clientX - compassDrag.lastX;
    compassDrag.lastX = e.clientX;
    if (Math.abs(e.clientX - compassDrag.startX) > 4) {
      compassDrag.moved = true;
    }
    if (compassDrag.moved) {
      callbacks.onRotateDelta(dx * 0.015);
    }
  });
  const endCompassDrag = (e) => {
    if (!compassDrag) return;
    const wasClick = !compassDrag.moved;
    compassDrag = null;
    if (compassBtn.hasPointerCapture?.(e.pointerId)) {
      compassBtn.releasePointerCapture(e.pointerId);
    }
    if (wasClick) callbacks.onResetNorth();
  };
  compassBtn.addEventListener('pointerup', endCompassDrag);
  compassBtn.addEventListener('pointercancel', endCompassDrag);

  // --- 3D Toggle & Pitch Angle Slider ---
  btn3DToggle.addEventListener('click', () => callbacks.onToggle3D());
  pitchSlider.addEventListener('input', () => {
    callbacks.onPitchChange(parseFloat(pitchSlider.value));
  });

  // --- Zoom +/- ---
  btnZoomIn.addEventListener('click', () => callbacks.onZoomIn());
  btnZoomOut.addEventListener('click', () => callbacks.onZoomOut());

  // Avoid rewriting the toolbar and forcing Safari to lay it out again
  // on every animation frame while only the buses are moving.
  let lastHeading, lastMode, lastPitch;
  function updateCameraControls({ is3D, pitchDeg, azimuth }) {
    const heading = (azimuth * 180 / Math.PI).toFixed(1);
    if (lastHeading !== heading) {
      compassNeedle.style.transform = `rotate(${heading}deg)`;
      lastHeading = heading;
    }
    if (lastMode !== is3D) {
      btn3DToggle.classList.toggle('active', is3D);
      btn3DToggle.textContent = is3D ? '2D' : '3D';
      btn3DToggle.title = is3D ? '切換回 2D 俯視地圖' : '切換至 3D 立體視角';
      lastMode = is3D;
    }
    const pitch = Math.max(0, Math.min(72, Math.round(pitchDeg)));
    if (lastPitch !== pitch) {
      pitchReadout.textContent = `${pitch}°`;
      lastPitch = pitch;
    }
    if (doc.activeElement !== pitchSlider && pitchSlider.valueAsNumber !== pitch) {
      pitchSlider.value = String(pitch);
    }
  }

  function syncExaggerationUI(val) {
    exagSlider.value = String(val);
    const pct = 100 * (Number(val) - exagSlider.min) / (exagSlider.max - exagSlider.min);
    exagSlider.style.setProperty('--progress', pct + '%');
    exagVal.textContent = `${Number(val).toFixed(1)}×`;
  }

  function toggleZone(zoneKey, flyToZone = false) {
    setActiveZone(activeZoneKey === zoneKey ? null : zoneKey, flyToZone);
  }
  return { setActiveZone, toggleZone, syncExaggerationUI, updateCameraControls };
}
