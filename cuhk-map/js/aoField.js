/**
 * Pure-JS static world-space Ambient Occlusion & Contact Shadow field baker.
 * Zero Three.js dependency so it runs off-thread inside geoWorker.js and
 * supports fast one-time incremental updates for deferred context buildings & trees.
 *
 * Output is a single-channel Uint8Array (size x size, flipY = false) covering
 * the terrain domain [xMin, xMin + width] x [zMin, zMin + depth], where:
 *   0   = unoccluded
 *   255 = maximum contact occlusion
 */

function clamp(v, lo, hi) {
  return v < lo ? lo : v > hi ? hi : v;
}

// Smooth bounded soft-union: adjacent footprints merge seamlessly in narrow
// alleys without ever double-stacking into harsh black patches.
function softUnion(a, b) {
  const hi = a > b ? a : b;
  const lo = a > b ? b : a;
  const merged = hi + lo * 0.30 * (1.0 - hi);
  return merged > 0.86 ? 0.86 : merged;
}

function pointInRing(x, z, ring) {
  let inside = false;
  for (let i = 0, j = ring.length - 1; i < ring.length; j = i++) {
    const xi = ring[i][0], zi = ring[i][1];
    const xj = ring[j][0], zj = ring[j][1];
    if ((zi > z) !== (zj > z) && x < ((xj - xi) * (z - zi)) / (zj - zi + 1e-12) + xi) {
      inside = !inside;
    }
  }
  return inside;
}

function distSqToRing(x, z, ring) {
  let best = Infinity;
  for (let i = 0, j = ring.length - 1; i < ring.length; j = i++) {
    const ax = ring[j][0], az = ring[j][1];
    const dx = ring[i][0] - ax, dz = ring[i][1] - az;
    const lenSq = dx * dx + dz * dz;
    let t = lenSq > 1e-8 ? ((x - ax) * dx + (z - az) * dz) / lenSq : 0;
    if (t < 0) t = 0;
    else if (t > 1) t = 1;
    const px = x - (ax + dx * t);
    const pz = z - (az + dz * t);
    const d2 = px * px + pz * pz;
    if (d2 < best) best = d2;
  }
  return best;
}

function smoothWindow(u) {
  const s = clamp(u, 0, 1);
  return 1.0 - s * s * (3.0 - 2.0 * s);
}

// Match the WS Pavilion light-well cutout defined in buildings.js.
const WS_LIGHT_WELL = [[-270.4, -267.6], [-263.6, -267.6], [-263.6, -252.6], [-270.4, -252.6]];

// Iconic standalone landmark plinths absent from featuresData.buildings
// (Beacon steps at University Mall, New Asia Water Tower base, Main Entrance pylons).
const LANDMARK_FOOTPRINTS = [
  { o: [[-170.85, 41.45], [-161.75, 41.45], [-161.75, 50.55], [-170.85, 50.55]], h: 6.5 },
  { o: [[166.4, -88.05], [173.6, -88.05], [173.6, -81.95], [166.4, -81.95]], h: 34.0 },
  { o: [[-416.2, 194.8], [-413.6, 194.8], [-413.6, 197.4], [-416.2, 197.4]], h: 9.0 },
  { o: [[-404.8, 199.8], [-402.2, 199.8], [-402.2, 202.4], [-404.8, 202.4]], h: 9.0 },
  { o: [[-411.8, 186.1], [-409.2, 186.1], [-409.2, 188.7], [-411.8, 188.7]], h: 9.0 },
  { o: [[-401.6, 191.9], [-399.0, 191.9], [-399.0, 194.5], [-401.6, 194.5]], h: 9.0 },
];

/**
 * Stamp exact polygon contact shadows for a list of buildings into a Float32Array
 * or Uint8Array AO buffer. Follows true building footprints and courtyard holes.
 */
