import * as THREE from 'three';
import { surfaceBuilder } from '../surface.js';

export const stone = '#e3dfd3', trim = '#f4f1e7', metal = '#64767b', glass = '#658593';
const cube = new THREE.BoxGeometry();
const matrix = new THREE.Matrix4(), normal = new THREE.Matrix3();
const point = new THREE.Vector3(), tint = new THREE.Color();

// Bake transformed primitives directly into one indexed, flat-shaded batch.
// For colored facade boxes, aRoofGap encodes 2 + fractional floor. Solid
// surfaces use zero, so the window shader skips roofs, fins and columns.
export class Batch {
  positions = [];
  normals = [];
  colors = [];
  gaps = [];
  indices = [];

  add(g, color, windows = false, transform = null) {
    const { position, normal: n } = g.attributes;
    const start = this.positions.length / 3;
    tint.set(color);
    if (transform) normal.getNormalMatrix(transform);
    for (let i = 0; i < position.count; i++) {
      point.fromBufferAttribute(position, i);
      if (transform) point.applyMatrix4(transform);
      this.positions.push(point.x, point.y, point.z);
      if (n) point.fromBufferAttribute(n, i);
      else point.set(0, 1, 0);
      if (transform) point.applyNormalMatrix(normal);
      this.normals.push(point.x, point.y, point.z);
      this.colors.push(tint.r, tint.g, tint.b);
      this.gaps.push(windows ? 2 + (position.getY(i) + .5) * windows : 0);
    }
    if (g.index) for (const i of g.index.array) this.indices.push(start + i);
    else for (let i = 0; i < position.count; i++) this.indices.push(start + i);
  }

  box(x, y, z, w, h, d, color, yaw = 0, windows = false) {
    matrix.makeRotationY(yaw).scale(point.set(w, h, d)).setPosition(x, y, z);
    this.add(cube, color, windows, matrix);
  }

  // Width runs from a to b. Offset is positive to the right of the line
  // on the north-up map. All lengths and heights are in world metres.
  bar([x,z], [u,v], y, h, d, color, offset = 0, windows = false) {
    const len = Math.hypot(u-x, v-z);
    this.box((x+u)/2 - (v-z)*offset/len, y, (z+v)/2 + (u-x)*offset/len,
      len, h, d, color, Math.atan2(z-v, u-x), windows);
  }

  column(x, y, z, top, base, h, color, sides = 8, yaw = 0) {
    const g = new THREE.CylinderGeometry(top, base, h, sides).toNonIndexed();
    g.computeVertexNormals();
    this.add(g, color, false, matrix.makeRotationY(yaw).setPosition(x,y,z));
  }

  slab(ring, bottom, top, color, holes = []) {
    const path = points => points.map(([x,z]) => new THREE.Vector2(x,-z));
    const shape = new THREE.Shape(path(ring));
    shape.holes = holes.map(h => new THREE.Path(path(h)));
    const g = new THREE.ExtrudeGeometry(shape, {depth:top-bottom, bevelEnabled:false});
    g.rotateX(-Math.PI/2).translate(0,bottom,0);
    this.add(g, color);
  }

  paving(sampler, corners, height, color) {
    const surface = surfaceBuilder(sampler);
    // Upward winding in x,z for front-face culling.
    const [a,b,c] = corners;
    if ((b[0]-a[0])*(c[1]-a[1]) > (b[1]-a[1])*(c[0]-a[0])) corners = [...corners].reverse();
    surface.add(corners);
    this.add(surface.geometry().translate(0,height,0), color);
  }

  finish() {
    const g = new THREE.BufferGeometry();
    for (const [key, data, size] of [['position',this.positions,3], ['normal',this.normals,3],
      ['color',this.colors,3], ['aRoofGap',this.gaps,1]]) {
      g.setAttribute(key, new THREE.Float32BufferAttribute(data,size));
    }
    g.setIndex(this.indices);
    g.computeBoundingSphere();
    return g;
  }
}
