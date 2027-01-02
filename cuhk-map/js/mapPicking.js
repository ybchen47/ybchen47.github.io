import * as THREE from 'three';

export function bindMapPicking({
  campus, layers, ui, locationUI, ensureRouting, startFollowBus, stopFollowBus, focusStop, focusRail, openSportsFacilityById,
}) {
  const { renderer, camera, terrain, bldgs, landmarks } = campus;
  // --- Raycasting: Hover & Click Picking (Buses -> Stops -> East Rail -> Campus Buildings) ---
  const raycaster = new THREE.Raycaster();
  const pointer = new THREE.Vector2();
  let pointerDownPos = null;

  function pickInteractive(clientX, clientY) {
    const rect = renderer.domElement.getBoundingClientRect();
    pointer.x = ((clientX - rect.left) / rect.width) * 2 - 1;
    pointer.y = -((clientY - rect.top) / rect.height) * 2 + 1;
    raycaster.setFromCamera(pointer, camera);

    const { shuttle, rail } = layers;
    if (locationUI.controller?.pickHit(raycaster)) {
      return { kind: 'userloc' };
    }

    if (shuttle?.group.visible) {
      const busHits = raycaster.intersectObjects(shuttle.busPickMeshes, false);
      const visibleBusHit = busHits.find((h) => h.object.parent && h.object.parent.visible);
      if (visibleBusHit) {
        return { kind: 'bus', entry: visibleBusHit.object.userData.busEntry };
      }

      const stopHits = raycaster.intersectObjects(shuttle.stopPickMeshes, false);
      const visibleStopHit = stopHits.find((h) => h.object.parent && h.object.parent.visible);
      if (visibleStopHit) {
        return { kind: 'stop', stop: visibleStopHit.object.userData.stop };
      }
    }

    const railHit = rail ? raycaster.intersectObject(rail.stationTarget, false)[0] : null;
    const bldgHits = bldgs.pickBuildings(raycaster);
    if (railHit && (!bldgHits.length || railHit.distance < bldgHits[0].distance)) {
      return { kind: 'rail' };
    }
    if (bldgHits.length > 0) {
      return { kind: 'building', mesh: bldgHits[0].object };
    }
    if (landmarks?.sportsPickMeshes?.length) {
      const sportHits = raycaster.intersectObjects(landmarks.sportsPickMeshes, false);
      if (sportHits.length > 0) {
        const ud = sportHits[0].object.userData;
        return { kind: 'sport', facilityId: ud.sportsFacilityId, name: ud.sportsName };
      }
    }
    return null;
  }

  let pendingHover = null;
  renderer.domElement.addEventListener('pointermove', (e) => {
    pendingHover = null;
    if (e.pointerType === 'touch') return;
    if (layers.driverView?.isActive()) {
      ui.hideTooltip();
      renderer.domElement.style.cursor = e.buttons !== 0 ? 'grabbing' : 'grab';
      return;
    }
    if (e.buttons !== 0) {
      ui.hideTooltip();
      renderer.domElement.style.cursor = 'grabbing';
      return;
    }
    pendingHover = e;
  });

  function pickHover(e) {
    const hit = pickInteractive(e.clientX, e.clientY);
    if (!hit) {
      bldgs.setHovered(null);
      renderer.domElement.style.cursor = 'grab';
      ui.hideTooltip();
      return;
    }

    renderer.domElement.style.cursor = 'pointer';
    if (hit.kind === 'userloc') {
      bldgs.setHovered(null);
      ui.hideTooltip();
    } else if (hit.kind === 'bus') {
      bldgs.setHovered(null);
      ui.showBusTooltip(hit.entry, e.clientX, e.clientY);
    } else if (hit.kind === 'stop') {
      bldgs.setHovered(null);
      ui.showStopTooltip(hit.stop, e.clientX, e.clientY);
    } else if (hit.kind === 'rail') {
      bldgs.setHovered(null);
      ui.hideTooltip();
    } else if (hit.kind === 'sport') {
      bldgs.setHovered(null);
      ui.hideTooltip();
    } else {
      bldgs.setHovered(hit.mesh);
      ui.showTooltip(hit.mesh.userData.building, e.clientX, e.clientY);
    }
  }

  renderer.domElement.addEventListener('pointerleave', () => {
    pendingHover = null;
    bldgs.setHovered(null);
    ui.hideTooltip();
  });

  // --- Map Touch Long-Press Quick Route Picker ---
  const routeMenuEl = document.getElementById('map-route-menu');
  const mrmFromBtn = document.getElementById('mrm-from');
  const mrmToBtn = document.getElementById('mrm-to');
  let routeMenuPoint = null;
  let longPressTimer = null;
  let longPressStart = null;

  function hideRouteMenu() {
    routeMenuEl?.classList.add('hidden');
    routeMenuPoint = null;
  }

  function pickGroundXZ(clientX, clientY) {
    const rect = renderer.domElement.getBoundingClientRect();
    pointer.x = ((clientX - rect.left) / rect.width) * 2 - 1;
    pointer.y = -((clientY - rect.top) / rect.height) * 2 + 1;
    raycaster.setFromCamera(pointer, camera);
    const hits = bldgs.pickBuildings(raycaster);
    raycaster.intersectObject(terrain.terrainMesh, false, hits);
    hits.sort((a, b) => a.distance - b.distance);
    if (!hits.length) return null;
    const p = hits[0].point;
    const bldg = hits[0].object?.userData?.building || null;
    return { x: p.x, z: p.z, bldg };
  }

  function openRouteMenu(clientX, clientY) {
    if (!routeMenuEl || layers.driverView?.isActive()) return;
    const hit = pickGroundXZ(clientX, clientY);
    if (!hit) return;
    routeMenuPoint = hit;
    routeMenuEl.style.left = `${Math.min(window.innerWidth - 138, Math.max(8, clientX))}px`;
    routeMenuEl.style.top = `${Math.min(window.innerHeight - 92, Math.max(8, clientY))}px`;
    routeMenuEl.classList.remove('hidden');
  }

  mrmFromBtn?.addEventListener('click', () => {
    const pt = routeMenuPoint;
    hideRouteMenu();
    if (!pt) return;
    ui.setDrawerTab('route');
    ensureRouting().then((rt) => {
      if (!rt) return;
      if (pt.bldg) rt.panel.setFromBuilding(pt.bldg);
      else rt.panel.setFromPoint(pt.x, pt.z);
    });
  });

  mrmToBtn?.addEventListener('click', () => {
    const pt = routeMenuPoint;
    hideRouteMenu();
    if (!pt) return;
    ui.setDrawerTab('route');
    ensureRouting().then((rt) => {
      if (!rt) return;
      if (pt.bldg) rt.panel.setToBuilding(pt.bldg);
      else rt.panel.setToPoint(pt.x, pt.z);
    });
  });

  document.addEventListener('pointerdown', (e) => {
    if (routeMenuEl && !routeMenuEl.classList.contains('hidden') && !e.target.closest('#map-route-menu')) {
      hideRouteMenu();
    }
  });

  renderer.domElement.addEventListener('pointerdown', (e) => {
    if (e.pointerType === 'touch' && e.isPrimary && !document.body.classList.contains('touring')) {
      clearTimeout(longPressTimer);
      longPressStart = { x: e.clientX, y: e.clientY };
      longPressTimer = setTimeout(() => {
        if (longPressStart) openRouteMenu(longPressStart.x, longPressStart.y);
      }, 550);
    }
  });
  renderer.domElement.addEventListener('pointermove', (e) => {
    if (longPressStart && Math.hypot(e.clientX - longPressStart.x, e.clientY - longPressStart.y) > 8) {
      clearTimeout(longPressTimer);
      longPressStart = null;
    }
  });
  renderer.domElement.addEventListener('pointerup', () => {
    clearTimeout(longPressTimer);
    longPressStart = null;
  });
  renderer.domElement.addEventListener('pointercancel', () => {
    clearTimeout(longPressTimer);
    longPressStart = null;
  });

  const stage = document.getElementById('map-stage');
  stage.addEventListener('pointerdown', (e) => {
    pendingHover = null;
    pointerDownPos = !document.body.classList.contains('touring') && e.target === renderer.domElement && e.isPrimary && e.button === 0
      ? { x: e.clientX, y: e.clientY, id: e.pointerId } : null;
  });
  stage.addEventListener('pointercancel', () => { pointerDownPos = null; });

  renderer.domElement.addEventListener('pointerup', (e) => {
    if (e.button !== 0 || pointerDownPos?.id !== e.pointerId) return;
    const dist = Math.hypot(e.clientX - pointerDownPos.x, e.clientY - pointerDownPos.y);
    pointerDownPos = null;
    pendingHover = null;
    if (dist > 5) return;

    const hit = pickInteractive(e.clientX, e.clientY);
    if (!hit) {
      if (layers.driverView?.isActive()) return;
      locationUI.hideLocateCard();
      bldgs.setSelected(null);
      ui.hideInspector();
      ui.hideStop();
      return;
    }

    if (hit.kind === 'userloc') {
      if (layers.driverView?.isActive()) return;
      locationUI.openLocateCard();
    } else if (hit.kind === 'bus') {
      locationUI.hideLocateCard();
      if (layers.driverView?.isActive() && hit.entry !== layers.driverView.getActiveBus()) {
        layers.driverView.exit(false);
      }
      ui.setDrawerTab('shuttle');
      ui.setActiveRoute(hit.entry.route.code, false);
      startFollowBus(hit.entry);
    } else if (hit.kind === 'stop') {
      locationUI.hideLocateCard();
      if (layers.driverView?.isActive()) return;
      focusStop(hit.stop);
    } else if (hit.kind === 'rail') {
      locationUI.hideLocateCard();
      focusRail();
    } else if (hit.kind === 'sport') {
      locationUI.hideLocateCard();
      if (layers.driverView?.isActive()) return;
      bldgs.setSelected(null);
      ui.hideInspector();
      openSportsFacilityById?.(hit.facilityId);
    } else {
      locationUI.hideLocateCard();
      if (layers.driverView?.isActive()) {
        stopFollowBus();
      }
      bldgs.setSelected(hit.mesh);
      ui.showInspector(hit.mesh.userData.building);
    }
  });

  return function flushHover(driving) {
    if (!pendingHover) return;
    if (!driving) pickHover(pendingHover);
    pendingHover = null;
  };
}
