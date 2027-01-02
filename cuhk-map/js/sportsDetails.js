// Lazy-loaded high-detail CUHK outdoor sports facilities renderer.
// Loaded right after the opening flight alongside buildingDetails.js & landmarks/manager.js.
//
// Features:
//  - Shared mipmapped procedural CanvasTextures (zero external PNG assets, zero per-line Mesh)
//  - Analytical curved UV-mapped running tracks (Haddon-Cave 8-lane & Lingnan 4-lane)
//  - FIFA grass football pitches with subtle mowing stripes & close-LOD goals + nets
//  - FIBA basketball courts (8 courts) with close-LOD 15 merged hoops
//  - Two-tone acrylic tennis courts (12 courts, including 3-bay TC3-5 & rooftop TC7) with close-LOD nets
//  - University Swimming Pool tiled surround deck, 8 submerged T-lanes, 7 buoyed lane lines,
//    8 starting blocks & compact north spectator terrace (preserving water.js animated water!)
//  - Haddon-Cave & Lingnan covered west spectator grandstands + Haddon-Cave long jump sand pit
//  - Distance-faded markings (zero moire at overview), night dimming, AO integration,
//    and exact 1x..2x terrain exaggeration tracking with zero per-frame allocation.

import * as THREE from 'three';
import { rectCorners, stadiumOutline } from './sportsGrid.js';
import {
  createTrackTexture,
  createSoccerTexture,
  createBasketballTexture,
  createTennisTexture,
  createHandballTexture,
  createVolleyballTexture,
  createArcheryTexture,
  createPoolBottomTexture,
  createPoolDeckTexture,
} from './sportsTextures.js';

// ---------------- Exaggeration-Aware Geometry Batch ----------------
// Every vertex records (yRef, yOff, bldgId):
//  - Standard ground/equipment vertex: y(exag) = yRef * exag + yOff
//  - Rooftop court vertex (bldgIdx >= 0): y(exag) = yRef + bldgDy[bldgIdx] + yOff

class SportsBatch {
  positions = [];
  normals = [];
  uvs = [];
  colors = [];
  yRef = [];
  yOff = [];
  owner = []; // -1 = terrain-tracked, >= 0 = rooftop building index
  indices = [];

  pushQuad(pts, uvs, nx, ny, nz, col, yRefs, yOffs, ownerIdx = -1) {
    // Auto-orient triangle winding so geometric face normal always agrees with desired (nx, ny, nz)
    const p0x = pts[0][0], p0y = yRefs[0] + yOffs[0], p0z = pts[0][1];
    const p1x = pts[1][0], p1y = yRefs[1] + yOffs[1], p1z = pts[1][1];
    const p2x = pts[2][0], p2y = yRefs[2] + yOffs[2], p2z = pts[2][1];
    const e1x = p1x - p0x, e1y = p1y - p0y, e1z = p1z - p0z;
    const e2x = p2x - p0x, e2y = p2y - p0y, e2z = p2z - p0z;
    const gnx = e1y * e2z - e1z * e2y;
    const gny = e1z * e2x - e1x * e2z;
    const gnz = e1x * e2y - e1y * e2x;
    const flip = (gnx * nx + gny * ny + gnz * nz) < 0;

    const base = this.positions.length / 3;
    const ord = flip ? [0, 3, 2, 1] : [0, 1, 2, 3];
    for (let k = 0; k < 4; k++) {
      const i = ord[k];
      this.positions.push(pts[i][0], yRefs[i] + yOffs[i], pts[i][1]);
      this.normals.push(nx, ny, nz);
      this.uvs.push(uvs[i][0], uvs[i][1]);
      this.colors.push(col[0], col[1], col[2]);
      this.yRef.push(yRefs[i]);
      this.yOff.push(yOffs[i]);
      this.owner.push(ownerIdx);
    }
    this.indices.push(base, base + 1, base + 2, base, base + 2, base + 3);
  }

  // Oriented vertical/sloped box centered at (cx, cz) with local axes (ux,uz), (vx,vz)
  // extending from yBase + h0 to yBase + h1
  pushBox(cx, cz, ux, uz, vx, vz, halfL, halfW, yRef, h0, h1, col, ownerIdx = -1) {
    const c = rectCorners(cx, cz, ux, uz, vx, vz, halfL, halfW);
    const uv0 = [[0, 0], [1, 0], [1, 1], [0, 1]];
    // Top face (+Y) — pushQuad auto-orients winding for both right- and left-handed axes!
    this.pushQuad([c[0], c[3], c[2], c[1]], uv0, 0, 1, 0, col, [yRef, yRef, yRef, yRef], [h1, h1, h1, h1], ownerIdx);
    // 4 Side faces (c[0]=(-u,-v), c[1]=(+u,-v), c[2]=(+u,+v), c[3]=(-u,+v))
    const sideNorms = [
      [-vx, 0, -vz],
      [ux, 0, uz],
      [vx, 0, vz],
      [-ux, 0, -uz],
    ];
    for (let i = 0; i < 4; i++) {
      const a = c[i], b = c[(i + 1) % 4];
      const [snx, sny, snz] = sideNorms[i];
      this.pushQuad([a, b, b, a], uv0, snx, sny, snz, col, [yRef, yRef, yRef, yRef], [h0, h0, h1, h1], ownerIdx);
    }
  }

  finish() {
    if (!this.indices.length) return null;
    const geom = new THREE.BufferGeometry();
    geom.setAttribute('position', new THREE.BufferAttribute(new Float32Array(this.positions), 3));
    geom.setAttribute('normal', new THREE.BufferAttribute(new Float32Array(this.normals), 3));
    geom.setAttribute('uv', new THREE.BufferAttribute(new Float32Array(this.uvs), 2));
    geom.setAttribute('color', new THREE.BufferAttribute(new Float32Array(this.colors), 3));
    geom.setIndex(new THREE.BufferAttribute(new Uint32Array(this.indices), 1));
    geom.computeBoundingSphere();
    return {
      geom,
      meta: {
        yRef: new Float32Array(this.yRef),
        yOff: new Float32Array(this.yOff),
        owner: new Int16Array(this.owner),
      },
    };
  }
}

// sRGB hex -> linear RGB array for Three.js vertexColors
function hexLin(hex) {
  const c = new THREE.Color(hex);
  return [c.r, c.g, c.b];
}

const WHITE_LIN = [1, 1, 1];
const COL_CONCRETE = hexLin('#cbc6bc');
const COL_CONCRETE_DARK = hexLin('#aba59a');
const COL_CANOPY = hexLin('#dcd9d1');
const COL_CANOPY_TRIM = hexLin('#697a86');
const COL_SEAT_A = hexLin('#6a8296');
const COL_SEAT_B = hexLin('#7d93a4');
const COL_SAND = hexLin('#d8c7a3');
const COL_CURB = hexLin('#dedad0');
const COL_POST = hexLin('#424a52');
const COL_GOAL_WHITE = hexLin('#eeeae2');
const COL_RIM = hexLin('#d46a44');
const COL_BACKBOARD = hexLin('#f2efe8');
const COL_BUOY_RED = hexLin('#c46458');
const COL_BUOY_BLUE = hexLin('#4b88a8');
const COL_BUOY_WHITE = hexLin('#ebe8e0');
const COL_BLOCK = hexLin('#e4e1d8');
const COL_TARGET_WOOD = hexLin('#b59b78');
const COL_TARGET_FACE = hexLin('#ece7d8');
const COL_NET_WHITE = hexLin('#e8e5dc');
const COL_NET_DARK = hexLin('#354048');
const COL_SKIRT = hexLin('#b8b2a6');
const COL_TRACK_APRON = hexLin('#b56c5c');
const COL_INFIELD = hexLin('#84b07e');
const COL_TENNIS_OUT = hexLin('#688c79');

