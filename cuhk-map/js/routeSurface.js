import * as THREE from 'three';
import { footprintTriangles, surfaceBuilder } from './surface.js';

// Keep a small spatial index of actual footprints. The same clearance
// calculation is used for the lane followed by the bus and its highlight.
const CELL = 40;
const PAD = 2.65;
const RADIUS = 9;
const cross = (a, b, p) => (b[0] - a[0]) * (p[1] - a[1]) - (b[1] - a[1]) * (p[0] - a[0]);

export function routeObstacles(buildings) {
  const cells = new Map();
  for (const b of buildings) {
    if (!b.o?.length) continue;
    const xs = b.o.map(p => p[0]), zs = b.o.map(p => p[1]);
    const x0 = Math.min(...xs), x1 = Math.max(...xs);
    const z0 = Math.min(...zs), z1 = Math.max(...zs);
    const site = { ring: b.o, holes: b.i || [], x0, x1, z0, z1 };
    // Include the halo and both ends of a short route segment.
    for (let i = Math.floor((x0 - 20) / CELL); i <= Math.floor((x1 + 20) / CELL); i++) {
      for (let j = Math.floor((z0 - 20) / CELL); j <= Math.floor((z1 + 20) / CELL); j++) {
        const key = i * 1000 + j;
        if (!cells.has(key)) cells.set(key, []);
        cells.get(key).push(site);
      }
    }
  }
  return (x, z) => cells.get(Math.floor(x / CELL) * 1000 + Math.floor(z / CELL)) || [];
}

// Push the few lane samples that graze a wall towards the street.
// Most points are outside the expanded bounding boxes and stay unchanged.
export function clearWalls(point, nearby) {
  let [x, z] = point;
  for (const b of nearby(x, z)) {
    if (x < b.x0 - PAD || x > b.x1 + PAD || z < b.z0 - PAD || z > b.z1 + PAD) continue;
    let inside = false, best = Infinity, nx = 0, nz = 0;
    for (const ring of [b.ring, ...b.holes]) {
      let a = ring[ring.length - 1];
      for (const p of ring) {
        const dx = p[0] - a[0], dz = p[1] - a[1];
        if ((a[1] > z) !== (p[1] > z) && x < a[0] + (z - a[1]) * dx / dz) inside = !inside;
        const t = THREE.MathUtils.clamp(((x - a[0]) * dx + (z - a[1]) * dz) / (dx * dx + dz * dz || 1), 0, 1);
        const u = x - a[0] - dx * t, v = z - a[1] - dz * t;
        const d = Math.hypot(u, v);
        if (d < best) { best = d; nx = u; nz = v; }
        a = p;
      }
    }
    if (best > 1e-7 && (inside || best < PAD)) {
      const shift = (inside ? -PAD : PAD) / best - 1;
      x += nx * shift;
      z += nz * shift;
    }
  }
  return [x, z];
}

// Subtract a convex triangle by peeling off the part outside each edge.
// Only the piece inside all three edges is discarded.
function subtract(poly, tri, result) {
  const sign = Math.sign(cross(...tri));
  if (!sign) { result.push(poly); return; }
  for (let i = 0; i < 3; i++) {
    const a = tri[i], b = tri[(i + 1) % 3];
    if (poly.every(p => sign * cross(a, b, p) <= 0)) { result.push(poly); return; }
  }
  for (let i = 0; i < 3 && poly.length >= 3; i++) {
    const a = tri[i], b = tri[(i + 1) % 3];
    const outside = [], inside = [];
    let prev = poly[poly.length - 1];
    for (const p of poly) {
      const d0 = sign * cross(a, b, prev), d1 = sign * cross(a, b, p);
      if (d0 * d1 < 0) {
        const t = d0 / (d0 - d1);
        const q = [prev[0] + (p[0] - prev[0]) * t, prev[1] + (p[1] - prev[1]) * t];
        outside.push(q);
        inside.push(q);
      }
      if (d1 <= 0) outside.push(p);
      if (d1 >= 0) inside.push(p);
      prev = p;
    }
    if (outside.length >= 3) result.push(outside);
    poly = inside;
  }
}

function outsideBuildings(points, nearby) {
  const xs = points.map(p => p[0]), zs = points.map(p => p[1]);
  const x0 = Math.min(...xs), x1 = Math.max(...xs), z0 = Math.min(...zs), z1 = Math.max(...zs);
  let pieces = [points];
  for (const site of nearby((x0 + x1) / 2, (z0 + z1) / 2)) {
    if (site.x0 >= x1 || site.x1 <= x0 || site.z0 >= z1 || site.z1 <= z0) continue;
    site.triangles ??= footprintTriangles(site.ring, site.holes);
    for (const tri of site.triangles) {
      const next = [];
      for (const poly of pieces) subtract(poly, tri, next);
      pieces = next;
    }
  }
  // Shared triangle edges can leave zero-area slivers after clipping.
  return pieces.filter(poly => poly.some((p, i) => i > 1 && Math.abs(cross(poly[0], poly[i - 1], p)) > 1e-7));
}

