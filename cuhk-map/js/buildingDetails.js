// Lazy-loaded 3D architectural detail manager for ordinary CUHK campus buildings.
// Dynamically imported only AFTER the opening flight settles so initial startup
// stays light. Provides multi-level LOD (Far=base, Mid=parapets/setbacks/cores,
// Near=+HVAC/skylights/vents/entrance canopies), 100% synced hover/select/filter
// state via a 1 KB DataTexture LUT, and O(1) picking mapped back to parent meshes.

import * as THREE from 'three';
import { yieldTask } from './startupTasks.js';
import { CUSTOM_LANDMARK_IDS } from './buildingStyle.js';
import {
  DetailBatch,
  buildClearanceIndex,
  buildArchitecturalDetailsForBuilding,
} from './buildingRoofKit.js';

const STATE_TEX_WIDTH = 256;

function clusterKeyFor(b) {
  const z = b.zone || 'central';
  if (z === 'central') return b.cx < 0 ? 'central_west' : 'central_east';
  if (z === 'chung_chi') return b.cz < 480 ? 'chung_chi_north' : 'chung_chi_south';
  if (z === 'sh_ho' || z === 'morningside' || z === 'wu_yee_sun' || z === 'lee_woo_sing' || z === 'cw_chu') {
    return 'colleges_west';
  }
  return z;
}

