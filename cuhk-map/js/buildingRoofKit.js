// Pure geometric & architectural detail generator for ordinary CUHK campus buildings.
// Loaded lazily after the opening flight as part of the campus-building-details pack.
// Guarantees:
//  - Parapets follow true polygon outlines & courtyard holes with clamped miters.
//  - Setbacks, penthouses, HVAC, skylights, and vents are mathematically verified
//    inside the roof solid (never floating or overhanging edges/courtyards).
//  - Ground-level entrance canopies, plinths & colonnade piers check road, footpath,
//    neighboring-building, and slope clearances before placement.

import * as THREE from 'three';
import { ARCH } from './buildingStyle.js';

const tmpColor = new THREE.Color();
const ROAD_CLEARANCE = {
  highway: 8.8,
  campus: 4.6,
  service: 3.1,
  footpath: 1.9,
  steps: 1.9,
  rail: 6.8,
};

// ---------------- Polygon & Spatial Math ----------------

export function cleanRing(ring) {
  if (!ring || ring.length < 3) return [];
  const out = [];
  for (let i = 0; i < ring.length; i++) {
    const p = ring[i];
    const prev = out[out.length - 1];
    if (!prev || Math.hypot(p[0] - prev[0], p[1] - prev[1]) > 0.12) {
      out.push([p[0], p[1]]);
    }
  }
  while (out.length > 2 && Math.hypot(out[0][0] - out[out.length - 1][0], out[0][1] - out[out.length - 1][1]) <= 0.12) {
    out.pop();
  }
  return out;
}

export function signedArea(ring) {
  let a = 0;
  const n = ring.length;
  for (let i = 0, j = n - 1; i < n; j = i++) {
    a += ring[j][0] * ring[i][1] - ring[i][0] * ring[j][1];
  }
  return a * 0.5;
}

