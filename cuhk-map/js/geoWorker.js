import { prepareBands } from './openingBands.js';
import { bakeGroundAoField } from './aoField.js';
import { computeTerrainSurface } from './terrainSurface.js';
import { gradeWater } from './waterGrid.js';
import { gradeSportsTerraces } from './sportsGrid.js';
import { trimYiaApproaches } from './yiaBridge.js';
import { buildGroundRoadBuffers } from './roadGeometry.js';
import { buildRetainingWallBuffers } from './retainingWalls.js';
/**
 * Off-main-thread Web Worker for CUHK 3D Campus Map heavy geometry construction:
 *  Stage 1: gradeRoadCorridors (16m) -> upsampleTerrain (5m) -> benchRoadCarriageways -> Terrain buffers
 *  Stage 2: Ground road layer buffers (Edge, Deck, Markings across all 6 tiers + CampusBoundary)
 *
 * Zero Three.js dependency — pure typed arrays transferred back zero-copy via Transferables.
 */

function clamp(v, lo, hi) {
  return v < lo ? lo : v > hi ? hi : v;
}

function srgbToLinear(c) {
  return c <= 0.04045 ? c / 12.92 : Math.pow((c + 0.055) / 1.055, 2.4);
}

function hexToLinearRGB(hex) {
  const n = parseInt(hex.slice(1), 16);
  return [
    srgbToLinear(((n >> 16) & 255) / 255),
    srgbToLinear(((n >> 8) & 255) / 255),
    srgbToLinear((n & 255) / 255),
  ];
}

// IEEE-754 float32 -> float16 matching THREE.DataUtils.toHalfFloat
const _f32 = new Float32Array(1);
const _u32 = new Uint32Array(_f32.buffer);
function floatToHalf(val) {
  _f32[0] = val;
  const x = _u32[0];
  let bits = (x >> 16) & 0x8000;
  let m = (x >> 12) & 0x07ff;
  const e = (x >> 23) & 0xff;
  if (e < 103) return bits;
  if (e > 142) {
    bits |= 0x7c00;
    bits |= ((e === 255) ? 0 : 1) && (x & 0x007fffff);
    return bits;
  }
  if (e < 113) {
    m |= 0x0800;
    bits |= (m >> (114 - e)) + ((m >> (113 - e)) & 1);
    return bits;
  }
  bits |= ((e - 112) << 10) | (m >> 1);
  bits += m & 1;
  return bits;
}

function isOverpassSpan(tier, line) {
  if (!line || line.length < 2) return false;
  const a = line[0];
  const b = line[line.length - 1];
  const near = (p, tx, tz, tol = 6.0) => Math.hypot(p[0] - tx, p[1] - tz) <= tol;
  const ends = (x1, z1, x2, z2) =>
    (near(a, x1, z1) && near(b, x2, z2)) || (near(b, x1, z1) && near(a, x2, z2));
  if (tier === 'campus') {
    if (ends(610.9, -6.2, 724.9, -22.1)) return 'east';
  }
  if (tier === 'service') {
    if (ends(449.1, 415.9, 494.7, 517.8)) return 'yia';
  }
  if (tier === 'footpath') {
    if (ends(611.3, -1.1, 728.0, -19.1)) return 'east';
    if (ends(492.9, 502.0, 460.9, 426.3)) return 'yia';
  }
  return false;
}

function densifyLine(line, maxStep) {
  if (!line || line.length < 2) return line || [];
  const out = [line[0]];
  for (let i = 1; i < line.length; i++) {
    const a = line[i - 1], b = line[i];
    const dx = b[0] - a[0], dz = b[1] - a[1];
    const len = Math.hypot(dx, dz);
    if (len > maxStep) {
      const n = Math.ceil(len / maxStep);
      for (let k = 1; k < n; k++) {
        const t = k / n;
        out.push([a[0] + dx * t, a[1] + dz * t]);
      }
    }
    out.push(b);
  }
  return out;
}

