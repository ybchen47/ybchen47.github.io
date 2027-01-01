import { stopRings } from './transitBatches.js';
import { yieldTask } from './startupTasks.js';
import { FKH_RADIUS, onFkhLoop } from './fkhLoop.js';
import * as THREE from 'three';
import { createFleet, createSigns } from './transitModels.js';
import { surfaceBuilder, densifyPathWithWidths } from './surface.js';
import { routeObstacles, clearWalls, buildRouteSurface } from './routeSurface.js';
import {
  CONDITIONAL_STOPS,
  shouldDemoTripServeConditional,
  getHKTime,
  getActiveTripsForRoute,
  getNextArrivalAtStop,
  getNextRouteDeparture,
} from './liveSchedule.js';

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

export async function buildShuttleSystem(featuresData, sampler, stopLabelsEl, onSelectStop) {
  // Expand compressed straight segments back to <=4.5m spacing so lane offsets,
  // wall clearance, 5-point smoothing, and conditional detour detection match dense paths.
  const routesData = (featuresData.shuttleRoutes || []).map((route) => {
    const dense = densifyPathWithWidths(route.path, route.pathHalfWidth, 4.5);
    return { ...route, path: dense.path, pathHalfWidth: dense.halfWidths };
  });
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
  let liveMode = false;
  let activeCategory = 'all';     // Show all 3 sections on map unless a single route is selected
  let activeRouteCode = null;     // null = show activeCategory
  let hiddenBusEntry = null;      // hidden when sitting inside this bus in driver view
  let exaggeration = 1.0;
  const holidaySet = new Set(featuresData.holidays || []);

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
  const vehicle = createFleet(busesGroup);
  const makeSign = createSigns(stopsGroup);
  const busHitGeo = new THREE.BoxGeometry(7.2, 6.2, 14);
  const hitMat = new THREE.MeshBasicMaterial({visible:false});

  const stopsById = new Map();
  for (const s of stopsData) stopsById.set(s.id, s);

  function projectStopsOntoLane(stops, offsetPts, cumDists, totalLen, centerLen) {
    let prevLaneD = 0;
    return (stops || []).map((st, si) => {
      const stopMeta = stopsById.get(st.id);
      let distOnLane;
      if (si === 0 || !stopMeta || offsetPts.length < 2) {
        distOnLane = si === 0 ? 0 : Math.min(totalLen, ((st.dist || 0) / centerLen) * totalLen);
      } else {
        const expD = ((st.dist || 0) / centerLen) * totalLen;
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
        distOnLane = Math.min(totalLen, bestD);
      }
      prevLaneD = distOnLane;
      return { ...st, distOnLane };
    });
  }

  function computePolylineCumDists(pts) {
    const cd = [0];
    let len = 0;
    for (let i = 1; i < pts.length; i++) {
      len += Math.hypot(pts[i][0] - pts[i - 1][0], pts[i][1] - pts[i - 1][1]);
      cd.push(len);
    }
    return { cumDists: cd, totalLen: len };
  }

  function buildConditionalDetourData(route, leftLaneOffset) {
    const cond = CONDITIONAL_STOPS[route.code];
    if (!cond || !cond.hasDetour || !route.path || route.path.length < 30) return null;

    const rawPts = route.path;
    const rawHW = route.pathHalfWidth || null;
    const { cumDists: rcd, totalLen: rLen } = computePolylineCumDists(rawPts);
    const condSet = new Set(cond.stopIds);
    const stops = route.stops || [];

    const intervals = [];
    for (let si = 0; si < stops.length; si++) {
      if (!condSet.has(stops[si].id)) continue;
      // Search window between neighboring non-conditional stops
      let dLo = 0;
      for (let p = si - 1; p >= 0; p--) {
        if (!condSet.has(stops[p].id)) { dLo = stops[p].dist || 0; break; }
      }
      let dHi = rLen;
      for (let q = si + 1; q < stops.length; q++) {
        if (!condSet.has(stops[q].id)) { dHi = stops[q].dist || rLen; break; }
      }

      let iStart = 0, iEnd = rawPts.length - 1;
      for (let k = 0; k < rawPts.length; k++) {
        if (rcd[k] >= dLo) { iStart = k; break; }
      }
      for (let k = rawPts.length - 1; k >= 0; k--) {
        if (rcd[k] <= dHi) { iEnd = k; break; }
      }
      if (iEnd - iStart < 20) continue;

      let best = null;
      for (const thresh of [3.5, 8.0, 14.0]) {
        for (let a = iStart; a < iEnd - 15; a += 2) {
          for (let b = iEnd; b > a + 15; b -= 2) {
            if (rcd[b] - rcd[a] < 100) break;
            const d = Math.hypot(rawPts[a][0] - rawPts[b][0], rawPts[a][1] - rawPts[b][1]);
            if (d <= thresh) {
              if (!best || (rcd[b] - rcd[a]) > (rcd[best.b] - rcd[best.a])) {
                best = { a, b };
              }
              break;
            }
          }
        }
        if (best) break;
      }
      if (best) intervals.push(best);
    }

    if (!intervals.length) return null;
    intervals.sort((u, v) => u.a - v.a);
    // Merge overlapping intervals (if any)
    const merged = [];
    for (const iv of intervals) {
      if (!merged.length || iv.a > merged[merged.length - 1].b) {
        merged.push({ a: iv.a, b: iv.b });
      } else {
        merged[merged.length - 1].b = Math.max(merged[merged.length - 1].b, iv.b);
      }
    }

    // Build smooth bypass centerline by splicing out each detour loop with a quadratic corner curve
    const bypassRaw = [];
    const bypassHW = rawHW ? [] : null;
    const dashedSpurs = [];
    let cursor = 0;
    const trim = 3;

    for (const { a, b } of merged) {
      const aTrim = Math.max(cursor, a - trim);
      const bTrim = Math.min(rawPts.length - 1, b + trim);
      for (let i = cursor; i <= aTrim; i++) {
        bypassRaw.push(rawPts[i]);
        if (bypassHW) bypassHW.push(rawHW[i]);
      }
      const p0 = rawPts[aTrim];
      const pm = [(rawPts[a][0] + rawPts[b][0]) * 0.5, (rawPts[a][1] + rawPts[b][1]) * 0.5];
      const p2 = rawPts[bTrim];
      const hwMid = rawHW ? (rawHW[a] + rawHW[b]) * 0.5 : 3.4;
      for (let s = 1; s <= 5; s++) {
        const t = s / 6;
        const it = 1 - t;
        bypassRaw.push([
          it * it * p0[0] + 2 * it * t * pm[0] + t * t * p2[0],
          it * it * p0[1] + 2 * it * t * pm[1] + t * t * p2[1],
        ]);
        if (bypassHW) bypassHW.push(hwMid);
      }
      cursor = bTrim;

      // Build left-lane offset polyline for this detour spur (rendered dashed on highlight)
      const spurRaw = rawPts.slice(a, b + 1);
      const spurHW = rawHW ? rawHW.slice(a, b + 1) : null;
      if (spurRaw.length >= 2) {
        const spurOffset = buildLeftOffsetPolyline(spurRaw, spurHW, leftLaneOffset, false, nearby);
        if (spurOffset.length >= 2) dashedSpurs.push(spurOffset);
      }
    }
    for (let i = cursor; i < rawPts.length; i++) {
      bypassRaw.push(rawPts[i]);
      if (bypassHW) bypassHW.push(rawHW[i]);
    }

    const bypassOffset = buildLeftOffsetPolyline(
      bypassRaw,
      bypassHW,
      leftLaneOffset,
      Boolean(route.isLoop),
      nearby
    );
    const { cumDists: bypassCumDists, totalLen: bypassTotalLen } = computePolylineCumDists(bypassOffset);
    const totalRemoved = merged.reduce((acc, iv) => acc + (rcd[iv.b] - rcd[iv.a]), 0);
    const bypassCenterLen = Math.max(1.0, (route.lengthM || rLen) - totalRemoved);
    const nonCondStops = stops
      .filter((st, idx) => idx === 0 || !condSet.has(st.id))
      .map((st) => {
        let removedBefore = 0;
        for (const iv of merged) {
          if (rcd[iv.b] <= (st.dist || 0) + 1.0) removedBefore += rcd[iv.b] - rcd[iv.a];
        }
        return { ...st, dist: Math.max(0, (st.dist || 0) - removedBefore) };
      });
    const bypassStops = projectStopsOntoLane(
      nonCondStops,
      bypassOffset,
      bypassCumDists,
      bypassTotalLen,
      bypassCenterLen
    );

    return {
      bypass: {
        offsetPts: bypassOffset,
        cumDists: bypassCumDists,
        totalLen: bypassTotalLen,
        stops: bypassStops,
      },
      dashedSpurs,
    };
  }

  function buildRoute8AltBranch(route8, leftLaneOffset) {
    // Route 8 non-teaching-day branch: diverges near University Station [319.4, 608.8]
    // to serve Station Piazza (piazza) and Chung Chi Teaching Blocks (cct), sharing 6B's tail.
    const r6b = routesData.find((r) => r.code === '6B');
    if (!r6b || !r6b.path?.length || !route8.path?.length) return null;
    let bestD = Infinity;
    let bestJ = -1;
    const tailStart = Math.max(0, route8.path.length - 320);
    for (let i = tailStart; i < route8.path.length; i += 2) {
      const p = route8.path[i];
      for (let j = Math.max(0, r6b.path.length - 320); j < r6b.path.length; j += 2) {
        const q = r6b.path[j];
        const d = Math.hypot(p[0] - q[0], p[1] - q[1]);
        if (d < bestD) { bestD = d; bestJ = j; }
      }
    }
    if (bestJ < 0 || bestD > 12) return null;
    const branchRaw = r6b.path.slice(bestJ);
    const branchHW = r6b.pathHalfWidth ? r6b.pathHalfWidth.slice(bestJ) : null;
    if (branchRaw.length < 2) return null;
    const offset = buildLeftOffsetPolyline(branchRaw, branchHW, leftLaneOffset, false, nearby);
    return offset.length >= 2 ? [offset] : null;
  }

  function assignDemoTripVariant(routeObj, entry) {
    const cond = CONDITIONAL_STOPS[routeObj.route.code];
    if (!cond || cond.cycle <= 1) {
      entry.servesConditional = true;
      entry.activePts = routeObj.offsetPts;
      entry.activeCumDists = routeObj.cumDists;
      entry.activeTotalLen = routeObj.totalLen;
      entry.activeStops = routeObj.route.stops || [];
      entry.variantLabel = null;
      return;
    }
    const tripIdx = routeObj.demoTripCounter++;
    const serves = shouldDemoTripServeConditional(routeObj.route.code, tripIdx);
    entry.servesConditional = serves;
    if (!serves && routeObj.detourData) {
      const bp = routeObj.detourData.bypass;
      entry.activePts = bp.offsetPts;
      entry.activeCumDists = bp.cumDists;
      entry.activeTotalLen = bp.totalLen;
      entry.activeStops = bp.stops;
    } else {
      entry.activePts = routeObj.offsetPts;
      entry.activeCumDists = routeObj.cumDists;
      entry.activeTotalLen = routeObj.totalLen;
      if (!serves) {
        const skipSet = new Set(cond.stopIds);
        entry.activeStops = (routeObj.route.stops || []).filter((st, idx) => idx === 0 || !skipSet.has(st.id));
      } else {
        entry.activeStops = routeObj.route.stops || [];
      }
    }
    entry.variantLabel = serves ? cond.serveLabel : cond.skipLabel;
  }

  // --- 1. Build All 14 Official Route Ribbons, Directional Chevrons & Vehicles ---
  // Only the selected route is drawn. Keep its overlays just above the markings.
  let sliceStart = performance.now();
  for (const [idx, route] of routesData.entries()) {
    if (performance.now() - sliceStart >= 4) {
      await yieldTask();
      sliceStart = performance.now();
    }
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
    const { cumDists, totalLen } = computePolylineCumDists(offsetPts);

    // Project every stop monotonically onto this route's actual offset lane polyline (stop.distOnLane)
    const centerLen = Math.max(1.0, route.lengthM || totalLen);
    const projectedStops = projectStopsOntoLane(route.stops || [], offsetPts, cumDists, totalLen, centerLen);
    for (let si = 0; si < projectedStops.length; si++) {
      route.stops[si].distOnLane = projectedStops[si].distOnLane;
    }

    const detourData = buildConditionalDetourData(route, leftLaneOffset);
    const extraDashedSpurs = route.code === '8' ? buildRoute8AltBranch(route, leftLaneOffset) : null;

    // Create 3D vehicles (full-size CUHK bus vs compact Paid Shuttle Light Bus)
    const routeBuses = [];
    const count = route.busCount || 2;
    const isMinibus = route.vehicle === 'minibus';

    const routeObj = {
      route,
      routeColor,
      buses: routeBuses,
      createBusEntry: null,
      offsetPts,
      cumDists,
      totalLen,
      detourData,
      extraDashedSpurs,
      demoTripCounter: 0,
    };

    const createBusEntry = (bIdx) => {
      const busRoot = vehicle(isMinibus, routeColor);
      busesGroup.add(busRoot);

      const hitbox = new THREE.Mesh(busHitGeo, hitMat);
      hitbox.position.y = 2.6;
      hitbox.userData = { kind: 'bus', route, busIndex: bIdx, busEntry: null };
      busRoot.add(hitbox);
      busPickMeshes.push(hitbox);

      const entry = {
        route,
        routeObj,
        busIndex: bIdx,
        mesh: busRoot,
        hitbox,
        offsetPts,
        cumDists,
        totalLen,
        activePts: offsetPts,
        activeCumDists: cumDists,
        activeTotalLen: totalLen,
        activeStops: route.stops || [],
        servesConditional: true,
        yBias: 0.51,
        dist: 0,
        dwellTimer: 0,
        lastStopIdx: -1,
        currentStopName: route.stops[0] ? route.stops[0].zh : '',
        nextStop: route.stops[1] || route.stops[0] || null,
        nextStopDist: 0,
        nextStopEtaSec: null,
        depLabel: null,
        variantLabel: null,
        liveSpeedMps: null,
        liveActive: false,
        speedFactor: 1.0,
        worldPos: new THREE.Vector3(),
        forward: new THREE.Vector3(0, 0, 1),
        hasHeading: false,
      };
      assignDemoTripVariant(routeObj, entry);
      entry.dist = ((bIdx + 0.14) / Math.max(1, count)) * Math.max(10, entry.activeTotalLen - 30);
      hitbox.userData.busEntry = entry;
      routeBuses.push(entry);
      busEntries.push(entry);
      return entry;
    };
    routeObj.createBusEntry = createBusEntry;

    for (let bIdx = 0; bIdx < count; bIdx++) {
      createBusEntry(bIdx);
    }

    routeObjects.set(route.code, routeObj);
  }

  // --- 2. Build 51 Distinct Official Stop Markers (校巴站 vs 小巴站, zero overlap) ---
  const stopHitGeo = new THREE.SphereGeometry(5.6, 10, 8);

  // Attach labels together so a partially built stop list never flashes.
  const labels = stopLabelsEl?.ownerDocument.createDocumentFragment();
  for (const stop of stopsData) {
    if (performance.now() - sliceStart >= 4) {
      await yieldTask();
      sliceStart = performance.now();
    }
    const isMinibusStop = stop.kind === 'minibus';
    const pin = makeSign(stop);
    const rawH = sampler.sampleRaw(stop.x, stop.z);
    pin.position.set(stop.x, rawH + 0.22, stop.z);

    const ring = surfaceBuilder(sampler);
    const rim = (i, radius) => [
      stop.x + Math.cos(i * Math.PI / 12) * radius,
      stop.z + Math.sin(i * Math.PI / 12) * radius,
    ];
    for (let i = 0; i < 24; i++) {
      ring.quad(rim(i, 0.7), rim(i, 1.4), rim(i + 1, 1.4), rim(i + 1, 0.7));
    }
    const hitbox = new THREE.Mesh(stopHitGeo, hitMat);
    hitbox.position.y = 5.0;
    hitbox.userData = { kind: 'stop', stop };
    pin.add(hitbox);
    stopPickMeshes.push(hitbox);

    // Keep the service type accessible when only the name is printed.
    let labelEl = null;
    if (stopLabelsEl) {
      labelEl = document.createElement('button');
      labelEl.type = 'button';
      labelEl.className = `stop-map-label ${isMinibusStop ? 'is-minibus' : 'is-bus'}`;
      const tag = isMinibusStop ? '小巴站' : '校巴站';
      labelEl.setAttribute('aria-label', tag + ' ' + stop.zh);
      labelEl.title = stop.zh;
      labelEl.textContent = stop.zh;
      labelEl.style.display = 'none';
      labelEl.addEventListener('click', (e) => {
        e.stopPropagation();
        if (onSelectStop) onSelectStop(stop);
      });
      labels.appendChild(labelEl);
    }

    stopsGroup.add(pin);
    stopObjects.set(stop.id, {
      stop,
      isMinibusStop,
      pin,
      rawH,
      ring: ring.geometry(),
      labelEl,
    });
  }

  if (labels) stopLabelsEl.appendChild(labels);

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

  let signsDirty = true;
  const rings = stopRings(stopsGroup, stopObjects);
  const shadows = createBusShadows(busesGroup, sampler);
  applyVisibility();
  update(0.016);

  function positionBusEntry(entry, safeDt) {
    const { route, yBias } = entry;
    const pts = entry.activePts || entry.offsetPts;
    const cd = entry.activeCumDists || entry.cumDists;
    const len = entry.activeTotalLen || entry.totalLen;
    const lookDist = Math.max(4.5, (route.speed || 28) * 0.25);
    sampleRoutePoint(pts, cd, len, entry.dist, route.isLoop, tmpPos);
    sampleRoutePoint(pts, cd, len, entry.dist + lookDist, route.isLoop, tmpAhead);
    sampleRoutePoint(pts, cd, len, entry.dist - lookDist, route.isLoop, tmpBack);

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

  function update(dt) {
    const safeDt = Math.min(0.08, Math.max(0.0, dt));

    if (liveMode) {
      const hkTime = getHKTime();
      for (const obj of routeObjects.values()) {
        const { route, totalLen, buses, createBusEntry, detourData } = obj;
        if (totalLen < 5) continue;
        const shown = visible && isRouteShown(route);
        const bypassVariant = detourData ? detourData.bypass : null;
        const activeTrips = getActiveTripsForRoute(route, totalLen, hkTime, holidaySet, bypassVariant);
        while (buses.length < activeTrips.length) {
          createBusEntry(buses.length);
        }
        for (let bi = 0; bi < buses.length; bi++) {
          const entry = buses[bi];
          if (bi < activeTrips.length) {
            const { state } = activeTrips[bi];
            entry.liveActive = true;
            if (state.useBypass && bypassVariant) {
              entry.activePts = bypassVariant.offsetPts;
              entry.activeCumDists = bypassVariant.cumDists;
              entry.activeTotalLen = bypassVariant.totalLen;
              entry.activeStops = bypassVariant.stops;
            } else {
              entry.activePts = obj.offsetPts;
              entry.activeCumDists = obj.cumDists;
              entry.activeTotalLen = obj.totalLen;
              entry.activeStops = route.stops || [];
            }
            entry.dist = state.dist;
            entry.dwellTimer = state.dwelling ? 1.0 : 0.0;
            entry.speedFactor = state.speedFactor;
            entry.liveSpeedMps = state.liveSpeedMps;
            entry.currentStopName = state.currentStopName;
            entry.nextStop = state.nextStop;
            entry.nextStopDist = state.nextStopDist;
            entry.nextStopEtaSec = state.nextStopEtaSec;
            entry.depLabel = state.depLabel;
            entry.variantLabel = state.variantLabel;
            entry.mesh.visible = shown && entry !== hiddenBusEntry;
            if (shown) positionBusEntry(entry, safeDt);
          } else {
            entry.liveActive = false;
            entry.mesh.visible = false;
          }
        }
      }
    } else {
      for (const entry of busEntries) {
        const { route, routeObj } = entry;
        const activeLen = entry.activeTotalLen || entry.totalLen;
        if (activeLen < 5) continue;
        const baseCount = route.busCount || 2;
        if (entry.busIndex >= baseCount) {
          entry.mesh.visible = false;
          continue;
        }
        entry.liveActive = false;
        entry.depLabel = null;
        entry.liveSpeedMps = null;
        entry.nextStopEtaSec = null;
        const shown = visible && isRouteShown(route);

        if (!paused && shown) {
          const stops = entry.activeStops || route.stops || [];
          if (entry.dwellTimer > 0) {
            entry.speedFactor = 0.0;
            entry.nextStopDist = 0.0;
            entry.dwellTimer -= safeDt * Math.max(0.5, speedMul);
            // For one-way routes finished dwelling at end terminus, dispatch fresh run with real-ratio variant
            if (entry.dwellTimer <= 0 && !route.isLoop && entry.dist >= activeLen - 6) {
              assignDemoTripVariant(routeObj, entry);
              entry.dist = 0;
              entry.lastStopIdx = 0;
              entry.hasHeading = false;
              const nextStops = entry.activeStops || route.stops || [];
              entry.currentStopName = nextStops[0] ? nextStops[0].zh : '';
              entry.nextStop = nextStops[1] || nextStops[0] || null;
            }
          } else {
            let speedFactor = 1.0;
            let nextStopObj = stops[stops.length - 1] || null;
            let minAhead = activeLen;

            for (let si = 0; si < stops.length; si++) {
              const stopLaneD = stops[si].distOnLane !== undefined ? stops[si].distOnLane : stops[si].dist;
              let gap = stopLaneD - entry.dist;
              if (route.isLoop) {
                if (gap < 0) gap += activeLen;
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
              const nextDist = entry.dist + step;
              if (nextDist >= activeLen) {
                // Completed a full loop: choose next lap's conditional-stop variant by real frequency
                const overflow = nextDist - activeLen;
                assignDemoTripVariant(routeObj, entry);
                entry.dist = overflow % (entry.activeTotalLen || activeLen);
                entry.lastStopIdx = -1;
              } else {
                entry.dist = nextDist;
              }
            } else {
              entry.dist = Math.min(activeLen, entry.dist + step);
              if (entry.dist >= activeLen - 0.5 && entry.dwellTimer <= 0) {
                entry.dwellTimer = 1.5;
                entry.currentStopName = stops[stops.length - 1] ? stops[stops.length - 1].zh : '';
              }
            }

            const curStops = entry.activeStops || stops;
            const curLen = entry.activeTotalLen || activeLen;
            if (entry.lastStopIdx >= 0 && curStops[entry.lastStopIdx]) {
              const lastD =
                curStops[entry.lastStopIdx].distOnLane !== undefined
                  ? curStops[entry.lastStopIdx].distOnLane
                  : curStops[entry.lastStopIdx].dist;
              let away = Math.abs(entry.dist - lastD);
              if (route.isLoop) away = Math.min(away, curLen - away);
              if (away > 18) entry.lastStopIdx = -1;
            }
          }
        }

        if (!shown) continue;
        positionBusEntry(entry, safeDt);
      }
    }

    shadows?.(busEntries, exaggeration);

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
    signsDirty = true;
    // All routes share a single active highlight. Reuse the compiled
    // material programs, and release the previous route's vertex buffers.
    if (activeRouteCode !== drawnRoute) {
      const previous = routesGroup.children[0];
      if (previous) {
        const geos = new Set();
        previous.traverse((c) => { if (c.geometry) geos.add(c.geometry); });
        geos.forEach((g) => g.dispose());
        routesGroup.remove(previous);
      }
      const next = routeObjects.get(activeRouteCode);
      if (next) {
        const solidPts = next.detourData ? next.detourData.bypass.offsetPts : next.offsetPts;
        const dashedSpurs = next.detourData
          ? next.detourData.dashedSpurs
          : next.extraDashedSpurs || null;
        const route = buildRouteSurface(
          solidPts,
          next.routeColor,
          sampler,
          nearby,
          viewHeight,
          routeMaterials,
          dashedSpurs
        );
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
      const baseCount = obj.route.busCount || 2;
      for (const b of obj.buses) {
        const slotActive = liveMode ? b.liveActive : b.busIndex < baseCount;
        b.mesh.visible = visible && matches && slotActive && b !== hiddenBusEntry;
      }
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
      const servesVisible =
        stObj.stop.routes.some((rc) => visibleRouteCodes.has(rc)) ||
        (activeRouteCode === '8' && (stObj.stop.id === 'piazza' || stObj.stop.id === 'cct'));
      const enabled = stObj.isMinibusStop ? miniStopsVisible : busStopsVisible;
      stObj.pin.visible = enabled && servesVisible;
      if (stObj.labelEl) {
        stObj.labelEl.classList.toggle('on-route', !!activeRouteObj && servesVisible);
      }
      if (stObj.labelEl && !stObj.pin.visible) {
        stObj.labelEl.style.display = 'none';
      }
    }
    for (const ring of rings) ring.show(ring.mini ? miniAccent : busAccent, !!activeRouteCode);
    for (const r of activeRipples) r.mesh.visible = visible && r.pin.visible;
  }

  const frustum = new THREE.Frustum(), projection = new THREE.Matrix4();
  let firstBatch = true;
  function updateBatches(camera, cameraChanged) {
    if (!group.visible) return;
    frustum.setFromProjectionMatrix(projection.multiplyMatrices(camera.projectionMatrix,camera.matrixWorldInverse));
    // Split first-use GPU uploads for the fleet and stop atlases.
    const deferFleet = firstBatch && visible && stopsGroup.visible && !activeRouteCode;
    firstBatch = false;
    busesGroup.visible = !deferFleet;
    if (!deferFleet) vehicle.update(frustum);
    if ((cameraChanged || signsDirty) && stopsGroup.visible) {
      makeSign.update(frustum);
      signsDirty = false;
    }
    return deferFleet;
  }

  const dotSize = [8, 8];
  const labelTmp = new THREE.Vector3();

  // Keep plates upright and readable even when the driver HUD hides map labels.
  const viewDirection = new THREE.Vector3();
  function orientSigns(camera, driving = false) {
    if (!stopsGroup.visible) return;
    camera.getWorldDirection(viewDirection);
    const heading = Math.atan2(-viewDirection.x, -viewDirection.z);
    for (const { pin } of stopObjects.values()) {
      if (!pin.visible) continue;
      pin.rotation.y = heading;
      pin.scale.setScalar(driving ? 0.45 : 0.8);
    }
  }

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

  function setLiveMode(enabled) {
    liveMode = Boolean(enabled);
    if (liveMode) {
      for (const entry of busEntries) entry.hasHeading = false;
    } else {
      for (const obj of routeObjects.values()) {
        const baseCount = obj.route.busCount || 2;
        for (let bi = 0; bi < Math.min(baseCount, obj.buses.length); bi++) {
          const entry = obj.buses[bi];
          assignDemoTripVariant(obj, entry);
          entry.dist = ((bi + 0.14) / Math.max(1, baseCount)) * Math.max(10, entry.activeTotalLen - 30);
          entry.dwellTimer = 0;
          entry.lastStopIdx = -1;
          entry.hasHeading = false;
        }
      }
    }
    update(0);
    applyVisibility();
  }

  function getStopLiveEtas(stopId) {
    const stObj = stopObjects.get(stopId);
    if (!stObj) return { clockText: getHKTime().clockText, liveMode, items: [] };
    const hkTime = getHKTime();
    const items = [];
    for (const code of stObj.stop.routes || []) {
      const obj = routeObjects.get(code);
      if (!obj) continue;
      const bypassVariant = obj.detourData ? obj.detourData.bypass : null;
      const eta = getNextArrivalAtStop(obj.route, obj.totalLen, stopId, hkTime, holidaySet, bypassVariant);
      items.push({
        code,
        route: obj.route,
        eta,
        waitSec: eta ? eta.waitSec : Infinity,
      });
    }
    items.sort((a, b) => a.waitSec - b.waitSec);
    return { clockText: hkTime.clockText, liveMode, items };
  }

  function getRouteLiveSummary(code) {
    const obj = routeObjects.get(code);
    if (!obj) return null;
    const hkTime = getHKTime();
    const bypassVariant = obj.detourData ? obj.detourData.bypass : null;
    const activeTrips = getActiveTripsForRoute(obj.route, obj.totalLen, hkTime, holidaySet, bypassVariant);
    const nextDep = getNextRouteDeparture(code, hkTime, holidaySet);
    return { activeCount: activeTrips.length, nextDep, clockText: hkTime.clockText };
  }

  function setExaggeration(exag) {
    exaggeration = exag;
    signsDirty = true;
    routesGroup.traverse(child => { if (child.isMesh) child.scale.y = exag; });
    for (const stObj of stopObjects.values()) {
      stObj.pin.position.y = stObj.rawH * exag + 0.22;
    }
    for (const ring of rings) ring.mesh.scale.y = exag;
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

  function getNearestStop(x, z) {
    let best = null;
    let bestD = Infinity;
    for (const st of stopsData) {
      const d = Math.hypot(st.x - x, st.z - z);
      if (d < bestD) { bestD = d; best = st; }
    }
    return best ? { stop: best, distM: bestD } : null;
  }

  /**
   * Slice the exact left-lane offset polyline between two arc distances on a route
   * (used by multimodal transit map rendering). Handles loop wrap-around and bypasses.
   */
  function slicePolylineByDist(pts, cd, d0, d1) {
    if (!pts || pts.length < 2 || d1 <= d0 + 0.2) return [];
    const total = cd[cd.length - 1] || 0;
    const loD = Math.max(0, Math.min(total, d0));
    const hiD = Math.max(0, Math.min(total, d1));
    if (hiD <= loD + 0.2) return [];
    const out = [];
    const interp = (idx, d) => {
      const span = Math.max(1e-5, cd[idx + 1] - cd[idx]);
      const t = Math.max(0, Math.min(1, (d - cd[idx]) / span));
      return [
        pts[idx][0] + (pts[idx + 1][0] - pts[idx][0]) * t,
        pts[idx][1] + (pts[idx + 1][1] - pts[idx][1]) * t,
      ];
    };
    let started = false;
    for (let i = 0; i < pts.length - 1; i++) {
      const a = cd[i], b = cd[i + 1];
      if (b < loD) continue;
      if (!started) {
        out.push(interp(i, loD));
        started = true;
      }
      if (b >= hiD) {
        out.push(interp(i, hiD));
        break;
      }
      out.push([pts[i + 1][0], pts[i + 1][1]]);
    }
    return out;
  }

  function getRouteLaneSegment(routeCode, boardDist, alightDist, { useBypass = false, loopWrap = false } = {}) {
    const obj = routeObjects.get(routeCode);
    if (!obj) return null;
    const src = useBypass && obj.detourData ? obj.detourData.bypass : obj;
    const pts = src.offsetPts;
    const cd = src.cumDists;
    const total = src.totalLen;
    if (!pts || pts.length < 2) return null;
    if (loopWrap && alightDist < boardDist) {
      const tail = slicePolylineByDist(pts, cd, boardDist, total);
      const head = slicePolylineByDist(pts, cd, 0, alightDist);
      return tail.length && head.length ? [...tail, ...head.slice(1)] : (tail.length ? tail : head);
    }
    return slicePolylineByDist(pts, cd, boardDist, alightDist);
  }

  function getRouteScheduleInfo(routeCode) {
    const obj = routeObjects.get(routeCode);
    if (!obj) return null;
    return {
      route: obj.route,
      totalLen: obj.totalLen,
      bypassVariant: obj.detourData ? obj.detourData.bypass : null,
    };
  }

  function findActiveBusByDeparture(routeCode, depLabel) {
    const obj = routeObjects.get(routeCode);
    if (!obj) return null;
    if (liveMode) {
      const exact = obj.buses.find((b) => b.liveActive && b.depLabel === depLabel);
      if (exact) return exact;
      return obj.buses.find((b) => b.liveActive) || null;
    }
    return obj.buses[0] || null;
  }

  function getFirstBus(code) {
    const obj = routeObjects.get(code);
    if (!obj || !obj.buses.length) return null;
    if (liveMode) return obj.buses.find((b) => b.liveActive) || null;
    return obj.buses[0];
  }

  function setHiddenBus(entry) {
    hiddenBusEntry = entry || null;
    applyVisibility();
  }

  function sampleBusAhead(entry, aheadM, targetVec) {
    if (!entry) return targetVec;
    sampleRoutePoint(
      entry.activePts || entry.offsetPts,
      entry.activeCumDists || entry.cumDists,
      entry.activeTotalLen || entry.totalLen,
      entry.dist + aheadM,
      entry.route.isLoop,
      targetVec
    );
    targetVec.y += entry.yBias;
    return targetVec;
  }

  function setNightFactor(t) {
    vehicle.setNightFactor?.(t);
  }

  return {
    group,
    busPickMeshes,
    stopPickMeshes,
    update,
    orientSigns,
    updateBatches,
    updateStopLabels,
    setViewHeight(height) { viewHeight.value = Math.max(1, height); },
    hasSelection() { return visible && !!activeRouteCode; },
    setVisible,
    setStopsVisible,
    setCategory,
    setActiveRoute,
    setPaused,
    setSpeed,
    setLiveMode,
    isLiveMode: () => liveMode,
    getStopLiveEtas,
    getRouteLiveSummary,
    setExaggeration,
    setHiddenBus,
    sampleBusAhead,
    setNightFactor,
    getSpeedMul: () => speedMul,
    isPaused: () => paused,
    isAnimating: () => visible && (liveMode || !paused),
    getRouteBounds,
    getStopById,
    getNearestStop,
    getRouteLaneSegment,
    getRouteScheduleInfo,
    findActiveBusByDeparture,
    getFirstBus,
  };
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
    const singleLane = onFkhLoop(pts[i]);
    const hw = singleLane ? FKH_RADIUS : (pathHalfWidth?.[i] ?? 3.4);
    hws[i] = hw;
    const o = Math.min(slotOffset, hw - 1.3);
    rawOffs[i] = singleLane || o < 0.3 ? 0.0 : o;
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

// A single draw call for every visible coach and minibus. Reuse the texture,
// indices and UVs. Only the draped world positions move between frames.
function createBusShadows(parent, sampler) {
  const canvas = globalThis.document?.createElement('canvas');
  if (!canvas?.getContext) return;
  canvas.width = canvas.height = 64;
  const ctx = canvas.getContext('2d');
  if (!ctx?.createRadialGradient) return;
  const fade = ctx.createRadialGradient(32, 32, 0, 32, 32, 32);
  fade.addColorStop(0, '#101826b0');
  fade.addColorStop(.55, '#10182688');
  fade.addColorStop(1, '#10182600');
  ctx.fillStyle = fade;
  ctx.fillRect(0, 0, 64, 64);
  const map = new THREE.CanvasTexture(canvas);
  map.colorSpace = THREE.SRGBColorSpace;
  const material = new THREE.MeshBasicMaterial({
    map, transparent: true, depthWrite: false, toneMapped: false,
    polygonOffset: true, polygonOffsetFactor: -0.5, polygonOffsetUnits: -42,
  });
  const mesh = new THREE.Mesh(new THREE.BufferGeometry(), material);
  mesh.name = 'BusGroundShadows';
  mesh.frustumCulled = false;
  mesh.renderOrder = 9;
  parent.add(mesh);

  const cols = 3, rows = 6;
  const vertices = (rows + 1) * (cols + 1);
  let capacity = 0;
  function grow(count) {
    capacity = Math.max(count, capacity * 2);
    const geom = new THREE.BufferGeometry();
    const uv = [], indices = [];
    for (let k = 0; k < capacity; k++) {
      for (let j = 0; j <= rows; j++) {
        for (let i = 0; i <= cols; i++) {
          const a = uv.length / 2, b = a + cols + 1;
          uv.push(i / cols, j / rows);
          if (i < cols && j < rows) indices.push(a, b, a + 1, b, b + 1, a + 1);
        }
      }
    }
    geom.setAttribute('uv', new THREE.Float32BufferAttribute(uv, 2));
    geom.setIndex(indices);
    const xyz = new THREE.BufferAttribute(new Float32Array(capacity * vertices * 3), 3);
    geom.setAttribute('position', xyz.setUsage(THREE.DynamicDrawUsage));
    mesh.geometry.dispose();
    mesh.geometry = geom;
  }

  return (entries, exag) => {
    if (capacity < entries.length) grow(entries.length);
    if (!capacity) return;
    const positions = mesh.geometry.attributes.position;
    let cursor = 0;
    for (const { mesh: bus, forward, worldPos } of entries) {
      if (!bus.visible) continue;
      const norm = Math.hypot(forward.x, forward.z) || 1;
      const dx = forward.x / norm, dz = forward.z / norm;
      const width = 2.65 * bus.scale.x, length = (bus.name === 'LightBus' ? 6 : 7.45) * bus.scale.z;
      for (let j = 0; j <= rows; j++) {
        const along = (2 * j / rows - 1) * length;
        for (let i = 0; i <= cols; i++) {
          const across = (2 * i / cols - 1) * width;
          const x = worldPos.x + dx * along + dz * across;
          const z = worldPos.z + dz * along - dx * across;
          positions.setXYZ(cursor++, x, sampler.sample(x, z, exag) + 0.505, z);
        }
      }
    }
    mesh.visible = cursor > 0;
    mesh.geometry.setDrawRange(0, cursor / vertices * rows * cols * 6);
    positions.needsUpdate = true;
  };
}
