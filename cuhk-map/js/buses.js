import * as THREE from 'three';
import { surfaceBuilder } from './surface.js';
import { routeObstacles, clearWalls, buildRouteSurface } from './routeSurface.js';

/**
 * Official CUHK Campus Shuttle Bus & Paid Shuttle Light Bus 3D Animation Engine.
 *
 * Authentic Hong Kong Left-Hand Traffic (LHT):
 * - In Three.js (+X East, +Y Up, +Z South), for forward unit tangent F = (dx, 0, dz),
 *   the LEFT vector is U x F = (+dz, 0, -dx).
 * - Vehicles and highlights share left-lane paths with clearance around buildings.
 * - Distinct 3D models for full-size CUHK Shuttle Coaches vs compact Paid Shuttle Light Buses (小巴).
 * - Supports all 14 official CUHK Transport Office routes across 4 service categories:
 *   daytime (1, 2, 2S, 3, 4, 8), meet_class (5, 6A, 6B, 7), night_holiday (N, H), paid_minibus (小巴上, 小巴下).
 */

// Strictly positive LEFT-lane offsets (meters left of dashed road centerline, within 3.4m half-width)
const LEFT_LANE_SLOTS = [1.30, 1.56, 1.82, 2.08, 2.34, 1.43, 1.69, 1.95, 2.21, 2.45];