// ---------------- Shared Distance-Faded Court Surface Material ----------------

function createCourtSurfaceMaterial(tex, baseHex, sharedUniforms, aoShared, opts = {}) {
  const baseCol = new THREE.Color(baseHex);
  const mat = new THREE.MeshBasicMaterial({
    map: tex || null,
    color: tex ? 0xffffff : baseCol,
    side: THREE.DoubleSide,
    toneMapped: false,
    transparent: Boolean(opts.transparent),
    opacity: opts.opacity ?? 1.0,
    depthWrite: opts.depthWrite ?? !opts.transparent,
    polygonOffset: true,
    polygonOffsetFactor: opts.polyFactor ?? -0.5,
    polygonOffsetUnits: opts.polyUnits ?? -18,
  });
  const cacheKey = `cuhk-sports-surf-${tex ? 't' : 's'}-${aoShared ? 'ao' : 'no'}-${opts.transparent ? 'tr' : 'op'}-v1`;
  mat.customProgramCacheKey = () => cacheKey;

  const farCol = baseCol.clone();
  mat.onBeforeCompile = (shader) => {
    shader.uniforms.uNightFactor = sharedUniforms.uNightFactor;
    shader.uniforms.uFarColor = { value: farCol };
    shader.uniforms.uFadeStart = { value: opts.fadeStart ?? 580.0 };
    shader.uniforms.uFadeEnd = { value: opts.fadeEnd ?? 1120.0 };
    shader.uniforms.uFarMix = { value: opts.farMix ?? (tex ? 0.88 : 0.0) };
    if (aoShared) {
      shader.uniforms.uAoStrength = aoShared.uAoStrength;
      shader.uniforms.uAoReveal = aoShared.uAoReveal;
      shader.uniforms.uAoTint = aoShared.uAoTint;
      shader.uniforms.uAoTex = aoShared.uAoTex;
      shader.uniforms.uAoOrigin = aoShared.uAoOrigin;
      shader.uniforms.uAoInvExtent = aoShared.uAoInvExtent;
    }

    shader.vertexShader = shader.vertexShader
      .replace('#include <common>', `#include <common>\nvarying vec3 vSpWorld;`)
      .replace(
        '#include <begin_vertex>',
        `#include <begin_vertex>\nvSpWorld = (modelMatrix * vec4(transformed, 1.0)).xyz;`
      );

    shader.fragmentShader = shader.fragmentShader
      .replace(
        '#include <common>',
        `#include <common>
        varying vec3 vSpWorld;
        uniform float uNightFactor;
        uniform vec3 uFarColor;
        uniform float uFadeStart;
        uniform float uFadeEnd;
        uniform float uFarMix;
        ${aoShared ? `
        uniform float uAoStrength;
        uniform float uAoReveal;
        uniform vec3 uAoTint;
        uniform sampler2D uAoTex;
        uniform vec2 uAoOrigin;
        uniform vec2 uAoInvExtent;` : ''}`
      )
      .replace(
        '#include <map_fragment>',
        `#include <map_fragment>
        {
          float camD = distance(cameraPosition, vSpWorld);
          float farT = smoothstep(uFadeStart, uFadeEnd, camD);
          ${opts.transparent
            ? `diffuseColor.a *= (1.0 - farT * 0.85);`
            : `diffuseColor.rgb = mix(diffuseColor.rgb, uFarColor, farT * uFarMix);`}
          // Calm cool evening/night dimming in linear working color space (no glaring white lines)
          vec3 nightTint = diffuseColor.rgb * 0.16 + vec3(0.008, 0.018, 0.042);
          diffuseColor.rgb = mix(diffuseColor.rgb, nightTint, uNightFactor);
        }`
      )
      .replace(
        '#include <aomap_fragment>',
        `#include <aomap_fragment>
        ${aoShared ? `{
          float aoEff = uAoStrength * uAoReveal;
          if (aoEff > 0.005) {
            vec2 aoUv = (vSpWorld.xz - uAoOrigin) * uAoInvExtent;
            float occ = texture2D(uAoTex, clamp(aoUv, 0.001, 0.999)).r;
            reflectedLight.indirectDiffuse *= mix(vec3(1.0), uAoTint, clamp(occ * 0.65 * aoEff, 0.0, 0.45));
          }
        }` : ''}`
      );
  };
  return mat;
}

function createSolid3DMaterial(ao, opts = {}) {
  const mat = new THREE.MeshStandardMaterial({
    vertexColors: true,
    roughness: opts.roughness ?? 0.84,
    metalness: opts.metalness ?? 0.06,
    transparent: Boolean(opts.transparent),
    opacity: opts.opacity ?? 1.0,
    side: opts.doubleSide ? THREE.DoubleSide : THREE.FrontSide,
    depthWrite: opts.depthWrite ?? !opts.transparent,
  });
  if (ao && !opts.transparent) {
    ao.patchLandmarkMaterial?.(mat);
  }
  return mat;
}

// ---------------- Parametric Running Track Ring Geometry ----------------
// Builds a smooth analytical continuous stadium track ring (outerR -> innerR)
// with exact (u = radial lane [0..1], v = lap arc length [0..1]) UVs so curved
// lanes never stair-step or distort.

