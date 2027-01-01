import { outsideMall } from './mallPaving.js';
import { stairUV } from './stairUV.js';
import { drawEastApproach } from './eastBridge.js';
import { FKH_RADIUS, fkhLane, mainRoadEnds, drawLaneTaper } from './fkhLoop.js';
import { yiaProfile, yiaRoadEdges, yiaContinuation, smoothBend } from './yiaBridge.js';
import * as THREE from 'three';
import { surfaceBuilder, densifyLine } from './surface.js';
import { isOverpassSpan } from './terrain.js';

// Metres in map space. Small fixed offsets give deterministic priority at
// crossings without lifting an entire road to the highest nearby hillside.
const tiers = {
  footpath: { width: 2.2, color: '#ffffff', y: 0.23 },
  steps:    { width: 2.4, color: '#ffffff', y: 0.31 },
  service:  { width: 3.8, color: '#84919b', y: 0.39 },
  campus:   { width: 7.0, color: '#516172', y: 0.47, dash: [4.8, 4.6, 0.42] },
  highway:  { width: 11.4, color: '#435263', y: 0.57, dash: [6.5, 6, 0.52] },
  rail:     { width: 5.0, color: '#53677c', y: 0.67 },
};

// One tile for the entire stair layer. Mipmaps blend the fine relief into
// a single warm stone colour as the camera pulls back.
function stairTexture() {
  const canvas = document.createElement('canvas');
  canvas.width = 128;
  canvas.height = 32;
  const ctx = canvas.getContext('2d');
  const stone = ctx.createLinearGradient(0, 0, 0, 32);
  for (const [t, color] of [
    [0, '#927b63'], [.13, '#bfa587'], [.38, '#d2bb9e'], [.71, '#dfc9ac'],
    [.74, '#f8ead3'], [.84, '#f0ddbd'], [.87, '#ae9274'], [1, '#89725c'],
  ]) stone.addColorStop(t, color);
  ctx.fillStyle = stone;
  ctx.fillRect(0, 0, 128, 32);
  for (const x of [0, 128]) {
    const inset = x ? -1 : 1;
    ctx.fillStyle = '#a38c73';
    ctx.fillRect(x, 0, inset * 8, 32);
    ctx.fillStyle = '#e9d5b6';
    ctx.fillRect(x, 0, inset * 6, 32);
  }
  const map = new THREE.CanvasTexture(canvas);
  map.colorSpace = THREE.SRGBColorSpace;
  map.wrapT = THREE.RepeatWrapping;
  map.anisotropy = 2;
  return map;
}

// Staggered limestone flags. The bevels and joints are baked once and
// filtered into the base colour at campus scale.
function footpathTexture() {
  const canvas = document.createElement('canvas');
  canvas.width = canvas.height = 128;
  const ctx = canvas.getContext('2d');
  const stone = ['#ecdbc1', '#e9d7bc', '#efdfc6', '#ebd9bf'];
  ctx.fillStyle = '#b9a286';
  ctx.fillRect(0, 0, 128, 128);
  for (let row = 0; row < 4; row++) {
    const y = row * 32;
    for (let col = -(row % 2); col < 4; col++) {
      const x = col * 32 + (row % 2) * 16;
      ctx.fillStyle = '#fcf0da';
      ctx.fillRect(x + 1.5, y + 2, 30.5, 30);
      ctx.fillStyle = stone[(col + row * 3 + 4) % 4];
      ctx.fillRect(x + 3, y + 4, 29, 28);
    }
  }
  const map = new THREE.CanvasTexture(canvas);
  map.colorSpace = THREE.SRGBColorSpace;
  map.wrapS = map.wrapT = THREE.RepeatWrapping;
  return map;
}

// Project in map metres so adjoining paths and their round caps share
// the same joints, without allocating UV buffers for the path network.
function pavingUV(shader) {
  shader.vertexShader = shader.vertexShader.replace(
    '#include <uv_vertex>', 'vMapUv = position.xz / vec2(6.4, 3.6);'
  );
}