export function buildShuttleSystem(featuresData, sampler, stopLabelsEl, onSelectStop) {
  const routesData = featuresData.shuttleRoutes || [];
  const stopsData = featuresData.shuttleStops || [];

  const group = new THREE.Group();
  group.name = 'ShuttleBusSystem';

  const routesGroup = new THREE.Group();
  routesGroup.name = 'ShuttleRoutes';
  group.add(routesGroup);

  const stopsGroup = new THREE.Group();
  stopsGroup.name = 'ShuttleStops';
  group.add(stopsGroup);

  const busesGroup = new THREE.Group();
  busesGroup.name = 'ShuttleBuses';
  group.add(busesGroup);

  const ripplesGroup = new THREE.Group();
  ripplesGroup.name = 'StopRipples';
  group.add(ripplesGroup);

  // State
  let visible = true;
  let busStopsVisible = true;
  let miniStopsVisible = true;
  let paused = false;
  let speedMul = 1.0;
  let activeCategory = 'all';     // Show all 3 sections on map unless a single route is selected
  let activeRouteCode = null;     // null = show activeCategory
  let hiddenBusEntry = null;      // hidden when sitting inside this bus in driver view
  let exaggeration = 1.0;

  const routeObjects = new Map();
  const busEntries = [];
  const busPickMeshes = [];
  const stopObjects = new Map();
  const stopPickMeshes = [];
  const activeRipples = [];

  const nearby = routeObstacles(featuresData.buildings || []);
  const viewHeight = { value: 800 };
  const routeMaterials = [];
  let drawnRoute = null;
  const vehicleAssets = createSharedVehicleAssets();

  const stopsById = new Map();
  for (const s of stopsData) stopsById.set(s.id, s);

  // --- 1. Build All 14 Official Route Ribbons, Directional Chevrons & Vehicles ---
  // Only the selected route is drawn. Keep its overlays just above the markings.
  routesData.forEach((route, idx) => {
    const leftLaneOffset = LEFT_LANE_SLOTS[idx % LEFT_LANE_SLOTS.length];
    const routeColor = new THREE.Color(route.color);
    // Dynamic road-width LEFT-lane offset (15m ramp + miter cap 2 + inner-loop trim + clearWalls + 5-pt smooth)
    const offsetPts = buildLeftOffsetPolyline(
      route.path,
      route.pathHalfWidth,
      leftLaneOffset,
      Boolean(route.isLoop),
      nearby
    );
    const cumDists = [0];
    let totalLen = 0;
    for (let i = 1; i < offsetPts.length; i++) {
      totalLen += Math.hypot(
        offsetPts[i][0] - offsetPts[i - 1][0],
        offsetPts[i][1] - offsetPts[i - 1][1]
      );
      cumDists.push(totalLen);
    }

    // Project every stop monotonically onto this route's actual offset lane polyline (stop.distOnLane)
    const centerLen = Math.max(1.0, route.lengthM || totalLen);
    let prevLaneD = 0;
    for (let si = 0; si < (route.stops || []).length; si++) {
      const st = route.stops[si];
      const stopMeta = stopsById.get(st.id);
      if (si === 0 || !stopMeta || offsetPts.length < 2) {
        st.distOnLane = si === 0 ? 0 : Math.min(totalLen, (st.dist / centerLen) * totalLen);
        prevLaneD = st.distOnLane;
        continue;
      }
      const expD = (st.dist / centerLen) * totalLen;
      let bestScore = Infinity;
      let bestD = Math.max(prevLaneD, expD);
      for (let k = 0; k < offsetPts.length - 1; k++) {
        if (cumDists[k + 1] + 1.0 < prevLaneD) continue;
        const ax = offsetPts[k][0], az = offsetPts[k][1];
        const bx = offsetPts[k + 1][0], bz = offsetPts[k + 1][1];
        const dx = bx - ax, dz = bz - az;
        const l2 = dx * dx + dz * dz;
        const t = l2 > 1e-9 ? Math.max(0, Math.min(1, ((stopMeta.x - ax) * dx + (stopMeta.z - az) * dz) / l2)) : 0;
        const qx = ax + t * dx, qz = az + t * dz;
        const dSeg = Math.hypot(stopMeta.x - qx, stopMeta.z - qz);
        const candD = cumDists[k] + t * (cumDists[k + 1] - cumDists[k]);
        if (candD < prevLaneD - 0.5) continue;
        const score = dSeg + 0.04 * Math.abs(candD - expD);
        if (score < bestScore) {
          bestScore = score;
          bestD = Math.max(prevLaneD, candD);
        }
      }
      st.distOnLane = Math.min(totalLen, bestD);
      prevLaneD = st.distOnLane;
    }

    // Create 3D vehicles (full-size CUHK bus vs compact Paid Shuttle Light Bus)
    const routeBuses = [];
    const count = route.busCount || 2;
    const isMinibus = route.vehicle === 'minibus';

    for (let bIdx = 0; bIdx < count; bIdx++) {
      const busRoot = isMinibus
        ? createMinibusModel(vehicleAssets, routeColor)
        : createCoachModel(vehicleAssets, routeColor);
      busesGroup.add(busRoot);

      const hitbox = new THREE.Mesh(vehicleAssets.hitboxGeo, vehicleAssets.hitboxMat);
      hitbox.position.y = 2.6;
      hitbox.userData = { kind: 'bus', route, busIndex: bIdx, busEntry: null };
      busRoot.add(hitbox);
      busPickMeshes.push(hitbox);

      const startDist = ((bIdx + 0.14) / count) * Math.max(10, totalLen - 30);
      const entry = {
        route,
        busIndex: bIdx,
        mesh: busRoot,
        hitbox,
        offsetPts,
        cumDists,
        totalLen,
        yBias: 0.51,
        dist: startDist,
        dwellTimer: 0,
        lastStopIdx: -1,
        currentStopName: route.stops[0] ? route.stops[0].zh : '',
        nextStop: route.stops[1] || route.stops[0] || null,
        nextStopDist: 0,
        speedFactor: 1.0,
        worldPos: new THREE.Vector3(),
        forward: new THREE.Vector3(0, 0, 1),
        hasHeading: false,
      };
      hitbox.userData.busEntry = entry;
      routeBuses.push(entry);
      busEntries.push(entry);
    }

    routeObjects.set(route.code, {
      route,
      routeColor,
      buses: routeBuses,
      offsetPts,
      totalLen,
    });
  });

  // --- 2. Build 51 Distinct Official Stop Markers (校巴站 vs 小巴站, zero overlap, strictly off-road) ---
  const busStemGeo = new THREE.CylinderGeometry(0.28, 0.34, 6.2, 8);
  const busDiscGeo = new THREE.CylinderGeometry(1.5, 1.5, 0.78, 16);
  const miniStemGeo = new THREE.CylinderGeometry(0.26, 0.32, 6.0, 8);
  const miniBoardGeo = new THREE.BoxGeometry(2.9, 1.95, 0.72);

  const stopHitGeo = new THREE.SphereGeometry(6.0, 10, 8);

  const busStemMat = new THREE.MeshStandardMaterial({ color: '#424d5c', roughness: 0.6 });
  const miniStemMat = new THREE.MeshStandardMaterial({ color: '#147a4d', roughness: 0.55 });
  const stopHitMat = new THREE.MeshBasicMaterial({ visible: false });

  for (const stop of stopsData) {
    const isMinibusStop = stop.kind === 'minibus';
    const pin = new THREE.Group();
    const rawH = sampler.sampleRaw(stop.x, stop.z);
    pin.position.set(stop.x, rawH + 0.51, stop.z);

    const stem = new THREE.Mesh(
      isMinibusStop ? miniStemGeo : busStemGeo,
      isMinibusStop ? miniStemMat : busStemMat
    );
    stem.position.y = 3.5;
    pin.add(stem);

    const discMat = new THREE.MeshStandardMaterial({
      color: isMinibusStop ? '#ecfdf5' : '#ffffff',
      emissive: isMinibusStop ? '#159960' : '#6b3fa0',
      emissiveIntensity: isMinibusStop ? 0.35 : 0.25,
      roughness: 0.35,
    });
    const signMesh = new THREE.Mesh(isMinibusStop ? miniBoardGeo : busDiscGeo, discMat);
    signMesh.position.y = isMinibusStop ? 7.6 : 7.2;
    pin.add(signMesh);

    const baseRingMat = new THREE.MeshBasicMaterial({
      color: isMinibusStop ? '#159960' : '#6b3fa0',
      transparent: true,
      opacity: 0.56,
      side: THREE.DoubleSide,
      depthWrite: false,
    });
    const ring = surfaceBuilder(sampler);
    const rim = (i, radius) => [
      stop.x + Math.cos(i * Math.PI / 12) * radius,
      stop.z + Math.sin(i * Math.PI / 12) * radius,
    ];
    for (let i = 0; i < 24; i++) {
      ring.quad(rim(i, 0.7), rim(i, 1.4), rim(i + 1, 1.4), rim(i + 1, 0.7));
    }
    const baseRing = new THREE.Mesh(ring.geometry(), baseRingMat);
    baseRing.position.y = 0.48;
    baseRing.renderOrder = 10;
    stopsGroup.add(baseRing);

    const hitbox = new THREE.Mesh(stopHitGeo, stopHitMat);
    hitbox.position.y = 5.0;
    hitbox.userData = { kind: 'stop', stop };
    pin.add(hitbox);
    stopPickMeshes.push(hitbox);

    // On-map floating pill label clearly tagged 小巴站 vs 校巴站
    let labelEl = null;
    if (stopLabelsEl) {
      labelEl = document.createElement('button');
      labelEl.type = 'button';
      labelEl.className = `stop-map-label ${isMinibusStop ? 'is-minibus' : 'is-bus'}`;
      const tag = isMinibusStop ? '小巴站' : '校巴站';
      labelEl.setAttribute('aria-label', tag + ' ' + stop.zh);
      labelEl.title = tag + ' · ' + stop.zh;
      labelEl.innerHTML = `<span class="sml-tag">${tag}</span><span class="sml-name">${escapeLabel(stop.zh)}</span>`;
      labelEl.style.display = 'none';
      labelEl.addEventListener('click', (e) => {
        e.stopPropagation();
        if (onSelectStop) onSelectStop(stop);
      });
      stopLabelsEl.appendChild(labelEl);
    }

    stopsGroup.add(pin);
    stopObjects.set(stop.id, {
      stop,
      isMinibusStop,
      pin,
      rawH,
      discMat,
      baseRingMat,
      baseRing,
      labelEl,
    });
  }

  // --- Stop Arrival Ripple Effect ---
  const rippleGeo = new THREE.RingGeometry(2.5, 4.0, 24);
  rippleGeo.rotateX(-Math.PI / 2);

  function spawnStopRipple(stObj, colorHex) {
    if (!stObj.pin.visible) return;
    const { x, z } = stObj.stop;
    const rawH = sampler.sampleRaw(x, z);
    const mat = new THREE.MeshBasicMaterial({
      color: colorHex,
      transparent: true,
      opacity: 0.85,
      side: THREE.DoubleSide,
      depthWrite: false,
    });
    const mesh = new THREE.Mesh(rippleGeo, mat);
    mesh.position.set(x, rawH * exaggeration + 1.95, z);
    mesh.renderOrder = 7;
    ripplesGroup.add(mesh);
    activeRipples.push({ mesh, mat, pin: stObj.pin, age: 0, maxAge: 1.15, rawH });
  }

  // --- Arc-length sampler (handles both closed loops and open one-way routes) ---
  function sampleRoutePoint(offsetPts, cumDists, totalLen, dist, isLoop, targetVec) {
    let d = dist;
    if (isLoop) {
      d = d % totalLen;
      if (d < 0) d += totalLen;
    } else {
      d = Math.max(0, Math.min(totalLen, d));
    }

    let lo = 0;
    let hi = cumDists.length - 1;
    while (lo < hi - 1) {
      const mid = (lo + hi) >> 1;
      if (cumDists[mid] <= d) lo = mid;
      else hi = mid;
    }

    const segLen = Math.max(1e-4, cumDists[hi] - cumDists[lo]);
    const t = Math.max(0, Math.min(1, (d - cumDists[lo]) / segLen));
    const x = offsetPts[lo][0] + (offsetPts[hi][0] - offsetPts[lo][0]) * t;
    const z = offsetPts[lo][1] + (offsetPts[hi][1] - offsetPts[lo][1]) * t;
    const y = sampler.sample(x, z, exaggeration);
    targetVec.set(x, y, z);
    return targetVec;
  }

  function isRouteShown(route) {
    if (activeRouteCode) return route.code === activeRouteCode;
    if (activeCategory === 'all') return true;
    return route.category === activeCategory;
  }

  const tmpPos = new THREE.Vector3();
  const tmpAhead = new THREE.Vector3();
  const tmpBack = new THREE.Vector3();
  const tmpTargetFwd = new THREE.Vector3();

  applyVisibility();
  update(0.016);

  function update(dt) {
    const safeDt = Math.min(0.08, Math.max(0.0, dt));

    for (const entry of busEntries) {
      const { route, offsetPts, cumDists, totalLen, yBias } = entry;
      if (totalLen < 5) continue;
      const shown = visible && isRouteShown(route);

      if (!paused && shown) {
        if (entry.dwellTimer > 0) {
          entry.speedFactor = 0.0;
          entry.nextStopDist = 0.0;
          entry.dwellTimer -= safeDt * Math.max(0.5, speedMul);
          // For one-way routes finished dwelling at end terminus, dispatch fresh run from start
          if (entry.dwellTimer <= 0 && !route.isLoop && entry.dist >= totalLen - 6) {
            entry.dist = 0;
            entry.lastStopIdx = 0;
            entry.currentStopName = route.stops[0] ? route.stops[0].zh : '';
            entry.nextStop = route.stops[1] || route.stops[0] || null;
          }
        } else {
          let speedFactor = 1.0;
          const stops = route.stops || [];
          let nextStopObj = stops[stops.length - 1] || null;
          let minAhead = totalLen;

          for (let si = 0; si < stops.length; si++) {
            const stopLaneD = stops[si].distOnLane !== undefined ? stops[si].distOnLane : stops[si].dist;
            let gap = stopLaneD - entry.dist;
            if (route.isLoop) {
              if (gap < 0) gap += totalLen;
            } else {
              if (gap < -1) continue;
            }
            if (gap >= 0 && gap < minAhead) {
              minAhead = gap;
              nextStopObj = stops[si];
            }
            if (gap >= 0 && gap < 4.5 && entry.lastStopIdx !== si) {
              entry.lastStopIdx = si;
              entry.dwellTimer = !route.isLoop && si === stops.length - 1 ? 1.6 : 1.15;
              entry.currentStopName = stops[si].zh;
              const stObj = stopObjects.get(stops[si].id);
              if (stObj) spawnStopRipple(stObj, route.color);
              break;
            }
          }

          if (minAhead < 22) {
            speedFactor = 0.42 + 0.58 * (minAhead / 22);
          }

          entry.speedFactor = speedFactor;
          entry.nextStopDist = minAhead;
          entry.nextStop = nextStopObj;
          const step = route.speed * speedMul * speedFactor * safeDt;
          if (route.isLoop) {
            entry.dist = (entry.dist + step) % totalLen;
          } else {
            entry.dist = Math.min(totalLen, entry.dist + step);
            if (entry.dist >= totalLen - 0.5 && entry.dwellTimer <= 0) {
              entry.dwellTimer = 1.5;
              entry.currentStopName = stops[stops.length - 1] ? stops[stops.length - 1].zh : '';
            }
          }

          if (entry.lastStopIdx >= 0 && stops[entry.lastStopIdx]) {
            const lastD =
              stops[entry.lastStopIdx].distOnLane !== undefined
                ? stops[entry.lastStopIdx].distOnLane
                : stops[entry.lastStopIdx].dist;
            let away = Math.abs(entry.dist - lastD);
            if (route.isLoop) away = Math.min(away, totalLen - away);
            if (away > 18) entry.lastStopIdx = -1;
          }
        }
      }

      if (!shown) continue;

      const lookDist = Math.max(4.5, (route.speed || 28) * 0.25);
      sampleRoutePoint(offsetPts, cumDists, totalLen, entry.dist, route.isLoop, tmpPos);
      sampleRoutePoint(offsetPts, cumDists, totalLen, entry.dist + lookDist, route.isLoop, tmpAhead);
      sampleRoutePoint(offsetPts, cumDists, totalLen, entry.dist - lookDist, route.isLoop, tmpBack);

      entry.worldPos.set(tmpPos.x, Math.max(tmpPos.y, (tmpAhead.y + tmpBack.y) / 2) + yBias, tmpPos.z);
      entry.mesh.position.copy(entry.worldPos);

      tmpAhead.y += yBias;
      tmpBack.y += yBias;
      tmpTargetFwd.subVectors(tmpAhead, tmpBack);
      if (tmpTargetFwd.lengthSq() > 1e-6) {
        tmpTargetFwd.normalize();
        if (!entry.hasHeading || safeDt <= 0) {
          entry.forward.copy(tmpTargetFwd);
          entry.hasHeading = true;
        } else {
          // Exponential heading smoothing (tau = 0.15s) to prevent yaw jitter on tight curves
          const alpha = 1.0 - Math.exp(-safeDt / 0.15);
          entry.forward.lerp(tmpTargetFwd, alpha).normalize();
        }
        entry.mesh.lookAt(
          entry.worldPos.x + entry.forward.x * 10,
          entry.worldPos.y + entry.forward.y * 10,
          entry.worldPos.z + entry.forward.z * 10
        );
      }
    }

    // Update ripples
    for (let i = activeRipples.length - 1; i >= 0; i--) {
      const r = activeRipples[i];
      r.age += safeDt;
      const p = r.age / r.maxAge;
      if (p >= 1.0) {
        ripplesGroup.remove(r.mesh);
        r.mat.dispose();
        activeRipples.splice(i, 1);
      } else {
        const s = 1.0 + p * 3.8;
        r.mesh.scale.set(s, 1, s);
        r.mat.opacity = 0.85 * (1.0 - p);
      }
    }
  }

  function applyVisibility() {
    // All routes share a single active highlight. Reuse the compiled
    // material programs, and release the previous route's vertex buffers.
    if (activeRouteCode !== drawnRoute) {
      const previous = routesGroup.children[0];
      if (previous) {
        previous.children[0].geometry.dispose();
        routesGroup.remove(previous);
      }
      const next = routeObjects.get(activeRouteCode);
      if (next) {
        const route = buildRouteSurface(next.offsetPts, next.routeColor, sampler, nearby, viewHeight, routeMaterials);
        route.name = 'Route_' + activeRouteCode;
        for (const mesh of route.children) mesh.scale.y = exaggeration;
        routesGroup.add(route);
      }
      drawnRoute = activeRouteCode;
    }
    routesGroup.visible = visible && !!activeRouteCode;
    // Route/vehicle visibility is independent of the two stop layers.
    // During a route preview keep the stop list scoped to that route.
    const visibleRouteCodes = new Set();
    for (const [code, obj] of routeObjects) {
      const matches = isRouteShown(obj.route);
      if (matches) visibleRouteCodes.add(code);
      for (const b of obj.buses) b.mesh.visible = visible && matches && b !== hiddenBusEntry;
    }
    stopsGroup.visible = busStopsVisible || miniStopsVisible;
    group.visible = visible || stopsGroup.visible;

    // Highlight stops strictly by type & active routes (校巴站 purple vs 小巴站 emerald)
    const activeRouteObj = activeRouteCode ? routeObjects.get(activeRouteCode) : null;
    const busAccent =
      activeRouteObj && activeRouteObj.route.vehicle !== 'minibus'
        ? new THREE.Color(activeRouteObj.route.color)
        : new THREE.Color('#6b3fa0');
    const miniAccent =
      activeRouteObj && activeRouteObj.route.vehicle === 'minibus'
        ? new THREE.Color(activeRouteObj.route.color)
        : new THREE.Color('#159960');

    for (const stObj of stopObjects.values()) {
      const servesVisible = stObj.stop.routes.some((rc) => visibleRouteCodes.has(rc));
      const enabled = stObj.isMinibusStop ? miniStopsVisible : busStopsVisible;
      stObj.pin.visible = enabled && servesVisible;
      stObj.baseRing.visible = stObj.pin.visible;
      if (stObj.labelEl) {
        stObj.labelEl.classList.toggle('on-route', !!activeRouteObj && servesVisible);
        stObj.labelEl.style.setProperty('--route', activeRouteObj?.route.color || '');
      }
      const col = stObj.isMinibusStop ? miniAccent : busAccent;
      stObj.discMat.emissive.copy(col);
      stObj.discMat.emissiveIntensity = activeRouteCode && servesVisible ? 0.78 : 0.32;
      stObj.baseRingMat.color.copy(col);
      stObj.baseRingMat.opacity = activeRouteCode && servesVisible ? 0.94 : 0.52;
      if (stObj.labelEl && !stObj.pin.visible) {
        stObj.labelEl.style.display = 'none';
      }
    }
    for (const r of activeRipples) r.mesh.visible = visible && r.pin.visible;
  }

  const dotSize = [8, 8];
  const labelTmp = new THREE.Vector3();

  function updateStopLabels(camera, width, height, place) {
    if (!stopLabelsEl) return;
    if (!stopsGroup.visible) {
      stopLabelsEl.style.display = 'none';
      return;
    }
    stopLabelsEl.style.display = 'block';

    // Keep both networks legible in the overview. Expand names on zoom,
    // when isolating either network, or when inspecting a single route.
    const isolated = activeRouteCode || activeCategory !== 'all' || busStopsVisible !== miniStopsVisible;
    const maxDist = isolated ? 2600 : 1050;
    const candidates = [];

    for (const stObj of stopObjects.values()) {
      if (!stObj.labelEl) continue;
      if (!stObj.pin.visible) {
        stObj.labelEl.style.display = 'none';
        continue;
      }
      labelTmp.set(stObj.stop.x, stObj.rawH * exaggeration + 13.5, stObj.stop.z);
      const dist = camera.position.distanceTo(labelTmp);
      labelTmp.project(camera);
      if (labelTmp.z >= 1.0 || labelTmp.z <= -1.0 || Math.abs(labelTmp.x) > 0.98 || Math.abs(labelTmp.y) > 0.96) {
        stObj.labelEl.style.display = 'none';
        continue;
      }
      const sx = (labelTmp.x * 0.5 + 0.5) * width;
      const sy = (-labelTmp.y * 0.5 + 0.5) * height;
      candidates.push({ stObj, sx, sy, dist });
    }

    candidates.sort((a, b) => a.dist - b.dist);
    for (const c of candidates) {
      const el = c.stObj.labelEl;
      // When a name would overlap a neighbouring badge, try its dot first
      // before hiding the stop. Placement uses premeasured sizes.
      const compact = c.dist > maxDist || !place(el, c.sx, c.sy);
      if (compact) place(el, c.sx, c.sy, dotSize);
      el.classList.toggle('compact', compact);
      el.style.opacity = compact ? '1' : '0.96';
    }
  }

  function setVisible(v) {
    visible = v;
    applyVisibility();
  }

  function setStopsVisible(bus, mini = bus) {
    busStopsVisible = bus;
    miniStopsVisible = mini;
    applyVisibility();
  }

  function setCategory(cat) {
    activeCategory = cat || 'shuttle';
    activeRouteCode = null;
    applyVisibility();
    update(0);
  }

  function setActiveRoute(code) {
    activeRouteCode = code || null;
    if (activeRouteCode && routeObjects.has(activeRouteCode)) {
      const rCat = routeObjects.get(activeRouteCode).route.category;
      if (activeCategory !== 'all' && activeCategory !== rCat) {
        activeCategory = rCat;
      }
    }
    applyVisibility();
    update(0);
  }

  function setPaused(p) {
    paused = Boolean(p);
  }

  function setSpeed(mul) {
    speedMul = mul;
  }

  function setExaggeration(exag) {
    exaggeration = exag;
    routesGroup.traverse(child => { if (child.isMesh) child.scale.y = exag; });
    for (const stObj of stopObjects.values()) {
      stObj.pin.position.y = stObj.rawH * exag + 0.51;
      stObj.baseRing.scale.y = exag;
    }
    update(0);
  }

  function getRouteBounds(code) {
    const obj = routeObjects.get(code);
    if (!obj) return null;
    let minX = Infinity, maxX = -Infinity, minZ = Infinity, maxZ = -Infinity;
    for (const [x, z] of obj.offsetPts) {
      if (x < minX) minX = x;
      if (x > maxX) maxX = x;
      if (z < minZ) minZ = z;
      if (z > maxZ) maxZ = z;
    }
    const cx = (minX + maxX) * 0.5;
    const cz = (minZ + maxZ) * 0.5;
    const cy = sampler.sample(cx, cz, exaggeration);
    return { cx, cy, cz, path: obj.offsetPts };
  }

  function getStopById(id) {
    const obj = stopObjects.get(id);
    return obj ? obj.stop : null;
  }

  function getFirstBus(code) {
    const obj = routeObjects.get(code);
    return obj && obj.buses.length ? obj.buses[0] : null;
  }

  function setHiddenBus(entry) {
    hiddenBusEntry = entry || null;
    applyVisibility();
  }

  function sampleBusAhead(entry, aheadM, targetVec) {
    if (!entry) return targetVec;
    sampleRoutePoint(
      entry.offsetPts,
      entry.cumDists,
      entry.totalLen,
      entry.dist + aheadM,
      entry.route.isLoop,
      targetVec
    );
    targetVec.y += entry.yBias;
    return targetVec;
  }

  return {
    group,
    busPickMeshes,
    stopPickMeshes,
    update,
    updateStopLabels,
    setViewHeight(height) { viewHeight.value = Math.max(1, height); },
    hasSelection() { return visible && !!activeRouteCode; },
    setVisible,
    setStopsVisible,
    setCategory,
    setActiveRoute,
    setPaused,
    setSpeed,
    setExaggeration,
    setHiddenBus,
    sampleBusAhead,
    getSpeedMul: () => speedMul,
    isPaused: () => paused,
    getRouteBounds,
    getStopById,
    getFirstBus,
  };
}

