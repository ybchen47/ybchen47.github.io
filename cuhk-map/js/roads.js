import * as THREE from 'three';

/**
 * Upgraded architectural-cartography 3D road renderer:
 * - Ridge-clearing elevation sampling (`sampler.sampleRoadBase`) prevents terrain triangles
 *   from ever poking through asphalt on steep convex mountain crests and hairpin switchbacks
 * - Solid sloped pale-stone retaining embankment skirts on highway/campus/service roads so
 *   roads anchor cleanly into CUHK's steep hillsides like a physical architectural model
 * - Clamped miter joins + rounded junction caps + crisp dashed centerlines
 * - MTR East Rail Line gravel bed + signature East Rail sky-blue twin tracks
 */

const ROAD_SPECS = {
  highway: {
    width: 11.4,
    deckColor: '#414d59',
    skirtWidth: 14.0,
    skirtColor: '#b9c0c7',
    skirtDrop: 4.5,
    yDeck: 1.05,
    clearR: 4.8,
    dashed: { width: 0.46, dash: 6.5, gap: 6.0, color: '#edf2f7', opacity: 0.72, yBias: 1.18 },
    caps: true,
  },
  campus: {
    width: 6.8,
    deckColor: '#4e5c6b',
    skirtWidth: 8.8,
    skirtColor: '#cec9be',
    skirtDrop: 4.0,
    yDeck: 0.95,
    clearR: 3.6,
    dashed: { width: 0.34, dash: 4.8, gap: 4.6, color: '#f3efe5', opacity: 0.58, yBias: 1.07 },
    caps: true,
  },
  service: {
    width: 3.6,
    deckColor: '#7f8b98',
    skirtWidth: 4.8,
    skirtColor: '#c9c4b9',
    skirtDrop: 3.0,
    yDeck: 0.72,
    clearR: 2.8,
    caps: true,
  },
  footpath: {
    width: 2.0,
    deckColor: '#e5dbc6',
    skirtWidth: 2.7,
    skirtColor: '#bfb7a5',
    skirtDrop: 1.8,
    yDeck: 0.54,
    clearR: 2.2,
    caps: false,
  },
  steps: {
    width: 2.25,
    deckColor: '#cfa778',
    skirtWidth: 3.0,
    skirtColor: '#a6835a',
    skirtDrop: 2.0,
    yDeck: 0.62,
    clearR: 2.2,
    caps: false,
  },
  rail: {
    width: 5.0,
    deckColor: '#596775',
    skirtWidth: 6.6,
    skirtColor: '#a8b2bc',
    skirtDrop: 4.0,
    yDeck: 1.12,
    clearR: 4.0,
    twinTracks: { offset: 1.15, width: 0.62, color: '#53b7e8', yBias: 1.28 },
    caps: false,
  },
};

