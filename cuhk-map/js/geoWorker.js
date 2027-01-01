import { prepareBands } from './openingBands.js';
import { outsideMall } from './mallPaving.js';
import { gradeWater } from './waterGrid.js';
import { stairUV } from './stairUV.js';
import { drawEastApproach } from './eastBridge.js';
import { FKH_RADIUS, fkhLane, mainRoadEnds, drawLaneTaper } from './fkhLoop.js';
import { trimYiaApproaches, yiaContinuation } from './yiaBridge.js';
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

function buildTerrainBuffers(terrainData, contourSrc) {
  const { cols, rows, step, xMin, zMin, heights, scale, elevMax } = terrainData;
  const count = cols * rows;
  const positions = new Float32Array(count * 3);
  const baseY = new Float32Array(count);
  const normals = new Float32Array(count * 3);
  const colors = new Float32Array(count * 3);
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

  // 3. Fast grid normals + architectural elevation/slope colors (linear RGB)
  const cSea = hexToLinearRGB('#c2d3dc');
  const cCoast = hexToLinearRGB('#e4e4dc');
  const cMidHill = hexToLinearRGB('#d2ddd0');
  const cHighHill = hexToLinearRGB('#b4c7af');
  const cRidge = hexToLinearRGB('#9db597');
  const cSteepRock = hexToLinearRGB('#cfc9be');
  const ridgeSpan = Math.max(1, elevMax - 105);
  const twoStep = 2.0 * step;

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
      const nyUnit = ny * invLen;
      const n3 = idx * 3;
      normals[n3] = nx * invLen;
      normals[n3 + 1] = nyUnit;
      normals[n3 + 2] = nz * invLen;

      const h = baseY[idx];
      const slope = clamp(1.0 - nyUnit, 0, 1);
      let cr, cg, cb;
      if (h <= 0.15) {
        cr = cSea[0]; cg = cSea[1]; cb = cSea[2];
      } else if (h < 22) {
        const t = h / 22;
        cr = cCoast[0] + (cMidHill[0] - cCoast[0]) * t;
        cg = cCoast[1] + (cMidHill[1] - cCoast[1]) * t;
        cb = cCoast[2] + (cMidHill[2] - cCoast[2]) * t;
      } else if (h < 105) {
        const t = (h - 22) / 83;
        cr = cMidHill[0] + (cHighHill[0] - cMidHill[0]) * t;
        cg = cMidHill[1] + (cHighHill[1] - cMidHill[1]) * t;
        cb = cMidHill[2] + (cHighHill[2] - cMidHill[2]) * t;
      } else {
        const t = Math.min(1, (h - 105) / ridgeSpan);
        cr = cHighHill[0] + (cRidge[0] - cHighHill[0]) * t;
        cg = cHighHill[1] + (cRidge[1] - cHighHill[1]) * t;
        cb = cHighHill[2] + (cRidge[2] - cHighHill[2]) * t;
      }
      if (h > 1.0 && slope > 0.08) {
        const st = Math.min(0.42, (slope - 0.08) * 1.4);
        cr += (cSteepRock[0] - cr) * st;
        cg += (cSteepRock[1] - cg) * st;
        cb += (cSteepRock[2] - cb) * st;
      }
      colors[n3] = cr;
      colors[n3 + 1] = cg;
      colors[n3 + 2] = cb;
    }
  }

  // 4. HalfFloat RedFormat height texture for bicubic contour shader
  const srcH = contourSrc.heights;
  const srcScale = contourSrc.scale;
  const heightTexHalf = new Uint16Array(srcH.length);
  for (let i = 0; i < srcH.length; i++) {
    heightTexHalf[i] = floatToHalf(srcH[i] * srcScale);
  }

  return { positions, normals, colors, indices, baseY, heightTexHalf };
}

// --- Ground road mesh builder (mirrors roads.js + surface.js without Three.js) ---
const ROAD_TIERS = {
  footpath: { width: 2.2, y: 0.23 },
  steps:    { width: 2.4, y: 0.31 },
  service:  { width: 3.8, y: 0.39 },
  campus:   { width: 7.0, y: 0.47, dash: [4.8, 4.6, 0.42] },
  highway:  { width: 11.4, y: 0.57, dash: [6.5, 6, 0.52] },
  rail:     { width: 5.0, y: 0.67 },
};
const SHARP_COS = Math.cos((45 * Math.PI) / 180);