export function pointInRing(x, z, ring) {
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

export function pointInPoly(x, z, outer, holes) {
  if (!pointInRing(x, z, outer)) return false;
  if (holes) {
    for (let k = 0; k < holes.length; k++) {
      if (pointInRing(x, z, holes[k])) return false;
    }
  }
  return true;
}

function pointSegDistSq(px, pz, ax, az, bx, bz) {
  const dx = bx - ax, dz = bz - az;
  const l2 = dx * dx + dz * dz;
  if (l2 < 1e-8) return (px - ax) ** 2 + (pz - az) ** 2;
  let t = ((px - ax) * dx + (pz - az) * dz) / l2;
  if (t < 0) t = 0;
  else if (t > 1) t = 1;
  const qx = ax + t * dx, qz = az + t * dz;
  return (px - qx) ** 2 + (pz - qz) ** 2;
}

function distToRing(px, pz, ring) {
  let best = Infinity;
  const n = ring.length;
  for (let i = 0, j = n - 1; i < n; j = i++) {
    const d2 = pointSegDistSq(px, pz, ring[j][0], ring[j][1], ring[i][0], ring[i][1]);
    if (d2 < best) best = d2;
  }
  return Math.sqrt(best);
}

export function distToBoundary(px, pz, outer, holes) {
  let d = distToRing(px, pz, outer);
  if (holes) {
    for (let k = 0; k < holes.length; k++) {
      const dh = distToRing(px, pz, holes[k]);
      if (dh < d) d = dh;
    }
  }
  return d;
}

// Compute dominant orthogonal building axis (mod pi/2) weighted by edgeLen^2
export function dominantAngle(ring) {
  let sx = 0, sy = 0;
  const n = ring.length;
  for (let i = 0; i < n; i++) {
    const a = ring[i], b = ring[(i + 1) % n];
    const dx = b[0] - a[0], dz = b[1] - a[1];
    const l2 = dx * dx + dz * dz;
    if (l2 < 1.0) continue;
    const ang = Math.atan2(dz, dx) * 4;
    sx += Math.cos(ang) * l2;
    sy += Math.sin(ang) * l2;
  }
  if (sx === 0 && sy === 0) return 0;
  let theta = Math.atan2(sy, sx) * 0.25;
  while (theta < 0) theta += Math.PI * 0.5;
  while (theta >= Math.PI * 0.5) theta -= Math.PI * 0.5;
  return theta;
}

// Verify an oriented rectangle (cx, cz, theta, w, d) lies completely inside roof solid
// with at least `margin` clearance from every outer wall & courtyard hole.
function rectFitsInside(cx, cz, cosT, sinT, w, d, outer, holes, margin) {
  const hw = w * 0.5, hd = d * 0.5;
  const nx = Math.max(2, Math.ceil(w / 4.5));
  const nz = Math.max(2, Math.ceil(d / 4.5));
  for (let ix = 0; ix <= nx; ix++) {
    const lu = -hw + (w * ix) / nx;
    for (let iz = 0; iz <= nz; iz++) {
      // Check perimeter densely, and interior sample grid for courtyards
      const onEdge = ix === 0 || ix === nx || iz === 0 || iz === nz;
      if (!onEdge && holes.length === 0 && nx > 2 && nz > 2 && ((ix + iz) & 1)) continue;
      const lv = -hd + (d * iz) / nz;
      const px = cx + lu * cosT - lv * sinT;
      const pz = cz + lu * sinT + lv * cosT;
      if (!pointInPoly(px, pz, outer, holes)) return false;
      if (distToBoundary(px, pz, outer, holes) < margin) return false;
    }
  }
  return true;
}

function fitSafeRect(cx, cz, theta, wantW, wantD, outer, holes, margin = 1.15, minDim = 2.6) {
  const cosT = Math.cos(theta), sinT = Math.sin(theta);
  const scales = [1.0, 0.86, 0.72, 0.58, 0.46];
  for (const sc of scales) {
    const w = wantW * sc, d = wantD * sc;
    if (w >= minDim && d >= minDim && rectFitsInside(cx, cz, cosT, sinT, w, d, outer, holes, margin)) {
      return { cx, cz, theta, w, d };
    }
    if (Math.abs(wantW - wantD) > 0.6 && d >= minDim && w >= minDim &&
      rectFitsInside(cx, cz, cosT, sinT, d, w, outer, holes, margin)) {
      return { cx, cz, theta, w: d, d: w };
    }
  }
  return null;
}

// Find up to `maxCount` deepest interior anchor points across the building's roof wings.
function findRoofAnchors(outer, holes, theta, maxCount = 3) {
  const cosT = Math.cos(theta), sinT = Math.sin(theta);
  let uMin = Infinity, uMax = -Infinity, vMin = Infinity, vMax = -Infinity;
  for (const [x, z] of outer) {
    const u = x * cosT + z * sinT;
    const v = -x * sinT + z * cosT;
    if (u < uMin) uMin = u;
    if (u > uMax) uMax = u;
    if (v < vMin) vMin = v;
    if (v > vMax) vMax = v;
  }
  const spanU = uMax - uMin, spanV = vMax - vMin;
  if (spanU < 4.5 || spanV < 4.5) return [];

  const stepU = Math.max(2.0, spanU / 18);
  const stepV = Math.max(2.0, spanV / 18);
  const cands = [];
  for (let u = uMin + stepU * 0.5; u < uMax; u += stepU) {
    for (let v = vMin + stepV * 0.5; v < vMax; v += stepV) {
      const x = u * cosT - v * sinT;
      const z = u * sinT + v * cosT;
      if (!pointInPoly(x, z, outer, holes)) continue;
      const clear = distToBoundary(x, z, outer, holes);
      if (clear >= 2.2) cands.push({ x, z, clear });
    }
  }
  if (!cands.length) return [];
  cands.sort((a, b) => b.clear - a.clear);

  const chosen = [];
  for (const c of cands) {
    let ok = true;
    for (const prev of chosen) {
      const minSep = Math.max(12.0, (prev.clear + c.clear) * 0.85);
      if (Math.hypot(c.x - prev.x, c.z - prev.z) < minSep) { ok = false; break; }
    }
    if (ok) {
      chosen.push(c);
      if (chosen.length >= maxCount) break;
    }
  }
  return chosen;
}

// Compute a safe inward-offset ring for true-outline parapets (or outward for courtyard holes).
function offsetRing(ring, offset, inward, outer, holes) {
  const n = ring.length;
  if (n < 3) return null;
  const s = signedArea(ring) >= 0 ? 1 : -1;
  const dirSign = inward ? s : -s;
  const norms = [];
  for (let i = 0; i < n; i++) {
    const a = ring[i], b = ring[(i + 1) % n];
    const dx = b[0] - a[0], dz = b[1] - a[1];
    const l = Math.hypot(dx, dz) || 1;
    norms.push([(-dz / l) * dirSign, (dx / l) * dirSign]);
  }
  const inner = [];
  const maxMiter = offset * 1.75;
  for (let i = 0; i < n; i++) {
    const nPrev = norms[(i - 1 + n) % n];
    const nCurr = norms[i];
    let bx = nPrev[0] + nCurr[0], bz = nPrev[1] + nCurr[1];
    const bl = Math.hypot(bx, bz);
    let ox, oz;
    if (bl < 0.25) {
      ox = nCurr[0] * offset;
      oz = nCurr[1] * offset;
    } else {
      bx /= bl; bz /= bl;
      const denom = Math.max(0.45, bx * nCurr[0] + bz * nCurr[1]);
      const dist = Math.min(maxMiter, offset / denom);
      ox = bx * dist;
      oz = bz * dist;
    }
    let ix = ring[i][0] + ox;
    let iz = ring[i][1] + oz;
    if (!pointInPoly(ix, iz, outer, holes)) {
      // Narrow acute wing: pull back halfway so parapet never crosses outside polygon
      ix = ring[i][0] + ox * 0.35;
      iz = ring[i][1] + oz * 0.35;
      if (!pointInPoly(ix, iz, outer, holes)) {
        ix = ring[i][0];
        iz = ring[i][1];
      }
    }
    inner.push([ix, iz]);
  }
  return inner;
}

// ---------------- Spatial Road & Neighbor Clearance Grid ----------------

export function buildClearanceIndex(roadsData, campusBuildings) {
  const CELL = 40;
  const roadGrid = new Map();
  const bldgGrid = new Map();

  function addSegToGrid(grid, x0, z0, x1, z1, pad, item) {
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

  for (const [tier, hw] of Object.entries(ROAD_CLEARANCE)) {
    const lines = roadsData?.[tier];
    if (!lines) continue;
    for (const line of lines) {
      for (let i = 0; i + 1 < line.length; i++) {
        const a = line[i], b = line[i + 1];
        const seg = { x0: a[0], z0: a[1], x1: b[0], z1: b[1], hw };
        addSegToGrid(roadGrid, a[0], a[1], b[0], b[1], hw + 4, seg);
      }
    }
  }

  for (const b of campusBuildings) {
    if (!b.o || b.o.length < 3) continue;
    let x0 = Infinity, x1 = -Infinity, z0 = Infinity, z1 = -Infinity;
    for (const [x, z] of b.o) {
      if (x < x0) x0 = x; if (x > x1) x1 = x;
      if (z < z0) z0 = z; if (z > z1) z1 = z;
    }
    const entry = { id: b.id, ring: cleanRing(b.o), x0, x1, z0, z1 };
    addSegToGrid(bldgGrid, x0, z0, x1, z1, 4, entry);
  }

  function isPointClear(x, z, selfId, roadMargin = 0.85, bldgMargin = 1.3) {
    const key = `${Math.floor(x / CELL)},${Math.floor(z / CELL)}`;
    const segs = roadGrid.get(key);
    if (segs) {
      for (let i = 0; i < segs.length; i++) {
        const s = segs[i];
        const lim = s.hw + roadMargin;
        if (pointSegDistSq(x, z, s.x0, s.z0, s.x1, s.z1) < lim * lim) return false;
      }
    }
    const bldgs = bldgGrid.get(key);
    if (bldgs) {
      for (let i = 0; i < bldgs.length; i++) {
        const ob = bldgs[i];
        if (ob.id === selfId) continue;
        if (x < ob.x0 - bldgMargin || x > ob.x1 + bldgMargin || z < ob.z0 - bldgMargin || z > ob.z1 + bldgMargin) continue;
        if (pointInRing(x, z, ob.ring) || distToRing(x, z, ob.ring) < bldgMargin) return false;
      }
    }
    return true;
  }

  function nearestRoadDist(x, z) {
    const cx = Math.floor(x / CELL), cz = Math.floor(z / CELL);
    let best = Infinity;
    for (let dx = -1; dx <= 1; dx++) {
      for (let dz = -1; dz <= 1; dz++) {
        const segs = roadGrid.get(`${cx + dx},${cz + dz}`);
        if (!segs) continue;
        for (let i = 0; i < segs.length; i++) {
          const s = segs[i];
          const d = Math.sqrt(pointSegDistSq(x, z, s.x0, s.z0, s.x1, s.z1)) - s.hw;
          if (d < best) best = d;
        }
      }
    }
    return best;
  }

  return { isPointClear, nearestRoadDist };
}

// ---------------- Indexed Flat-Shaded Architectural Batch ----------------

export class DetailBatch {
  positions = [];
  normals = [];
  colors = [];
  localAo = [];
  bldgIdx = [];
  matType = [];
  indices = [];
  triOwners = [];

  pushQuad(p0, p1, p2, p3, nx, ny, nz, color, ao0, ao1, ao2, ao3, bIdx, mType = 0) {
    tmpColor.set(color);
    const r = tmpColor.r, g = tmpColor.g, b = tmpColor.b;
    const base = this.positions.length / 3;
    const pts = [p0, p1, p2, p3];
    const aos = [ao0, ao1, ao2, ao3];
    for (let i = 0; i < 4; i++) {
      const p = pts[i];
      this.positions.push(p[0], p[1], p[2]);
      this.normals.push(nx, ny, nz);
      this.colors.push(r, g, b);
      this.localAo.push(aos[i]);
      this.bldgIdx.push(bIdx);
      this.matType.push(mType);
    }
    this.indices.push(base, base + 1, base + 2, base, base + 2, base + 3);
    this.triOwners.push(bIdx, bIdx);
  }

  // Oriented box resting on y0..y1 (skips bottom cap by default to save tris & avoid z-fighting).
  addBox(cx, y0, cz, w, h, d, theta, wallCol, topCol, bIdx, opts = {}) {
    const {
      mTypeWall = 0,
      mTypeTop = 0,
      baseAo = 0.24,
      withBottom = false,
      bottomAo = 0.36,
    } = opts;
    const hw = w * 0.5, hd = d * 0.5;
    const c = Math.cos(theta), s = Math.sin(theta);
    const y1 = y0 + h;

    // 4 corners in CCW order when viewed from +Y (right-handed: +X east, +Y up, +Z south)
    // Corner layout in local (u, v): (-hw, +hd), (+hw, +hd), (+hw, -hd), (-hw, -hd)
    const pt = (u, v, y) => [cx + u * c - v * s, y, cz + u * s + v * c];
    const b0 = pt(-hw, +hd, y0), b1 = pt(+hw, +hd, y0), b2 = pt(+hw, -hd, y0), b3 = pt(-hw, -hd, y0);
    const t0 = pt(-hw, +hd, y1), t1 = pt(+hw, +hd, y1), t2 = pt(+hw, -hd, y1), t3 = pt(-hw, -hd, y1);

    // Outward face normals (rotated by theta around Y: local +v -> (-s, 0, c), local +u -> (c, 0, s))
    this.pushQuad(b0, b1, t1, t0, -s, 0, c, wallCol, baseAo, baseAo, 0, 0, bIdx, mTypeWall);
    this.pushQuad(b1, b2, t2, t1, c, 0, s, wallCol, baseAo, baseAo, 0, 0, bIdx, mTypeWall);
    this.pushQuad(b2, b3, t3, t2, s, 0, -c, wallCol, baseAo, baseAo, 0, 0, bIdx, mTypeWall);
    this.pushQuad(b3, b0, t0, t3, -c, 0, -s, wallCol, baseAo, baseAo, 0, 0, bIdx, mTypeWall);
    // Top cap (+Y)
    this.pushQuad(t0, t1, t2, t3, 0, 1, 0, topCol, 0, 0, 0, 0, bIdx, mTypeTop);
    if (withBottom) {
      this.pushQuad(b3, b2, b1, b0, 0, -1, 0, wallCol, bottomAo, bottomAo, bottomAo, bottomAo, bIdx, mTypeWall);
    }
  }

  // Oriented hexagonal/octagonal vent or short cylindrical stack
  addCylinder(cx, y0, cz, r, h, wallCol, topCol, bIdx, sides = 6, mType = 2) {
    const y1 = y0 + h;
    for (let i = 0; i < sides; i++) {
      const a0 = (i / sides) * Math.PI * 2;
      const a1 = ((i + 1) / sides) * Math.PI * 2;
      const c0 = Math.cos(a0), s0 = Math.sin(a0);
      const c1 = Math.cos(a1), s1 = Math.sin(a1);
      const am = (a0 + a1) * 0.5;
      const nx = Math.cos(am), nz = Math.sin(am);
      // Order so (p1-p0) x (p2-p0) points outward (+nx, 0, +nz)
      const p0 = [cx + r * c1, y0, cz + r * s1];
      const p1 = [cx + r * c0, y0, cz + r * s0];
      const p2 = [cx + r * c0, y1, cz + r * s0];
      const p3 = [cx + r * c1, y1, cz + r * s1];
      this.pushQuad(p0, p1, p2, p3, nx, 0, nz, wallCol, 0.22, 0.22, 0, 0, bIdx, mType);
    }
    // Top cap fan
    tmpColor.set(topCol);
    const cr = tmpColor.r, cg = tmpColor.g, cb = tmpColor.b;
    const center = this.positions.length / 3;
    this.positions.push(cx, y1, cz);
    this.normals.push(0, 1, 0);
    this.colors.push(cr, cg, cb);
    this.localAo.push(0);
    this.bldgIdx.push(bIdx);
    this.matType.push(mType);
    for (let i = 0; i < sides; i++) {
      const a = (i / sides) * Math.PI * 2;
      this.positions.push(cx + r * Math.cos(a), y1, cz + r * Math.sin(a));
      this.normals.push(0, 1, 0);
      this.colors.push(cr, cg, cb);
      this.localAo.push(0);
      this.bldgIdx.push(bIdx);
      this.matType.push(mType);
    }
    for (let i = 0; i < sides; i++) {
      const i0 = center + 1 + i;
      const i1 = center + 1 + ((i + 1) % sides);
      // +Y upward winding in right-handed (x, y, z): center -> i1 -> i0
      this.indices.push(center, i1, i0);
      this.triOwners.push(bIdx);
    }
  }

  finish() {
    if (!this.indices.length) return null;
    const geom = new THREE.BufferGeometry();
    geom.setAttribute('position', new THREE.Float32BufferAttribute(this.positions, 3));
    geom.setAttribute('normal', new THREE.Float32BufferAttribute(this.normals, 3));
    geom.setAttribute('color', new THREE.Float32BufferAttribute(this.colors, 3));
    geom.setAttribute('aLocalAo', new THREE.Float32BufferAttribute(this.localAo, 1));
    geom.setAttribute('aBldgIdx', new THREE.Float32BufferAttribute(this.bldgIdx, 1));
    geom.setAttribute('aMatType', new THREE.Float32BufferAttribute(this.matType, 1));
    geom.setIndex(this.indices);
    geom.computeBoundingSphere();
    return { geom, triOwners: new Uint16Array(this.triOwners) };
  }
}

// ---------------- Architectural Color Palette Helpers ----------------

function buildingPalette(collegeColor) {
  const base = collegeColor.clone();
  const wallLight = base.clone().lerp(new THREE.Color('#f2f4f7'), 0.24);
  const parapetOut = base.clone().lerp(new THREE.Color('#eef1f5'), 0.28);
  const parapetIn = base.clone().lerp(new THREE.Color('#cfd6de'), 0.36).multiplyScalar(0.88);
  const coping = base.clone().lerp(new THREE.Color('#f3f5f7'), 0.54);
  const penthouseWall = base.clone().lerp(new THREE.Color('#edf0f4'), 0.44);
  const penthouseTop = base.clone().lerp(new THREE.Color('#f6f7f9'), 0.66);
  const equipLight = new THREE.Color('#d7dde3');
  const equipTop = new THREE.Color('#e6ebf0');
  const louverDark = new THREE.Color('#5a6774');
  const glassSky = new THREE.Color('#6c89a1');
  const canopyTop = base.clone().lerp(new THREE.Color('#f2f4f7'), 0.62);
  const canopyTrim = new THREE.Color('#697785');
  const plinthStone = base.clone().lerp(new THREE.Color('#b6bec7'), 0.56);
  return {
    base, wallLight, parapetOut, parapetIn, coping, penthouseWall, penthouseTop,
    equipLight, equipTop, louverDark, glassSky, canopyTop, canopyTrim, plinthStone,
  };
}

// ---------------- Parapet Ribbon along True Outline + Holes ----------------

function addParapetForRing(batch, ring, innerRing, y0, h, pal, bIdx, isHole) {
  const n = ring.length;
  const y1 = y0 + h;
  const s = signedArea(ring) >= 0 ? 1 : -1;
  // For outer ring, outward normal is -inward; for courtyard hole, wall faces inward into courtyard
  const outSign = isHole ? s : -s;
  for (let i = 0; i < n; i++) {
    const j = (i + 1) % n;
    const oA = ring[i], oB = ring[j];
    const iA = innerRing[i], iB = innerRing[j];
    const dx = oB[0] - oA[0], dz = oB[1] - oA[1];
    const len = Math.hypot(dx, dz);
    if (len < 0.15) continue;
    const onx = (-dz / len) * outSign;
    const onz = (dx / len) * outSign;

    // Outer face: wind so cross((p1-p0), (p2-p0)) aligns with (onx, 0, onz)
    // Edge vector e = (dx, 0, dz), up = (0, h, 0): e x up = (-h*dz, 0, h*dx) = len*h*(-dz/l, 0, dx/l)
    // So if outSign > 0, (oA->oB->oB_top->oA_top) has normal = (+onx, 0, +onz)!
    if (outSign > 0) {
      batch.pushQuad([oA[0], y0, oA[1]], [oB[0], y0, oB[1]], [oB[0], y1, oB[1]], [oA[0], y1, oA[1]],
        onx, 0, onz, pal.parapetOut, 0.08, 0.08, 0, 0, bIdx, 0);
      // Inner face (opposite normal, with soft base AO on roof deck)
      batch.pushQuad([iB[0], y0, iB[1]], [iA[0], y0, iA[1]], [iA[0], y1, iA[1]], [iB[0], y1, iB[1]],
        -onx, 0, -onz, pal.parapetIn, 0.28, 0.28, 0.04, 0.04, bIdx, 0);
      // Top coping cap (+Y): verify cross(oB-oA, iB-oB).y > 0
      batch.pushQuad([oA[0], y1, oA[1]], [oB[0], y1, oB[1]], [iB[0], y1, iB[1]], [iA[0], y1, iA[1]],
        0, 1, 0, pal.coping, 0, 0, 0, 0, bIdx, 0);
    } else {
      batch.pushQuad([oB[0], y0, oB[1]], [oA[0], y0, oA[1]], [oA[0], y1, oA[1]], [oB[0], y1, oB[1]],
        onx, 0, onz, pal.parapetOut, 0.08, 0.08, 0, 0, bIdx, 0);
      batch.pushQuad([iA[0], y0, iA[1]], [iB[0], y0, iB[1]], [iB[0], y1, iB[1]], [iA[0], y1, iA[1]],
        -onx, 0, -onz, pal.parapetIn, 0.28, 0.28, 0.04, 0.04, bIdx, 0);
      batch.pushQuad([oB[0], y1, oB[1]], [oA[0], y1, oA[1]], [iA[0], y1, iA[1]], [iB[0], y1, iB[1]],
        0, 1, 0, pal.coping, 0, 0, 0, 0, bIdx, 0);
    }
  }
}

// ---------------- Main Building Architectural Detail Generator ----------------

export function buildArchitecturalDetailsForBuilding({
  b, site, style, collegeColor, bIdx, lift1, sampler, clearance, lod1, lod2,
}) {
  const outer = cleanRing(b.o);
  if (outer.length < 3) return;
  const rawHoles = b.id === 'r10266054' && b.i?.length === 1
    ? [...b.i, [[-270.4, -267.6], [-263.6, -267.6], [-263.6, -252.6], [-270.4, -252.6]]]
    : (b.i || []);
  const holes = rawHoles.map(cleanRing).filter((r) => r.length >= 3);

  const topY = b.topY + lift1;
  const h = Number(b.h) || 12;
  const area = Number(b.area) || 200;
  const pal = buildingPalette(collegeColor);
  const arch = style.arch;
  const seed = style.seed;

  // 1. True-outline roof parapet & coping (LOD 1) for buildings >= 6.5m tall
  if (h >= 6.5) {
    const parapetH = arch === ARCH.CIVIC_LOW ? 0.48 : (h >= 24 ? 0.78 : 0.62);
    const parapetT = area < 240 ? 0.36 : 0.48;
    const innerOuter = offsetRing(outer, parapetT, true, outer, holes);
    if (innerOuter) addParapetForRing(lod1, outer, innerOuter, topY, parapetH, pal, bIdx, false);
    for (const hRing of holes) {
      const innerHole = offsetRing(hRing, parapetT * 0.9, false, outer, holes);
      if (innerHole) addParapetForRing(lod1, hRing, innerHole, topY, parapetH * 0.9, pal, bIdx, true);
    }
  }

  // Find verified interior roof anchors aligned with dominant walls
  const theta = dominantAngle(outer);
  const maxAnchors = area > 2200 ? 3 : (area > 800 ? 2 : 1);
  const anchors = findRoofAnchors(outer, holes, theta, maxAnchors);
  if (!anchors.length) return;

  const cosT = Math.cos(theta), sinT = Math.sin(theta);
  let primaryRoofY = topY;
  let primaryDeck = null;

  // 2. Stepped Setback / Upper Architectural Crown (LOD 1)
  if (style.setback && h >= 12) {
    const sb = style.setback;
    const a0 = anchors[0];
    const span = Math.max(4.5, a0.clear * 1.48);
    let wantW = span * 1.38, wantD = span * 0.98;
    if (sb.kind === 'hospital_crown') { wantW = span * 1.45; wantD = span * 1.05; }
    else if (sb.kind === 'stage_house') { wantW = span * 1.12; wantD = span * 0.94; }
    else if (sb.kind === 'library_lantern') { wantW = span * 1.05; wantD = span * 0.95; }

    const fitted = fitSafeRect(a0.x, a0.z, theta, wantW, wantD, outer, holes, Math.max(1.5, sb.inset * 0.52), 4.0);
    if (fitted) {
      const sh = sb.height;
      // Lower setback massing matching college hue
      const bodyH = sb.glazed ? sh * 0.42 : sh * 0.86;
      lod1.addBox(fitted.cx, topY, fitted.cz, fitted.w, bodyH, fitted.d, theta, pal.wallLight, pal.penthouseTop, bIdx, {
        baseAo: 0.30,
      });
      if (sb.glazed) {
        // Recessed clerestory glazing band (mType = 1 -> subtle sky reflection + gentle night glow)
        const glassH = sh * 0.38;
        lod1.addBox(fitted.cx, topY + bodyH, fitted.cz, fitted.w - 0.35, glassH, fitted.d - 0.35, theta, pal.glassSky, pal.penthouseTop, bIdx, {
          mTypeWall: 1, baseAo: 0.14,
        });
        // Crisp overhanging architectural roof fascia cap
        const capH = sh * 0.22;
        lod1.addBox(fitted.cx, topY + bodyH + glassH, fitted.cz, fitted.w + 0.32, capH, fitted.d + 0.32, theta, pal.coping, pal.penthouseTop, bIdx, {
          baseAo: 0.10, withBottom: true, bottomAo: 0.34,
        });
      } else {
        // Crisp coping rim on solid setback crown
        lod1.addBox(fitted.cx, topY + bodyH, fitted.cz, fitted.w + 0.18, sh * 0.14, fitted.d + 0.18, theta, pal.coping, pal.penthouseTop, bIdx, {
          baseAo: 0.08,
        });
      }
      primaryRoofY = topY + sh;
      primaryDeck = fitted;
    }

    // Secondary wing stepped volume on huge/multi-wing setback buildings (CUHKMC, LSB, IBSB)
    if (anchors.length > 1 && (sb.kind === 'hospital_crown' || sb.kind === 'courtyard_crown')) {
      const a1 = anchors[1];
      const f1 = fitSafeRect(a1.x, a1.z, theta, a1.clear * 1.32, a1.clear * 0.92, outer, holes, 1.5, 3.6);
      if (f1) {
        const sh1 = sb.height * 0.82;
        lod1.addBox(f1.cx, topY, f1.cz, f1.w, sh1 * 0.82, f1.d, theta, pal.wallLight, pal.penthouseTop, bIdx, { baseAo: 0.28 });
        lod1.addBox(f1.cx, topY + sh1 * 0.82, f1.cz, f1.w + 0.16, sh1 * 0.18, f1.d + 0.16, theta, pal.coping, pal.penthouseTop, bIdx, { baseAo: 0.06 });
      }
    }
  }

  // 3. Archetype-Distinct Rooftop Equipment & Core Combinations (LOD 1 cores + LOD 2 fine gear)
  const occupied = [];
  const markOccupied = (x, z, r) => occupied.push({ x, z, r });
  const isFree = (x, z, r) => occupied.every((o) => Math.hypot(x - o.x, z - o.z) >= o.r + r);

  // Helper to place a small box offset from an anchor along local axes (du, dv)
  const placeAt = (anchor, du, dv, w, d, margin = 1.15) => {
    const px = anchor.x + du * cosT - dv * sinT;
    const pz = anchor.z + du * sinT + dv * cosT;
    const rad = Math.hypot(w, d) * 0.52;
    if (!isFree(px, pz, rad)) return null;
    if (!rectFitsInside(px, pz, cosT, sinT, w, d, outer, holes, margin)) return null;
    markOccupied(px, pz, rad);
    return { x: px, z: pz, w, d };
  };

  if (arch === ARCH.TEACHING && h >= 10) {
    // TEACHING: Substantial elevator/stair penthouse + louvered equipment screen + skylight + HVAC chillers
    const a0 = anchors[0];
    const baseY0 = primaryDeck ? primaryRoofY : topY;
    const maxW = primaryDeck ? primaryDeck.w * 0.42 : Math.min(11.5, a0.clear * 1.15);
    const maxD = primaryDeck ? primaryDeck.d * 0.42 : Math.min(7.5, a0.clear * 0.82);
    const core = primaryDeck
      ? { cx: primaryDeck.cx, cz: primaryDeck.cz, w: Math.max(3.6, Math.min(7.2, maxW)), d: Math.max(3.0, Math.min(5.2, maxD)) }
      : fitSafeRect(a0.x, a0.z, theta, maxW, maxD, outer, holes, 1.5, 3.2);
    if (core) {
      const ch = Math.min(3.1, Math.max(2.1, h * 0.095));
      lod1.addBox(core.cx, baseY0, core.cz, core.w, ch * 0.84, core.d, theta, pal.penthouseWall, pal.penthouseTop, bIdx, { baseAo: 0.28 });
      // Louvered mechanical band + coping cap
      lod1.addBox(core.cx, baseY0 + ch * 0.52, core.cz, core.w + 0.08, ch * 0.22, core.d + 0.08, theta, pal.louverDark, pal.louverDark, bIdx, {
        mTypeWall: 2, baseAo: 0.08,
      });
      lod1.addBox(core.cx, baseY0 + ch * 0.84, core.cz, core.w + 0.22, ch * 0.16, core.d + 0.22, theta, pal.coping, pal.penthouseTop, bIdx, { baseAo: 0.04 });
      if (!primaryDeck) markOccupied(core.cx, core.cz, Math.hypot(core.w, core.d) * 0.55);
    }

    // Secondary anchor: linear rooftop skylight + HVAC chiller bank (LOD 2)
    const equipAnchor = anchors[1] || a0;
    const eqBaseY = equipAnchor === a0 && primaryDeck ? primaryRoofY : topY;
    const eqMargin = equipAnchor === a0 && primaryDeck ? 1.8 : 1.3;
    const skyOffset = equipAnchor === a0 ? (a0.clear * 0.48) : 0;
    const sky = placeAt(equipAnchor, skyOffset, 0, Math.min(7.8, equipAnchor.clear * 0.9), Math.min(3.6, equipAnchor.clear * 0.46), eqMargin);
    if (sky) {
      // Framed glass skylight monitor (mTypeTop = 1)
      lod2.addBox(sky.x, eqBaseY, sky.z, sky.w, 0.48, sky.d, theta, pal.coping, pal.coping, bIdx, { baseAo: 0.20 });
      lod2.addBox(sky.x, eqBaseY + 0.48, sky.z, sky.w - 0.34, 0.42, sky.d - 0.34, theta, pal.glassSky, pal.glassSky, bIdx, {
        mTypeWall: 1, mTypeTop: 1, baseAo: 0.08,
      });
    }

    // Grouped HVAC equipment pad + aligned chiller bank (clean architectural mechanical deck)
    const hvacAnchor = anchors[anchors.length - 1];
    const hvacY = hvacAnchor === a0 && primaryDeck ? primaryRoofY : topY;
    const padShiftU = hvacAnchor === a0 ? -a0.clear * 0.44 : 0;
    const pad = placeAt(hvacAnchor, padShiftU, 0, 5.8, 2.8, 1.25);
    if (pad) {
      // Low stone equipment plinth curb
      lod2.addBox(pad.x, hvacY, pad.z, pad.w, 0.24, pad.d, theta, pal.penthouseWall, pal.equipTop, bIdx, { baseAo: 0.22 });
      // Two aligned chiller units with louvered fan tops
      for (const side of [-1, 1]) {
        const ux = pad.x + (side * 1.35) * cosT;
        const uz = pad.z + (side * 1.35) * sinT;
        lod2.addBox(ux, hvacY + 0.24, uz, 2.15, 0.98, 1.75, theta, pal.equipLight, pal.equipTop, bIdx, { baseAo: 0.16 });
        lod2.addBox(ux, hvacY + 1.22, uz, 1.65, 0.14, 1.22, theta, pal.louverDark, pal.louverDark, bIdx, {
          mTypeWall: 2, mTypeTop: 2, baseAo: 0.05,
        });
      }
    } else {
      const single = placeAt(hvacAnchor, padShiftU, 0, 2.6, 1.7, 1.15);
      if (single) {
        lod2.addBox(single.x, hvacY, single.z, single.w, 1.02, single.d, theta, pal.equipLight, pal.equipTop, bIdx, { baseAo: 0.22 });
        lod2.addBox(single.x, hvacY + 1.02, single.z, single.w * 0.72, 0.14, single.d * 0.68, theta, pal.louverDark, pal.louverDark, bIdx, {
          mTypeWall: 2, mTypeTop: 2, baseAo: 0.05,
        });
      }
    }
    // Exhaust vents
    for (let i = 0; i < Math.min(2, anchors.length); i++) {
      const vSlot = placeAt(anchors[i], (seed - 0.5) * 3.5, anchors[i].clear * 0.42, 1.1, 1.1, 1.0);
      if (vSlot) lod2.addCylinder(vSlot.x, topY, vSlot.z, 0.42, 0.85, pal.equipLight, pal.louverDark, bIdx, 6, 2);
    }
  } else if (arch === ARCH.HOSTEL && h >= 9) {
    // HOSTEL: Compact twin stair headhouses + neat enclosed water-tank box + small AC clusters & vents
    for (let i = 0; i < Math.min(2, anchors.length); i++) {
      const a = anchors[i];
      const baseY = (i === 0 && primaryDeck) ? primaryRoofY : topY;
      const headW = Math.min(6.2, a.clear * 0.92);
      const headD = Math.min(4.4, a.clear * 0.68);
      const placed = (i === 0 && primaryDeck)
        ? { cx: primaryDeck.cx, cz: primaryDeck.cz, w: Math.min(5.2, primaryDeck.w * 0.45), d: Math.min(3.8, primaryDeck.d * 0.45) }
        : fitSafeRect(a.x, a.z, theta, headW, headD, outer, holes, 1.35, 2.6);
      if (placed) {
        const hh = 2.35 + (i === 0 ? 0.35 : 0);
        lod1.addBox(placed.cx, baseY, placed.cz, placed.w, hh * 0.85, placed.d, theta, pal.penthouseWall, pal.penthouseTop, bIdx, { baseAo: 0.26 });
        lod1.addBox(placed.cx, baseY + hh * 0.85, placed.cz, placed.w + 0.18, hh * 0.15, placed.d + 0.18, theta, pal.coping, pal.penthouseTop, bIdx, { baseAo: 0.04 });
        if (!(i === 0 && primaryDeck)) markOccupied(placed.cx, placed.cz, Math.hypot(placed.w, placed.d) * 0.55);
      }
    }
    // Water-tank enclosure + compact AC units (LOD 2)
    const tankAnchor = anchors[anchors.length - 1];
    const tankSlot = placeAt(tankAnchor, tankAnchor.clear * 0.42, 0, 3.0, 2.2, 1.15);
    if (tankSlot) {
      lod2.addBox(tankSlot.x, topY, tankSlot.z, tankSlot.w, 1.65, tankSlot.d, theta, pal.equipLight, pal.coping, bIdx, { baseAo: 0.24 });
    }
    for (let k = 0; k < 2; k++) {
      const ac = placeAt(anchors[0], -anchors[0].clear * 0.42, (k - 0.5) * 2.1, 1.8, 1.15, 1.05);
      if (ac) {
        lod2.addBox(ac.x, topY, ac.z, ac.w, 0.85, ac.d, theta, pal.equipLight, pal.louverDark, bIdx, { mTypeTop: 2, baseAo: 0.22 });
      }
    }
    const vent = placeAt(anchors[0], 0, -anchors[0].clear * 0.42, 1.0, 1.0, 1.0);
    if (vent) lod2.addCylinder(vent.x, topY, vent.z, 0.36, 0.72, pal.equipLight, pal.louverDark, bIdx, 6, 2);
  } else if (arch === ARCH.ADMIN_MODERN && h >= 10) {
    // ADMIN & MODERN: Sleek recessed architectural louvered screen + flush glass atrium skylight + clean HVAC
    const a0 = anchors[0];
    const baseY0 = primaryDeck ? primaryRoofY : topY;
    const scrW = primaryDeck ? primaryDeck.w * 0.64 : Math.min(13.5, a0.clear * 1.25);
    const scrD = primaryDeck ? primaryDeck.d * 0.52 : Math.min(8.5, a0.clear * 0.88);
    const scr = primaryDeck
      ? { cx: primaryDeck.cx, cz: primaryDeck.cz, w: Math.max(4.0, scrW), d: Math.max(3.2, scrD) }
      : fitSafeRect(a0.x, a0.z, theta, scrW, scrD, outer, holes, 1.6, 3.4);
    if (scr) {
      const sh = Math.min(2.6, Math.max(1.8, h * 0.065));
      // Recessed architectural louver mechanical screen
      lod1.addBox(scr.cx, baseY0, scr.cz, scr.w, sh * 0.86, scr.d, theta, pal.louverDark, pal.equipTop, bIdx, {
        mTypeWall: 2, baseAo: 0.28,
      });
      lod1.addBox(scr.cx, baseY0 + sh * 0.86, scr.cz, scr.w + 0.22, sh * 0.14, scr.d + 0.22, theta, pal.coping, pal.penthouseTop, bIdx, { baseAo: 0.04 });
      if (!primaryDeck) markOccupied(scr.cx, scr.cz, Math.hypot(scr.w, scr.d) * 0.55);
    }

    // Flush modern glass atrium skylight (LOD 2)
    const skyA = anchors[1] || a0;
    const skyBaseY = skyA === a0 && primaryDeck ? primaryRoofY : topY;
    const skySlot = placeAt(skyA, skyA === a0 ? a0.clear * 0.45 : 0, 0, Math.min(9.0, skyA.clear * 1.0), Math.min(4.8, skyA.clear * 0.56), 1.35);
    if (skySlot) {
      lod2.addBox(skySlot.x, skyBaseY, skySlot.z, skySlot.w, 0.36, skySlot.d, theta, pal.canopyTrim, pal.canopyTrim, bIdx, { mTypeWall: 2, baseAo: 0.18 });
      lod2.addBox(skySlot.x, skyBaseY + 0.36, skySlot.z, skySlot.w - 0.32, 0.38, skySlot.d - 0.32, theta, pal.glassSky, pal.glassSky, bIdx, {
        mTypeWall: 1, mTypeTop: 1, baseAo: 0.06,
      });
    }
    // Sleek low-profile mechanical units
    for (let k = 0; k < 2; k++) {
      const mSlot = placeAt(anchors[anchors.length - 1], (k - 0.5) * 3.0, -anchors[anchors.length - 1].clear * 0.42, 2.3, 1.45, 1.15);
      if (mSlot) {
        lod2.addBox(mSlot.x, topY, mSlot.z, mSlot.w, 0.92, mSlot.d, theta, pal.equipLight, pal.louverDark, bIdx, { mTypeTop: 2, baseAo: 0.22 });
      }
    }
  } else if (arch === ARCH.CIVIC_LOW && area >= 280 && h >= 8.5) {
    // CIVIC / SPORTS / DINING: Clean skylight monitor or restrained roof lantern (zero cluttered chillers)
    const a0 = anchors[0];
    const baseY0 = primaryDeck ? primaryRoofY : topY;
    const mon = primaryDeck
      ? { cx: primaryDeck.cx, cz: primaryDeck.cz, w: primaryDeck.w * 0.55, d: primaryDeck.d * 0.42 }
      : fitSafeRect(a0.x, a0.z, theta, Math.min(11.0, a0.clear * 1.1), Math.min(4.6, a0.clear * 0.52), outer, holes, 1.6, 3.0);
    if (mon) {
      lod1.addBox(mon.cx, baseY0, mon.cz, mon.w, 0.55, mon.d, theta, pal.wallLight, pal.coping, bIdx, { baseAo: 0.22 });
      lod2.addBox(mon.cx, baseY0 + 0.55, mon.cz, mon.w - 0.36, 0.52, mon.d - 0.36, theta, pal.glassSky, pal.glassSky, bIdx, {
        mTypeWall: 1, mTypeTop: 1, baseAo: 0.08,
      });
    }
  }

  // 4. Collision-Free Ground-Level Entrance Canopy, Plinth & Colonnade Piers (LOD 2)
  if (h >= 9.0 && area >= 220 && clearance) {
    addGroundEntrance(b, outer, topY, lift1, arch, pal, bIdx, sampler, clearance, lod2);
  }
}

function addGroundEntrance(b, outer, topY, lift1, arch, pal, bIdx, sampler, clearance, lod2) {
  const n = outer.length;
  const s = signedArea(outer) >= 0 ? 1 : -1;
  const entrances = b.meta?.entrances || [];

  let bestEdge = null;
  let bestScore = Infinity;

  for (let i = 0; i < n; i++) {
    const a = outer[i], c = outer[(i + 1) % n];
    const dx = c[0] - a[0], dz = c[1] - a[1];
    const len = Math.hypot(dx, dz);
    if (len < 7.5) continue;

    // Outward normal of outer polygon edge: opposite of inward normal s*(-dz, dx)
    const onx = (dz / len) * s;
    const onz = (-dx / len) * s;
    const mx = (a[0] + c[0]) * 0.5;
    const mz = (a[1] + c[1]) * 0.5;
    // Double check outward normal points strictly outside polygon
    if (pointInRing(mx + onx * 0.4, mz + onz * 0.4, outer)) continue;

    let score = clearance.nearestRoadDist(mx + onx * 2.0, mz + onz * 2.0);
    if (score < 1.2 || score > 38) continue;

    // Strong bonus if close to an explicit buildingMeta entrance coordinate
    if (entrances.length) {
      let entD = Infinity;
      for (const e of entrances) {
        const d = Math.hypot(e.x - mx, e.z - mz);
        if (d < entD) entD = d;
      }
      if (entD < 22) score = entD * 0.35;
    } else {
      // Slight preference for longer primary facades
      score -= Math.min(8, len * 0.12);
    }

    if (score < bestScore) {
      const canopyW = Math.min(7.2, Math.max(4.4, len * 0.34));
      const canopyD = arch === ARCH.HOSTEL ? 1.9 : 2.25;
      const tx = dx / len, tz = dz / len;
      const hw = canopyW * 0.5;

      // Verify terrain flatness and 100% road/footpath/building clearance on all canopy sample points
      const gMid = sampler.sampleRaw(mx + onx * 1.0, mz + onz * 1.0);
      const gL = sampler.sampleRaw(mx - tx * hw + onx * canopyD, mz - tz * hw + onz * canopyD);
      const gR = sampler.sampleRaw(mx + tx * hw + onx * canopyD, mz + tz * hw + onz * canopyD);
      const gFront = sampler.sampleRaw(mx + onx * canopyD, mz + onz * canopyD);
      const gMin = Math.min(gMid, gL, gR, gFront);
      const gMax = Math.max(gMid, gL, gR, gFront);
      if (gMax - gMin > 1.25) continue;
      if (gMax + 4.4 > topY) continue;

      let clearOk = true;
      for (const su of [-1, 0, 1]) {
        for (const sv of [0.55, 1.05]) {
          const qx = mx + tx * (su * hw) + onx * (sv * canopyD);
          const qz = mz + tz * (su * hw) + onz * (sv * canopyD);
          if (!clearance.isPointClear(qx, qz, b.id, 0.90, 1.35)) { clearOk = false; break; }
        }
        if (!clearOk) break;
      }
      if (!clearOk) continue;

      bestScore = score;
      bestEdge = { mx, mz, tx, tz, onx, onz, len, canopyW, canopyD, gBase: gMax, gLow: gMin };
    }
  }

  if (!bestEdge) return;

  const { mx, mz, tx, tz, onx, onz, len, canopyW, canopyD, gBase, gLow } = bestEdge;
  const edgeTheta = Math.atan2(tz, tx);
  const canX = mx + onx * (canopyD * 0.5);
  const canZ = mz + onz * (canopyD * 0.5);
  const canY = Math.min(topY - 1.1, gBase + 3.45);
  if (canY - gBase < 2.5) return;

  // Entrance canopy slab (light architectural trim with soffit AO)
  lod2.addBox(canX, canY, canZ, canopyW, 0.28, canopyD, edgeTheta, pal.canopyTrim, pal.canopyTop, bIdx, {
    baseAo: 0.14, withBottom: true, bottomAo: 0.42,
  });

  // Two slender support columns extending below ground slope so they never float
  const colY0 = gLow - 1.4;
  const colH = canY - colY0;
  for (const side of [-1, 1]) {
    const px = mx + tx * (side * (canopyW * 0.42)) + onx * (canopyD - 0.32);
    const pz = mz + tz * (side * (canopyW * 0.42)) + onz * (canopyD - 0.32);
    lod2.addBox(px, colY0, pz, 0.30, colH, 0.30, edgeTheta, pal.canopyTrim, pal.canopyTrim, bIdx, {
      mTypeWall: 2, baseAo: 0.22,
    });
  }

  // Low stone entrance plinth / landing step tucked cleanly beneath canopy
  const plinthY0 = gLow - 1.2;
  const plinthTop = gBase + 0.32;
  lod2.addBox(canX, plinthY0, canZ, canopyW + 0.5, plinthTop - plinthY0, canopyD + 0.3, edgeTheta, pal.plinthStone, pal.coping, bIdx, {
    baseAo: 0.26,
  });

  // Subtle recessed dark-glazed entrance portal flush on wall face
  lod2.addBox(mx + onx * 0.12, plinthTop, mz + onz * 0.12, canopyW * 0.72, Math.min(2.7, canY - plinthTop - 0.12), 0.22, edgeTheta, pal.glassSky, pal.canopyTrim, bIdx, {
    mTypeWall: 1, baseAo: 0.20,
  });

  // Simplified architectural colonnade piers on wide clear teaching/admin/library facades
  if ((arch === ARCH.TEACHING || arch === ARCH.ADMIN_MODERN) && len >= 22 && (Number(b.area) || 0) >= 850) {
    const spanW = Math.min(len - 3.6, 26);
    const pierCount = Math.min(6, Math.max(4, Math.floor(spanW / 4.8)));
    const pierProj = 0.62;
    let colClear = true;
    const pierPts = [];
    for (let k = 0; k < pierCount; k++) {
      const u = -spanW * 0.5 + (spanW * k) / (pierCount - 1);
      // Skip piers overlapping the central canopy opening
      if (Math.abs(u) < canopyW * 0.52) continue;
      const px = mx + tx * u + onx * (pierProj * 0.5);
      const pz = mz + tz * u + onz * (pierProj * 0.5);
      if (!clearance.isPointClear(px + onx * 0.5, pz + onz * 0.5, b.id, 0.85, 1.25)) { colClear = false; break; }
      const pg = sampler.sampleRaw(px, pz);
      if (Math.abs(pg - gBase) > 1.35) { colClear = false; break; }
      pierPts.push({ px, pz, pg });
    }
    if (colClear && pierPts.length >= 2) {
      const beamY = Math.min(topY - 1.2, gBase + 3.55);
      for (const p of pierPts) {
        const y0 = p.pg - 1.4;
        const ph = beamY - y0;
        if (ph > 2.2) {
          lod2.addBox(p.px, y0, p.pz, 0.55, ph, pierProj, edgeTheta, pal.wallLight, pal.coping, bIdx, { baseAo: 0.24 });
        }
      }
    }
  }
}
