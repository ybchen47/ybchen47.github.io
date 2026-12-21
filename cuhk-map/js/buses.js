import * as THREE from 'three';

/**
 * Official CUHK Campus Shuttle Bus & Paid Shuttle Light Bus 3D Animation Engine.
 *
 * Authentic Hong Kong Left-Hand Traffic (LHT):
 * - In Three.js (+X East, +Y Up, +Z South), for forward unit tangent F = (dx, 0, dz),
 *   the LEFT vector is U x F = (+dz, 0, -dx).
 * - Every route track and moving vehicle is offset strictly to the LEFT half of the roadway
 *   (+1.25m to +2.45m left of the white dashed centerline), so uphill & downhill traffic
 *   naturally pass on opposite sides of the centerline just like real Hong Kong roads.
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
  let stopsVisible = true;
  let paused = false;
  let speedMul = 1.0;
  let activeCategory = 'all';     // Show all 3 sections on map unless a single route is selected
  let activeRouteCode = null;     // null = show activeCategory
  let exaggeration = 1.0;

  const routeObjects = new Map();
  const dynamicGeoms = [];
  const busEntries = [];
  const busPickMeshes = [];
  const stopObjects = new Map();
  const stopPickMeshes = [];
  const activeRipples = [];

  const vehicleAssets = createSharedVehicleAssets();

  // --- 1. Build All 14 Official Route Ribbons, Directional Chevrons & Vehicles ---
  // Assign a unique global height layer & staggered LEFT-lane slot per route so all 14 routes never z-fight
  routesData.forEach((route, idx) => {
    const leftLaneOffset = LEFT_LANE_SLOTS[idx % LEFT_LANE_SLOTS.length];
    const yBias = 1.38 + idx * 0.042;
    const routeColor = new THREE.Color(route.color);
    // Boost route ribbon highlight luminance/saturation so highlighted tracks pop brightly on dark asphalt
    const highlightColor = routeColor.clone();
    const hsl = {};
    highlightColor.getHSL(hsl);
    highlightColor.setHSL(
      hsl.h,
      Math.min(1.0, hsl.s * 1.18 + 0.08),
      Math.max(0.50, Math.min(0.68, hsl.l + 0.09))
    );

    // Offset strictly to the LEFT of travel direction (Hong Kong LHT)
    const offsetPts = buildLeftOffsetPolyline(route.path, leftLaneOffset);
    const cumDists = [0];
    let totalLen = 0;
    for (let i = 1; i < offsetPts.length; i++) {
      totalLen += Math.hypot(
        offsetPts[i][0] - offsetPts[i - 1][0],
        offsetPts[i][1] - offsetPts[i - 1][1]
      );
      cumDists.push(totalLen);
    }

    const rContainer = new THREE.Group();
    rContainer.name = `Route_${route.code}`;
    routesGroup.add(rContainer);

    // Soft outer colored halo glow for prominent highlight in route detail mode
    const { geom: glowGeo, baseY: glowBaseY } = buildRouteRibbon(
      offsetPts,
      5.4,
      yBias - 0.11,
      sampler
    );
    const glowMat = new THREE.MeshBasicMaterial({
      color: highlightColor,
      transparent: true,
      opacity: 0.36,
      side: THREE.DoubleSide,
      depthWrite: false,
      polygonOffset: true,
      polygonOffsetFactor: -2,
    });
    const glowMesh = new THREE.Mesh(glowGeo, glowMat);
    glowMesh.renderOrder = 6;
    rContainer.add(glowMesh);
    dynamicGeoms.push({ geom: glowGeo, baseY: glowBaseY, yBias: yBias - 0.11 });

    // Bright white halo casing beneath highlighted route ribbon
    const { geom: casingGeo, baseY: casingBaseY } = buildRouteRibbon(
      offsetPts,
      3.95,
      yBias - 0.05,
      sampler
    );
    const casingMat = new THREE.MeshBasicMaterial({
      color: '#ffffff',
      transparent: true,
      opacity: 0.96,
      side: THREE.DoubleSide,
      depthWrite: false,
      polygonOffset: true,
      polygonOffsetFactor: -3,
    });
    const casingMesh = new THREE.Mesh(casingGeo, casingMat);
    casingMesh.renderOrder = 7;
    rContainer.add(casingMesh);
    dynamicGeoms.push({ geom: casingGeo, baseY: casingBaseY, yBias: yBias - 0.05 });

    // Vibrant highlighted official colored route ribbon
    const { geom: ribbonGeo, baseY: ribbonBaseY } = buildRouteRibbon(
      offsetPts,
      2.65,
      yBias,
      sampler
    );
    const ribbonMat = new THREE.MeshBasicMaterial({
      color: highlightColor,
      transparent: true,
      opacity: 0.99,
      side: THREE.DoubleSide,
      depthWrite: false,
      polygonOffset: true,
      polygonOffsetFactor: -4,
    });
    const ribbonMesh = new THREE.Mesh(ribbonGeo, ribbonMat);
    ribbonMesh.renderOrder = 8;
    rContainer.add(ribbonMesh);
    dynamicGeoms.push({ geom: ribbonGeo, baseY: ribbonBaseY, yBias });

    // Crisp forward directional chevrons along the left lane to highlight LHT direction
    const { geom: chevGeo, baseY: chevBaseY } = buildDirectionChevrons(
      offsetPts,
      cumDists,
      totalLen,
      60.0,
      yBias + 0.10,
      sampler
    );
    let chevMesh = null;
    let chevMat = null;
    if (chevGeo) {
      chevMat = new THREE.MeshBasicMaterial({
        color: route.textDark ? '#1e293b' : '#ffffff',
        transparent: true,
        opacity: 0.96,
        side: THREE.DoubleSide,
        depthWrite: false,
        polygonOffset: true,
        polygonOffsetFactor: -5,
      });
      chevMesh = new THREE.Mesh(chevGeo, chevMat);
      chevMesh.renderOrder = 9;
      rContainer.add(chevMesh);
      dynamicGeoms.push({ geom: chevGeo, baseY: chevBaseY, yBias: yBias + 0.10 });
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
        yBias: yBias + 0.14,
        dist: startDist,
        dwellTimer: 0,
        lastStopIdx: -1,
        currentStopName: route.stops[0] ? route.stops[0].zh : '',
        nextStop: route.stops[1] || route.stops[0] || null,
        worldPos: new THREE.Vector3(),
        forward: new THREE.Vector3(0, 0, 1),
      };
      hitbox.userData.busEntry = entry;
      routeBuses.push(entry);
      busEntries.push(entry);
    }

    routeObjects.set(route.code, {
      route,
      rContainer,
      glowMesh,
      glowMat,
      ribbonMesh,
      ribbonMat,
      casingMesh,
      casingMat,
      chevMesh,
      chevMat,
      buses: routeBuses,
      offsetPts,
      totalLen,
    });
  });

  // --- 2. Build 51 Distinct Official Stop Markers (校巴站 vs 小巴站, zero overlap) ---
  const busStemGeo = new THREE.CylinderGeometry(0.42, 0.52, 7.0, 8);
  const busDiscGeo = new THREE.CylinderGeometry(2.65, 2.65, 1.05, 16);
  const miniStemGeo = new THREE.CylinderGeometry(0.38, 0.48, 6.8, 8);
  const miniBoardGeo = new THREE.BoxGeometry(4.6, 2.8, 0.95);
  const stopRingGeo = new THREE.RingGeometry(2.8, 4.1, 20);
  stopRingGeo.rotateX(-Math.PI / 2);
  const stopHitGeo = new THREE.SphereGeometry(6.0, 10, 8);

  const busStemMat = new THREE.MeshStandardMaterial({ color: '#424d5c', roughness: 0.6 });
  const miniStemMat = new THREE.MeshStandardMaterial({ color: '#147a4d', roughness: 0.55 });
  const stopHitMat = new THREE.MeshBasicMaterial({ visible: false });

  for (const stop of stopsData) {
    const isMinibusStop = stop.kind === 'minibus';
    const pin = new THREE.Group();
    const rawH = sampler.sampleRoadBase(stop.x, stop.z, 3.6);
    pin.position.set(stop.x, rawH + 1.0, stop.z);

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
    const baseRing = new THREE.Mesh(stopRingGeo, baseRingMat);
    baseRing.position.y = 0.65;
    pin.add(baseRing);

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
      labelEl,
    });
  }

  // --- Stop Arrival Ripple Effect ---
  const rippleGeo = new THREE.RingGeometry(2.5, 4.0, 24);
  rippleGeo.rotateX(-Math.PI / 2);

  function spawnStopRipple(x, z, colorHex) {
    if (!visible || !stopsVisible) return;
    const rawH = sampler.sampleRoadBase(x, z, 3.6);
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
    activeRipples.push({ mesh, mat, age: 0, maxAge: 1.15, rawH });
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
    const y = sampler.sampleRoad(x, z, exaggeration, 3.6);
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
            let gap = stops[si].dist - entry.dist;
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
              if (stObj) spawnStopRipple(stObj.stop.x, stObj.stop.z, route.color);
              break;
            }
          }

          if (minAhead < 22) {
            speedFactor = 0.42 + 0.58 * (minAhead / 22);
          }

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
            let away = Math.abs(entry.dist - stops[entry.lastStopIdx].dist);
            if (route.isLoop) away = Math.min(away, totalLen - away);
            if (away > 18) entry.lastStopIdx = -1;
          }
        }
      }

      if (!shown) continue;

      sampleRoutePoint(offsetPts, cumDists, totalLen, entry.dist, route.isLoop, tmpPos);
      sampleRoutePoint(offsetPts, cumDists, totalLen, entry.dist + 4.5, route.isLoop, tmpAhead);
      sampleRoutePoint(offsetPts, cumDists, totalLen, entry.dist - 4.5, route.isLoop, tmpBack);

      entry.worldPos.set(tmpPos.x, tmpPos.y + yBias, tmpPos.z);
      entry.mesh.position.copy(entry.worldPos);

      tmpAhead.y += yBias;
      tmpBack.y += yBias;
      entry.forward.subVectors(tmpAhead, tmpBack);
      if (entry.forward.lengthSq() > 1e-6) {
        entry.forward.normalize();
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
    const visibleRouteCodes = new Set();

    for (const [code, obj] of routeObjects.entries()) {
      const inCategory = activeCategory === 'all' || obj.route.category === activeCategory;
      const isSolo = activeRouteCode === code;

      if (!visible) {
        obj.rContainer.visible = false;
        for (const b of obj.buses) b.mesh.visible = false;
        continue;
      }

      if (activeRouteCode) {
        // Only highlight the selected route prominently on entering its detail page
        obj.rContainer.visible = isSolo;
        obj.glowMat.opacity = isSolo ? 0.36 : 0.0;
        obj.ribbonMat.opacity = isSolo ? 0.99 : 0.0;
        obj.casingMat.opacity = isSolo ? 0.96 : 0.0;
        if (obj.chevMat) obj.chevMat.opacity = isSolo ? 0.96 : 0.0;
        for (const b of obj.buses) b.mesh.visible = isSolo;
        if (isSolo) visibleRouteCodes.add(code);
      } else {
        // Overview mode: keep all operating buses moving on the roads, hide route ribbons until a route is clicked
        obj.rContainer.visible = false;
        for (const b of obj.buses) b.mesh.visible = inCategory;
        if (inCategory) visibleRouteCodes.add(code);
      }
    }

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
      stObj.pin.visible = visible && stopsVisible && servesVisible;
      const col = stObj.isMinibusStop ? miniAccent : busAccent;
      stObj.discMat.emissive.copy(col);
      stObj.discMat.emissiveIntensity = activeRouteCode && servesVisible ? 0.78 : 0.32;
      stObj.baseRingMat.color.copy(col);
      stObj.baseRingMat.opacity = activeRouteCode && servesVisible ? 0.94 : 0.52;
      if (stObj.labelEl && !stObj.pin.visible) {
        stObj.labelEl.style.display = 'none';
      }
    }
  }

  const labelTmp = new THREE.Vector3();

  function updateStopLabels(camera, width, height) {
    if (!stopLabelsEl) return;
    if (!visible || !stopsVisible) {
      stopLabelsEl.style.display = 'none';
      return;
    }
    stopLabelsEl.style.display = 'block';

    // Show stop labels generously when focused on a route / minibus view, or within mid-close range
    const maxDist = activeRouteCode || activeCategory === 'paid_minibus' ? 2400 : 1450;
    const candidates = [];

    for (const stObj of stopObjects.values()) {
      if (!stObj.labelEl) continue;
      if (!stObj.pin.visible) {
        stObj.labelEl.style.display = 'none';
        continue;
      }
      labelTmp.set(stObj.stop.x, stObj.rawH * exaggeration + 13.5, stObj.stop.z);
      const dist = camera.position.distanceTo(labelTmp);
      if (dist > maxDist) {
        stObj.labelEl.style.display = 'none';
        continue;
      }
      labelTmp.project(camera);
      if (labelTmp.z >= 1.0 || labelTmp.z <= -1.0 || Math.abs(labelTmp.x) > 0.98 || Math.abs(labelTmp.y) > 0.96) {
        stObj.labelEl.style.display = 'none';
        continue;
      }
      const sx = (labelTmp.x * 0.5 + 0.5) * width;
      const sy = (-labelTmp.y * 0.5 + 0.5) * height;
      // Avoid overlapping the left control panel or bottom viewpoints strip
      if (sx < 340 && sy < 660) {
        stObj.labelEl.style.display = 'none';
        continue;
      }
      if (sy > height - 76) {
        stObj.labelEl.style.display = 'none';
        continue;
      }
      candidates.push({ stObj, sx, sy, dist });
    }

    candidates.sort((a, b) => a.dist - b.dist);
    const placed = [];
    for (const c of candidates) {
      const collides = placed.some(
        (q) => Math.abs(c.sx - q.sx) < 92 && Math.abs(c.sy - q.sy) < 22
      );
      if (collides) {
        c.stObj.labelEl.style.display = 'none';
        continue;
      }
      placed.push(c);
      c.stObj.labelEl.style.display = 'inline-flex';
      c.stObj.labelEl.style.left = `${c.sx}px`;
      c.stObj.labelEl.style.top = `${c.sy}px`;
      c.stObj.labelEl.style.opacity = c.dist > maxDist * 0.82 ? '0.78' : '0.96';
    }
  }

  function setVisible(v) {
    visible = v;
    group.visible = v;
    applyVisibility();
  }

  function setStopsVisible(v) {
    stopsVisible = v;
    stopsGroup.visible = v;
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
    for (const item of dynamicGeoms) {
      const pos = item.geom.attributes.position;
      const baseY = item.baseY;
      const yBias = item.yBias;
      for (let i = 0; i < baseY.length; i++) {
        pos.setY(i, baseY[i] * exag + yBias);
      }
      pos.needsUpdate = true;
    }
    for (const stObj of stopObjects.values()) {
      stObj.pin.position.y = stObj.rawH * exag + 1.0;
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
    const span = Math.max(maxX - minX, maxZ - minZ);
    return { cx, cy, cz, span };
  }

  function getStopById(id) {
    const obj = stopObjects.get(id);
    return obj ? obj.stop : null;
  }

  function getFirstBus(code) {
    const obj = routeObjects.get(code);
    return obj && obj.buses.length ? obj.buses[0] : null;
  }

  return {
    group,
    busPickMeshes,
    stopPickMeshes,
    update,
    updateStopLabels,
    setVisible,
    setStopsVisible,
    setCategory,
    setActiveRoute,
    setPaused,
    setSpeed,
    setExaggeration,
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
 * Offsets every point strictly to the LEFT of its forward travel direction (dx, dz).
 * In Three.js right-handed Y-up (+X East, +Z South): Left = U x F = (+dz, -dx).
 */
