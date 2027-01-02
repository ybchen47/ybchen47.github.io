import { trimYiaApproaches } from './yiaBridge.js';
import * as THREE from 'three';
import { densifyLine } from './surface.js';
import { harbourSurface } from './waterSurface.js';
import { hexToRgb01 } from './lighting.js';
import { computeTerrainSurface } from './terrainSurface.js';

/**
 * Exact O(1) height sampler matching Three.js PlaneGeometry triangulation.
 * Allows roads, curbs, dashed centerlines, bus routes, and 3D buses to hug
 * steep cross-slopes accurately at any exaggeration level.
 */
export function createTerrainSampler(terrainData) {
  const { cols, rows, step, xMin, zMin, heights, scale } = terrainData;

  function sampleRaw(x, z) {
    const fc = (x - xMin) / step;
    const fr = (z - zMin) / step;
    const c0 = Math.max(0, Math.min(cols - 2, Math.floor(fc)));
    const r0 = Math.max(0, Math.min(rows - 2, Math.floor(fr)));
    const u = Math.max(0, Math.min(1, fc - c0));
    const v = Math.max(0, Math.min(1, fr - r0));

    const h00 = heights[r0 * cols + c0] * scale;
    const h10 = heights[r0 * cols + (c0 + 1)] * scale;
    const h01 = heights[(r0 + 1) * cols + c0] * scale;
    const h11 = heights[(r0 + 1) * cols + (c0 + 1)] * scale;

    if (u + v <= 1.0) {
      return h00 + u * (h10 - h00) + v * (h01 - h00);
    }
    return h11 + (1.0 - u) * (h01 - h11) + (1.0 - v) * (h10 - h11);
  }

  return {
    grid: { xMin, zMin, step },
    sample: (x, z, exag = 1.0) => sampleRaw(x, z) * exag,
    sampleRaw,
  };
}

/**
 * Builds a HalfFloat RedFormat DataTexture of the original 10m elevation grid (in metres)
 * for GPU fragment-shader 4-tap bilinear bicubic contour evaluation (zero triangle kinks).
 */
function createBicubicHeightTexture(srcData, prebuiltHalf = null) {
  const { cols, rows, heights, scale } = srcData;
  let halfData = prebuiltHalf;
  if (!halfData) {
    halfData = new Uint16Array(cols * rows);
    for (let i = 0; i < heights.length; i++) {
      halfData[i] = THREE.DataUtils.toHalfFloat(heights[i] * scale);
    }
  }
  const tex = new THREE.DataTexture(halfData, cols, rows, THREE.RedFormat, THREE.HalfFloatType);
  tex.magFilter = THREE.LinearFilter;
  tex.minFilter = THREE.LinearFilter;
  tex.wrapS = THREE.ClampToEdgeWrapping;
  tex.wrapT = THREE.ClampToEdgeWrapping;
  tex.generateMipmaps = false;
  tex.flipY = false;
  tex.needsUpdate = true;
  return tex;
}

/**
 * Generates a compact, seamless tileable 128x128 RGBA mipmapped noise texture
 * (~85 KB VRAM including mipmaps) for distance-attenuated close-up terrain surface
 * nuance (meadow variation, matte foliage grain, limestone/rock speckle).
 */
function createTerrainNoiseTexture() {
  const N = 128;
  const data = new Uint8Array(N * N * 4);
  const hashP = (ix, iz, period, seed) => {
    const wx = ((ix % period) + period) % period;
    const wz = ((iz % period) + period) % period;
    let h = (Math.imul(wx, 374761393) + Math.imul(wz, 668265263) + Math.imul(seed, 1442695041)) | 0;
    h = Math.imul(h ^ (h >>> 13), 1274126177);
    return ((h ^ (h >>> 16)) >>> 0) / 4294967296;
  };
  const periodicNoise = (x, z, period, seed) => {
    const sx = (x / N) * period;
    const sz = (z / N) * period;
    const ix = Math.floor(sx), iz = Math.floor(sz);
    const fx = sx - ix, fz = sz - iz;
    const ux = fx * fx * (3 - 2 * fx);
    const uz = fz * fz * (3 - 2 * fz);
    const a = hashP(ix, iz, period, seed);
    const b = hashP(ix + 1, iz, period, seed);
    const c = hashP(ix, iz + 1, period, seed);
    const d = hashP(ix + 1, iz + 1, period, seed);
    return (a + (b - a) * ux) + ((c + (d - c) * ux) - (a + (b - a) * ux)) * uz;
  };

  for (let z = 0; z < N; z++) {
    for (let x = 0; x < N; x++) {
      const idx = (z * N + x) * 4;
      // R: smooth macro organic blotch (meadow / shrub patch modulation)
      const r = periodicNoise(x, z, 6, 1) * 0.62 + periodicNoise(x, z, 12, 2) * 0.38;
      // G: fine soft botanical / sand-table matte grain
      const g = periodicNoise(x, z, 18, 3) * 0.52 + periodicNoise(x, z, 36, 4) * 0.48;
      // B: crisp mineral / granite / architectural stone micro-grain
      const b = periodicNoise(x, z, 28, 5) * 0.45 + periodicNoise(x, z, 56, 6) * 0.55;
      // A: phase-offset secondary organic variation to break periodicity
      const a = periodicNoise(x, z, 10, 7) * 0.55 + periodicNoise(x, z, 24, 8) * 0.45;
      data[idx]     = Math.round(r * 255);
      data[idx + 1] = Math.round(g * 255);
      data[idx + 2] = Math.round(b * 255);
      data[idx + 3] = Math.round(a * 255);
    }
  }

  const tex = new THREE.DataTexture(data, N, N, THREE.RGBAFormat, THREE.UnsignedByteType);
  tex.wrapS = THREE.RepeatWrapping;
  tex.wrapT = THREE.RepeatWrapping;
  tex.minFilter = THREE.LinearMipmapLinearFilter;
  tex.magFilter = THREE.LinearFilter;
  tex.generateMipmaps = true;
  tex.anisotropy = 2;
  tex.needsUpdate = true;
  return tex;
}

