import * as THREE from 'three';

export function createMapLayout({
  campus, layers, zoneLabels, railMarker, railStationPos, transitRailBadge,
  invalidateScene, invalidateLayout,
}) {
  const { camera, renderer, sampler } = campus;
  const railProjection = new THREE.Vector3();
  const transitRailProj = new THREE.Vector3();

  // On phones the menu dismisses any open detail sheet. Retain its framing
  // across menu toggles until a new focus, sheet or viewport replaces it.
  let retainedRise = 0;
  // Measure screen-space badge sizes dynamically as deferred label sets arrive
  const sizes = new Map();
  function measureBadgeElements(els) {
    // One layout per arriving layer, instead of flushing layout for each badge.
    const fresh = Array.from(els).filter(el => !sizes.has(el));
    for (const el of fresh) el.style.display = 'inline-flex';
    for (const el of fresh) sizes.set(el, [el.offsetWidth, el.offsetHeight]);
    for (const el of fresh) el.style.display = 'none';
  }

  // --- Resize Handling ---
  window.addEventListener('resize', () => {
    invalidateScene();
    invalidateLayout();
    lastRise = undefined;
    retainedRise = 0;
    layers.shuttle?.setViewHeight(window.innerHeight);
    layers.walkRouting?.renderer.setViewHeight(window.innerHeight);
    camera.aspect = window.innerWidth / window.innerHeight;
    camera.updateProjectionMatrix();
    renderer.setSize(window.innerWidth, window.innerHeight);
  });

  // All projected labels share screen space. Measure initial badges now;
  // deferred dining & bus-stop badges register via measureBadgeElements().
  measureBadgeElements(document.querySelectorAll('#rail-marker, .zone-label'));
  const panels = document.querySelectorAll(
    '.sidebar-panel, .search-results, .inspector, .rail-board, .stop-detail, .locate-card, .map-controls-dock, .follow-hud, .attribution'
  );

  const occupied = [];
  function place(el, x, y, size = sizes.get(el)) {
    if (!size) return false;
    const [w, h] = size;
    const left = x - w / 2 - 4, right = x + w / 2 + 4, top = y - h - 4, bottom = y + 4;
    const blocked = left < 0 || right > innerWidth || top < 0 || bottom > innerHeight ||
      occupied.some(r => left < r.right && right > r.left && top < r.bottom && bottom > r.top);
    el.style.display = blocked ? 'none' : 'inline-flex';
    if (blocked) return false;
    occupied.push({ left, right, top, bottom });
    const px = Math.floor(x * 64) / 64, py = Math.floor(y * 64) / 64;
    el.style.transform = `translate3d(${px}px, ${py}px, 0) translate(-50%, var(--badge-anchor, -100%)) scale(var(--badge-scale, 1))`;
    return true;
  }

  const drawer = document.getElementById('drawer-body');
  const inspector = document.getElementById('inspector');
  const diningTab = document.getElementById('tab-dining');
  const sportsTab = document.getElementById('tab-sports');
  const railBoard = document.querySelector('.rail-board');
  let lastRise, targetRise = 0;
  const panelRects = [];
  const resizeObserver = new ResizeObserver(invalidateLayout);
  const panelObserver = new MutationObserver(records => {
    if (records.some(r => r.oldValue !== r.target.className)) invalidateLayout();
  });
  for (const panel of panels) {
    resizeObserver.observe(panel);
    panel.addEventListener('animationend', invalidateLayout);
  }
  for (const el of [...panels, drawer, ...document.querySelectorAll('.tab-panel')]) {
    panelObserver.observe(el, { attributes: true, attributeOldValue: true, attributeFilter: ['class'] });
  }

  function measurePanels() {
    panelRects.length = 0;
    let stopBounds;
    for (const panel of panels) {
      const rect = panel.getBoundingClientRect();
      if (!rect.width || !rect.height) continue;
      panelRects.push(rect);
      if (panel.id === 'stop-detail') stopBounds = rect;
    }
    const sheet = railBoard.classList.contains('hidden') ? inspector : railBoard;
    let rise = innerWidth <= 760 && innerHeight > 520 && !sheet.classList.contains('hidden')
      ? Math.max(0, Math.round((sheet.offsetHeight - 100) / 2)) : 0;
    if (stopBounds && innerHeight > 520 && stopBounds.left < innerWidth / 2 + 36) {
      rise = Math.min(0, Math.round(innerHeight / 2 - stopBounds.bottom - 54));
    }
    if (stopBounds || !sheet.classList.contains('hidden')) retainedRise = 0;
    targetRise = retainedRise || rise;
  }

  function positionSheet(dt) {
    if (lastRise === targetRise) return;
    const gap = targetRise - lastRise;
    lastRise = lastRise === undefined || Math.abs(gap) < .25
      ? targetRise : targetRise - gap * Math.exp(-20 * dt);
    camera.setViewOffset(innerWidth, innerHeight, 0, lastRise, innerWidth, innerHeight);
  }

  const locProjection = new THREE.Vector3();
  function layoutLabels() {
    const { locate, walkRouting, shuttle, diningLabels, sportsLabels } = layers;
    occupied.length = 0;
    occupied.push(...panelRects);
    if (locate?.getWorldPosition(locProjection)) {
      locProjection.project(camera);
      if (Math.abs(locProjection.z) < 1 && Math.abs(locProjection.x) < 1) {
        const lx = (1 + locProjection.x) * innerWidth / 2;
        const ly = (1 - locProjection.y) * innerHeight / 2;
        occupied.push({ left: lx - 18, right: lx + 18, top: ly - 18, bottom: ly + 18 });
      }
    }
    const diningFocus = !drawer.classList.contains('collapsed') && !diningTab.classList.contains('hidden');
    const sportsFocus = !drawer.classList.contains('collapsed') && Boolean(sportsTab && !sportsTab.classList.contains('hidden'));
    railProjection.copy(railStationPos).project(camera);
    if (Math.abs(railProjection.z) < 1 && Math.abs(railProjection.x) < 1) {
      const x = (1 + railProjection.x) * innerWidth / 2;
      const y = (1 - railProjection.y) * innerHeight / 2 - 6;
      const offset = !place(railMarker, x, y) && x > innerWidth - 110;
      if (offset) place(railMarker, x - 76, y);
      railMarker.classList.toggle('offset', offset);
    } else railMarker.style.display = 'none';

    const railOv = walkRouting?.renderer.getRailOverlay?.();
    if (railOv && transitRailBadge) {
      transitRailProj.set(railOv.x, sampler.sampleRaw(railOv.x, railOv.z) * layers.exaggeration + 14, railOv.z).project(camera);
      if (Math.abs(transitRailProj.z) < 1 && Math.abs(transitRailProj.x) < 1) {
        const tx = (1 + transitRailProj.x) * innerWidth / 2;
        const ty = (1 - transitRailProj.y) * innerHeight / 2 - 10;
        if (transitRailBadge.textContent !== railOv.text) transitRailBadge.textContent = railOv.text;
        transitRailBadge.classList.remove('hidden');
        transitRailBadge.style.transform = `translate3d(${Math.round(tx)}px, ${Math.round(ty)}px, 0) translate(-50%, -100%)`;
      } else {
        transitRailBadge.classList.add('hidden');
      }
    } else if (transitRailBadge) {
      transitRailBadge.classList.add('hidden');
    }
    if (diningFocus && diningLabels) diningLabels.update(camera, innerWidth, innerHeight, place, true);
    if (sportsFocus && sportsLabels) sportsLabels.update(camera, innerWidth, innerHeight, place, true);
    const routeFocus = Boolean(shuttle?.hasSelection());
    if (routeFocus && shuttle) shuttle.updateStopLabels(camera, innerWidth, innerHeight, place);
    zoneLabels.update(camera, innerWidth, innerHeight, place);
    if (!routeFocus && shuttle) shuttle.updateStopLabels(camera, innerWidth, innerHeight, place);
    if (!diningFocus && diningLabels) diningLabels.update(camera, innerWidth, innerHeight, place, false);
    if (!sportsFocus && sportsLabels) sportsLabels.update(camera, innerWidth, innerHeight, place, false);
  }

  return {
    measureBadgeElements, measurePanels, positionSheet, layoutLabels,
    resetOffset() { lastRise = undefined; },
    retainOffset() {
      retainedRise = lastRise ?? 0;
      invalidateLayout();
    },
    releaseOffset() {
      if (retainedRise) {
        retainedRise = 0;
        invalidateLayout();
      }
    },
  };
}