function buildTrackRingGeometry(t, arcSegs = 28) {
  const { cx, cz, ux, uz, vx, vz, halfStraight, outerR, innerR, deckY } = t;
  // Trace closed stadium centerline parameters clockwise so west straight sits near v=0..0.22
  const samples = [];
  const straightLen = halfStraight * 2;
  const arcLen = Math.PI * (outerR + innerR) * 0.5;
  const totalPerim = 2 * straightLen + 2 * arcLen;

  // Segment 1: West straight (running South -> North, or North -> South on west side)
  // Determine which sign of v points West (-x)
  const wSign = vx < 0 ? 1 : -1;
  const eSign = -wSign;

  let accS = 0;
  // 1a. West straight: u from -halfStraight to +halfStraight at side = wSign
  const nStr = 12;
  for (let i = 0; i < nStr; i++) {
    const f = i / nStr;
    const u = -halfStraight + f * straightLen;
    samples.push({
      ix: cx + u * ux + (wSign * innerR) * vx,
      iz: cz + u * uz + (wSign * innerR) * vz,
      ox: cx + u * ux + (wSign * outerR) * vx,
      oz: cz + u * uz + (wSign * outerR) * vz,
      s: accS + f * straightLen,
    });
  }
  accS += straightLen;

  // 1b. South semicircle (+halfStraight): sweeping from wSign -> eSign
  for (let i = 0; i < arcSegs; i++) {
    const a = (i / arcSegs) * Math.PI;
    const cv = Math.cos(a) * wSign;
    const cu = Math.sin(a);
    samples.push({
      ix: cx + (halfStraight + cu * innerR) * ux + (cv * innerR) * vx,
      iz: cz + (halfStraight + cu * innerR) * uz + (cv * innerR) * vz,
      ox: cx + (halfStraight + cu * outerR) * ux + (cv * outerR) * vx,
      oz: cz + (halfStraight + cu * outerR) * uz + (cv * outerR) * vz,
      s: accS + (i / arcSegs) * arcLen,
    });
  }
  accS += arcLen;

  // 1c. East straight: u from +halfStraight to -halfStraight at side = eSign
  for (let i = 0; i < nStr; i++) {
    const f = i / nStr;
    const u = halfStraight - f * straightLen;
    samples.push({
      ix: cx + u * ux + (eSign * innerR) * vx,
      iz: cz + u * uz + (eSign * innerR) * vz,
      ox: cx + u * ux + (eSign * outerR) * vx,
      oz: cz + u * uz + (eSign * outerR) * vz,
      s: accS + f * straightLen,
    });
  }
  accS += straightLen;

  // 1d. North semicircle (-halfStraight): sweeping from eSign -> wSign
  for (let i = 0; i <= arcSegs; i++) {
    const a = (i / arcSegs) * Math.PI;
    const cv = Math.cos(a) * eSign;
    const cu = -Math.sin(a);
    samples.push({
      ix: cx + (-halfStraight + cu * innerR) * ux + (cv * innerR) * vx,
      iz: cz + (-halfStraight + cu * innerR) * uz + (cv * innerR) * vz,
      ox: cx + (-halfStraight + cu * outerR) * ux + (cv * outerR) * vx,
      oz: cz + (-halfStraight + cu * outerR) * uz + (cv * outerR) * vz,
      s: accS + (i / arcSegs) * arcLen,
    });
  }

  const batch = new SportsBatch();
  const yOff = 0.24;
  for (let i = 0; i < samples.length - 1; i++) {
    const a = samples[i], b = samples[i + 1];
    const vA = a.s / totalPerim;
    const vB = b.s / totalPerim;
    // Check cross product for upward (+Y) facing winding
    const dx1 = a.ox - a.ix, dz1 = a.oz - a.iz;
    const dx2 = b.ix - a.ix, dz2 = b.iz - a.iz;
    // In Three.js XZ plane, cross((dx1,0,dz1), (dx2,0,dz2)).y = dz1*dx2 - dx1*dz2
    const upY = dz1 * dx2 - dx1 * dz2;
    if (upY >= 0) {
      batch.pushQuad(
        [[a.ix, a.iz], [a.ox, a.oz], [b.ox, b.oz], [b.ix, b.iz]],
        [[0, vA], [1, vA], [1, vB], [0, vB]],
        0, 1, 0, WHITE_LIN,
        [deckY, deckY, deckY, deckY], [yOff, yOff, yOff, yOff]
      );
    } else {
      batch.pushQuad(
        [[a.ix, a.iz], [b.ix, b.iz], [b.ox, b.oz], [a.ox, a.oz]],
        [[0, vA], [0, vB], [1, vB], [1, vA]],
        0, 1, 0, WHITE_LIN,
        [deckY, deckY, deckY, deckY], [yOff, yOff, yOff, yOff]
      );
    }
  }
  return batch.finish();
}

// Fill inner stadium infield (grass turf oval inside innerR) cleanly as fan/strip triangles
function buildStadiumInfieldGeometry(t, yOff = 0.05, arcSegs = 22) {
  const ring = stadiumOutline(t.cx, t.cz, t.ux, t.uz, t.vx, t.vz, t.halfStraight, t.innerR + 0.15, arcSegs);
  const positions = [], normals = [], uvs = [], colors = [], yRef = [], yOffs = [], owner = [], indices = [];
  // Center vertex
  positions.push(t.cx, t.deckY + yOff, t.cz);
  normals.push(0, 1, 0);
  uvs.push(0.5, 0.5);
  colors.push(1, 1, 1);
  yRef.push(t.deckY);
  yOffs.push(yOff);
  owner.push(-1);

  for (let i = 0; i < ring.length; i++) {
    positions.push(ring[i][0], t.deckY + yOff, ring[i][1]);
    normals.push(0, 1, 0);
    uvs.push(0.5, 0.5);
    colors.push(1, 1, 1);
    yRef.push(t.deckY);
    yOffs.push(yOff);
    owner.push(-1);
  }
  for (let i = 0; i < ring.length; i++) {
    const a = 1 + i;
    const b = 1 + ((i + 1) % ring.length);
    const ax = ring[i][0] - t.cx, az = ring[i][1] - t.cz;
    const bx = ring[(i + 1) % ring.length][0] - t.cx, bz = ring[(i + 1) % ring.length][1] - t.cz;
    // Check upward (+Y) normal: az*bx - ax*bz > 0
    if (az * bx - ax * bz >= 0) indices.push(0, a, b);
    else indices.push(0, b, a);
  }
  const geom = new THREE.BufferGeometry();
  geom.setAttribute('position', new THREE.BufferAttribute(new Float32Array(positions), 3));
  geom.setAttribute('normal', new THREE.BufferAttribute(new Float32Array(normals), 3));
  geom.setAttribute('uv', new THREE.BufferAttribute(new Float32Array(uvs), 2));
  geom.setAttribute('color', new THREE.BufferAttribute(new Float32Array(colors), 3));
  geom.setIndex(new THREE.BufferAttribute(new Uint32Array(indices), 1));
  geom.computeBoundingSphere();
  return {
    geom,
    meta: { yRef: new Float32Array(yRef), yOff: new Float32Array(yOffs), owner: new Int16Array(owner) },
  };
}

// Helper: add a horizontal UV-mapped rectangular court surface (u across wid, v along len)
function pushCourtRect(batch, cx, cz, ux, uz, vx, vz, len, wid, deckY, yOff, ownerIdx = -1, uvRepeatU = 1, uvRepeatV = 1) {
  const c = rectCorners(cx, cz, ux, uz, vx, vz, len * 0.5, wid * 0.5);
  // c[0]=(-u,-v), c[1]=(+u,-v), c[2]=(+u,+v), c[3]=(-u,+v)
  // Check upward normal (+Y) for [c[0], c[3], c[2], c[1]]:
  const e1x = c[3][0] - c[0][0], e1z = c[3][1] - c[0][1];
  const e2x = c[2][0] - c[0][0], e2z = c[2][1] - c[0][1];
  const upY = e1z * e2x - e1x * e2z;
  const pts = upY >= 0 ? [c[0], c[3], c[2], c[1]] : [c[0], c[1], c[2], c[3]];
  const uvs = upY >= 0
    ? [[0, 0], [uvRepeatU, 0], [uvRepeatU, uvRepeatV], [0, uvRepeatV]]
    : [[0, 0], [0, uvRepeatV], [uvRepeatU, uvRepeatV], [uvRepeatU, 0]];
  batch.pushQuad(pts, uvs, 0, 1, 0, WHITE_LIN, [deckY, deckY, deckY, deckY], [yOff, yOff, yOff, yOff], ownerIdx);
}

