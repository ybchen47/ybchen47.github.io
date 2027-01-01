import { yieldTask } from './startupTasks.js';
import * as THREE from 'three';
import { footprintTriangles, splitOnTerrain } from './surface.js';
import { mergeGeometries } from 'three/addons/BufferGeometryUtils.js';

// Campus buildings share their zone's map accent. Keep surrounding blocks muted.
const HOVER_EMISSIVE = new THREE.Color('#6b3fa0');
const SELECT_COLOR = new THREE.Color('#7c4ab8');
const SELECT_EMISSIVE = new THREE.Color('#4a2078');
const DIM_COLOR = new THREE.Color('#d8dde3');

// Shared procedural night-window shader patch (zero mat.emissive interference).
// Every campus building shares one uniform object & customProgramCacheKey so
// WebGL compiles only a single shader program across all 205 campus meshes.
function applyWindowShader(mat, sharedUniforms, cacheKey, litThreshold, maxIntensity) {
  mat.customProgramCacheKey = () => cacheKey;
  mat.onBeforeCompile = (shader) => {
    shader.uniforms.uNightFactor = sharedUniforms.uNightFactor;
    shader.vertexShader = shader.vertexShader
      .replace(
        '#include <common>',
        `#include <common>
        attribute float aRoofGap;
        varying vec3 vWinPos;
        varying vec3 vWinNormal;
        varying float vRoofGap;`
      )
      .replace(
        '#include <begin_vertex>',
        `#include <begin_vertex>
        vWinPos = transformed;
        vWinNormal = normalize(objectNormal);
        vRoofGap = aRoofGap;`
      );

    shader.fragmentShader = shader.fragmentShader
      .replace(
        '#include <common>',
        `#include <common>
        uniform float uNightFactor;
        varying vec3 vWinPos;
        varying vec3 vWinNormal;
        varying float vRoofGap;

        float winHash(vec2 p) {
          return fract(sin(dot(p, vec2(127.1, 311.7))) * 43758.5453123);
        }
        float winHash2(vec2 p) {
          return fract(sin(dot(p, vec2(269.5, 183.3))) * 43758.5453123);
        }`
      )
      .replace(
        '#include <emissivemap_fragment>',
        `#include <emissivemap_fragment>
        #ifdef USE_COLOR
          totalEmissiveRadiance += diffuseColor.rgb * vec3(.025,.041,.074) * uNightFactor;
        #endif
        if (uNightFactor > 0.01 && abs(vWinNormal.y) < 0.5 && vRoofGap > 0.0) {
          vec2 hNorm = normalize(vWinNormal.xz + vec2(1e-5, 0.0));
          vec2 wallTan = vec2(-hNorm.y, hNorm.x);
          float uCoord = dot(vWinPos.xz, wallTan);
          float faceBucket = floor(dot(vWinPos.xz, hNorm) * 0.25);

          #ifdef USE_COLOR
            // Modeled glazing stores its floor coordinate in the roof mask.
            float floorF = vRoofGap - 2.0;
          #else
            float floorF = vWinPos.y / 3.4;
          #endif
          float bayF = uCoord / 2.6;
          float floorIdx = floor(floorF);
          float bayIdx = floor(bayF);
          float fy = fract(floorF);
          float fu = fract(bayF);

          // Crisp window frame margins + solid roof parapet (>= 1.2m below roof)
          float maskU = smoothstep(0.15, 0.22, fu) * (1.0 - smoothstep(0.78, 0.85, fu));
          float maskY = smoothstep(0.24, 0.31, fy) * (1.0 - smoothstep(0.74, 0.81, fy));
          float parapet = smoothstep(0.95, 1.45, vRoofGap);
          float wallMask = 1.0 - smoothstep(0.32, 0.50, abs(vWinNormal.y));

          // Per-window deterministic occupancy & subtle floor-level clustering
          vec2 cellId = vec2(bayIdx + faceBucket * 19.0, floorIdx);
          float floorMood = winHash(vec2(floorIdx, faceBucket * 7.0 + floor(bayIdx * 0.2))) * 0.14 - 0.07;
          float h1 = winHash(cellId) + floorMood;
          float h2 = winHash2(cellId);
          float h3 = winHash(cellId + vec2(37.0, 11.0));
          float lit = step(${litThreshold.toFixed(2)}, h1);

          // Gently soften sub-pixel flicker when viewing from far overview
          float fw = max(fwidth(bayF), fwidth(floorF));
          float pane = mix(maskU * maskY, 0.42, smoothstep(0.45, 1.35, fw));

          // Warm amber (#ffd28a) to soft warm-white (#fff1d6) in linear RGB
          vec3 warmCol = mix(vec3(1.0, 0.64, 0.25), vec3(1.0, 0.89, 0.68), h2);
          float lum = (0.68 + 0.52 * h3) * ${maxIntensity.toFixed(2)};
          totalEmissiveRadiance += warmCol * (pane * parapet * wallMask * lit * lum * uNightFactor);
        }`
      );
  };
}

