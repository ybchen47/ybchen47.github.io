import * as THREE from 'three';
import { surfaceBuilder } from '../surface.js';

export const stone = '#e3dfd3', trim = '#f4f1e7', metal = '#64767b', glass = '#658593';
const cube = new THREE.BoxGeometry();
const matrix = new THREE.Matrix4(), normal = new THREE.Matrix3();
const point = new THREE.Vector3(), tint = new THREE.Color();

// Bake transformed primitives directly into one indexed, flat-shaded batch.
// For colored facade boxes, aRoofGap encodes 2 + fractional floor. Solid
// surfaces use zero, so the window shader skips roofs, fins and columns.
// finish() also bakes lightweight local structural AO (overhangs, eaves,
// setbacks, recesses, fins & column contacts) once into `aLocalAo`.
export class Batch {
  positions = [];
  normals = [];
  colors = [];
  gaps = [];
  indices = [];
  owners = [];
  baseAo = [];
  occluders = [];
  nextOwner = 1;

  add(g, color, windows = false, transform = null, owner = 0, vertAo = null) {
    const { position, normal: n } = g.attributes;
    const start = this.positions.length / 3;
    tint.set(color);
    if (transform) normal.getNormalMatrix(transform);
    for (let i = 0; i < position.count; i++) {
      const ly = position.getY(i);
      point.fromBufferAttribute(position, i);
      if (transform) point.applyMatrix4(transform);
      this.positions.push(point.x, point.y, point.z);
      if (n) point.fromBufferAttribute(n, i);
      else point.set(0, 1, 0);
      if (transform) point.applyNormalMatrix(normal);
      const nl = point.length();
      if (nl > 1e-6) point.divideScalar(nl);
      this.normals.push(point.x, point.y, point.z);
      this.colors.push(tint.r, tint.g, tint.b);
      this.gaps.push(windows ? 2 + (ly + .5) * windows : 0);
      this.owners.push(owner);
      this.baseAo.push(vertAo ? vertAo(ly) : 0);
    }
    if (g.index) for (const i of g.index.array) this.indices.push(start + i);
    else for (let i = 0; i < position.count; i++) this.indices.push(start + i);
  }

  box(x, y, z, w, h, d, color, yaw = 0, windows = false) {
    const id = this.nextOwner++;
    const c = Math.cos(yaw), s = Math.sin(yaw);
    const ex = Math.abs(w * .5 * c) + Math.abs(d * .5 * s);
    const ez = Math.abs(w * .5 * s) + Math.abs(d * .5 * c);
    this.occluders.push({
      id, cx: x, cy: y, cz: z, hw: w * .5, hh: h * .5, hd: d * .5,
      cos: c, sin: -s, x0: x - ex, x1: x + ex, y0: y - h * .5, y1: y + h * .5, z0: z - ez, z1: z + ez,
    });
    matrix.makeRotationY(yaw).scale(point.set(w, h, d)).setPosition(x, y, z);
    this.add(cube, color, windows, matrix, id);
  }

  // Width runs from a to b. Offset is positive to the right of the line
  // on the north-up map. All lengths and heights are in world metres.
  bar([x,z], [u,v], y, h, d, color, offset = 0, windows = false) {
    const len = Math.hypot(u-x, v-z);
    this.box((x+u)/2 - (v-z)*offset/len, y, (z+v)/2 + (u-x)*offset/len,
      len, h, d, color, Math.atan2(z-v, u-x), windows);
  }

  column(x, y, z, top, base, h, color, sides = 8, yaw = 0) {
    const id = this.nextOwner++;
    const r = Math.max(top, base);
    this.occluders.push({
      id, cx: x, cy: y, cz: z, hw: r, hh: h * .5, hd: r,
      cos: 1, sin: 0, x0: x - r, x1: x + r, y0: y - h * .5, y1: y + h * .5, z0: z - r, z1: z + r,
    });
    const g = new THREE.CylinderGeometry(top, base, h, sides).toNonIndexed();
    g.computeVertexNormals();
    const hh = Math.max(0.5, h * .5);
    const colAo = (ly) => {
      const endGap = hh - Math.abs(ly);
      return endGap < Math.min(1.4, h * .22) ? 0.24 * (1 - endGap / Math.min(1.4, h * .22)) : 0;
    };
    this.add(g, color, false, matrix.makeRotationY(yaw).setPosition(x,y,z), id, colAo);
  }

