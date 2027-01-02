// Shared pure-JS road geometry, junction fillet, width-taper & Hong Kong road marking generator.
// Imported by BOTH js/geoWorker.js (off-thread Stage 2) and js/roads.js (main-thread fallback)
// so worker and fallback outputs are 100% bit-for-bit identical, with zero Three.js dependency.

import { outsideMall } from './mallPaving.js';
import { stairUV } from './stairUV.js';
import { drawEastApproach } from './eastBridge.js';
import { FKH_RADIUS, fkhLane, mainRoadEnds, drawLaneTaper } from './fkhLoop.js';
import { yiaContinuation } from './yiaBridge.js';

// Deterministic elevation stacking:
// All vehicular curbs sit below the joining carriageway decks so white/stone edges
// never slice across T-junctions, X-junctions, forks, or roundabout mouths.
export const ROAD_TIERS = {
  footpath: { width: 2.2, color: '#ffffff', y: 0.23, edgeY: 0.175, edgeColor: '#a89a84', edgeExtra: 0.18 },
  steps:    { width: 2.4, color: '#ffffff', y: 0.31, edgeY: 0.255, edgeColor: '#a89a84', edgeExtra: 0.18 },
  service:  { width: 3.8, color: '#7e8b95', y: 0.39, edgeY: 0.348, edgeColor: '#c3c1b8', edgeExtra: 0.28 },
  campus:   { width: 7.0, color: '#506071', y: 0.47, edgeY: 0.354, edgeColor: '#cac8bf', edgeExtra: 0.32, dash: [3.6, 4.2, 0.26] },
  highway:  { width: 11.4, color: '#425162', y: 0.57, edgeY: 0.432, edgeColor: '#c8c6bd', edgeExtra: 0.36, dash: [5.2, 6.2, 0.34] },
  rail:     { width: 5.0, color: '#53677c', y: 0.67, edgeY: 0.615, edgeColor: '#c6c4bb', edgeExtra: 0.32 },
};

const TIER_RANK = { service: 1, campus: 2, highway: 3 };
const SHARP_COS = Math.cos((45 * Math.PI) / 180);
const CAP_COS = Array.from({ length: 12 }, (_, i) => Math.cos((i * Math.PI) / 6));
const CAP_SIN = Array.from({ length: 12 }, (_, i) => Math.sin((i * Math.PI) / 6));

// ---------------- Terrain-Aligned Surface Patch Builder ----------------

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

export function makeRawSurface(sampleRaw, grid, onVertex = null, clip = null) {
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
  const split = (poly) => splitOnTerrain(poly, grid, emit);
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
    if (!indices.length) return null;
    const verts = new Float32Array(positions);
    const idxArr = new Uint32Array(indices);
    const points = !onVertex && verts.length > 4096 ? shareCorners(verts, idxArr) : verts;
    return { positions: points, indices: idxArr };
  }
  return { add, quad, finish, get hasGeometry() { return indices.length > 0; } };
}

// ---------------- Polyline, Strip & Cap Primitives ----------------