/**
 * Builds the stylized architectural terrain diorama from Hong Kong 5m DTM data:
 * - Upsampled 5m smooth elevation-, slope-, aspect-, and transition-shaded terrain surface
 * - Mipmapped low-intensity distance-attenuated surface texture (uniform far, refined near)
 * - Scheme C 4-tap bicubic DataTexture contour lines with Nyquist anti-moiré & zoom adaptation
 * - Architectural geological plinth skirt walls along exposed edges
 * - Level Tolo Harbour surface above the graded seaward cells
 */
export function buildTerrain(terrainData, contourSourceData = null, prebuilt = null, water = null, surfaceCtx = null) {
  const { cols, rows, width, depth, xMin, zMin, heights, scale } = terrainData;
  const group = new THREE.Group();
  group.name = 'TerrainGroup';

  // 1. Main Terrain geometry (reuse Worker precomputed buffers when available)
  let geom, pos, count, baseY;
  if (prebuilt && prebuilt.positions && prebuilt.indices) {
    geom = new THREE.BufferGeometry();
    geom.setAttribute('position', new THREE.BufferAttribute(prebuilt.positions, 3));
    geom.setAttribute('normal', new THREE.BufferAttribute(prebuilt.normals, 3));
    geom.setAttribute('color', new THREE.BufferAttribute(prebuilt.colors, 3));
    if (prebuilt.surfaceInfo) {
      geom.setAttribute('aTerrainInfo', new THREE.Uint8BufferAttribute(prebuilt.surfaceInfo, 4, true));
    }
    geom.setIndex(new THREE.BufferAttribute(prebuilt.indices, 1));
    pos = geom.attributes.position;
    count = pos.count;
    geom.userData.openingBands = prebuilt.openingBands;
    baseY = prebuilt.baseY;
  } else {
    geom = new THREE.PlaneGeometry(width, depth, cols - 1, rows - 1);
    geom.rotateX(-Math.PI / 2);

    pos = geom.attributes.position;
    count = pos.count;
    baseY = new Float32Array(count);

    for (let i = 0; i < count; i++) {
      const h = heights[i] * scale;
      baseY[i] = h;
      pos.setY(i, h);
    }
    geom.computeVertexNormals();

    const { colors, surfaceInfo } = computeTerrainSurface({
      terrainData,
      baseY,
      normals: geom.attributes.normal.array,
      campusBuildings: surfaceCtx?.campusBuildings || null,
      roads: surfaceCtx?.roads || null,
      basins: surfaceCtx?.basins || null,
      isOverpassSpan,
    });
    geom.setAttribute('color', new THREE.BufferAttribute(colors, 3));
    geom.setAttribute('aTerrainInfo', new THREE.Uint8BufferAttribute(surfaceInfo, 4, true));
  }

  const texSrc = contourSourceData || terrainData;
  const heightTex = createBicubicHeightTexture(texSrc, prebuilt?.heightTexHalf || null);
  const noiseTex = createTerrainNoiseTexture();

  const contourUniforms = {
    uContourVisible: { value: 1.0 },
    uExaggeration: { value: 1.0 },
    uHeightTex: { value: heightTex },
    uHeightTexSize: { value: new THREE.Vector2(texSrc.cols, texSrc.rows) },
    uTerrainOrigin: { value: new THREE.Vector2(xMin, zMin) },
    uTerrainStep: { value: texSrc.step },
    uContourColor: { value: new THREE.Vector3(0.24, 0.28, 0.30) },
    uContourAlpha: { value: 1.0 },
    uNoiseTex: { value: noiseTex },
    uTerrainDetail: { value: 1.0 },
    uNightFactor: { value: 0.0 },
  };

  let aoShared = null;
  function attachAO(shared) {
    aoShared = shared;
  }

  const mat = new THREE.MeshStandardMaterial({
    vertexColors: true,
    roughness: 0.91,
    metalness: 0.02,
    flatShading: false,
  });

  // Inject distance-attenuated surface nuance, adaptive anti-moiré bicubic contours,
  // and lightweight world-space Ambient Occlusion & Contact Shadows (zero extra draw calls).
  mat.customProgramCacheKey = () => 'cuhk-terrain-surface-v2';
  mat.onBeforeCompile = (shader) => {
    shader.uniforms.uContourVisible = contourUniforms.uContourVisible;
    shader.uniforms.uExaggeration = contourUniforms.uExaggeration;
    shader.uniforms.uHeightTex = contourUniforms.uHeightTex;
    shader.uniforms.uHeightTexSize = contourUniforms.uHeightTexSize;
    shader.uniforms.uTerrainOrigin = contourUniforms.uTerrainOrigin;
    shader.uniforms.uTerrainStep = contourUniforms.uTerrainStep;
    shader.uniforms.uContourColor = contourUniforms.uContourColor;
    shader.uniforms.uContourAlpha = contourUniforms.uContourAlpha;
    shader.uniforms.uNoiseTex = contourUniforms.uNoiseTex;
    shader.uniforms.uTerrainDetail = contourUniforms.uTerrainDetail;
    shader.uniforms.uNightFactor = contourUniforms.uNightFactor;
    shader.uniforms.uAoTex = aoShared ? aoShared.uAoTex : { value: heightTex };
    shader.uniforms.uAoOrigin = aoShared ? aoShared.uAoOrigin : { value: new THREE.Vector2(xMin, zMin) };
    shader.uniforms.uAoInvExtent = aoShared ? aoShared.uAoInvExtent : { value: new THREE.Vector2(1 / width, 1 / depth) };
    shader.uniforms.uAoStrength = aoShared ? aoShared.uAoStrength : { value: 0.0 };
    shader.uniforms.uAoReveal = aoShared ? aoShared.uAoReveal : { value: 0.0 };
    shader.uniforms.uAoTint = aoShared ? aoShared.uAoTint : { value: new THREE.Color('#5a6d85') };

    shader.vertexShader = shader.vertexShader
      .replace(
        '#include <common>',
        `#include <common>
        attribute vec4 aTerrainInfo;
        varying float vRawElev;
        varying vec2 vTerrainXZ;
        varying vec3 vTerrainWorld;
        varying vec4 vTerrainInfo;`
      )
      .replace(
        '#include <begin_vertex>',
        `#include <begin_vertex>
        vRawElev = position.y;
        vTerrainXZ = vec2(position.x, position.z);
        vTerrainWorld = (modelMatrix * vec4(transformed, 1.0)).xyz;
        vTerrainInfo = aTerrainInfo;`
      );

    shader.fragmentShader = shader.fragmentShader
      .replace(
        '#include <common>',
        `#include <common>
        varying float vRawElev;
        varying vec2 vTerrainXZ;
        varying vec3 vTerrainWorld;
        varying vec4 vTerrainInfo;
        uniform float uContourVisible;
        uniform float uExaggeration;
        uniform sampler2D uHeightTex;
        uniform vec2 uHeightTexSize;
        uniform vec2 uTerrainOrigin;
        uniform float uTerrainStep;
        uniform vec3 uContourColor;
        uniform float uContourAlpha;
        uniform sampler2D uNoiseTex;
        uniform float uTerrainDetail;
        uniform float uNightFactor;
        uniform sampler2D uAoTex;
        uniform vec2 uAoOrigin;
        uniform vec2 uAoInvExtent;
        uniform float uAoStrength;
        uniform float uAoReveal;
        uniform vec3 uAoTint;

        // GPU Gems 2: 4 bilinear texture taps for smooth C2 bicubic B-spline elevation
        float sampleBicubicHeight(vec2 worldXZ) {
          vec2 tc = (worldXZ - uTerrainOrigin) / uTerrainStep;
          vec2 f = fract(tc);
          vec2 f2 = f * f;
          vec2 f3 = f2 * f;

          vec2 w0 = (1.0 / 6.0) * (-f3 + 3.0 * f2 - 3.0 * f + 1.0);
          vec2 w1 = (1.0 / 6.0) * (3.0 * f3 - 6.0 * f2 + 4.0);
          vec2 w2 = (1.0 / 6.0) * (-3.0 * f3 + 3.0 * f2 + 3.0 * f + 1.0);
          vec2 w3 = (1.0 / 6.0) * f3;

          vec2 g0 = w0 + w1;
          vec2 g1 = w2 + w3;
          vec2 h0 = (w1 / max(g0, vec2(1e-5))) - 1.0;
          vec2 h1 = (w3 / max(g1, vec2(1e-5))) + 1.0;

          vec2 base = floor(tc) + 0.5;
          vec2 invSize = 1.0 / uHeightTexSize;
          vec2 uv0 = (base + h0) * invSize;
          vec2 uv1 = (base + h1) * invSize;

          float s00 = texture2D(uHeightTex, vec2(uv0.x, uv0.y)).r;
          float s10 = texture2D(uHeightTex, vec2(uv1.x, uv0.y)).r;
          float s01 = texture2D(uHeightTex, vec2(uv0.x, uv1.y)).r;
          float s11 = texture2D(uHeightTex, vec2(uv1.x, uv1.y)).r;

          return mix(mix(s11, s01, g0.x), mix(s10, s00, g0.x), g0.y);
        }`
      )
      .replace(
        '#include <color_fragment>',
        `#include <color_fragment>
        {
          float elevRaw = vRawElev / max(0.01, uExaggeration);
          float landM = smoothstep(0.25, 1.25, elevRaw);
          if (landM > 0.005 && uTerrainDetail > 0.01) {
            float camDistT = length(cameraPosition - vTerrainWorld);
            float nightSoft = 1.0 - 0.55 * uNightFactor;
            float midFade = (1.0 - smoothstep(520.0, 1480.0, camDistT)) * landM * uTerrainDetail * nightSoft;
            float nearFade = (1.0 - smoothstep(130.0, 520.0, camDistT)) * landM * uTerrainDetail * nightSoft;

            if (midFade > 0.005) {
              // Dual non-commensurate rotated UV sampling eliminates any visible tiling
              vec4 nA = texture2D(uNoiseTex, vTerrainXZ * 0.0112);
              vec2 rotXZ = vec2(vTerrainXZ.x * 0.80 - vTerrainXZ.y * 0.60, vTerrainXZ.x * 0.60 + vTerrainXZ.y * 0.80);
              vec4 nB = texture2D(uNoiseTex, rotXZ * 0.043);

              float apronM = vTerrainInfo.r;
              float rockM = vTerrainInfo.b;

              // Subtle mid-range organic botanical hue/tone drift (suppressed on building aprons)
              float patchV = ((nA.r * 0.62 + nB.a * 0.38) - 0.5) * 2.0;
              vec3 warmCool = mix(vec3(0.968, 0.992, 1.005), vec3(1.028, 1.012, 0.978), clamp(patchV * 0.5 + 0.5, 0.0, 1.0));
              diffuseColor.rgb = mix(diffuseColor.rgb, diffuseColor.rgb * warmCool, midFade * (1.0 - apronM * 0.78) * 0.75);

              // Fine close-up architectural diorama matte grain (fades completely in far overview)
              if (nearFade > 0.005) {
                float grassGrain = (nB.g - 0.5) * 0.068;
                float rockGrain  = (nB.b - 0.5) * 0.095;
                float apronGrain = (nB.b - 0.5) * 0.032;
                float micro = mix(mix(grassGrain, rockGrain, rockM), apronGrain, apronM);
                diffuseColor.rgb *= (1.0 + micro * nearFade);
              }
            }
          }
        }`
      )
      .replace(
        '#include <roughnessmap_fragment>',
        `#include <roughnessmap_fragment>
        roughnessFactor = clamp(mix(mix(0.93, 0.88, vTerrainInfo.b), 0.83, vTerrainInfo.r), 0.78, 0.96);`
      )
      .replace(
        '#include <aomap_fragment>',
        `#include <aomap_fragment>
        {
          float aoEff = uAoStrength * uAoReveal;
          if (aoEff > 0.005) {
            float meshElevAo = vRawElev / max(0.01, uExaggeration);
            float landMask = smoothstep(0.15, 0.85, meshElevAo);
            vec2 aoUv = (vTerrainXZ - uAoOrigin) * uAoInvExtent;
            float occ = texture2D(uAoTex, clamp(aoUv, 0.001, 0.999)).r * landMask;
            reflectedLight.indirectDiffuse *= mix(vec3(1.0), uAoTint, clamp(occ * 0.78 * aoEff, 0.0, 0.62));
            reflectedLight.directDiffuse *= mix(vec3(1.0), uAoTint, clamp(occ * 0.36 * aoEff, 0.0, 0.32));
          }
        }`
      )
      .replace(
        '#include <dithering_fragment>',
        `float meshElev = vRawElev / max(0.01, uExaggeration);
        if (uContourVisible > 0.5 && meshElev > 1.2) {
          float trueElev = sampleBicubicHeight(vTerrainXZ);
          if (trueElev > 1.2) {
            float camDistC = length(cameraPosition - vTerrainWorld);
            float minorStep = 10.0;
            float majorStep = 50.0;

            float fwMinor = max(fwidth(trueElev / minorStep), 0.0005);
            float fwMajor = max(fwidth(trueElev / majorStep), 0.0005);

            // Nyquist anti-moiré suppression on steep cliffs and far overviews
            float nyqMinor = 1.0 - smoothstep(0.16, 0.38, fwMinor);
            float nyqMajor = 1.0 - smoothstep(0.18, 0.44, fwMajor);

            // Zoom-adaptive line width: delicate drafting hairlines up close, crisp at mid-range
            float closeFactor = smoothstep(140.0, 420.0, camDistC);
            float wMinor = mix(1.05, 1.26, closeFactor);
            float wMajor = mix(1.24, 1.46, closeFactor);

            float fMinor = abs(fract(trueElev / minorStep - 0.5) - 0.5) / fwMinor;
            float lineMinor = (1.0 - smoothstep(0.0, wMinor, fMinor)) * nyqMinor;

            float fMajor = abs(fract(trueElev / majorStep - 0.5) - 0.5) / fwMajor;
            float lineMajor = (1.0 - smoothstep(0.0, wMajor, fMajor)) * nyqMajor;

            // Adaptive opacity: softer close-up, clean mid-range, minor lines fade smoothly afar
            float closeSoften = mix(0.56, 1.0, closeFactor);
            float farFadeMinor = 1.0 - smoothstep(1050.0, 2100.0, camDistC);
            float farFadeMajor = 1.0 - smoothstep(2300.0, 4400.0, camDistC);
            float apronAtten = 1.0 - 0.55 * vTerrainInfo.r;

            float alphaMinor = lineMinor * 0.115 * closeSoften * farFadeMinor * apronAtten;
            float alphaMajor = lineMajor * 0.245 * mix(0.68, 1.0, closeFactor) * farFadeMajor * (1.0 - 0.32 * vTerrainInfo.r);
            float alpha = max(alphaMinor, alphaMajor) * uContourAlpha;
            gl_FragColor.rgb = mix(gl_FragColor.rgb, uContourColor, alpha);
          }
        }
        #include <dithering_fragment>`
      );
  };

  const terrainMesh = new THREE.Mesh(geom, mat);
  terrainMesh.receiveShadow = true;
  terrainMesh.castShadow = false;
  terrainMesh.name = 'TerrainSurface';
  group.add(terrainMesh);
  if (water && terrainData.coast) group.add(harbourSurface(water, terrainData));

  // 2. Architectural Diorama Plinth Skirt
  const skirtBottom = -34.0;
  const skirtMesh = buildSkirtMesh(cols, rows, pos, skirtBottom);
  group.add(skirtMesh);

  // Clean recessed dark exhibition base tray below the skirt
  const basePlateGeo = new THREE.BoxGeometry(width + 18, 12, depth + 18);
  const basePlateMat = new THREE.MeshStandardMaterial({
    color: '#343c46',
    roughness: 0.85,
    metalness: 0.08,
  });
  const basePlate = new THREE.Mesh(basePlateGeo, basePlateMat);
  basePlate.position.y = skirtBottom - 6.0;
  basePlate.receiveShadow = true;
  group.add(basePlate);

  // Update exaggeration dynamically (scales terrain Y smoothly)
  function setExaggeration(exag) {
    contourUniforms.uExaggeration.value = exag;
    for (let i = 0; i < count; i++) {
      pos.setY(i, baseY[i] * exag);
    }
    pos.needsUpdate = true;
    geom.computeVertexNormals();
    geom.computeBoundingSphere();
    updateSkirtHeights(skirtMesh, cols, rows, pos);
  }

  function setContoursVisible(visible) {
    contourUniforms.uContourVisible.value = visible ? 1.0 : 0.0;
  }

  function setPlinthVisible(visible) {
    skirtMesh.visible = Boolean(visible);
    basePlate.visible = Boolean(visible);
  }

  const daySkirtCol = new THREE.Color('#c9d0d6');
  const nightSkirtCol = new THREE.Color('#2c3748');
  const dayBaseCol = new THREE.Color('#343c46');
  const nightBaseCol = new THREE.Color('#131a26');

  function setLighting(state) {
    if (!state) return;
    water?.setLighting(state);
    if (state.isClassic) {
      contourUniforms.uContourColor.value.set(0.24, 0.28, 0.30);
      contourUniforms.uContourAlpha.value = 1.0;
    } else {
      const [cr, cg, cb] = hexToRgb01(state.contourColor);
      contourUniforms.uContourColor.value.set(cr, cg, cb);
      contourUniforms.uContourAlpha.value = state.contourAlpha ?? 1.0;
    }
    const nf = state.nightFactor || 0;
    contourUniforms.uNightFactor.value = nf;
    skirtMesh.material.color.copy(daySkirtCol).lerp(nightSkirtCol, nf);
    basePlateMat.color.copy(dayBaseCol).lerp(nightBaseCol, nf);
  }

  function setPowerSaving(saving) {
    contourUniforms.uTerrainDetail.value = saving ? 0.55 : 1.0;
  }

  return {
    group,
    terrainMesh,
    heightTex,
    contourSource: texSrc,
    attachAO,
    vertexCount: count,
    setExaggeration,
    setContoursVisible,
    setPlinthVisible,
    setLighting,
    setPowerSaving,
  };
}