function createDetailMaterial(stateTex, uniforms, aoShared) {
  const mat = new THREE.MeshStandardMaterial({
    vertexColors: true,
    roughness: 0.80,
    metalness: 0.04,
  });
  const cacheKey = aoShared ? 'cuhk-bldg-detail-ao-v1' : 'cuhk-bldg-detail-v1';
  mat.customProgramCacheKey = () => cacheKey;
  mat.onBeforeCompile = (shader) => {
    shader.uniforms.uDetailStateTex = { value: stateTex };
    shader.uniforms.uDetailReveal = uniforms.uDetailReveal;
    shader.uniforms.uNightFactor = uniforms.uNightFactor;
    if (aoShared) {
      shader.uniforms.uAoStrength = aoShared.uAoStrength;
      shader.uniforms.uAoReveal = aoShared.uAoReveal;
      shader.uniforms.uAoTint = aoShared.uAoTint;
      shader.uniforms.uHeightTex = aoShared.uHeightTex;
      shader.uniforms.uHeightTexSize = aoShared.uHeightTexSize;
      shader.uniforms.uTerrainOrigin = aoShared.uTerrainOrigin;
      shader.uniforms.uTerrainStep = aoShared.uTerrainStep;
      shader.uniforms.uExaggeration = aoShared.uExaggeration;
    }

    shader.vertexShader = shader.vertexShader
      .replace(
        '#include <common>',
        `#include <common>
        attribute float aLocalAo;
        attribute float aBldgIdx;
        attribute float aMatType;
        uniform sampler2D uDetailStateTex;
        uniform float uDetailReveal;
        varying float vLocalAo;
        varying float vMatType;
        varying float vBldgIdx;
        varying vec4 vDetailState;
        varying vec3 vDetWorldPos;
        varying vec3 vDetNormal;`
      )
      .replace(
        '#include <begin_vertex>',
        `#include <begin_vertex>
        vec4 dSt = texture2D(uDetailStateTex, vec2((aBldgIdx + 0.5) / 256.0, 0.5));
        vDetailState = dSt;
        vLocalAo = aLocalAo;
        vMatType = aMatType;
        vBldgIdx = aBldgIdx;
        vDetNormal = normalize(objectNormal);
        if (dSt.a < 0.05 || uDetailReveal < 0.01) {
          transformed = vec3(0.0);
        } else if (uDetailReveal < 0.999) {
          transformed.y -= (1.0 - uDetailReveal) * 1.1;
        }
        vDetWorldPos = (modelMatrix * vec4(transformed, 1.0)).xyz;`
      )
      .replace(
        '#include <project_vertex>',
        `#include <project_vertex>
        if (vDetailState.a < 0.05 || uDetailReveal < 0.01) {
          gl_Position = vec4(2.0, 2.0, 2.0, 1.0);
        }`
      );

    shader.fragmentShader = shader.fragmentShader
      .replace(
        '#include <common>',
        `#include <common>
        uniform float uNightFactor;
        ${aoShared ? `
        uniform float uAoStrength;
        uniform float uAoReveal;
        uniform vec3 uAoTint;
        uniform sampler2D uHeightTex;
        uniform vec2 uHeightTexSize;
        uniform vec2 uTerrainOrigin;
        uniform float uTerrainStep;
        uniform float uExaggeration;` : ''}
        varying float vLocalAo;
        varying float vMatType;
        varying float vBldgIdx;
        varying vec4 vDetailState;
        varying vec3 vDetWorldPos;
        varying vec3 vDetNormal;

        float detHash(float n) {
          return fract(sin(n * 127.1 + 311.7) * 43758.5453123);
        }`
      )
      .replace(
        '#include <color_fragment>',
        `#include <color_fragment>
        if (vDetailState.a < 0.05) discard;
        float detGlass = smoothstep(0.5, 1.0, vMatType) * (1.0 - smoothstep(1.2, 1.8, vMatType));
        float detMetal = smoothstep(1.5, 2.0, vMatType);

        if (detGlass > 0.5) {
          vec3 vDir = normalize(cameraPosition - vDetWorldPos);
          float fres = pow(1.0 - clamp(abs(dot(vDir, vDetNormal)), 0.0, 1.0), 2.2);
          vec3 dayG = mix(vec3(0.18, 0.27, 0.36), vec3(0.38, 0.51, 0.64), clamp(0.45 + fres * 0.45 + vDetNormal.y * 0.25, 0.0, 1.0));
          vec3 nightG = vec3(0.032, 0.050, 0.082) * (1.0 + fres * 0.4);
          diffuseColor.rgb = mix(dayG, nightG, uNightFactor);
        } else {
          // Subtle night attenuation so roofs & parapets don't look overly bright in night scenes
          diffuseColor.rgb *= mix(1.0, 0.78, uNightFactor * 0.62);
        }

        // Sync building hover / select / dining / sports highlight tint cleanly
        float stCode = floor(vDetailState.a * 4.0 + 0.25);
        // Convert sRGB tint stored in Uint8 DataTexture to approximate linear RGB
        vec3 stLin = vDetailState.rgb * vDetailState.rgb;
        if (stCode > 1.5 && stCode < 2.5) {
          // Hovered
          diffuseColor.rgb = mix(diffuseColor.rgb, min(vec3(1.0), stLin * 1.15 + vec3(0.22)), 0.36);
        } else if (stCode > 2.5 && stCode < 3.5) {
          // Selected
          diffuseColor.rgb = mix(diffuseColor.rgb, stLin, 0.66);
        } else if (stCode > 3.5) {
          // Dining or Sports filter highlight
          diffuseColor.rgb = mix(diffuseColor.rgb, stLin, 0.62);
        }`
      )
      .replace(
        '#include <roughnessmap_fragment>',
        `#include <roughnessmap_fragment>
        roughnessFactor = mix(roughnessFactor, 0.24, detGlass);
        roughnessFactor = mix(roughnessFactor, 0.52, detMetal);`
      )
      .replace(
        '#include <metalnessmap_fragment>',
        `#include <metalnessmap_fragment>
        metalnessFactor = mix(metalnessFactor, 0.18, detGlass);
        metalnessFactor = mix(metalnessFactor, 0.24, detMetal);`
      )
      .replace(
        '#include <emissivemap_fragment>',
        `#include <emissivemap_fragment>
        if (stCode > 1.5 && stCode < 2.5) {
          totalEmissiveRadiance += vec3(0.11, 0.05, 0.19);
        } else if (stCode > 2.5 && stCode < 3.5) {
          totalEmissiveRadiance += vec3(0.15, 0.05, 0.26);
        } else if (stCode > 3.5) {
          totalEmissiveRadiance += stLin * 0.22;
        }
        if (detGlass > 0.5 && uNightFactor > 0.02) {
          // Soft warm interior glow through rooftop skylights & setback clerestories at night
          float litSky = step(0.32, detHash(vBldgIdx + floor(vDetWorldPos.x * 0.15)));
          totalEmissiveRadiance += vec3(1.0, 0.78, 0.45) * (0.42 * litSky * uNightFactor);
        }`
      )
      .replace(
        '#include <aomap_fragment>',
        `#include <aomap_fragment>
        ${aoShared ? `{
          float aoEff = uAoStrength * uAoReveal;
          if (aoEff > 0.005) {
            vec2 hUv = ((vDetWorldPos.xz - uTerrainOrigin) / uTerrainStep + 0.5) / uHeightTexSize;
            float gndY = texture2D(uHeightTex, clamp(hUv, 0.001, 0.999)).r * uExaggeration;
            float hAbove = max(0.0, vDetWorldPos.y - gndY);
            float baseAo = (1.0 - smoothstep(0.0, 4.5, hAbove)) * 0.34 * (1.0 - smoothstep(0.4, 0.7, abs(vDetNormal.y)));
            float soffitAo = smoothstep(-0.15, -0.75, vDetNormal.y) * 0.44;
            float occ = max(vLocalAo, max(baseAo, soffitAo));
            reflectedLight.indirectDiffuse *= mix(vec3(1.0), uAoTint, clamp(occ * 0.72 * aoEff, 0.0, 0.54));
            reflectedLight.directDiffuse *= mix(vec3(1.0), uAoTint, clamp(occ * 0.32 * aoEff, 0.0, 0.26));
          }
        }` : ''}`
      );
  };
  return mat;
}

