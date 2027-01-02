// Pure-JS off-thread builder for CUHK hillside building terraces, stepped retaining walls,
// and downhill roadside retaining walls. Zero Three.js dependency — shared identically by
// js/geoWorker.js and js/terraces.js (main-thread fallback).
//
// Architectural rules:
//  - Flat sites (drop < 2.2m): NO mechanical retaining walls; keep natural grass/apron.
//  - Moderate drops (2.2m .. 6.0m): horizontal stone terrace + simplified stone retaining wall
//    with light coping & low safety parapet ONLY along exposed downhill edges.
//  - Large drops (>= 6.0m): 2-tier or 3-tier stepped platforms / battered multi-tier walls
//    with subtle mid-slope planter berms.
//  - Steep roads: retaining wall ONLY on downhill side (drop >= 2.4m); uphill retains clean cut slope;
//    ends taper smoothly into the hillside; never blocks footpaths, stairs, junctions, or entrances.
//  - Full terrain exaggeration compatibility (1x .. 2x) via compact per-vertex yRef / yOff / owner metadata.

import { CUSTOM_LANDMARK_IDS } from './buildingStyle.js';
import { ROAD_TIERS } from './roadGeometry.js';

// Additional bespoke landmark footprints / plazas that carry their own stone podiums & stairs.
const LANDMARK_EXCLUSION_CIRCLES = [
  [170, -85, 22],     // New Asia Water Tower
  [305.5, -188.3, 18],// Pavilion of Harmony & reflecting pool
  [-407, 195, 20],    // Main Entrance granite pylons
  [-166.3, 46, 20],   // University Mall Beacon & forecourt
  [-267, -260, 12],   // WS Pavilion swimming pool light well
];

// Color palette in linear RGB (sRGB-calibrated warm architectural limestone & sage planter)
const COL_DECK = [0.672, 0.644, 0.578];      // #d6d2c8 horizontal terrace deck
const COL_WALL_A = [0.509, 0.474, 0.407];    // #bdb7ab warm grey-taupe stone
const COL_WALL_B = [0.456, 0.423, 0.361];    // #b4aea2 subtle alternate stone bay
const COL_WALL_LOW = [0.397, 0.366, 0.305];  // #a9a396 lower battered tier
const COL_COPING = [0.753, 0.723, 0.651];    // #e1ddd3 light stone coping cap
const COL_PARAPET = [0.624, 0.584, 0.515];   // #cfc9be low safety parapet wall
const COL_PLANTER = [0.298, 0.376, 0.266];   // #95a58d muted sage terrace berm

// ---------------- Shared Building Platform Elevation Helper ----------------
// Shared with js/buildings.js so the facade's stone podium cutoff aligns 100% with the terrace deck.

export function computeBuildingPlatform(b, siteLow, siteHigh) {
  const span = siteHigh - siteLow;
  const gElev = Number.isFinite(b.gElev) ? b.gElev : (siteLow + siteHigh) * 0.5;
  const dropBelowG = gElev - siteLow;
  // Require meaningful downhill drop below building grade so flat sites get zero walls
  if (span < 2.4 || dropBelowG < 2.0) return null;
  const lift1 = Math.max(0, siteHigh + 1 - b.topY);
  // Keep platform safely below the roof (never bury low-rise buildings)
  const maxPlat = b.topY + lift1 - Math.max(3.8, Math.min(6.0, (b.h || 10) * 0.48));
  const platY = Math.min(gElev + lift1, maxPlat);
  const maxDrop = platY - siteLow;
  if (maxDrop < 2.15) return null;
  return { platY, maxDrop, lift1 };
}

// ---------------- Polygon & Spatial Clearance Helpers ----------------

function cleanRing(ring) {
  if (!ring || ring.length < 3) return [];
  const out = [];
  for (let i = 0; i < ring.length; i++) {
    const p = ring[i], prev = out[out.length - 1];
    if (!prev || Math.hypot(p[0] - prev[0], p[1] - prev[1]) > 0.15) out.push([p[0], p[1]]);
  }
  while (out.length > 2 && Math.hypot(out[0][0] - out[out.length - 1][0], out[0][1] - out[out.length - 1][1]) <= 0.15) {
    out.pop();
  }
  return out;
}

function signedArea(ring) {
  let a = 0;
  for (let i = 0, j = ring.length - 1; i < ring.length; j = i++) {
    a += ring[j][0] * ring[i][1] - ring[i][0] * ring[j][1];
  }
  return a * 0.5;
}

function pointInRing(x, z, ring) {
  let inside = false;
  for (let i = 0, j = ring.length - 1; i < ring.length; j = i++) {
    const xi = ring[i][0], zi = ring[i][1], xj = ring[j][0], zj = ring[j][1];
    if (((zi > z) !== (zj > z)) && (x < ((xj - xi) * (z - zi)) / (zj - zi) + xi)) inside = !inside;
  }
  return inside;
}

function ptSegDistSq(px, pz, ax, az, bx, bz) {
  const dx = bx - ax, dz = bz - az;
  const l2 = dx * dx + dz * dz;
  if (l2 < 1e-8) return (px - ax) ** 2 + (pz - az) ** 2;
  let t = ((px - ax) * dx + (pz - az) * dz) / l2;
  if (t < 0) t = 0;
  else if (t > 1) t = 1;
  return (px - (ax + t * dx)) ** 2 + (pz - (az + t * dz)) ** 2;
}

function distToRing(px, pz, ring) {
  let best = Infinity;
  for (let i = 0, j = ring.length - 1; i < ring.length; j = i++) {
    const d2 = ptSegDistSq(px, pz, ring[j][0], ring[j][1], ring[i][0], ring[i][1]);
    if (d2 < best) best = d2;
  }
  return Math.sqrt(best);
}