export function stampBuildingFootprints(buf, size, domain, buildings, isUint8 = false, strengthScale = 1.0) {
  if (!buildings?.length) return;
  const { xMin, zMin, width, depth } = domain;
  const invDx = size / width;
  const invDz = size / depth;
  const dx = width / size;
  const dz = depth / size;
  const inv255 = 1.0 / 255.0;

  for (let bi = 0; bi < buildings.length; bi++) {
    const b = buildings[bi];
    const outer = b.o;
    if (!outer || outer.length < 3) continue;

    const h = Math.max(3.0, b.h || 10.0);
    const radius = clamp((strengthScale < 0.9 ? 3.8 : 4.4) + Math.sqrt(h) * (strengthScale < 0.9 ? 0.9 : 1.12), 5.2, 11.8);
    const peak = clamp(0.48 + h / 46.0, 0.54, 0.78) * strengthScale;

    let minX = Infinity, maxX = -Infinity, minZ = Infinity, maxZ = -Infinity;
    for (let i = 0; i < outer.length; i++) {
      const px = outer[i][0], pz = outer[i][1];
      if (px < minX) minX = px;
      if (px > maxX) maxX = px;
      if (pz < minZ) minZ = pz;
      if (pz > maxZ) maxZ = pz;
    }

    const c0 = Math.max(0, Math.floor((minX - radius - xMin) * invDx));
    const c1 = Math.min(size - 1, Math.ceil((maxX + radius - xMin) * invDx));
    const r0 = Math.max(0, Math.floor((minZ - radius - zMin) * invDz));
    const r1 = Math.min(size - 1, Math.ceil((maxZ + radius - zMin) * invDz));
    if (c1 < c0 || r1 < r0) continue;

    const holes = b.id === 'r10266054' && b.i?.length === 1
      ? [...b.i, WS_LIGHT_WELL]
      : (b.i || null);
    const rSqMax = radius * radius;
    const invTight = 1.0 / (radius * 0.27);
    const invBroad = 1.0 / (radius * 0.62);

    for (let r = r0; r <= r1; r++) {
      const wz = zMin + (r + 0.5) * dz;
      const dzBox = wz < minZ ? minZ - wz : (wz > maxZ ? wz - maxZ : 0);
      const dzBoxSq = dzBox * dzBox;
      if (dzBoxSq >= rSqMax) continue;
      const rowOff = r * size;
      for (let c = c0; c <= c1; c++) {
        const wx = xMin + (c + 0.5) * dx;
        const dxBox = wx < minX ? minX - wx : (wx > maxX ? wx - maxX : 0);
        if (dxBox * dxBox + dzBoxSq >= rSqMax) continue;
        let inside = dxBox === 0 && dzBox === 0 && pointInRing(wx, wz, outer);
        if (inside && holes) {
          for (let hi = 0; hi < holes.length; hi++) {
            if (holes[hi].length >= 3 && pointInRing(wx, wz, holes[hi])) {
              inside = false;
              break;
            }
          }
        }

        let occ;
        if (inside) {
          // Keep interior perimeter occluded so bilinear filtering across the wall
          // edge produces a crisp, seamless ground contact shadow with zero bright fringe.
          occ = peak;
        } else {
          let d2 = distSqToRing(wx, wz, outer);
          if (holes) {
            for (let hi = 0; hi < holes.length; hi++) {
              if (holes[hi].length >= 3) {
                const hd2 = distSqToRing(wx, wz, holes[hi]);
                if (hd2 < d2) d2 = hd2;
              }
            }
          }
          if (d2 >= rSqMax) continue;
          const d = Math.sqrt(d2);
          const u = d / radius;
          const w = smoothWindow(u);
          occ = peak * (0.58 * Math.exp(-d * invTight) + 0.42 * Math.exp(-d * invBroad)) * w;
        }

        const idx = rowOff + c;
        if (isUint8) {
          const merged = softUnion(buf[idx] * inv255, occ);
          buf[idx] = Math.round(merged * 255);
        } else {
          buf[idx] = softUnion(buf[idx], occ);
        }
      }
    }
  }
}

/**
 * Stamp a soft contact shadow along a polyline band (used for elevated bridge
 * undersides and subtle staircase outer edge grounding).
 */