function escapeLabel(str) {
  return String(str || '')
    .replaceAll('&', '&amp;')
    .replaceAll('<', '&lt;')
    .replaceAll('>', '&gt;');
}

// ---------- Hong Kong Left-Hand Traffic (LHT) Polyline & Arrow Geometry ----------

/**
 * Offsets every point strictly to the LEFT of its forward travel direction (dx, dz)
 * using dynamic road half-widths, 15m linear transition ramps, angle-bisector miters
 * (capped at 2.0 and road-edge clamped), inner-turn self-intersection loop trimming,
 * building wall clearance, and post-clearWalls 5-point smoothing.
 * In Three.js right-handed Y-up (+X East, +Z South): Left = U x F = (+dz, -dx).
 */
function buildLeftOffsetPolyline(pts, pathHalfWidth, slotOffset, isLoop = false, nearby = null) {
  const n = pts.length;
  if (n < 2) return pts.slice();

  // 1. Dynamic per-vertex target offset = min(slotOffset, halfWidth - 1.3), < 0.3 -> 0 (single lane)
  const hws = new Float32Array(n);
  const rawOffs = new Float32Array(n);
  for (let i = 0; i < n; i++) {
    const hw = pathHalfWidth && pathHalfWidth[i] !== undefined ? pathHalfWidth[i] : 3.4;
    hws[i] = hw;
    const o = Math.min(slotOffset, hw - 1.3);
    rawOffs[i] = o < 0.3 ? 0.0 : o;
  }

  // 2. Smooth offset transitions linearly over a 15m window (±7.5m along arc length)
  const cum = new Float32Array(n);
  for (let i = 1; i < n; i++) {
    cum[i] = cum[i - 1] + Math.hypot(pts[i][0] - pts[i - 1][0], pts[i][1] - pts[i - 1][1]);
  }
  const halfWin = 7.5;
  const offs = new Float32Array(n);
  for (let i = 0; i < n; i++) {
    const ci = cum[i];
    let wSum = 0;
    let vSum = 0;
    for (let j = i; j >= 0 && ci - cum[j] <= halfWin; j--) {
      const w = 1.0 - (ci - cum[j]) / (halfWin + 1e-6);
      wSum += w;
      vSum += w * rawOffs[j];
    }
    for (let j = i + 1; j < n && cum[j] - ci <= halfWin; j++) {
      const w = 1.0 - (cum[j] - ci) / (halfWin + 1e-6);
      wSum += w;
      vSum += w * rawOffs[j];
    }
    offs[i] = wSum > 1e-6 ? vSum / wSum : rawOffs[i];
  }

  // 3. Angle-bisector left-normal offset with miter scale cap 2.0 + pavement safety clamp
  const rawOut = [];
  for (let i = 0; i < n; i++) {
    const pPrev = isLoop && n >= 3 ? (i === 0 ? pts[n - 2] : pts[i - 1]) : pts[Math.max(0, i - 1)];
    const pNext = isLoop && n >= 3 ? (i === n - 1 ? pts[1] : pts[i + 1]) : pts[Math.min(n - 1, i + 1)];
    const l1 = Math.hypot(pts[i][0] - pPrev[0], pts[i][1] - pPrev[1]);
    const l2 = Math.hypot(pNext[0] - pts[i][0], pNext[1] - pts[i][1]);

    let nx = 0, nz = 0, scale = 1.0;
    if (l1 > 1e-5 && l2 > 1e-5) {
      const n1x = (pts[i][1] - pPrev[1]) / l1;
      const n1z = -(pts[i][0] - pPrev[0]) / l1;
      const n2x = (pNext[1] - pts[i][1]) / l2;
      const n2z = -(pNext[0] - pts[i][0]) / l2;
      const bx = n1x + n2x;
      const bz = n1z + n2z;
      const blen = Math.hypot(bx, bz);
      if (blen < 1e-4) {
        nx = n1x;
        nz = n1z;
      } else {
        nx = bx / blen;
        nz = bz / blen;
        const dot = nx * n1x + nz * n1z;
        scale = Math.min(2.0, 1.0 / Math.max(0.5, dot));
      }
    } else if (l2 > 1e-5) {
      nx = (pNext[1] - pts[i][1]) / l2;
      nz = -(pNext[0] - pts[i][0]) / l2;
    } else if (l1 > 1e-5) {
      nx = (pts[i][1] - pPrev[1]) / l1;
      nz = -(pts[i][0] - pPrev[0]) / l1;
    }

    const maxSafe = Math.max(0.0, hws[i] - 1.3);
    const o = Math.min(offs[i] * scale, maxSafe);
    rawOut.push([pts[i][0] + nx * o, pts[i][1] + nz * o]);
  }

  // 4. Trim local inner-turn self-intersection loops (window 2..12)
  function segIntersect(a1, a2, b1, b2) {
    const ccw = (p, q, r) => (q[0] - p[0]) * (r[1] - p[1]) - (q[1] - p[1]) * (r[0] - p[0]);
    const d1 = ccw(a1, a2, b1), d2 = ccw(a1, a2, b2);
    const d3 = ccw(b1, b2, a1), d4 = ccw(b1, b2, a2);
    if (!(((d1 > 0 && d2 < 0) || (d1 < 0 && d2 > 0)) && ((d3 > 0 && d4 < 0) || (d3 < 0 && d4 > 0)))) {
      return null;
    }
    const denom = (a1[0] - a2[0]) * (b1[1] - b2[1]) - (a1[1] - a2[1]) * (b1[0] - b2[0]);
    if (Math.abs(denom) < 1e-9) return null;
    const t = ((a1[0] - b1[0]) * (b1[1] - b2[1]) - (a1[1] - b1[1]) * (b1[0] - b2[0])) / denom;
    return [a1[0] + t * (a2[0] - a1[0]), a1[1] + t * (a2[1] - a1[1])];
  }

  let cleaned = rawOut;
  let i = 0;
  while (i < cleaned.length - 3) {
    let trimmed = false;
    const maxJ = Math.min(cleaned.length - 2, i + 12);
    for (let j = i + 2; j <= maxJ; j++) {
      const ix = segIntersect(cleaned[i], cleaned[i + 1], cleaned[j], cleaned[j + 1]);
      if (ix) {
        cleaned = [...cleaned.slice(0, i + 1), ix, ...cleaned.slice(j + 1)];
        trimmed = true;
        break;
      }
    }
    if (!trimmed) i++;
  }

  // 5. Push any grazing samples cleanly away from building walls
  if (nearby) {
    cleaned = cleaned.map((point) => clearWalls(point, nearby));
  }

  // 6. 5-point smoothing window [0.1, 0.2, 0.4, 0.2, 0.1] after clearWalls() to remove small kinks
  const m = cleaned.length;
  if (m >= 5) {
    const w5 = [0.1, 0.2, 0.4, 0.2, 0.1];
    const sm = cleaned.map((p) => [p[0], p[1]]);
    for (let k = 0; k < m; k++) {
      if (!isLoop && (k < 2 || k >= m - 2)) continue;
      let sx = 0, sz = 0;
      for (let d = 0; d < 5; d++) {
        const idxK = isLoop ? (k + d - 2 + (m - 1)) % (m - 1) : k + d - 2;
        sx += cleaned[idxK][0] * w5[d];
        sz += cleaned[idxK][1] * w5[d];
      }
      sm[k] = [sx, sz];
    }
    if (isLoop) sm[m - 1] = [sm[0][0], sm[0][1]];
    cleaned = sm;
  }

  return cleaned;
}

