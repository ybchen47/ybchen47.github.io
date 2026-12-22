import * as THREE from 'three';

// A PlaneGeometry cell has a diagonal from (1, 0) to (0, 1). Cut each
// convex patch on all three families of grid lines before sampling height.
// Within each resulting polygon the terrain is exactly one affine plane.
export function splitOnTerrain(points, grid, emit, axis = 0) {
  if (axis === 3) {
    emit(points);
    return;
  }
  const origin = [grid.xMin, grid.zMin, grid.xMin + grid.zMin][axis];
  const coord = axis === 2 ? p => p[0] + p[1] : p => p[axis];
  let min = Infinity, max = -Infinity;
  for (const p of points) {
    min = Math.min(min, coord(p));
    max = Math.max(max, coord(p));
  }
  const first = Math.floor((min - origin) / grid.step) + 1;
  for (let cut = origin + first * grid.step; cut < max - 1e-7; cut += grid.step) {
    if (cut <= min + 1e-7) continue;
    const low = [], high = [];
    let a = points[points.length - 1];
    for (const b of points) {
      const da = coord(a) - cut, db = coord(b) - cut;
      if (da * db < 0) {
        const t = da / (da - db);
        const p = [a[0] + t * (b[0] - a[0]), a[1] + t * (b[1] - a[1])];
        low.push(p);
        high.push(p);
      }
      if (db <= 0) low.push(b);
      if (db >= 0) high.push(b);
      a = b;
    }
    splitOnTerrain(low, grid, emit, axis + 1);
    points = high;
  }
  splitOnTerrain(points, grid, emit, axis + 1);
}

// Store unexaggerated elevation in geometry. Scale the mesh about world
// zero, then translate by the layer's fixed clearance in metres.
export function surfaceBuilder(sampler, onVertex) {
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
  function add(poly) {
    splitOnTerrain(poly, sampler.grid, emit);
  }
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