function makeSampler(data) {
  const { cols, rows, step, xMin, zMin, heights, scale } = data;
  const maxC = cols - 2, maxR = rows - 2;
  const invStep = 1.0 / step;
  return function sampleRaw(x, z) {
    const fc = (x - xMin) * invStep;
    const fr = (z - zMin) * invStep;
    const c0 = fc < 0 ? 0 : fc > maxC ? maxC : fc | 0;
    const r0 = fr < 0 ? 0 : fr > maxR ? maxR : fr | 0;
    let u = fc - c0; u = u < 0 ? 0 : u > 1 ? 1 : u;
    let v = fr - r0; v = v < 0 ? 0 : v > 1 ? 1 : v;
    const idx = r0 * cols + c0;
    const h00 = heights[idx] * scale;
    const h10 = heights[idx + 1] * scale;
    const h01 = heights[idx + cols] * scale;
    const h11 = heights[idx + cols + 1] * scale;
    if (u + v <= 1.0) return h00 + u * (h10 - h00) + v * (h01 - h00);
    return h11 + (1.0 - u) * (h01 - h11) + (1.0 - v) * (h10 - h11);
  };
}

function gradeRoadCorridors(data, roads, radiusMeters = 16.0, maxDeltaM = 4.0) {
  const { cols, rows, xMin, zMin, step, scale } = data;
  const heights = Float32Array.from(data.heights);
  const rNorth = clamp(Math.round((-40 - zMin) / step), 0, rows - 1);
  const rSouth = clamp(Math.round((20 - zMin) / step), 0, rows - 1);
  const cMin = Math.max(0, Math.round((638 - xMin) / step));
  const cMax = Math.min(cols - 1, Math.round((704 - xMin) / step));
  if (rSouth > rNorth) {
    for (let c = cMin; c <= cMax; c++) {
      const hN = heights[rNorth * cols + c];
      const hS = heights[rSouth * cols + c];
      for (let r = rNorth + 1; r < rSouth; r++) {
        const interp = hN + (hS - hN) * ((r - rNorth) / (rSouth - rNorth));
        const idx = r * cols + c;
        if (heights[idx] > interp) heights[idx] = interp;
      }
    }
  }
  // Clear LiDAR bridge-deck hump over the East Rail cutting beneath the YIA overpass
  {
    const rawSample = makeSampler({ ...data, heights });
    const ax = 503.0, az = 436.0, bx = 444.0, bz = 491.0;
    const vx = bx - ax, vz = bz - az;
    const len = Math.hypot(vx, vz);
    const ux = vx / len, uz = vz / len;
    const nx = -uz, nz = ux;
    const hA = rawSample(ax, az) / scale;
    const hB = rawSample(bx, bz) / scale;
    const r0 = Math.max(0, Math.floor((425 - zMin) / step));
    const r1 = Math.min(rows - 1, Math.ceil((505 - zMin) / step));
    const c0 = Math.max(0, Math.floor((435 - xMin) / step));
    const c1 = Math.min(cols - 1, Math.ceil((515 - xMin) / step));
    for (let r = r0; r <= r1; r++) {
      const z = zMin + r * step;
      for (let c = c0; c <= c1; c++) {
        const x = xMin + c * step;
        const dx = x - ax, dz = z - az;
        const s = dx * ux + dz * uz;
        const d = dx * nx + dz * nz;
        if (s > 0 && s < len && Math.abs(d) <= 8.5) {
          const interp = hA + (hB - hA) * (s / len);
          const idx = r * cols + c;
          if (heights[idx] > interp) heights[idx] = interp;
        }
      }
    }
  }
  const cleaned = { ...data, heights };
  const sampleRaw = makeSampler(cleaned);
  const radiusCells = radiusMeters / step;
  const radiusSq = radiusCells * radiusCells;
  const invRadSq = 1.0 / radiusSq;
  const invScale = 1.0 / scale;
  const sums = new Float64Array(heights.length);
  const weights = new Float64Array(heights.length);
  const influence = new Float32Array(heights.length);

  for (const tier of ['campus', 'highway', 'rail']) {
    for (const rawLine of roads[tier] || []) {
      if (isOverpassSpan(tier, rawLine)) continue;
      const line = densifyLine(rawLine, 5.0);
      for (let p = 0; p < line.length; p++) {
        const x = line[p][0], z = line[p][1];
        const cx = (x - xMin) / step, cz = (z - zMin) / step;
        const h = sampleRaw(x, z) * invScale;
        const r0 = Math.max(0, Math.ceil(cz - radiusCells));
        const r1 = Math.min(rows - 1, Math.floor(cz + radiusCells));
        const c0 = Math.max(0, Math.ceil(cx - radiusCells));
        const c1 = Math.min(cols - 1, Math.floor(cx + radiusCells));
        for (let r = r0; r <= r1; r++) {
          const dr2 = (r - cz) * (r - cz);
          const rowOff = r * cols;
          for (let c = c0; c <= c1; c++) {
            const d2 = (c - cx) * (c - cx) + dr2;
            if (d2 >= radiusSq) continue;
            const w = 1.0 - d2 * invRadSq;
            const i = rowOff + c;
            sums[i] += h * w;
            weights[i] += w;
            if (w > influence[i]) influence[i] = w;
          }
        }
      }
    }
  }

  const maxDeltaUnits = maxDeltaM * invScale;
  const display = new Float32Array(heights.length);
  for (let i = 0; i < heights.length; i++) {
    const h = heights[i];
    if (!weights[i] || h <= 0) {
      display[i] = h;
      continue;
    }
    const delta = (sums[i] / weights[i] - h) * influence[i];
    display[i] = Math.max(0, h + clamp(delta, -maxDeltaUnits, maxDeltaUnits));
  }
  return { ...data, heights: display };
}