function buildSkirtMesh(cols, rows, terrainPos, bottomY) {
  const vertices = [];
  const edgeIndices = [];

  // North edge (row 0, col 0 -> cols-1)
  for (let c = 0; c < cols - 1; c++) {
    edgeIndices.push([c, c + 1]);
  }
  // East edge (col cols-1, row 0 -> rows-1)
  for (let r = 0; r < rows - 1; r++) {
    edgeIndices.push([r * cols + (cols - 1), (r + 1) * cols + (cols - 1)]);
  }
  // South edge (row rows-1, col cols-1 -> 0)
  for (let c = cols - 1; c > 0; c--) {
    edgeIndices.push([(rows - 1) * cols + c, (rows - 1) * cols + (c - 1)]);
  }
  // West edge (col 0, row rows-1 -> 0)
  for (let r = rows - 1; r > 0; r--) {
    edgeIndices.push([r * cols, (r - 1) * cols]);
  }

  for (const [i0, i1] of edgeIndices) {
    const x0 = terrainPos.getX(i0), y0 = terrainPos.getY(i0), z0 = terrainPos.getZ(i0);
    const x1 = terrainPos.getX(i1), y1 = terrainPos.getY(i1), z1 = terrainPos.getZ(i1);
    // Outward-facing quad (2 triangles)
    vertices.push(
      x0, y0, z0,
      x1, y1, z1,
      x0, bottomY, z0,
      x1, y1, z1,
      x1, bottomY, z1,
      x0, bottomY, z0
    );
  }

  const skirtGeo = new THREE.BufferGeometry();
  skirtGeo.setAttribute('position', new THREE.Float32BufferAttribute(vertices, 3));
  skirtGeo.computeVertexNormals();
  skirtGeo.userData = { edgeIndices, bottomY };

  const skirtMat = new THREE.MeshStandardMaterial({
    color: '#c9d0d6',
    roughness: 0.92,
    metalness: 0.02,
    side: THREE.DoubleSide,
  });
  return new THREE.Mesh(skirtGeo, skirtMat);
}