function buildSpatialObstacleIndex(roadsData, campusBuildings, isOverpassSpan) {
  const CELL = 36;
  const roadGrid = new Map();
  const walkGrid = new Map();
  const bldgGrid = new Map();
  const junctionPts = [];

  function put(grid, x0, z0, x1, z1, pad, item) {
    const cx0 = Math.floor((Math.min(x0, x1) - pad) / CELL);
    const cx1 = Math.floor((Math.max(x0, x1) + pad) / CELL);
    const cz0 = Math.floor((Math.min(z0, z1) - pad) / CELL);
    const cz1 = Math.floor((Math.max(z0, z1) + pad) / CELL);
    for (let cx = cx0; cx <= cx1; cx++) {
      for (let cz = cz0; cz <= cz1; cz++) {
        const key = `${cx},${cz}`;
        let arr = grid.get(key);
        if (!arr) { arr = []; grid.set(key, arr); }
        arr.push(item);
      }
    }
  }

  // Index vehicular roads & track deg>=3 junctions + bridge abutments
  const endCounts = new Map();
  const markEnd = (p) => {
    const k = `${Math.round(p[0] * 1.5)},${Math.round(p[1] * 1.5)}`;
    const prev = endCounts.get(k);
    if (prev) prev.n++;
    else endCounts.set(k, { x: p[0], z: p[1], n: 1 });
  };

  const vehHalfW = { highway: 6.2, campus: 4.0, service: 2.3, rail: 4.0 };
  let nextLineId = 0;
  const lineIds = new WeakMap();
  for (const [tier, hw] of Object.entries(vehHalfW)) {
    for (const line of roadsData?.[tier] || []) {
      if (!line || line.length < 2) continue;
      const lineId = nextLineId++;
      lineIds.set(line, lineId);
      if (tier !== 'rail') { markEnd(line[0]); markEnd(line[line.length - 1]); }
      const isBridge = Boolean(isOverpassSpan?.(tier, line));
      if (isBridge) {
        junctionPts.push({ x: line[0][0], z: line[0][1], r: 10 });
        junctionPts.push({ x: line[line.length - 1][0], z: line[line.length - 1][1], r: 10 });
      }
      for (let i = 1; i < line.length; i++) {
        const a = line[i - 1], b = line[i];
        put(roadGrid, a[0], a[1], b[0], b[1], hw + 4, { x0: a[0], z0: a[1], x1: b[0], z1: b[1], hw, tier, lineId });
      }
    }
  }
  for (const v of endCounts.values()) {
    if (v.n >= 3) junctionPts.push({ x: v.x, z: v.z, r: 6.5 });
  }

  // Index footpaths & stairs so retaining walls NEVER block pedestrian stairs or paths
  for (const tier of ['footpath', 'steps']) {
    const hw = tier === 'steps' ? 1.8 : 1.5;
    for (const line of roadsData?.[tier] || []) {
      if (!line || line.length < 2 || isOverpassSpan?.(tier, line)) continue;
      for (let i = 1; i < line.length; i++) {
        const a = line[i - 1], b = line[i];
        put(walkGrid, a[0], a[1], b[0], b[1], hw + 3, { x0: a[0], z0: a[1], x1: b[0], z1: b[1], hw });
      }
    }
  }

  // Index campus buildings
  for (const b of campusBuildings) {
    const ring = cleanRing(b.o);
    if (ring.length < 3) continue;
    let x0 = Infinity, x1 = -Infinity, z0 = Infinity, z1 = -Infinity;
    for (const [x, z] of ring) {
      if (x < x0) x0 = x; if (x > x1) x1 = x;
      if (z < z0) z0 = z; if (z > z1) z1 = z;
    }
    put(bldgGrid, x0, z0, x1, z1, 4, { id: b.id, ring, x0, x1, z0, z1 });
  }

  function inLandmarkZone(x, z) {
    for (let i = 0; i < LANDMARK_EXCLUSION_CIRCLES.length; i++) {
      const c = LANDMARK_EXCLUSION_CIRCLES[i];
      if (Math.hypot(x - c[0], z - c[1]) < c[2]) return true;
    }
    return false;
  }

  function clearanceForTerrace(x, z, selfId, roadPad = 0.7, walkPad = 0.55, bldgPad = 1.0) {
    if (inLandmarkZone(x, z)) return false;
    const key = `${Math.floor(x / CELL)},${Math.floor(z / CELL)}`;
    const rSegs = roadGrid.get(key);
    if (rSegs) {
      for (let i = 0; i < rSegs.length; i++) {
        const s = rSegs[i];
        const lim = s.hw + roadPad;
        if (ptSegDistSq(x, z, s.x0, s.z0, s.x1, s.z1) < lim * lim) return false;
      }
    }
    const wSegs = walkGrid.get(key);
    if (wSegs) {
      for (let i = 0; i < wSegs.length; i++) {
        const s = wSegs[i];
        const lim = s.hw + walkPad;
        if (ptSegDistSq(x, z, s.x0, s.z0, s.x1, s.z1) < lim * lim) return false;
      }
    }
    const bList = bldgGrid.get(key);
    if (bList) {
      for (let i = 0; i < bList.length; i++) {
        const ob = bList[i];
        if (ob.id === selfId) continue;
        if (x < ob.x0 - bldgPad || x > ob.x1 + bldgPad || z < ob.z0 - bldgPad || z > ob.z1 + bldgPad) continue;
        if (pointInRing(x, z, ob.ring) || distToRing(x, z, ob.ring) < bldgPad) return false;
      }
    }
    return true;
  }

  function clearanceForRoadWall(x, z, selfLineId = -1) {
    if (inLandmarkZone(x, z)) return false;
    for (let i = 0; i < junctionPts.length; i++) {
      const jp = junctionPts[i];
      if (Math.hypot(x - jp.x, z - jp.z) < jp.r) return false;
    }
    const key = `${Math.floor(x / CELL)},${Math.floor(z / CELL)}`;
    // Keep footpaths & stairs 100% unobstructed
    const wSegs = walkGrid.get(key);
    if (wSegs) {
      for (let i = 0; i < wSegs.length; i++) {
        const s = wSegs[i];
        const lim = s.hw + 1.05;
        if (ptSegDistSq(x, z, s.x0, s.z0, s.x1, s.z1) < lim * lim) return false;
      }
    }
    // Keep clear of buildings
    const bList = bldgGrid.get(key);
    if (bList) {
      for (let i = 0; i < bList.length; i++) {
        const ob = bList[i];
        if (x < ob.x0 - 1.8 || x > ob.x1 + 1.8 || z < ob.z0 - 1.8 || z > ob.z1 + 1.8) continue;
        if (pointInRing(x, z, ob.ring) || distToRing(x, z, ob.ring) < 1.8) return false;
      }
    }
    // Keep clear of OTHER roads crossing/adjacent on downhill side (never self-reject own polyline!)
    const rSegs = roadGrid.get(key);
    if (rSegs) {
      for (let i = 0; i < rSegs.length; i++) {
        const s = rSegs[i];
        if (s.lineId === selfLineId) continue;
        const lim = s.hw + 0.85;
        if (ptSegDistSq(x, z, s.x0, s.z0, s.x1, s.z1) < lim * lim) return false;
      }
    }
    return true;
  }

  return { clearanceForTerrace, clearanceForRoadWall, getLineId: (ln) => lineIds.get(ln) ?? -1 };
}