function upsampleTerrain(data, factor = 2) {
  const { cols, rows, step, heights } = data;
  const f = Math.max(1, Math.round(factor));
  if (f === 1) return data;
  const newCols = (cols - 1) * f + 1;
  const newRows = (rows - 1) * f + 1;
  const newStep = step / f;
  const out = new Float32Array(newCols * newRows);

  const getH = (c, r) => {
    const cc = c < 0 ? 0 : c >= cols ? cols - 1 : c;
    const rr = r < 0 ? 0 : r >= rows ? rows - 1 : r;
    return heights[rr * cols + cc];
  };
  const cr = (p0, p1, p2, p3, t) => {
    const t2 = t * t, t3 = t2 * t;
    return 0.5 * (2 * p1 + (-p0 + p2) * t + (2 * p0 - 5 * p1 + 4 * p2 - p3) * t2 + (-p0 + 3 * p1 - 3 * p2 + p3) * t3);
  };

  for (let nr = 0; nr < newRows; nr++) {
    const r0 = Math.min(rows - 2, (nr / f) | 0);
    const rv = (nr - r0 * f) / f;
    const isOrigRow = nr % f === 0;
    const origR = Math.min(rows - 1, (nr / f) | 0);
    const rowOff = nr * newCols;

    for (let nc = 0; nc < newCols; nc++) {
      if (isOrigRow && nc % f === 0) {
        out[rowOff + nc] = heights[origR * cols + Math.min(cols - 1, (nc / f) | 0)];
        continue;
      }
      const c0 = Math.min(cols - 2, (nc / f) | 0);
      const cu = (nc - c0 * f) / f;

      const rv0 = cr(getH(c0 - 1, r0 - 1), getH(c0, r0 - 1), getH(c0 + 1, r0 - 1), getH(c0 + 2, r0 - 1), cu);
      const rv1 = cr(getH(c0 - 1, r0),     getH(c0, r0),     getH(c0 + 1, r0),     getH(c0 + 2, r0),     cu);
      const rv2 = cr(getH(c0 - 1, r0 + 1), getH(c0, r0 + 1), getH(c0 + 1, r0 + 1), getH(c0 + 2, r0 + 1), cu);
      const rv3 = cr(getH(c0 - 1, r0 + 2), getH(c0, r0 + 2), getH(c0 + 1, r0 + 2), getH(c0 + 2, r0 + 2), cu);
      let val = cr(rv0, rv1, rv2, rv3, rv);

      const h00 = getH(c0, r0), h10 = getH(c0 + 1, r0);
      const h01 = getH(c0, r0 + 1), h11 = getH(c0 + 1, r0 + 1);
      const lo = Math.min(h00, h10, h01, h11);
      const hi = Math.max(h00, h10, h01, h11);
      if (val < lo) val = lo;
      else if (val > hi) val = hi;

      if (hi <= 0) {
        if (val > 0) val = 0;
      } else if (lo <= 0) {
        const bilin = (h00 * (1 - cu) + h10 * cu) * (1 - rv) + (h01 * (1 - cu) + h11 * cu) * rv;
        if (bilin <= 0.01 && val > 0) val = 0;
      }
      out[rowOff + nc] = val;
    }
  }
  return { ...data, cols: newCols, rows: newRows, step: newStep, heights: out };
}