function splitOnTerrain(points, grid, emit, axis = 0) {
  if (axis === 3) {
    emit(points);
    return;
  }
  const step = grid.step;
  const origin = axis === 0 ? grid.xMin : axis === 1 ? grid.zMin : grid.xMin + grid.zMin;
  let min = Infinity, max = -Infinity;
  for (let i = 0; i < points.length; i++) {
    const p = points[i];
    const v = axis === 2 ? p[0] + p[1] : p[axis];
    if (v < min) min = v;
    if (v > max) max = v;
  }
  const first = Math.floor((min - origin) / step) + 1;
  let cut = origin + first * step;
  if (cut >= max - 1e-7) {
    splitOnTerrain(points, grid, emit, axis + 1);
    return;
  }
  for (; cut < max - 1e-7; cut += step) {
    if (cut <= min + 1e-7) continue;
    const low = [], high = [];
    let a = points[points.length - 1];
    let da = (axis === 2 ? a[0] + a[1] : a[axis]) - cut;
    for (let i = 0; i < points.length; i++) {
      const b = points[i];
      const db = (axis === 2 ? b[0] + b[1] : b[axis]) - cut;
      if (da * db < 0) {
        const t = da / (da - db);
        const p = [a[0] + t * (b[0] - a[0]), a[1] + t * (b[1] - a[1])];
        low.push(p);
        high.push(p);
      }
      if (db <= 0) low.push(b);
      if (db >= 0) high.push(b);
      a = b;
      da = db;
    }
    splitOnTerrain(low, grid, emit, axis + 1);
    points = high;
  }
  splitOnTerrain(points, grid, emit, axis + 1);
}

function shareCorners(vertices, indices) {
  const bits = new Uint32Array(vertices.buffer);
  const recent = new Int32Array(65536).fill(-1);
  const remap = new Uint32Array(vertices.length / 3);
  let end = 0;
  for (let i = 0; i < vertices.length; i += 3) {
    const key = (Math.imul(bits[i], 73856093) ^ Math.imul(bits[i + 2], 19349663)) >>> 16;
    const j = recent[key];
    if (j >= 0 && bits[i] === bits[j] && bits[i + 1] === bits[j + 1] && bits[i + 2] === bits[j + 2]) {
      remap[i / 3] = j / 3;
    } else {
      recent[key] = end;
      remap[i / 3] = end / 3;
      vertices[end++] = vertices[i];
      vertices[end++] = vertices[i + 1];
      vertices[end++] = vertices[i + 2];
    }
  }
  for (let i = 0; i < indices.length; i++) indices[i] = remap[indices[i]];
  return vertices.slice(0, end);
}

function makeRawSurface(sampleRaw, grid, onVertex, clip) {
  const positions = [], indices = [];
  function emit(poly) {
    const start = positions.length / 3;
    for (let i = 0; i < poly.length; i++) {
      const x = poly[i][0], z = poly[i][1];
      positions.push(x, sampleRaw(x, z), z);
      onVertex?.(x, z);
    }
    for (let i = 2; i < poly.length; i++) {
      indices.push(start, start + i - 1, start + i);
    }
  }
  const split = poly => splitOnTerrain(poly, grid, emit);
  const add = clip ? clip(split) : split;
  function quad(a, b, c, d) {
    const cross = (p, q, r) => (q[0] - p[0]) * (r[1] - p[1]) - (q[1] - p[1]) * (r[0] - p[0]);
    const sign = Math.sign(cross(a, b, c));
    if (sign && cross(b, c, d) * sign > 0 && cross(c, d, a) * sign > 0 && cross(d, a, b) * sign > 0) {
      add([a, b, c, d]);
    } else {
      add([a, b, d]);
      add([d, b, c]);
    }
  }
  function finish() {
    const verts = new Float32Array(positions);
    const idxArr = new Uint32Array(indices);
    const points = !onVertex && verts.length > 4096 ? shareCorners(verts, idxArr) : verts;
    return { positions: points, indices: idxArr };
  }
  return { add, quad, finish };
}

function splitSharpCorners(line) {
  const pts = [];
  for (let i = 0; i < line.length; i++) {
    if (!i || line[i][0] !== line[i - 1][0] || line[i][1] !== line[i - 1][1]) pts.push(line[i]);
  }
  if (pts.length < 3) return pts.length >= 2 ? [pts] : [];
  const chains = [];
  let start = 0;
  for (let i = 1; i < pts.length - 1; i++) {
    const dx1 = pts[i][0] - pts[i - 1][0], dz1 = pts[i][1] - pts[i - 1][1];
    const dx2 = pts[i + 1][0] - pts[i][0], dz2 = pts[i + 1][1] - pts[i][1];
    const l1 = Math.hypot(dx1, dz1), l2 = Math.hypot(dx2, dz2);
    if (l1 > 1e-6 && l2 > 1e-6 && (dx1 * dx2 + dz1 * dz2) / (l1 * l2) < SHARP_COS) {
      chains.push(pts.slice(start, i + 1));
      start = i;
    }
  }
  chains.push(pts.slice(start));
  return chains;
}