export function buildRoads(roadsData, campusOutline, sampler) {
  const group = new THREE.Group();
  group.name = 'RoadsGroup';

  const tierGroups = {};
  const dynamicGeoms = []; // { geom, baseY: Float32Array, yOffsets: Float32Array }

  for (const [tier, spec] of Object.entries(ROAD_SPECS)) {
    const lines = roadsData[tier] || [];
    if (!lines.length) continue;

    const tGroup = new THREE.Group();
    tGroup.name = `RoadTier_${tier}`;

    // 1. Sloped retaining embankment skirt (connects deck edge smoothly down into hillside)
    if (spec.skirtWidth) {
      const { geom, baseY, yOffsets } = buildEmbankmentSkirt(
        lines,
        spec.width,
        spec.skirtWidth,
        spec.yDeck - 0.04,
        spec.skirtDrop,
        spec.clearR,
        sampler
      );
      const mat = new THREE.MeshStandardMaterial({
        color: spec.skirtColor,
        roughness: 0.94,
        metalness: 0.01,
        side: THREE.DoubleSide,
      });
      const mesh = new THREE.Mesh(geom, mat);
      mesh.receiveShadow = true;
      tGroup.add(mesh);
      dynamicGeoms.push({ geom, baseY, yOffsets });
    }

    // 2. Main asphalt / pavement deck layer
    {
      const { geom, baseY, yOffsets } = buildClearedDeckRibbon(
        lines,
        spec.width,
        spec.yDeck,
        spec.clearR,
        sampler
      );
      const mat = new THREE.MeshStandardMaterial({
        color: spec.deckColor,
        roughness: tier === 'footpath' ? 0.92 : 0.84,
        metalness: 0.04,
        side: THREE.DoubleSide,
        polygonOffset: true,
        polygonOffsetFactor: -1,
        polygonOffsetUnits: -1,
      });
      const mesh = new THREE.Mesh(geom, mat);
      mesh.receiveShadow = true;
      tGroup.add(mesh);
      dynamicGeoms.push({ geom, baseY, yOffsets });
    }

    // 3. Rounded junction caps at endpoints for seamless intersections
    if (spec.caps) {
      const { geom, baseY, yOffsets } = buildJunctionCaps(
        lines,
        spec.width * 0.5,
        spec.yDeck - 0.01,
        spec.clearR,
        sampler
      );
      if (geom) {
        const mat = new THREE.MeshStandardMaterial({
          color: spec.deckColor,
          roughness: 0.84,
          metalness: 0.04,
          side: THREE.DoubleSide,
          polygonOffset: true,
          polygonOffsetFactor: -1,
          polygonOffsetUnits: -1,
        });
        const mesh = new THREE.Mesh(geom, mat);
        mesh.receiveShadow = true;
        tGroup.add(mesh);
        dynamicGeoms.push({ geom, baseY, yOffsets });
      }
    }

    // 4. Crisp dashed centerline road markings
    if (spec.dashed) {
      const d = spec.dashed;
      const { geom, baseY, yOffsets } = buildDashedCenterline(
        lines,
        d.width,
        d.dash,
        d.gap,
        d.yBias,
        spec.clearR,
        sampler
      );
      if (geom) {
        const mat = new THREE.MeshBasicMaterial({
          color: d.color,
          transparent: true,
          opacity: d.opacity,
          side: THREE.DoubleSide,
          depthWrite: false,
          polygonOffset: true,
          polygonOffsetFactor: -2,
          polygonOffsetUnits: -2,
        });
        const mesh = new THREE.Mesh(geom, mat);
        tGroup.add(mesh);
        dynamicGeoms.push({ geom, baseY, yOffsets });
      }
    }

    // 5. MTR East Rail twin sky-blue track rails
    if (spec.twinTracks) {
      const tt = spec.twinTracks;
      const { geom, baseY, yOffsets } = buildTwinTracks(
        lines,
        tt.offset,
        tt.width,
        tt.yBias,
        spec.clearR,
        sampler
      );
      if (geom) {
        const mat = new THREE.MeshBasicMaterial({
          color: tt.color,
          transparent: true,
          opacity: 0.9,
          side: THREE.DoubleSide,
          polygonOffset: true,
          polygonOffsetFactor: -2,
          polygonOffsetUnits: -2,
        });
        const mesh = new THREE.Mesh(geom, mat);
        tGroup.add(mesh);
        dynamicGeoms.push({ geom, baseY, yOffsets });
      }
    }

    group.add(tGroup);
    tierGroups[tier] = tGroup;
  }

  // Subtle CUHK campus perimeter boundary hairline
  if (campusOutline && campusOutline.length) {
    const xzOutline = campusOutline.map((line) => line.map((p) => [p[0], p[2]]));
    const { geom, baseY, yOffsets } = buildClearedDeckRibbon(xzOutline, 1.35, 0.95, 2.5, sampler);
    const mat = new THREE.MeshBasicMaterial({
      color: '#7c58aa',
      transparent: true,
      opacity: 0.34,
      side: THREE.DoubleSide,
      depthWrite: false,
    });
    const mesh = new THREE.Mesh(geom, mat);
    mesh.name = 'CampusBoundary';
    group.add(mesh);
    dynamicGeoms.push({ geom, baseY, yOffsets });
  }

  function setFootpathsVisible(visible) {
    if (tierGroups.footpath) tierGroups.footpath.visible = visible;
    if (tierGroups.steps) tierGroups.steps.visible = visible;
  }

  function setExaggeration(exag) {
    for (const item of dynamicGeoms) {
      const pos = item.geom.attributes.position;
      const baseY = item.baseY;
      const yOffsets = item.yOffsets;
      for (let i = 0; i < baseY.length; i++) {
        pos.setY(i, baseY[i] * exag + yOffsets[i]);
      }
      pos.needsUpdate = true;
    }
  }

  return {
    group,
    setFootpathsVisible,
    setExaggeration,
  };
}