// ---------------- 3D Architectural Structures & Equipment Builders ----------------

function addGrandstand(batch, g) {
  const { cx, cz, len, depth, tiers, rise, facingX, facingZ, deckY } = g;
  const fx = facingX, fz = facingZ; // unit vector facing field
  const tx = -fz, tz = fx; // unit vector along grandstand length

  // Concrete base apron & back wall buried solidly into west hillside bank
  batch.pushBox(cx, cz, tx, tz, fx, fz, len * 0.5, depth * 0.5, deckY, -2.5, 0.45, COL_CONCRETE_DARK);

  // Stepped concrete spectator tiers ascending away from the track
  const tierD = (depth - 1.6) / tiers;
  const tierH = rise / tiers;
  for (let i = 0; i < tiers; i++) {
    // Front tier is closest to track (+f), upper tiers step back (-f)
    const fOff = (depth * 0.5 - 0.8) - (i + 0.5) * tierD;
    const txC = cx + fOff * fx;
    const tzC = cz + fOff * fz;
    const hTop = 0.45 + (i + 1) * tierH;
    // Riser block
    batch.pushBox(txC, tzC, tx, tz, fx, fz, len * 0.49, tierD * 0.52, deckY, 0.3, hTop - 0.14, COL_CONCRETE);
    // Low-saturation architectural seating bench strip
    const seatCol = (i & 1) ? COL_SEAT_A : COL_SEAT_B;
    batch.pushBox(txC, tzC, tx, tz, fx, fz, len * 0.48, tierD * 0.44, deckY, hTop - 0.14, hTop, seatCol);
  }

  // Back parapet wall behind top tier
  const backF = -depth * 0.5 + 0.45;
  batch.pushBox(cx + backF * fx, cz + backF * fz, tx, tz, fx, fz, len * 0.5, 0.42, deckY, -2.2, rise + 1.4, COL_CONCRETE_DARK);

  // Slim vertical support columns along back & mid-row for cantilevered canopy
  const colCount = Math.max(4, Math.round(len / 10));
  const roofH = rise + 3.4;
  for (let i = 0; i < colCount; i++) {
    const u = -len * 0.46 + (i / (colCount - 1)) * (len * 0.92);
    const px = cx + u * tx + (backF + 0.35) * fx;
    const pz = cz + u * tz + (backF + 0.35) * fz;
    batch.pushBox(px, pz, tx, tz, fx, fz, 0.24, 0.24, deckY, rise + 0.4, roofH, COL_POST);
  }

  // Cantilevered architectural roof canopy overhanging tiers + subtle fascia trim
  const roofF = -depth * 0.06;
  batch.pushBox(cx + roofF * fx, cz + roofF * fz, tx, tz, fx, fz, len * 0.505, depth * 0.47, deckY, roofH - 0.32, roofH + 0.08, COL_CANOPY);
  // Front canopy fascia strip
  const fascF = roofF + depth * 0.47;
  batch.pushBox(cx + fascF * fx, cz + fascF * fz, tx, tz, fx, fz, len * 0.505, 0.18, deckY, roofH - 0.42, roofH + 0.10, COL_CANOPY_TRIM);
}

function addLongJumpPit(batch, t) {
  // Place cleanly in the south D-zone inside innerR (well clear of central soccer pitch)
  const uPit = t.halfStraight + 18.0; // ~59.8m south of center (soccer ends at ~44m, inner arc at ~74m)
  const vPit = 0.0;
  const px = t.cx + uPit * t.ux + vPit * t.vx;
  const pz = t.cz + uPit * t.uz + vPit * t.vz;

  // Brick-red synthetic takeoff runway running E-W across south D-zone (28m x 1.4m)
  const rwX = px - 9.0 * t.vx, rwZ = pz - 9.0 * t.vz;
  batch.pushBox(rwX, rwZ, t.vx, t.vz, -t.ux, -t.uz, 13.5, 0.72, t.deckY, 0.21, 0.27, COL_TRACK_APRON);
  // Crisp white takeoff board
  const tbX = px + 3.2 * t.vx, tbZ = pz + 3.2 * t.vz;
  batch.pushBox(tbX, tbZ, t.vx, t.vz, -t.ux, -t.uz, 0.22, 0.72, t.deckY, 0.22, 0.285, COL_GOAL_WHITE);

  // Pale limestone curb frame around sand pit (9.5m x 3.4m)
  const pitX = px + 9.2 * t.vx, pitZ = pz + 9.2 * t.vz;
  batch.pushBox(pitX, pitZ, t.vx, t.vz, -t.ux, -t.uz, 4.9, 1.85, t.deckY, 0.21, 0.30, COL_CURB);
  // Warm golden-beige landing sand bed
  batch.pushBox(pitX, pitZ, t.vx, t.vz, -t.ux, -t.uz, 4.6, 1.55, t.deckY, 0.23, 0.315, COL_SAND);
}

function addSoccerGoal(eqBatch, netBatch, cx, cz, ux, uz, vx, vz, deckY, goalW = 7.32, goalH = 2.44, depth = 1.9) {
  // ux, uz points OUTWARD behind goal line; vx, vz runs along goal mouth
  const r = 0.075;
  const hw = goalW * 0.5;
  const y0 = 0.25;
  // Left & right goalposts
  for (const s of [-1, 1]) {
    eqBatch.pushBox(cx + s * hw * vx, cz + s * hw * vz, ux, uz, vx, vz, r, r, deckY, y0, y0 + goalH, COL_GOAL_WHITE);
    // Back ground stanchion bar & rear vertical drop
    eqBatch.pushBox(cx + (depth * 0.5) * ux + s * hw * vx, cz + (depth * 0.5) * uz + s * hw * vz, ux, uz, vx, vz, depth * 0.5, 0.045, deckY, y0, y0 + 0.09, COL_GOAL_WHITE);
    eqBatch.pushBox(cx + depth * ux + s * hw * vx, cz + depth * uz + s * hw * vz, ux, uz, vx, vz, 0.045, 0.045, deckY, y0, y0 + goalH * 0.78, COL_GOAL_WHITE);
    // Top roof support bar
    eqBatch.pushBox(cx + (depth * 0.48) * ux + s * hw * vx, cz + (depth * 0.48) * uz + s * hw * vz, ux, uz, vx, vz, depth * 0.48, 0.045, deckY, y0 + goalH * 0.85, y0 + goalH * 0.93, COL_GOAL_WHITE);
  }
  // Crossbar & back top bar
  eqBatch.pushBox(cx, cz, vx, vz, ux, uz, hw + r, r, deckY, y0 + goalH - r * 1.6, y0 + goalH, COL_GOAL_WHITE);
  eqBatch.pushBox(cx + depth * ux, cz + depth * uz, vx, vz, ux, uz, hw, 0.045, deckY, y0 + goalH * 0.78, y0 + goalH * 0.86, COL_GOAL_WHITE);

  // Translucent goal net (back wall + top canopy + 2 side triangles approximated by quads)
  const uv0 = [[0, 0], [1, 0], [1, 1], [0, 1]];
  const fL = [cx - hw * vx, cz - hw * vz], fR = [cx + hw * vx, cz + hw * vz];
  const bL = [cx + depth * ux - hw * vx, cz + depth * uz - hw * vz];
  const bR = [cx + depth * ux + hw * vx, cz + depth * uz + hw * vz];
  const yTopF = y0 + goalH - 0.05;
  const yTopB = y0 + goalH * 0.80;
  // Back net
  netBatch.pushQuad([bL, bR, bR, bL], uv0, ux, 0, uz, COL_NET_WHITE, [deckY, deckY, deckY, deckY], [y0, y0, yTopB, yTopB]);
  // Top net
  netBatch.pushQuad([fL, fR, bR, bL], uv0, 0, 1, 0, COL_NET_WHITE, [deckY, deckY, deckY, deckY], [yTopF, yTopF, yTopB, yTopB]);
  // Left & right side nets
  netBatch.pushQuad([fL, bL, bL, fL], uv0, -vx, 0, -vz, COL_NET_WHITE, [deckY, deckY, deckY, deckY], [y0, y0, yTopB, yTopF]);
  netBatch.pushQuad([fR, bR, bR, fR], uv0, vx, 0, vz, COL_NET_WHITE, [deckY, deckY, deckY, deckY], [y0, y0, yTopB, yTopF]);
}