export function buildBuildings(featuresData, sampler, maxExag, invalidate = () => {}) {
  const { buildings, zones } = featuresData;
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
  const contextGeos = [];
  const contextMeta = [];
  const footprints = [];

  const edgeMat = new THREE.LineBasicMaterial({
    color: '#5c6672',
    transparent: true,
    opacity: 0.28,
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
    // The station concourse bridges both tracks. Only the two wings
    // extend down to the ground, leaving the train passage open.
    const geom = b.id === 'w519120430' && b.o.length === 22
      ? stationConcourse(b, bottom)
      : createBuildingGeometry(b, bottom);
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
      applyWindowShader(mat, campusWinUniforms, 'cuhk-bldg-win-v1', 0.54, 1.08);

      const mesh = new THREE.Mesh(geom, mat);
      mesh.castShadow = true;
      mesh.receiveShadow = true;
      mesh.userData = {
        building: b,
        collegeColor,
        site,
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
      applyWindowShader(ctxMat, ctxWinUniforms, 'cuhk-ctx-win-v1', 0.80, 0.62);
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

  const DINING_HIGHLIGHT = new THREE.Color('#f59e0b');
  const SPORTS_HIGHLIGHT = new THREE.Color('#0d9488');

  function applyVisualState(mesh) {
    updateMaterial(mesh);
    // Detailed surfaces carry their own zone tint and architectural joints.
    if (mesh.material.vertexColors) {
      mesh.userData.edgeLine.visible = false;
      if (!mesh.material.emissiveIntensity && !mesh.material.transparent) mesh.material.color.set(0xffffff);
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
    campusWinUniforms.uNightFactor.value = f;
    ctxWinUniforms.uNightFactor.value = f;
    edgeMat.opacity = 0.28 - 0.12 * f;
  }

  return {
    group,
    cameraFloor,
    setLandmarkFloor,
    roofHeight(b, exag) {
      const site = campusById.get(b.id)?.userData.site;
      return site ? b.topY + lift(site, exag) : b.gElev * exag + b.h;
    },
    campusMeshes,
    campusById,
    setDetail,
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

function createBuildingGeometry(b, bottom) {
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
    const roofGap = new Float32Array(posAttr.count);
    for (let i = 0; i < posAttr.count; i++) {
      roofGap[i] = Math.max(0, b.topY - posAttr.getY(i));
    }
    geom.setAttribute('aRoofGap', new THREE.BufferAttribute(roofGap, 1));
    return geom;
  } catch (err) {
    return null;
  }
}

function stationConcourse(b, bottom) {
  const deck = b.topY - 4.5;
  const west = b.o.slice(7, 13);
  const east = [...b.o.slice(0, 7), ...b.o.slice(13)];
  const pieces = [createBuildingGeometry(b, deck),
    ...[west, east].map(o => createBuildingGeometry({ ...b, o, topY: deck }, bottom))];
  const result = pieces.every(Boolean) && mergeGeometries(pieces);
  for (const piece of pieces) piece?.dispose();
  return result || createBuildingGeometry(b, bottom);
}
