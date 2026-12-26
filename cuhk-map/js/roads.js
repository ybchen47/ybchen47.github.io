import * as THREE from 'three';
import { surfaceBuilder, densifyLine } from './surface.js';
import { isOverpassSpan } from './terrain.js';

// Metres in map space. Small fixed offsets give deterministic priority at
// crossings without lifting an entire road to the highest nearby hillside.
const tiers = {
  footpath: { width: 2.2, color: '#eee1c8', y: 0.23 },
  steps:    { width: 2.4, color: '#c3955e', y: 0.31 },
  service:  { width: 3.8, color: '#84919b', y: 0.39 },
  campus:   { width: 7.0, color: '#516172', y: 0.47, dash: [4.8, 4.6, 0.42] },
  highway:  { width: 11.4, color: '#435263', y: 0.57, dash: [6.5, 6, 0.52] },
  rail:     { width: 5.0, color: '#53677c', y: 0.67 },
};

export function buildRoads(roadsData, campusOutline, sampler, prebuilt = null) {
  const group = new THREE.Group();
  group.name = 'RoadsGroup';
  const layers = {};
  const nightTintTargets = [];

  function computeNightColor(hex, role) {
    const n = parseInt(String(hex).replace('#', ''), 16);
    const sr = ((n >> 16) & 255) / 255;
    const sg = ((n >> 8) & 255) / 255;
    const sb = (n & 255) / 255;
    // Scale perceptual sRGB luminance and blend gently toward cool slate night ambient
    let scale = 0.36, mix = 0.28, tr = 0.105, tg = 0.165, tb = 0.265;
    if (role === 'markings') {
      scale = 0.56; mix = 0.16; tr = 0.30; tg = 0.42; tb = 0.58;
    } else if (role === 'edge') {
      scale = 0.28; mix = 0.32; tr = 0.09; tg = 0.14; tb = 0.22;
    } else if (role === 'boundary') {
      scale = 0.44; mix = 0.22; tr = 0.18; tg = 0.24; tb = 0.36;
    }
    const r = Math.min(1, sr * scale * (1 - mix) + tr * mix);
    const g = Math.min(1, sg * scale * (1 - mix) + tg * mix);
    const b = Math.min(1, sb * scale * (1 - mix) + tb * mix);
    return new THREE.Color().setRGB(r, g, b, THREE.SRGBColorSpace);
  }

  function drawGeom(parent, geom, color, height, name) {
    const mat = new THREE.MeshBasicMaterial({
      color, side: THREE.DoubleSide, toneMapped: false,
      polygonOffset: true, polygonOffsetUnits: -Math.round(height * 60),
      polygonOffsetFactor: name === 'Edge' ? 0 : -0.35,
    });
    const role =
      name.includes('Markings') ? 'markings' :
      name.includes('Edge') ? 'edge' :
      name === 'CampusBoundary' ? 'boundary' : 'deck';
    nightTintTargets.push({
      mat,
      orig: mat.color.clone(),
      night: computeNightColor(color, role),
    });
    const mesh = new THREE.Mesh(geom, mat);
    mesh.position.y = height;
    mesh.name = name;
    parent.add(mesh);
  }
  function draw(parent, surface, color, height, name) {
    drawGeom(parent, surface.geometry(), color, height, name);
  }
  function wrapBuf(buf) {
    const geom = new THREE.BufferGeometry();
    geom.setAttribute('position', new THREE.BufferAttribute(buf.positions, 3));
    geom.setIndex(new THREE.BufferAttribute(buf.indices, 1));
    return geom;
  }

  const overpassRoadLines = [];
  const overpassFootpathLines = [];

  if (prebuilt && prebuilt.layers) {
    for (const [tier, spec] of Object.entries(tiers)) {
      const lines = roadsData[tier];
      if (!lines?.length) continue;
      const layer = new THREE.Group();
      layer.name = 'RoadTier_' + tier;
      layers[tier] = layer;
      group.add(layer);
      for (const line of lines) {
        if (isOverpassSpan(tier, line)) {
          if (tier === 'campus') overpassRoadLines.push(line);
          else if (tier === 'footpath') overpassFootpathLines.push(line);
        }
      }
      const pLayer = prebuilt.layers[tier];
      if (!pLayer) continue;
      const radius = spec.width / 2;
      drawGeom(layer, wrapBuf(pLayer.edge), radius < 1.5 ? '#ab9b82' : '#e0ded3', spec.y - 0.055, 'Edge');
      drawGeom(layer, wrapBuf(pLayer.deck), spec.color, spec.y, 'Deck');
      if (pLayer.marks) {
        drawGeom(layer, wrapBuf(pLayer.marks), spec.dash ? '#e1e4dd' : '#65caff', spec.y + 0.035, 'Markings');
      }
    }
  } else {
    for (const [tier, spec] of Object.entries(tiers)) {
      const lines = roadsData[tier];
      if (!lines?.length) continue;
      const layer = new THREE.Group();
      layer.name = 'RoadTier_' + tier;
      layers[tier] = layer;
      group.add(layer);
      const deck = surfaceBuilder(sampler);
      const edge = surfaceBuilder(sampler);
      const marks = surfaceBuilder(sampler);
      const radius = spec.width / 2;
      const border = radius + (radius < 1.5 ? 0.18 : 0.38);
      const ends = new Set();
      for (const line of lines) {
        if (isOverpassSpan(tier, line)) {
          if (tier === 'campus') overpassRoadLines.push(line);
          else if (tier === 'footpath') overpassFootpathLines.push(line);
          continue;
        }
        const chains = splitSharpCorners(line);
        let dashOffset = 0;
        for (const chain of chains) {
          const pts = stations(chain);
          if (pts.length < 2) continue;
          strip(deck, pts, radius);
          strip(edge, pts, border);
          for (const p of [pts[0], pts.at(-1)]) {
            const key = p.x.toFixed(2) + ',' + p.z.toFixed(2);
            if (ends.has(key)) continue;
            ends.add(key);
            cap(deck, p, radius);
            cap(edge, p, border);
          }
          if (spec.dash) dashOffset = dashes(marks, pts, ...spec.dash, dashOffset);
          if (tier === 'rail') {
            strip(marks, pts, 0.36, 1.15);
            strip(marks, pts, 0.36, -1.15);
          }
        }
      }
      draw(layer, edge, radius < 1.5 ? '#ab9b82' : '#e0ded3', spec.y - 0.055, 'Edge');
      draw(layer, deck, spec.color, spec.y, 'Deck');
      if (spec.dash || tier === 'rail') {
        draw(layer, marks, spec.dash ? '#e1e4dd' : '#65caff', spec.y + 0.035, 'Markings');
      }
    }
  }

  // Build elevated 3D overpass viaduct (deck, curbs, dashed markings, concrete box girder,
  // safety parapets, and median support piers) spanning cleanly over East Rail & Tolo Highway.
  if (overpassRoadLines.length || overpassFootpathLines.length) {
    buildOverpassViaduct(group, layers, overpassRoadLines, overpassFootpathLines, sampler, draw);
  }

  if (prebuilt && prebuilt.boundary) {
    drawGeom(group, wrapBuf(prebuilt.boundary), '#9286a6', 0.1, 'CampusBoundary');
  } else if (campusOutline?.length) {
    const boundary = surfaceBuilder(sampler);
    for (const line of campusOutline) {
      strip(boundary, stations(line.map((p) => (p.length >= 3 ? [p[0], p[2]] : [p[0], p[1]]))), 0.6);
    }
    draw(group, boundary, '#9286a6', 0.1, 'CampusBoundary');
  }

  function setFootpathsVisible(visible) {
    if (layers.footpath) layers.footpath.visible = visible;
    if (layers.steps) layers.steps.visible = visible;
  }

  function setExaggeration(exag) {
    group.traverse(child => { if (child.isMesh) child.scale.y = exag; });
  }

  function setNightFactor(t) {
    const f = Math.max(0, Math.min(1, t || 0));
    for (const item of nightTintTargets) {
      if (f <= 0.001) item.mat.color.copy(item.orig);
      else item.mat.color.copy(item.orig).lerp(item.night, f);
    }
  }

  return { group, setFootpathsVisible, setExaggeration, setNightFactor };
}