function computeMiterPerp(pts, i, halfW) {
  const n = pts.length;
  const p = pts[i];

  let dx1 = 0, dz1 = 0;
  let dx2 = 0, dz2 = 0;

  if (i > 0) {
    dx1 = p[0] - pts[i - 1][0];
    dz1 = p[1] - pts[i - 1][1];
    const l1 = Math.hypot(dx1, dz1) || 1;
    dx1 /= l1;
    dz1 /= l1;
  }
  if (i < n - 1) {
    dx2 = pts[i + 1][0] - p[0];
    dz2 = pts[i + 1][1] - p[1];
    const l2 = Math.hypot(dx2, dz2) || 1;
    dx2 /= l2;
    dz2 /= l2;
  }

  if (i === 0) return [-dz2 * halfW, dx2 * halfW];
  if (i === n - 1) return [-dz1 * halfW, dx1 * halfW];

  const n1x = -dz1, n1z = dx1;
  const n2x = -dz2, n2z = dx2;
  let mx = n1x + n2x;
  let mz = n1z + n2z;
  const mlen = Math.hypot(mx, mz);
  if (mlen < 0.05) {
    return [n1x * halfW, n1z * halfW];
  }
  mx /= mlen;
  mz /= mlen;

  const dot = mx * n1x + mz * n1z;
  const miterScale = Math.min(1.45, 1.0 / Math.max(0.5, dot));
  return [mx * halfW * miterScale, mz * halfW * miterScale];
}

/**
 * Ridge-clearing flat-crowned deck ribbon (left, center, right) whose cross-slope is
 * gently clamped so wide roads remain cleanly level on steep mountain sides.
 */
function buildClearedDeckRibbon(lines, width, yDeck, clearR, sampler) {
  const halfW = width * 0.5;
  const positions = [];
  const rawHeights = [];
  const yOffsets = [];
  const indices = [];
  let vOffset = 0;

  for (const pts of lines) {
    if (pts.length < 2) continue;
    const n = pts.length;

    for (let i = 0; i < n; i++) {
      const cx = pts[i][0];
      const cz = pts[i][1];
      const [px, pz] = computeMiterPerp(pts, i, halfW);

      const lx = cx + px, lz = cz + pz;
      const rx = cx - px, rz = cz - pz;

      const hC = sampler.sampleRoadBase(cx, cz, clearR);
      // Sample edges and ensure deck clears both sides without awkward excessive bank
      const hL = Math.max(hC - 0.35, sampler.sampleRoadBase(lx, lz, clearR * 0.65));
      const hR = Math.max(hC - 0.35, sampler.sampleRoadBase(rx, rz, clearR * 0.65));
      const hMid = Math.max(hC, (hL + hR) * 0.5);

      positions.push(lx, hL + yDeck, lz);
      rawHeights.push(hL);
      yOffsets.push(yDeck);

      positions.push(cx, hMid + yDeck + 0.04, cz);
      rawHeights.push(hMid);
      yOffsets.push(yDeck + 0.04);

      positions.push(rx, hR + yDeck, rz);
      rawHeights.push(hR);
      yOffsets.push(yDeck);
    }

    for (let i = 0; i < n - 1; i++) {
      const a0 = vOffset + i * 3;
      const a1 = a0 + 1;
      const a2 = a0 + 2;
      const b0 = a0 + 3;
      const b1 = a0 + 4;
      const b2 = a0 + 5;
      indices.push(a0, b0, a1, a1, b0, b1);
      indices.push(a1, b1, a2, a2, b1, b2);
    }
    vOffset += n * 3;
  }

  const geom = new THREE.BufferGeometry();
  geom.setAttribute('position', new THREE.Float32BufferAttribute(positions, 3));
  geom.setIndex(indices);
  geom.computeVertexNormals();
  return {
    geom,
    baseY: new Float32Array(rawHeights),
    yOffsets: new Float32Array(yOffsets),
  };
}

/**
 * Builds sloped retaining curb/embankment skirts on BOTH left and right edges of roads,
 * plunging seamlessly into the hillside terrain so raised decks never appear to float.
 */