function addBasketballHoop(eqBatch, cx, cz, inUx, inUz, vx, vz, deckY) {
  // cx, cz is on baseline; inUx, inUz points INWARD toward court center
  const y0 = 0.26;
  // Base post 0.7m behind baseline
  const px = cx - 0.70 * inUx, pz = cz - 0.70 * inUz;
  eqBatch.pushBox(px, pz, inUx, inUz, vx, vz, 0.11, 0.11, deckY, y0, y0 + 3.45, COL_POST);
  // Overhang boom arm extending inward toward backboard
  const armX = cx + 0.22 * inUx, armZ = cz + 0.22 * inUz;
  eqBatch.pushBox(armX, armZ, inUx, inUz, vx, vz, 0.96, 0.075, deckY, y0 + 3.30, y0 + 3.44, COL_POST);
  // White backboard (1.80m wide x 1.05m tall, centered at 3.42m height, 1.15m inside baseline)
  const bbX = cx + 1.15 * inUx, bbZ = cz + 1.15 * inUz;
  eqBatch.pushBox(bbX, bbZ, inUx, inUz, vx, vz, 0.045, 0.90, deckY, y0 + 2.90, y0 + 3.95, COL_BACKBOARD);
  // Shooter square accent & coral-orange hoop rim projecting +0.36m inward
  const rimX = cx + 1.46 * inUx, rimZ = cz + 1.46 * inUz;
  eqBatch.pushBox(rimX, rimZ, inUx, inUz, vx, vz, 0.24, 0.24, deckY, y0 + 3.01, y0 + 3.09, COL_RIM);
  // Compact stylized white net taper below rim
  eqBatch.pushBox(rimX, rimZ, inUx, inUz, vx, vz, 0.15, 0.15, deckY, y0 + 2.66, y0 + 3.01, COL_NET_WHITE);
}

function addCourtNet(eqBatch, netBatch, cx, cz, ux, uz, vx, vz, spanW, netH, deckY, ownerIdx = -1) {
  // Net stretches along vx, vz across spanW, normal along ux, uz
  const y0 = 0.26;
  const hw = spanW * 0.5;
  // Left & right dark metal posts
  for (const s of [-1, 1]) {
    eqBatch.pushBox(cx + s * hw * vx, cz + s * hw * vz, ux, uz, vx, vz, 0.06, 0.06, deckY, y0, y0 + netH + 0.07, COL_POST, ownerIdx);
  }
  // Crisp taut white headline tape
  eqBatch.pushBox(cx, cz, vx, vz, ux, uz, hw, 0.035, deckY, y0 + netH - 0.06, y0 + netH + 0.02, COL_GOAL_WHITE, ownerIdx);
  // Translucent dark net curtain
  const uv0 = [[0, 0], [1, 0], [1, 1], [0, 1]];
  const pL = [cx - hw * vx, cz - hw * vz];
  const pR = [cx + hw * vx, cz + hw * vz];
  const yBot = netH > 1.5 ? y0 + netH - 0.95 : y0 + 0.06; // volleyball net floats off floor, tennis goes to ground
  netBatch.pushQuad([pL, pR, pR, pL], uv0, ux, 0, uz, COL_NET_DARK, [deckY, deckY, deckY, deckY], [yBot, yBot, y0 + netH - 0.05, y0 + netH - 0.05], ownerIdx);
}

function addSwimmingPoolDetails(structBatch, eqBatch, pool) {
  const { poolBounds: pb, deckBounds: db, waterY, deckY, lanes, stand } = pool;

  // 1. Crisp raised pale stone pool coping lip framing all 4 sides of water basin
  const lipW = 0.55;
  const pCx = (pb.xMin + pb.xMax) * 0.5, pCz = (pb.zMin + pb.zMax) * 0.5;
  const pL = pb.xMax - pb.xMin, pW = pb.zMax - pb.zMin;
  structBatch.pushBox(pCx, pb.zMin - lipW * 0.5, 1, 0, 0, 1, pL * 0.5 + lipW, lipW * 0.5, deckY, -0.25, 0.09, COL_CURB);
  structBatch.pushBox(pCx, pb.zMax + lipW * 0.5, 1, 0, 0, 1, pL * 0.5 + lipW, lipW * 0.5, deckY, -0.25, 0.09, COL_CURB);
  structBatch.pushBox(pb.xMin - lipW * 0.5, pCz, 1, 0, 0, 1, lipW * 0.5, pW * 0.5, deckY, -0.25, 0.09, COL_CURB);
  structBatch.pushBox(pb.xMax + lipW * 0.5, pCz, 1, 0, 0, 1, lipW * 0.5, pW * 0.5, deckY, -0.25, 0.09, COL_CURB);

  // 2. Compact 3-tier north spectator terrace facing south over pool
  if (stand) {
    const sCx = (stand.xMin + stand.xMax) * 0.5;
    const sLen = stand.xMax - stand.xMin;
    const sDepth = stand.zMax - stand.zMin;
    const tD = sDepth / stand.tiers;
    const tH = stand.rise / stand.tiers;
    for (let i = 0; i < stand.tiers; i++) {
      // i=0 front (closest to zMax), i=tiers-1 back (closest to zMin)
      const zc = stand.zMax - (i + 0.5) * tD;
      const h = (i + 1) * tH;
      structBatch.pushBox(sCx, zc, 1, 0, 0, 1, sLen * 0.5, tD * 0.52, deckY, -0.5, h, (i & 1) ? COL_CONCRETE : COL_CURB);
    }
  }

  // 3. 7 floating competition lane lines with alternating buoy segments along 50m E-W length
  // Red 5m end zones + alternating blue/white 5m mid-pool buoy bands
  const laneStep = pW / lanes;
  const segCount = 10; // 10 x 5m = 50m
  const segL = (pL - 0.6) / segCount;
  for (let l = 1; l < lanes; l++) {
    const lz = pb.zMin + l * laneStep;
    for (let s = 0; s < segCount; s++) {
      const sx = pb.xMin + 0.3 + (s + 0.5) * segL;
      const col = (s === 0 || s === segCount - 1)
        ? COL_BUOY_RED
        : ((s + l) % 2 === 0 ? COL_BUOY_BLUE : COL_BUOY_WHITE);
      eqBatch.pushBox(sx, lz, 1, 0, 0, 1, segL * 0.46, 0.085, waterY, -0.02, 0.085, col);
    }
  }

  // 4. 8 competition starting blocks along the east starting wall (+xMax) & compact west blocks
  for (let l = 0; l < lanes; l++) {
    const lz = pb.zMin + (l + 0.5) * laneStep;
    // East starting block (primary competition end beside changing pavilion)
    eqBatch.pushBox(pb.xMax + 0.52, lz, 1, 0, 0, 1, 0.32, 0.28, deckY, 0.0, 0.52, COL_BLOCK);
    eqBatch.pushBox(pb.xMax + 0.46, lz, 1, 0, 0, 1, 0.34, 0.30, deckY, 0.52, 0.59, COL_CANOPY_TRIM);
  }

  // 5. Backstroke flag posts at 5m from both ends (slim vertical posts along north & south edges)
  for (const xFlag of [pb.xMin + 5.0, pb.xMax - 5.0]) {
    eqBatch.pushBox(xFlag, pb.zMin - 0.55, 1, 0, 0, 1, 0.05, 0.05, deckY, 0.0, 1.85, COL_POST);
    eqBatch.pushBox(xFlag, pb.zMax + 0.55, 1, 0, 0, 1, 0.05, 0.05, deckY, 0.0, 1.85, COL_POST);
  }
}