// ---------- Stylized 3D Vehicle Models (CUHK Bus Coach vs Paid Shuttle Light Bus) ----------

function createSharedVehicleAssets() {
  return {
    // Full-size CUHK Campus Shuttle Coach (+Z forward)
    coachBody: new THREE.BoxGeometry(4.3, 3.3, 11.4),
    coachSkirt: new THREE.BoxGeometry(4.42, 1.15, 11.55),
    coachWindows: new THREE.BoxGeometry(4.46, 1.35, 9.6),
    coachWindshield: new THREE.BoxGeometry(3.9, 1.45, 0.3),
    coachRoof: new THREE.BoxGeometry(3.5, 0.58, 9.8),

    // Compact Hong Kong Paid Shuttle Light Bus (收費穿梭小巴, 19-seat proportions)
    miniBody: new THREE.BoxGeometry(3.4, 2.75, 8.0),
    miniStripe: new THREE.BoxGeometry(3.52, 0.72, 8.12),
    miniWindows: new THREE.BoxGeometry(3.54, 1.1, 6.6),
    miniWindshield: new THREE.BoxGeometry(3.05, 1.15, 0.28),
    miniRoofPod: new THREE.BoxGeometry(2.55, 0.56, 5.8),

    headlightGeo: new THREE.BoxGeometry(0.82, 0.42, 0.24),
    coachShadow: new THREE.PlaneGeometry(5.8, 13.4),
    miniShadow: new THREE.PlaneGeometry(4.6, 9.6),
    hitboxGeo: new THREE.BoxGeometry(7.2, 6.2, 14.0),

    whiteMat: new THREE.MeshStandardMaterial({ color: '#ffffff', roughness: 0.42, metalness: 0.08 }),
    creamMat: new THREE.MeshStandardMaterial({ color: '#fcfaf2', roughness: 0.45, metalness: 0.06 }),
    purpleMat: new THREE.MeshStandardMaterial({ color: '#6b3fa0', roughness: 0.5, metalness: 0.1 }),
    miniGreenMat: new THREE.MeshStandardMaterial({ color: '#1b8a5a', roughness: 0.48, metalness: 0.08 }),
    glassMat: new THREE.MeshStandardMaterial({ color: '#1e293b', roughness: 0.2, metalness: 0.45 }),
    headlightMat: new THREE.MeshBasicMaterial({ color: '#fff4bd' }),
    taillightMat: new THREE.MeshBasicMaterial({ color: '#f85a5a' }),
    shadowMat: new THREE.MeshBasicMaterial({
      color: '#1b2430',
      transparent: true,
      opacity: 0.26,
      depthWrite: false,
    }),
    hitboxMat: new THREE.MeshBasicMaterial({ visible: false }),
  };
}

