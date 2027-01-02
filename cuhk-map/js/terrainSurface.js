/**
 * Pure-JS terrain vertex surface shading & transition mask generator.
 * Zero Three.js dependency so it runs off-thread inside geoWorker.js and
 * identically in the synchronous fallback path inside terrain.js.
 *
 * Produces:
 *   - colors (Float32Array, linear RGB): low-saturation Apple Maps / architectural
 *     diorama palette driven by elevation, slope, solar aspect, macro ridge/valley
 *     curvature, smooth multi-scale organic value noise, exposed grey-green rock,
 *     building paving aprons, road/footpath verges, and lake/coastal banks.
 *   - surfaceInfo (Uint8Array, 4 channels/vertex, normalized 0..255):
 *       R: building paving apron weight (0..1)
 *       G: road / footpath / shoreline verge weight (0..1)
 *       B: steep rock / exposed hillside soil weight (0..1)
 *       A: macro ridge/valley + aspect tone (128 = neutral)
 */

function clamp(v, lo, hi) {
  return v < lo ? lo : v > hi ? hi : v;
}

function smoothstep(e0, e1, x) {
  const t = clamp((x - e0) / (e1 - e0), 0, 1);
  return t * t * (3 - 2 * t);
}

function srgbToLinear(c) {
  return c <= 0.04045 ? c / 12.92 : Math.pow((c + 0.055) / 1.055, 2.4);
}

function hexLin(hex) {
  const n = parseInt(hex.slice(1), 16);
  return [
    srgbToLinear(((n >> 16) & 255) / 255),
    srgbToLinear(((n >> 8) & 255) / 255),
    srgbToLinear((n & 255) / 255),
  ];
}

// Fast deterministic 2D smooth value noise (no tiling artifacts, world-anchored)
function hash2(ix, iz) {
  let h = (Math.imul(ix, 374761393) + Math.imul(iz, 668265263)) | 0;
  h = Math.imul(h ^ (h >>> 13), 1274126177);
  return ((h ^ (h >>> 16)) >>> 0) / 4294967296;
}