function buildLeftOffsetPolyline(pts, leftOffset) {
  const out = [];
  const n = pts.length;
  for (let i = 0; i < n; i++) {
    const prev = pts[Math.max(0, i - 1)];
    const next = pts[Math.min(n - 1, i + 1)];
    let dx = next[0] - prev[0];
    let dz = next[1] - prev[1];
    const len = Math.hypot(dx, dz) || 1;
    dx /= len;
    dz /= len;
    // Left vector = (+dz, -dx)
    out.push([pts[i][0] + dz * leftOffset, pts[i][1] - dx * leftOffset]);
  }
  return out;
}

function buildRouteRibbon(pts, width, yBias, sampler) {
  const halfW = width * 0.5;
  const positions = [];
  const rawHeights = [];
  const indices = [];
  const n = pts.length;

  for (let i = 0; i < n; i++) {
    const prev = pts[Math.max(0, i - 1)];
    const next = pts[Math.min(n - 1, i + 1)];
    let dx = next[0] - prev[0];
    let dz = next[1] - prev[1];
    const len = Math.hypot(dx, dz) || 1;
    dx /= len;
    dz /= len;
    // Left perpendicular (+dz, -dx)
    const lxOff = dz * halfW;
    const lzOff = -dx * halfW;

    const lx = pts[i][0] + lxOff, lz = pts[i][1] + lzOff;
    const rx = pts[i][0] - lxOff, rz = pts[i][1] - lzOff;
    const hC = sampler.sampleRoadBase(pts[i][0], pts[i][1], 3.6);
    const hL = Math.max(hC - 0.25, sampler.sampleRoadBase(lx, lz, 2.8));
    const hR = Math.max(hC - 0.25, sampler.sampleRoadBase(rx, rz, 2.8));

    positions.push(lx, hL + yBias, lz);
    rawHeights.push(hL);
    positions.push(rx, hR + yBias, rz);
    rawHeights.push(hR);
  }

  for (let i = 0; i < n - 1; i++) {
    const a = i * 2;
    const b = a + 1;
    const c = a + 2;
    const d = a + 3;
    indices.push(a, b, c, b, d, c);
  }

  const geom = new THREE.BufferGeometry();
  geom.setAttribute('position', new THREE.Float32BufferAttribute(positions, 3));
  geom.setIndex(indices);
  geom.computeVertexNormals();
  return { geom, baseY: new Float32Array(rawHeights) };
}