// Split polylines wherever the interior turn angle exceeds 45° so each side
// uses clean segment normals and the vertex receives a round cap() join instead
// of a pinched or folded clamped miter.
const SHARP_COS = Math.cos((45 * Math.PI) / 180);

function splitSharpCorners(line) {
  const pts = line.filter(([x, z], i) => !i || x !== line[i - 1][0] || z !== line[i - 1][1]);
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

function stations(line) {
  const pts = line.filter(([x, z], i) => !i || x !== line[i - 1][0] || z !== line[i - 1][1]);
  return pts.map(([x, z], i) => {
    const [nx, nz] = computeMiterPerp(pts, i, 1);
    return { x, z, nx, nz };
  });
}

function offset(p, w) {
  return [p.x + p.nx * w, p.z + p.nz * w];
}

function strip(surface, pts, radius, shift = 0) {
  for (let i = 1; i < pts.length; i++) {
    const a = pts[i - 1], b = pts[i];
    const left = shift + radius, right = shift - radius;
    surface.quad(offset(a, left), offset(b, left), offset(b, right), offset(a, right));
  }
}

function cap(surface, p, radius) {
  const ring = [];
  for (let i = 0; i < 12; i++) {
    const theta = i * Math.PI / 6;
    ring.push([p.x + radius * Math.cos(theta), p.z + radius * Math.sin(theta)]);
  }
  surface.add(ring);
}

// Keep the dash phase continuous through short segments and across sharp-corner splits,
// following the same miter normals as the pavement.
function dashes(surface, pts, dash, gap, width, startDistance = 0) {
  const cycle = dash + gap;
  let distance = startDistance;
  for (let i = 1; i < pts.length; i++) {
    const a = pts[i - 1], b = pts[i];
    const len = Math.hypot(b.x - a.x, b.z - a.z);
    if (len < 1e-6) continue;
    function at(d) {
      const t = (d - distance) / len;
      return {
        x: a.x + (b.x - a.x) * t, z: a.z + (b.z - a.z) * t,
        nx: a.nx + (b.nx - a.nx) * t, nz: a.nz + (b.nz - a.nz) * t,
      };
    }
    for (let d = Math.floor(distance / cycle) * cycle; d < distance + len; d += cycle) {
      const from = Math.max(d, distance), to = Math.min(d + dash, distance + len);
      if (to > from + 1e-5) strip(surface, [at(from), at(to)], width / 2);
    }
    distance += len;
  }
  return distance;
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
 * Elevated surface builder (no terrain grid splitting) for bridge decks & markings.
 */
function elevatedSurfaceBuilder(heightFn) {
  const positions = [];
  const indices = [];
  function add(poly) {
    const start = positions.length / 3;
    for (const [x, z] of poly) {
      positions.push(x, heightFn(x, z), z);
    }
    for (let i = 2; i < poly.length; i++) {
      indices.push(start, start + i - 1, start + i);
    }
  }
  function quad(a, b, c, d) {
    add([a, b, c, d]);
  }
  function geometry() {
    const geom = new THREE.BufferGeometry();
    geom.setAttribute('position', new THREE.Float32BufferAttribute(positions, 3));
    geom.setIndex(indices);
    return geom;
  }
  return { add, quad, geometry };
}

/**
 * Extrude a closed rectangular 3D beam along a 3D centerline with per-station height.
 */
function extrudeBridgePrism(pts, heightAt, shift, halfW, yTopOff, yBotOff) {
  const positions = [];
  const indices = [];
  const left = shift + halfW;
  const right = shift - halfW;
  for (let i = 0; i < pts.length; i++) {
    const p = pts[i];
    const yBase = heightAt(p.x, p.z);
    const lx = p.x + p.nx * left, lz = p.z + p.nz * left;
    const rx = p.x + p.nx * right, rz = p.z + p.nz * right;
    const yt = yBase + yTopOff;
    const yb = yBase + yBotOff;
    // 4 vertices per cross-section: 0=LT, 1=RT, 2=RB, 3=LB
    positions.push(lx, yt, lz, rx, yt, rz, rx, yb, rz, lx, yb, lz);
    if (i > 0) {
      const a = (i - 1) * 4;
      const b = i * 4;
      // Top, Right, Bottom, Left faces
      indices.push(a + 0, b + 0, b + 1, a + 0, b + 1, a + 1);
      indices.push(a + 1, b + 1, b + 2, a + 1, b + 2, a + 2);
      indices.push(a + 2, b + 2, b + 3, a + 2, b + 3, a + 3);
      indices.push(a + 3, b + 3, b + 0, a + 3, b + 0, a + 0);
    }
  }
  // End caps
  if (pts.length >= 2) {
    indices.push(0, 1, 2, 0, 2, 3);
    const e = (pts.length - 1) * 4;
    indices.push(e + 0, e + 2, e + 1, e + 0, e + 3, e + 2);
  }
  const geom = new THREE.BufferGeometry();
  geom.setAttribute('position', new THREE.Float32BufferAttribute(positions, 3));
  geom.setIndex(indices);
  geom.computeVertexNormals();
  return geom;
}

function buildOverpassViaduct(group, layers, roadLines, footpathLines, sampler, draw) {
  const bridgeGroup = new THREE.Group();
  bridgeGroup.name = 'OverpassViaduct';
  group.add(bridgeGroup);

  const concreteMat = new THREE.MeshStandardMaterial({
    color: '#d4d2c9',
    roughness: 0.86,
    metalness: 0.03,
  });
  const pierMat = new THREE.MeshStandardMaterial({
    color: '#bcc1c7',
    roughness: 0.88,
    metalness: 0.04,
  });

  // Compute a smooth non-clipping elevation profile along the span:
  // starts/ends strictly flush with abutment terrain, arches cleanly above East Rail
  // & Tolo Highway, and clears both edges of any west/east hillside berm.
  function buildBridgeProfile(rawLine, halfW, crownM = 2.4) {
    const ordered = rawLine[0][0] <= rawLine[rawLine.length - 1][0] ? rawLine : [...rawLine].reverse();
    const pts = stations(densifyLine(ordered, 4.0));
    const n = pts.length;
    if (n < 2) return null;

    const p0 = pts[0];
    const p1 = pts[n - 1];
    const yW = sampler.sampleRaw(p0.x, p0.z);
    const yE = sampler.sampleRaw(p1.x, p1.z);
    const vx = p1.x - p0.x;
    const vz = p1.z - p0.z;
    const lenSq = Math.max(1e-6, vx * vx + vz * vz);

    const ts = new Float64Array(n);
    const minY = new Float64Array(n);
    const ys = new Float64Array(n);
    for (let i = 0; i < n; i++) {
      const p = pts[i];
      const t = Math.max(0, Math.min(1, ((p.x - p0.x) * vx + (p.z - p0.z) * vz) / lenSq));
      ts[i] = t;
      let yFloor = sampler.sampleRaw(p.x, p.z);
      if (i > 0 && i < n - 1) {
        for (const s of [-halfW, halfW]) {
          yFloor = Math.max(yFloor, sampler.sampleRaw(p.x + p.nx * s, p.z + p.nz * s));
        }
        yFloor += 0.14;
      }
      minY[i] = yFloor;
      const arch = yW + (yE - yW) * t + crownM * Math.sin(Math.PI * t);
      ys[i] = i === 0 ? yW : i === n - 1 ? yE : Math.max(arch, yFloor);
    }

    // Smooth vertical curvature while keeping endpoints flush and deck strictly above terrain
    for (let pass = 0; pass < 8; pass++) {
      for (let i = 1; i < n - 1; i++) {
        const sm = 0.25 * ys[i - 1] + 0.5 * ys[i] + 0.25 * ys[i + 1];
        ys[i] = Math.max(minY[i], sm);
      }
    }

    const heightAt = (x, z) => {
      const t = Math.max(0, Math.min(1, ((x - p0.x) * vx + (z - p0.z) * vz) / lenSq));
      let lo = 0;
      let hi = n - 1;
      while (hi - lo > 1) {
        const mid = (lo + hi) >> 1;
        if (ts[mid] <= t) lo = mid;
        else hi = mid;
      }
      const span = Math.max(1e-6, ts[hi] - ts[lo]);
      const f = Math.max(0, Math.min(1, (t - ts[lo]) / span));
      return ys[lo] + (ys[hi] - ys[lo]) * f;
    };

    return { pts, ys, heightAt };
  }

  // 1. Vehicular overpass deck + box girder + parapets + median support piers
  const roadSpec = tiers.campus;
  const roadR = roadSpec.width / 2;
  const roadB = roadR + 0.38;
  for (const line of roadLines) {
    const prof = buildBridgeProfile(line, roadB, 2.4);
    if (!prof) continue;
    const { pts, heightAt } = prof;

    const deck = elevatedSurfaceBuilder(heightAt);
    const edge = elevatedSurfaceBuilder(heightAt);
    const marks = elevatedSurfaceBuilder(heightAt);
    strip(deck, pts, roadR);
    strip(edge, pts, roadB);
    dashes(marks, pts, ...roadSpec.dash, 0);
    draw(bridgeGroup, edge, '#e0ded3', roadSpec.y - 0.055, 'BridgeEdge');
    draw(bridgeGroup, deck, roadSpec.color, roadSpec.y, 'BridgeDeck');
    draw(bridgeGroup, marks, '#e1e4dd', roadSpec.y + 0.035, 'BridgeMarkings');

    // Box girder slab directly under carriageway (position.y = roadSpec.y keeps clearance exact at all exag)
    const girder = new THREE.Mesh(
      extrudeBridgePrism(pts, heightAt, 0, roadB + 0.14, -0.08, -1.2),
      concreteMat
    );
    girder.position.y = roadSpec.y;
    girder.castShadow = true;
    girder.receiveShadow = true;
    bridgeGroup.add(girder);

    // North & south architectural concrete parapets along the carriageway edges
    for (const side of [-1, 1]) {
      const parapet = new THREE.Mesh(
        extrudeBridgePrism(pts, heightAt, side * (roadB + 0.12), 0.18, 0.92, -0.12),
        concreteMat
      );
      parapet.position.y = roadSpec.y;
      parapet.castShadow = true;
      parapet.receiveShadow = true;
      bridgeGroup.add(parapet);
    }

    // Twin-column support piers planted cleanly in the non-lane medians (rail/hwy divider, hwy median, east embankment)
    const pierFracs = [0.43, 0.62, 0.80];
    for (const frac of pierFracs) {
      const idx = Math.max(1, Math.min(pts.length - 2, Math.round(frac * (pts.length - 1))));
      const p = pts[idx];
      const topY = heightAt(p.x, p.z) - 1.15;
      const gndY = sampler.sampleRaw(p.x, p.z) - 2.2;
      const h = topY - gndY;
      if (h < 2.2) continue;

      const angle = Math.atan2(p.nx, p.nz);
      const capGeo = new THREE.BoxGeometry(1.5, 0.85, roadSpec.width + 0.8);
      capGeo.rotateY(angle);
      capGeo.translate(p.x, topY - 0.42, p.z);
      const capMesh = new THREE.Mesh(capGeo, pierMat);
      capMesh.position.y = roadSpec.y;
      capMesh.castShadow = true;
      capMesh.receiveShadow = true;
      bridgeGroup.add(capMesh);

      for (const lat of [-2.1, 2.1]) {
        const cx = p.x + p.nx * lat;
        const cz = p.z + p.nz * lat;
        const colGeo = new THREE.CylinderGeometry(0.62, 0.72, h, 10);
        colGeo.translate(cx, gndY + h * 0.5, cz);
        const colMesh = new THREE.Mesh(colGeo, pierMat);
        colMesh.position.y = roadSpec.y;
        colMesh.castShadow = true;
        colMesh.receiveShadow = true;
        bridgeGroup.add(colMesh);
      }
    }
  }

  // 2. Adjacent cantilevered pedestrian walkway on the south side of the bridge
  const fpSpec = tiers.footpath;
  const fpR = fpSpec.width / 2;
  const fpB = fpR + 0.18;
  const fpParent = layers.footpath || bridgeGroup;
  for (const line of footpathLines) {
    const prof = buildBridgeProfile(line, fpB, 2.4);
    if (!prof) continue;
    const { pts, heightAt } = prof;

    const deck = elevatedSurfaceBuilder(heightAt);
    const edge = elevatedSurfaceBuilder(heightAt);
    strip(deck, pts, fpR);
    strip(edge, pts, fpB);
    draw(fpParent, edge, '#ab9b82', fpSpec.y - 0.055, 'BridgeFootpathEdge');
    draw(fpParent, deck, fpSpec.color, fpSpec.y, 'BridgeFootpathDeck');

    const slab = new THREE.Mesh(
      extrudeBridgePrism(pts, heightAt, 0, fpB + 0.12, -0.08, -0.78),
      concreteMat
    );
    slab.position.y = fpSpec.y;
    slab.castShadow = true;
    slab.receiveShadow = true;
    fpParent.add(slab);

    // Outer (south, +normal) pedestrian railing
    const railParapet = new THREE.Mesh(
      extrudeBridgePrism(pts, heightAt, fpB + 0.1, 0.14, 0.88, -0.1),
      concreteMat
    );
    railParapet.position.y = fpSpec.y;
    railParapet.castShadow = true;
    railParapet.receiveShadow = true;
    fpParent.add(railParapet);
  }
}
