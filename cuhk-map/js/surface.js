import * as THREE from 'three';

// Densify sparse polylines (e.g. compressed straight road/route segments) at runtime
// so terrain grading, benching, viaduct profiles, and bus lane offsets match dense inputs.
export function densifyLine(line, maxStep = 5.0) {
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

export function densifyPathWithWidths(path, halfWidths, maxStep = 4.5) {
  if (!path || path.length < 2) return { path: path || [], halfWidths: halfWidths || null };
  const hasHW = Boolean(halfWidths && halfWidths.length === path.length);
  const outPts = [path[0]];
  const outHW = hasHW ? [halfWidths[0]] : null;
  for (let i = 1; i < path.length; i++) {
    const a = path[i - 1], b = path[i];
    const dx = b[0] - a[0], dz = b[1] - a[1];
    const len = Math.hypot(dx, dz);
    if (len > maxStep) {
      const n = Math.ceil(len / maxStep);
      const hwA = hasHW ? halfWidths[i - 1] : 0;
      const hwB = hasHW ? halfWidths[i] : 0;
      for (let k = 1; k < n; k++) {
        const t = k / n;
        outPts.push([a[0] + dx * t, a[1] + dz * t]);
        if (hasHW) outHW.push(hwA + (hwB - hwA) * t);
      }
    }
    outPts.push(b);
    if (hasHW) outHW.push(halfWidths[i]);
  }
  return { path: outPts, halfWidths: outHW };
}

// A PlaneGeometry cell has a diagonal from (1, 0) to (0, 1). Cut each
// convex patch on all three families of grid lines before sampling height.
// Within each resulting polygon the terrain is exactly one affine plane.
export function splitOnTerrain(points, grid, emit, axis = 0) {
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

// Store unexaggerated elevation in geometry. Scale the mesh about world
// zero, then translate by the layer's fixed clearance in metres.
export function surfaceBuilder(sampler, onVertex, clip) {
  const positions = [], indices = [];
  function emit(poly) {
    const start = positions.length / 3;
    for (const [x, z] of poly) {
      positions.push(x, sampler.sampleRaw(x, z), z);
      onVertex?.(x, z);
    }
    for (let i = 2; i < poly.length; i++) {
      indices.push(start, start + i - 1, start + i);
    }
  }
  const split = poly => splitOnTerrain(poly, sampler.grid, emit);
  const add = clip ? clip(split) : split;
  // Clip an entire strip segment in one pass unless it folds at a
  // hairpin. Avoid introducing a diagonal across every grid boundary.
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
  function geometry() {
    const geom = new THREE.BufferGeometry();
    const vertices = new Float32Array(positions);
    // Neighbouring clipped road patches share corners. Only merge exact GPU
    // positions on plain surfaces, never vertices carrying route attributes.
    const points = !onVertex && vertices.length > 4096
      ? shareCorners(vertices, indices) : vertices;
    geom.setAttribute('position', new THREE.BufferAttribute(points, 3));
    geom.setIndex(indices);
    return geom;
  }
  return { add, quad, geometry };
}

function shareCorners(vertices, indices) {
  // Direct-mapped, bounded lookup. A collision just loses a reuse opportunity.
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

// Triangulate in map coordinates first so concave outlines and interior
// courtyards are respected by both surface fills and foundation sampling.
export function footprintTriangles(outer, holes = []) {
  const rings = [outer, ...holes].map(ring => ring.map(([x, z]) => new THREE.Vector2(x, z)));
  const faces = THREE.ShapeUtils.triangulateShape(rings[0], rings.slice(1));
  const points = rings.flat().map(v => [v.x, v.y]);
  return faces.map(face => face.map(i => points[i]));
}