function valueNoise2D(x, z) {
  const ix = Math.floor(x);
  const iz = Math.floor(z);
  const fx = x - ix;
  const fz = z - iz;
  const ux = fx * fx * (3 - 2 * fx);
  const uz = fz * fz * (3 - 2 * fz);
  const a = hash2(ix, iz);
  const b = hash2(ix + 1, iz);
  const c = hash2(ix, iz + 1);
  const d = hash2(ix + 1, iz + 1);
  return (a + (b - a) * ux) + ((c + (d - c) * ux) - (a + (b - a) * ux)) * uz;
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

function stampBuildingAprons(apron, cols, rows, step, xMin, zMin, buildings) {
  if (!buildings?.length) return;
  const invStep = 1.0 / step;
  for (let bi = 0; bi < buildings.length; bi++) {
    const b = buildings[bi];
    const outer = b.o;
    if (!outer || outer.length < 3) continue;
    // Skip elevated station concourse bridge over tracks
    if (b.id === 'w519120430') continue;

    const h = Math.max(4, b.h || 10);
    const reach = clamp(4.8 + Math.sqrt(h) * 0.65, 5.8, 9.2);
    const innerPad = 2.2;
    const reachSq = reach * reach;

    let minX = Infinity, maxX = -Infinity, minZ = Infinity, maxZ = -Infinity;
    for (let i = 0; i < outer.length; i++) {
      const px = outer[i][0], pz = outer[i][1];
      if (px < minX) minX = px;
      if (px > maxX) maxX = px;
      if (pz < minZ) minZ = pz;
      if (pz > maxZ) maxZ = pz;
    }

    const c0 = Math.max(0, Math.floor((minX - reach - xMin) * invStep));
    const c1 = Math.min(cols - 1, Math.ceil((maxX + reach - xMin) * invStep));
    const r0 = Math.max(0, Math.floor((minZ - reach - zMin) * invStep));
    const r1 = Math.min(rows - 1, Math.ceil((maxZ + reach - zMin) * invStep));
    const holes = b.i?.length ? b.i : null;

    for (let r = r0; r <= r1; r++) {
      const wz = zMin + r * step;
      const dzBox = wz < minZ ? minZ - wz : (wz > maxZ ? wz - maxZ : 0);
      const dzBoxSq = dzBox * dzBox;
      if (dzBoxSq >= reachSq) continue;
      const rowOff = r * cols;
      for (let c = c0; c <= c1; c++) {
        const wx = xMin + c * step;
        const dxBox = wx < minX ? minX - wx : (wx > maxX ? wx - maxX : 0);
        if (dxBox * dxBox + dzBoxSq >= reachSq) continue;

        let inside = dxBox === 0 && dzBox === 0 && pointInRing(wx, wz, outer);
        if (inside && holes) {
          for (let hi = 0; hi < holes.length; hi++) {
            if (holes[hi].length >= 3 && pointInRing(wx, wz, holes[hi])) {
              inside = false;
              break;
            }
          }
        }

        let w;
        if (inside) {
          w = 1.0;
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
          if (d2 >= reachSq) continue;
          const d = Math.sqrt(d2);
          w = d <= innerPad ? 1.0 : 1.0 - smoothstep(innerPad, reach, d);
        }

        const idx = rowOff + c;
        if (w > apron[idx]) apron[idx] = w;
      }
    }
  }
}

function stampPolylineVerge(verge, cols, rows, step, xMin, zMin, lines, innerW, outerW, peak, skipFn = null) {
  if (!lines?.length) return;
  const invStep = 1.0 / step;
  const outerSq = outerW * outerW;
  for (let li = 0; li < lines.length; li++) {
    const line = lines[li];
    if (!line || line.length < 2) continue;
    if (skipFn && skipFn(line)) continue;
    for (let i = 1; i < line.length; i++) {
      const ax = line[i - 1][0], az = line[i - 1][1];
      const bx = line[i][0], bz = line[i][1];
      const dx = bx - ax, dz = bz - az;
      const lenSq = dx * dx + dz * dz;
      if (lenSq < 1e-6) continue;
      const invLenSq = 1.0 / lenSq;

      const c0 = Math.max(0, Math.floor((Math.min(ax, bx) - outerW - xMin) * invStep));
      const c1 = Math.min(cols - 1, Math.ceil((Math.max(ax, bx) + outerW - xMin) * invStep));
      const r0 = Math.max(0, Math.floor((Math.min(az, bz) - outerW - zMin) * invStep));
      const r1 = Math.min(rows - 1, Math.ceil((Math.max(az, bz) + outerW - zMin) * invStep));

      for (let r = r0; r <= r1; r++) {
        const wz = zMin + r * step;
        const rowOff = r * cols;
        const dzA = wz - az;
        for (let c = c0; c <= c1; c++) {
          const idx = rowOff + c;
          if (verge[idx] >= peak) continue;
          const wx = xMin + c * step;
          const dxA = wx - ax;
          let t = (dxA * dx + dzA * dz) * invLenSq;
          if (t < 0) t = 0; else if (t > 1) t = 1;
          const px = dxA - dx * t;
          const pz = dzA - dz * t;
          const d2 = px * px + pz * pz;
          if (d2 >= outerSq) continue;
          const w = d2 <= innerW * innerW
            ? peak
            : peak * (1.0 - smoothstep(innerW, outerW, Math.sqrt(d2)));
          if (w > verge[idx]) verge[idx] = w;
        }
      }
    }
  }
}

function stampWaterBanks(bank, cols, rows, step, xMin, zMin, basins) {
  if (!basins?.length) return;
  const invStep = 1.0 / step;
  const outerW = 11.0;
  const outerSq = outerW * outerW;
  for (let bi = 0; bi < basins.length; bi++) {
    const f = basins[bi];
    if (!f?.o || f.o.length < 3 || f.kind === 'swimming_pool') continue;
    const rings = [f.o, ...(f.i || [])];
    for (const ring of rings) {
      if (ring.length < 3) continue;
      let minX = Infinity, maxX = -Infinity, minZ = Infinity, maxZ = -Infinity;
      for (let i = 0; i < ring.length; i++) {
        const px = ring[i][0], pz = ring[i][1];
        if (px < minX) minX = px; if (px > maxX) maxX = px;
        if (pz < minZ) minZ = pz; if (pz > maxZ) maxZ = pz;
      }
      const c0 = Math.max(0, Math.floor((minX - outerW - xMin) * invStep));
      const c1 = Math.min(cols - 1, Math.ceil((maxX + outerW - xMin) * invStep));
      const r0 = Math.max(0, Math.floor((minZ - outerW - zMin) * invStep));
      const r1 = Math.min(rows - 1, Math.ceil((maxZ + outerW - zMin) * invStep));
      for (let r = r0; r <= r1; r++) {
        const wz = zMin + r * step;
        const rowOff = r * cols;
        for (let c = c0; c <= c1; c++) {
          const wx = xMin + c * step;
          const d2 = distSqToRing(wx, wz, ring);
          if (d2 >= outerSq) continue;
          const d = Math.sqrt(d2);
          const w = 1.0 - smoothstep(1.5, outerW, d);
          const idx = rowOff + c;
          if (w > bank[idx]) bank[idx] = w;
        }
      }
    }
  }
}

/**
 * Compute refined terrain vertex colors (linear RGB) and packed 4-channel
 * surface masks (apron, verge, rock, relief) for the 5m display terrain grid.
 */
export function computeTerrainSurface({
  terrainData,
  baseY,
  normals,
  campusBuildings = null,
  roads = null,
  basins = null,
  isOverpassSpan = null,
}) {
  const { cols, rows, step, xMin, zMin, elevMax, coast } = terrainData;
  const count = cols * rows;
  const colors = new Float32Array(count * 3);
  const surfaceInfo = new Uint8Array(count * 4);

  // 1. Precompute smooth spatial masks on the 5m grid (runs once in ~8-14ms)
  const apron = new Float32Array(count);
  const verge = new Float32Array(count);
  const bank = new Float32Array(count);

  if (campusBuildings?.length) {
    stampBuildingAprons(apron, cols, rows, step, xMin, zMin, campusBuildings);
  }
  if (roads) {
    const skip = (tier) => isOverpassSpan ? (line) => Boolean(isOverpassSpan(tier, line)) : null;
    stampPolylineVerge(verge, cols, rows, step, xMin, zMin, roads.campus, 4.2, 8.8, 0.85, skip('campus'));
    stampPolylineVerge(verge, cols, rows, step, xMin, zMin, roads.highway, 6.2, 11.5, 0.80, skip('highway'));
    stampPolylineVerge(verge, cols, rows, step, xMin, zMin, roads.service, 2.6, 6.2, 0.72, skip('service'));
    stampPolylineVerge(verge, cols, rows, step, xMin, zMin, roads.footpath, 1.5, 4.6, 0.58, skip('footpath'));
    stampPolylineVerge(verge, cols, rows, step, xMin, zMin, roads.steps, 1.5, 4.4, 0.54, null);
  }
  if (basins?.length) {
    stampWaterBanks(bank, cols, rows, step, xMin, zMin, basins);
  }

  // 2. Refined low-saturation architectural diorama palette (linear RGB)
  // Harmonized with openingFlight distant relief so the fly-in transition is seamless.
  const cSea          = hexLin('#b9ced8'); // submerged Tolo Harbour bed
  const cCoastSand    = hexLin('#dfddd3'); // pale coastal embankment stone
  const cLowGrass     = hexLin('#cedbc6'); // sunlit gentle lowland lawn
  const cMidMeadow    = hexLin('#c2d3b9'); // classic campus meadow sage
  const cWarmMeadow   = hexLin('#cdd8bc'); // sun-warmed south-east grassy patch
  const cCoolShrub    = hexLin('#b1c5ab'); // deeper shaded shrub / woodland undertone
  const cHighForest   = hexLin('#a8be9f'); // mid-upper wooded Ma Liu Shui slope
  const cRidgeGrass   = hexLin('#a1b69a'); // airy misty hilltop ridge
  const cRockCool     = hexLin('#c2c4b8'); // weathered grey-green granite rock
  const cSoilWarm     = hexLin('#cbc4b4'); // warm decomposed granite / steep earth cut
  const cApronStone   = hexLin('#dedad0'); // clean architectural building terrace paving
  const cRoadVerge    = hexLin('#d1d1c4'); // muted trimmed road/footpath shoulder
  const cBankStone    = hexLin('#cdc9bb'); // natural lakeside / shoreline embankment
  const cValleyTint   = hexLin('#a4bca3'); // cool moist ravine / valley floor tint
  const cRidgeTint    = hexLin('#ced5c2'); // subtle bright dry hilltop ridge tint

  const ridgeSpan = Math.max(1, elevMax - 105);
  // Warm aspect vector: Hong Kong south-east sunlit facing (+X east, +Z south)
  const sunAx = 0.68, sunAz = 0.73;

  for (let r = 0; r < rows; r++) {
    const wz = zMin + r * step;
    const rowOff = r * cols;
    const coastX = coast ? coast[r] : 1e9;
    // Macro curvature sample indices (~15m = 3 cells)
    const rM = r >= 3 ? r - 3 : 0;
    const rP = r + 3 < rows ? r + 3 : rows - 1;
    const rowM = rM * cols;
    const rowP = rP * cols;

    for (let c = 0; c < cols; c++) {
      const idx = rowOff + c;
      const n3 = idx * 3;
      const n4 = idx * 4;
      const wx = xMin + c * step;
      const h = baseY[idx];

      if (h <= 0.15) {
        colors[n3] = cSea[0];
        colors[n3 + 1] = cSea[1];
        colors[n3 + 2] = cSea[2];
        surfaceInfo[n4] = 0;
        surfaceInfo[n4 + 1] = 0;
        surfaceInfo[n4 + 2] = 0;
        surfaceInfo[n4 + 3] = 128;
        continue;
      }

      const nx = normals[n3];
      const ny = normals[n3 + 1];
      const nz = normals[n3 + 2];
      const slope = clamp(1.0 - ny, 0, 1);

      // Multi-scale smooth organic noise (macro ~150m, meso ~54m, fine ~24m)
      const nMacro = valueNoise2D(wx * 0.0067 + 13.4, wz * 0.0067 - 7.1);
      const nMeso  = valueNoise2D(wx * 0.0185 - 29.2, wz * 0.0185 + 19.7);
      const nFine  = valueNoise2D(wx * 0.0410 + 5.8,  wz * 0.0410 + 41.3);
      const organic = nMacro * 0.54 + nMeso * 0.32 + nFine * 0.14; // 0..1 centered ~0.5

      // Macro ridge vs valley curvature (positive = convex ridge, negative = concave valley)
      const cM = c >= 3 ? c - 3 : 0;
      const cP = c + 3 < cols ? c + 3 : cols - 1;
      const ringAvg = 0.25 * (baseY[rowOff + cM] + baseY[rowOff + cP] + baseY[rowM + c] + baseY[rowP + c]);
      const curv = clamp((h - ringAvg) / 5.5, -1, 1);

      // Solar aspect (-1 = shaded NW slope, +1 = warm sunlit SE slope), gated by actual slope
      const aspectRaw = (nx * sunAx + nz * sunAz) / Math.max(0.08, Math.hypot(nx, nz));
      const aspect = clamp(aspectRaw, -1, 1) * smoothstep(0.015, 0.14, slope);

      // Base elevation gradient (coastal -> gentle campus -> wooded mid-hill -> ridge)
      let cr, cg, cb;
      const elevWarp = h + (nMacro - 0.5) * 14.0;
      if (elevWarp < 18.0) {
        const t = smoothstep(0.2, 18.0, elevWarp);
        cr = cCoastSand[0] + (cLowGrass[0] - cCoastSand[0]) * t;
        cg = cCoastSand[1] + (cLowGrass[1] - cCoastSand[1]) * t;
        cb = cCoastSand[2] + (cLowGrass[2] - cCoastSand[2]) * t;
      } else if (elevWarp < 68.0) {
        const t = smoothstep(18.0, 68.0, elevWarp);
        cr = cLowGrass[0] + (cMidMeadow[0] - cLowGrass[0]) * t;
        cg = cLowGrass[1] + (cMidMeadow[1] - cLowGrass[1]) * t;
        cb = cLowGrass[2] + (cMidMeadow[2] - cLowGrass[2]) * t;
      } else if (elevWarp < 118.0) {
        const t = smoothstep(68.0, 118.0, elevWarp);
        cr = cMidMeadow[0] + (cHighForest[0] - cMidMeadow[0]) * t;
        cg = cMidMeadow[1] + (cHighForest[1] - cMidMeadow[1]) * t;
        cb = cMidMeadow[2] + (cHighForest[2] - cMidMeadow[2]) * t;
      } else {
        const t = smoothstep(118.0, 118.0 + ridgeSpan, elevWarp);
        cr = cHighForest[0] + (cRidgeGrass[0] - cHighForest[0]) * t;
        cg = cHighForest[1] + (cRidgeGrass[1] - cHighForest[1]) * t;
        cb = cHighForest[2] + (cRidgeGrass[2] - cHighForest[2]) * t;
      }

      // Organic meadow / shrub variation (gentle low-saturation shifts, never patchy)
      const warmMix = smoothstep(0.46, 0.84, organic) * 0.24;
      const shrubMix = smoothstep(0.54, 0.16, organic) * 0.26 * smoothstep(8.0, 40.0, h);
      cr += (cWarmMeadow[0] - cr) * warmMix + (cCoolShrub[0] - cr) * shrubMix;
      cg += (cWarmMeadow[1] - cg) * warmMix + (cCoolShrub[1] - cg) * shrubMix;
      cb += (cWarmMeadow[2] - cb) * warmMix + (cCoolShrub[2] - cb) * shrubMix;

      // Natural ridge / valley & slope-aspect sculpting
      const ridgeW = smoothstep(0.06, 0.85, curv) * 0.16;
      const valleyW = smoothstep(0.06, 0.85, -curv) * 0.18;
      cr += (cRidgeTint[0] - cr) * ridgeW + (cValleyTint[0] - cr) * valleyW;
      cg += (cRidgeTint[1] - cg) * ridgeW + (cValleyTint[1] - cg) * valleyW;
      cb += (cRidgeTint[2] - cb) * ridgeW + (cValleyTint[2] - cb) * valleyW;

      // Subtle warm/cool aspect shift (+3.2% sunny SE, -3.2% shaded NW)
      const asp = aspect * 0.036;
      cr *= 1.0 + asp * 1.15;
      cg *= 1.0 + asp * 0.65;
      cb *= 1.0 - asp * 0.55;

      // Steep rock & exposed decomposed granite soil (smoothly feathered by organic noise)
      const rockRaw = smoothstep(0.085, 0.31, slope + (nMeso - 0.5) * 0.045 + curv * 0.025);
      const rockW = h > 1.2 ? clamp(rockRaw * 0.68, 0, 0.72) : 0;
      if (rockW > 0.005) {
        const soilBias = clamp(0.32 + aspect * 0.35 + (nFine - 0.5) * 0.25, 0, 1);
        const rr = cRockCool[0] + (cSoilWarm[0] - cRockCool[0]) * soilBias;
        const rg = cRockCool[1] + (cSoilWarm[1] - cRockCool[1]) * soilBias;
        const rb = cRockCool[2] + (cSoilWarm[2] - cRockCool[2]) * soilBias;
        cr += (rr - cr) * rockW;
        cg += (rg - cg) * rockW;
        cb += (rb - cb) * rockW;
      }

      // Coastal shoreline transition along Tolo Harbour (preserving exact coast line)
      const distToCoast = coastX - wx;
      const coastBank = (distToCoast >= -2 && distToCoast < 16.0 && h < 6.0)
        ? (1.0 - smoothstep(0.0, 15.0, Math.max(0, distToCoast))) * (1.0 - smoothstep(1.5, 5.5, h))
        : 0;
      const waterBankW = clamp(Math.max(bank[idx] * 0.72, coastBank * 0.78), 0, 0.80);
      if (waterBankW > 0.005) {
        cr += (cBankStone[0] - cr) * waterBankW;
        cg += (cBankStone[1] - cg) * waterBankW;
        cb += (cBankStone[2] - cb) * waterBankW;
      }

      // Smooth road & footpath shoulder verge transition (damped on steep cliffs)
      const vergeW = clamp(verge[idx] * (1.0 - smoothstep(0.18, 0.38, slope)) * 0.52, 0, 0.54);
      if (vergeW > 0.005) {
        cr += (cRoadVerge[0] - cr) * vergeW;
        cg += (cRoadVerge[1] - cg) * vergeW;
        cb += (cRoadVerge[2] - cb) * vergeW;
      }

      // Light architectural paving apron around buildings (only on buildable terraces, feathered naturally)
      const flatGate = 1.0 - smoothstep(0.14, 0.30, slope);
      const apronNoise = 0.88 + 0.24 * nFine;
      const apronW = clamp(apron[idx] * flatGate * apronNoise * 0.72, 0, 0.76);
      if (apronW > 0.005) {
        cr += (cApronStone[0] - cr) * apronW;
        cg += (cApronStone[1] - cg) * apronW;
        cb += (cApronStone[2] - cb) * apronW;
      }

      colors[n3] = clamp(cr, 0, 1);
      colors[n3 + 1] = clamp(cg, 0, 1);
      colors[n3 + 2] = clamp(cb, 0, 1);

      const reliefByte = clamp(Math.round((0.5 + curv * 0.28 + aspect * 0.22) * 255), 0, 255);
      surfaceInfo[n4] = Math.round(apronW * 255);
      surfaceInfo[n4 + 1] = Math.round(Math.max(vergeW, waterBankW) * 255);
      surfaceInfo[n4 + 2] = Math.round(rockW * 255);
      surfaceInfo[n4 + 3] = reliefByte;
    }
  }

  return { colors, surfaceInfo };
}
