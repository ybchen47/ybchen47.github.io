import * as THREE from 'three';
import { stampBuildingFootprints, stampTreeRoots } from './aoField.js';

/**
 * Shared lightweight Ambient Occlusion & Contact Shadow controller.
 *
 * Owns a single RedFormat world-space DataTexture (1 MB at 1024^2, 256 KB in
 * power-saving mode) plus shared shader uniforms consumed by:
 *   - TerrainSurface (reuses existing contour shader)
 *   - Campus & Context buildings (reuses existing night-window shader)
 *   - Ground roads, footpaths, stairs & sports pitches (shared lightweight shader)
 *   - Detailed 3D landmarks & bridge piers/girders
 *
 * Zero extra draw calls, zero per-building shadow meshes, zero per-frame CPU work.
 */

const DAY_AO_TINT = new THREE.Color('#5a6d85');   // cool architectural slate-grey (linear RGB)
const NIGHT_AO_TINT = new THREE.Color('#2a374c'); // deep cool navy at night

export function createAmbientOcclusion({ aoData, heightTex, contourSource, terrainData, saving = false, initialEnabled = true }) {
  const { bytes, size, domain } = aoData;
  // Preserve the static campus+bridge+concavity+steps baseline so deferred
  // context buildings and toggleable vegetation compose cleanly without drift.
  const baseBytes = new Uint8Array(bytes);
  const liveBytes = new Uint8Array(bytes);
  let contextStamped = false;
  let treeSites = null;

  const aoTex = new THREE.DataTexture(liveBytes, size, size, THREE.RedFormat, THREE.UnsignedByteType);
  aoTex.magFilter = THREE.LinearFilter;
  aoTex.minFilter = THREE.LinearFilter;
  aoTex.wrapS = THREE.ClampToEdgeWrapping;
  aoTex.wrapT = THREE.ClampToEdgeWrapping;
  aoTex.generateMipmaps = false;
  aoTex.flipY = false;
  aoTex.needsUpdate = true;

  let enabled = Boolean(initialEnabled);
  let strengthMul = 1.0;
  let nightFactor = 0.0;
  let revealFactor = 1.0;
  let isSaving = Boolean(saving);

  const shared = {
    uAoTex: { value: aoTex },
    uAoOrigin: { value: new THREE.Vector2(domain.xMin, domain.zMin) },
    uAoInvExtent: { value: new THREE.Vector2(1.0 / domain.width, 1.0 / domain.depth) },
    uAoStrength: { value: enabled ? 1.0 : 0.0 },
    uAoReveal: { value: 1.0 },
    uAoTint: { value: DAY_AO_TINT.clone() },
    uHeightTex: { value: heightTex },
    uHeightTexSize: { value: new THREE.Vector2(contourSource.cols, contourSource.rows) },
    uTerrainOrigin: { value: new THREE.Vector2(terrainData.xMin, terrainData.zMin) },
    uTerrainStep: { value: contourSource.step },
    uExaggeration: { value: 1.0 },
  };

  function syncStrength() {
    // Automatically soften AO at night as ambient light drops; gently lighter in power-saving mode.
    const nightScale = 1.0 - 0.60 * nightFactor;
    const saveScale = isSaving ? 0.90 : 1.0;
    shared.uAoStrength.value = enabled ? strengthMul * nightScale * saveScale : 0.0;
    shared.uAoReveal.value = enabled ? revealFactor : 0.0;
    shared.uAoTint.value.copy(DAY_AO_TINT).lerp(NIGHT_AO_TINT, nightFactor);
  }

  function rebuildLiveTexture() {
    liveBytes.set(baseBytes);
    if (treeSites?.length) {
      stampTreeRoots(liveBytes, size, domain, treeSites);
    }
    aoTex.needsUpdate = true;
  }

  function addContextBuildings(extraBuildings) {
    if (contextStamped || !extraBuildings?.length) return;
    contextStamped = true;
    stampBuildingFootprints(baseBytes, size, domain, extraBuildings, true, 0.66);
    rebuildLiveTexture();
  }

  function setTrees(sites) {
    treeSites = sites && sites.length ? sites : null;
    rebuildLiveTexture();
  }

  function setNightFactor(t) {
    nightFactor = Math.max(0, Math.min(1, t || 0));
    syncStrength();
  }

  function setExaggeration(exag) {
    shared.uExaggeration.value = exag;
  }

  function setOpeningReveal(f) {
    revealFactor = Math.max(0, Math.min(1, f));
    syncStrength();
  }

  function setPowerSaving(v) {
    isSaving = Boolean(v);
    syncStrength();
  }

  function setEnabled(v) {
    enabled = Boolean(v);
    syncStrength();
  }

  function setStrength(v) {
    strengthMul = Math.max(0, Math.min(2, Number(v) || 0));
    syncStrength();
  }

  // Patch a ground MeshBasicMaterial (roads, footpaths, stairs, rail, pitches)
  // to sample the shared world-space AO field. Composes cleanly with existing hooks (e.g. pavingUV).
  function patchGroundBasicMaterial(mat, cacheKey, { intensity = 0.72, extraCompile = null } = {}) {
    mat.customProgramCacheKey = () => cacheKey;
    mat.onBeforeCompile = (shader) => {
      extraCompile?.(shader);
      shader.uniforms.uAoTex = shared.uAoTex;
      shader.uniforms.uAoOrigin = shared.uAoOrigin;
      shader.uniforms.uAoInvExtent = shared.uAoInvExtent;
      shader.uniforms.uAoStrength = shared.uAoStrength;
      shader.uniforms.uAoReveal = shared.uAoReveal;
      shader.uniforms.uAoTint = shared.uAoTint;

      shader.vertexShader = shader.vertexShader
        .replace('#include <common>', '#include <common>\nvarying vec2 vAoXZ;')
        .replace('#include <begin_vertex>', '#include <begin_vertex>\nvAoXZ = position.xz;');

      shader.fragmentShader = shader.fragmentShader
        .replace(
          '#include <common>',
          `#include <common>
          varying vec2 vAoXZ;
          uniform sampler2D uAoTex;
          uniform vec2 uAoOrigin;
          uniform vec2 uAoInvExtent;
          uniform float uAoStrength;
          uniform float uAoReveal;
          uniform vec3 uAoTint;`
        )
        .replace(
          '#include <aomap_fragment>',
          `#include <aomap_fragment>
          {
            float aoEff = uAoStrength * uAoReveal;
            if (aoEff > 0.005) {
              vec2 aoUv = (vAoXZ - uAoOrigin) * uAoInvExtent;
              float aoVal = texture2D(uAoTex, clamp(aoUv, 0.001, 0.999)).r;
              float aoAmt = clamp(aoVal * ${intensity.toFixed(2)} * aoEff, 0.0, 0.52);
              reflectedLight.indirectDiffuse *= mix(vec3(1.0), uAoTint, aoAmt);
            }
          }`
        );
    };
  }

  // Patch the shared MeshStandardMaterial used for detailed landmarks (University Mall
  // paving, Beacon, New Asia Water Tower, Pavilion of Harmony, Main Entrance pylons).
  function patchLandmarkMaterial(mat, cacheKey = 'cuhk-landmark-ao-v1') {
    mat.customProgramCacheKey = () => cacheKey;
    mat.onBeforeCompile = (shader) => {
      Object.assign(shader.uniforms, {
        uAoTex: shared.uAoTex,
        uAoOrigin: shared.uAoOrigin,
        uAoInvExtent: shared.uAoInvExtent,
        uAoStrength: shared.uAoStrength,
        uAoReveal: shared.uAoReveal,
        uAoTint: shared.uAoTint,
        uHeightTex: shared.uHeightTex,
        uHeightTexSize: shared.uHeightTexSize,
        uTerrainOrigin: shared.uTerrainOrigin,
        uTerrainStep: shared.uTerrainStep,
        uExaggeration: shared.uExaggeration,
      });

      shader.vertexShader = shader.vertexShader
        .replace(
          '#include <common>',
          `#include <common>
          attribute float aLocalAo;
          varying vec3 vAoWorldPos;
          varying vec3 vAoNormal;
          varying float vLocalAo;`
        )
        .replace(
          '#include <begin_vertex>',
          `#include <begin_vertex>
          vAoWorldPos = (modelMatrix * vec4(transformed, 1.0)).xyz;
          vAoNormal = normalize(objectNormal);
          vLocalAo = aLocalAo;`
        );

      shader.fragmentShader = shader.fragmentShader
        .replace(
          '#include <common>',
          `#include <common>
          varying vec3 vAoWorldPos;
          varying vec3 vAoNormal;
          varying float vLocalAo;
          uniform sampler2D uAoTex;
          uniform vec2 uAoOrigin;
          uniform vec2 uAoInvExtent;
          uniform float uAoStrength;
          uniform float uAoReveal;
          uniform vec3 uAoTint;
          uniform sampler2D uHeightTex;
          uniform vec2 uHeightTexSize;
          uniform vec2 uTerrainOrigin;
          uniform float uTerrainStep;
          uniform float uExaggeration;`
        )
        .replace(
          '#include <aomap_fragment>',
          `#include <aomap_fragment>
          {
            float aoEff = uAoStrength * uAoReveal;
            if (aoEff > 0.005) {
              vec2 hUv = ((vAoWorldPos.xz - uTerrainOrigin) / uTerrainStep + 0.5) / uHeightTexSize;
              float gndY = texture2D(uHeightTex, clamp(hUv, 0.001, 0.999)).r * uExaggeration;
              float hAbove = max(0.0, vAoWorldPos.y - gndY);

              // Horizontal paving near ground receives full world-space contact shadows
              // from bordering campus buildings (e.g. University Mall plaza).
              float isGround = smoothstep(0.65, 0.90, vAoNormal.y) * (1.0 - smoothstep(0.8, 2.8, hAbove));
              vec2 aoUv = (vAoWorldPos.xz - uAoOrigin) * uAoInvExtent;
              float groundOcc = texture2D(uAoTex, clamp(aoUv, 0.001, 0.999)).r * isGround;

              // Vertical & architectural faces get terrain-hugging base gradient, soffit AO & baked crevice AO.
              float wallMask = 1.0 - smoothstep(0.35, 0.65, abs(vAoNormal.y));
              float baseOcc = (1.0 - smoothstep(0.0, 5.5, hAbove)) * 0.36 * wallMask;
              float soffitOcc = smoothstep(-0.15, -0.75, vAoNormal.y) * 0.42;
              float structOcc = max(baseOcc, max(soffitOcc, vLocalAo));
              float occ = max(groundOcc, structOcc);
              float indAmt = clamp(occ * 0.72 * aoEff, 0.0, 0.58);
              float dirAmt = clamp(occ * 0.34 * aoEff, 0.0, 0.30);
              reflectedLight.indirectDiffuse *= mix(vec3(1.0), uAoTint, indAmt);
              reflectedLight.directDiffuse *= mix(vec3(1.0), uAoTint, dirAmt);
            }
          }`
        );
    };
  }

  // Patch bridge concrete girder / pier MeshStandardMaterials (underside soffit + pier base contact).
  function patchBridgeConcreteMaterial(mat, cacheKey = 'cuhk-bridge-ao-v1') {
    mat.customProgramCacheKey = () => cacheKey;
    mat.onBeforeCompile = (shader) => {
      shader.uniforms.uAoStrength = shared.uAoStrength;
      shader.uniforms.uAoReveal = shared.uAoReveal;
      shader.uniforms.uAoTint = shared.uAoTint;
      shader.uniforms.uHeightTex = shared.uHeightTex;
      shader.uniforms.uHeightTexSize = shared.uHeightTexSize;
      shader.uniforms.uTerrainOrigin = shared.uTerrainOrigin;
      shader.uniforms.uTerrainStep = shared.uTerrainStep;
      shader.uniforms.uExaggeration = shared.uExaggeration;

      shader.vertexShader = shader.vertexShader
        .replace('#include <common>', '#include <common>\nvarying vec3 vBrPos;\nvarying vec3 vBrNorm;')
        .replace(
          '#include <begin_vertex>',
          '#include <begin_vertex>\nvBrPos = (modelMatrix * vec4(transformed, 1.0)).xyz;\nvBrNorm = normalize(objectNormal);'
        );

      shader.fragmentShader = shader.fragmentShader
        .replace(
          '#include <common>',
          `#include <common>
          varying vec3 vBrPos;
          varying vec3 vBrNorm;
          uniform float uAoStrength;
          uniform float uAoReveal;
          uniform vec3 uAoTint;
          uniform sampler2D uHeightTex;
          uniform vec2 uHeightTexSize;
          uniform vec2 uTerrainOrigin;
          uniform float uTerrainStep;
          uniform float uExaggeration;`
        )
        .replace(
          '#include <aomap_fragment>',
          `#include <aomap_fragment>
          {
            float aoEff = uAoStrength * uAoReveal;
            if (aoEff > 0.005) {
              vec2 hUv = ((vBrPos.xz - uTerrainOrigin) / uTerrainStep + 0.5) / uHeightTexSize;
              float gndY = texture2D(uHeightTex, clamp(hUv, 0.001, 0.999)).r * uExaggeration;
              float hAbove = max(0.0, vBrPos.y - gndY);
              float pierBase = (1.0 - smoothstep(0.0, 3.2, hAbove)) * (1.0 - smoothstep(0.35, 0.65, abs(vBrNorm.y))) * 0.42;
              float soffit = smoothstep(-0.15, -0.75, vBrNorm.y) * 0.44;
              float occ = max(pierBase, soffit);
              reflectedLight.indirectDiffuse *= mix(vec3(1.0), uAoTint, clamp(occ * 0.72 * aoEff, 0.0, 0.54));
              reflectedLight.directDiffuse *= mix(vec3(1.0), uAoTint, clamp(occ * 0.32 * aoEff, 0.0, 0.26));
            }
          }`
        );
    };
  }

  syncStrength();

  return {
    shared,
    aoTex,
    size,
    addContextBuildings,
    setTrees,
    setNightFactor,
    setExaggeration,
    setOpeningReveal,
    setPowerSaving,
    setEnabled,
    setStrength,
    patchGroundBasicMaterial,
    patchLandmarkMaterial,
    patchBridgeConcreteMaterial,
    isEnabled: () => enabled,
    getStats: () => ({
      enabled,
      texSize: `${size}x${size}`,
      vramKB: Math.round((size * size) / 1024),
      strength: +shared.uAoStrength.value.toFixed(3),
      contextStamped,
      treesStamped: Boolean(treeSites?.length),
    }),
  };
}