function updateSkirtHeights(skirtMesh, cols, rows, terrainPos) {
  const { edgeIndices } = skirtMesh.geometry.userData;
  const pos = skirtMesh.geometry.attributes.position;
  let ptr = 0;
  for (const [i0, i1] of edgeIndices) {
    const y0 = terrainPos.getY(i0);
    const y1 = terrainPos.getY(i1);
    // Vertices 0, 1, 3 are the top vertices of each quad
    pos.setY(ptr + 0, y0);
    pos.setY(ptr + 1, y1);
    pos.setY(ptr + 3, y1);
    ptr += 6;
  }
  pos.needsUpdate = true;
}

/**
 * Identify elevated CUHK overpass bridges crossing East Rail (& Tolo Highway):
 *  - 'east': Campus Circuit East ↔ Science Park / Marine Science Lab vehicular & pedestrian viaduct
 *  - 'yia' : Yasumoto / Lee Shau Kee Architecture ↔ East Rail service road & adjacent footbridge
 */
export function isOverpassSpan(tier, line) {
  if (!line || line.length < 2) return false;
  const a = line[0];
  const b = line[line.length - 1];
  const near = (p, tx, tz, tol = 6.0) => Math.hypot(p[0] - tx, p[1] - tz) <= tol;
  const ends = (x1, z1, x2, z2) =>
    (near(a, x1, z1) && near(b, x2, z2)) || (near(b, x1, z1) && near(a, x2, z2));
  if (tier === 'campus') {
    if (ends(610.9, -6.2, 724.9, -22.1)) return 'east';
  }
  if (tier === 'service') {
    if (ends(449.1, 415.9, 494.7, 517.8)) return 'yia';
  }
  if (tier === 'footpath') {
    if (ends(611.3, -1.1, 728.0, -19.1)) return 'east';
    if (ends(492.9, 502.0, 460.9, 426.3)) return 'yia';
  }
  return false;
}