// ---------------- Exaggeration-Aware Architectural Retaining Batch ----------------
// Each vertex stores:
//   yRef : raw ground reference height (scaled by exag) OR building base ground height
//   yOff : fixed architectural metric offset (parapet height, coping thickness, toe burial)
//   owner: >= 0 -> campus building index (tracks building lift(site, exag)); -1 -> road wall (tracks yRef * exag + yOff)
//   mix  : [0..1] interpolation between toe (0: yRef*exag + yOff) and building top (1: base + bldgDy)

class RetainingBatch {
  positions = [];
  normals = [];
  colors = [];
  localAo = [];
  yRef = [];
  yOff = [];
  owner = [];
  mix = [];
  indices = [];

  // Push quad with automatic right-handed outward normal computed from cross(p1-p0, p2-p0)
  pushQuad(v0, v1, v2, v3, col, ao0, ao1, ao2, ao3) {
    const e1x = v1.x - v0.x, e1y = v1.y - v0.y, e1z = v1.z - v0.z;
    const e2x = v2.x - v0.x, e2y = v2.y - v0.y, e2z = v2.z - v0.z;
    let nx = e1y * e2z - e1z * e2y;
    let ny = e1z * e2x - e1x * e2z;
    let nz = e1x * e2y - e1y * e2x;
    const nl = Math.hypot(nx, ny, nz);
    if (nl < 1e-6) return;
    nx /= nl; ny /= nl; nz /= nl;

    const base = this.positions.length / 3;
    const vs = [v0, v1, v2, v3];
    const aos = [ao0, ao1, ao2, ao3];
    for (let i = 0; i < 4; i++) {
      const v = vs[i];
      this.positions.push(v.x, v.y, v.z);
      this.normals.push(nx, ny, nz);
      this.colors.push(col[0], col[1], col[2]);
      this.localAo.push(aos[i]);
      this.yRef.push(v.yRef);
      this.yOff.push(v.yOff);
      this.owner.push(v.owner);
      this.mix.push(v.mix);
    }
    this.indices.push(base, base + 1, base + 2, base, base + 2, base + 3);
  }

  // Push quad oriented to agree with desired outward direction (dnx, dny, dnz)
  pushOrientedQuad(v0, v1, v2, v3, dnx, dny, dnz, col, ao0, ao1, ao2, ao3) {
    const e1x = v1.x - v0.x, e1y = v1.y - v0.y, e1z = v1.z - v0.z;
    const e2x = v2.x - v0.x, e2y = v2.y - v0.y, e2z = v2.z - v0.z;
    const nx = e1y * e2z - e1z * e2y;
    const ny = e1z * e2x - e1x * e2z;
    const nz = e1x * e2y - e1y * e2x;
    if (nx * dnx + ny * dny + nz * dnz >= 0) {
      this.pushQuad(v0, v1, v2, v3, col, ao0, ao1, ao2, ao3);
    } else {
      this.pushQuad(v0, v3, v2, v1, col, ao0, ao3, ao2, ao1);
    }
  }

  pushOrientedTri(v0, v1, v2, dnx, dny, dnz, col, ao0, ao1, ao2) {
    let a = v0, b = v1, c = v2, aa = ao0, ab = ao1, ac = ao2;
    let e1x = b.x - a.x, e1y = b.y - a.y, e1z = b.z - a.z;
    let e2x = c.x - a.x, e2y = c.y - a.y, e2z = c.z - a.z;
    let nx = e1y * e2z - e1z * e2y;
    let ny = e1z * e2x - e1x * e2z;
    let nz = e1x * e2y - e1y * e2x;
    if (nx * dnx + ny * dny + nz * dnz < 0) {
      const tb = b; b = c; c = tb;
      const tab = ab; ab = ac; ac = tab;
      nx = -nx; ny = -ny; nz = -nz;
    }
    const nl = Math.hypot(nx, ny, nz);
    if (nl < 1e-6) return;
    nx /= nl; ny /= nl; nz /= nl;
    const base = this.positions.length / 3;
    const vs = [a, b, c];
    const aos = [aa, ab, ac];
    for (let i = 0; i < 3; i++) {
      const v = vs[i];
      this.positions.push(v.x, v.y, v.z);
      this.normals.push(nx, ny, nz);
      this.colors.push(col[0], col[1], col[2]);
      this.localAo.push(aos[i]);
      this.yRef.push(v.yRef);
      this.yOff.push(v.yOff);
      this.owner.push(v.owner);
      this.mix.push(v.mix);
    }
    this.indices.push(base, base + 1, base + 2);
  }

  finish() {
    if (!this.indices.length) return null;
    return {
      positions: new Float32Array(this.positions),
      normals: new Float32Array(this.normals),
      colors: new Float32Array(this.colors),
      localAo: new Float32Array(this.localAo),
      yRef: new Float32Array(this.yRef),
      yOff: new Float32Array(this.yOff),
      owner: new Int16Array(this.owner),
      mix: new Float32Array(this.mix),
      indices: new Uint32Array(this.indices),
    };
  }
}

// Helper constructors for exaggeration-safe vertices
function bldgTopV(x, z, platY, off, bIdx) {
  return { x, y: platY + off, z, yRef: platY, yOff: off, owner: bIdx, mix: 1.0 };
}
function bldgToeV(x, z, gRaw, burial = -2.8, bIdx = -1) {
  return { x, y: gRaw + burial, z, yRef: gRaw, yOff: burial, owner: bIdx, mix: 0.0 };
}
function bldgMidV(x, z, platY, gRaw, frac, bIdx) {
  return { x, y: gRaw + (platY - gRaw) * frac, z, yRef: gRaw, yOff: platY, owner: bIdx, mix: frac };
}
function roadV(x, z, gRaw, off) {
  return { x, y: gRaw + off, z, yRef: gRaw, yOff: off, owner: -1, mix: 0.0 };
}

// ---------------- Building Horizontal Terraces & Stepped Retaining Walls ----------------