function addArcheryTargets(eqBatch, m) {
  // 4 compact low-profile archery target stands at far eastern end of the range
  const uPos = m.len * 0.41;
  for (let i = 0; i < 4; i++) {
    const vPos = ((i - 1.5) / 3) * (m.wid * 0.65);
    const tx = m.cx + uPos * m.ux + vPos * m.vx;
    const tz = m.cz + uPos * m.uz + vPos * m.vz;
    eqBatch.pushBox(tx, tz, m.ux, m.uz, m.vx, m.vz, 0.22, 0.58, m.deckY, 0.1, 1.35, COL_TARGET_WOOD);
    eqBatch.pushBox(tx - 0.18 * m.ux, tz - 0.18 * m.uz, m.ux, m.uz, m.vx, m.vz, 0.06, 0.46, m.deckY, 0.45, 1.25, COL_TARGET_FACE);
  }
}

// ---------------- Main Export: Lazy-Loaded Sports Details Controller ----------------

export function createSportsDetails({ scene, landmarks, bldgs, renderer, ao }, invalidate, requestShadowUpdate) {
  const plan = landmarks.sportsPlan;
  if (!plan) return null;

  const root = new THREE.Group();
  root.name = 'SportsDetailsGroup';
  root.matrixAutoUpdate = false;

  const surfaceGroup = new THREE.Group();
  surfaceGroup.name = 'SportsSurfaces';
  surfaceGroup.matrixAutoUpdate = false;
  root.add(surfaceGroup);

  const structGroup = new THREE.Group();
  structGroup.name = 'SportsStructures_LOD1';
  structGroup.matrixAutoUpdate = false;
  root.add(structGroup);

  const equipGroup = new THREE.Group();
  equipGroup.name = 'SportsEquipment_LOD2';
  equipGroup.matrixAutoUpdate = false;
  root.add(equipGroup);

  const maxAniso = renderer?.capabilities?.getMaxAnisotropy?.() || 4;
  const aoShared = ao?.shared || null;
  const sharedUniforms = { uNightFactor: { value: 0.0 } };

  // Track rooftop buildings referenced by courts (e.g. w772869174 for Tennis Court No. 7)
  const rooftopSites = [];
  const rooftopIdxById = new Map();
  function getRooftopOwnerIdx(bldgId) {
    if (!bldgId) return -1;
    if (rooftopIdxById.has(bldgId)) return rooftopIdxById.get(bldgId);
    const mesh = bldgs?.campusById?.get(bldgId);
    const site = mesh?.userData?.site || null;
    const idx = rooftopSites.length;
    rooftopSites.push(site);
    rooftopIdxById.set(bldgId, idx);
    return idx;
  }

  // Track all exaggeration-aware meshes for instant, allocation-free updates
  const exagMeshes = [];
  function registerMesh(built, mat, parent, name, castShadow = false, receiveShadow = false) {
    if (!built) return null;
    const mesh = new THREE.Mesh(built.geom, mat);
    mesh.name = name;
    mesh.castShadow = castShadow;
    mesh.receiveShadow = receiveShadow;
    mesh.matrixAutoUpdate = false;
    mesh.raycast = () => {}; // Picking stays handled cleanly by landmarks.sportsPickMeshes
    mesh.userData.exagMeta = built.meta;
    parent.add(mesh);
    exagMeshes.push(mesh);
    return mesh;
  }

  // --- 1. Running Tracks (continuous analytical UV curves + inner turf infields) ---
  const trackTex8 = createTrackTexture(8, maxAniso);
  const trackTex4 = createTrackTexture(4, maxAniso);
  const trackMat8 = createCourtSurfaceMaterial(trackTex8, '#b96d5c', sharedUniforms, aoShared, { polyUnits: -16 });
  const trackMat4 = createCourtSurfaceMaterial(trackTex4, '#b96d5c', sharedUniforms, aoShared, { polyUnits: -16 });
  const infieldMat = createCourtSurfaceMaterial(null, '#84b07e', sharedUniforms, aoShared, { polyUnits: -14, farMix: 0.0 });

  for (const t of plan.tracks) {
    registerMesh(buildTrackRingGeometry(t, 28), t.lanes >= 8 ? trackMat8 : trackMat4, surfaceGroup, `Track_${t.id}`);
    registerMesh(buildStadiumInfieldGeometry(t, 0.21, 22), infieldMat, surfaceGroup, `Infield_${t.id}`);
  }

  // --- 2. Soccer Fields (shared mipmapped FIFA texture) ---
  const soccerBatch = new SportsBatch();
  for (const s of plan.soccerFields) {
    pushCourtRect(soccerBatch, s.cx, s.cz, s.ux, s.uz, s.vx, s.vz, s.len, s.wid, s.deckY, 0.26);
  }
  const soccerTex = createSoccerTexture(maxAniso);
  const soccerMat = createCourtSurfaceMaterial(soccerTex, '#84b07e', sharedUniforms, aoShared, { polyUnits: -22 });
  registerMesh(soccerBatch.finish(), soccerMat, surfaceGroup, 'Sports_SoccerFields');

  // --- 3. Basketball Courts (7 full courts share 1 tex/mesh; 1 half court) ---
  const bballFullBatch = new SportsBatch();
  const bballHalfBatch = new SportsBatch();
  for (const c of plan.basketballCourts) {
    const target = c.halfCourt ? bballHalfBatch : bballFullBatch;
    // Slight pad margin included in basketball texture (5.5% border -> map onto padLen x padWid)
    pushCourtRect(target, c.cx, c.cz, c.ux, c.uz, c.vx, c.vz, c.padLen, c.padWid, c.deckY, 0.275);
  }
  const bballFullTex = createBasketballTexture(false, maxAniso);
  const bballFullMat = createCourtSurfaceMaterial(bballFullTex, '#629388', sharedUniforms, aoShared, { polyUnits: -26 });
  registerMesh(bballFullBatch.finish(), bballFullMat, surfaceGroup, 'Sports_BasketballFull');

  if (bballHalfBatch.indices.length) {
    const bballHalfTex = createBasketballTexture(true, maxAniso);
    const bballHalfMat = createCourtSurfaceMaterial(bballHalfTex, '#629388', sharedUniforms, aoShared, { polyUnits: -26 });
    registerMesh(bballHalfBatch.finish(), bballHalfMat, surfaceGroup, 'Sports_BasketballHalf');
  }

  // --- 4. Tennis Courts & Shared Outer Green Aprons (12 courts sharing 2 mipmapped textures!) ---
  const apronBatch = new SportsBatch();
  for (const a of plan.sharedAprons) {
    pushCourtRect(apronBatch, a.cx, a.cz, a.ux, a.uz, a.vx, a.vz, a.len, a.wid, a.deckY, 0.245);
  }
  const apronMat = createCourtSurfaceMaterial(null, '#688c79', sharedUniforms, aoShared, { polyUnits: -18, farMix: 0.0 });
  registerMesh(apronBatch.finish(), apronMat, surfaceGroup, 'Sports_TennisAprons');

  // Wide-apron tennis courts (TC 3-5, standalone) vs tight-fit courts (shared-apron / rooftop)
  const tennisWideBatch = new SportsBatch();
  const tennisTightBatch = new SportsBatch();
  for (const tc of plan.tennisCourts) {
    const ownIdx = getRooftopOwnerIdx(tc.rooftopBuildingId);
    const uRatio = tc.courtWid / tc.padWid;
    const vRatio = tc.courtLen / tc.padLen;
    const isTight = uRatio > 0.78 || vRatio > 0.80;
    const target = isTight ? tennisTightBatch : tennisWideBatch;
    const yOff = tc.rooftopBuildingId ? 0.02 : 0.275;
    pushCourtRect(target, tc.cx, tc.cz, tc.ux, tc.uz, tc.vx, tc.vz, tc.padLen, tc.padWid, tc.deckY, yOff, ownIdx);
  }
  const tennisWideTex = createTennisTexture(0.71, 0.72, maxAniso);
  const tennisWideMat = createCourtSurfaceMaterial(tennisWideTex, '#54828b', sharedUniforms, aoShared, { polyUnits: -26 });
  registerMesh(tennisWideBatch.finish(), tennisWideMat, surfaceGroup, 'Sports_TennisWide');

  const tennisTightTex = createTennisTexture(0.84, 0.84, maxAniso);
  const tennisTightMat = createCourtSurfaceMaterial(tennisTightTex, '#54828b', sharedUniforms, aoShared, { polyUnits: -26 });
  registerMesh(tennisTightBatch.finish(), tennisTightMat, surfaceGroup, 'Sports_TennisTight');

  // --- 5. Multi-Purpose Courts (Handball, Volleyball, Archery/Woodball) ---
  for (const m of plan.multiCourts) {
    const mb = new SportsBatch();
    pushCourtRect(mb, m.cx, m.cz, m.ux, m.uz, m.vx, m.vz, m.len, m.wid, m.deckY, 0.265);
    let tex, farHex;
    if (m.kind === 'handball') { tex = createHandballTexture(maxAniso); farHex = '#87b282'; }
    else if (m.kind === 'volleyball') { tex = createVolleyballTexture(maxAniso); farHex = '#5a8c89'; }
    else { tex = createArcheryTexture(maxAniso); farHex = '#89b383'; }
    const mat = createCourtSurfaceMaterial(tex, farHex, sharedUniforms, aoShared, { polyUnits: -22 });
    registerMesh(mb.finish(), mat, surfaceGroup, `Sports_${m.id}`);
  }

  // --- 6. University Swimming Pool Deck (cutout around water.js basin) & Submerged 8-Lane Lines ---
  if (plan.pool) {
    const { deckBounds: db, poolBounds: pb, deckY, waterY, lanes } = plan.pool;
    // Build 4 surrounding tiled deck strips around the pool hole so water.js stays 100% unobstructed!
    const deckBatch = new SportsBatch();
    const addDeckStrip = (x0, x1, z0, z1) => {
      const w = x1 - x0, d = z1 - z0;
      if (w < 0.2 || d < 0.2) return;
      pushCourtRect(deckBatch, (x0 + x1) * 0.5, (z0 + z1) * 0.5, 1, 0, 0, 1, w, d, deckY, 0.0, -1, d / 4.0, w / 4.0);
    };
    addDeckStrip(db.xMin, db.xMax, db.zMin, pb.zMin); // North deck
    addDeckStrip(db.xMin, db.xMax, pb.zMax, db.zMax); // South deck
    addDeckStrip(db.xMin, pb.xMin, pb.zMin, pb.zMax); // West deck
    addDeckStrip(pb.xMax, db.xMax, pb.zMin, pb.zMax); // East deck (connects to changing building)
    const deckTex = createPoolDeckTexture(maxAniso);
    const deckMat = createCourtSurfaceMaterial(deckTex, '#ddd8ce', sharedUniforms, aoShared, { polyUnits: -12, farMix: 0.45 });
    registerMesh(deckBatch.finish(), deckMat, surfaceGroup, 'Sports_PoolDeck');

    // Submerged 8-lane bottom T-lines gently overlaid over water.js pool surface
    const bottomBatch = new SportsBatch();
    const pL = pb.xMax - pb.xMin, pW = pb.zMax - pb.zMin;
    // Orientation: ux=(1,0) along 50m E-W length; texture has length along U (1024) and lanes along V (512)
    const cPool = [[pb.xMin, pb.zMin], [pb.xMax, pb.zMin], [pb.xMax, pb.zMax], [pb.xMin, pb.zMax]];
    bottomBatch.pushQuad(
      [cPool[0], cPool[3], cPool[2], cPool[1]],
      [[0, 0], [0, 1], [1, 1], [1, 0]],
      0, 1, 0, WHITE_LIN,
      [waterY, waterY, waterY, waterY], [0.025, 0.025, 0.025, 0.025]
    );
    const bottomTex = createPoolBottomTexture(lanes, maxAniso);
    const bottomMat = createCourtSurfaceMaterial(bottomTex, '#62b4ca', sharedUniforms, null, {
      transparent: true,
      opacity: 0.78,
      depthWrite: false,
      polyUnits: -28,
      fadeStart: 320,
      fadeEnd: 650,
    });
    const bm = registerMesh(bottomBatch.finish(), bottomMat, surfaceGroup, 'Sports_PoolLanesBottom');
    if (bm) bm.renderOrder = 2;
  }

  // --- 7. Merged 3D Architectural Structures (LOD 1: Grandstands, Long Jump, Pool Coping/Stand) ---
  const structBatch = new SportsBatch();
  const eqBatch = new SportsBatch();
  const netBatch = new SportsBatch();

  for (const t of plan.tracks) {
    if (t.grandstand) addGrandstand(structBatch, t.grandstand);
    if (t.hasLongJump) addLongJumpPit(structBatch, t);
  }
  if (plan.pool) {
    addSwimmingPoolDetails(structBatch, eqBatch, plan.pool);
  }

  // --- 8. Merged 3D Close-Range Equipment (LOD 2: Goals, Hoops, Nets, Buoys, Targets) ---
  for (const s of plan.soccerFields) {
    if (!s.hasGoals) continue;
    const goalOffset = s.len * 0.5 * (1 - 0.064); // sits right on the painted white goal line
    for (const dir of [-1, 1]) {
      const gx = s.cx + dir * goalOffset * s.ux;
      const gz = s.cz + dir * goalOffset * s.uz;
      addSoccerGoal(eqBatch, netBatch, gx, gz, dir * s.ux, dir * s.uz, s.vx, s.vz, s.deckY, 7.32, 2.44, 1.9);
    }
  }

  for (const c of plan.basketballCourts) {
    const baseOff = c.len * 0.5;
    const ends = c.halfCourt ? [-1] : [-1, 1];
    for (const dir of ends) {
      const bx = c.cx + dir * baseOff * c.ux;
      const bz = c.cz + dir * baseOff * c.uz;
      addBasketballHoop(eqBatch, bx, bz, -dir * c.ux, -dir * c.uz, c.vx, c.vz, c.deckY);
    }
  }

  for (const tc of plan.tennisCourts) {
    const ownIdx = getRooftopOwnerIdx(tc.rooftopBuildingId);
    const netW = tc.isMini ? tc.courtWid + 0.9 : tc.courtWid + 1.5;
    const netH = tc.isMini ? 0.92 : 1.02;
    addCourtNet(eqBatch, netBatch, tc.cx, tc.cz, tc.ux, tc.uz, tc.vx, tc.vz, netW, netH, tc.deckY, ownIdx);
  }

  for (const m of plan.multiCourts) {
    if (m.kind === 'handball') {
      const goalOff = m.len * 0.38;
      for (const dir of [-1, 1]) {
        addSoccerGoal(eqBatch, netBatch, m.cx + dir * goalOff * m.ux, m.cz + dir * goalOff * m.uz, dir * m.ux, dir * m.uz, m.vx, m.vz, m.deckY, 3.2, 2.0, 1.1);
      }
    } else if (m.kind === 'volleyball') {
      addCourtNet(eqBatch, netBatch, m.cx, m.cz, m.ux, m.uz, m.vx, m.vz, m.wid * 0.85, 2.35, m.deckY);
    } else if (m.kind === 'archery') {
      addArcheryTargets(eqBatch, m);
    }
  }

  const solidMat = createSolid3DMaterial(ao, { roughness: 0.82, metalness: 0.06 });
  const equipMat = createSolid3DMaterial(ao, { roughness: 0.65, metalness: 0.14 });
  const netMat = createSolid3DMaterial(null, {
    roughness: 0.9,
    metalness: 0.0,
    transparent: true,
    opacity: 0.38,
    doubleSide: true,
    depthWrite: false,
  });

  const structMesh = registerMesh(structBatch.finish(), solidMat, structGroup, 'Sports_Structures', true, true);
  const equipMesh = registerMesh(eqBatch.finish(), equipMat, equipGroup, 'Sports_Equipment', true, false);
  const netMesh = registerMesh(netBatch.finish(), netMat, equipGroup, 'Sports_Nets', false, false);

  scene.add(root);
  // Hand over base flat surface meshes from landmarks LOD 0 to high-detail mipmapped surfaces
  landmarks.setSportsDetailActive?.(true);
  requestShadowUpdate?.();

  // ---------------- Exaggeration, Night & LOD Control ----------------

  let lastExag = 1.0;
  let lastNight = -1;
  let structVis = true;
  let equipVis = true;
  const bldgDy = new Float32Array(rooftopSites.length);

  function setExaggeration(exag) {
    if (Math.abs(exag - lastExag) < 1e-4) return;
    lastExag = exag;
    for (let i = 0; i < rooftopSites.length; i++) {
      const site = rooftopSites[i];
      bldgDy[i] = site ? (bldgs.liftOf(site, exag) - bldgs.liftOf(site, 1)) : 0;
    }
    for (const mesh of exagMeshes) {
      const pos = mesh.geometry.attributes.position;
      const { yRef, yOff, owner } = mesh.userData.exagMeta;
      const n = pos.count;
      for (let i = 0; i < n; i++) {
        const own = owner[i];
        const y = own >= 0 ? (yRef[i] + bldgDy[own] + yOff[i]) : (yRef[i] * exag + yOff[i]);
        pos.setY(i, y);
      }
      pos.needsUpdate = true;
      mesh.geometry.computeBoundingSphere();
    }
    invalidate?.();
  }

  function update(camera, saving, night, exag = 1.0) {
    if (Math.abs(exag - lastExag) > 1e-4) setExaggeration(exag);

    const nf = Math.max(0, Math.min(1, night || 0));
    if (Math.abs(nf - lastNight) > 0.002) {
      lastNight = nf;
      sharedUniforms.uNightFactor.value = nf;
      // Gently dim 3D standard materials in night mode to match campus ambiance
      const dim = 1.0 - nf * 0.32;
      solidMat.color.setRGB(dim, dim, dim + nf * 0.04);
      equipMat.color.setRGB(dim, dim, dim + nf * 0.04);
      netMat.opacity = 0.38 * (1.0 - nf * 0.45);
    }

    // Distance-based LOD toggling for 3D equipment (zero per-frame geometry work!)
    // Use camera height/distance above campus center/nearest cluster
    const camY = camera.position.y;
    const eqThresh = saving ? 340 : 480;
    const stThresh = saving ? 820 : 1180;
    const wantEquip = camY < eqThresh;
    const wantStruct = camY < stThresh;
    if (wantEquip !== equipVis) {
      equipVis = wantEquip;
      equipGroup.visible = equipVis;
    }
    if (wantStruct !== structVis) {
      structVis = wantStruct;
      structGroup.visible = structVis;
    }
  }

  function getStats() {
    let surfTris = 0, surfCalls = 0;
    for (const ch of surfaceGroup.children) {
      if (ch.visible && ch.geometry?.index) { surfTris += ch.geometry.index.count / 3; surfCalls++; }
    }
    const stTris = structVis && structMesh?.geometry?.index ? structMesh.geometry.index.count / 3 : 0;
    const eqTris = equipVis ? ((equipMesh?.geometry?.index?.count || 0) + (netMesh?.geometry?.index?.count || 0)) / 3 : 0;
    const calls = surfCalls + (structVis && structMesh ? 1 : 0) + (equipVis ? ((equipMesh ? 1 : 0) + (netMesh ? 1 : 0)) : 0);
    return { tris: Math.round(surfTris + stTris + eqTris), calls, equipVis };
  }

  return { group: root, update, setExaggeration, getStats };
}