// The packaged grid has a 10 m pitch. On a switchback a single sample can
// fall on a retaining wall instead of the carriageway. Blend only the road
// corridor towards its local centre-line profile using a physical metric radius
// (16 m converted via step), on a separate display grid.
export function gradeRoadCorridors(data, roads, radiusMeters = 16.0, maxDeltaM = 4.0) {
  const { cols, rows, xMin, zMin, step, scale } = data;
  // 1. Remove the aerial LiDAR bridge-deck hump baked into the 10m DTM over East Rail
  //    & Tolo Highway (x in [638, 704], z in [-35, +15]) so trains & highway run flat beneath.
  const heights = Float32Array.from(data.heights);
  const rNorth = Math.max(0, Math.min(rows - 1, Math.round((-40 - zMin) / step)));
  const rSouth = Math.max(0, Math.min(rows - 1, Math.round((20 - zMin) / step)));
  const cMin = Math.max(0, Math.round((638 - xMin) / step));
  const cMax = Math.min(cols - 1, Math.round((704 - xMin) / step));
  if (rSouth > rNorth) {
    for (let c = cMin; c <= cMax; c++) {
      const hN = heights[rNorth * cols + c];
      const hS = heights[rSouth * cols + c];
      for (let r = rNorth + 1; r < rSouth; r++) {
        const t = (r - rNorth) / (rSouth - rNorth);
        const interp = hN + (hS - hN) * t;
        const idx = r * cols + c;
        if (heights[idx] > interp) heights[idx] = interp;
      }
    }
  }
  // 2. Remove the aerial LiDAR bridge-deck hump over the East Rail cutting beneath the
  //    YIA / Lee Shau Kee Architecture overpass (rail midline (503,436) -> (444,491)).
  {
    const rawSampler = createTerrainSampler({ ...data, heights });
    const ax = 503.0, az = 436.0, bx = 444.0, bz = 491.0;
    const vx = bx - ax, vz = bz - az;
    const len = Math.hypot(vx, vz);
    const ux = vx / len, uz = vz / len;
    const nx = -uz, nz = ux;
    const hA = rawSampler.sampleRaw(ax, az) / scale;
    const hB = rawSampler.sampleRaw(bx, bz) / scale;
    const r0 = Math.max(0, Math.floor((425 - zMin) / step));
    const r1 = Math.min(rows - 1, Math.ceil((505 - zMin) / step));
    const c0 = Math.max(0, Math.floor((435 - xMin) / step));
    const c1 = Math.min(cols - 1, Math.ceil((515 - xMin) / step));
    for (let r = r0; r <= r1; r++) {
      const z = zMin + r * step;
      for (let c = c0; c <= c1; c++) {
        const x = xMin + c * step;
        const dx = x - ax, dz = z - az;
        const s = dx * ux + dz * uz;
        const d = dx * nx + dz * nz;
        if (s > 0 && s < len && Math.abs(d) <= 8.5) {
          const interp = hA + (hB - hA) * (s / len);
          const idx = r * cols + c;
          if (heights[idx] > interp) heights[idx] = interp;
        }
      }
    }
  }
  const cleanedData = { ...data, heights };
  const { sampleRaw } = createTerrainSampler(cleanedData);
  const radiusCells = radiusMeters / step;
  const radiusSq = radiusCells * radiusCells;
  const sums = new Float64Array(heights.length);
  const weights = new Float64Array(heights.length);
  const influence = new Float32Array(heights.length);
  for (const tier of ['campus', 'highway', 'rail']) {
    for (const rawLine of roads[tier] || []) {
      if (isOverpassSpan(tier, rawLine)) continue;
      const line = densifyLine(rawLine, 5.0);
      for (const [x, z] of line) {
        const cx = (x - xMin) / step, cz = (z - zMin) / step;
        const h = sampleRaw(x, z) / scale;
        for (let r = Math.max(0, Math.ceil(cz - radiusCells)); r <= Math.min(rows - 1, cz + radiusCells); r++) {
          for (let c = Math.max(0, Math.ceil(cx - radiusCells)); c <= Math.min(cols - 1, cx + radiusCells); c++) {
            const d2 = (c - cx) ** 2 + (r - cz) ** 2;
            if (d2 >= radiusSq) continue;
            const w = 1 - d2 / radiusSq;
            const i = r * cols + c;
            sums[i] += h * w;
            weights[i] += w;
            influence[i] = Math.max(influence[i], w);
          }
        }
      }
    }
  }
  const maxDeltaUnits = maxDeltaM / scale;
  const display = new Float32Array(heights.length);
  for (let i = 0; i < heights.length; i++) {
    const h = heights[i];
    if (!weights[i] || h <= 0) {
      display[i] = h;
      continue;
    }
    const delta = (sums[i] / weights[i] - h) * influence[i];
    display[i] = Math.max(0, h + THREE.MathUtils.clamp(delta, -maxDeltaUnits, maxDeltaUnits));
  }
  return { ...data, heights: display };
}