function benchRoadCarriageways(terrain5m, raw10m, roadsData, buildings) {
  if (!roadsData) return terrain5m;
  const { cols, rows, step, xMin, zMin, heights, scale } = terrain5m;
  const s5 = makeSampler(terrain5m);
  const sRaw = makeSampler(raw10m || terrain5m);

  const TIER_CFG = {
    highway: { shelf: 8.0, outer: 14.5, prio: 4.0, maxSlope: 0.16 },
    campus:  { shelf: 5.8, outer: 12.0, prio: 3.0, maxSlope: 0.21 },
    rail:    { shelf: 4.5, outer: 10.0, prio: 2.5, maxSlope: 0.12 },
    service: { shelf: 4.5, outer: 9.5,  prio: 1.8, maxSlope: 0.23 },
  };

  const nodeMap = new Map();
  const nodeX = [], nodeZ = [], nodeH0 = [], nodeConf = [], nodePrio = [], nodeAdj = [];
  const edges = [];
  const lineEntries = [];

  function getNode(x, z, prio) {
    const key = Math.round(x * 2) * 100000 + Math.round(z * 2);
    let nid = nodeMap.get(key);
    if (nid !== undefined) {
      if (prio > nodePrio[nid]) nodePrio[nid] = prio;
      return nid;
    }
    nid = nodeX.length;
    nodeMap.set(key, nid);
    nodeX.push(x);
    nodeZ.push(z);
    nodeH0.push(s5(x, z));
    const gx = (sRaw(x + 6.0, z) - sRaw(x - 6.0, z)) / 12.0;
    const gz = (sRaw(x, z + 6.0) - sRaw(x, z - 6.0)) / 12.0;
    const excess = Math.max(0, Math.hypot(gx, gz) - 0.18) / 0.18;
    nodeConf.push(Math.max(0.015, 1.0 / (1.0 + Math.pow(excess, 2.6))));
    nodePrio.push(prio);
    nodeAdj.push([]);
    return nid;
  }

  for (const tier of ['highway', 'campus', 'rail', 'service']) {
    const cfg = TIER_CFG[tier];
    for (const rawLine of roadsData[tier] || []) {
      if (rawLine.length < 2 || isOverpassSpan(tier, rawLine)) continue;
      const line = densifyLine(rawLine, 5.0);
      const ids = new Int32Array(line.length);
      for (let i = 0; i < line.length; i++) ids[i] = getNode(line[i][0], line[i][1], cfg.prio);
      lineEntries.push({ cfg, line, ids });
      for (let i = 0; i < ids.length - 1; i++) {
        const a = ids[i], b = ids[i + 1];
        if (a === b) continue;
        const dist = Math.hypot(nodeX[a] - nodeX[b], nodeZ[a] - nodeZ[b]);
        if (dist < 0.05) continue;
        nodeAdj[a].push(b, dist);
        nodeAdj[b].push(a, dist);
        edges.push(a, b, dist, cfg.maxSlope);
      }
    }
  }

  const nNodes = nodeX.length;
  const sh = Float32Array.from(nodeH0);
  const nEdges = edges.length >> 2;

  for (let it = 0; it < 55; it++) {
    const fwd = (it & 1) === 0;
    for (let k = 0; k < nNodes; k++) {
      const i = fwd ? k : nNodes - 1 - k;
      const adj = nodeAdj[i];
      const deg2 = adj.length;
      if (deg2 === 0) continue;
      let wSum = 0, hSum = 0;
      for (let j = 0; j < deg2; j += 2) {
        const w = 1.0 / Math.max(0.5, adj[j + 1]);
        wSum += w;
        hSum += w * sh[adj[j]];
      }
      const avg = hSum / wSum;
      const anchor = Math.min(0.35, 0.08 * ((deg2 * 0.5) / wSum)) * nodeConf[i];
      sh[i] = (1.0 - anchor) * avg + anchor * nodeH0[i];
    }
    for (let k = 0; k < nEdges; k++) {
      const eOff = (fwd ? k : nEdges - 1 - k) << 2;
      const a = edges[eOff], b = edges[eOff + 1];
      const dh = sh[b] - sh[a];
      const lim = Math.max(0.05, edges[eOff + 2] * edges[eOff + 3]);
      if (dh > lim || dh < -lim) {
        const excess = dh - (dh > 0 ? lim : -lim);
        const wa = nodeConf[a] * nodePrio[a];
        const wb = nodeConf[b] * nodePrio[b];
        const inv = 0.85 / (wa + wb + 1e-6);
        sh[a] += excess * wb * inv;
        sh[b] -= excess * wa * inv;
      }
    }
  }

  const cellCount = cols * rows;
  const roofCap = new Float32Array(cellCount);
  roofCap.fill(1e9);
  const invScale = 1.0 / scale;
  const invStep = 1.0 / step;
  for (let bi = 0; bi < buildings.length; bi++) {
    const b = buildings[bi];
    const o = b.o;
    if (!o || o.length < 3) continue;
    let minX = Infinity, maxX = -Infinity, minZ = Infinity, maxZ = -Infinity;
    for (let i = 0; i < o.length; i++) {
      const px = o[i][0], pz = o[i][1];
      if (px < minX) minX = px;
      if (px > maxX) maxX = px;
      if (pz < minZ) minZ = pz;
      if (pz > maxZ) maxZ = pz;
    }
    const c0 = Math.max(0, Math.floor((minX - xMin) * invStep));
    const c1 = Math.min(cols - 1, Math.ceil((maxX - xMin) * invStep));
    const r0 = Math.max(0, Math.floor((minZ - zMin) * invStep));
    const r1 = Math.min(rows - 1, Math.ceil((maxZ - zMin) * invStep));
    const capU = (b.topY - 2.0) * invScale;
    for (let r = r0; r <= r1; r++) {
      const rowOff = r * cols;
      for (let c = c0; c <= c1; c++) {
        if (capU < roofCap[rowOff + c]) roofCap[rowOff + c] = capU;
      }
    }
  }

  const targetSum = new Float64Array(cellCount);
  const weightSum = new Float64Array(cellCount);
  const blendMax = new Float32Array(cellCount);

  for (let li = 0; li < lineEntries.length; li++) {
    const { cfg, line, ids } = lineEntries[li];
    const { shelf, outer, prio } = cfg;
    const outerSq = outer * outer;
    const invSpan = 1.0 / (outer - shelf);
    for (let k = 0; k < line.length - 1; k++) {
      const ax = line[k][0], az = line[k][1];
      const bx = line[k + 1][0], bz = line[k + 1][1];
      const ha = sh[ids[k]], hb = sh[ids[k + 1]];
      const dx = bx - ax, dz = bz - az;
      const l2 = dx * dx + dz * dz;
      if (l2 < 1e-6) continue;
      const invL2 = 1.0 / l2;
      const minX = ax < bx ? ax : bx, maxX = ax > bx ? ax : bx;
      const minZ = az < bz ? az : bz, maxZ = az > bz ? az : bz;
      const c0 = Math.max(0, Math.floor((minX - outer - xMin) * invStep));
      const c1 = Math.min(cols - 1, Math.ceil((maxX + outer - xMin) * invStep));
      const r0 = Math.max(0, Math.floor((minZ - outer - zMin) * invStep));
      const r1 = Math.min(rows - 1, Math.ceil((maxZ + outer - zMin) * invStep));
      for (let r = r0; r <= r1; r++) {
        const gz = zMin + r * step;
        const rowOff = r * cols;
        const gzA = gz - az;
        for (let c = c0; c <= c1; c++) {
          const gx = xMin + c * step;
          let t = ((gx - ax) * dx + gzA * dz) * invL2;
          if (t < 0) t = 0;
          else if (t > 1) t = 1;
          const rx = gx - (ax + t * dx);
          const rz = gz - (az + t * dz);
          const d2 = rx * rx + rz * rz;
          if (d2 >= outerSq) continue;
          const d = Math.sqrt(d2);
          let bw;
          if (d <= shelf) {
            bw = 1.0;
          } else {
            const u = (d - shelf) * invSpan;
            bw = 1.0 - u * u * (3.0 - 2.0 * u);
          }
          const dAdj = d + 0.7;
          const pw = (prio * bw) / (dAdj * dAdj * dAdj);
          const idx = rowOff + c;
          targetSum[idx] += (ha + t * (hb - ha)) * invScale * pw;
          weightSum[idx] += pw;
          if (bw > blendMax[idx]) blendMax[idx] = bw;
        }
      }
    }
  }

  const out = new Float32Array(heights);
  for (let i = 0; i < cellCount; i++) {
    const orig = heights[i];
    if (orig <= 0 || weightSum[i] <= 0) continue;
    const tgt = targetSum[i] / weightSum[i];
    const bw = blendMax[i];
    const capU = (4.0 + 16.0 * bw) * invScale;
    const delta = clamp((tgt - orig) * bw, -capU, capU);
    let newH = Math.max(0, orig + delta);
    if (newH > orig && roofCap[i] < 1e8) {
      newH = Math.min(newH, Math.max(orig, roofCap[i]));
    }
    out[i] = newH;
  }
  trimYiaApproaches(terrain5m, out);
  return { ...terrain5m, heights: out };
}