export function createBuildingDetails({ bldgs, featuresData, sampler, ao }, invalidate, requestShadowUpdate) {
  const group = new THREE.Group();
  group.name = 'CampusBuildingDetails';
  group.matrixAutoUpdate = false;

  // 256x1 RGBA state LUT (1 KB VRAM) shared across all cluster LOD1/LOD2 meshes
  const stateData = new Uint8Array(STATE_TEX_WIDTH * 4);
  const visibleFlags = new Uint8Array(STATE_TEX_WIDTH);
  const customMask = new Uint8Array(STATE_TEX_WIDTH);

  const campusMeshes = bldgs.campusMeshes;
  for (let i = 0; i < campusMeshes.length && i < STATE_TEX_WIDTH; i++) {
    const b = campusMeshes[i].userData.building;
    const isCustom = CUSTOM_LANDMARK_IDS.has(b.id) || Boolean(campusMeshes[i].material.vertexColors);
    customMask[i] = isCustom ? 1 : 0;
    visibleFlags[i] = isCustom ? 0 : 1;
    const c = campusMeshes[i].userData.collegeColor;
    stateData[i * 4] = Math.round(Math.pow(c.r, 1 / 2.2) * 255);
    stateData[i * 4 + 1] = Math.round(Math.pow(c.g, 1 / 2.2) * 255);
    stateData[i * 4 + 2] = Math.round(Math.pow(c.b, 1 / 2.2) * 255);
    stateData[i * 4 + 3] = isCustom ? 0 : 64;
  }

  const stateTex = new THREE.DataTexture(stateData, STATE_TEX_WIDTH, 1, THREE.RGBAFormat);
  stateTex.minFilter = THREE.NearestFilter;
  stateTex.magFilter = THREE.NearestFilter;
  stateTex.generateMipmaps = false;
  stateTex.needsUpdate = true;

  const uniforms = {
    uDetailReveal: { value: 0.0 },
    uNightFactor: { value: 0.0 },
  };
  const sharedMat = createDetailMaterial(stateTex, uniforms, ao?.shared || null);

  const clusters = [];
  const frustum = new THREE.Frustum();
  const projMat = new THREE.Matrix4();
  let currentExag = 1.0;
  let buildComplete = false;
  let revealActive = true;
  let shadowRequested = false;

  // Group ordinary campus buildings into geographic clusters for crisp frustum + LOD culling
  // Exclude buildings with rooftop sports courts (e.g. w772869174 carries University Tennis Court No. 7)
  const ROOFTOP_COURT_IDS = new Set(['w772869174']);
  const buckets = new Map();
  for (let i = 0; i < campusMeshes.length; i++) {
    const mesh = campusMeshes[i];
    const b = mesh.userData.building;
    if (CUSTOM_LANDMARK_IDS.has(b.id) || ROOFTOP_COURT_IDS.has(b.id) || mesh.material.vertexColors) continue;
    const key = clusterKeyFor(b);
    let arr = buckets.get(key);
    if (!arr) { arr = []; buckets.set(key, arr); }
    arr.push({ mesh, bIdx: i });
  }

  const campusBuildings = (featuresData.buildings || []).filter((b) => b.campus);
  const clearance = buildClearanceIndex(featuresData.roads, campusBuildings);

  function applyClusterExag(mesh, exag) {
    if (!mesh) return;
    const pos = mesh.geometry.attributes.position;
    const bIdxAttr = mesh.geometry.attributes.aBldgIdx;
    if (!mesh.userData.baseY) {
      const base = new Float32Array(pos.count);
      for (let i = 0; i < pos.count; i++) base[i] = pos.getY(i);
      mesh.userData.baseY = base;
    }
    const base = mesh.userData.baseY;
    for (let i = 0; i < pos.count; i++) {
      const bi = bIdxAttr.getX(i) | 0;
      const site = campusMeshes[bi]?.userData.site;
      const dy = site ? (bldgs.liftOf(site, exag) - bldgs.liftOf(site, 1)) : 0;
      pos.setY(i, base[i] + dy);
    }
    pos.needsUpdate = true;
    mesh.geometry.computeBoundingSphere();
  }

  // Build clusters incrementally across idle slices so frame rate stays smooth
  (async function buildAllClusters() {
    for (const [key, items] of buckets.entries()) {
      await yieldTask();
      const lod1Batch = new DetailBatch();
      const lod2Batch = new DetailBatch();

      let x0 = Infinity, x1 = -Infinity, y0 = Infinity, y1 = -Infinity, z0 = Infinity, z1 = -Infinity;
      for (const { mesh, bIdx } of items) {
        const { building: b, site, style, collegeColor } = mesh.userData;
        if (!style || style.isCustomLandmark || mesh.material.vertexColors) continue;
        const lift1 = bldgs.liftOf(site, 1);
        buildArchitecturalDetailsForBuilding({
          b, site, style, collegeColor, bIdx, lift1, sampler, clearance,
          lod1: lod1Batch, lod2: lod2Batch,
        });
        if (site.xMin < x0) x0 = site.xMin;
        if (site.xMax > x1) x1 = site.xMax;
        if (site.zMin < z0) z0 = site.zMin;
        if (site.zMax > z1) z1 = site.zMax;
        if (site.low < y0) y0 = site.low;
        const top = b.topY + lift1 + 6;
        if (top > y1) y1 = top;
      }

      const lod1Built = lod1Batch.finish();
      const lod2Built = lod2Batch.finish();
      if (!lod1Built && !lod2Built) continue;

      let lod1Mesh = null, lod2Mesh = null;
      if (lod1Built) {
        lod1Mesh = new THREE.Mesh(lod1Built.geom, sharedMat);
        lod1Mesh.name = `BldgDetail_${key}_LOD1`;
        lod1Mesh.castShadow = true;
        lod1Mesh.receiveShadow = true;
        lod1Mesh.matrixAutoUpdate = false;
        lod1Mesh.visible = false;
        lod1Mesh.userData.triOwners = lod1Built.triOwners;
        if (currentExag !== 1.0) applyClusterExag(lod1Mesh, currentExag);
        group.add(lod1Mesh);
      }
      if (lod2Built) {
        lod2Mesh = new THREE.Mesh(lod2Built.geom, sharedMat);
        lod2Mesh.name = `BldgDetail_${key}_LOD2`;
        lod2Mesh.castShadow = false;
        lod2Mesh.receiveShadow = true;
        lod2Mesh.matrixAutoUpdate = false;
        lod2Mesh.visible = false;
        lod2Mesh.userData.triOwners = lod2Built.triOwners;
        if (currentExag !== 1.0) applyClusterExag(lod2Mesh, currentExag);
        group.add(lod2Mesh);
      }

      const center = new THREE.Vector3((x0 + x1) * 0.5, (y0 + y1) * 0.5, (z0 + z1) * 0.5);
      const radius = Math.hypot((x1 - x0) * 0.5, (y1 - y0) * 0.5, (z1 - z0) * 0.5) + 12;
      clusters.push({
        key,
        bounds: new THREE.Sphere(center, radius),
        lod1Mesh,
        lod2Mesh,
        level: 0,
      });
      invalidate();
    }
    buildComplete = true;
    invalidate();
  })();

  function syncBuilding(bIdx, state) {
    if (bIdx < 0 || bIdx >= STATE_TEX_WIDTH) return;
    if (customMask[bIdx]) {
      visibleFlags[bIdx] = 0;
      stateData[bIdx * 4 + 3] = 0;
      stateTex.needsUpdate = true;
      return;
    }
    const vis = Boolean(state.visible);
    visibleFlags[bIdx] = vis ? 1 : 0;
    const col = state.color;
    if (col) {
      stateData[bIdx * 4] = Math.min(255, Math.round(Math.pow(Math.max(0, col.r), 1 / 2.2) * 255));
      stateData[bIdx * 4 + 1] = Math.min(255, Math.round(Math.pow(Math.max(0, col.g), 1 / 2.2) * 255));
      stateData[bIdx * 4 + 2] = Math.min(255, Math.round(Math.pow(Math.max(0, col.b), 1 / 2.2) * 255));
    }
    let aCode = 0;
    if (vis) {
      if (state.mode === 1) aCode = 128;      // hovered
      else if (state.mode === 2) aCode = 192; // selected
      else if (state.mode === 3) aCode = 255; // dining / sports highlight
      else aCode = 64;                        // normal
    }
    stateData[bIdx * 4 + 3] = aCode;
    stateTex.needsUpdate = true;
  }

  function flushState() {
    stateTex.needsUpdate = true;
  }

  function setNightFactor(t) {
    uniforms.uNightFactor.value = Math.max(0, Math.min(1, t || 0));
  }

  function setExaggeration(exag) {
    currentExag = exag;
    for (const c of clusters) {
      applyClusterExag(c.lod1Mesh, exag);
      applyClusterExag(c.lod2Mesh, exag);
    }
  }

  function setOpeningProgress(progress) {
    if (progress < 0.99) {
      uniforms.uDetailReveal.value = 0;
      revealActive = true;
    }
  }

  function update(camera, saving, nightFactor, dt = 0.016) {
    uniforms.uNightFactor.value = Math.max(0, Math.min(1, nightFactor || 0));

    // Smooth non-popping settle animation once clusters start appearing
    let stillRevealing = false;
    if (revealActive && clusters.length > 0) {
      const next = Math.min(1.0, uniforms.uDetailReveal.value + Math.min(0.1, Math.max(0.016, dt)) * 2.4);
      uniforms.uDetailReveal.value = next;
      if (next < 1.0) stillRevealing = true;
      else if (buildComplete) revealActive = false;
    }

    projMat.multiplyMatrices(camera.projectionMatrix, camera.matrixWorldInverse);
    frustum.setFromProjectionMatrix(projMat);

    let anyLod1Shown = false;
    for (let i = 0; i < clusters.length; i++) {
      const c = clusters[i];
      const inView = frustum.intersectsSphere(c.bounds);
      const dist = c.bounds.distanceToPoint(camera.position);
      const near = (saving ? 250 : 390) + (c.level === 2 ? 45 : 0);
      const far = (saving ? 660 : 940) + (c.level > 0 ? 75 : 0);

      let nextLevel = 0;
      if (inView) {
        nextLevel = dist > far ? 0 : (dist < near ? 2 : 1);
      } else if (dist < 140) {
        // Keep close off-screen roof casters alive so shadows never clip into view
        nextLevel = 1;
      }

      if (nextLevel !== c.level) {
        c.level = nextLevel;
        if (c.lod1Mesh) c.lod1Mesh.visible = nextLevel >= 1;
        if (c.lod2Mesh) c.lod2Mesh.visible = nextLevel >= 2;
      }
      if (c.level >= 1) anyLod1Shown = true;
    }

    if (buildComplete && anyLod1Shown && !shadowRequested) {
      shadowRequested = true;
      requestShadowUpdate?.();
    }

    return stillRevealing;
  }

  function pickHit(raycaster) {
    if (uniforms.uDetailReveal.value < 0.05) return null;
    const targets = [];
    for (let i = 0; i < clusters.length; i++) {
      const c = clusters[i];
      if (c.lod1Mesh?.visible) targets.push(c.lod1Mesh);
      if (c.lod2Mesh?.visible) targets.push(c.lod2Mesh);
    }
    if (!targets.length) return null;

    const hits = raycaster.intersectObjects(targets, false);
    for (let i = 0; i < hits.length; i++) {
      const h = hits[i];
      const owners = h.object.userData.triOwners;
      if (!owners || h.faceIndex == null) continue;
      const bIdx = owners[h.faceIndex];
      if (bIdx === undefined || !visibleFlags[bIdx]) continue;
      const parentMesh = campusMeshes[bIdx];
      if (!parentMesh || !parentMesh.visible) continue;
      return { distance: h.distance, object: parentMesh, point: h.point };
    }
    return null;
  }

  function getStats() {
    let lod1Vis = 0, lod2Vis = 0, tris = 0;
    for (const c of clusters) {
      if (c.lod1Mesh?.visible) {
        lod1Vis++;
        tris += (c.lod1Mesh.geometry.index?.count || 0) / 3;
      }
      if (c.lod2Mesh?.visible) {
        lod2Vis++;
        tris += (c.lod2Mesh.geometry.index?.count || 0) / 3;
      }
    }
    return { clusters: clusters.length, lod1Vis, lod2Vis, tris: Math.round(tris), ready: buildComplete };
  }

  return {
    group,
    syncBuilding,
    flushState,
    setNightFactor,
    setExaggeration,
    setOpeningProgress,
    update,
    pickHit,
    getStats,
  };
}