/**
 * Runtime terrain upsampling (default 2x: 10m -> 5m) using monotone-clamped
 * 2D separable bicubic Catmull-Rom interpolation.
 * - Interpolating: original grid nodes keep their EXACT heights (error == 0).
 * - Anti-overshoot: every sub-cell sample is clamped to [min, max] of its 4 cell corners.
 * - Sea preservation: cells with original heights <= 0 never lift above 0.
 */
export function upsampleTerrain(data, factor = 2) {
  const { cols, rows, step, heights } = data;
  const f = Math.max(1, Math.round(factor));
  if (f === 1) return data;

  const newCols = (cols - 1) * f + 1;
  const newRows = (rows - 1) * f + 1;
  const newStep = step / f;
  const out = new Float32Array(newCols * newRows);

  function getH(c, r) {
    const cc = c < 0 ? 0 : c >= cols ? cols - 1 : c;
    const rr = r < 0 ? 0 : r >= rows ? rows - 1 : r;
    return heights[rr * cols + cc];
  }

  function catmullRom(p0, p1, p2, p3, t) {
    const t2 = t * t;
    const t3 = t2 * t;
    return (
      0.5 *
      (2.0 * p1 +
        (-p0 + p2) * t +
        (2.0 * p0 - 5.0 * p1 + 4.0 * p2 - p3) * t2 +
        (-p0 + 3.0 * p1 - 3.0 * p2 + p3) * t3)
    );
  }

  for (let nr = 0; nr < newRows; nr++) {
    const r0 = Math.min(rows - 2, Math.floor(nr / f));
    const rv = (nr - r0 * f) / f;
    const isOrigRow = nr % f === 0;
    const origR = Math.min(rows - 1, nr / f);

    for (let nc = 0; nc < newCols; nc++) {
      const isOrigCol = nc % f === 0;
      if (isOrigRow && isOrigCol) {
        out[nr * newCols + nc] = heights[origR * cols + Math.min(cols - 1, nc / f)];
        continue;
      }

      const c0 = Math.min(cols - 2, Math.floor(nc / f));
      const cu = (nc - c0 * f) / f;

      const rowVals = [0, 0, 0, 0];
      for (let j = -1; j <= 2; j++) {
        rowVals[j + 1] = catmullRom(
          getH(c0 - 1, r0 + j),
          getH(c0, r0 + j),
          getH(c0 + 1, r0 + j),
          getH(c0 + 2, r0 + j),
          cu
        );
      }
      let val = catmullRom(rowVals[0], rowVals[1], rowVals[2], rowVals[3], rv);

      const h00 = getH(c0, r0);
      const h10 = getH(c0 + 1, r0);
      const h01 = getH(c0, r0 + 1);
      const h11 = getH(c0 + 1, r0 + 1);
      const lo = Math.min(h00, h10, h01, h11);
      const hi = Math.max(h00, h10, h01, h11);
      if (val < lo) val = lo;
      if (val > hi) val = hi;

      if (hi <= 0) {
        val = Math.min(0, val);
      } else if (lo <= 0) {
        const bilin = (h00 * (1 - cu) + h10 * cu) * (1 - rv) + (h01 * (1 - cu) + h11 * cu) * rv;
        if (bilin <= 0.01) val = Math.min(0, val);
      }

      out[nr * newCols + nc] = val;
    }
  }

  return {
    ...data,
    cols: newCols,
    rows: newRows,
    step: newStep,
    heights: out,
  };
}