function buildEmbankmentSkirt(lines, deckW, skirtW, yTop, dropM, clearR, sampler) {
  const halfDeck = deckW * 0.5;
  const halfSkirt = skirtW * 0.5;
  const positions = [];
  const rawHeights = [];
  const yOffsets = [];
  const indices = [];
  let vOffset = 0;

  for (const side of [1, -1]) {
    for (const pts of lines) {
      if (pts.length < 2) continue;
      const n = pts.length;

      for (let i = 0; i < n; i++) {
        const cx = pts[i][0];
        const cz = pts[i][1];
        const [dx, dz] = computeMiterPerp(pts, i, halfDeck * side);
        const [sx, sz] = computeMiterPerp(pts, i, halfSkirt * side);

        const ix = cx + dx, iz = cz + dz;
        const ox = cx + sx, oz = cz + sz;

        const hC = sampler.sampleRoadBase(cx, cz, clearR);
        const hTop = Math.max(hC - 0.35, sampler.sampleRoadBase(ix, iz, clearR * 0.65));
        const hBot = sampler.sampleRaw(ox, oz);

        // Inner top edge (at deck height)
        positions.push(ix, hTop + yTop, iz);
        rawHeights.push(hTop);
        yOffsets.push(yTop);

        // Outer buried embankment foot (plunges below hillside)
        positions.push(ox, hBot - dropM, oz);
        rawHeights.push(hBot);
        yOffsets.push(-dropM);
      }

      for (let i = 0; i < n - 1; i++) {
        const a = vOffset + i * 2;
        const b = a + 1;
        const c = a + 2;
        const d = a + 3;
        indices.push(a, c, b, b, c, d);
      }
      vOffset += n * 2;
    }
  }

  const geom = new THREE.BufferGeometry();
  geom.setAttribute('position', new THREE.Float32BufferAttribute(positions, 3));
  geom.setIndex(indices);
  geom.computeVertexNormals();
  return {
    geom,
    baseY: new Float32Array(rawHeights),
    yOffsets: new Float32Array(yOffsets),
  };
}

function buildJunctionCaps(lines, radius, yDeck, clearR, sampler) {
  const seen = new Set();
  const centers = [];

  for (const pts of lines) {
    if (pts.length < 2) continue;
    for (const p of [pts[0], pts[pts.length - 1]]) {
      const key = `${Math.round(p[0] * 2)},${Math.round(p[1] * 2)}`;
      if (!seen.has(key)) {
        seen.add(key);
        centers.push(p);
      }
    }
  }
  if (!centers.length) return { geom: null, baseY: null, yOffsets: null };

  const segs = 8;
  const positions = [];
  const rawHeights = [];
  const yOffsets = [];
  const indices = [];
  let vOffset = 0;

  for (const [cx, cz] of centers) {
    const hC = sampler.sampleRoadBase(cx, cz, clearR);
    positions.push(cx, hC + yDeck + 0.03, cz);
    rawHeights.push(hC);
    yOffsets.push(yDeck + 0.03);

    for (let k = 0; k < segs; k++) {
      const ang = (k / segs) * Math.PI * 2;
      const x = cx + Math.cos(ang) * radius;
      const z = cz + Math.sin(ang) * radius;
      const h = Math.max(hC - 0.35, sampler.sampleRoadBase(x, z, clearR * 0.65));
      positions.push(x, h + yDeck, z);
      rawHeights.push(h);
      yOffsets.push(yDeck);
    }

    for (let k = 0; k < segs; k++) {
      const cur = vOffset + 1 + k;
      const nxt = vOffset + 1 + ((k + 1) % segs);
      indices.push(vOffset, nxt, cur);
    }
    vOffset += 1 + segs;
  }

  const geom = new THREE.BufferGeometry();
  geom.setAttribute('position', new THREE.Float32BufferAttribute(positions, 3));
  geom.setIndex(indices);
  geom.computeVertexNormals();
  return {
    geom,
    baseY: new Float32Array(rawHeights),
    yOffsets: new Float32Array(yOffsets),
  };
}