function buildBuildingTerraces(campusBuildings, sampleRaw, obs, macroBatch, detailBatch, stats) {
  for (let bIdx = 0; bIdx < campusBuildings.length; bIdx++) {
    const b = campusBuildings[bIdx];
    if (!b.campus || CUSTOM_LANDMARK_IDS.has(b.id)) continue;
    const outer = cleanRing(b.o);
    if (outer.length < 3) continue;

    // Sample terrain across building perimeter + center
    let low = sampleRaw(b.cx, b.cz);
    let high = low;
    for (let i = 0; i < outer.length; i++) {
      const a = outer[i], c = outer[(i + 1) % outer.length];
      const L = Math.hypot(c[0] - a[0], c[1] - a[1]);
      const steps = Math.max(1, Math.ceil(L / 4.0));
      for (let k = 0; k < steps; k++) {
        const t = k / steps;
        const h = sampleRaw(a[0] + (c[0] - a[0]) * t, a[1] + (c[1] - a[1]) * t);
        if (h < low) low = h;
        if (h > high) high = h;
      }
    }

    const plat = computeBuildingPlatform(b, low, high);
    if (!plat) continue;
    const { platY, maxDrop } = plat;
    const isMajor = maxDrop >= 5.0;
    const wallBatch = isMajor ? macroBatch : detailBatch;
    const trimBatch = detailBatch;
    const sArea = signedArea(outer) >= 0 ? 1 : -1;

    // Check entrances so we never wall off a building's primary ground-level door
    const entrances = b.meta?.entrances || [];
    const nearEntrance = (x, z) => {
      for (let i = 0; i < entrances.length; i++) {
        if (Math.hypot(x - entrances[i].x, z - entrances[i].z) < 4.5) return true;
      }
      return false;
    };

    // Pass 1: evaluate each edge's exposed bays so adjacent convex corners can fuse seamlessly
    const edgeBays = new Array(outer.length);
    for (let i = 0; i < outer.length; i++) {
      const a = outer[i], c = outer[(i + 1) % outer.length];
      const dx = c[0] - a[0], dz = c[1] - a[1];
      const edgeLen = Math.hypot(dx, dz);
      if (edgeLen < 3.2) { edgeBays[i] = null; continue; }
      const onx = (dz / edgeLen) * sArea;
      const onz = (-dx / edgeLen) * sArea;
      const mx = (a[0] + c[0]) * 0.5, mz = (a[1] + c[1]) * 0.5;
      if (pointInRing(mx + onx * 0.4, mz + onz * 0.4, outer)) { edgeBays[i] = null; continue; }

      const nSub = Math.max(1, Math.round(edgeLen / 5.5));
      const bays = new Array(nSub).fill(null);
      for (let k = 0; k < nSub; k++) {
        const t0 = k / nSub, t1 = (k + 1) / nSub;
        const p0x = a[0] + dx * t0, p0z = a[1] + dz * t0;
        const p1x = a[0] + dx * t1, p1z = a[1] + dz * t1;
        const smx = (p0x + p1x) * 0.5, smz = (p0z + p1z) * 0.5;

        let proj = 0;
        for (const tryP of [2.5, 1.85, 1.35]) {
          const q0x = p0x + onx * tryP, q0z = p0z + onz * tryP;
          const q1x = p1x + onx * tryP, q1z = p1z + onz * tryP;
          const qmx = smx + onx * tryP, qmz = smz + onz * tryP;
          if (
            obs.clearanceForTerrace(qmx, qmz, b.id) &&
            obs.clearanceForTerrace(q0x, q0z, b.id) &&
            obs.clearanceForTerrace(q1x, q1z, b.id)
          ) {
            proj = tryP;
            break;
          }
        }
        if (proj < 1.2) continue;

        const o0x = p0x + onx * proj, o0z = p0z + onz * proj;
        const o1x = p1x + onx * proj, o1z = p1z + onz * proj;
        const g0 = sampleRaw(o0x, o0z);
        const g1 = sampleRaw(o1x, o1z);
        const avgD = ((platY - g0) + (platY - g1)) * 0.5;
        if (avgD < 2.05) continue;
        if (avgD < 3.6 && nearEntrance(smx + onx * 1.2, smz + onz * 1.2)) continue;

        let benchProj = 0;
        if (avgD >= 6.2) {
          const tryB = proj + 2.2;
          if (
            obs.clearanceForTerrace(smx + onx * (tryB + 0.6), smz + onz * (tryB + 0.6), b.id, 0.5, 0.4, 0.8) &&
            obs.clearanceForTerrace(p0x + onx * tryB, p0z + onz * tryB, b.id, 0.5, 0.4, 0.8) &&
            obs.clearanceForTerrace(p1x + onx * tryB, p1z + onz * tryB, b.id, 0.5, 0.4, 0.8)
          ) {
            benchProj = tryB;
          }
        }
        bays[k] = { p0x, p0z, p1x, p1z, o0x, o0z, o1x, o1z, onx, onz, dx, dz, proj, benchProj, g0, g1, avgD };
      }
      edgeBays[i] = bays;
    }

    // Check which polygon corners fuse two consecutive exposed edges across a convex turn
    const cornerFused = new Array(outer.length).fill(false);
    for (let i = 0; i < outer.length; i++) {
      const nextI = (i + 1) % outer.length;
      const baysA = edgeBays[i], baysB = edgeBays[nextI];
      if (!baysA || !baysB) continue;
      const bayA = baysA[baysA.length - 1];
      const bayB = baysB[0];
      if (!bayA || !bayB) continue;
      // Convex outer corner iff next edge turns inward relative to bayA's outward normal
      const turnDot = bayA.onx * bayB.dx + bayA.onz * bayB.dz;
      const normDot = bayA.onx * bayB.onx + bayA.onz * bayB.onz;
      if (turnDot < -0.1 && normDot > -0.65) {
        const cmx = (bayA.o1x + bayB.o0x) * 0.5, cmz = (bayA.o1z + bayB.o0z) * 0.5;
        if (obs.clearanceForTerrace(cmx, cmz, b.id, 0.4, 0.35, 0.6)) {
          cornerFused[nextI] = true;
        }
      }
    }

    // Prune isolated skinny single-bay fins (e.g., narrow fragment left next to a staircase cutout)
    for (let i = 0; i < outer.length; i++) {
      const bays = edgeBays[i];
      if (!bays) continue;
      const nextI = (i + 1) % outer.length;
      for (let k = 0; k < bays.length; k++) {
        const bay = bays[k];
        if (!bay) continue;
        const hasPrev = (k > 0 && Boolean(bays[k - 1])) || (k === 0 && cornerFused[i]);
        const hasNext = (k < bays.length - 1 && Boolean(bays[k + 1])) || (k === bays.length - 1 && cornerFused[nextI]);
        if (!hasPrev && !hasNext) {
          const bayLen = Math.hypot(bay.p1x - bay.p0x, bay.p1z - bay.p0z);
          if (bayLen < 6.4 && bay.avgD >= 3.8) {
            bays[k] = null;
          }
        }
      }
    }

    let anyEdgeBuilt = false;
    let builtMultiTier = false;

    for (let i = 0; i < outer.length; i++) {
      const bays = edgeBays[i];
      if (!bays) continue;
      const nSub = bays.length;
      const nextI = (i + 1) % outer.length;

      for (let k = 0; k < nSub; k++) {
        const bay = bays[k];
        if (!bay) continue;
        const { p0x, p0z, p1x, p1z, o0x, o0z, o1x, o1z, onx, onz, dx, dz, benchProj, g0, g1, avgD } = bay;
        anyEdgeBuilt = true;
        const wallCol = ((i + k) & 1) ? COL_WALL_A : COL_WALL_B;
        const needStartWing = (k === 0 && !cornerFused[i]) || (k > 0 && !bays[k - 1]);
        const needEndWing = (k === nSub - 1 && !cornerFused[nextI]) || (k < nSub - 1 && !bays[k + 1]);

        // 1. Horizontal architectural terrace deck (+Y, tucked 0.25m inside building edge for zero gap)
        const in0x = p0x - onx * 0.25, in0z = p0z - onz * 0.25;
        const in1x = p1x - onx * 0.25, in1z = p1z - onz * 0.25;
        wallBatch.pushOrientedQuad(
          bldgTopV(in0x, in0z, platY, 0, bIdx),
          bldgTopV(in1x, in1z, platY, 0, bIdx),
          bldgTopV(o1x, o1z, platY, 0, bIdx),
          bldgTopV(o0x, o0z, platY, 0, bIdx),
          0, 1, 0, COL_DECK, 0.22, 0.22, 0.04, 0.04
        );

        if (benchProj > 0) {
          builtMultiTier = true;
          const b0x = p0x + onx * benchProj, b0z = p0z + onz * benchProj;
          const b1x = p1x + onx * benchProj, b1z = p1z + onz * benchProj;
          const batterOut = 0.55;
          const t0x = b0x + onx * batterOut, t0z = b0z + onz * batterOut;
          const t1x = b1x + onx * batterOut, t1z = b1z + onz * batterOut;
          const gb0 = sampleRaw(t0x, t0z);
          const gb1 = sampleRaw(t1x, t1z);
          const midFrac = avgD >= 12.5 ? 0.52 : 0.48;

          // Upper stone retaining wall (slight 1:14 architectural batter)
          const u0x = o0x + onx * 0.25, u0z = o0z + onz * 0.25;
          const u1x = o1x + onx * 0.25, u1z = o1z + onz * 0.25;
          const vTop0 = bldgTopV(o0x, o0z, platY, 0, bIdx);
          const vTop1 = bldgTopV(o1x, o1z, platY, 0, bIdx);
          const vMidIn0 = bldgMidV(u0x, u0z, platY, gb0, midFrac, bIdx);
          const vMidIn1 = bldgMidV(u1x, u1z, platY, gb1, midFrac, bIdx);
          wallBatch.pushOrientedQuad(vTop0, vTop1, vMidIn1, vMidIn0, onx, 0.08, onz, wallCol, 0.06, 0.06, 0.30, 0.30);

          // Mid-slope stepped bench (subtle sage-stone planter strip)
          const vMidOut0 = bldgMidV(b0x, b0z, platY, gb0, midFrac, bIdx);
          const vMidOut1 = bldgMidV(b1x, b1z, platY, gb1, midFrac, bIdx);
          wallBatch.pushOrientedQuad(vMidIn0, vMidIn1, vMidOut1, vMidOut0, 0, 1, 0, COL_PLANTER, 0.28, 0.28, 0.06, 0.06);

          // Lower battered stone retaining wall plunging solidly underground
          const vToe0 = bldgToeV(t0x, t0z, gb0, -3.2, bIdx);
          const vToe1 = bldgToeV(t1x, t1z, gb1, -3.2, bIdx);
          wallBatch.pushOrientedQuad(vMidOut0, vMidOut1, vToe1, vToe0, onx, 0.12, onz, COL_WALL_LOW, 0.08, 0.08, 0.34, 0.34);

          if (needStartWing) {
            const gi0 = Math.min(g0, sampleRaw(in0x, in0z));
            const gu0 = Math.min(gb0, sampleRaw(u0x, u0z));
            wallBatch.pushOrientedQuad(bldgTopV(in0x, in0z, platY, 0, bIdx), vTop0, vMidIn0, bldgToeV(in0x, in0z, gi0, -3.0, bIdx), -dx, 0, -dz, COL_WALL_B, 0.10, 0.10, 0.28, 0.28);
            wallBatch.pushOrientedQuad(vMidIn0, vMidOut0, vToe0, bldgToeV(u0x, u0z, gu0, -3.2, bIdx), -dx, 0, -dz, COL_WALL_LOW, 0.10, 0.10, 0.32, 0.32);
          }
          if (needEndWing) {
            const gi1 = Math.min(g1, sampleRaw(in1x, in1z));
            const gu1 = Math.min(gb1, sampleRaw(u1x, u1z));
            wallBatch.pushOrientedQuad(vTop1, bldgTopV(in1x, in1z, platY, 0, bIdx), bldgToeV(in1x, in1z, gi1, -3.0, bIdx), vMidIn1, dx, 0, dz, COL_WALL_B, 0.10, 0.10, 0.28, 0.28);
            wallBatch.pushOrientedQuad(vMidOut1, vMidIn1, bldgToeV(u1x, u1z, gu1, -3.2, bIdx), vToe1, dx, 0, dz, COL_WALL_LOW, 0.10, 0.10, 0.32, 0.32);
          }
        } else {
          // Single-tier simplified battered stone retaining wall
          const batter = Math.min(0.65, avgD * 0.08);
          const t0x = o0x + onx * batter, t0z = o0z + onz * batter;
          const t1x = o1x + onx * batter, t1z = o1z + onz * batter;
          const gt0 = sampleRaw(t0x, t0z);
          const gt1 = sampleRaw(t1x, t1z);
          const vTop0 = bldgTopV(o0x, o0z, platY, 0, bIdx);
          const vTop1 = bldgTopV(o1x, o1z, platY, 0, bIdx);
          const vToe0 = bldgToeV(t0x, t0z, gt0, -3.0, bIdx);
          const vToe1 = bldgToeV(t1x, t1z, gt1, -3.0, bIdx);
          wallBatch.pushOrientedQuad(vTop0, vTop1, vToe1, vToe0, onx, 0.10, onz, wallCol, 0.06, 0.06, 0.32, 0.32);

          if (needStartWing) {
            const gi0 = Math.min(g0, sampleRaw(in0x, in0z));
            wallBatch.pushOrientedQuad(bldgTopV(in0x, in0z, platY, 0, bIdx), vTop0, vToe0, bldgToeV(in0x, in0z, gi0, -3.0, bIdx), -dx, 0, -dz, COL_WALL_B, 0.12, 0.10, 0.30, 0.30);
          }
          if (needEndWing) {
            const gi1 = Math.min(g1, sampleRaw(in1x, in1z));
            wallBatch.pushOrientedQuad(vTop1, bldgTopV(in1x, in1z, platY, 0, bIdx), bldgToeV(in1x, in1z, gi1, -3.0, bIdx), vToe1, dx, 0, dz, COL_WALL_B, 0.10, 0.12, 0.30, 0.30);
          }
        }

        // 3. Light stone coping cap & low safety parapet rim along exposed drop edge (Detail LOD)
        const parH = avgD >= 3.2 ? 0.72 : 0.24;
        const parT = 0.32;
        const pi0x = o0x - onx * parT, pi0z = o0z - onz * parT;
        const pi1x = o1x - onx * parT, pi1z = o1z - onz * parT;
        const po0x = o0x + onx * 0.06, po0z = o0z + onz * 0.06;
        const po1x = o1x + onx * 0.06, po1z = o1z + onz * 0.06;
        trimBatch.pushOrientedQuad(
          bldgTopV(po0x, po0z, platY, -0.05, bIdx),
          bldgTopV(po1x, po1z, platY, -0.05, bIdx),
          bldgTopV(po1x, po1z, platY, parH, bIdx),
          bldgTopV(po0x, po0z, platY, parH, bIdx),
          onx, 0, onz, COL_PARAPET, 0.06, 0.06, 0, 0
        );
        trimBatch.pushOrientedQuad(
          bldgTopV(pi0x, pi0z, platY, 0, bIdx),
          bldgTopV(pi1x, pi1z, platY, 0, bIdx),
          bldgTopV(pi1x, pi1z, platY, parH, bIdx),
          bldgTopV(pi0x, pi0z, platY, parH, bIdx),
          -onx, 0, -onz, COL_PARAPET, 0.24, 0.24, 0.02, 0.02
        );
        trimBatch.pushOrientedQuad(
          bldgTopV(pi0x, pi0z, platY, parH, bIdx),
          bldgTopV(pi1x, pi1z, platY, parH, bIdx),
          bldgTopV(po1x, po1z, platY, parH, bIdx),
          bldgTopV(po0x, po0z, platY, parH, bIdx),
          0, 1, 0, COL_COPING, 0, 0, 0, 0
        );
      }

      // Emit chamfered architectural corner connector where edge i meets edge nextI cleanly
      if (cornerFused[nextI]) {
        const bayA = bays[nSub - 1];
        const bayB = edgeBays[nextI][0];
        const vx = bayA.p1x, vz = bayA.p1z;
        const cnx0 = bayA.onx + bayB.onx, cnz0 = bayA.onz + bayB.onz;
        const cnl = Math.hypot(cnx0, cnz0) || 1;
        const cnx = cnx0 / cnl, cnz = cnz0 / cnl;

        // Chamfered corner deck triangle fusing bayA outer end to bayB outer start
        wallBatch.pushOrientedTri(
          bldgTopV(vx, vz, platY, 0, bIdx),
          bldgTopV(bayA.o1x, bayA.o1z, platY, 0, bIdx),
          bldgTopV(bayB.o0x, bayB.o0z, platY, 0, bIdx),
          0, 1, 0, COL_DECK, 0.22, 0.04, 0.04
        );

        const cAvgD = (bayA.avgD + bayB.avgD) * 0.5;
        const cBat = Math.min(0.65, cAvgD * 0.08);
        const ctAx = bayA.o1x + bayA.onx * cBat, ctAz = bayA.o1z + bayA.onz * cBat;
        const ctBx = bayB.o0x + bayB.onx * cBat, ctBz = bayB.o0z + bayB.onz * cBat;
        const gtA = sampleRaw(ctAx, ctAz), gtB = sampleRaw(ctBx, ctBz);

        if (bayA.benchProj > 0 && bayB.benchProj > 0) {
          const bAx = vx + bayA.onx * bayA.benchProj, bAz = vz + bayA.onz * bayA.benchProj;
          const bBx = vx + bayB.onx * bayB.benchProj, bBz = vz + bayB.onz * bayB.benchProj;
          const uAx = bayA.o1x + bayA.onx * 0.25, uAz = bayA.o1z + bayA.onz * 0.25;
          const uBx = bayB.o0x + bayB.onx * 0.25, uBz = bayB.o0z + bayB.onz * 0.25;
          const ltAx = bAx + bayA.onx * 0.55, ltAz = bAz + bayA.onz * 0.55;
          const ltBx = bBx + bayB.onx * 0.55, ltBz = bBz + bayB.onz * 0.55;
          const gbA = sampleRaw(ltAx, ltAz), gbB = sampleRaw(ltBx, ltBz);
          const mfA = bayA.avgD >= 12.5 ? 0.52 : 0.48;
          const mfB = bayB.avgD >= 12.5 ? 0.52 : 0.48;
          const vTA = bldgTopV(bayA.o1x, bayA.o1z, platY, 0, bIdx);
          const vTB = bldgTopV(bayB.o0x, bayB.o0z, platY, 0, bIdx);
          const vMIA = bldgMidV(uAx, uAz, platY, gbA, mfA, bIdx);
          const vMIB = bldgMidV(uBx, uBz, platY, gbB, mfB, bIdx);
          const vMOA = bldgMidV(bAx, bAz, platY, gbA, mfA, bIdx);
          const vMOB = bldgMidV(bBx, bBz, platY, gbB, mfB, bIdx);
          wallBatch.pushOrientedQuad(vTA, vTB, vMIB, vMIA, cnx, 0.08, cnz, COL_WALL_B, 0.06, 0.06, 0.30, 0.30);
          wallBatch.pushOrientedQuad(vMIA, vMIB, vMOB, vMOA, 0, 1, 0, COL_PLANTER, 0.28, 0.28, 0.06, 0.06);
          wallBatch.pushOrientedQuad(vMOA, vMOB, bldgToeV(ltBx, ltBz, gbB, -3.2, bIdx), bldgToeV(ltAx, ltAz, gbA, -3.2, bIdx), cnx, 0.12, cnz, COL_WALL_LOW, 0.08, 0.08, 0.34, 0.34);
        } else {
          wallBatch.pushOrientedQuad(
            bldgTopV(bayA.o1x, bayA.o1z, platY, 0, bIdx),
            bldgTopV(bayB.o0x, bayB.o0z, platY, 0, bIdx),
            bldgToeV(ctBx, ctBz, gtB, -3.0, bIdx),
            bldgToeV(ctAx, ctAz, gtA, -3.0, bIdx),
            cnx, 0.10, cnz, COL_WALL_B, 0.06, 0.06, 0.32, 0.32
          );
        }

        // Chamfered corner parapet & coping joining bayA and bayB seamlessly
        const cParH = cAvgD >= 3.2 ? 0.72 : 0.24;
        const parT = 0.32;
        const piAx = bayA.o1x - bayA.onx * parT, piAz = bayA.o1z - bayA.onz * parT;
        const piBx = bayB.o0x - bayB.onx * parT, piBz = bayB.o0z - bayB.onz * parT;
        const poAx = bayA.o1x + bayA.onx * 0.06, poAz = bayA.o1z + bayA.onz * 0.06;
        const poBx = bayB.o0x + bayB.onx * 0.06, poBz = bayB.o0z + bayB.onz * 0.06;
        trimBatch.pushOrientedQuad(
          bldgTopV(poAx, poAz, platY, -0.05, bIdx),
          bldgTopV(poBx, poBz, platY, -0.05, bIdx),
          bldgTopV(poBx, poBz, platY, cParH, bIdx),
          bldgTopV(poAx, poAz, platY, cParH, bIdx),
          cnx, 0, cnz, COL_PARAPET, 0.06, 0.06, 0, 0
        );
        trimBatch.pushOrientedQuad(
          bldgTopV(piAx, piAz, platY, 0, bIdx),
          bldgTopV(piBx, piBz, platY, 0, bIdx),
          bldgTopV(piBx, piBz, platY, cParH, bIdx),
          bldgTopV(piAx, piAz, platY, cParH, bIdx),
          -cnx, 0, -cnz, COL_PARAPET, 0.24, 0.24, 0.02, 0.02
        );
        trimBatch.pushOrientedQuad(
          bldgTopV(piAx, piAz, platY, cParH, bIdx),
          bldgTopV(piBx, piBz, platY, cParH, bIdx),
          bldgTopV(poBx, poBz, platY, cParH, bIdx),
          bldgTopV(poAx, poAz, platY, cParH, bIdx),
          0, 1, 0, COL_COPING, 0, 0, 0, 0
        );
      }
    }

    if (anyEdgeBuilt) {
      stats.terracedBuildings++;
      if (builtMultiTier) stats.multiTierBuildings++;
    }
  }
}