function createCoachModel(g, routeColor) {
  const root = new THREE.Group();

  const shadow = new THREE.Mesh(g.coachShadow, g.shadowMat);
  shadow.rotation.x = -Math.PI / 2;
  shadow.position.y = 0.25;
  root.add(shadow);

  const body = new THREE.Mesh(g.coachBody, g.whiteMat);
  body.position.y = 2.4;
  body.castShadow = true;
  root.add(body);

  const skirt = new THREE.Mesh(g.coachSkirt, g.purpleMat);
  skirt.position.y = 1.35;
  root.add(skirt);

  const windows = new THREE.Mesh(g.coachWindows, g.glassMat);
  windows.position.y = 2.75;
  root.add(windows);

  const windshield = new THREE.Mesh(g.coachWindshield, g.glassMat);
  windshield.position.set(0, 2.75, 5.65);
  root.add(windshield);

  const roofMat = new THREE.MeshStandardMaterial({
    color: routeColor,
    emissive: routeColor,
    emissiveIntensity: 0.42,
    roughness: 0.35,
  });
  const roof = new THREE.Mesh(g.coachRoof, roofMat);
  roof.position.y = 4.28;
  root.add(roof);

  for (const sx of [-1.3, 1.3]) {
    const hl = new THREE.Mesh(g.headlightGeo, g.headlightMat);
    hl.position.set(sx, 1.45, 5.72);
    root.add(hl);
    const tl = new THREE.Mesh(g.headlightGeo, g.taillightMat);
    tl.position.set(sx, 1.55, -5.72);
    root.add(tl);
  }
  return root;
}