function buildDashedCenterline(lines, width, dashLen, gapLen, yBias, clearR, sampler) {
  const halfW = width * 0.5;
  const cycle = dashLen + gapLen;
  const positions = [];
  const rawHeights = [];
  const yOffsets = [];
  const indices = [];
  let vOffset = 0;

  for (const pts of lines) {
    if (pts.length < 2) continue;
    let distAcc = 0;

    for (let i = 0; i < pts.length - 1; i++) {
      const [x0, z0] = pts[i];
      const [x1, z1] = pts[i + 1];
      const segLen = Math.hypot(x1 - x0, z1 - z0);
      if (segLen < 0.2) continue;

      const dx = (x1 - x0) / segLen;
      const dz = (z1 - z0) / segLen;
      const px = -dz * halfW;
      const pz = dx * halfW;

      let s = 0;
      while (s < segLen) {
        const phase = (distAcc + s) % cycle;
        if (phase < dashLen) {
          const drawLen = Math.min(dashLen - phase, segLen - s);
          if (drawLen > 0.6) {
            const ax = x0 + dx * s, az = z0 + dz * s;
            const bx = x0 + dx * (s + drawLen), bz = z0 + dz * (s + drawLen);

            const hA = sampler.sampleRoadBase(ax, az, clearR);
            const hB = sampler.sampleRoadBase(bx, bz, clearR);

            positions.push(ax + px, hA + yBias, az + pz);
            rawHeights.push(hA); yOffsets.push(yBias);
            positions.push(ax - px, hA + yBias, az - pz);
            rawHeights.push(hA); yOffsets.push(yBias);
            positions.push(bx + px, hB + yBias, bz + pz);
            rawHeights.push(hB); yOffsets.push(yBias);
            positions.push(bx - px, hB + yBias, bz - pz);
            rawHeights.push(hB); yOffsets.push(yBias);

            indices.push(vOffset, vOffset + 2, vOffset + 1, vOffset + 1, vOffset + 2, vOffset + 3);
            vOffset += 4;
          }
          s += Math.max(0.2, drawLen);
        } else {
          s += cycle - phase;
        }
      }
      distAcc += segLen;
    }
  }

  if (!positions.length) return { geom: null, baseY: null, yOffsets: null };
  const geom = new THREE.BufferGeometry();
  geom.setAttribute('position', new THREE.Float32BufferAttribute(positions, 3));
  geom.setIndex(indices);
  return {
    geom,
    baseY: new Float32Array(rawHeights),
    yOffsets: new Float32Array(yOffsets),
  };
}

function buildTwinTracks(lines, lateralOffset, railWidth, yBias, clearR, sampler) {
  const halfW = railWidth * 0.5;
  const positions = [];
  const rawHeights = [];
  const yOffsets = [];
  const indices = [];
  let vOffset = 0;

  for (const side of [-1, 1]) {
    for (const pts of lines) {
      if (pts.length < 2) continue;
      const n = pts.length;

      for (let i = 0; i < n; i++) {
        const cx = pts[i][0];
        const cz = pts[i][1];
        const [ox, oz] = computeMiterPerp(pts, i, lateralOffset * side);
        const [rx, rz] = computeMiterPerp(pts, i, halfW);

        const xA = cx + ox + rx, zA = cz + oz + rz;
        const xB = cx + ox - rx, zB = cz + oz - rz;
        const hC = sampler.sampleRoadBase(cx, cz, clearR);
        const hA = Math.max(hC - 0.3, sampler.sampleRoadBase(xA, zA, clearR * 0.65));
        const hB = Math.max(hC - 0.3, sampler.sampleRoadBase(xB, zB, clearR * 0.65));

        positions.push(xA, hA + yBias, zA);
        rawHeights.push(hA); yOffsets.push(yBias);
        positions.push(xB, hB + yBias, zB);
        rawHeights.push(hB); yOffsets.push(yBias);
      }

      for (let i = 0; i < n - 1; i++) {
        const a = vOffset + i * 2;
        const b = a + 1;
        const c = a + 2;
        const d = a + 3;
        indices.push(a, c, b, b, c, d);
      }
      vOffset += n * 2;
    }
  }

  if (!positions.length) return { geom: null, baseY: null, yOffsets: null };
  const geom = new THREE.BufferGeometry();
  geom.setAttribute('position', new THREE.Float32BufferAttribute(positions, 3));
  geom.setIndex(indices);
  return {
    geom,
    baseY: new Float32Array(rawHeights),
    yOffsets: new Float32Array(yOffsets),
  };
}