// ---------------- Steep Downhill Road Retaining Walls ----------------

function buildRoadRetainingWalls(roadsData, campusOutline, sampleRaw, obs, isOverpassSpan, macroBatch, detailBatch, stats) {
  // Campus bounding box from campusOutline
  let xMin = -680, xMax = 760, zMin = -950, zMax = 900;
  if (campusOutline?.length) {
    let a = Infinity, b = -Infinity, c = Infinity, d = -Infinity;
    for (const ln of campusOutline) {
      for (const p of ln) {
        const px = p[0], pz = p.length >= 3 ? p[2] : p[1];
        if (px < a) a = px; if (px > b) b = px;
        if (pz < c) c = pz; if (pz > d) d = pz;
      }
    }
    if (a < b) { xMin = a - 30; xMax = b + 30; zMin = c - 30; zMax = d + 30; }
  }
  const inCampus = (x, z) => x >= xMin && x <= xMax && z >= zMin && z <= zMax;

  for (const tier of ['campus', 'service']) {
    const spec = ROAD_TIERS[tier];
    const halfW = spec.width * 0.5;
    const edgeOff = halfW + spec.edgeExtra + 0.08;
    const roadY = spec.y;

    for (const rawLine of roadsData?.[tier] || []) {
      if (!rawLine || rawLine.length < 2 || isOverpassSpan?.(tier, rawLine)) continue;
      const selfLineId = obs.getLineId(rawLine);
      // Densify uniformly every ~4.5m so wall segments & tapered ends follow curves cleanly
      const pts = [rawLine[0]];
      for (let i = 1; i < rawLine.length; i++) {
        const a = rawLine[i - 1], b = rawLine[i];
        const L = Math.hypot(b[0] - a[0], b[1] - a[1]);
        const n = Math.max(1, Math.ceil(L / 4.5));
        for (let k = 1; k <= n; k++) {
          pts.push([a[0] + ((b[0] - a[0]) * k) / n, a[1] + ((b[1] - a[1]) * k) / n]);
        }
      }
      if (pts.length < 3) continue;

      // Evaluate both sides (-1 and +1) independently; build wall ONLY on downhill side!
      for (const side of [-1, 1]) {
        const samples = [];
        for (let i = 0; i < pts.length; i++) {
          const p = pts[i];
          const prev = pts[Math.max(0, i - 1)];
          const next = pts[Math.min(pts.length - 1, i + 1)];
          const tx = next[0] - prev[0], tz = next[1] - prev[1];
          const tl = Math.hypot(tx, tz) || 1;
          const nx = (-tz / tl) * side, nz = (tx / tl) * side;
          const ex = p[0] + nx * edgeOff, ez = p[1] + nz * edgeOff;
          const outX = p[0] + nx * (edgeOff + 4.5), outZ = p[1] + nz * (edgeOff + 4.5);
          const farX = p[0] + nx * (edgeOff + 7.2), farZ = p[1] + nz * (edgeOff + 7.2);
          const hEdge = sampleRaw(ex, ez);
          const hOut = sampleRaw(outX, outZ);
          const hFar = sampleRaw(farX, farZ);
          const drop = (hEdge + roadY) - hOut;
          const dropFar = (hEdge + roadY) - hFar;

          const valid =
            inCampus(ex, ez) &&
            drop >= 1.35 &&
            (drop >= 1.95 || dropFar >= 3.55) &&
            obs.clearanceForRoadWall(ex + nx * 0.9, ez + nz * 0.9, selfLineId);

          samples.push({ ex, ez, nx, nz, hEdge, hOut: Math.min(hOut, hFar + 1.0), drop: Math.max(drop, dropFar * 0.78), valid });
        }

        // Extract continuous runs of valid downhill segments (at least 2 segments ~9m long)
        let runStart = -1;
        for (let i = 0; i <= samples.length; i++) {
          const ok = i < samples.length && samples[i].valid;
          if (ok && runStart < 0) runStart = i;
          if ((!ok || i === samples.length) && runStart >= 0) {
            const runEnd = i - 1;
            if (runEnd - runStart >= 2) {
              emitRoadWallRun(samples, runStart, runEnd, roadY, macroBatch, detailBatch, sampleRaw, stats);
            }
            runStart = -1;
          }
        }
      }
    }
  }
}

