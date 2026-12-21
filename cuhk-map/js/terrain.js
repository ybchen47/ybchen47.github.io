import * as THREE from 'three';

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
 * Builds the stylized architectural terrain diorama from Hong Kong 5m DTM data:
 * - Smooth elevation- & slope-tinted limestone/sage terrain surface
 * - Screen-space anti-aliased topographic contour lines (10m minor / 50m major) via shader injection
 * - Architectural geological plinth skirt walls around all 4 edges
 * - Tolo Harbour shoreline blended into the terrain
 */
export function buildTerrain(terrainData) {
  const { cols, rows, width, depth, heights, scale, elevMax } = terrainData;
  const group = new THREE.Group();
  group.name = 'TerrainGroup';

  // 1. Main Terrain PlaneGeometry (lies in XZ after rotateX(-PI/2))
  const geom = new THREE.PlaneGeometry(width, depth, cols - 1, rows - 1);
  geom.rotateX(-Math.PI / 2);

  const pos = geom.attributes.position;
  const count = pos.count;
  const baseY = new Float32Array(count);

  for (let i = 0; i < count; i++) {
    const h = heights[i] * scale;
    baseY[i] = h;
    pos.setY(i, h);
  }
  geom.computeVertexNormals();

  // Compute refined architectural elevation + slope tinting
  const normals = geom.attributes.normal;
  const colors = new Float32Array(count * 3);

  const cSea = new THREE.Color('#c2d3dc');
  const cCoast = new THREE.Color('#e4e4dc');
  const cMidHill = new THREE.Color('#d2ddd0');
  const cHighHill = new THREE.Color('#b4c7af');
  const cRidge = new THREE.Color('#9db597');
  const cSteepRock = new THREE.Color('#cfc9be');
  const tmp = new THREE.Color();

  for (let i = 0; i < count; i++) {
    const h = baseY[i];
    const ny = normals.getY(i);
    const slope = Math.max(0, Math.min(1, 1.0 - ny));

    if (h <= 0.15) {
      tmp.copy(cSea);
    } else if (h < 22) {
      tmp.copy(cCoast).lerp(cMidHill, h / 22);
    } else if (h < 105) {
      tmp.copy(cMidHill).lerp(cHighHill, (h - 22) / 83);
    } else {
      const t = Math.min(1, (h - 105) / Math.max(1, elevMax - 105));
      tmp.copy(cHighHill).lerp(cRidge, t);
    }

    // Subtle exposed limestone tone on steeper slopes
    if (h > 1.0 && slope > 0.08) {
      tmp.lerp(cSteepRock, Math.min(0.42, (slope - 0.08) * 1.4));
    }

    colors[i * 3] = tmp.r;
    colors[i * 3 + 1] = tmp.g;
    colors[i * 3 + 2] = tmp.b;
  }
  geom.setAttribute('color', new THREE.BufferAttribute(colors, 3));

  const contourUniforms = {
    uContourVisible: { value: 1.0 },
    uExaggeration: { value: 1.0 },
  };

  const mat = new THREE.MeshStandardMaterial({
    vertexColors: true,
    roughness: 0.9,
    metalness: 0.02,
    flatShading: false,
  });

  // Inject crisp anti-aliased world-elevation contour lines (10m minor, 50m major)
  mat.onBeforeCompile = (shader) => {
    shader.uniforms.uContourVisible = contourUniforms.uContourVisible;
    shader.uniforms.uExaggeration = contourUniforms.uExaggeration;

    shader.vertexShader = shader.vertexShader
      .replace(
        '#include <common>',
        `#include <common>
        varying float vRawElev;`
      )
      .replace(
        '#include <begin_vertex>',
        `#include <begin_vertex>
        vRawElev = position.y;`
      );

    shader.fragmentShader = shader.fragmentShader
      .replace(
        '#include <common>',
        `#include <common>
        varying float vRawElev;
        uniform float uContourVisible;
        uniform float uExaggeration;`
      )
      .replace(
        '#include <dithering_fragment>',
        `float trueElev = vRawElev / max(0.01, uExaggeration);
        // Colour the sea on the same surface so a second water plane
        // cannot flicker at grazing angles or cover the waterfront path.
        float shore = smoothstep(0.4, 0.9, trueElev);
        gl_FragColor.rgb = mix(vec3(0.51, 0.68, 0.76), gl_FragColor.rgb, shore);
        if (uContourVisible > 0.5 && trueElev > 1.2) {
          float minorStep = 10.0;
          float majorStep = 50.0;

          float fMinor = abs(fract(trueElev / minorStep - 0.5) - 0.5) / max(fwidth(trueElev / minorStep), 0.0005);
          float lineMinor = 1.0 - smoothstep(0.0, 1.35, fMinor);

          float fMajor = abs(fract(trueElev / majorStep - 0.5) - 0.5) / max(fwidth(trueElev / majorStep), 0.0005);
          float lineMajor = 1.0 - smoothstep(0.0, 1.55, fMajor);

          vec3 contourCol = vec3(0.24, 0.28, 0.30);
          float alpha = max(lineMinor * 0.14, lineMajor * 0.30);
          gl_FragColor.rgb = mix(gl_FragColor.rgb, contourCol, alpha);
        }
        #include <dithering_fragment>`
      );
  };

  const terrainMesh = new THREE.Mesh(geom, mat);
  terrainMesh.receiveShadow = true;
  terrainMesh.castShadow = false;
  terrainMesh.name = 'TerrainSurface';
  group.add(terrainMesh);

  // 2. Architectural Diorama Plinth Skirt (4 geological cross-section walls)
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

  return {
    group,
    terrainMesh,
    setExaggeration,
    setContoursVisible,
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

// The packaged grid has a 10 m pitch. On a switchback a single sample can
// fall on a retaining wall instead of the carriageway. Blend only the road
// corridor towards its local centre-line profile, on a separate display grid.
export function gradeRoadCorridors(data, roads) {
  const { cols, rows, xMin, zMin, heights, step, scale } = data;
  const { sampleRaw } = createTerrainSampler(data);
  const sums = new Float64Array(heights.length);
  const weights = new Float64Array(heights.length);
  const influence = new Float32Array(heights.length);
  for (const tier of ['campus', 'highway', 'rail']) {
    for (const line of roads[tier] || []) {
      for (const [x, z] of line) {
        const cx = (x - xMin) / step, cz = (z - zMin) / step;
        const h = sampleRaw(x, z) / scale;
        for (let r = Math.max(0, Math.ceil(cz - 1.6)); r <= Math.min(rows - 1, cz + 1.6); r++) {
          for (let c = Math.max(0, Math.ceil(cx - 1.6)); c <= Math.min(cols - 1, cx + 1.6); c++) {
            const d2 = (c - cx) ** 2 + (r - cz) ** 2;
            if (d2 >= 1.6 ** 2) continue;
            const w = 1 - d2 / (1.6 ** 2);
            const i = r * cols + c;
            sums[i] += h * w;
            weights[i] += w;
            influence[i] = Math.max(influence[i], w);
          }
        }
      }
    }
  }
  const display = heights.map((h, i) => {
    if (!weights[i] || h <= 0) return h;
    const delta = (sums[i] / weights[i] - h) * influence[i];
    return h + THREE.MathUtils.clamp(delta, -4 / scale, 4 / scale);
  });
  return { ...data, heights: display };
}
