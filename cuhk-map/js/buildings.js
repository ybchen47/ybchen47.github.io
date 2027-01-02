import { yieldTask } from './startupTasks.js';
import * as THREE from 'three';
import { footprintTriangles, splitOnTerrain } from './surface.js';
import { mergeGeometries } from 'three/addons/BufferGeometryUtils.js';
import { classifyBuilding } from './buildingStyle.js';
import { computeBuildingPlatform } from './retainingWalls.js';

// Campus buildings share their zone's map accent. Keep surrounding blocks muted.
const HOVER_EMISSIVE = new THREE.Color('#6b3fa0');
const SELECT_COLOR = new THREE.Color('#7c4ab8');
const SELECT_EMISSIVE = new THREE.Color('#4a2078');
const DIM_COLOR = new THREE.Color('#d8dde3');

// Shared architectural facade + lighter roof + synchronized night-window + AO shader.
// Every ordinary campus building shares ONE uniform set & customProgramCacheKey so
// WebGL compiles only a single shader program across all ordinary campus meshes,
// while custom vertex-colored landmarks (#ifdef USE_COLOR) keep their bespoke look.
function applyWindowShader(mat, sharedUniforms, cacheKey, litThreshold, maxIntensity, aoShared = null, isCampus = true) {
  mat.customProgramCacheKey = () => cacheKey;
  mat.onBeforeCompile = (shader) => {
    shader.uniforms.uNightFactor = sharedUniforms.uNightFactor;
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
        attribute float aRoofGap;
        attribute float aLocalAo;
        ${isCampus ? `
        #ifndef USE_COLOR
        attribute vec4 aBldgStyle;
        attribute vec3 aWallCoord;
        varying vec4 vBldgStyle;
        varying vec3 vWallCoord;
        #endif` : ''}
        varying vec3 vWinPos;
        varying vec3 vWinNormal;
        varying float vRoofGap;
        varying vec3 vBldgWorldPos;
        varying float vLocalAo;`
      )
      .replace(
        '#include <begin_vertex>',
        `#include <begin_vertex>
        vWinPos = transformed;
        vWinNormal = normalize(objectNormal);
        vRoofGap = aRoofGap;
        vBldgWorldPos = (modelMatrix * vec4(transformed, 1.0)).xyz;
        vLocalAo = aLocalAo;
        ${isCampus ? `
        #ifndef USE_COLOR
        vBldgStyle = aBldgStyle;
        vWallCoord = aWallCoord;
        #endif` : ''}`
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
        ${isCampus ? `
        #ifndef USE_COLOR
        varying vec4 vBldgStyle;
        varying vec3 vWallCoord;
        #endif` : ''}
        varying vec3 vWinPos;
        varying vec3 vWinNormal;
        varying float vRoofGap;
        varying vec3 vBldgWorldPos;
        varying float vLocalAo;

        float winHash(vec2 p) {
          return fract(sin(dot(p, vec2(127.1, 311.7))) * 43758.5453123);
        }
        float winHash2(vec2 p) {
          return fract(sin(dot(p, vec2(269.5, 183.3))) * 43758.5453123);
        }`
      )
      .replace(
        '#include <color_fragment>',
        `#include <color_fragment>
        float archGlassMask = 0.0;
        float archRoofMask = 0.0;
        float archLitPane = 0.0;
        float archFarGlow = 0.0;
        float archFw = 0.0;
        vec2 archCellId = vec2(0.0);
        float archOccThresh = ${litThreshold.toFixed(2)};
        float archCoolTint = 0.0;
        ${isCampus ? `
        #ifndef USE_COLOR
        {
          float camDist = distance(cameraPosition, vBldgWorldPos);
          float roofM = smoothstep(0.55, 0.85, vWinNormal.y);
          archRoofMask = roofM;

          // Slightly lighter, crisp architectural roof deck preserving zone & selection hue
          if (roofM > 0.01) {
            vec3 roofBright = mix(diffuseColor.rgb, min(vec3(0.95), diffuseColor.rgb * 1.15 + vec3(0.095, 0.10, 0.108)), 0.56);
            roofBright *= mix(1.0, 0.78, uNightFactor * 0.65);
            diffuseColor.rgb = mix(diffuseColor.rgb, roofBright, roofM);
          }

          float wallM = 1.0 - smoothstep(0.32, 0.52, abs(vWinNormal.y));
          if (wallM > 0.01 && vRoofGap > 0.0) {
            float arch = vBldgStyle.x;
            float floorH = max(2.6, vBldgStyle.y);
            float bayW = max(1.8, vBldgStyle.z);
            float bSeed = vBldgStyle.w;
            float uWall = vWallCoord.x;
            float wallLen = vWallCoord.y;
            float podiumCutY = vWallCoord.z;

            ${aoShared ? `
            vec2 fhUv = ((vBldgWorldPos.xz - uTerrainOrigin) / uTerrainStep + 0.5) / uHeightTexSize;
            float fgndY = texture2D(uHeightTex, clamp(fhUv, 0.001, 0.999)).r * uExaggeration;
            float hAbove = max(0.0, vBldgWorldPos.y - fgndY);` : `
            float hAbove = max(0.0, vWinPos.y);`}
            // On terraced hillside buildings, treat wall face below horizontal podium deck as stone retaining base
            float abovePodium = smoothstep(podiumCutY - 0.14, podiumCutY + 0.24, vWinPos.y);
            float hAboveDeck = podiumCutY > -9000.0 ? max(0.0, vWinPos.y - podiumCutY) : hAbove;

            float parapetH = (arch > 2.5) ? 0.62 : 0.88;
            float yBelowRoof = max(0.0, vRoofGap - parapetH);
            float floorF = yBelowRoof / floorH;
            float floorIdx = floor(floorF);
            float fy = 1.0 - fract(floorF);

            // Corner pier margin keeps glazing cleanly framed inside each wall face
            float cornerM = (arch > 1.5 && arch < 2.5) ? 0.45 : (arch > 2.5 ? 0.78 : 0.68);
            float usableW = max(0.0, wallLen - 2.0 * cornerM);
            float nBays = max(1.0, floor(usableW / bayW + 0.35));
            float actualBayW = usableW > 0.6 ? (usableW / nBays) : bayW;
            float uInner = uWall - cornerM;
            float bayF = uInner / max(1.2, actualBayW);
            float bayIdx = floor(bayF);
            float fu = fract(bayF);

            float minWall = (arch > 2.5) ? 4.4 : 2.3;
            float inSpan = step(minWall, wallLen) *
              smoothstep(-0.02, 0.06, uInner) *
              (1.0 - smoothstep(usableW - 0.06, usableW + 0.02, uInner));
            float belowParapet = smoothstep(parapetH - 0.05, parapetH + 0.14, vRoofGap);
            float aboveGnd = smoothstep(0.55, 1.05, hAbove) * abovePodium;

            float fw = max(fwidth(bayF), fwidth(floorF));
            archFw = fw;
            float aa = 1.0 - smoothstep(0.30, 1.05, fw);
            float distVis = 1.0 - smoothstep(760.0, 1520.0, camDist);
            float detailVis = aa * distVis;

            float gMask = 0.0;
            float shadeDark = 0.0;
            float trimLight = 0.0;
            float slabTint = 0.0;

            // Ground-floor base plinth & recessed lobby rhythm (0m -> 3.4m above deck/ground)
            float plinthMask = (1.0 - smoothstep(0.65, 1.05, hAboveDeck)) * abovePodium * wallM;
            float lobbyZone = smoothstep(0.95, 1.25, hAboveDeck) * (1.0 - smoothstep(3.15, 3.55, hAboveDeck)) * abovePodium * step(8.5, wallLen);

            if (arch < 0.5) {
              // 0 = TEACHING: continuous horizontal ribbon window bands, pilasters every 3 bays, crisp sunshade brow
              float tripU = fract(bayF * 0.33333);
              float pilaster = 1.0 - smoothstep(0.055, 0.085, tripU) * (1.0 - smoothstep(0.915, 0.945, tripU));
              float mullion = 1.0 - smoothstep(0.025, 0.050, fu) * (1.0 - smoothstep(0.950, 0.975, fu));
              float bandY = smoothstep(0.28, 0.33, fy) * (1.0 - smoothstep(0.74, 0.79, fy));
              gMask = bandY * (1.0 - pilaster) * (1.0 - mullion * 0.72);
              // Crisp horizontal sunshade / louver brow & cast shadow strip over upper glass
              float sunshade = smoothstep(0.77, 0.80, fy) * (1.0 - smoothstep(0.86, 0.89, fy)) * (1.0 - pilaster * 0.65);
              float browShadow = smoothstep(0.65, 0.74, fy) * (1.0 - smoothstep(0.76, 0.80, fy)) * gMask;
              float spandrelGroove = 1.0 - smoothstep(0.02, 0.07, fy);
              trimLight = max(sunshade * 0.95, pilaster * 0.44);
              shadeDark = max(browShadow * 0.48, spandrelGroove * 0.16);
              archOccThresh = 0.56;
              archCoolTint = 0.28;
            } else if (arch < 1.5) {
              // 1 = HOSTEL / DORM: repeating window grids, crisp balcony slabs & recessed open corridors
              float pierU = smoothstep(0.14, 0.19, fu) * (1.0 - smoothstep(0.81, 0.86, fu));
              float winY = smoothstep(0.40, 0.45, fy) * (1.0 - smoothstep(0.80, 0.85, fy));
              gMask = pierU * winY;
              // Crisp projecting floor slab band + recessed lower balcony railing + deep soffit shadow
              float slabEdge = (1.0 - smoothstep(0.08, 0.14, fy)) + smoothstep(0.89, 0.95, fy);
              float balconyRail = pierU * smoothstep(0.14, 0.18, fy) * (1.0 - smoothstep(0.37, 0.41, fy));
              float soffitShadow = pierU * smoothstep(0.73, 0.83, fy) * (1.0 - smoothstep(0.86, 0.91, fy));
              trimLight = clamp(slabEdge * 0.68, 0.0, 0.78);
              slabTint = balconyRail * 0.36;
              shadeDark = max(soffitShadow * 0.52, balconyRail * 0.20);
              archOccThresh = 0.50;
              archCoolTint = 0.0;
            } else if (arch < 2.5) {
              // 2 = ADMIN / MODERN: tall glass curtain wall with crisp vertical mullions & sleek spandrels
              float mullionU = smoothstep(0.075, 0.115, fu) * (1.0 - smoothstep(0.885, 0.925, fu));
              float transom = 1.0 - smoothstep(0.020, 0.038, abs(fy - 0.54));
              float winY = smoothstep(0.15, 0.19, fy) * (1.0 - smoothstep(0.87, 0.91, fy));
              gMask = mullionU * winY * (1.0 - transom * 0.82);
              float vertFin = (1.0 - mullionU) * smoothstep(0.12, 0.20, fy);
              float spandrel = 1.0 - smoothstep(0.14, 0.19, fy) * (1.0 - smoothstep(0.88, 0.92, fy));
              trimLight = vertFin * 0.58;
              slabTint = spandrel * 0.28;
              shadeDark = transom * 0.24;
              archOccThresh = 0.58;
              archCoolTint = 0.45;
            } else {
              // 3 = CIVIC / HALL / LOW-RISE: restrained wide architectural openings
              float pierU = smoothstep(0.18, 0.24, fu) * (1.0 - smoothstep(0.76, 0.82, fu));
              float winY = smoothstep(0.26, 0.32, fy) * (1.0 - smoothstep(0.74, 0.80, fy));
              gMask = pierU * winY;
              float corniceLine = 1.0 - smoothstep(0.03, 0.08, fy);
              shadeDark = corniceLine * 0.14;
              archOccThresh = 0.62;
              archCoolTint = 0.15;
            }

            // Ground-floor recessed lobby glazing & arcade piers near street level
            if (lobbyZone > 0.01 && arch < 2.8) {
              float lBay = fract(uInner / max(2.8, actualBayW * 1.25));
              float lOpen = smoothstep(0.18, 0.24, lBay) * (1.0 - smoothstep(0.76, 0.82, lBay));
              gMask = mix(gMask, lOpen * 0.94, lobbyZone * 0.88);
              trimLight = mix(trimLight, (1.0 - lOpen) * 0.45, lobbyZone * 0.78);
              shadeDark = mix(shadeDark, lOpen * 0.22, lobbyZone * 0.65);
            }

            float activeMask = inSpan * belowParapet * aboveGnd * wallM;
            float paneMask = gMask * activeMask;
            archGlassMask = paneMask * detailVis;
            archLitPane = paneMask;
            archFarGlow = activeMask * (arch > 1.5 && arch < 2.5 ? 0.56 : 0.40);

            vec2 hNorm = normalize(vWinNormal.xz + vec2(1e-5, 0.0));
            float faceBucket = floor(dot(vWinPos.xz, hNorm) * 0.25 + bSeed * 53.0);
            archCellId = vec2(bayIdx + faceBucket * 19.0, floorIdx);

            // Base wall color + architectural trim/shadow modulation (preserving college accent!)
            vec3 wallCol = diffuseColor.rgb;
            float hlBoost = clamp(length(emissive) * 2.4, 0.0, 1.0);
            // Subtle crisp light coping fascia along top of parapet
            float copingMask = (1.0 - smoothstep(0.18, 0.38, vRoofGap)) * wallM;
            wallCol = mix(wallCol, min(vec3(0.95), wallCol * 1.14 + vec3(0.075)), copingMask * 0.65);

            // Ground plinth stone base (harmonized with college hue)
            vec3 plinthCol = mix(wallCol * 0.80, vec3(0.36, 0.39, 0.42), 0.34);
            wallCol = mix(wallCol, plinthCol, plinthMask * distVis * 0.85);

            // Exposed downhill stone retaining podium below horizontal building terrace
            // Color & joint spacing calibrated to match retainingWalls.js linear warm stone seamlessly
            float subPodium = (1.0 - abovePodium) * wallM;
            if (subPodium > 0.01) {
              float vBayP = uWall / 5.8;
              float yCrsP = vWinPos.y / 2.0;
              float aaUP = 1.0 - smoothstep(0.18, 0.65, fwidth(vBayP));
              float aaYP = 1.0 - smoothstep(0.18, 0.65, fwidth(yCrsP));
              float vSeamP = smoothstep(0.465, 0.495, abs(fract(vBayP) - 0.5)) * aaUP * 0.12;
              float hSeamP = smoothstep(0.455, 0.492, abs(fract(yCrsP) - 0.5)) * aaYP * 0.07;
              vec3 stoneBase = mix(vec3(0.495, 0.462, 0.398), wallCol, 0.12) * (1.0 - max(vSeamP, hSeamP) * detailVis);
              stoneBase *= mix(1.0, 0.74, uNightFactor * 0.65);
              wallCol = mix(wallCol, stoneBase, subPodium * (1.0 - hlBoost * 0.55));
            }

            // Architectural pilasters, floor slabs, sunshades & shadow grooves
            vec3 litTrim = min(vec3(0.96), wallCol * 1.13 + vec3(0.055));
            wallCol = mix(wallCol, litTrim, trimLight * activeMask * detailVis * 0.72);
            wallCol = mix(wallCol, wallCol * 0.84, slabTint * activeMask * detailVis);
            wallCol *= (1.0 - shadeDark * activeMask * detailVis * 0.52);

            // Low-saturation cool grey-blue glass with subtle vertical sky gradient & Fresnel sheen
            float paneVar = winHash2(archCellId + vec2(7.0, 3.0)) * 0.14 - 0.07;
            vec3 viewDirW = normalize(cameraPosition - vBldgWorldPos);
            float fresnel = pow(1.0 - clamp(abs(dot(viewDirW, vWinNormal)), 0.0, 1.0), 2.3);
            vec3 glassBot = vec3(0.15, 0.22, 0.30);
            vec3 glassTop = vec3(0.34, 0.46, 0.59);
            float skyGrad = clamp(smoothstep(0.16, 0.86, fy) + paneVar + fresnel * 0.30, 0.0, 1.0);
            vec3 dayGlass = mix(glassBot, glassTop, skyGrad);
            dayGlass *= (1.0 - shadeDark * 0.38);
            // Subtle zone harmony so glazing feels unified with each college palette
            dayGlass = mix(dayGlass, wallCol * 0.54 + vec3(0.07, 0.10, 0.14), 0.11);
            vec3 nightGlass = vec3(0.026, 0.042, 0.068) * (1.0 + fresnel * 0.48);
            vec3 glassCol = mix(dayGlass, nightGlass, uNightFactor);
            // Keep selection / hover / dining / sports highlights vivid across glazing
            glassCol = mix(glassCol, diffuseColor.rgb * 0.76, hlBoost * 0.48);

            // Distance-blended facade impression when far away (prevents moire while keeping depth)
            float farFade = (1.0 - aa) * distVis * 0.38;
            vec3 farFacade = mix(wallCol, glassCol, archFarGlow * 0.35);
            wallCol = mix(wallCol, farFacade, farFade * activeMask);

            diffuseColor.rgb = mix(wallCol, glassCol, archGlassMask);
          }
        }
        #endif` : `
        // Surrounding context buildings: gently lighten roof relative to walls
        if (vWinNormal.y > 0.55) {
          diffuseColor.rgb = mix(diffuseColor.rgb, min(vec3(0.95), diffuseColor.rgb * 1.08 + vec3(0.04)), 0.5);
        }`}`
      )
      .replace(
        '#include <roughnessmap_fragment>',
        `#include <roughnessmap_fragment>
        roughnessFactor = mix(roughnessFactor, 0.87, archRoofMask);
        roughnessFactor = mix(roughnessFactor, 0.25, archGlassMask);`
      )
      .replace(
        '#include <metalnessmap_fragment>',
        `#include <metalnessmap_fragment>
        metalnessFactor = mix(metalnessFactor, 0.16, archGlassMask);`
      )
      .replace(
        '#include <aomap_fragment>',
        `#include <aomap_fragment>
        ${aoShared ? `{
          float aoEff = uAoStrength * uAoReveal;
          if (aoEff > 0.005) {
            vec2 hUv = ((vBldgWorldPos.xz - uTerrainOrigin) / uTerrainStep + 0.5) / uHeightTexSize;
            float gndY = texture2D(uHeightTex, clamp(hUv, 0.001, 0.999)).r * uExaggeration;
            float hAbove = max(0.0, vBldgWorldPos.y - gndY);
            float wallMaskAo = 1.0 - smoothstep(0.35, 0.65, abs(vWinNormal.y));
            // Smooth terrain-hugging base darkening on vertical walls (0m -> 8.5m above hillside ground)
            float baseAo = (1.0 - smoothstep(0.0, 8.5, hAbove)) * 0.44 * wallMaskAo;
            // Downward-facing soffits, eaves, recessed ceilings & cantilevers
            float soffitAo = smoothstep(-0.15, -0.75, vWinNormal.y) * 0.44;
            float locAo = vLocalAo;
            float occ = max(baseAo, max(soffitAo, locAo)) + 0.22 * min(baseAo, locAo);
            reflectedLight.indirectDiffuse *= mix(vec3(1.0), uAoTint, clamp(occ * 0.74 * aoEff, 0.0, 0.56));
            reflectedLight.directDiffuse *= mix(vec3(1.0), uAoTint, clamp(occ * 0.34 * aoEff, 0.0, 0.28));
          }
        }` : ''}`
      )
      .replace(
        '#include <emissivemap_fragment>',
        `#include <emissivemap_fragment>
        #ifdef USE_COLOR
          totalEmissiveRadiance += diffuseColor.rgb * vec3(.025,.041,.074) * uNightFactor;
        #endif
        if (uNightFactor > 0.01 && abs(vWinNormal.y) < 0.5 && vRoofGap > 0.0) {
          ${isCampus ? `
          #ifndef USE_COLOR
          {
            // Synchronized night lighting using exact daytime window pane & bay coordinates
            float floorMood = winHash(vec2(archCellId.y, floor(archCellId.x * 0.22))) * 0.14 - 0.07;
            float h1 = winHash(archCellId) + floorMood;
            float h2 = winHash2(archCellId);
            float h3 = winHash(archCellId + vec2(37.0, 11.0));
            float lit = step(archOccThresh, h1);
            float pane = mix(archLitPane, archFarGlow * 0.46, smoothstep(0.42, 1.30, archFw));
            vec3 warmAmber = vec3(1.0, 0.64, 0.25);
            vec3 warmCream = mix(vec3(1.0, 0.89, 0.68), vec3(0.92, 0.94, 0.98), archCoolTint * 0.35);
            vec3 warmCol = mix(warmAmber, warmCream, h2);
            float lum = (0.68 + 0.50 * h3) * ${maxIntensity.toFixed(2)};
            totalEmissiveRadiance += warmCol * (pane * lit * lum * uNightFactor);
          }
          #else` : ''}
          {
            vec2 hNorm = normalize(vWinNormal.xz + vec2(1e-5, 0.0));
            vec2 wallTan = vec2(-hNorm.y, hNorm.x);
            float uCoord = dot(vWinPos.xz, wallTan);
            float faceBucket = floor(dot(vWinPos.xz, hNorm) * 0.25);
            #ifdef USE_COLOR
              float floorF = vRoofGap - 2.0;
            #else
              float floorF = vWinPos.y / 3.4;
            #endif
            float bayF = uCoord / 2.6;
            float floorIdx = floor(floorF);
            float bayIdx = floor(bayF);
            float fy = fract(floorF);
            float fu = fract(bayF);
            float maskU = smoothstep(0.15, 0.22, fu) * (1.0 - smoothstep(0.78, 0.85, fu));
            float maskY = smoothstep(0.24, 0.31, fy) * (1.0 - smoothstep(0.74, 0.81, fy));
            float parapet = smoothstep(0.95, 1.45, vRoofGap);
            float wallMask = 1.0 - smoothstep(0.32, 0.50, abs(vWinNormal.y));
            vec2 cellId = vec2(bayIdx + faceBucket * 19.0, floorIdx);
            float floorMood = winHash(vec2(floorIdx, faceBucket * 7.0 + floor(bayIdx * 0.2))) * 0.14 - 0.07;
            float h1 = winHash(cellId) + floorMood;
            float h2 = winHash2(cellId);
            float h3 = winHash(cellId + vec2(37.0, 11.0));
            float lit = step(${litThreshold.toFixed(2)}, h1);
            float fw = max(fwidth(bayF), fwidth(floorF));
            float pane = mix(maskU * maskY, 0.42, smoothstep(0.45, 1.35, fw));
            vec3 warmCol = mix(vec3(1.0, 0.64, 0.25), vec3(1.0, 0.89, 0.68), h2);
            float lum = (0.68 + 0.52 * h3) * ${maxIntensity.toFixed(2)};
            totalEmissiveRadiance += warmCol * (pane * parapet * wallMask * lit * lum * uNightFactor);
          }
          ${isCampus ? '#endif' : ''}
        }`
      );
  };
}

export function buildBuildings(featuresData, sampler, maxExag, invalidate = () => {}, ao = null) {
  const { buildings, zones } = featuresData;
  const aoShared = ao?.shared || null;
  const group = new THREE.Group();
  group.name = 'BuildingsGroup';

  const campusWinUniforms = { uNightFactor: { value: 0.0 } };
  const ctxWinUniforms = { uNightFactor: { value: 0.0 } };

  const campusGroup = new THREE.Group();
  campusGroup.name = 'CampusBuildings';
  group.add(campusGroup);
  // These transforms only change when the terrain exaggeration changes.
  group.matrixAutoUpdate = campusGroup.matrixAutoUpdate = false;

  const campusMeshes = [];
  const campusById = new Map();
  const campusIndexByMesh = new Map();
  const contextGeos = [];
  const contextMeta = [];
  const footprints = [];

  const edgeMat = new THREE.LineBasicMaterial({
    color: '#5c6672',
    transparent: true,
    opacity: 0.22,
  });

  const selectEdgeMat = new THREE.LineBasicMaterial({
    color: '#e5a928',
    transparent: true,
    opacity: 0.98,
  });

  for (const b of buildings) {
    if (!b.o || b.o.length < 3) continue;
    const site = measureSite(b, sampler);
    // Reserve enough foundation for the largest downhill gap including
    // any upward roof correction required on the uphill side.
    const bottom = Math.min(b.baseY, site.low * maxExag - lift(site, maxExag)) - 1;
    const style = b.campus ? classifyBuilding(b) : null;
    const platInfo = (b.campus && style && !style.isCustomLandmark)
      ? computeBuildingPlatform(b, site.low, site.high)
      : null;
    const podiumCutY = platInfo ? platInfo.platY : -1e5;
    // The station concourse bridges both tracks. Only the two wings
    // extend down to the ground, leaving the train passage open.
    const geom = b.id === 'w519120430' && b.o.length === 22
      ? stationConcourse(b, bottom, style, podiumCutY)
      : createBuildingGeometry(b, bottom, style, podiumCutY);
    if (!geom) continue;
    geom.translate(0, lift(site, 1), 0);
    footprints.push(site);

    if (b.campus) {
      const collegeColor = new THREE.Color(zones[b.zone]?.accent || zones.central.accent);
      const mat = new THREE.MeshStandardMaterial({
        color: collegeColor,
        roughness: 0.78,
        metalness: 0.03,
        emissive: '#000000',
        emissiveIntensity: 0.0,
      });
      applyWindowShader(mat, campusWinUniforms, aoShared ? 'cuhk-bldg-arch-ao-v2' : 'cuhk-bldg-arch-v2', 0.54, 1.08, aoShared, true);

      const mesh = new THREE.Mesh(geom, mat);
      mesh.castShadow = true;
      mesh.receiveShadow = true;
      const bldgIdx = campusMeshes.length;
      mesh.userData = {
        building: b,
        collegeColor,
        site,
        style,
        bldgIdx,
      };

      // Subtle architectural linework on every campus building
      const edges = new THREE.EdgesGeometry(geom, 28);
      const line = new THREE.LineSegments(edges, edgeMat);
      line.raycast = () => {}; // Never intercept mouse picking
      mesh.matrixAutoUpdate = line.matrixAutoUpdate = false;
      mesh.add(line);
      mesh.userData.edgeLine = line;

      campusGroup.add(mesh);
      campusMeshes.push(mesh);
      campusById.set(b.id, mesh);
      campusIndexByMesh.set(mesh, bldgIdx);
    } else {
      const nonIdx = geom.index ? geom.toNonIndexed() : geom;
      const vertCount = nonIdx.attributes.position.count;
      contextGeos.push(nonIdx);
      contextMeta.push({ vertCount, site });
    }
  }

  // Merge all surrounding context buildings into 1 draw call for silky 60fps
  let contextMesh = null;
  let contextBaseY = null;
  let contextVisible = true;
  let currentExagState = 1.0;

  function buildMergedContext(geos) {
    if (!geos.length || contextMesh) return;
    const merged = mergeGeometries(geos, false);
    for (const g of geos) g.dispose();
    if (merged) {
      const pos = merged.attributes.position;
      contextBaseY = new Float32Array(pos.count);
      for (let i = 0; i < pos.count; i++) {
        contextBaseY[i] = pos.getY(i);
      }
      const ctxMat = new THREE.MeshStandardMaterial({
        color: '#d4dce3',
        roughness: 0.94,
        metalness: 0.01,
        transparent: true,
        opacity: 0.78,
      });
      applyWindowShader(ctxMat, ctxWinUniforms, aoShared ? 'cuhk-ctx-win-ao-v1' : 'cuhk-ctx-win-v1', 0.80, 0.62, aoShared, false);
      contextMesh = new THREE.Mesh(merged, ctxMat);
      contextMesh.castShadow = true;
      contextMesh.receiveShadow = true;
      contextMesh.visible = contextVisible;
      contextMesh.name = 'ContextBuildings';
      group.add(contextMesh);
      if (currentExagState !== 1.0) applyContextExaggeration(currentExagState);
    }
  }
  buildMergedContext(contextGeos);

  async function loadContextBuildings(extraBuildings, exag = currentExagState) {
    if (contextMesh || !extraBuildings?.length) return false;
    currentExagState = exag;
    const geos = [];
    const started = performance.now();
    let sliceStart = started;
    for (const b of extraBuildings) {
      if (performance.now() - sliceStart >= (sliceStart - started < 120 ? 4 : 8)) {
        await yieldTask();
        sliceStart = performance.now();
      }
      if (b.campus || !b.o || b.o.length < 3) continue;
      const site = measureSite(b, sampler);
      const bottom = Math.min(b.baseY, site.low * maxExag - lift(site, maxExag)) - 1;
      const geom = createBuildingGeometry(b, bottom);
      if (!geom) continue;
      geom.translate(0, lift(site, 1), 0);
      footprints.push(site);
      const nonIdx = geom.index ? geom.toNonIndexed() : geom;
      const vertCount = nonIdx.attributes.position.count;
      geos.push(nonIdx);
      contextMeta.push({ vertCount, site });
    }
    buildMergedContext(geos);
    invalidate();
    return Boolean(contextMesh);
  }

  // State management
  let activeZone = null;
  let diningOnly = false;
  let sportsOnly = false;
  let sportsBuildingIds = new Set();
  let hoveredMesh = null;
  let selectedMesh = null;
  let selectionHalo = null;
  let detailController = null;
  let currentNightFactor = 0.0;

  const DINING_HIGHLIGHT = new THREE.Color('#f59e0b');
  const SPORTS_HIGHLIGHT = new THREE.Color('#0d9488');

  function getBuildingDetailState(mesh) {
    if (mesh.material.vertexColors) return { mode: 0, color: mesh.userData.collegeColor, visible: false };
    const { building } = mesh.userData;
    if (mesh === selectedMesh) return { mode: 2, color: SELECT_COLOR, visible: true };
    if (mesh === hoveredMesh) return { mode: 1, color: mesh.userData.collegeColor, visible: true };
    if (diningOnly || sportsOnly) {
      const matched = diningOnly
        ? Boolean(building.restaurants && building.restaurants.length)
        : Boolean(building.cat === 'sports' || sportsBuildingIds.has(building.id));
      if (matched) return { mode: 3, color: diningOnly ? DINING_HIGHLIGHT : SPORTS_HIGHLIGHT, visible: true };
      return { mode: 4, color: DIM_COLOR, visible: false };
    }
    if (activeZone && building.zone !== activeZone) {
      return { mode: 4, color: DIM_COLOR, visible: false };
    }
    return { mode: 0, color: mesh.userData.collegeColor, visible: true };
  }

  function applyVisualState(mesh) {
    updateMaterial(mesh);
    // Detailed surfaces carry their own zone tint and architectural joints.
    if (mesh.material.vertexColors) {
      mesh.userData.edgeLine.visible = false;
      if (!mesh.material.emissiveIntensity && !mesh.material.transparent) mesh.material.color.set(0xffffff);
    }
    if (detailController) {
      const idx = campusIndexByMesh.get(mesh);
      if (idx !== undefined) detailController.syncBuilding(idx, getBuildingDetailState(mesh));
    }
  }

  // Keep the actual pick target, metadata, world transform and material alive.
  // The original shell also gives a clean selection outline at every LOD.
  const shells = new Map();
  function setDetail(mesh, geometry) {
    if (!shells.has(mesh)) shells.set(mesh, mesh.geometry);
    mesh.geometry = geometry || shells.get(mesh);
    const colored = Boolean(geometry);
    if (mesh.material.vertexColors !== colored) {
      mesh.material.vertexColors = colored;
      mesh.material.needsUpdate = true;
    }
    mesh.userData.edgeLine.visible = !colored;
    applyVisualState(mesh);
  }

  function updateMaterial(mesh) {
    const { building, collegeColor } = mesh.userData;
    const mat = mesh.material;

    if (mesh === selectedMesh) {
      mat.color.copy(SELECT_COLOR);
      mat.emissive.copy(SELECT_EMISSIVE);
      mat.emissiveIntensity = 0.42;
      mat.opacity = 1.0;
      mat.transparent = false;
      return;
    }

    if (mesh === hoveredMesh) {
      mat.color.copy(collegeColor).lerp(new THREE.Color(0xffffff), 0.26);
      mat.emissive.copy(HOVER_EMISSIVE);
      mat.emissiveIntensity = 0.28;
      mat.opacity = 1.0;
      mat.transparent = false;
      return;
    }

    if (diningOnly || sportsOnly) {
      const matched = diningOnly
        ? Boolean(building.restaurants && building.restaurants.length)
        : Boolean(building.cat === 'sports' || sportsBuildingIds.has(building.id));
      if (matched) {
        mat.color.copy(diningOnly ? DINING_HIGHLIGHT : SPORTS_HIGHLIGHT);
        mat.emissive.set(diningOnly ? '#b45309' : '#0f766e');
        mat.emissiveIntensity = 0.22;
        mat.transparent = false;
        mat.opacity = 1.0;
        if (mesh.userData.edgeLine) mesh.userData.edgeLine.visible = true;
      } else {
        mat.color.copy(DIM_COLOR);
        mat.emissive.setHex(0x000000);
        mat.emissiveIntensity = 0.0;
        mat.transparent = true;
        mat.opacity = 0.36;
        if (mesh.userData.edgeLine) mesh.userData.edgeLine.visible = false;
      }
      return;
    }

    if (activeZone && building.zone !== activeZone) {
      mat.color.copy(DIM_COLOR);
      mat.emissive.setHex(0x000000);
      mat.emissiveIntensity = 0.0;
      mat.transparent = true;
      mat.opacity = 0.42;
      if (mesh.userData.edgeLine) mesh.userData.edgeLine.visible = false;
    } else {
      mat.color.copy(collegeColor);
      mat.emissive.setHex(0x000000);
      mat.emissiveIntensity = 0.0;
      mat.transparent = false;
      mat.opacity = 1.0;
      if (mesh.userData.edgeLine) mesh.userData.edgeLine.visible = true;
    }
  }

  function refreshAll() {
    for (const mesh of campusMeshes) {
      applyVisualState(mesh);
    }
  }

  function setZoneFilter(zoneKey) {
    activeZone = zoneKey || null;
    if (activeZone) {
      diningOnly = false;
      sportsOnly = false;
    }
    refreshAll();
  }

  function setDiningOnly(v) {
    diningOnly = Boolean(v);
    if (diningOnly) {
      activeZone = null;
      sportsOnly = false;
    }
    refreshAll();
  }

  function setSportsOnly(v, idsSet = null) {
    sportsOnly = Boolean(v);
    if (idsSet) sportsBuildingIds = idsSet;
    if (sportsOnly) {
      activeZone = null;
      diningOnly = false;
    }
    refreshAll();
  }

  function setHovered(mesh) {
    if (hoveredMesh === mesh) return;
    const prev = hoveredMesh;
    hoveredMesh = mesh;
    invalidate();
    if (prev) applyVisualState(prev);
    if (hoveredMesh) applyVisualState(hoveredMesh);
  }

  function setSelected(meshOrId) {
    const target =
      typeof meshOrId === 'string' ? campusById.get(meshOrId) || null : meshOrId || null;
    if (selectedMesh === target) return;

    const prev = selectedMesh;
    if (selectionHalo && prev) {
      prev.remove(selectionHalo);
      selectionHalo.geometry.dispose();
      selectionHalo = null;
    }

    selectedMesh = target;
    invalidate();
    if (prev) applyVisualState(prev);
    if (selectedMesh) {
      applyVisualState(selectedMesh);
      const haloGeo = new THREE.EdgesGeometry(shells.get(selectedMesh) || selectedMesh.geometry, 20);
      selectionHalo = new THREE.LineSegments(haloGeo, selectEdgeMat);
      // Geometry uses world coordinates. Scaling would offset the outline from the walls.
      selectionHalo.raycast = () => {};
      selectedMesh.add(selectionHalo);
    }
  }

  function setContextVisible(visible) {
    contextVisible = Boolean(visible);
    if (contextMesh) contextMesh.visible = contextVisible;
  }

  function applyContextExaggeration(exag) {
    if (contextMesh && contextBaseY) {
      const pos = contextMesh.geometry.attributes.position;
      let ptr = 0;
      for (const item of contextMeta) {
        const dy = lift(item.site, exag) - lift(item.site, 1);
        for (let k = 0; k < item.vertCount; k++) {
          pos.setY(ptr, contextBaseY[ptr] + dy);
          ptr++;
        }
      }
      pos.needsUpdate = true;
      contextMesh.geometry.computeBoundingSphere();
    }
  }

  function setExaggeration(exag) {
    currentExagState = exag;
    for (const mesh of campusMeshes) {
      const site = mesh.userData.site;
      mesh.position.y = lift(site, exag) - lift(site, 1);
      mesh.updateMatrix();
    }
    applyContextExaggeration(exag);
    detailController?.setExaggeration(exag);
  }

  // Reveal from the centre outwards. Lower each roof just below the lowest
  // point of its own footprint, without rebuilding any geometry or materials.
  function setOpeningProgress(progress) {
    for (const mesh of campusMeshes) {
      const { site, building: b } = mesh.userData;
      const delay = Math.min(.46, Math.hypot(b.cx, b.cz) / 2400);
      const rise = THREE.MathUtils.smoothstep(progress, delay, delay + .54);
      mesh.visible = rise > 0;
      const offset = (rise - 1) * (b.topY + lift(site, 1) - site.low + 1);
      if (offset !== mesh.position.y) {
        mesh.position.y = offset;
        mesh.updateMatrix();
      }
    }
    if (contextMesh) contextMesh.material.opacity = .78 * THREE.MathUtils.smoothstep(progress, .18, .93);
    detailController?.setOpeningProgress(progress);
  }

  // Standalone landmarks can extend camera clearance without introducing
  // synthetic buildings into search, routing, labels or the pick list.
  let landmarkFloor;
  function setLandmarkFloor(sample) { landmarkFloor = sample; }

  // Conservative roof clearance with a gradual approach to the walls.
  function cameraFloor(x, z, exag) {
    let floor = landmarkFloor?.(x, z, exag) ?? 0;
    for (const site of footprints) {
      if (!site.b.campus && !contextMesh?.visible) continue;
      const dx = Math.max(0, site.xMin - x, x - site.xMax);
      const dz = Math.max(0, site.zMin - z, z - site.zMax);
      if (dx > 120 || dz > 120) continue;
      const falloff = Math.max(0, Math.hypot(dx, dz) - 6) * 2;
      floor = Math.max(floor, site.b.topY + lift(site, exag) + 10 - falloff);
    }
    return floor;
  }

  function setNightFactor(t) {
    const f = Math.max(0, Math.min(1, t || 0));
    currentNightFactor = f;
    campusWinUniforms.uNightFactor.value = f;
    ctxWinUniforms.uNightFactor.value = f;
    edgeMat.opacity = 0.22 - 0.11 * f;
    detailController?.setNightFactor(f);
  }

  function attachDetails(ctrl) {
    detailController = ctrl || null;
    if (!detailController) return;
    group.add(detailController.group);
    detailController.setNightFactor(currentNightFactor);
    if (currentExagState !== 1.0) detailController.setExaggeration(currentExagState);
    for (let i = 0; i < campusMeshes.length; i++) {
      detailController.syncBuilding(i, getBuildingDetailState(campusMeshes[i]));
    }
    detailController.flushState();
    invalidate();
  }

  function pickBuildings(raycaster) {
    const hits = raycaster.intersectObjects(campusMeshes, false);
    const detailHit = detailController?.pickHit(raycaster);
    if (detailHit && (!hits.length || detailHit.distance < hits[0].distance)) {
      hits.unshift(detailHit);
    }
    return hits;
  }

  return {
    group,
    cameraFloor,
    setLandmarkFloor,
    roofHeight(b, exag) {
      const site = campusById.get(b.id)?.userData.site;
      return site ? b.topY + lift(site, exag) : b.gElev * exag + b.h;
    },
    liftOf: lift,
    campusMeshes,
    campusById,
    setDetail,
    attachDetails,
    pickBuildings,
    setZoneFilter,
    setDiningOnly,
    setSportsOnly,
    setHovered,
    setSelected,
    setContextVisible,
    loadContextBuildings,
    setExaggeration,
    setOpeningProgress,
    setNightFactor,
    getSelectedBuilding: () => (selectedMesh ? selectedMesh.userData.building : null),
  };
}

function measureSite(b, sampler) {
  const site = { b, low: Infinity, high: -Infinity,
    xMin: Infinity, xMax: -Infinity, zMin: Infinity, zMax: -Infinity };
  // A terrain extremum inside the footprint must be a vertex of one
  // of the clipped polygons, including grid vertices inside large roofs.
  function visit(poly) {
    for (const [x, z] of poly) {
      const h = sampler.sampleRaw(x, z);
      site.low = Math.min(site.low, h);
      site.high = Math.max(site.high, h);
      site.xMin = Math.min(site.xMin, x);
      site.xMax = Math.max(site.xMax, x);
      site.zMin = Math.min(site.zMin, z);
      site.zMax = Math.max(site.zMax, z);
    }
  }
  visit(b.o);
  for (const tri of footprintTriangles(b.o, b.i)) splitOnTerrain(tri, sampler.grid, visit);
  return site;
}

function lift({ b, high }, exag) {
  return Math.max(b.gElev * (exag - 1), high * exag + 1 - b.topY);
}

function createBuildingGeometry(b, bottom, style = null, podiumCutY = -1e5) {
  const outer = b.o;
  if (!outer || outer.length < 3) return null;

  try {
    const shape = new THREE.Shape();
    shape.moveTo(outer[0][0], -outer[0][1]);
    for (let i = 1; i < outer.length; i++) {
      shape.lineTo(outer[i][0], -outer[i][1]);
    }
    shape.closePath();

    // The aggregate WS Pavilion outline covers the entire slim pool
    // beside the west wing. Leave a small light well around its bank.
    // Keep the feature object, route entrances and selection ID intact.
    const holes = b.id === 'r10266054' && b.i?.length === 1
      ? [...b.i, [[-270.4,-267.6],[-263.6,-267.6],[-263.6,-252.6],[-270.4,-252.6]]]
      : b.i;
    if (holes?.length) {
      for (const holeRing of holes) {
        if (holeRing.length < 3) continue;
        const hole = new THREE.Path();
        hole.moveTo(holeRing[0][0], -holeRing[0][1]);
        for (let i = 1; i < holeRing.length; i++) {
          hole.lineTo(holeRing[i][0], -holeRing[i][1]);
        }
        hole.closePath();
        shape.holes.push(hole);
      }
    }

    const depth = b.topY - bottom;
    const geom = new THREE.ExtrudeGeometry(shape, {
      depth,
      bevelEnabled: false,
      curveSegments: 1,
    });
    geom.rotateX(-Math.PI / 2);
    geom.translate(0, bottom, 0);
    geom.computeVertexNormals();
    const posAttr = geom.attributes.position;
    const normAttr = geom.attributes.normal;
    const roofGap = new Float32Array(posAttr.count);
    const localAo = new Float32Array(posAttr.count);

    // Detect re-entrant (concave) corners on outer footprints and all courtyard
    // wall corners so L/U/H-shaped buildings & courtyards get soft crease occlusion.
    const concaveCorners = [];
    const signedArea = (ring) => {
      let a = 0;
      for (let i = 0, j = ring.length - 1; i < ring.length; j = i++) {
        a += ring[j][0] * ring[i][1] - ring[i][0] * ring[j][1];
      }
      return a;
    };
    const outerSign = signedArea(outer) >= 0 ? 1 : -1;
    const cleanRing = (ring) => {
      const out = [];
      for (let i = 0; i < ring.length; i++) {
        const p = ring[i], prev = out[out.length - 1];
        if (!prev || Math.hypot(p[0] - prev[0], p[1] - prev[1]) > 0.05) out.push(p);
      }
      if (out.length > 2 && Math.hypot(out[0][0] - out[out.length - 1][0], out[0][1] - out[out.length - 1][1]) <= 0.05) out.pop();
      return out;
    };

    // Build collinear-merged wall runs so OSM-split straight walls share continuous window bays
    const wallRuns = [];
    const addRingRuns = (ring) => {
      const pts = cleanRing(ring);
      if (pts.length < 3) return;
      const segs = [];
      for (let i = 0; i < pts.length; i++) {
        const a = pts[i], c = pts[(i + 1) % pts.length];
        const dx = c[0] - a[0], dz = c[1] - a[1];
        const len = Math.hypot(dx, dz);
        if (len < 0.05) continue;
        segs.push({ x0: a[0], z0: a[1], x1: c[0], z1: c[1], tx: dx / len, tz: dz / len, len });
      }
      if (!segs.length) return;
      const merged = [segs[0]];
      for (let i = 1; i < segs.length; i++) {
        const prev = merged[merged.length - 1];
        const cur = segs[i];
        if (prev.tx * cur.tx + prev.tz * cur.tz > 0.996) {
          prev.x1 = cur.x1;
          prev.z1 = cur.z1;
          prev.len += cur.len;
          const dx = prev.x1 - prev.x0, dz = prev.z1 - prev.z0;
          const l = Math.hypot(dx, dz);
          if (l > 0.05) { prev.tx = dx / l; prev.tz = dz / l; prev.len = l; }
        } else {
          merged.push(cur);
        }
      }
      if (merged.length > 1) {
        const first = merged[0], last = merged[merged.length - 1];
        if (first.tx * last.tx + first.tz * last.tz > 0.996) {
          first.x0 = last.x0;
          first.z0 = last.z0;
          const dx = first.x1 - first.x0, dz = first.z1 - first.z0;
          const l = Math.hypot(dx, dz);
          if (l > 0.05) { first.tx = dx / l; first.tz = dz / l; first.len = l; }
          merged.pop();
        }
      }
      for (const r of merged) wallRuns.push(r);
    };

    const oRing = cleanRing(outer);
    if (style) addRingRuns(outer);
    for (let i = 0; i < oRing.length; i++) {
      const prev = oRing[(i - 1 + oRing.length) % oRing.length];
      const curr = oRing[i];
      const next = oRing[(i + 1) % oRing.length];
      const ax = curr[0] - prev[0], az = curr[1] - prev[1];
      const bx = next[0] - curr[0], bz = next[1] - curr[1];
      const la = Math.hypot(ax, az), lb = Math.hypot(bx, bz);
      if (la > 0.2 && lb > 0.2) {
        const cross = ((ax * bz - az * bx) / (la * lb)) * outerSign;
        if (cross < -0.22) concaveCorners.push([curr[0], curr[1], 0.22]);
      }
    }
    if (holes?.length) {
      for (const holeRing of holes) {
        if (style) addRingRuns(holeRing);
        for (const p of cleanRing(holeRing)) concaveCorners.push([p[0], p[1], 0.26]);
      }
    }

    for (let i = 0; i < posAttr.count; i++) {
      const py = posAttr.getY(i);
      roofGap[i] = Math.max(0, b.topY - py);
      if (concaveCorners.length && Math.abs(normAttr.getY(i)) < 0.5) {
        const px = posAttr.getX(i), pz = posAttr.getZ(i);
        let cAo = 0;
        for (let k = 0; k < concaveCorners.length; k++) {
          const cc = concaveCorners[k];
          if (Math.abs(px - cc[0]) < 0.2 && Math.abs(pz - cc[1]) < 0.2) {
            if (cc[2] > cAo) cAo = cc[2];
          }
        }
        localAo[i] = cAo;
      }
    }
    geom.setAttribute('aRoofGap', new THREE.BufferAttribute(roofGap, 1));
    geom.setAttribute('aLocalAo', new THREE.BufferAttribute(localAo, 1));

    if (style) {
      const bldgStyle = new Float32Array(posAttr.count * 4);
      const wallCoord = new Float32Array(posAttr.count * 3);
      for (let i = 0; i < posAttr.count; i++) {
        const o4 = i * 4;
        bldgStyle[o4] = style.arch;
        bldgStyle[o4 + 1] = style.floorH;
        bldgStyle[o4 + 2] = style.bayW;
        bldgStyle[o4 + 3] = style.seed;
        wallCoord[i * 3 + 2] = podiumCutY;
      }
      // Assign exact wall-run horizontal coordinates per vertical wall triangle
      for (let i = 0; i + 2 < posAttr.count; i += 3) {
        if (Math.abs(normAttr.getY(i)) >= 0.5) continue;
        const x0 = posAttr.getX(i), z0 = posAttr.getZ(i);
        const x1 = posAttr.getX(i + 1), z1 = posAttr.getZ(i + 1);
        const x2 = posAttr.getX(i + 2), z2 = posAttr.getZ(i + 2);
        let ax = x0, az = z0, bx = x1, bz = z1;
        if (Math.hypot(bx - ax, bz - az) < 0.04) { bx = x2; bz = z2; }
        const dx = bx - ax, dz = bz - az;
        const segLen = Math.hypot(dx, dz);
        if (segLen < 0.04) continue;
        const etx = dx / segLen, etz = dz / segLen;
        const mx = (ax + bx) * 0.5, mz = (az + bz) * 0.5;
        let matched = null;
        for (let r = 0; r < wallRuns.length; r++) {
          const run = wallRuns[r];
          if (Math.abs(run.tx * etx + run.tz * etz) < 0.985) continue;
          const rx = mx - run.x0, rz = mz - run.z0;
          const along = rx * run.tx + rz * run.tz;
          if (along < -0.2 || along > run.len + 0.2) continue;
          const perp = Math.abs(rx * -run.tz + rz * run.tx);
          if (perp < 0.18) { matched = run; break; }
        }
        const rx0 = matched ? matched.x0 : ax;
        const rz0 = matched ? matched.z0 : az;
        const rtx = matched ? matched.tx : etx;
        const rtz = matched ? matched.tz : etz;
        const rlen = matched ? matched.len : segLen;
        for (let k = 0; k < 3; k++) {
          const vi = i + k;
          const vx = posAttr.getX(vi), vz = posAttr.getZ(vi);
          const u = Math.max(0, Math.min(rlen, (vx - rx0) * rtx + (vz - rz0) * rtz));
          wallCoord[vi * 3] = u;
          wallCoord[vi * 3 + 1] = rlen;
        }
      }
      geom.setAttribute('aBldgStyle', new THREE.BufferAttribute(bldgStyle, 4));
      geom.setAttribute('aWallCoord', new THREE.BufferAttribute(wallCoord, 3));
    }
    return geom;
  } catch (err) {
    return null;
  }
}

function stationConcourse(b, bottom, style = null, podiumCutY = -1e5) {
  const deck = b.topY - 4.5;
  const west = b.o.slice(7, 13);
  const east = [...b.o.slice(0, 7), ...b.o.slice(13)];
  const pieces = [createBuildingGeometry(b, deck, style, podiumCutY),
    ...[west, east].map(o => createBuildingGeometry({ ...b, o, topY: deck }, bottom, style, podiumCutY))];
  const result = pieces.every(Boolean) && mergeGeometries(pieces);
  for (const piece of pieces) piece?.dispose();
  return result || createBuildingGeometry(b, bottom, style, podiumCutY);
}