function stampPolylineBand(buf, size, domain, line, innerHalfW, penumbra, peak, { trimEnds = 0, edgeOnly = false } = {}) {
  if (!line || line.length < 2) return;
  const { xMin, zMin, width, depth } = domain;
  const invDx = size / width;
  const invDz = size / depth;
  const dx = width / size;
  const dz = depth / size;
  const maxR = innerHalfW + penumbra;

  // Precompute cumulative arc length so bridge shadows taper gently near ground abutments.
  const cum = new Float64Array(line.length);
  for (let i = 1; i < line.length; i++) {
    cum[i] = cum[i - 1] + Math.hypot(line[i][0] - line[i - 1][0], line[i][1] - line[i - 1][1]);
  }
  const totalLen = cum[line.length - 1];
  if (totalLen < 1.0) return;

  for (let i = 1; i < line.length; i++) {
    const ax = line[i - 1][0], az = line[i - 1][1];
    const bx = line[i][0], bz = line[i][1];
    const sx = bx - ax, sz = bz - az;
    const lenSq = sx * sx + sz * sz;
    if (lenSq < 1e-6) continue;
    const segLen = Math.sqrt(lenSq);

    const minX = Math.min(ax, bx) - maxR;
    const maxX = Math.max(ax, bx) + maxR;
    const minZ = Math.min(az, bz) - maxR;
    const maxZ = Math.max(az, bz) + maxR;

    const c0 = Math.max(0, Math.floor((minX - xMin) * invDx));
    const c1 = Math.min(size - 1, Math.ceil((maxX - xMin) * invDx));
    const r0 = Math.max(0, Math.floor((minZ - zMin) * invDz));
    const r1 = Math.min(size - 1, Math.ceil((maxZ - zMin) * invDz));

    for (let r = r0; r <= r1; r++) {
      const wz = zMin + (r + 0.5) * dz;
      const rowOff = r * size;
      for (let c = c0; c <= c1; c++) {
        const wx = xMin + (c + 0.5) * dx;
        const t = clamp(((wx - ax) * sx + (wz - az) * sz) / lenSq, 0, 1);
        const px = wx - (ax + sx * t);
        const pz = wz - (az + sz * t);
        const d = Math.hypot(px, pz);
        if (d >= maxR) continue;

        let endFade = 1.0;
        if (trimEnds > 0) {
          const frac = (cum[i - 1] + segLen * t) / totalLen;
          const e = Math.min(frac, 1.0 - frac);
          if (e <= trimEnds * 0.4) continue;
          endFade = clamp((e - trimEnds * 0.4) / (trimEnds * 0.8), 0, 1);
          endFade = endFade * endFade * (3.0 - 2.0 * endFade);
        }

        let occ;
        if (edgeOnly) {
          // Subtle shadow hugging the outer edge of staircases without muddying stone treads.
          const edgeDist = Math.abs(d - innerHalfW);
          if (edgeDist >= penumbra) continue;
          const w = smoothWindow(edgeDist / penumbra);
          const centerDip = d < innerHalfW ? 0.35 + 0.65 * (d / Math.max(0.1, innerHalfW)) : 1.0;
          occ = peak * w * centerDip * endFade;
        } else {
          const u = d <= innerHalfW ? 0.0 : (d - innerHalfW) / penumbra;
          occ = peak * smoothWindow(u) * endFade;
        }

        const idx = rowOff + c;
        buf[idx] = softUnion(buf[idx], occ);
      }
    }
  }
}

/**
 * Stamp subtle contact occlusion at the foot of steep retaining walls and
 * road cut-banks using discrete concavity of the 5m display terrain grid.
 */
function stampTerrainConcavity(buf, size, domain, displayGrid) {
  if (!displayGrid?.heights) return;
  const { cols, rows, step, xMin: gxMin, zMin: gzMin, heights, scale } = displayGrid;
  const { xMin, zMin, width, depth } = domain;
  const invDx = size / width;
  const invDz = size / depth;
  const dx = width / size;
  const dz = depth / size;
  const splatR = 4.5;

  for (let gr = 1; gr < rows - 1; gr++) {
    const rowOff = gr * cols;
    const wz0 = gzMin + gr * step;
    for (let gc = 1; gc < cols - 1; gc++) {
      const idx = rowOff + gc;
      const h = heights[idx] * scale;
      if (h <= 0.8) continue;

      const hL = heights[idx - 1] * scale;
      const hR = heights[idx + 1] * scale;
      const hU = heights[idx - cols] * scale;
      const hD = heights[idx + cols] * scale;
      const maxRise = Math.max(hL, hR, hU, hD) - h;
      if (maxRise < 1.35) continue;

      const avg = 0.25 * (hL + hR + hU + hD);
      const concav = avg - h;
      if (concav < 0.24) continue;

      const peak = clamp((concav - 0.24) * 0.14, 0, 0.22) * clamp((maxRise - 1.35) / 2.2, 0, 1);
      if (peak < 0.015) continue;

      const wx0 = gxMin + gc * step;
      const c0 = Math.max(0, Math.floor((wx0 - splatR - xMin) * invDx));
      const c1 = Math.min(size - 1, Math.ceil((wx0 + splatR - xMin) * invDx));
      const r0 = Math.max(0, Math.floor((wz0 - splatR - zMin) * invDz));
      const r1 = Math.min(size - 1, Math.ceil((wz0 + splatR - zMin) * invDz));

      for (let r = r0; r <= r1; r++) {
        const tz = zMin + (r + 0.5) * dz - wz0;
        const tRow = r * size;
        for (let c = c0; c <= c1; c++) {
          const tx = xMin + (c + 0.5) * dx - wx0;
          const d = Math.hypot(tx, tz);
          if (d >= splatR) continue;
          const occ = peak * smoothWindow(d / splatR);
          const tidx = tRow + c;
          buf[tidx] = softUnion(buf[tidx], occ);
        }
      }
    }
  }
}