function buildTerrainBuffers(terrainData, contourSrc, campusBuildings, roads, basins) {
  const { cols, rows, step, xMin, zMin, heights, scale } = terrainData;
  const count = cols * rows;
  const positions = new Float32Array(count * 3);
  const baseY = new Float32Array(count);
  const normals = new Float32Array(count * 3);
  const indices = new Uint32Array((cols - 1) * (rows - 1) * 6);

  // 1. Positions & baseY
  let p = 0;
  for (let r = 0; r < rows; r++) {
    const z = zMin + r * step;
    const rowOff = r * cols;
    for (let c = 0; c < cols; c++) {
      const idx = rowOff + c;
      const h = heights[idx] * scale;
      baseY[idx] = h;
      positions[p++] = xMin + c * step;
      positions[p++] = h;
      positions[p++] = z;
    }
  }

  // 2. Indices matching PlaneGeometry triangulation
  let ip = 0;
  for (let r = 0; r < rows - 1; r++) {
    const r0 = r * cols, r1 = (r + 1) * cols;
    for (let c = 0; c < cols - 1; c++) {
      const a = r0 + c, b = r1 + c, cc = r1 + c + 1, d = r0 + c + 1;
      indices[ip++] = a; indices[ip++] = b; indices[ip++] = d;
      indices[ip++] = b; indices[ip++] = cc; indices[ip++] = d;
    }
  }

  // 3. Fast grid normals
  for (let r = 0; r < rows; r++) {
    const rU = r > 0 ? r - 1 : 0;
    const rD = r < rows - 1 ? r + 1 : rows - 1;
    const dzSpan = (rD - rU) * step;
    const rowOff = r * cols;
    for (let c = 0; c < cols; c++) {
      const cL = c > 0 ? c - 1 : 0;
      const cR = c < cols - 1 ? c + 1 : cols - 1;
      const dxSpan = (cR - cL) * step;
      const idx = rowOff + c;

      const dHdx = (baseY[rowOff + cR] - baseY[rowOff + cL]) / dxSpan;
      const dHdz = (baseY[rD * cols + c] - baseY[rU * cols + c]) / dzSpan;
      const nx = -dHdx, ny = 1.0, nz = -dHdz;
      const invLen = 1.0 / Math.hypot(nx, ny, nz);
      const n3 = idx * 3;
      normals[n3] = nx * invLen;
      normals[n3 + 1] = ny * invLen;
      normals[n3 + 2] = nz * invLen;
    }
  }

  // 4. Multi-scale natural terrain surface colors + packed surface transition masks
  const { colors, surfaceInfo } = computeTerrainSurface({
    terrainData,
    baseY,
    normals,
    campusBuildings,
    roads,
    basins,
    isOverpassSpan,
  });

  // 5. HalfFloat RedFormat height texture for bicubic contour shader
  const srcH = contourSrc.heights;
  const srcScale = contourSrc.scale;
  const heightTexHalf = new Uint16Array(srcH.length);
  for (let i = 0; i < srcH.length; i++) {
    heightTexHalf[i] = floatToHalf(srcH[i] * srcScale);
  }

  return { positions, normals, colors, surfaceInfo, indices, baseY, heightTexHalf };
}