export function buildRoads(roadsData, campusOutline, sampler, prebuilt = null) {
  const group = new THREE.Group();
  group.name = 'RoadsGroup';
  const layers = {};
  const nightTintTargets = [];
  const paths = [];
  let detailedPaths = false;
  let paving;

  function setPathDetail(enabled) {
    if (enabled === detailedPaths) return;
    detailedPaths = enabled;
    for (const { mesh, near, far } of paths) mesh.material = enabled ? near : far;
  }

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
    if (geom.hasAttribute('uv') && parent === layers.steps) mat.map = stairTexture();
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
    if (parent === layers.footpath && (name === 'Deck' || name === 'BridgeFootpathDeck')) {
      const far = mat.clone();
      far.color.set('#e9d7bd');
      nightTintTargets.push({ mat: far, orig: far.color.clone(), night: computeNightColor('#e9d7bd', role) });
      paving ??= footpathTexture();
      mat.map = paving;
      mat.onBeforeCompile = pavingUV;
      paths.push({ mesh, near: mat, far });
      mesh.material = far;
    }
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
    geom.userData.openingBands = buf.openingBands;
    if (buf.uv) geom.setAttribute('uv', new THREE.BufferAttribute(buf.uv, 2));
    geom.setIndex(new THREE.BufferAttribute(buf.indices, 1));
    return geom;
  }

  const bend = yiaContinuation(roadsData);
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
        const bridgeId = isOverpassSpan(tier, line);
        if (bridgeId) {
          if (tier === 'campus' || tier === 'service') overpassRoadLines.push({ tier, bridgeId, line, bend });
          else if (tier === 'footpath') overpassFootpathLines.push({ bridgeId, line });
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
      const stairs = tier === 'steps' ? stairUV(spec.width, sampler.sampleRaw) : null;
      const clip = tier === 'footpath' || tier === 'steps' ? outsideMall : null;
      const deck = surfaceBuilder(sampler, stairs?.onVertex, clip);
      const edge = surfaceBuilder(sampler, null, clip);
      const marks = surfaceBuilder(sampler);
      const radius = spec.width / 2;
      const border = radius + (radius < 1.5 ? 0.18 : 0.38);
      const mainEnds = tier === 'campus' && mainRoadEnds(lines);
      const ends = new Set();
      for (const line of lines) {
        const bridgeId = isOverpassSpan(tier, line);
        if (bridgeId) {
          if (tier === 'campus' || tier === 'service') overpassRoadLines.push({ tier, bridgeId, line, bend });
          else if (tier === 'footpath') overpassFootpathLines.push({ bridgeId, line });
          continue;
        }
        if (bend?.segments.has(line)) continue;
        if (tier === 'campus' && drawEastApproach(line, deck, edge, radius, border)) continue;
        const lane = tier === 'campus' && fkhLane(line);
        if (lane && drawLaneTaper(lane, mainEnds, radius, border, deck, edge, stations, cap)) continue;
        const halfWidth = lane ? FKH_RADIUS : radius;
        const curb = lane ? halfWidth + .38 : border;
        const chains = splitSharpCorners(lane || line);
        let dashOffset = 0;
        for (const chain of chains) {
          const pts = stations(chain);
          if (pts.length < 2) continue;
          if (stairs) stairs.draw(deck, pts);
          else strip(deck, pts, halfWidth);
          strip(edge, pts, curb);
          for (const p of [pts[0], pts.at(-1)]) {
            const key = p.x.toFixed(2) + ',' + p.z.toFixed(2) + ',' + halfWidth;
            if (ends.has(key)) continue;
            ends.add(key);
            cap(deck, p, halfWidth);
            cap(edge, p, curb);
          }
          if (!lane && spec.dash) dashOffset = dashes(marks, pts, ...spec.dash, dashOffset);
          if (tier === 'rail') {
            strip(marks, pts, 0.36, 1.15);
            strip(marks, pts, 0.36, -1.15);
          }
        }
      }
      draw(layer, edge, radius < 1.5 ? '#ab9b82' : '#e0ded3', spec.y - 0.055, 'Edge');
      const deckGeom = deck.geometry();
      if (stairs) deckGeom.setAttribute('uv', new THREE.BufferAttribute(stairs.finish(), 2));
      drawGeom(layer, deckGeom, spec.color, spec.y, 'Deck');
      if (spec.dash || tier === 'rail') {
        draw(layer, marks, spec.dash ? '#e1e4dd' : '#65caff', spec.y + 0.035, 'Markings');
      }
    }
  }

  // Build elevated 3D overpass viaducts (deck, curbs, markings, concrete box girder,
  // safety parapets, and support piers) spanning cleanly over East Rail (& Tolo Highway).
  const bridgeDeckSurfaces = [];
  if (overpassRoadLines.length || overpassFootpathLines.length) {
    buildOverpassViaduct(group, layers, overpassRoadLines, overpassFootpathLines, sampler, draw, bridgeDeckSurfaces);
  }

  function sampleBridgeY(x, z) {
    let best = null;
    for (let i = 0; i < bridgeDeckSurfaces.length; i++) {
      const s = bridgeDeckSurfaces[i];
      if (x < s.x0 || x > s.x1 || z < s.z0 || z > s.z1) continue;
      const t = ((x - s.p0x) * s.vx + (z - s.p0z) * s.vz) / s.lenSq;
      if (t < -0.02 || t > 1.02) continue;
      const px = s.p0x + s.vx * t;
      const pz = s.p0z + s.vz * t;
      if (Math.hypot(x - px, z - pz) <= s.halfW + 3.0) {
        const y = s.heightAt(x, z) + s.yOff;
        if (best === null || y > best) best = y;
      }
    }
    return best;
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

  return { group, setFootpathsVisible, setPathDetail, setExaggeration, setNightFactor, sampleBridgeY };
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
 * Optional `taperEnds` smoothly tapers yTopOff toward 0 at the two abutment ends so
 * bridge parapets blend cleanly into ground-level roads and footpaths.
 */
function extrudeBridgePrism(pts, heightAt, shift, halfW, yTopOff, yBotOff, taperEnds = 0) {
  const positions = [];
  const indices = [];
  const left = shift + halfW;
  const right = shift - halfW;
  const last = Math.max(1, pts.length - 1);
  for (let i = 0; i < pts.length; i++) {
    const p = pts[i];
    const yBase = heightAt(p.x, p.z);
    const lx = p.x + p.nx * left, lz = p.z + p.nz * left;
    const rx = p.x + p.nx * right, rz = p.z + p.nz * right;
    let topScale = 1.0;
    if (taperEnds > 0) {
      const f = i / last;
      const edge = Math.min(f, 1.0 - f);
      if (edge < taperEnds) topScale = edge / taperEnds;
    }
    const yt = yBase + yTopOff * topScale;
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

function buildOverpassViaduct(group, layers, roadItems, footpathItems, sampler, draw, deckSurfaces = []) {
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
  // starts/ends strictly flush with abutment terrain and arches cleanly above East Rail (& Tolo Highway).
  function buildBridgeProfile(rawLine, halfW) {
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
    let x0 = Infinity, x1 = -Infinity, z0 = Infinity, z1 = -Infinity;
    for (let i = 0; i < n; i++) {
      const p = pts[i];
      if (p.x < x0) x0 = p.x; if (p.x > x1) x1 = p.x;
      if (p.z < z0) z0 = p.z; if (p.z > z1) z1 = p.z;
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
      const arch = yW + (yE - yW) * t + 2.4 * Math.sin(Math.PI * t);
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

    const margin = halfW + 4.0;
    return {
      pts, ys, heightAt,
      bounds: { p0x: p0.x, p0z: p0.z, vx, vz, lenSq, halfW, x0: x0 - margin, x1: x1 + margin, z0: z0 - margin, z1: z1 + margin },
    };
  }

  function addBridgePiers(parent, pts, heightAt, pierFracs, yOff, capWidth, colOffsets, girderBottomOff, colR = 0.62) {
    for (const frac of pierFracs) {
      const idx = Math.max(1, Math.min(pts.length - 2, Math.round(frac * (pts.length - 1))));
      const p = pts[idx];
      const topY = heightAt(p.x, p.z) + girderBottomOff;
      const gndY = sampler.sampleRaw(p.x, p.z) - 2.2;
      const h = topY - gndY;
      if (h < 2.2) continue;

      const angle = Math.atan2(p.nx, p.nz);
      const capGeo = new THREE.BoxGeometry(1.35, 0.78, capWidth);
      capGeo.rotateY(angle);
      capGeo.translate(p.x, topY - 0.39, p.z);
      const capMesh = new THREE.Mesh(capGeo, pierMat);
      capMesh.position.y = yOff;
      capMesh.castShadow = true;
      capMesh.receiveShadow = true;
      parent.add(capMesh);

      for (const lat of colOffsets) {
        const cx = p.x + p.nx * lat;
        const cz = p.z + p.nz * lat;
        const colGeo = new THREE.CylinderGeometry(colR, colR + 0.1, h, 10);
        colGeo.translate(cx, gndY + h * 0.5, cz);
        const colMesh = new THREE.Mesh(colGeo, pierMat);
        colMesh.position.y = yOff;
        colMesh.castShadow = true;
        colMesh.receiveShadow = true;
        parent.add(colMesh);
      }
    }
  }

  const fpSpec = tiers.footpath;
  const fpR = fpSpec.width / 2;
  const fpB = fpR + 0.18;

  const yiaWalkY = tiers.campus.y + .06;
  function pairedProfile(line, halfW, shift) {
    const { path, heightAt, piers, rampSteps } = yiaProfile(line, shift, sampler, yiaWalkY - fpSpec.y);
    const pts = stations(path);
    const [p0x, p0z] = path[0], [ex, ez] = path.at(-1);
    const vx = ex - p0x, vz = ez - p0z;
    const pad = halfW + 4;
    return { pts, heightAt, piers, rampSteps, bounds: {
      p0x, p0z, vx, vz, lenSq: vx * vx + vz * vz, halfW,
      x0: p0x - pad, x1: ex + pad, z0: p0z - pad, z1: ez + pad,
    } };
  }

  // 1. Vehicular overpass decks + box girders + parapets + support piers
  for (const { tier, bridgeId, line, bend } of roadItems) {
    const isYia = bridgeId === 'yia';
    const roadSpec = isYia ? tiers.campus : tiers[tier];
    const roadR = roadSpec.width / 2;
    const roadB = roadR + 0.38;
    const prof = isYia ? pairedProfile(line, roadB, roadB + fpB + .1) : buildBridgeProfile(line, roadB);
    if (!prof) continue;
    const { bounds } = prof;
    // Once past the bridge, follow the local ground even as the road
    // doubles back north alongside the railway.
    const heightAt = isYia && bend
      ? (x, z) => x > 515 ? sampler.sampleRaw(x, z) : prof.heightAt(x, z)
      : prof.heightAt;
    const span = isYia ? prof.pts.slice(prof.rampSteps, -prof.rampSteps) : prof.pts;
    let pts = prof.pts;
    if (isYia && bend) {
      // Recompute the shared join normal, but keep piers and girders on the span.
      const continuation = densifyLine(smoothBend(bend.path), 3);
      // Give the widened kerb clearance at the building's southeast corner.
      for (const p of continuation) {
        if (p[0] > 570) p[0] += Math.max(0, 1 - Math.abs(p[1] - 468) / 21);
      }
      pts = stations([...pts.map(p => [p.x, p.z]), ...continuation.slice(1)]);
    }
    deckSurfaces.push({ ...bounds, heightAt, yOff: roadSpec.y });

    // Split the approaches on the terrain grid so the pavement follows
    // the same cross-slope as the ground roads at both junctions.
    const surface = () => isYia
      ? surfaceBuilder({ grid: sampler.grid, sampleRaw: heightAt })
      : elevatedSurfaceBuilder(heightAt);
    const deck = surface();
    const edge = surface();
    if (isYia) {
      const [outerL, left, right, outerR] = yiaRoadEdges(pts, roadR);
      for (let i = 1; i < pts.length; i++) {
        deck.quad(left[i - 1], left[i], right[i], right[i - 1]);
        edge.quad(outerL[i - 1], outerL[i], left[i], left[i - 1]);
        edge.quad(right[i - 1], right[i], outerR[i], outerR[i - 1]);
      }
      if (bend) {
        cap(deck, pts.at(-1), roadR);
        cap(edge, pts.at(-1), roadB);
      }
      // Extend just under the main road to cover the two slightly different
      // approach bearings of the adjoining campus segments.
      deck.quad(left[0], right[0], [right[0][0] - 1, right[0][1] - 1], [left[0][0] - 1, left[0][1] - 1]);
    } else {
      strip(deck, pts, roadR);
      strip(edge, pts, roadB);
    }
    draw(bridgeGroup, edge, '#e0ded3', roadSpec.y - 0.055, 'BridgeEdge');
    draw(bridgeGroup, deck, roadSpec.color, roadSpec.y, 'BridgeDeck');
    if (roadSpec.dash) {
      const marks = surface();
      const marked = isYia ? pts.slice(prof.rampSteps) : pts;
      if (isYia && bend) {
        const end = pts.at(-1);
        while (marked.length && Math.hypot(marked.at(-1).x - end.x, marked.at(-1).z - end.z) < roadR) marked.pop();
      }
      dashes(marks, marked, ...roadSpec.dash, 0);
      draw(bridgeGroup, marks, '#e1e4dd', roadSpec.y + 0.035, 'BridgeMarkings');
    }

    // Keep the barriers and box girder out of the turning area.
    const girderBot = isYia ? -0.96 : -1.2;
    const girder = new THREE.Mesh(
      extrudeBridgePrism(span, heightAt, 0, roadB + 0.14, -0.08, girderBot),
      concreteMat
    );
    girder.position.y = roadSpec.y;
    girder.castShadow = true;
    girder.receiveShadow = true;
    bridgeGroup.add(girder);

    for (const side of [-1, 1]) {
      const parapet = new THREE.Mesh(
        extrudeBridgePrism(span, heightAt, side * (roadB + 0.12), 0.16, 0.90, -0.12, isYia ? 0.10 : 0),
        concreteMat
      );
      parapet.position.y = roadSpec.y;
      parapet.castShadow = true;
      parapet.receiveShadow = true;
      bridgeGroup.add(parapet);
    }

    if (isYia) {
      addBridgePiers(bridgeGroup, prof.pts, heightAt, prof.piers, roadSpec.y, roadSpec.width + 0.6, [-1.25, 1.25], -0.92, 0.48);
    } else {
      addBridgePiers(bridgeGroup, pts, heightAt, [0.43, 0.62, 0.80], roadSpec.y, roadSpec.width + 0.8, [-2.1, 2.1], -1.15, 0.62);
    }
  }

  // 2. Pedestrian bridge decks (adjacent walkway on Campus Circuit East & parallel footbridge at YIA)
  const fpParent = layers.footpath || bridgeGroup;
  for (const { bridgeId, line } of footpathItems) {
    const isYia = bridgeId === 'yia';
    const prof = isYia ? pairedProfile(line, fpB, 0) : buildBridgeProfile(line, fpB);
    const walkY = isYia ? yiaWalkY : fpSpec.y;
    if (!prof) continue;
    const { pts, heightAt, bounds } = prof;
    deckSurfaces.push({ ...bounds, heightAt, yOff: walkY });

    const deck = elevatedSurfaceBuilder(heightAt);
    const edge = elevatedSurfaceBuilder(heightAt);
    strip(deck, pts, fpR);
    strip(edge, pts, fpB);
    draw(fpParent, edge, '#ab9b82', walkY - 0.055, 'BridgeFootpathEdge');
    draw(fpParent, deck, fpSpec.color, walkY, 'BridgeFootpathDeck');

    const slab = new THREE.Mesh(
      extrudeBridgePrism(pts, heightAt, 0, fpB + 0.12, -0.08, -0.78),
      concreteMat
    );
    slab.position.y = walkY;
    slab.castShadow = true;
    slab.receiveShadow = true;
    fpParent.add(slab);

    // Parapets: 'east' cantilevers off the south (+normal) side of the road bridge;
    // YIA shares the road parapet, so just add the outer pedestrian rail.
    {
      const side = isYia ? -1 : 1;
      const railParapet = new THREE.Mesh(
        extrudeBridgePrism(pts, heightAt, side * (fpB + 0.1), 0.14, 0.88, -0.1, isYia ? 0.12 : 0),
        concreteMat
      );
      railParapet.position.y = walkY;
      railParapet.castShadow = true;
      railParapet.receiveShadow = true;
      fpParent.add(railParapet);
    }

    if (isYia) {
      addBridgePiers(fpParent, pts, heightAt, prof.piers, walkY, fpSpec.width + 0.4, [0], -0.74, 0.42);
    }
  }
}