/**
 * Bake the complete static ground AO field (buildings, landmark plinths,
 * elevated bridge undersides, retaining wall bases, and stair edges).
 */
export function bakeGroundAoField({ terrainData, displayGrid, roads, campusBuildings, isOverpassSpan, size = 1024 }) {
  const domain = {
    xMin: terrainData.xMin,
    zMin: terrainData.zMin,
    width: terrainData.width,
    depth: terrainData.depth,
  };
  const fbuf = new Float32Array(size * size);

  // 1. Campus buildings & iconic standalone landmark plinths
  stampBuildingFootprints(fbuf, size, domain, campusBuildings, false, 1.0);
  stampBuildingFootprints(fbuf, size, domain, LANDMARK_FOOTPRINTS, false, 0.85);

  // 2. Elevated viaduct underside shadows (Campus Circuit East & YIA overpasses)
  if (roads && isOverpassSpan) {
    for (const tier of ['campus', 'service', 'footpath']) {
      for (const line of roads[tier] || []) {
        const bridgeId = isOverpassSpan(tier, line);
        if (!bridgeId) continue;
        const isFoot = tier === 'footpath';
        const isYiaRoad = bridgeId === 'yia' && !isFoot;
        stampPolylineBand(
          fbuf, size, domain, line,
          isFoot ? 1.5 : (isYiaRoad ? 3.8 : 4.1),
          isFoot ? 3.6 : 5.8,
          isFoot ? 0.34 : 0.48,
          { trimEnds: 0.16 }
        );
      }
    }
  }

  // 3. Retaining wall & steep cut-bank toe concavity occlusion
  stampTerrainConcavity(fbuf, size, domain, displayGrid);

  // 4. Subtle contact edge along campus staircases
  if (roads?.steps) {
    for (const line of roads.steps) {
      stampPolylineBand(fbuf, size, domain, line, 1.35, 1.55, 0.16, { edgeOnly: true });
    }
  }

  const bytes = new Uint8Array(size * size);
  for (let i = 0; i < fbuf.length; i++) {
    bytes[i] = Math.round(clamp(fbuf[i], 0, 1) * 255);
  }
  return { bytes, size, domain };
}

/**
 * Stamp subtle tree-root contact shadows on top of an existing Uint8Array AO buffer.
 * Dense groves merge smoothly via softUnion without crushing the woodland floor.
 */
export function stampTreeRoots(bytes, size, domain, sites) {
  if (!sites?.length) return;
  const { xMin, zMin, width, depth } = domain;
  const invDx = size / width;
  const invDz = size / depth;
  const dx = width / size;
  const dz = depth / size;
  const inv255 = 1.0 / 255.0;

  for (let i = 0; i < sites.length; i++) {
    const t = sites[i];
    const h = t.h || 6.0;
    const isBush = t.kind === 2;
    const radius = clamp((isBush ? 1.7 : 2.0) + h * (isBush ? 0.22 : 0.26), 2.1, 5.2);
    const peak = isBush ? 0.20 : 0.27;
    const rSqMax = radius * radius;

    const c0 = Math.max(0, Math.floor((t.x - radius - xMin) * invDx));
    const c1 = Math.min(size - 1, Math.ceil((t.x + radius - xMin) * invDx));
    const r0 = Math.max(0, Math.floor((t.z - radius - zMin) * invDz));
    const r1 = Math.min(size - 1, Math.ceil((t.z + radius - zMin) * invDz));

    for (let r = r0; r <= r1; r++) {
      const tz = zMin + (r + 0.5) * dz - t.z;
      const rowOff = r * size;
      for (let c = c0; c <= c1; c++) {
        const tx = xMin + (c + 0.5) * dx - t.x;
        const d2 = tx * tx + tz * tz;
        if (d2 >= rSqMax) continue;
        const u = Math.sqrt(d2) / radius;
        const w = 1.0 - u * u;
        const occ = peak * w * w;
        const idx = rowOff + c;
        const merged = softUnion(bytes[idx] * inv255, occ);
        bytes[idx] = Math.round(merged * 255);
      }
    }
  }
}
