// Three.js renderer & LOD controller for CUHK hillside building terraces,
// stepped platforms, and downhill road retaining walls.
// Consumes precomputed off-thread Worker buffers (with identical fallback via
// retainingWalls.js), rendering the entire campus in just 2 merged meshes
// (Macro high-cliff tier + Detail moderate/parapet tier) sharing 1 material & shader.

import * as THREE from 'three';
import { buildRetainingWallBuffers } from './retainingWalls.js';
import { isOverpassSpan } from './terrain.js';

function createStoneWallMaterial(uniforms, aoShared) {
  const mat = new THREE.MeshStandardMaterial({
    vertexColors: true,
    roughness: 0.88,
    metalness: 0.02,
  });
  const cacheKey = aoShared ? 'cuhk-retaining-ao-v1' : 'cuhk-retaining-v1';
  mat.customProgramCacheKey = () => cacheKey;
  mat.onBeforeCompile = (shader) => {
    shader.uniforms.uNightFactor = uniforms.uNightFactor;
    shader.uniforms.uWallReveal = uniforms.uWallReveal;
    if (aoShared) {
      shader.uniforms.uAoStrength = aoShared.uAoStrength;
      shader.uniforms.uAoReveal = aoShared.uAoReveal;
      shader.uniforms.uAoTint = aoShared.uAoTint;
      shader.uniforms.uAoTex = aoShared.uAoTex;
      shader.uniforms.uAoOrigin = aoShared.uAoOrigin;
      shader.uniforms.uAoInvExtent = aoShared.uAoInvExtent;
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
        uniform float uWallReveal;
        varying float vWallLocalAo;
        varying vec3 vRetWorldPos;
        varying vec3 vRetNormal;`
      )
      .replace(
        '#include <begin_vertex>',
        `#include <begin_vertex>
        vWallLocalAo = aLocalAo;
        vRetNormal = normalize(objectNormal);
        if (uWallReveal < 0.999) {
          transformed.y -= (1.0 - uWallReveal) * 4.0;
        }
        vRetWorldPos = (modelMatrix * vec4(transformed, 1.0)).xyz;`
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
        uniform sampler2D uAoTex;
        uniform vec2 uAoOrigin;
        uniform vec2 uAoInvExtent;
        uniform sampler2D uHeightTex;
        uniform vec2 uHeightTexSize;
        uniform vec2 uTerrainOrigin;
        uniform float uTerrainStep;
        uniform float uExaggeration;` : ''}
        varying float vWallLocalAo;
        varying vec3 vRetWorldPos;
        varying vec3 vRetNormal;

        float retHash(vec2 p) {
          return fract(sin(dot(p, vec2(127.1, 311.7))) * 43758.5453123);
        }`
      )
      .replace(
        '#include <color_fragment>',
        `#include <color_fragment>
        {
          float camDistR = distance(cameraPosition, vRetWorldPos);
          float wallM = 1.0 - smoothstep(0.35, 0.65, abs(vRetNormal.y));
          float topM = smoothstep(0.55, 0.85, vRetNormal.y);
          float nearVis = 1.0 - smoothstep(260.0, 620.0, camDistR);

          if (wallM > 0.05 && nearVis > 0.01) {
            // Subtle architectural concrete/stone expansion joints (vertical every 5.8m, horizontal every 2.0m)
            vec2 hNorm = normalize(vRetNormal.xz + vec2(1e-5, 0.0));
            vec2 wallTan = vec2(-hNorm.y, hNorm.x);
            float uCoord = dot(vRetWorldPos.xz, wallTan);
            float uBay = uCoord / 5.8;
            float yCourse = vRetWorldPos.y / 2.0;

            float fwU = fwidth(uBay);
            float fwY = fwidth(yCourse);
            float aaU = 1.0 - smoothstep(0.18, 0.65, fwU);
            float aaY = 1.0 - smoothstep(0.18, 0.65, fwY);

            float fu = abs(fract(uBay) - 0.5);
            float fy = abs(fract(yCourse) - 0.5);
            float vJoint = smoothstep(0.465, 0.495, fu) * aaU;
            float hJoint = smoothstep(0.455, 0.492, fy) * aaY;

            // Gentle per-panel warm-cool stone variation (+/- 3.5%)
            vec2 panelId = vec2(floor(uBay), floor(yCourse * 0.5));
            float pTone = (retHash(panelId) - 0.5) * 0.065;

            diffuseColor.rgb *= (1.0 + pTone * nearVis);
            float seam = max(vJoint * 0.14, hJoint * 0.08) * nearVis * wallM;
            diffuseColor.rgb *= (1.0 - seam);
          }

          // Top coping & deck subtly brighter than wall face for clean architectural separation
          if (topM > 0.05) {
            diffuseColor.rgb *= 1.03;
          }

          // Night dimming keeps stone terraces harmonious without bright glare
          diffuseColor.rgb *= mix(1.0, 0.74, uNightFactor * 0.65);
        }`
      )
      .replace(
        '#include <aomap_fragment>',
        `#include <aomap_fragment>
        ${aoShared ? `{
          float aoEff = uAoStrength * uAoReveal;
          if (aoEff > 0.005) {
            vec2 hUv = ((vRetWorldPos.xz - uTerrainOrigin) / uTerrainStep + 0.5) / uHeightTexSize;
            float gndY = texture2D(uHeightTex, clamp(hUv, 0.001, 0.999)).r * uExaggeration;
            float hAbove = max(0.0, vRetWorldPos.y - gndY);
            float wallMaskAo = 1.0 - smoothstep(0.35, 0.65, abs(vRetNormal.y));
            // Darker near ground toe, brightening smoothly upward toward top coping
            float toeAo = (1.0 - smoothstep(0.0, 3.8, hAbove)) * 0.40 * wallMaskAo;
            vec2 aoUv = (vRetWorldPos.xz - uAoOrigin) * uAoInvExtent;
            float fieldAo = texture2D(uAoTex, clamp(aoUv, 0.001, 0.999)).r * 0.55;
            float occ = max(max(toeAo, vWallLocalAo), fieldAo * (1.0 - 0.4 * wallMaskAo));
            reflectedLight.indirectDiffuse *= mix(vec3(1.0), uAoTint, clamp(occ * 0.76 * aoEff, 0.0, 0.58));
            reflectedLight.directDiffuse *= mix(vec3(1.0), uAoTint, clamp(occ * 0.34 * aoEff, 0.0, 0.28));
          }
        }` : ''}`
      );
  };
  return mat;
}

function wrapRetainingMesh(buf, mat, name, castShadow) {
  if (!buf || !buf.indices?.length) return null;
  const geom = new THREE.BufferGeometry();
  geom.setAttribute('position', new THREE.BufferAttribute(buf.positions, 3));
  geom.setAttribute('normal', new THREE.BufferAttribute(buf.normals, 3));
  geom.setAttribute('color', new THREE.BufferAttribute(buf.colors, 3));
  geom.setAttribute('aLocalAo', new THREE.BufferAttribute(buf.localAo, 1));
  geom.setIndex(new THREE.BufferAttribute(buf.indices, 1));
  geom.computeBoundingSphere();

  const mesh = new THREE.Mesh(geom, mat);
  mesh.name = name;
  mesh.castShadow = castShadow;
  mesh.receiveShadow = true;
  mesh.matrixAutoUpdate = false;
  mesh.userData.exagMeta = {
    yRef: buf.yRef,
    yOff: buf.yOff,
    owner: buf.owner,
    mix: buf.mix,
  };
  return mesh;
}

export function buildTerraces({ featuresData, sampler, bldgs, prebuilt = null, ao = null }) {
  const group = new THREE.Group();
  group.name = 'TerracesAndRetainingWalls';
  group.matrixAutoUpdate = false;

  const campusBuildings = (featuresData.buildings || []).filter((b) => b.campus);
  const data = prebuilt || buildRetainingWallBuffers({
    roadsData: featuresData.roads,
    campusBuildings,
    campusOutline: featuresData.campusOutline,
    sampleRaw: sampler.sampleRaw,
    isOverpassSpan,
  });

  // Map worker building index -> live building site for exact exaggeration tracking
  const bldgSites = campusBuildings.map((b) => bldgs.campusById.get(b.id)?.userData.site || null);

  const uniforms = {
    uNightFactor: { value: 0.0 },
    uWallReveal: { value: 1.0 },
  };
  const sharedMat = createStoneWallMaterial(uniforms, ao?.shared || null);

  const macroMesh = wrapRetainingMesh(data.macro, sharedMat, 'RetainingWalls_Macro', true);
  const detailMesh = wrapRetainingMesh(data.detail, sharedMat, 'RetainingWalls_Detail', true);
  if (macroMesh) group.add(macroMesh);
  if (detailMesh) group.add(detailMesh);

  let detailVisible = true;

  function updateMeshExag(mesh, exag) {
    if (!mesh) return;
    const pos = mesh.geometry.attributes.position;
    const { yRef, yOff, owner, mix } = mesh.userData.exagMeta;
    const count = pos.count;
    // Cache per-building vertical lift delta for this exaggeration factor
    const bldgDy = new Float32Array(bldgSites.length);
    for (let i = 0; i < bldgSites.length; i++) {
      const site = bldgSites[i];
      bldgDy[i] = site ? (bldgs.liftOf(site, exag) - bldgs.liftOf(site, 1)) : 0;
    }

    for (let i = 0; i < count; i++) {
      const own = owner[i];
      let y;
      if (own < 0) {
        // Road retaining wall vertex: top tracks road deck, toe tracks exaggerated slope
        y = yRef[i] * exag + yOff[i];
      } else {
        const m = mix[i];
        if (m >= 0.99) {
          // Building terrace top / coping / parapet: locked rigidly to building vertical lift
          y = yRef[i] + bldgDy[own] + yOff[i];
        } else if (m <= 0.01) {
          // Building wall toe: buried below exaggerated downhill slope
          y = yRef[i] * exag + yOff[i];
        } else {
          // Mid-slope stepped bench: smoothly interpolated between exaggerated toe and platform
          const topY = yOff[i] + bldgDy[own];
          const toeY = yRef[i] * exag;
          y = Math.min(topY - 0.35, toeY + (topY - toeY) * m);
        }
      }
      pos.setY(i, y);
    }
    pos.needsUpdate = true;
    mesh.geometry.computeVertexNormals();
    mesh.geometry.computeBoundingSphere();
  }

  function setExaggeration(exag) {
    updateMeshExag(macroMesh, exag);
    updateMeshExag(detailMesh, exag);
  }

  function setNightFactor(t) {
    uniforms.uNightFactor.value = Math.max(0, Math.min(1, t || 0));
  }

  function setOpeningProgress(progress) {
    const rev = THREE.MathUtils.smoothstep(progress, 0.35, 0.85);
    uniforms.uWallReveal.value = rev;
    group.visible = rev > 0.005;
  }

  // Far overview hides fine moderate walls & parapets, keeping high-impact cliff terraces visible.
  function update(cameraDist, saving) {
    if (!detailMesh) return;
    const cutoff = (saving ? 660 : 940) + (detailVisible ? 60 : 0);
    const next = cameraDist <= cutoff;
    if (next !== detailVisible) {
      detailVisible = next;
      detailMesh.visible = next;
    }
  }

  function getStats() {
    const macroT = macroMesh ? macroMesh.geometry.index.count / 3 : 0;
    const detailT = detailMesh && detailMesh.visible ? detailMesh.geometry.index.count / 3 : 0;
    return {
      ...(data.stats || {}),
      macroTris: Math.round(macroT),
      detailTris: Math.round(detailT),
      calls: (macroMesh?.visible ? 1 : 0) + (detailMesh?.visible ? 1 : 0),
    };
  }

  return {
    group,
    setExaggeration,
    setNightFactor,
    setOpeningProgress,
    update,
    getStats,
  };
}
