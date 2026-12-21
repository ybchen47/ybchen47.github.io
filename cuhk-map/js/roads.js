import * as THREE from 'three';
import { surfaceBuilder } from './surface.js';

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

export function buildRoads(roadsData, campusOutline, sampler) {
  const group = new THREE.Group();
  group.name = 'RoadsGroup';
  const layers = {};
  function draw(parent, surface, color, height, name) {
    const mat = new THREE.MeshBasicMaterial({
      color, side: THREE.DoubleSide, toneMapped: false,
      polygonOffset: true, polygonOffsetUnits: -Math.round(height * 60),
      polygonOffsetFactor: name === 'Edge' ? 0 : -0.35,
    });
    const mesh = new THREE.Mesh(surface.geometry(), mat);
    mesh.position.y = height;
    mesh.name = name;
    parent.add(mesh);
  }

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

  if (campusOutline?.length) {
    const boundary = surfaceBuilder(sampler);
    for (const line of campusOutline) {
      strip(boundary, stations(line.map(([x, , z]) => [x, z])), 0.6);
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
  return { group, setFootpathsVisible, setExaggeration };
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