/**
 * Benches (terraces) the 5m upsampled terrain across road carriageways so roads
 * hugging steep Hong Kong retaining walls (e.g. Chan Chun Ha Hostel / Central Ave)
 * sit level laterally instead of tilting sideways up adjacent cliff faces.
 *
 * 1. Builds a connected road graph across highway / campus / rail / service.
 * 2. Computes per-node DTM trust from local raw 10m terrain gradient (low trust on
 *    vertical retaining walls, high trust on gentle slopes).
 * 3. Relaxes centerline elevations via Symmetric Gauss-Seidel + physical max-grade
 *    projection so cliff-edge spikes smooth cleanly to adjacent reliable segments.
 * 4. Stamps flat carriageway shelves + smooth outer embankments onto the 5m grid,
 *    using inverse-distance-cubed priority (so switchbacks stay separated) and
 *    building roof caps (so no building is ever buried or artificially lifted).
 */
export function benchRoadCarriageways(terrain5m, raw10m, roadsData, buildings = []) {
  if (!roadsData) return terrain5m;
  const { cols, rows, step, xMin, zMin, heights, scale } = terrain5m;
  const s5 = createTerrainSampler(terrain5m);
  const sRaw = createTerrainSampler(raw10m || terrain5m);

  function rawGrad(x, z) {
    const d = 6.0;
    const gx = (sRaw.sampleRaw(x + d, z) - sRaw.sampleRaw(x - d, z)) / (2.0 * d);
    const gz = (sRaw.sampleRaw(x, z + d) - sRaw.sampleRaw(x, z - d)) / (2.0 * d);
    return Math.hypot(gx, gz);
  }

  const TIER_CFG = {
    highway: { shelf: 8.0, outer: 14.5, prio: 4.0, maxSlope: 0.16 },
    campus:  { shelf: 5.8, outer: 12.0, prio: 3.0, maxSlope: 0.21 },
    rail:    { shelf: 4.5, outer: 10.0, prio: 2.5, maxSlope: 0.12 },
    service: { shelf: 4.5, outer: 9.5,  prio: 1.8, maxSlope: 0.23 },
  };

  // 1. Build connected road graph across way boundaries (0.5m merge bucket)
  const nodeMap = new Map();
  const nodeX = [];
  const nodeZ = [];
  const nodeH0 = [];
  const nodeConf = [];
  const nodePrio = [];
  const nodeAdj = [];
  const edges = [];
  const lineEntries = [];

  function getNode(x, z, prio) {
    const key = Math.round(x * 2) * 100000 + Math.round(z * 2);
    let nid = nodeMap.get(key);
    if (nid !== undefined) {
      if (prio > nodePrio[nid]) nodePrio[nid] = prio;
      return nid;
    }
    nid = nodeX.length;
    nodeMap.set(key, nid);
    nodeX.push(x);
    nodeZ.push(z);
    nodeH0.push(s5.sampleRaw(x, z));
    const g = rawGrad(x, z);
    const excess = Math.max(0, g - 0.18) / 0.18;
    nodeConf.push(Math.max(0.015, 1.0 / (1.0 + Math.pow(excess, 2.6))));
    nodePrio.push(prio);
    nodeAdj.push([]);
    return nid;
  }

  for (const tier of ['highway', 'campus', 'rail', 'service']) {
    const cfg = TIER_CFG[tier];
    for (const rawLine of roadsData[tier] || []) {
      if (rawLine.length < 2 || isOverpassSpan(tier, rawLine)) continue;
      const line = densifyLine(rawLine, 5.0);
      const ids = new Int32Array(line.length);
      for (let i = 0; i < line.length; i++) {
        ids[i] = getNode(line[i][0], line[i][1], cfg.prio);
      }
      lineEntries.push({ cfg, line, ids });
      for (let i = 0; i < ids.length - 1; i++) {
        const a = ids[i], b = ids[i + 1];
        if (a === b) continue;
        const dist = Math.hypot(nodeX[a] - nodeX[b], nodeZ[a] - nodeZ[b]);
        if (dist < 0.05) continue;
        nodeAdj[a].push(b, dist);
        nodeAdj[b].push(a, dist);
        edges.push(a, b, dist, cfg.maxSlope);
      }
    }
  }

  // 2. Symmetric Gauss-Seidel confidence-weighted relaxation + hard edge max-slope clamp
  const nNodes = nodeX.length;
  const sh = Float32Array.from(nodeH0);
  const nEdges = edges.length / 4;

  for (let it = 0; it < 55; it++) {
    const fwd = (it & 1) === 0;
    for (let k = 0; k < nNodes; k++) {
      const i = fwd ? k : nNodes - 1 - k;
      const adj = nodeAdj[i];
      const deg2 = adj.length;
      if (deg2 === 0) continue;
      let wSum = 0;
      let hSum = 0;
      for (let j = 0; j < deg2; j += 2) {
        const nb = adj[j];
        const w = 1.0 / Math.max(0.5, adj[j + 1]);
        wSum += w;
        hSum += w * sh[nb];
      }
      const avg = hSum / wSum;
      const avgLen = (deg2 * 0.5) / wSum;
      const anchor = Math.min(0.35, 0.08 * avgLen) * nodeConf[i];
      sh[i] = (1.0 - anchor) * avg + anchor * nodeH0[i];
    }
    for (let k = 0; k < nEdges; k++) {
      const eOff = (fwd ? k : nEdges - 1 - k) * 4;
      const a = edges[eOff], b = edges[eOff + 1];
      const dist = edges[eOff + 2], ms = edges[eOff + 3];
      const dh = sh[b] - sh[a];
      const lim = Math.max(0.05, dist * ms);
      if (Math.abs(dh) > lim) {
        const excess = dh - (dh > 0 ? lim : -lim);
        const wa = nodeConf[a] * nodePrio[a];
        const wb = nodeConf[b] * nodePrio[b];
        const inv = 0.85 / (wa + wb + 1e-6);
        sh[a] += excess * wb * inv;
        sh[b] -= excess * wa * inv;
      }
    }
  }

  // 3. Per-cell building roof cap (with 1-cell margin) so benching never lifts any building
  const cellCount = cols * rows;
  const roofCap = new Float32Array(cellCount);
  roofCap.fill(1e9);
  for (const b of buildings) {
    const o = b.o;
    if (!o || o.length < 3) continue;
    let minX = Infinity, maxX = -Infinity, minZ = Infinity, maxZ = -Infinity;
    for (let i = 0; i < o.length; i++) {
      const px = o[i][0], pz = o[i][1];
      if (px < minX) minX = px;
      if (px > maxX) maxX = px;
      if (pz < minZ) minZ = pz;
      if (pz > maxZ) maxZ = pz;
    }
    const c0 = Math.max(0, Math.floor((minX - xMin) / step));
    const c1 = Math.min(cols - 1, Math.ceil((maxX - xMin) / step));
    const r0 = Math.max(0, Math.floor((minZ - zMin) / step));
    const r1 = Math.min(rows - 1, Math.ceil((maxZ - zMin) / step));
    const capU = (b.topY - 2.0) / scale;
    for (let r = r0; r <= r1; r++) {
      const rowOff = r * cols;
      for (let c = c0; c <= c1; c++) {
        if (capU < roofCap[rowOff + c]) roofCap[rowOff + c] = capU;
      }
    }
  }

  // 4. Stamp carriageway shelves & embankments onto the 5m grid
  const targetSum = new Float64Array(cellCount);
  const weightSum = new Float64Array(cellCount);
  const blendMax = new Float32Array(cellCount);
  const invScale = 1.0 / scale;

  for (let li = 0; li < lineEntries.length; li++) {
    const { cfg, line, ids } = lineEntries[li];
    const { shelf, outer, prio } = cfg;
    const invSpan = 1.0 / (outer - shelf);
    for (let k = 0; k < line.length - 1; k++) {
      const ax = line[k][0], az = line[k][1];
      const bx = line[k + 1][0], bz = line[k + 1][1];
      const ha = sh[ids[k]], hb = sh[ids[k + 1]];
      const dx = bx - ax, dz = bz - az;
      const l2 = dx * dx + dz * dz;
      if (l2 < 1e-6) continue;
      const c0 = Math.max(0, Math.floor((Math.min(ax, bx) - outer - xMin) / step));
      const c1 = Math.min(cols - 1, Math.ceil((Math.max(ax, bx) + outer - xMin) / step));
      const r0 = Math.max(0, Math.floor((Math.min(az, bz) - outer - zMin) / step));
      const r1 = Math.min(rows - 1, Math.ceil((Math.max(az, bz) + outer - zMin) / step));
      for (let r = r0; r <= r1; r++) {
        const gz = zMin + r * step;
        const rowOff = r * cols;
        for (let c = c0; c <= c1; c++) {
          const gx = xMin + c * step;
          let t = ((gx - ax) * dx + (gz - az) * dz) / l2;
          if (t < 0) t = 0;
          else if (t > 1) t = 1;
          const d = Math.hypot(gx - (ax + t * dx), gz - (az + t * dz));
          if (d >= outer) continue;
          let bw;
          if (d <= shelf) {
            bw = 1.0;
          } else {
            const u = (d - shelf) * invSpan;
            bw = 1.0 - u * u * (3.0 - 2.0 * u);
          }
          const dAdj = d + 0.7;
          const pw = (prio * bw) / (dAdj * dAdj * dAdj);
          const hSeg = (ha + t * (hb - ha)) * invScale;
          const idx = rowOff + c;
          targetSum[idx] += hSeg * pw;
          weightSum[idx] += pw;
          if (bw > blendMax[idx]) blendMax[idx] = bw;
        }
      }
    }
  }

  const out = new Float32Array(heights);
  for (let i = 0; i < cellCount; i++) {
    const orig = heights[i];
    if (orig <= 0 || weightSum[i] <= 0) continue;
    const tgt = targetSum[i] / weightSum[i];
    const bw = blendMax[i];
    const capU = (4.0 + 16.0 * bw) * invScale;
    const delta = THREE.MathUtils.clamp((tgt - orig) * bw, -capU, capU);
    let newH = Math.max(0, orig + delta);
    if (newH > orig && roofCap[i] < 1e8) {
      newH = Math.min(newH, Math.max(orig, roofCap[i]));
    }
    out[i] = newH;
  }

  trimYiaApproaches(terrain5m, out);
  return {
    ...terrain5m,
    heights: out,
  };
}