// Each segment carries local longitudinal/lateral coordinates. Clipping
// happens before terrain subdivision, so even the wide overview stroke
// stays on the correct hillside and cannot enter a building footprint.
function routeGeometry(polylines, sampler, nearby) {
  // Accept either a single polyline [[x,z], ...] or an array of polylines [[[x,z], ...], ...]
  const chains =
    Array.isArray(polylines) && polylines.length && Array.isArray(polylines[0][0])
      ? polylines
      : [polylines];
  const coords = [];
  let x, z, dx, dz, len, distance = 0;
  const surface = surfaceBuilder(sampler, (px, pz) => {
    const u = (px - x) * dx + (pz - z) * dz;
    const v = (pz - z) * dx - (px - x) * dz;
    coords.push(u, v, len, distance + u);
  });
  for (const pts of chains) {
    if (!pts || pts.length < 2) continue;
    distance = 0;
    for (let i = 1; i < pts.length; i++) {
      [x, z] = pts[i - 1];
      dx = pts[i][0] - x;
      dz = pts[i][1] - z;
      len = Math.hypot(dx, dz);
      if (len < 0.001) continue;
      dx /= len;
      dz /= len;
      const at = (u, v) => [x + dx * u - dz * v, z + dz * u + dx * v];
      const r = RADIUS;
      const quad = [at(-r, r), at(len + r, r), at(len + r, -r), at(-r, -r)];
      for (const piece of outsideBuildings(quad, nearby)) surface.add(piece);
      distance += len;
    }
  }
  const geom = surface.geometry();
  geom.setAttribute('lane', new THREE.Float32BufferAttribute(coords, 4));
  return geom;
}

const vertexShader = `
  attribute vec4 lane;
  varying vec4 vLane;
  varying float vPixel;
  uniform float viewHeight;
  void main() {
    vec4 eye = modelViewMatrix * vec4(position, 1.0);
    vLane = lane;
    vPixel = -2.0 * eye.z / (viewHeight * projectionMatrix[1][1]);
    gl_Position = projectionMatrix * eye;
  }
`;

const fragmentShader = `
  varying vec4 vLane;
  varying float vPixel;
  uniform vec3 ink;
  void main() {
    float u = vLane.x, v = abs(vLane.y);
    float d = length(vec2(max(max(-u, u - vLane.z), 0.0), v));
    float px = clamp(vPixel, 0.18, 2.55);
    float core = clamp(2.0 * px, 1.52, 5.1);
    float trim = clamp(px, 0.42, 2.05);
    #if PASS == 0
      float radius = core + trim + max(0.36, 0.68 * px);
    #elif PASS == 1
      float radius = core + trim;
    #elif PASS == 2
      float radius = core;
    #else
      // Forward chevrons are spaced by travelled metres, even across joins.
      float phase = mod(vLane.w + 36.0, 72.0) - 36.0;
      d = abs(phase + v * 0.95 - core * 0.35);
      float radius = core * 0.34;
    #endif
    #ifdef DASHED
      #if PASS == 3
        discard;
      #else
        float cycle = max(18.0, core * 8.6);
        float halfDash = cycle * 0.20;
        float dPhase = abs(mod(vLane.w + cycle * 0.5, cycle) - cycle * 0.5);
        float dashD = length(vec2(max(0.0, dPhase - halfDash), v));
        d = max(d, dashD);
      #endif
    #endif
    float edge = clamp(fwidth(d) * 0.55, 0.02, 0.36);
    #if PASS == 3
      if (u < 0.0 || u > vLane.z || v > core * 0.76) discard;
    #endif
    if (d >= radius + edge) discard;
    gl_FragColor = vec4(ink, 1.0 - smoothstep(radius - edge, radius + edge, d));
    #include <colorspace_fragment>
  }
`;

// One shared draped mesh, rendered outside-in. The union of round caps
// closes acute bends. Depth testing keeps all passes behind foreground
// buildings, buses and terrain. Nothing is drawn as a screen overlay.
// Optional `dashedSpurs` renders conditional-stop detour branches as rounded dashes.
export function buildRouteSurface(pts, color, sampler, nearby, viewHeight, materials, dashedSpurs = null) {
  const geom = routeGeometry(pts, sampler, nearby);
  const group = new THREE.Group();
  const light = color.r * 0.2126 + color.g * 0.7152 + color.b * 0.0722;
  const navy = new THREE.Color('#20263f'), white = new THREE.Color('#ffffff');
  const inks = [navy, white, color, light > 0.38 ? navy : white];

  if (dashedSpurs && dashedSpurs.length) {
    const dashGeom = routeGeometry(dashedSpurs, sampler, nearby);
    for (let pass = 0; pass < 3; pass++) {
      const ink = inks[pass];
      const matIdx = 4 + pass;
      const material = materials[matIdx] ??= new THREE.ShaderMaterial({
        vertexShader, fragmentShader, defines: { PASS: pass, DASHED: 1 },
        uniforms: { ink: { value: ink }, viewHeight },
        side: THREE.DoubleSide, transparent: true, forceSinglePass: true,
        depthTest: true, depthWrite: false, toneMapped: false,
        polygonOffset: true, polygonOffsetUnits: -44, polygonOffsetFactor: -0.4,
      });
      material.uniforms.ink.value = ink;
      const strip = new THREE.Mesh(dashGeom, material);
      strip.renderOrder = 2 + pass;
      strip.position.y = 0.80;
      group.add(strip);
    }
  }

  inks.forEach((ink, pass) => {
    const material = materials[pass] ??= new THREE.ShaderMaterial({
      vertexShader, fragmentShader, defines: { PASS: pass },
      uniforms: { ink: { value: ink }, viewHeight },
      side: THREE.DoubleSide, transparent: true, forceSinglePass: true,
      depthTest: true, depthWrite: false, toneMapped: false,
      polygonOffset: true, polygonOffsetUnits: -46, polygonOffsetFactor: -0.4,
    });
    material.uniforms.ink.value = ink;
    const strip = new THREE.Mesh(geom, material);
    strip.renderOrder = 6 + pass;
    strip.position.y = 0.81;
    group.add(strip);
  });
  return group;
}