function emitRoadWallRun(samples, i0, i1, roadY, macroBatch, detailBatch, sampleRaw, stats) {
  let maxDrop = 0;
  let runLen = 0;
  for (let i = i0; i <= i1; i++) {
    if (samples[i].drop > maxDrop) maxDrop = samples[i].drop;
    if (i > i0) runLen += Math.hypot(samples[i].ex - samples[i - 1].ex, samples[i].ez - samples[i - 1].ez);
  }
  if (runLen < 7.0) return;

  const isMajor = maxDrop >= 5.0;
  const wallBatch = isMajor ? macroBatch : detailBatch;
  const trimBatch = detailBatch;
  const parW = 0.28;
  const parHMax = 0.68;

  for (let i = i0; i < i1; i++) {
    const a = samples[i], b = samples[i + 1];
    const segLen = Math.hypot(b.ex - a.ex, b.ez - a.ez);
    if (segLen < 0.4) continue;

    // Smoothly taper parapet height to 0 at run ends so walls tuck organically into the slope
    const taperA = i === i0 ? 0.15 : 1.0;
    const taperB = i + 1 === i1 ? 0.15 : 1.0;
    const parHA = parHMax * taperA;
    const parHB = parHMax * taperB;

    const avgD = (a.drop + b.drop) * 0.5;
    const batter = Math.min(0.65, avgD * 0.09);
    const aOutX = a.ex + a.nx * parW, aOutZ = a.ez + a.nz * parW;
    const bOutX = b.ex + b.nx * parW, bOutZ = b.ez + b.nz * parW;
    const aToeX = aOutX + a.nx * batter, aToeZ = aOutZ + a.nz * batter;
    const bToeX = bOutX + b.nx * batter, bToeZ = bOutZ + b.nz * batter;
    const gaToe = sampleRaw(aToeX, aToeZ);
    const gbToe = sampleRaw(bToeX, bToeZ);
    const col = (i & 1) ? COL_WALL_A : COL_WALL_B;

    // 1. Main battered stone retaining face plunging below downhill slope
    const vTopA = roadV(aOutX, aOutZ, a.hEdge, roadY);
    const vTopB = roadV(bOutX, bOutZ, b.hEdge, roadY);
    const vToeA = roadV(aToeX, aToeZ, Math.min(a.hOut, gaToe), -2.4);
    const vToeB = roadV(bToeX, bToeZ, Math.min(b.hOut, gbToe), -2.4);
    const mnx = (a.nx + b.nx) * 0.5, mnz = (a.nz + b.nz) * 0.5;
    wallBatch.pushOrientedQuad(vTopA, vTopB, vToeB, vToeA, mnx, 0.10, mnz, col, 0.08, 0.08, 0.34, 0.34);

    // 2. Stepped lower toe berm on tall road cliffs (>= 5.6m drop)
    if (avgD >= 5.6) {
      const midA = (a.hEdge + roadY + a.hOut) * 0.5;
      const midB = (b.hEdge + roadY + b.hOut) * 0.5;
      const sOut = 1.65;
      const sa0x = aOutX + a.nx * (batter * 0.5), sa0z = aOutZ + a.nz * (batter * 0.5);
      const sb0x = bOutX + b.nx * (batter * 0.5), sb0z = bOutZ + b.nz * (batter * 0.5);
      const sa1x = sa0x + a.nx * sOut, sa1z = sa0z + a.nz * sOut;
      const sb1x = sb0x + b.nx * sOut, sb1z = sb0z + b.nz * sOut;
      const gsa = sampleRaw(sa1x, sa1z), gsb = sampleRaw(sb1x, sb1z);
      const vB0A = roadV(sa0x, sa0z, midA, 0);
      const vB0B = roadV(sb0x, sb0z, midB, 0);
      const vB1A = roadV(sa1x, sa1z, midA, 0);
      const vB1B = roadV(sb1x, sb1z, midB, 0);
      wallBatch.pushOrientedQuad(vB0A, vB0B, vB1B, vB1A, 0, 1, 0, COL_PLANTER, 0.24, 0.24, 0.05, 0.05);
      wallBatch.pushOrientedQuad(
        vB1A,
        vB1B,
        roadV(sb1x + b.nx * 0.45, sb1z + b.nz * 0.45, gsb, -2.6),
        roadV(sa1x + a.nx * 0.45, sa1z + a.nz * 0.45, gsa, -2.6),
        mnx, 0.14, mnz, COL_WALL_LOW, 0.08, 0.08, 0.34, 0.34
      );
    }

    // 3. Roadside low safety parapet & pale stone coping cap (Detail LOD)
    const vInBotA = roadV(a.ex, a.ez, a.hEdge, roadY - 0.04);
    const vInBotB = roadV(b.ex, b.ez, b.hEdge, roadY - 0.04);
    const vInTopA = roadV(a.ex, a.ez, a.hEdge, roadY + parHA);
    const vInTopB = roadV(b.ex, b.ez, b.hEdge, roadY + parHB);
    const vOutTopA = roadV(aOutX, aOutZ, a.hEdge, roadY + parHA);
    const vOutTopB = roadV(bOutX, bOutZ, b.hEdge, roadY + parHB);

    trimBatch.pushOrientedQuad(vTopA, vTopB, vOutTopB, vOutTopA, mnx, 0, mnz, COL_PARAPET, 0.05, 0.05, 0, 0);
    trimBatch.pushOrientedQuad(vInBotA, vInBotB, vInTopB, vInTopA, -mnx, 0, -mnz, COL_PARAPET, 0.22, 0.22, 0.02, 0.02);
    trimBatch.pushOrientedQuad(vInTopA, vInTopB, vOutTopB, vOutTopA, 0, 1, 0, COL_COPING, 0, 0, 0, 0);
  }

  stats.roadWallRuns++;
  stats.roadWallMeters += runLen;
}