function createMinibusModel(g, routeColor) {
  const root = new THREE.Group();

  const shadow = new THREE.Mesh(g.miniShadow, g.shadowMat);
  shadow.rotation.x = -Math.PI / 2;
  shadow.position.y = 0.25;
  root.add(shadow);

  const body = new THREE.Mesh(g.miniBody, g.creamMat);
  body.position.y = 2.05;
  body.castShadow = true;
  root.add(body);

  // Classic Hong Kong light bus emerald-green waist stripe
  const stripe = new THREE.Mesh(g.miniStripe, g.miniGreenMat);
  stripe.position.y = 1.3;
  root.add(stripe);

  const windows = new THREE.Mesh(g.miniWindows, g.glassMat);
  windows.position.y = 2.38;
  root.add(windows);

  const windshield = new THREE.Mesh(g.miniWindshield, g.glassMat);
  windshield.position.set(0, 2.38, 3.96);
  root.add(windshield);

  // Official route-colored minibus roof pod (violet Up / mint Down)
  const roofMat = new THREE.MeshStandardMaterial({
    color: routeColor,
    emissive: routeColor,
    emissiveIntensity: 0.45,
    roughness: 0.35,
  });
  const roofPod = new THREE.Mesh(g.miniRoofPod, roofMat);
  roofPod.position.y = 3.68;
  root.add(roofPod);

  for (const sx of [-1.0, 1.0]) {
    const hl = new THREE.Mesh(g.headlightGeo, g.headlightMat);
    hl.position.set(sx, 1.28, 4.02);
    root.add(hl);
    const tl = new THREE.Mesh(g.headlightGeo, g.taillightMat);
    tl.position.set(sx, 1.35, -4.02);
    root.add(tl);
  }
  return root;
}