// --- Ground road mesh builder (shared with roads.js fallback via roadGeometry.js) ---
function buildRoadBuffers(roadsData, campusOutline, displayGrid) {
  const sampleRaw = makeSampler(displayGrid);
  const grid = { xMin: displayGrid.xMin, zMin: displayGrid.zMin, step: displayGrid.step };
  return buildGroundRoadBuffers(roadsData, campusOutline, sampleRaw, grid, isOverpassSpan);
}

self.onmessage = (e) => {
  try {
    const { terrainData, roads, campusOutline, campusBuildings, basins, pitches, aoSize } = e.data;

    self.postMessage({ type: 'progress', pct: 44, text: '建立山坡地形…' });
    const t0 = performance.now();
    const graded10m = gradeRoadCorridors(terrainData, roads, 16.0, 4.0);
    const t1 = performance.now();
    const upsampled5m = upsampleTerrain(graded10m, 2);
    const t2 = performance.now();
    const displayGrid = benchRoadCarriageways(upsampled5m, terrainData, roads, campusBuildings);
    const t3 = performance.now();
    gradeWater(displayGrid, basins, roads);
    gradeSportsTerraces(displayGrid, pitches, roads, campusBuildings, basins);
    const waterEnd = performance.now();
    const terrainBufs = buildTerrainBuffers(displayGrid, graded10m, campusBuildings, roads, basins);
    if (e.data.approach) prepareBands(terrainBufs);
    const t4 = performance.now();
    const aoData = bakeGroundAoField({
      terrainData,
      displayGrid,
      roads,
      campusBuildings,
      isOverpassSpan,
      size: aoSize || 1024,
    });
    const tAo = performance.now();

    const gradedCopy = new Float32Array(graded10m.heights);
    const displayCopy = new Float32Array(displayGrid.heights);
    self.postMessage(
      {
        type: 'terrain',
        graded10m: { ...graded10m, heights: gradedCopy },
        displayGrid: { ...displayGrid, heights: displayCopy },
        terrainBufs,
        aoData,
        timings: {
          gradeMs: +(t1 - t0).toFixed(1),
          upsampleMs: +(t2 - t1).toFixed(1),
          benchMs: +(t3 - t2).toFixed(1),
          waterGradeMs: +(waterEnd - t3).toFixed(1),
          terrainBufMs: +(t4 - waterEnd).toFixed(1),
          aoBakeMs: +(tAo - t4).toFixed(1),
        },
      },
      [
        gradedCopy.buffer,
        displayCopy.buffer,
        terrainBufs.positions.buffer,
        terrainBufs.normals.buffer,
        terrainBufs.colors.buffer,
        terrainBufs.surfaceInfo.buffer,
        terrainBufs.indices.buffer,
        terrainBufs.baseY.buffer,
        terrainBufs.heightTexHalf.buffer,
        aoData.bytes.buffer,
      ]
    );

    self.postMessage({ type: 'progress', pct: 74, text: '連接道路與天橋…' });
    const t5 = performance.now();
    const roadRes = buildRoadBuffers(roads, campusOutline, displayGrid);
    if (e.data.approach) {
      for (const layer of Object.values(roadRes.layers)) {
        for (const part of Object.values(layer)) if (part) prepareBands(part);
      }
    }
    const t6 = performance.now();
    const terrRes = buildRetainingWallBuffers({
      roadsData: roads,
      campusBuildings,
      campusOutline,
      sampleRaw: makeSampler(displayGrid),
      isOverpassSpan,
    });
    const t7 = performance.now();
    const allTransfer = [...roadRes.transfer, ...terrRes.transfer];
    self.postMessage(
      {
        type: 'roads',
        layers: roadRes.layers,
        boundary: roadRes.boundary,
        crossings: roadRes.crossings,
        terraces: { macro: terrRes.macro, detail: terrRes.detail, stats: terrRes.stats },
        timings: {
          roadsBufMs: +(t6 - t5).toFixed(1),
          terracesBufMs: +(t7 - t6).toFixed(1),
        },
        roadStats: roadRes.stats,
      },
      allTransfer
    );
  } catch (err) {
    self.postMessage({ type: 'error', message: err?.message || String(err) });
  }
};