// ---------------- Public Entry Point ----------------

export function buildRetainingWallBuffers({ roadsData, campusBuildings, campusOutline, sampleRaw, isOverpassSpan }) {
  const macroBatch = new RetainingBatch();
  const detailBatch = new RetainingBatch();
  const stats = {
    terracedBuildings: 0,
    multiTierBuildings: 0,
    roadWallRuns: 0,
    roadWallMeters: 0,
  };

  const obs = buildSpatialObstacleIndex(roadsData, campusBuildings || [], isOverpassSpan);
  buildBuildingTerraces(campusBuildings || [], sampleRaw, obs, macroBatch, detailBatch, stats);
  buildRoadRetainingWalls(roadsData, campusOutline, sampleRaw, obs, isOverpassSpan, macroBatch, detailBatch, stats);

  const macro = macroBatch.finish();
  const detail = detailBatch.finish();
  const transfer = [];
  for (const part of [macro, detail]) {
    if (!part) continue;
    transfer.push(
      part.positions.buffer,
      part.normals.buffer,
      part.colors.buffer,
      part.localAo.buffer,
      part.yRef.buffer,
      part.yOff.buffer,
      part.owner.buffer,
      part.mix.buffer,
      part.indices.buffer
    );
  }

  stats.roadWallMeters = Math.round(stats.roadWallMeters);
  stats.macroTris = macro ? macro.indices.length / 3 : 0;
  stats.detailTris = detail ? detail.indices.length / 3 : 0;
  return { macro, detail, transfer, stats };
}