  slab(ring, bottom, top, color, holes = []) {
    const id = this.nextOwner++;
    let x0 = Infinity, x1 = -Infinity, z0 = Infinity, z1 = -Infinity;
    for (const [rx, rz] of ring) {
      if (rx < x0) x0 = rx; if (rx > x1) x1 = rx;
      if (rz < z0) z0 = rz; if (rz > z1) z1 = rz;
    }
    this.occluders.push({
      id, cx: (x0 + x1) * .5, cy: (bottom + top) * .5, cz: (z0 + z1) * .5,
      hw: (x1 - x0) * .5, hh: (top - bottom) * .5, hd: (z1 - z0) * .5,
      cos: 1, sin: 0, x0, x1, y0: bottom, y1: top, z0, z1,
    });
    const path = points => points.map(([x,z]) => new THREE.Vector2(x,-z));
    const shape = new THREE.Shape(path(ring));
    shape.holes = holes.map(h => new THREE.Path(path(h)));
    const g = new THREE.ExtrudeGeometry(shape, {depth:top-bottom, bevelEnabled:false});
    g.rotateX(-Math.PI/2).translate(0,bottom,0);
    this.add(g, color, false, null, id);
  }

  paving(sampler, corners, height, color) {
    const surface = surfaceBuilder(sampler);
    // Upward winding in x,z for front-face culling.
    const [a,b,c] = corners;
    if ((b[0]-a[0])*(c[1]-a[1]) > (b[1]-a[1])*(c[0]-a[0])) corners = [...corners].reverse();
    surface.add(corners);
    this.add(surface.geometry().translate(0,height,0), color, false, null, 0);
  }

  finish() {
    const count = this.positions.length / 3;
    const localAo = new Float32Array(count);
    const occs = this.occluders;
    const nOcc = occs.length;

    for (let i = 0; i < count; i++) {
      let ao = this.baseAo[i] || 0;
      if (nOcc > 1) {
        const px = this.positions[i * 3];
        const py = this.positions[i * 3 + 1];
        const pz = this.positions[i * 3 + 2];
        const nx = this.normals[i * 3];
        const ny = this.normals[i * 3 + 1];
        const nz = this.normals[i * 3 + 2];
        const owner = this.owners[i];
        const qx = px + nx * 0.85;
        const qy = py + ny * 0.30;
        const qz = pz + nz * 0.85;

        for (let k = 0; k < nOcc; k++) {
          const o = occs[k];
          if (o.id === owner) continue;
          // Fast AABB reject with 2.4m horizontal and 10.5m overhead reach
          if (px < o.x0 - 2.4 || px > o.x1 + 2.4 || pz < o.z0 - 2.4 || pz > o.z1 + 2.4) continue;
          if (py > o.y1 + 2.4 || py < o.y0 - 10.5) continue;

          let add = 0;
          // 1. Overhead eave / setback / portico overhang shading
          if (ny > -0.35 && o.y0 >= py - 0.12 && o.y0 - py < 10.5) {
            const dx = px - o.cx, dz = pz - o.cz;
            const lx = Math.abs(dx * o.cos - dz * o.sin) - o.hw;
            const lz = Math.abs(dx * o.sin + dz * o.cos) - o.hd;
            const hd = Math.hypot(Math.max(0, lx), Math.max(0, lz));
            if (hd < 2.2) {
              const hCov = 1.0 - hd / 2.2;
              const dy = Math.max(0, o.y0 - py);
              const vFall = Math.exp(-dy / 4.0);
              const ov = 0.42 * hCov * vFall;
              if (ov > add) add = ov;
            }
          }

          // 2. Lateral crevice / recess / vertical fin / column-to-wall proximity
          if (qy >= o.y0 - 2.0 && qy <= o.y1 + 2.0) {
            const dx = qx - o.cx, dy = qy - o.cy, dz = qz - o.cz;
            const lx = Math.abs(dx * o.cos - dz * o.sin) - o.hw;
            const lz = Math.abs(dx * o.sin + dz * o.cos) - o.hd;
            const ly = Math.abs(dy) - o.hh;
            const dist = Math.hypot(Math.max(0, lx), Math.max(0, ly), Math.max(0, lz));
            if (dist < 2.1) {
              const u = 1.0 - dist / 2.1;
              const lat = 0.34 * u * u;
              if (lat > add) add = lat;
            }
          }

          if (add > 0) {
            const hi = ao > add ? ao : add;
            const lo = ao > add ? add : ao;
            ao = hi + lo * 0.28 * (1.0 - hi);
            if (ao > 0.66) { ao = 0.66; break; }
          }
        }
      }
      localAo[i] = ao;
    }

    const g = new THREE.BufferGeometry();
    for (const [key, data, size] of [['position',this.positions,3], ['normal',this.normals,3],
      ['color',this.colors,3], ['aRoofGap',this.gaps,1]]) {
      g.setAttribute(key, new THREE.Float32BufferAttribute(data,size));
    }
    g.setAttribute('aLocalAo', new THREE.Float32BufferAttribute(localAo, 1));
    g.setIndex(this.indices);
    g.computeBoundingSphere();
    return g;
  }
}