function computeMiterPerp(pts, i) {
  const n = pts.length, p = pts[i];
  let dx1 = 0, dz1 = 0, dx2 = 0, dz2 = 0;
  if (i > 0) {
    dx1 = p[0] - pts[i - 1][0]; dz1 = p[1] - pts[i - 1][1];
    const l1 = Math.hypot(dx1, dz1) || 1;
    dx1 /= l1; dz1 /= l1;
  }
  if (i < n - 1) {
    dx2 = pts[i + 1][0] - p[0]; dz2 = pts[i + 1][1] - p[1];
    const l2 = Math.hypot(dx2, dz2) || 1;
    dx2 /= l2; dz2 /= l2;
  }
  if (i === 0) return [-dz2, dx2];
  if (i === n - 1) return [-dz1, dx1];
  const n1x = -dz1, n1z = dx1;
  let mx = n1x - dz2, mz = n1z + dx2;
  const mlen = Math.hypot(mx, mz);
  if (mlen < 0.05) return [n1x, n1z];
  mx /= mlen; mz /= mlen;
  const miterScale = Math.min(1.45, 1.0 / Math.max(0.5, mx * n1x + mz * n1z));
  return [mx * miterScale, mz * miterScale];
}

function stations(line) {
  const pts = [];
  for (let i = 0; i < line.length; i++) {
    if (!i || line[i][0] !== line[i - 1][0] || line[i][1] !== line[i - 1][1]) pts.push(line[i]);
  }
  return pts.map(([x, z], i) => {
    const [nx, nz] = computeMiterPerp(pts, i);
    return { x, z, nx, nz };
  });
}

function strip(surface, pts, radius, shift = 0) {
  const left = shift + radius, right = shift - radius;
  for (let i = 1; i < pts.length; i++) {
    const a = pts[i - 1], b = pts[i];
    surface.quad(
      [a.x + a.nx * left, a.z + a.nz * left],
      [b.x + b.nx * left, b.z + b.nz * left],
      [b.x + b.nx * right, b.z + b.nz * right],
      [a.x + a.nx * right, a.z + a.nz * right]
    );
  }
}

const CAP_COS = Array.from({ length: 12 }, (_, i) => Math.cos(i * Math.PI / 6));
const CAP_SIN = Array.from({ length: 12 }, (_, i) => Math.sin(i * Math.PI / 6));
function cap(surface, p, radius) {
  const ring = new Array(12);
  for (let i = 0; i < 12; i++) {
    ring[i] = [p.x + radius * CAP_COS[i], p.z + radius * CAP_SIN[i]];
  }
  surface.add(ring);
}

function dashes(surface, pts, dash, gap, width, startDistance = 0) {
  const cycle = dash + gap;
  let distance = startDistance;
  for (let i = 1; i < pts.length; i++) {
    const a = pts[i - 1], b = pts[i];
    const len = Math.hypot(b.x - a.x, b.z - a.z);
    if (len < 1e-6) continue;
    const at = (d) => {
      const t = (d - distance) / len;
      return {
        x: a.x + (b.x - a.x) * t, z: a.z + (b.z - a.z) * t,
        nx: a.nx + (b.nx - a.nx) * t, nz: a.nz + (b.nz - a.nz) * t,
      };
    };
    for (let d = Math.floor(distance / cycle) * cycle; d < distance + len; d += cycle) {
      const from = Math.max(d, distance), to = Math.min(d + dash, distance + len);
      if (to > from + 1e-5) strip(surface, [at(from), at(to)], width / 2);
    }
    distance += len;
  }
  return distance;
}

