import * as THREE from 'three';
import { mergeGeometries } from 'three/addons/BufferGeometryUtils.js';

/**
 * Builds CUHK campus architectural white/college-tinted 3D buildings and surrounding context massing.
 * Supports:
 * - White architectural plaster model mode vs 9-College color mode
 * - Crisp architectural ink edge outlines
 * - Raycast hover + click selection with glowing highlight halo
 * - Zone filtering (dims non-matching campus buildings cleanly)
 * - Terrain exaggeration vertical tracking (keeps hillside buildings grounded without stretching height)
 */

const WHITE_CAT_PALETTE = {
  library: '#ffffff',
  landmark: '#fffaf0',
  academic: '#f7f5ef',
  dormitory: '#f1eee7',
  medical: '#f3f7fa',
  sports: '#eef3f2',
  dining: '#f8f2ea',
  transport: '#edf1f5',
  campus_other: '#efede8',
};

const HOVER_COLOR = new THREE.Color('#efe4ff');
const HOVER_EMISSIVE = new THREE.Color('#6b3fa0');
const SELECT_COLOR = new THREE.Color('#7c4ab8');
const SELECT_EMISSIVE = new THREE.Color('#4a2078');
const DIM_COLOR = new THREE.Color('#d8dde3');

export function buildBuildings(featuresData) {
  const { buildings, zones } = featuresData;
  const group = new THREE.Group();
  group.name = 'BuildingsGroup';

  const campusGroup = new THREE.Group();
  campusGroup.name = 'CampusBuildings';
  group.add(campusGroup);

  const campusMeshes = [];
  const campusById = new Map();
  const contextGeos = [];
  const contextMeta = [];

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
    const geom = createBuildingGeometry(b);
    if (!geom) continue;

    if (b.campus) {
      const whiteHex = WHITE_CAT_PALETTE[b.cat] || '#f5f3ee';
      const collegeHex = (zones[b.zone] && zones[b.zone].accent) || '#6b4c9a';

      // Blend college accent gently with white so college mode stays refined & architectural
      const collegeTinted = new THREE.Color('#f7f6f3').lerp(new THREE.Color(collegeHex), 0.52);

      const mat = new THREE.MeshStandardMaterial({
        color: whiteHex,
        roughness: 0.78,
        metalness: 0.03,
        emissive: '#000000',
        emissiveIntensity: 0.0,
      });

      const mesh = new THREE.Mesh(geom, mat);
      mesh.castShadow = true;
      mesh.receiveShadow = true;
      mesh.userData = {
        building: b,
        whiteColor: new THREE.Color(whiteHex),
        collegeColor: collegeTinted,
        basePosY: 0,
      };

      // Subtle architectural linework on every campus building
      const edges = new THREE.EdgesGeometry(geom, 28);
      const line = new THREE.LineSegments(edges, edgeMat);
      line.raycast = () => {}; // Never intercept mouse picking
      mesh.add(line);
      mesh.userData.edgeLine = line;

      campusGroup.add(mesh);
      campusMeshes.push(mesh);
      campusById.set(b.id, mesh);
    } else {
      const nonIdx = geom.index ? geom.toNonIndexed() : geom;
      const vertCount = nonIdx.attributes.position.count;
      contextGeos.push(nonIdx);
      contextMeta.push({ vertCount, gElev: b.gElev });
    }
  }

  // Merge all surrounding context buildings into 1 draw call for silky 60fps
  let contextMesh = null;
  let contextBaseY = null;
  if (contextGeos.length > 0) {
    const merged = mergeGeometries(contextGeos, false);
    for (const g of contextGeos) g.dispose();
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
      contextMesh = new THREE.Mesh(merged, ctxMat);
      contextMesh.castShadow = true;
      contextMesh.receiveShadow = true;
      contextMesh.name = 'ContextBuildings';
      group.add(contextMesh);
    }
  }

  // State management
  let colorMode = 'white'; // 'white' | 'college'
  let activeZone = null;
  let diningOnly = false;
  let hoveredMesh = null;
  let selectedMesh = null;
  let selectionHalo = null;

  const DINING_HIGHLIGHT = new THREE.Color('#f59e0b');

  function applyVisualState(mesh) {
    const { building, whiteColor, collegeColor } = mesh.userData;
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
      mat.color.copy(HOVER_COLOR);
      mat.emissive.copy(HOVER_EMISSIVE);
      mat.emissiveIntensity = 0.28;
      mat.opacity = 1.0;
      mat.transparent = false;
      return;
    }

    if (diningOnly) {
      const hasDining = Boolean(building.restaurants && building.restaurants.length);
      if (hasDining) {
        mat.color.copy(DINING_HIGHLIGHT);
        mat.emissive.set('#b45309');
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

    const baseCol = colorMode === 'college' ? collegeColor : whiteColor;
    if (activeZone && building.zone !== activeZone) {
      mat.color.copy(DIM_COLOR);
      mat.emissive.setHex(0x000000);
      mat.emissiveIntensity = 0.0;
      mat.transparent = true;
      mat.opacity = 0.42;
      if (mesh.userData.edgeLine) mesh.userData.edgeLine.visible = false;
    } else {
      mat.color.copy(baseCol);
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

  function setColorMode(mode) {
    colorMode = mode;
    refreshAll();
  }

  function setZoneFilter(zoneKey) {
    activeZone = zoneKey || null;
    if (activeZone) diningOnly = false;
    refreshAll();
  }

  function setDiningOnly(v) {
    diningOnly = Boolean(v);
    if (diningOnly) activeZone = null;
    refreshAll();
  }

  function setHovered(mesh) {
    if (hoveredMesh === mesh) return;
    const prev = hoveredMesh;
    hoveredMesh = mesh;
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
    if (prev) applyVisualState(prev);
    if (selectedMesh) {
      applyVisualState(selectedMesh);
      const haloGeo = new THREE.EdgesGeometry(selectedMesh.geometry, 20);
      selectionHalo = new THREE.LineSegments(haloGeo, selectEdgeMat);
      selectionHalo.scale.setScalar(1.004);
      selectionHalo.raycast = () => {};
      selectedMesh.add(selectionHalo);
    }
  }

  function setContextVisible(visible) {
    if (contextMesh) contextMesh.visible = visible;
  }

  function setExaggeration(exag) {
    for (const mesh of campusMeshes) {
      const b = mesh.userData.building;
      mesh.position.y = b.gElev * (exag - 1.0);
    }
    if (contextMesh && contextBaseY) {
      const pos = contextMesh.geometry.attributes.position;
      let ptr = 0;
      for (const item of contextMeta) {
        const dy = item.gElev * (exag - 1.0);
        for (let k = 0; k < item.vertCount; k++) {
          pos.setY(ptr, contextBaseY[ptr] + dy);
          ptr++;
        }
      }
      pos.needsUpdate = true;
    }
  }

  return {
    group,
    campusMeshes,
    campusById,
    setColorMode,
    setZoneFilter,
    setDiningOnly,
    setHovered,
    setSelected,
    setContextVisible,
    setExaggeration,
    getSelectedBuilding: () => (selectedMesh ? selectedMesh.userData.building : null),
  };
}

function createBuildingGeometry(b) {
  const outer = b.o;
  if (!outer || outer.length < 3) return null;

  try {
    const shape = new THREE.Shape();
    shape.moveTo(outer[0][0], -outer[0][1]);
    for (let i = 1; i < outer.length; i++) {
      shape.lineTo(outer[i][0], -outer[i][1]);
    }
    shape.closePath();

    if (b.i && b.i.length) {
      for (const holeRing of b.i) {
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

    // Add 6m extra subterranean foundation skirt so steep hillsides never show gaps at high exaggeration
    const extraDepth = 6.0;
    const depth = Math.max(2.5, b.topY - (b.baseY - extraDepth));

    const geom = new THREE.ExtrudeGeometry(shape, {
      depth,
      bevelEnabled: false,
      curveSegments: 1,
    });
    geom.rotateX(-Math.PI / 2);
    geom.translate(0, b.baseY - extraDepth, 0);
    geom.computeVertexNormals();
    return geom;
  } catch (err) {
    return null;
  }
}