export function splitSharpCorners(line) {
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

export function computeMiterPerp(pts, i) {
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

export function stations(line) {
  const pts = [];
  for (let i = 0; i < line.length; i++) {
    if (!i || line[i][0] !== line[i - 1][0] || line[i][1] !== line[i - 1][1]) pts.push(line[i]);
  }
  return pts.map(([x, z], i) => {
    const [nx, nz] = computeMiterPerp(pts, i);
    return { x, z, nx, nz };
  });
}

export function strip(surface, pts, radius, shift = 0) {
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

export function cap(surface, p, radius) {
  const ring = new Array(12);
  for (let i = 0; i < 12; i++) {
    ring[i] = [p.x + radius * CAP_COS[i], p.z + radius * CAP_SIN[i]];
  }
  surface.add(ring);
}

function polylineLength(line) {
  let L = 0;
  for (let i = 1; i < line.length; i++) {
    L += Math.hypot(line[i][0] - line[i - 1][0], line[i][1] - line[i - 1][1]);
  }
  return L;
}

// Sample position + unit forward tangent along polyline at arc-length distance `s` from start
function sampleAtDist(line, s) {
  if (line.length < 2) return null;
  let acc = 0;
  for (let i = 1; i < line.length; i++) {
    const ax = line[i - 1][0], az = line[i - 1][1];
    const bx = line[i][0], bz = line[i][1];
    const dx = bx - ax, dz = bz - az;
    const seg = Math.hypot(dx, dz);
    if (seg < 1e-6) continue;
    if (acc + seg >= s || i === line.length - 1) {
      const t = Math.max(0, Math.min(1, (s - acc) / seg));
      return { x: ax + dx * t, z: az + dz * t, fx: dx / seg, fz: dz / seg };
    }
    acc += seg;
  }
  return null;
}

// Smoothly round sharp interior corners (> 26 deg) visually without moving endpoints
function roundInteriorCorners(line, targetR) {
  if (!line || line.length < 3) return line;
  const pts = [];
  for (let i = 0; i < line.length; i++) {
    if (!i || Math.hypot(line[i][0] - line[i - 1][0], line[i][1] - line[i - 1][1]) > 0.05) {
      pts.push(line[i]);
    }
  }
  if (pts.length < 3) return pts;
  const cosThresh = Math.cos((26 * Math.PI) / 180);
  const out = [pts[0]];
  for (let i = 1; i < pts.length - 1; i++) {
    const prev = pts[i - 1], curr = pts[i], next = pts[i + 1];
    const ax = curr[0] - prev[0], az = curr[1] - prev[1];
    const bx = next[0] - curr[0], bz = next[1] - curr[1];
    const la = Math.hypot(ax, az), lb = Math.hypot(bx, bz);
    if (la < 0.8 || lb < 0.8) { out.push(curr); continue; }
    const uax = ax / la, uaz = az / la, ubx = bx / lb, ubz = bz / lb;
    const dot = Math.max(-1, Math.min(1, uax * ubx + uaz * ubz));
    if (dot > cosThresh || dot < -0.94) { out.push(curr); continue; }
    const turn = Math.acos(dot);
    const halfTurn = turn * 0.5;
    const tanH = Math.tan(halfTurn);
    const maxTan = Math.min(la, lb) * 0.40;
    const tDist = Math.min(targetR * tanH, maxTan);
    if (tDist < 0.45) { out.push(curr); continue; }
    const pStart = [curr[0] - uax * tDist, curr[1] - uaz * tDist];
    const pEnd = [curr[0] + ubx * tDist, curr[1] + ubz * tDist];
    const steps = Math.max(3, Math.min(6, Math.ceil(turn / 0.22)));
    for (let k = 0; k <= steps; k++) {
      const t = k / steps;
      const omt = 1 - t;
      out.push([
        omt * omt * pStart[0] + 2 * omt * t * curr[0] + t * t * pEnd[0],
        omt * omt * pStart[1] + 2 * omt * t * curr[1] + t * t * pEnd[1],
      ]);
    }
  }
  out.push(pts[pts.length - 1]);
  return out;
}

// Smooth curvature-following dashed centerline that honors trimmed junction zones & zebra gaps.
function curvedDashes(surface, line, dashLen, gapLen, width, trimStart, trimEnd, pauseIntervals = []) {
  const pts = stations(line);
  if (pts.length < 2) return;
  const totalLen = polylineLength(line);
  const sMin = Math.max(0, trimStart);
  const sMax = Math.min(totalLen, totalLen - trimEnd);
  if (sMax - sMin < dashLen * 0.65) return;

  // Precompute cumulative distances along pts
  const cum = new Float64Array(pts.length);
  for (let i = 1; i < pts.length; i++) {
    cum[i] = cum[i - 1] + Math.hypot(pts[i].x - pts[i - 1].x, pts[i].z - pts[i - 1].z);
  }
  function sampleStation(s) {
    let lo = 0, hi = pts.length - 1;
    while (hi - lo > 1) {
      const mid = (lo + hi) >> 1;
      if (cum[mid] <= s) lo = mid;
      else hi = mid;
    }
    const seg = Math.max(1e-6, cum[hi] - cum[lo]);
    const t = Math.max(0, Math.min(1, (s - cum[lo]) / seg));
    const a = pts[lo], b = pts[hi];
    const nx = a.nx + (b.nx - a.nx) * t;
    const nz = a.nz + (b.nz - a.nz) * t;
    const nl = Math.hypot(nx, nz) || 1;
    return { x: a.x + (b.x - a.x) * t, z: a.z + (b.z - a.z) * t, nx: nx / nl, nz: nz / nl };
  }

  // Subtract pause intervals (e.g. zebra crossings) from [sMin, sMax]
  let spans = [[sMin, sMax]];
  for (const [p0, p1] of pauseIntervals) {
    const next = [];
    for (const [a, b] of spans) {
      if (p1 <= a || p0 >= b) { next.push([a, b]); continue; }
      if (p0 > a + 1.2) next.push([a, p0]);
      if (p1 < b - 1.2) next.push([p1, b]);
    }
    spans = next;
  }

  const cycle = dashLen + gapLen;
  const hw = width * 0.5;
  for (const [sa, sb] of spans) {
    const spanLen = sb - sa;
    if (spanLen < dashLen * 0.65) continue;
    // Center dashes symmetrically along the span for crisp visual rhythm
    const count = Math.max(1, Math.floor((spanLen + gapLen) / cycle));
    const used = count * dashLen + (count - 1) * gapLen;
    let d = sa + Math.max(0, (spanLen - used) * 0.5);
    for (let k = 0; k < count; k++) {
      const from = d;
      const to = Math.min(sb, d + dashLen);
      if (to - from >= 1.1) {
        // Subdivide each dash into <= 1.2m sub-segments so dashes bend smoothly around curves
        const subN = Math.max(1, Math.ceil((to - from) / 1.2));
        const subPts = new Array(subN + 1);
        for (let m = 0; m <= subN; m++) {
          subPts[m] = sampleStation(from + ((to - from) * m) / subN);
        }
        strip(surface, subPts, hw);
      }
      d += cycle;
    }
  }
}

// ---------------- Hong Kong Road Marking Primitives ----------------
// Coordinate system: +X East, +Z South.
// For unit forward travel vector F = (fx, fz), Hong Kong LEFT-HAND lane normal is L = (fz, -fx).

function markQuad(surface, cx, cz, fx, fz, s0, s1, lat0, lat1) {
  const lx = fz, lz = -fx;
  const pt = (s, lat) => [cx + fx * s + lx * lat, cz + fz * s + lz * lat];
  surface.quad(pt(s0, lat1), pt(s1, lat1), pt(s1, lat0), pt(s0, lat0));
}

// Authentic HK Double Broken Give-Way Line across approaching left lane (or full single-lane throat)
function emitGiveWayLine(surface, cx, cz, fx, fz, latMin, latMax) {
  const span = latMax - latMin;
  if (span < 1.2) return;
  const barThick = 0.19;
  const rowGap = 0.36;
  const dashW = 0.58;
  const gapW = 0.34;
  const step = dashW + gapW;
  const count = Math.max(2, Math.floor((span + gapW) / step));
  const used = count * dashW + (count - 1) * gapW;
  const startLat = latMin + (span - used) * 0.5;
  for (const rowOff of [0, -rowGap]) {
    for (let i = 0; i < count; i++) {
      const la = startLat + i * step;
      const lb = Math.min(latMax, la + dashW);
      if (lb - la > 0.2) {
        markQuad(surface, cx, cz, fx, fz, rowOff - barThick * 0.5, rowOff + barThick * 0.5, la, lb);
      }
    }
  }
}

// HK Single Solid Stop Line across approaching left lane (used at external highway junctions)
function emitStopLine(surface, cx, cz, fx, fz, latMin, latMax) {
  markQuad(surface, cx, cz, fx, fz, -0.16, 0.16, latMin, latMax);
}

// HK Inverted Hollow Give-Way Triangle (▽) pointing toward approaching traffic (-F)
function emitGiveWayTriangle(surface, cx, cz, fx, fz, latCenter) {
  const lx = fz, lz = -fx;
  const pt = (s, l) => [cx + fx * s + lx * (latCenter + l), cz + fz * s + lz * (latCenter + l)];
  const len = 2.05;
  const hw = 0.64;
  const stroke = 0.20;
  // Top bar (closest to Give-Way line, at +len*0.5)
  markQuad(surface, cx, cz, fx, fz, len * 0.5 - stroke, len * 0.5, latCenter - hw, latCenter + hw);
  // Left & right slanted legs converging to tip at -len*0.5
  const tip = pt(-len * 0.5, 0);
  const tipIn = pt(-len * 0.5 + stroke * 2.1, 0);
  const topL = pt(len * 0.5 - stroke, hw);
  const topLIn = pt(len * 0.5 - stroke, hw - stroke * 1.15);
  const topR = pt(len * 0.5 - stroke, -hw);
  const topRIn = pt(len * 0.5 - stroke, -hw + stroke * 1.15);
  surface.quad(tip, topL, topLIn, tipIn);
  surface.quad(tip, tipIn, topRIn, topR);
}

// HK Lane Arrow: 'straight', 'roundabout_left', or 'split_lr' (verified T-junctions only)
function emitLaneArrow(surface, cx, cz, fx, fz, latCenter, kind = 'straight') {
  const lx = fz, lz = -fx;
  const pt = (s, l) => [cx + fx * s + lx * (latCenter + l), cz + fz * s + lz * (latCenter + l)];
  const shaftW = 0.16;
  if (kind === 'straight') {
    markQuad(surface, cx, cz, fx, fz, -1.65, 0.75, latCenter - shaftW, latCenter + shaftW);
    surface.add([pt(1.75, 0), pt(0.55, 0.54), pt(0.75, 0), pt(0.55, -0.54)]);
  } else if (kind === 'roundabout_left') {
    // Gentle HK roundabout entry arrow: straight stem deflecting slightly left into ring
    markQuad(surface, cx, cz, fx, fz, -1.55, 0.45, latCenter - shaftW, latCenter + shaftW);
    surface.add([pt(1.55, 0.24), pt(0.32, 0.66), pt(0.62, 0.08), pt(0.50, -0.44)]);
  } else if (kind === 'split_lr') {
    // Clean HK T-junction Left+Right split turn arrow (no ahead path exists)
    markQuad(surface, cx, cz, fx, fz, -1.65, 0.35, latCenter - shaftW, latCenter + shaftW);
    // Horizontal cross-bar
    markQuad(surface, cx, cz, fx, fz, 0.12, 0.44, latCenter - 0.78, latCenter + 0.78);
    // Left arrowhead (+L)
    surface.add([pt(0.28, 1.28), pt(0.74, 0.64), pt(-0.18, 0.64)]);
    // Right arrowhead (-L)
    surface.add([pt(0.28, -1.28), pt(-0.18, -0.64), pt(0.74, -0.64)]);
  }
}

// Authentic HK Zebra Crossing + upstream left-lane approach yield bars
function emitZebraCrossing(surface, cx, cz, fx, fz, halfW) {
  const usable = halfW - 0.45;
  const stripeW = 0.44;
  const gapW = 0.46;
  const stripeLen = 2.75;
  const step = stripeW + gapW;
  const count = Math.max(4, Math.floor((usable * 2 + gapW) / step));
  const used = count * stripeW + (count - 1) * gapW;
  const startLat = -used * 0.5;
  for (let i = 0; i < count; i++) {
    const la = startLat + i * step;
    markQuad(surface, cx, cz, fx, fz, -stripeLen * 0.5, stripeLen * 0.5, la, la + stripeW);
  }
  // Paired broken yield bars upstream on each approaching LEFT lane (HK zebra standard)
  const barDist = stripeLen * 0.5 + 1.55;
  for (const dir of [1, -1]) {
    const dfx = fx * dir, dfz = fz * dir;
    const bx = cx - dfx * barDist;
    const bz = cz - dfz * barDist;
    const spanStart = 0.25, spanEnd = halfW - 0.35;
    for (let l = spanStart; l < spanEnd - 0.25; l += 0.72) {
      markQuad(surface, bx, bz, dfx, dfz, -0.11, 0.11, l, Math.min(spanEnd, l + 0.44));
    }
  }
}

// ---------------- Topology, Roundabouts, Crossings & Curb Fillets ----------------

function pointInRing(x, z, ring) {
  let inside = false;
  for (let i = 0, j = ring.length - 1; i < ring.length; j = i++) {
    const xi = ring[i][0], zi = ring[i][1];
    const xj = ring[j][0], zj = ring[j][1];
    if (((zi > z) !== (zj > z)) && (x < ((xj - xi) * (z - zi)) / (zj - zi) + xi)) {
      inside = !inside;
    }
  }
  return inside;
}

function buildCampusBoundsCheck(campusOutline) {
  const rings = [];
  for (const line of campusOutline || []) {
    if (!line || line.length < 4) continue;
    const r = line.map((p) => (p.length >= 3 ? [p[0], p[2]] : [p[0], p[1]]));
    rings.push(r);
  }
  if (!rings.length) {
    return (x, z) => x >= -680 && x <= 760 && z >= -950 && z <= 920;
  }
  // Campus outline is open or closed polylines; build expanded bbox + ring check
  let x0 = Infinity, x1 = -Infinity, z0 = Infinity, z1 = -Infinity;
  for (const r of rings) {
    for (const [x, z] of r) {
      if (x < x0) x0 = x; if (x > x1) x1 = x;
      if (z < z0) z0 = z; if (z > z1) z1 = z;
    }
  }
  return (x, z) => x >= x0 - 40 && x <= x1 + 40 && z >= z0 - 40 && z <= z1 + 40;
}

function analyzeRoadTopology(roadsData, isOverpassSpan, bend, campusOutline) {
  const inCampus = buildCampusBoundsCheck(campusOutline);
  const nodes = [];
  const edges = [];
  const edgeByLine = new Map();

  function getNode(p) {
    for (let i = 0; i < nodes.length; i++) {
      if (Math.hypot(nodes[i].x - p[0], nodes[i].z - p[1]) <= 0.65) return i;
    }
    nodes.push({ id: nodes.length, x: p[0], z: p[1], inc: [], isRoundaboutNode: false });
    return nodes.length - 1;
  }

  for (const tier of ['highway', 'campus', 'service']) {
    const lines = roadsData[tier];
    if (!lines) continue;
    for (let li = 0; li < lines.length; li++) {
      const line = lines[li];
      if (!line || line.length < 2) continue;
      const overpass = Boolean(isOverpassSpan(tier, line));
      const isBend = Boolean(bend?.segments.has(line));
      const isFkh = tier === 'campus' && Boolean(fkhLane(line));
      const isEastApp = tier === 'campus' && line.length === 2 && (
        (Math.hypot(line[0][0] - 602.3, line[0][1] + 4.9) <= 0.5 && Math.hypot(line[1][0] - 610.9, line[1][1] + 6.2) <= 0.5) ||
        (Math.hypot(line[1][0] - 602.3, line[1][1] + 4.9) <= 0.5 && Math.hypot(line[0][0] - 610.9, line[0][1] + 6.2) <= 0.5)
      );

      const n0 = getNode(line[0]);
      const n1 = getNode(line[line.length - 1]);
      const len = polylineLength(line);
      const dx0 = line[1][0] - line[0][0], dz0 = line[1][1] - line[0][1];
      const l0 = Math.hypot(dx0, dz0) || 1;
      const dx1 = line[line.length - 2][0] - line[line.length - 1][0];
      const dz1 = line[line.length - 2][1] - line[line.length - 1][1];
      const l1 = Math.hypot(dx1, dz1) || 1;

      const edge = {
        id: edges.length,
        tier,
        line,
        n0,
        n1,
        len,
        halfW: isFkh ? FKH_RADIUS : ROAD_TIERS[tier].width * 0.5,
        edgeExtra: ROAD_TIERS[tier].edgeExtra,
        overpass,
        isBend,
        isFkh,
        isEastApp,
        isRoundaboutRing: false,
        trimStart: 0,
        trimEnd: 0,
        zebraPauses: [],
      };
      edges.push(edge);
      edgeByLine.set(line, edge);

      nodes[n0].inc.push({ edge, end: 0, tx: dx0 / l0, tz: dz0 / l0, other: n1 });
      nodes[n1].inc.push({ edge, end: 1, tx: dx1 / l1, tz: dz1 / l1, other: n0 });
    }
  }

  // 1. Detect circular roundabouts & turnaround loops (perimeter 18m..110m, CV <= 0.24)
  // Self-loop polylines (e.g., PGH1, Shaw turnaround loops)
  for (const ed of edges) {
    if (ed.n0 === ed.n1 && ed.len >= 20 && ed.len <= 115 && (ed.tier === 'campus' || ed.tier === 'service')) {
      ed.isRoundaboutRing = true;
      nodes[ed.n0].isRoundaboutNode = true;
      let sx = 0, sz = 0;
      for (const pt of ed.line) { sx += pt[0]; sz += pt[1]; }
      nodes[ed.n0].rbCenter = [sx / ed.line.length, sz / ed.line.length];
    }
  }
  // Multi-edge small cycles in campus & service graph
  const adj = Array.from({ length: nodes.length }, () => []);
  for (const ed of edges) {
    if (ed.tier === 'campus' || ed.tier === 'service') {
      adj[ed.n0].push({ to: ed.n1, ed });
      adj[ed.n1].push({ to: ed.n0, ed });
    }
  }
  for (const ed of edges) {
    if (ed.tier !== 'campus' && ed.tier !== 'service') continue;
    if (ed.isRoundaboutRing || ed.n0 === ed.n1 || ed.len > 85) continue;
    // Dijkstra shortest alternate path from n0 to n1
    const dist = new Map([[ed.n0, 0]]);
    const prev = new Map();
    const pq = [[0, ed.n0]];
    while (pq.length) {
      pq.sort((a, b) => a[0] - b[0]);
      const [d, u] = pq.shift();
      if (d > 105) break;
      if (d > (dist.get(u) ?? Infinity)) continue;
      if (u === ed.n1) {
        const tot = d + ed.len;
        if (tot >= 20 && tot <= 115) {
          const cycEdges = [ed];
          const cycNodes = [ed.n1];
          let cur = ed.n1;
          while (cur !== ed.n0) {
            const p = prev.get(cur);
            cycEdges.push(p.ed);
            cur = p.from;
            cycNodes.push(cur);
          }
          // Measure circularity CV across all vertices in the cycle
          let sx = 0, sz = 0, cnt = 0;
          const allPts = [];
          for (const ce of cycEdges) {
            for (const pt of ce.line) { sx += pt[0]; sz += pt[1]; cnt++; allPts.push(pt); }
          }
          const cx = sx / cnt, cz = sz / cnt;
          let rSum = 0;
          for (const pt of allPts) rSum += Math.hypot(pt[0] - cx, pt[1] - cz);
          const rAvg = rSum / cnt;
          let vSum = 0;
          for (const pt of allPts) vSum += (Math.hypot(pt[0] - cx, pt[1] - cz) - rAvg) ** 2;
          const cv = Math.sqrt(vSum / cnt) / Math.max(1, rAvg);
          if (cv <= 0.24 && rAvg >= 4.2 && rAvg <= 19.5) {
            for (const ce of cycEdges) ce.isRoundaboutRing = true;
            for (const nid of cycNodes) {
              nodes[nid].isRoundaboutNode = true;
              nodes[nid].rbCenter = [cx, cz];
            }
          }
        }
        break;
      }
      for (const nxt of adj[u]) {
        if (nxt.ed === ed) continue;
        const nd = d + nxt.ed.len;
        if (nd < (dist.get(nxt.to) ?? Infinity) && nd <= 105) {
          dist.set(nxt.to, nd);
          prev.set(nxt.to, { from: u, ed: nxt.ed });
          pq.push([nd, nxt.to]);
        }
      }
    }
  }

  // 2. Compute center-dash trim distances at every junction node (deg >= 3)
  for (const node of nodes) {
    if (node.inc.length < 3) continue;
    let maxOtherW = 0;
    for (const item of node.inc) {
      if (item.edge.halfW > maxOtherW) maxOtherW = item.edge.halfW;
    }
    for (const item of node.inc) {
      const ed = item.edge;
      if (ed.isRoundaboutRing) continue;
      // Stop center dashes cleanly before junction apron / Give-Way line
      const otherMax = node.inc.reduce((m, o) => (o.edge === ed ? m : Math.max(m, o.edge.halfW)), 0);
      const trim = node.isRoundaboutNode
        ? Math.max(5.8, otherMax + 3.2)
        : Math.max(4.4, otherMax + 2.6);
      if (item.end === 0) ed.trimStart = Math.max(ed.trimStart, trim);
      else ed.trimEnd = Math.max(ed.trimEnd, trim);
    }
  }

  // 3. Detect verified footpath/steps through-crossings across campus roads inside campus
  const crossings = detectVerifiedCrossings(roadsData, edges, nodes, inCampus);

  // Register zebra pause intervals on ANY campus edge passing near each verified crossing
  for (const x of crossings) {
    for (const ed of edges) {
      if (ed.tier !== 'campus' || ed.overpass || ed.isFkh || ed.isRoundaboutRing) continue;
      const ln = ed.line;
      let acc = 0;
      for (let i = 1; i < ln.length; i++) {
        const ax = ln[i - 1][0], az = ln[i - 1][1], bx = ln[i][0], bz = ln[i][1];
        const dx = bx - ax, dz = bz - az;
        const seg = Math.hypot(dx, dz);
        if (seg > 0.1) {
          const t = Math.max(0, Math.min(1, ((x.x - ax) * dx + (x.z - az) * dz) / (seg * seg)));
          const px = ax + dx * t, pz = az + dz * t;
          if (Math.hypot(x.x - px, x.z - pz) < 2.2) {
            const s = acc + t * seg;
            ed.zebraPauses.push([Math.max(0, s - 4.0), Math.min(ed.len, s + 4.0)]);
            break;
          }
        }
        acc += seg;
      }
    }
  }

  return { nodes, edges, edgeByLine, crossings, inCampus };
}

function segIntersect(ax, az, bx, bz, cx, cz, dx, dz) {
  const rx = bx - ax, rz = bz - az;
  const sx = dx - cx, sz = dz - cz;
  const den = rx * sz - rz * sx;
  if (Math.abs(den) < 1e-8) return null;
  const qpx = cx - ax, qpz = cz - az;
  const t = (qpx * sz - qpz * sx) / den;
  const u = (qpx * rz - qpz * rx) / den;
  if (t > 0.02 && t < 0.98 && u > 0.02 && u < 0.98) {
    const lr = Math.hypot(rx, rz), ls = Math.hypot(sx, sz);
    const dot = Math.abs((rx * sx + rz * sz) / (lr * ls));
    const ang = Math.acos(Math.min(1, dot)) * (180 / Math.PI);
    return { x: ax + t * rx, z: az + t * rz, t, ang };
  }
  return null;
}

function detectVerifiedCrossings(roadsData, edges, nodes, inCampus) {
  const fpLines = [...(roadsData.footpath || []), ...(roadsData.steps || [])];
  if (!fpLines.length) return [];

  // Index eligible campus road segments (inside campus, not bridge, not roundabout, not FKH single-lane)
  const campusSegs = [];
  for (const ed of edges) {
    if (ed.tier !== 'campus' || ed.overpass || ed.isBend || ed.isFkh || ed.isEastApp || ed.isRoundaboutRing) continue;
    if (ed.len < 8) continue;
    const ln = ed.line;
    let acc = 0;
    for (let i = 1; i < ln.length; i++) {
      const ax = ln[i - 1][0], az = ln[i - 1][1], bx = ln[i][0], bz = ln[i][1];
      const dx = bx - ax, dz = bz - az;
      const seg = Math.hypot(dx, dz);
      if (seg > 0.2 && inCampus((ax + bx) * 0.5, (az + bz) * 0.5)) {
        campusSegs.push({ ed, ax, az, bx, bz, ux: dx / seg, uz: dz / seg, seg, acc });
      }
      acc += seg;
    }
  }
  if (!campusSegs.length) return [];

  const junctionPts = nodes.filter((n) => n.inc.length >= 3);
  function farFromJunctions(x, z, minD = 7.2) {
    for (let i = 0; i < junctionPts.length; i++) {
      if (Math.hypot(x - junctionPts[i].x, z - junctionPts[i].z) < minD) return false;
    }
    return true;
  }

  // Spatial grid for fast footpath-to-campus matching
  const CELL = 32;
  const segGrid = new Map();
  for (const cs of campusSegs) {
    const cx0 = Math.floor((Math.min(cs.ax, cs.bx) - 5) / CELL);
    const cx1 = Math.floor((Math.max(cs.ax, cs.bx) + 5) / CELL);
    const cz0 = Math.floor((Math.min(cs.az, cs.bz) - 5) / CELL);
    const cz1 = Math.floor((Math.max(cs.az, cs.bz) + 5) / CELL);
    for (let cx = cx0; cx <= cx1; cx++) {
      for (let cz = cz0; cz <= cz1; cz++) {
        const key = `${cx},${cz}`;
        let arr = segGrid.get(key);
        if (!arr) { arr = []; segGrid.set(key, arr); }
        arr.push(cs);
      }
    }
  }

  const rawCands = [];
  const touches = [];

  for (const fl of fpLines) {
    if (!fl || fl.length < 2) continue;
    // 1. Check direct mid-segment crossings of footpath across campus road
    for (let j = 1; j < fl.length; j++) {
      const p0 = fl[j - 1], p1 = fl[j];
      const mx = (p0[0] + p1[0]) * 0.5, mz = (p0[1] + p1[1]) * 0.5;
      if (!inCampus(mx, mz)) continue;
      const nearby = segGrid.get(`${Math.floor(mx / CELL)},${Math.floor(mz / CELL)}`);
      if (!nearby) continue;
      for (const cs of nearby) {
        const hit = segIntersect(cs.ax, cs.az, cs.bx, cs.bz, p0[0], p0[1], p1[0], p1[1]);
        if (hit && hit.ang >= 45 && farFromJunctions(hit.x, hit.z)) {
          rawCands.push({ x: hit.x, z: hit.z, fx: cs.ux, fz: cs.uz, edge: cs.ed, prio: 2 });
        }
      }
    }
    // 2. Collect footpath endpoints arriving nearly perpendicular to a campus road curb
    for (const endIdx of [0, fl.length - 1]) {
      const p = fl[endIdx];
      if (!inCampus(p[0], p[1])) continue;
      const q = endIdx === 0 ? fl[1] : fl[fl.length - 2];
      const vx = q[0] - p[0], vz = q[1] - p[1];
      const vl = Math.hypot(vx, vz);
      if (vl < 0.2) continue;
      const nearby = segGrid.get(`${Math.floor(p[0] / CELL)},${Math.floor(p[1] / CELL)}`);
      if (!nearby) continue;
      let bestD = 4.6, best = null;
      for (const cs of nearby) {
        const t = Math.max(0, Math.min(cs.seg, (p[0] - cs.ax) * cs.ux + (p[1] - cs.az) * cs.uz));
        const px = cs.ax + t * cs.ux, pz = cs.az + t * cs.uz;
        const d = Math.hypot(p[0] - px, p[1] - pz);
        if (d < bestD) { bestD = d; best = { cs, px, pz }; }
      }
      if (best) {
        const { cs, px, pz } = best;
        // Canonicalize road direction sign so opposite-side comparison works across split OSM edges
        const flip = (cs.ux < -0.01 || (Math.abs(cs.ux) <= 0.01 && cs.uz < 0)) ? -1 : 1;
        const cux = cs.ux * flip, cuz = cs.uz * flip;
        const sideDot = (vx / vl) * (-cuz) + (vz / vl) * cux;
        if (Math.abs(sideDot) > 0.45) {
          touches.push({ px, pz, cs, ux: cux, uz: cuz, side: sideDot > 0 ? 1 : -1 });
        }
      }
    }
  }

  // Pair opposite-side footpath arrivals within 9.5m on collinear campus road segments -> verified crossing!
  for (let i = 0; i < touches.length; i++) {
    const a = touches[i];
    for (let j = i + 1; j < touches.length; j++) {
      const b = touches[j];
      if (a.side === b.side) continue;
      if (Math.abs(a.ux * b.ux + a.uz * b.uz) < 0.86) continue;
      const dist = Math.hypot(a.px - b.px, a.pz - b.pz);
      if (dist <= 9.5) {
        const mx = (a.px + b.px) * 0.5, mz = (a.pz + b.pz) * 0.5;
        if (farFromJunctions(mx, mz)) {
          rawCands.push({ x: mx, z: mz, fx: a.ux, fz: a.uz, edge: a.cs.ed, prio: 1 });
        }
      }
    }
  }

  rawCands.sort((a, b) => b.prio - a.prio);
  const chosen = [];
  for (const c of rawCands) {
    if (chosen.some((o) => Math.hypot(c.x - o.x, c.z - o.z) < 18)) continue;
    chosen.push(c);
  }
  return chosen;
}

// ---------------- Circular Junction Curb Fillets ----------------

function emitJunctionFillets(nodes, decks, edgesSurf) {
  for (const node of nodes) {
    if (node.inc.length < 3) continue;
    // Skip handcrafted custom bridge / FKH taper junctions
    if (node.inc.some((it) => it.edge.overpass || it.edge.isEastApp || it.edge.isFkh || it.edge.isBend)) continue;

    // Sort incident arms counterclockwise around the junction node in (x, z)
    const arms = node.inc
      .map((it) => ({ ...it, ang: Math.atan2(it.tz, it.tx) }))
      .sort((a, b) => a.ang - b.ang);

    const m = arms.length;
    for (let i = 0; i < m; i++) {
      const a = arms[i];
      const b = arms[(i + 1) % m];
      let dAng = b.ang - a.ang;
      if (dAng <= 0) dAng += Math.PI * 2;
      // Only fillet genuine non-tangent concave wedges (52 deg .. 152 deg);
      // acute tangent merges (< 52 deg, e.g. curved roundabout slip entries) already blend smoothly.
      if (dAng < 0.90 || dAng > 2.66) continue;

      const sinT = Math.sin(dAng);
      const cosT = Math.cos(dAng);
      const cotHalf = (1 + cosT) / sinT;
      const wA = a.edge.halfW, wB = b.edge.halfW;
      const sA0 = (wB + wA * cosT) / sinT;
      const sB0 = (wA + wB * cosT) / sinT;

      const hiRank = Math.max(TIER_RANK[a.edge.tier], TIER_RANK[b.edge.tier]);
      const loRank = Math.min(TIER_RANK[a.edge.tier], TIER_RANK[b.edge.tier]);
      let targetR = 3.0;
      if (hiRank === 3 && loRank === 2) targetR = 6.2;       // highway + campus
      else if (hiRank === 2 && loRank === 2) targetR = node.isRoundaboutNode ? 3.2 : 4.6; // campus + campus
      else if (hiRank === 2 && loRank === 1) targetR = 3.6;  // campus + service
      else if (hiRank === 1 && loRank === 1) targetR = 2.4;  // service + service

      // Keep tangent rays tightly bound on curved roundabout ring arms so arcs never protrude past the ring
      const limA = a.edge.isRoundaboutRing ? 5.8 : 11.5;
      const limB = b.edge.isRoundaboutRing ? 5.8 : 11.5;
      const maxSA = Math.min(a.edge.len * 0.42, limA);
      const maxSB = Math.min(b.edge.len * 0.42, limB);
      const rMaxA = (maxSA - sA0) / cotHalf;
      const rMaxB = (maxSB - sB0) / cotHalf;
      const R = Math.min(targetR, rMaxA, rMaxB);
      if (R < 0.85 || !Number.isFinite(R)) continue;

      const sA = sA0 + R * cotHalf;
      const sB = sB0 + R * cotHalf;
      if (sA < 0.2 || sB < 0.2) continue;

      // Facing unit normals into the wedge between arm A and arm B
      const nAx = -a.tz, nAz = a.tx;
      const nBx = b.tz, nBz = -b.tx;

      // Exact center C of the tangent fillet circle
      const cx = node.x + a.tx * sA + nAx * (wA + R);
      const cz = node.z + a.tz * sA + nAz * (wA + R);

      const ang0 = Math.atan2(-nAz, -nAx);
      const ang1 = Math.atan2(-nBz, -nBx);
      let sweep = ang1 - ang0;
      while (sweep > Math.PI) sweep -= Math.PI * 2;
      while (sweep < -Math.PI) sweep += Math.PI * 2;

      // Choose the lower-ranked tier's deck/edge so a service branch flares seamlessly
      // right up to the campus main carriageway without overlapping above campus asphalt
      const filletTier = TIER_RANK[a.edge.tier] <= TIER_RANK[b.edge.tier] ? a.edge.tier : b.edge.tier;
      const deckSurf = decks[filletTier];
      const edgeSurf = edgesSurf[filletTier];
      if (!deckSurf || !edgeSurf) continue;

      const curbW = Math.max(a.edge.edgeExtra, b.edge.edgeExtra);
      const steps = 6;
      const arcPts = new Array(steps + 1);
      const curbPts = new Array(steps + 1);
      for (let k = 0; k <= steps; k++) {
        const ang = ang0 + (sweep * k) / steps;
        const ca = Math.cos(ang), sa = Math.sin(ang);
        arcPts[k] = [cx + R * ca, cz + R * sa];
        const rCurb = Math.max(0.15, R - curbW);
        curbPts[k] = [cx + rCurb * ca, cz + rCurb * sa];
      }

      // Emit smooth circular asphalt flare + matching outer curb ribbon
      const centerPt = [node.x, node.z];
      for (let k = 0; k < steps; k++) {
        deckSurf.add([centerPt, arcPts[k], arcPts[k + 1]]);
        edgeSurf.quad(arcPts[k], arcPts[k + 1], curbPts[k + 1], curbPts[k]);
      }
    }
  }
}

// ---------------- Smooth Single-Lane <-> Dual-Lane Collinear Taper ----------------

function emitWidthTapers(nodes, edgeByLine, decks, edgesSurf) {
  const taperedEdges = new Set();
  for (const node of nodes) {
    if (node.inc.length !== 2) continue;
    const [a, b] = node.inc;
    if (a.edge.tier === b.edge.tier) continue;
    if (a.edge.overpass || b.edge.overpass || a.edge.isFkh || b.edge.isFkh || a.edge.isBend || b.edge.isBend) continue;
    const dot = -(a.tx * b.tx + a.tz * b.tz);
    if (dot < 0.85) continue; // Only collinear width transitions
    const wide = a.edge.halfW > b.edge.halfW ? a : b;
    const narrow = a.edge.halfW > b.edge.halfW ? b : a;
    if (narrow.edge.len < 6) continue;

    const line = narrow.end === 0 ? narrow.edge.line : [...narrow.edge.line].reverse();
    const taperLen = Math.min(8.5, narrow.edge.len * 0.65);
    const w0 = wide.edge.halfW, w1 = narrow.edge.halfW;
    const e0 = wide.edge.edgeExtra, e1 = narrow.edge.edgeExtra;
    const deckSurf = decks[narrow.edge.tier];
    const edgeSurf = edgesSurf[narrow.edge.tier];
    if (!deckSurf || !edgeSurf) continue;

    const steps = 8;
    const samples = [];
    for (let k = 0; k <= steps; k++) {
      const s = (taperLen * k) / steps;
      const sp = sampleAtDist(line, s);
      if (!sp) continue;
      const t = k / steps;
      const ease = t * t * (3 - 2 * t);
      samples.push({
        x: sp.x, z: sp.z, nx: -sp.fz, nz: sp.fx,
        w: w0 + (w1 - w0) * ease,
        e: e0 + (e1 - e0) * ease,
      });
    }
    for (let k = 1; k < samples.length; k++) {
      const p = samples[k - 1], q = samples[k];
      deckSurf.quad(
        [p.x + p.nx * p.w, p.z + p.nz * p.w],
        [q.x + q.nx * q.w, q.z + q.nz * q.w],
        [q.x - q.nx * q.w, q.z - q.nz * q.w],
        [p.x - p.nx * p.w, p.z - p.nz * p.w]
      );
      edgeSurf.quad(
        [p.x + p.nx * (p.w + p.e), p.z + p.nz * (p.w + p.e)],
        [q.x + q.nx * (q.w + q.e), q.z + q.nz * (q.w + q.e)],
        [q.x - q.nx * (q.w + q.e), q.z - q.nz * (q.w + q.e)],
        [p.x - p.nx * (p.w + p.e), p.z - p.nz * (p.w + p.e)]
      );
    }
    taperedEdges.add(narrow.edge);
  }
  return taperedEdges;
}

// ---------------- Hong Kong Campus Road Markings Assembly ----------------

function emitHongKongRoadMarkings(topo, detailWhiteByTier) {
  const { nodes, crossings, inCampus } = topo;
  const campusWhite = detailWhiteByTier.campus;
  const serviceWhite = detailWhiteByTier.service;

  // 1. Verified pedestrian zebra crossings (aligned with OSM footpaths on both sides)
  if (campusWhite) {
    for (const x of crossings) {
      emitZebraCrossing(campusWhite, x.x, x.z, x.fx, x.fz, x.edge.halfW);
    }
  }

  // 2. Roundabout entry Give-Way markings + approach arrows (HK left-hand traffic)
  for (const node of nodes) {
    if (!node.isRoundaboutNode || !inCampus(node.x, node.z)) continue;
    if (node.inc.some((it) => it.edge.overpass || it.edge.isFkh || it.edge.isEastApp)) continue;
    const ringHalfW = node.inc.reduce((m, it) => (it.edge.isRoundaboutRing ? Math.max(m, it.edge.halfW) : m), 2.0);

    for (const it of node.inc) {
      const ed = it.edge;
      if (ed.isRoundaboutRing || ed.tier === 'highway' || ed.len < 8.0) continue;

      // Hong Kong roundabouts circulate CLOCKWISE around rbCenter:
      // vCW = (-rz, rx). A slip arm departing along vCW (dot > 0.36) is a one-way EXIT leg
      // and must NOT receive a Give-Way line or backwards entry arrow!
      if (node.rbCenter) {
        const rx = node.x - node.rbCenter[0], rz = node.z - node.rbCenter[1];
        const rl = Math.hypot(rx, rz);
        if (rl > 1.0) {
          const cwX = -rz / rl, cwZ = rx / rl;
          const exitDot = it.tx * cwX + it.tz * cwZ;
          if (exitDot > 0.36) continue;
        }
      }

      // Pull back along the approaching arm from the roundabout ring node
      const pull = ringHalfW + 1.9;
      if (pull + 1.5 > ed.len) continue;
      const lineFromNode = it.end === 0 ? ed.line : [...ed.line].reverse();
      const gwPt = sampleAtDist(lineFromNode, pull);
      if (!gwPt) continue;
      // Approaching travel direction INTO the roundabout is opposite of lineFromNode tangent
      const fx = -gwPt.fx, fz = -gwPt.fz;

      if (ed.tier === 'campus' && campusWhite) {
        emitGiveWayLine(campusWhite, gwPt.x, gwPt.z, fx, fz, 0.16, ed.halfW - 0.30);
        if (ed.len >= pull + 5.2) {
          const triPt = sampleAtDist(lineFromNode, pull + 2.8);
          if (triPt) emitGiveWayTriangle(campusWhite, triPt.x, triPt.z, -triPt.fx, -triPt.fz, ed.halfW * 0.5);
        }
        if (ed.len >= pull + 11.5) {
          const arrPt = sampleAtDist(lineFromNode, pull + 7.8);
          const clearZebra = !ed.zebraPauses.some(([a, b]) => {
            const sOrig = it.end === 0 ? pull + 7.8 : ed.len - (pull + 7.8);
            return sOrig >= a - 2 && sOrig <= b + 2;
          });
          if (arrPt && clearZebra) {
            emitLaneArrow(campusWhite, arrPt.x, arrPt.z, -arrPt.fx, -arrPt.fz, ed.halfW * 0.5, 'roundabout_left');
          }
        }
      } else if (ed.tier === 'service' && serviceWhite) {
        emitGiveWayLine(serviceWhite, gwPt.x, gwPt.z, fx, fz, -(ed.halfW - 0.25), ed.halfW - 0.25);
      }
    }
  }

  // 3. T-Junction minor-arm Give-Way / Stop lines & verified T-junction split arrows
  for (const node of nodes) {
    if (node.isRoundaboutNode || node.inc.length !== 3 || !inCampus(node.x, node.z)) continue;
    if (node.inc.some((it) => it.edge.overpass || it.edge.isFkh || it.edge.isEastApp || it.edge.isBend)) continue;

    // Find the two most collinear arms forming the major through road
    let bestPair = null, bestCollinear = -1;
    for (let i = 0; i < 3; i++) {
      for (let j = i + 1; j < 3; j++) {
        const dot = -(node.inc[i].tx * node.inc[j].tx + node.inc[i].tz * node.inc[j].tz);
        if (dot > bestCollinear) { bestCollinear = dot; bestPair = [i, j]; }
      }
    }
    if (!bestPair || bestCollinear < 0.78) continue;
    const minorIdx = 3 - bestPair[0] - bestPair[1];
    const majorA = node.inc[bestPair[0]];
    const majorB = node.inc[bestPair[1]];
    const minor = node.inc[minorIdx];
    const majRank = Math.min(TIER_RANK[majorA.edge.tier], TIER_RANK[majorB.edge.tier]);
    const minRank = TIER_RANK[minor.edge.tier];
    if (minRank > majRank) continue;
    if (majRank < 2) continue;

    const dotMin = Math.abs(minor.tx * majorA.tx + minor.tz * majorA.tz);
    if (dotMin > 0.67) continue;

    const majHalfW = Math.max(majorA.edge.halfW, majorB.edge.halfW);
    const pull = majHalfW + 1.45;
    if (minor.edge.len < pull + 3.0) continue;

    const lineFromNode = minor.end === 0 ? minor.edge.line : [...minor.edge.line].reverse();
    const gwPt = sampleAtDist(lineFromNode, pull);
    if (!gwPt) continue;
    const fx = -gwPt.fx, fz = -gwPt.fz;

    if (minor.edge.tier === 'campus' && campusWhite) {
      if (majRank === 3) {
        emitStopLine(campusWhite, gwPt.x, gwPt.z, fx, fz, 0.16, minor.edge.halfW - 0.30);
      } else {
        emitGiveWayLine(campusWhite, gwPt.x, gwPt.z, fx, fz, 0.16, minor.edge.halfW - 0.30);
        if (minor.edge.len >= pull + 5.2) {
          const triPt = sampleAtDist(lineFromNode, pull + 2.8);
          if (triPt) emitGiveWayTriangle(campusWhite, triPt.x, triPt.z, -triPt.fx, -triPt.fz, minor.edge.halfW * 0.5);
        }
      }
      if (minor.edge.len >= pull + 12.0) {
        const arrS = pull + 7.6;
        const sOrig = minor.end === 0 ? arrS : minor.edge.len - arrS;
        const clearZebra = !minor.edge.zebraPauses.some(([a, b]) => sOrig >= a - 2.2 && sOrig <= b + 2.2);
        if (clearZebra) {
          const arrPt = sampleAtDist(lineFromNode, arrS);
          if (arrPt) emitLaneArrow(campusWhite, arrPt.x, arrPt.z, -arrPt.fx, -arrPt.fz, minor.edge.halfW * 0.5, 'split_lr');
        }
      }
    } else if (minor.edge.tier === 'service' && majRank >= 2 && serviceWhite) {
      emitGiveWayLine(serviceWhite, gwPt.x, gwPt.z, fx, fz, -(minor.edge.halfW - 0.25), minor.edge.halfW - 0.25);
    }
  }
}

// ---------------- Main Unified Ground Road Buffer Builder ----------------

export function buildGroundRoadBuffers(roadsData, campusOutline, sampleRaw, grid, isOverpassSpan) {
  const bend = yiaContinuation(roadsData);
  const topo = analyzeRoadTopology(roadsData, isOverpassSpan, bend, campusOutline);
  const layers = {};
  const transfer = [];

  const decks = {};
  const edgesSurf = {};
  const marksSurf = {};
  const stairsMap = {};

  for (const [tier, spec] of Object.entries(ROAD_TIERS)) {
    const lines = roadsData[tier];
    if (!lines?.length) continue;
    const stairs = tier === 'steps' ? stairUV(spec.width, sampleRaw) : null;
    const clip = tier === 'footpath' || tier === 'steps' ? outsideMall : null;
    decks[tier] = makeRawSurface(sampleRaw, grid, stairs?.onVertex || null, clip);
    edgesSurf[tier] = makeRawSurface(sampleRaw, grid, null, clip);
    marksSurf[tier] = (spec.dash || tier === 'rail') ? makeRawSurface(sampleRaw, grid) : null;
    if (stairs) stairsMap[tier] = stairs;
  }

  // Per-tier detail white markings so every marking sits strictly flush (3cm) on its carriageway
  const detailWhiteByTier = {
    campus: decks.campus ? makeRawSurface(sampleRaw, grid) : null,
    service: decks.service ? makeRawSurface(sampleRaw, grid) : null,
  };

  // 1. Emit smooth circular junction curb fillets & collinear width tapers first
  emitJunctionFillets(topo.nodes, decks, edgesSurf);
  emitWidthTapers(topo.nodes, topo.edgeByLine, decks, edgesSurf);

  // 2. Emit all road tiers cleanly
  for (const [tier, spec] of Object.entries(ROAD_TIERS)) {
    const lines = roadsData[tier];
    if (!lines?.length) continue;
    const deck = decks[tier];
    const edgeSurf = edgesSurf[tier];
    const marks = marksSurf[tier];
    const stairs = stairsMap[tier] || null;
    const radius = spec.width / 2;
    const border = radius + spec.edgeExtra;
    const mainEnds = tier === 'campus' && mainRoadEnds(lines);
    const ends = new Set();

    for (let li = 0; li < lines.length; li++) {
      const line = lines[li];
      if (bend?.segments.has(line) || isOverpassSpan(tier, line)) continue;
      if (tier === 'campus' && drawEastApproach(line, deck, edgeSurf, radius, border)) continue;
      const lane = tier === 'campus' && fkhLane(line);
      if (lane && drawLaneTaper(lane, mainEnds, radius, border, deck, edgeSurf, stations, cap)) continue;

      const halfWidth = lane ? FKH_RADIUS : radius;
      const curb = lane ? halfWidth + spec.edgeExtra : border;
      const edMeta = topo.edgeByLine.get(line);

      // Visually smooth any sharp interior corners on campus/service without moving junctions
      const geomLine = (tier === 'campus' || tier === 'service') && !lane
        ? roundInteriorCorners(line, tier === 'campus' ? 5.0 : 3.2)
        : (lane || line);

      const chains = splitSharpCorners(geomLine);
      for (let ci = 0; ci < chains.length; ci++) {
        const pts = stations(chains[ci]);
        if (pts.length < 2) continue;
        if (stairs) stairs.draw(deck, pts);
        else strip(deck, pts, halfWidth);
        strip(edgeSurf, pts, curb);
        for (const p of [pts[0], pts[pts.length - 1]]) {
          const key = p.x.toFixed(2) + ',' + p.z.toFixed(2) + ',' + halfWidth;
          if (ends.has(key)) continue;
          ends.add(key);
          cap(deck, p, halfWidth);
          cap(edgeSurf, p, curb);
        }
        if (tier === 'rail' && marks) {
          strip(marks, pts, 0.36, 1.15);
          strip(marks, pts, 0.36, -1.15);
        }
      }

      // Smooth curvature-following center dashes: omitted on FKH single-lane & inside roundabouts,
      // trimmed before junctions & paused cleanly across verified zebra crossings.
      if (!lane && spec.dash && marks && edMeta && !edMeta.isRoundaboutRing) {
        curvedDashes(
          marks,
          geomLine,
          spec.dash[0],
          spec.dash[1],
          spec.dash[2],
          edMeta.trimStart,
          edMeta.trimEnd,
          edMeta.zebraPauses
        );
      }
    }
  }

  // 3. Emit grounded Hong Kong road markings (zebra crossings, Give-Way, stop lines, verified arrows)
  emitHongKongRoadMarkings(topo, detailWhiteByTier);

  // 4. Finalize typed-array geometry buffers for transfer / Three.js wrapping
  for (const tier of Object.keys(ROAD_TIERS)) {
    if (!decks[tier]) continue;
    const edgeBuf = edgesSurf[tier].finish();
    const deckBuf = decks[tier].finish();
    if (stairsMap[tier] && deckBuf) {
      deckBuf.uv = stairsMap[tier].finish();
      transfer.push(deckBuf.uv.buffer);
    }
    const marksBuf = marksSurf[tier] ? marksSurf[tier].finish() : null;
    const layerObj = { edge: edgeBuf, deck: deckBuf, marks: marksBuf };
    if (detailWhiteByTier[tier]) {
      const dwBuf = detailWhiteByTier[tier].finish();
      if (dwBuf) {
        layerObj.detailWhite = dwBuf;
        transfer.push(dwBuf.positions.buffer, dwBuf.indices.buffer);
      }
    }
    layers[tier] = layerObj;
    if (edgeBuf) transfer.push(edgeBuf.positions.buffer, edgeBuf.indices.buffer);
    if (deckBuf) transfer.push(deckBuf.positions.buffer, deckBuf.indices.buffer);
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
    if (boundary) transfer.push(boundary.positions.buffer, boundary.indices.buffer);
  }

  return {
    layers,
    boundary,
    transfer,
    crossings: topo.crossings.map((c) => [c.x, c.z]),
    stats: {
      roundaboutEdges: topo.edges.filter((e) => e.isRoundaboutRing).length,
      crossings: topo.crossings.length,
    },
  };
}

// ---------------- Deferred HK Shuttle Bus Stop Bay Markings ----------------
// Built once after data/shuttle.json loads lazily -> 1 single merged yellow marking buffer.

export function buildShuttleStopBayBuffer(shuttleData, roadsData, sampleRaw, grid, isOverpassSpan, crossings = []) {
  const stops = shuttleData?.shuttleStops || [];
  const routes = shuttleData?.shuttleRoutes || [];
  if (!stops.length || !roadsData) return null;

  const surfaces = {
    campus: makeRawSurface(sampleRaw, grid),
    service: makeRawSurface(sampleRaw, grid),
  };
  const segs = [];
  for (const tier of ['campus', 'service']) {
    const halfW = ROAD_TIERS[tier].width * 0.5;
    for (const line of roadsData[tier] || []) {
      if (!line || line.length < 2 || isOverpassSpan(tier, line)) continue;
      const isFkh = tier === 'campus' && Boolean(fkhLane(line));
      const hw = isFkh ? FKH_RADIUS : halfW;
      for (let i = 1; i < line.length; i++) {
        const ax = line[i - 1][0], az = line[i - 1][1], bx = line[i][0], bz = line[i][1];
        const dx = bx - ax, dz = bz - az;
        const len = Math.hypot(dx, dz);
        if (len > 0.4) segs.push({ tier, hw, ax, az, bx, bz, ux: dx / len, uz: dz / len, len });
      }
    }
  }

  const placed = [];
  for (const stop of stops) {
    let best = null, bestD = 9.0;
    for (let i = 0; i < segs.length; i++) {
      const s = segs[i];
      const t = Math.max(0, Math.min(s.len, (stop.x - s.ax) * s.ux + (stop.z - s.az) * s.uz));
      const px = s.ax + t * s.ux, pz = s.az + t * s.uz;
      const d = Math.hypot(stop.x - px, stop.z - pz);
      if (d < bestD) { bestD = d; best = { s, px, pz }; }
    }
    if (!best) continue;
    let { px, pz } = best;
    const { s } = best;
    const surface = surfaces[s.tier];
    if (!surface) continue;

    if (placed.some((p) => Math.hypot(p.x - px, p.z - pz) < 7.5)) continue;

    let fx = s.ux, fz = s.uz;
    for (const rt of routes) {
      if (!rt.stops?.some((st) => st.id === stop.id)) continue;
      const path = rt.path;
      let rd = Infinity, rfx = 0, rfz = 0;
      for (let i = 1; i < path.length; i++) {
        const dx = path[i][0] - path[i - 1][0], dz = path[i][1] - path[i - 1][1];
        const l = Math.hypot(dx, dz);
        if (l < 0.2) continue;
        const t = Math.max(0, Math.min(1, ((px - path[i - 1][0]) * dx + (pz - path[i - 1][1]) * dz) / (l * l)));
        const d = Math.hypot(px - (path[i - 1][0] + dx * t), pz - (path[i - 1][1] + dz * t));
        if (d < rd) { rd = d; rfx = dx / l; rfz = dz / l; }
      }
      if (rd < 6.0 && rfx * fx + rfz * fz < 0) {
        fx = -fx; fz = -fz;
      }
      break;
    }

    const lx = fz, lz = -fx;
    const sideDot = (stop.x - px) * lx + (stop.z - pz) * lz;
    const baySign = sideDot >= 0 ? 1 : -1;

    const bayLen = stop.kind === 'minibus' ? 8.2 : 10.8;
    const halfL = bayLen * 0.5;

    // Keep yellow shuttle bays strictly clear of zebra crossings (slide downstream/upstream if adjacent)
    if (crossings.length) {
      let clash = crossings.find((c) => Math.hypot(c[0] - px, c[1] - pz) < halfL + 2.8);
      if (clash) {
        const along = (px - clash[0]) * fx + (pz - clash[1]) * fz;
        const pushDir = along >= 0 ? 1 : -1;
        const need = (halfL + 3.2) - Math.abs(along);
        const shift = Math.min(7.5, Math.max(0, need));
        px += fx * (pushDir * shift);
        pz += fz * (pushDir * shift);
        if (crossings.some((c) => Math.hypot(c[0] - px, c[1] - pz) < halfL + 2.2)) continue;
      }
    }

    const bayDepth = s.hw >= 3.0 ? 2.15 : Math.min(1.65, s.hw * 1.45);
    const outerLat = baySign * (s.hw - 0.16);
    const innerLat = baySign * (s.hw - 0.16 - bayDepth);
    const lMin = Math.min(outerLat, innerLat);
    const lMax = Math.max(outerLat, innerLat);
    const stroke = 0.17;
    const taper = 1.35;

    markQuad(surface, px, pz, fx, fz, -(halfL - taper), halfL - taper,
      innerLat - stroke * 0.5, innerLat + stroke * 0.5);
    const kerbBase = outerLat - baySign * 0.10;
    for (let u = -halfL; u < halfL - 0.4; u += 1.45) {
      markQuad(surface, px, pz, fx, fz, u, Math.min(halfL, u + 0.90), kerbBase - 0.08, kerbBase + 0.08);
    }
    const pt = (u, l) => [px + fx * u + lx * l, pz + fz * u + lz * l];
    for (const endSign of [-1, 1]) {
      const uOut = endSign * halfL;
      const uIn = endSign * (halfL - taper);
      const du = uIn - uOut, dl = innerLat - outerLat;
      const dlLen = Math.hypot(du, dl) || 1;
      const nu = (-dl / dlLen) * (stroke * 0.5);
      const nl = (du / dlLen) * (stroke * 0.5);
      surface.quad(
        pt(uOut - nu, outerLat - nl),
        pt(uIn - nu, innerLat - nl),
        pt(uIn + nu, innerLat + nl),
        pt(uOut + nu, outerLat + nl)
      );
    }
    const midLat = (lMin + lMax) * 0.5;
    markQuad(surface, px, pz, fx, fz, -0.95, -0.78, midLat - 0.48, midLat + 0.48);
    markQuad(surface, px, pz, fx, fz, 0.78, 0.95, midLat - 0.48, midLat + 0.48);

    placed.push({ x: px, z: pz });
  }

  return {
    campus: surfaces.campus.finish(),
    service: surfaces.service.finish(),
    count: placed.length,
  };
}