function buildRoadBuffers(roadsData, campusOutline, displayGrid) {
  const bend = yiaContinuation(roadsData);
  const sampleRaw = makeSampler(displayGrid);
  const grid = { xMin: displayGrid.xMin, zMin: displayGrid.zMin, step: displayGrid.step };
  const layers = {};
  const transfer = [];

  for (const [tier, spec] of Object.entries(ROAD_TIERS)) {
    const lines = roadsData[tier];
    if (!lines?.length) continue;
    const stairs = tier === 'steps' ? stairUV(spec.width, sampleRaw) : null;
    const clip = tier === 'footpath' || tier === 'steps' ? outsideMall : null;
    const deck = makeRawSurface(sampleRaw, grid, stairs?.onVertex, clip);
    const edge = makeRawSurface(sampleRaw, grid, null, clip);
    const marks = (spec.dash || tier === 'rail') ? makeRawSurface(sampleRaw, grid) : null;
    const radius = spec.width / 2;
    const border = radius + (radius < 1.5 ? 0.18 : 0.38);
    const mainEnds = tier === 'campus' && mainRoadEnds(lines);
    const ends = new Set();

    for (let li = 0; li < lines.length; li++) {
      const line = lines[li];
      if (bend?.segments.has(line) || isOverpassSpan(tier, line)) continue;
      if (tier === 'campus' && drawEastApproach(line, deck, edge, radius, border)) continue;
      const lane = tier === 'campus' && fkhLane(line);
      if (lane && drawLaneTaper(lane, mainEnds, radius, border, deck, edge, stations, cap)) continue;
      const halfWidth = lane ? FKH_RADIUS : radius;
      const curb = lane ? halfWidth + .38 : border;
      const chains = splitSharpCorners(lane || line);
      let dashOffset = 0;
      for (let ci = 0; ci < chains.length; ci++) {
        const pts = stations(chains[ci]);
        if (pts.length < 2) continue;
        if (stairs) stairs.draw(deck, pts);
        else strip(deck, pts, halfWidth);
        strip(edge, pts, curb);
        for (const p of [pts[0], pts[pts.length - 1]]) {
          const key = p.x.toFixed(2) + ',' + p.z.toFixed(2) + ',' + halfWidth;
          if (ends.has(key)) continue;
          ends.add(key);
          cap(deck, p, halfWidth);
          cap(edge, p, curb);
        }
        if (!lane && spec.dash && marks) dashOffset = dashes(marks, pts, ...spec.dash, dashOffset);
        if (tier === 'rail' && marks) {
          strip(marks, pts, 0.36, 1.15);
          strip(marks, pts, 0.36, -1.15);
        }
      }
    }

    const edgeBuf = edge.finish();
    const deckBuf = deck.finish();
    if (stairs) {
      deckBuf.uv = stairs.finish();
      transfer.push(deckBuf.uv.buffer);
    }
    const marksBuf = marks ? marks.finish() : null;
    layers[tier] = { edge: edgeBuf, deck: deckBuf, marks: marksBuf };
    transfer.push(edgeBuf.positions.buffer, edgeBuf.indices.buffer, deckBuf.positions.buffer, deckBuf.indices.buffer);
    if (marksBuf) transfer.push(marksBuf.positions.buffer, marksBuf.indices.buffer);
  }

  let boundary = null;
  if (campusOutline?.length) {
    const surf = makeRawSurface(sampleRaw, grid);
    for (const line of campusOutline) {
      const pts2d = line.map((p) => (p.length >= 3 ? [p[0], p[2]] : [p[0], p[1]]));
      strip(surf, stations(pts2d), 0.6);
    }
    boundary = surf.finish();
    transfer.push(boundary.positions.buffer, boundary.indices.buffer);
  }

  return { layers, boundary, transfer };
}

self.onmessage = (e) => {
  try {
    const { terrainData, roads, campusOutline, campusBuildings, basins } = e.data;

    self.postMessage({ type: 'progress', pct: 44, text: '建立山坡地形…' });
    const t0 = performance.now();
    const graded10m = gradeRoadCorridors(terrainData, roads, 16.0, 4.0);
    const t1 = performance.now();
    const upsampled5m = upsampleTerrain(graded10m, 2);
    const t2 = performance.now();
    const displayGrid = benchRoadCarriageways(upsampled5m, terrainData, roads, campusBuildings);
    const t3 = performance.now();
    gradeWater(displayGrid, basins, roads);
    const waterEnd = performance.now();
    const terrainBufs = buildTerrainBuffers(displayGrid, graded10m);
    if (e.data.approach) prepareBands(terrainBufs);
    const t4 = performance.now();

    const gradedCopy = new Float32Array(graded10m.heights);
    const displayCopy = new Float32Array(displayGrid.heights);
    self.postMessage(
      {
        type: 'terrain',
        graded10m: { ...graded10m, heights: gradedCopy },
        displayGrid: { ...displayGrid, heights: displayCopy },
        terrainBufs,
        timings: {
          gradeMs: +(t1 - t0).toFixed(1),
          upsampleMs: +(t2 - t1).toFixed(1),
          benchMs: +(t3 - t2).toFixed(1),
          waterGradeMs: +(waterEnd - t3).toFixed(1),
          terrainBufMs: +(t4 - waterEnd).toFixed(1),
        },
      },
      [
        gradedCopy.buffer,
        displayCopy.buffer,
        terrainBufs.positions.buffer,
        terrainBufs.normals.buffer,
        terrainBufs.colors.buffer,
        terrainBufs.indices.buffer,
        terrainBufs.baseY.buffer,
        terrainBufs.heightTexHalf.buffer,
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
    self.postMessage(
      {
        type: 'roads',
        layers: roadRes.layers,
        boundary: roadRes.boundary,
        timings: { roadsBufMs: +(t6 - t5).toFixed(1) },
      },
      roadRes.transfer
    );
  } catch (err) {
    self.postMessage({ type: 'error', message: err?.message || String(err) });
  }
};