/**
 * Places small clean triangular forward direction arrowheads along the route ribbon
 * so left-hand travel direction is immediately readable.
 */
function buildDirectionChevrons(pts, cumDists, totalLen, spacing, yBias, sampler) {
  if (totalLen < spacing || pts.length < 3) return { geom: null, baseY: null };
  const positions = [];
  const rawHeights = [];
  const indices = [];
  let vOffset = 0;

  let nextD = spacing * 0.5;
  let segIdx = 0;

  while (nextD < totalLen - 15) {
    while (segIdx < cumDists.length - 2 && cumDists[segIdx + 1] < nextD) {
      segIdx++;
    }
    const segLen = Math.max(1e-4, cumDists[segIdx + 1] - cumDists[segIdx]);
    const t = (nextD - cumDists[segIdx]) / segLen;
    const x0 = pts[segIdx][0], z0 = pts[segIdx][1];
    const x1 = pts[segIdx + 1][0], z1 = pts[segIdx + 1][1];
    const cx = x0 + (x1 - x0) * t;
    const cz = z0 + (z1 - z0) * t;

    const dx = (x1 - x0) / segLen;
    const dz = (z1 - z0) / segLen;
    const lx = dz;
    const lz = -dx;

    // Crisp bold forward triangle (tip +2.15m forward, base -1.35m back, ±1.15m wide)
    const tipX = cx + dx * 2.15, tipZ = cz + dz * 2.15;
    const bLX = cx - dx * 1.35 + lx * 1.15, bLZ = cz - dz * 1.35 + lz * 1.15;
    const bRX = cx - dx * 1.35 - lx * 1.15, bRZ = cz - dz * 1.35 - lz * 1.15;

    const h = sampler.sampleRoadBase(cx, cz, 3.6);
    positions.push(tipX, h + yBias, tipZ, bLX, h + yBias, bLZ, bRX, h + yBias, bRZ);
    rawHeights.push(h, h, h);
    indices.push(vOffset, vOffset + 1, vOffset + 2);
    vOffset += 3;

    nextD += spacing;
  }

  if (!positions.length) return { geom: null, baseY: null };
  const geom = new THREE.BufferGeometry();
  geom.setAttribute('position', new THREE.Float32BufferAttribute(positions, 3));
  geom.setIndex(indices);
  return { geom, baseY: new Float32Array(rawHeights) };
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
