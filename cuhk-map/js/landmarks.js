import { escapeHtml } from './ui/dom.js';
import * as THREE from 'three';
import { createWater } from './water.js';
import { bedHeight, waterFeatures, waterKind } from './waterGrid.js';
import { basinSurface } from './waterSurface.js';
import { buildSportsPlan, rectCorners, stadiumOutline } from './sportsGrid.js';

/**
 * Renders inland water bodies (Lake Ad Excellentiam / 未圓湖, University Swimming Pool &
 * campus ponds), horizontal leveled base sports slabs + stone plinth skirts (LOD 0),
 * and 3D-projected floating zone/dining/sports labels.
 * High-detail mipmapped court markings & 3D equipment load lazily via js/sportsDetails.js.
 */
export function buildLandmarks(featuresData, sampler, water = createWater(), ao = null) {
  const group = new THREE.Group();
  group.name = 'LandmarksGroup';
  const nightTintTargets = [];
  let lakeMesh;
  const basins = waterFeatures(featuresData).map(f => {
    const kind = waterKind(f);
    const mesh = basinSurface(water,kind,f.o,bedHeight(f)+.09,f.i);
    mesh.userData.bed = bedHeight(f);
    if (kind === 'lake') lakeMesh = mesh;
    // The western pool shares DTM samples with the service lane. Close its
    // exposed side with a stone retaining lip instead of raising the road.
    if (kind === 'pond' && f.o.some(([x,z]) => sampler.sampleRaw(x,z) < mesh.userData.bed-.1)) {
      const shape = new THREE.Shape(f.o.map(([x,z]) => new THREE.Vector2(x,-z)));
      const rim = new THREE.ExtrudeGeometry(shape, {
        depth:1, bevelSegments:1, bevelSize:.15, bevelThickness:.04,
      });
      rim.rotateX(-Math.PI/2).translate(0,-1.1,0);
      const wall = new THREE.Mesh(rim,new THREE.MeshStandardMaterial({color:'#b6b4a7'}));
      wall.raycast = mesh.raycast;
      mesh.add(wall);
    }
    group.add(mesh);
    return mesh;
  });

  function computeNightColor(hex) {
    const n = parseInt(String(hex).replace('#', ''), 16);
    const sr = ((n >> 16) & 255) / 255;
    const sg = ((n >> 8) & 255) / 255;
    const sb = (n & 255) / 255;
    const scale = 0.34;
    const mix = 0.28;
    const tr = 0.095;
    const tg = 0.145;
    const tb = 0.230;
    const r = Math.min(1, sr * scale * (1 - mix) + tr * mix);
    const g = Math.min(1, sg * scale * (1 - mix) + tg * mix);
    const b = Math.min(1, sb * scale * (1 - mix) + tb * mix);
    return new THREE.Color().setRGB(r, g, b, THREE.SRGBColorSpace);
  }

  // --- Horizontal Level Sports Grounds (LOD 0 merged base slabs + permanent stone plinth skirts) ---
  const sportsPlan = buildSportsPlan(featuresData, sampler.sampleRaw);
  const sportsBaseGroup = new THREE.Group();
  sportsBaseGroup.name = 'SportsBaseLOD0';
  group.add(sportsBaseGroup);

  const sportsSkirtGroup = new THREE.Group();
  sportsSkirtGroup.name = 'SportsPlinthSkirts';
  group.add(sportsSkirtGroup);

  const sportsPickGroup = new THREE.Group();
  sportsPickGroup.name = 'SportsPickTargets';
  group.add(sportsPickGroup);
  const sportsPickMeshes = [];

  // Track horizontal sports meshes with (yRef, yOff) for exact 1x..2x exaggeration
  const exagSportsMeshes = [];

  function makeFlatBatch() {
    return { pos: [], norm: [], yRef: [], yOff: [], idx: [] };
  }

  function pushFlatPoly(b, ring, deckY, yOff) {
    if (!ring || ring.length < 3) return;
    let cx = 0, cz = 0;
    for (let i = 0; i < ring.length; i++) { cx += ring[i][0]; cz += ring[i][1]; }
    cx /= ring.length; cz /= ring.length;
    const cIdx = b.pos.length / 3;
    b.pos.push(cx, deckY + yOff, cz);
    b.norm.push(0, 1, 0);
    b.yRef.push(deckY);
    b.yOff.push(yOff);
    for (let i = 0; i < ring.length; i++) {
      b.pos.push(ring[i][0], deckY + yOff, ring[i][1]);
      b.norm.push(0, 1, 0);
      b.yRef.push(deckY);
      b.yOff.push(yOff);
    }
    for (let i = 0; i < ring.length; i++) {
      const a = ring[i], next = ring[(i + 1) % ring.length];
      const ax = a[0] - cx, az = a[1] - cz;
      const bx = next[0] - cx, bz = next[1] - cz;
      if (az * bx - ax * bz >= 0) b.idx.push(cIdx, cIdx + 1 + i, cIdx + 1 + ((i + 1) % ring.length));
      else b.idx.push(cIdx, cIdx + 1 + ((i + 1) % ring.length), cIdx + 1 + i);
    }
  }

  // Push subtle warm-stone retaining skirt along any outdoor sports terrace rim above terrain
  function pushTerraceSkirt(b, ring, deckY, yOff = 0.06) {
    if (!ring || ring.length < 3) return;
    // Signed area to identify outward edge normal
    let area = 0;
    for (let i = 0, j = ring.length - 1; i < ring.length; j = i++) {
      area += ring[j][0] * ring[i][1] - ring[i][0] * ring[j][1];
    }
    const sArea = area >= 0 ? 1 : -1;
    for (let i = 0; i < ring.length; i++) {
      const a = ring[i], c = ring[(i + 1) % ring.length];
      const dx = c[0] - a[0], dz = c[1] - a[1];
      const L = Math.hypot(dx, dz);
      if (L < 0.3) continue;
      const ga = sampler.sampleRaw(a[0], a[1]);
      const gc = sampler.sampleRaw(c[0], c[1]);
      // Only emit skirt where terrace sits noticeably above adjacent terrain
      if (deckY - Math.min(ga, gc) < 0.25) continue;
      const nx = (dz / L) * sArea, nz = (-dx / L) * sArea;
      const base = b.pos.length / 3;
      const toeA = Math.min(deckY, ga), toeC = Math.min(deckY, gc);
      const pts = [
        [a[0], deckY + yOff, a[1], deckY, yOff],
        [c[0], deckY + yOff, c[1], deckY, yOff],
        [c[0], toeC - 2.6, c[1], toeC, -2.6],
        [a[0], toeA - 2.6, a[1], toeA, -2.6],
      ];
      for (const p of pts) {
        b.pos.push(p[0], p[1], p[2]);
        b.norm.push(nx, 0.08, nz);
        b.yRef.push(p[3]);
        b.yOff.push(p[4]);
      }
      // Verify outward normal matches (nx, 0, nz)
      const dot = (-dz) * nx + dx * nz;
      if (dot >= 0) b.idx.push(base, base + 1, base + 2, base, base + 2, base + 3);
      else b.idx.push(base, base + 2, base + 1, base, base + 3, base + 2);
    }
  }

  function finishBatchMesh(b, mat, parent, name, isSkirt = false) {
    if (!b.idx.length) return null;
    const geom = new THREE.BufferGeometry();
    geom.setAttribute('position', new THREE.BufferAttribute(new Float32Array(b.pos), 3));
    geom.setAttribute('normal', new THREE.BufferAttribute(new Float32Array(b.norm), 3));
    geom.setIndex(new THREE.BufferAttribute(new Uint32Array(b.idx), 1));
    geom.computeBoundingSphere();
    const mesh = new THREE.Mesh(geom, mat);
    mesh.name = name;
    mesh.raycast = () => {};
    mesh.receiveShadow = isSkirt;
    mesh.castShadow = isSkirt;
    mesh.userData.exagMeta = {
      yRef: new Float32Array(b.yRef),
      yOff: new Float32Array(b.yOff),
    };
    parent.add(mesh);
    exagSportsMeshes.push(mesh);
    return mesh;
  }

  function addPickTarget(ring, deckY, facilityId, name) {
    if (!facilityId || !ring || ring.length < 3) return;
    const b = makeFlatBatch();
    pushFlatPoly(b, ring, deckY, 0.14);
    const geom = new THREE.BufferGeometry();
    geom.setAttribute('position', new THREE.BufferAttribute(new Float32Array(b.pos), 3));
    geom.setIndex(new THREE.BufferAttribute(new Uint32Array(b.idx), 1));
    geom.computeBoundingSphere();
    const mesh = new THREE.Mesh(geom, pickMat);
    mesh.visible = false; // invisible to renderer, active for raycaster
    mesh.userData.sportsFacilityId = facilityId;
    mesh.userData.sportsName = name;
    mesh.userData.exagMeta = { yRef: new Float32Array(b.yRef), yOff: new Float32Array(b.yOff) };
    sportsPickGroup.add(mesh);
    sportsPickMeshes.push(mesh);
    exagSportsMeshes.push(mesh);
  }

  const pickMat = new THREE.MeshBasicMaterial({ visible: false, side: THREE.DoubleSide });
  const trackB = makeFlatBatch();
  const turfB = makeFlatBatch();
  const bballB = makeFlatBatch();
  const tennisB = makeFlatBatch();
  const poolDeckB = makeFlatBatch();
  const skirtB = makeFlatBatch();

  // Populate merged LOD 0 slabs, stone terrace skirts & invisible facility pick polygons
  for (const t of sportsPlan.tracks) {
    const outerRing = stadiumOutline(t.cx, t.cz, t.ux, t.uz, t.vx, t.vz, t.halfStraight, t.outerR, 24);
    pushFlatPoly(trackB, outerRing, t.deckY, 0.22);
    pushTerraceSkirt(skirtB, outerRing, t.deckY, 0.22);
    addPickTarget(outerRing, t.deckY, t.facilityId, t.name);
  }
  for (const s of sportsPlan.soccerFields) {
    const ring = rectCorners(s.cx, s.cz, s.ux, s.uz, s.vx, s.vz, s.len * 0.5, s.wid * 0.5);
    pushFlatPoly(turfB, ring, s.deckY, 0.25);
  }
  for (const c of sportsPlan.basketballCourts) {
    const ring = rectCorners(c.cx, c.cz, c.ux, c.uz, c.vx, c.vz, c.padLen * 0.5, c.padWid * 0.5);
    pushFlatPoly(bballB, ring, c.deckY, 0.26);
    if (!c.inTrack) {
      pushTerraceSkirt(skirtB, ring, c.deckY, 0.24);
      addPickTarget(ring, c.deckY, c.facilityId, c.name);
    }
  }
  for (const a of sportsPlan.sharedAprons) {
    const ring = rectCorners(a.cx, a.cz, a.ux, a.uz, a.vx, a.vz, a.len * 0.5, a.wid * 0.5);
    pushFlatPoly(tennisB, ring, a.deckY, 0.24);
    pushTerraceSkirt(skirtB, ring, a.deckY, 0.24);
    addPickTarget(ring, a.deckY, a.facilityId, a.facilityId === 'tc' ? '大學網球場' : '後山網球場');
  }
  for (const tc of sportsPlan.tennisCourts) {
    if (tc.sharedApron || tc.rooftopBuildingId) continue;
    const ring = rectCorners(tc.cx, tc.cz, tc.ux, tc.uz, tc.vx, tc.vz, tc.padLen * 0.5, tc.padWid * 0.5);
    pushFlatPoly(tennisB, ring, tc.deckY, 0.25);
    pushTerraceSkirt(skirtB, ring, tc.deckY, 0.24);
    addPickTarget(ring, tc.deckY, tc.facilityId, tc.name);
  }
  for (const m of sportsPlan.multiCourts) {
    const ring = rectCorners(m.cx, m.cz, m.ux, m.uz, m.vx, m.vz, m.len * 0.5, m.wid * 0.5);
    pushFlatPoly(m.kind === 'volleyball' ? bballB : turfB, ring, m.deckY, 0.25);
    pushTerraceSkirt(skirtB, ring, m.deckY, 0.24);
    addPickTarget(ring, m.deckY, m.facilityId, m.name);
  }
  if (sportsPlan.pool) {
    const { deckBounds: db, poolBounds: pb, deckY, facilityId, name } = sportsPlan.pool;
    // 4 deck strips around water hole for LOD 0 + skirt around outer pool terrace
    const strips = [
      [[db.xMin, db.zMin], [db.xMax, db.zMin], [db.xMax, pb.zMin], [db.xMin, pb.zMin]],
      [[db.xMin, pb.zMax], [db.xMax, pb.zMax], [db.xMax, db.zMax], [db.xMin, db.zMax]],
      [[db.xMin, pb.zMin], [pb.xMin, pb.zMin], [pb.xMin, pb.zMax], [db.xMin, pb.zMax]],
      [[pb.xMax, pb.zMin], [db.xMax, pb.zMin], [db.xMax, pb.zMax], [pb.xMax, pb.zMax]],
    ];
    for (const sRing of strips) pushFlatPoly(poolDeckB, sRing, deckY, 0.0);
    const outerPoolRing = [[db.xMin, db.zMin], [db.xMax, db.zMin], [db.xMax, db.zMax], [db.xMin, db.zMax]];
    pushTerraceSkirt(skirtB, outerPoolRing, deckY, 0.0);
    addPickTarget(outerPoolRing, deckY, facilityId, name);
  }

  function makeBasicSlabMat(hex, polyUnits) {
    const mat = new THREE.MeshBasicMaterial({
      color: hex, side: THREE.DoubleSide, toneMapped: false,
      polygonOffset: true, polygonOffsetUnits: polyUnits, polygonOffsetFactor: -0.35,
    });
    ao?.patchGroundBasicMaterial(mat, 'cuhk-road-ao-v1', { intensity: 0.72 });
    nightTintTargets.push({ mat, orig: mat.color.clone(), night: computeNightColor(hex) });
    return mat;
  }

  finishBatchMesh(trackB, makeBasicSlabMat('#b96d5c', -12), sportsBaseGroup, 'SportsBase_Tracks');
  finishBatchMesh(turfB, makeBasicSlabMat('#84b07e', -16), sportsBaseGroup, 'SportsBase_Turf');
  finishBatchMesh(bballB, makeBasicSlabMat('#629388', -18), sportsBaseGroup, 'SportsBase_Basketball');
  finishBatchMesh(tennisB, makeBasicSlabMat('#5a8687', -16), sportsBaseGroup, 'SportsBase_Tennis');
  finishBatchMesh(poolDeckB, makeBasicSlabMat('#ddd8ce', -10), sportsBaseGroup, 'SportsBase_PoolDeck');

  // Warm architectural limestone plinth skirt stays visible at all LODs so leveled terraces sit solidly
  const skirtMat = new THREE.MeshStandardMaterial({ color: '#b7b1a5', roughness: 0.88, metalness: 0.02 });
  ao?.patchLandmarkMaterial?.(skirtMat);
  finishBatchMesh(skirtB, skirtMat, sportsSkirtGroup, 'Sports_TerraceSkirts', true);

  function setSportsDetailActive(active) {
    sportsBaseGroup.visible = !active;
  }

  function setExaggeration(exag) {
    for (const mesh of basins) mesh.position.y = mesh.userData.bed * exag + .09;
    // Scale only non-sports legacy children added by landmarks/manager.js (if any)
    for (const ch of group.children) {
      if (ch === sportsBaseGroup || ch === sportsSkirtGroup || ch === sportsPickGroup || basins.includes(ch)) continue;
      ch.scale.y = exag;
    }
    for (const mesh of exagSportsMeshes) {
      const pos = mesh.geometry.attributes.position;
      const { yRef, yOff } = mesh.userData.exagMeta;
      for (let i = 0; i < pos.count; i++) pos.setY(i, yRef[i] * exag + yOff[i]);
      pos.needsUpdate = true;
      mesh.geometry.computeBoundingSphere();
    }
  }

  function setNightFactor(t) {
    const f = Math.max(0, Math.min(1, t || 0));
    for (const item of nightTintTargets) {
      if (f <= 0.001) item.mat.color.copy(item.orig);
      else item.mat.color.copy(item.orig).lerp(item.night, f);
    }
    const dim = 1.0 - f * 0.34;
    skirtMat.color.setRGB(0.718 * dim, 0.694 * dim, 0.647 * dim + f * 0.03);
  }

  return {
    group,
    water,
    lakeMesh,
    sportsPlan,
    sportsPickMeshes,
    setSportsDetailActive,
    setExaggeration,
    setNightFactor,
  };
}

/**
 * Manages DOM-based floating zone badges projected from 3D world anchors.
 */
export function createZoneLabels(featuresData, containerEl, onSelectZone) {
  const { zones, zoneAnchors } = featuresData;
  const entries = [];
  let visible = true;
  let exaggeration = 1.0;

  for (const [zoneKey, coords] of Object.entries(zoneAnchors || {})) {
    const info = zones[zoneKey];
    if (!info) continue;

    const el = document.createElement('button');
    el.className = 'zone-label';
    el.type = 'button';
    el.innerHTML = `<span class="zl-dot"></span><span>${escapeHtml(info.zh)}</span>`;
    el.querySelector('.zl-dot').style.background = info.accent;
    el.addEventListener('click', (e) => {
      e.stopPropagation();
      onSelectZone(zoneKey, coords);
    });
    containerEl.appendChild(el);

    entries.push({
      zoneKey,
      el,
      pos: new THREE.Vector3(coords[0], coords[1] + 42, coords[2]),
      baseY: coords[1],
    });
  }

  const tmp = new THREE.Vector3();

  function update(camera, width, height, place) {
    if (!visible) return;
    // Project and sort near-to-far so closer labels win screen-space collision checks
    const projected = [];
    for (const item of entries) {
      tmp.set(item.pos.x, item.baseY * exaggeration + 44, item.pos.z);
      const dist = camera.position.distanceTo(tmp);
      tmp.project(camera);

      const inFront = tmp.z < 1.0 && tmp.z > -1.0;
      const inFrame = Math.abs(tmp.x) <= 1.02 && Math.abs(tmp.y) <= 1.02;

      if (!inFront || !inFrame) {
        item.el.style.display = 'none';
        continue;
      }

      const sx = (tmp.x * 0.5 + 0.5) * width;
      const sy = (-tmp.y * 0.5 + 0.5) * height;
      projected.push({ item, sx, sy, dist });
    }

    projected.sort((a, b) => a.dist - b.dist);
    for (const p of projected) {
      place(p.item.el, p.sx, p.sy);
      const opacity = p.dist > 2500 ? 0.55 : 0.96;
      p.item.el.style.opacity = String(opacity);
    }
  }

  function setVisible(v) {
    visible = v;
    containerEl.style.display = v ? 'block' : 'none';
  }

  function setExaggeration(exag) {
    exaggeration = exag;
  }

  return { update, setVisible, setExaggeration };
}

/**
 * Projects compact amber dining badges onto the 24 CUHK buildings that house
 * ueatwhat.com campus restaurants (clicking a badge selects & inspects the building).
 */
export function createDiningLabels(featuresData, containerEl, isRestaurantOpenFn, roofHeight, onSelectBuilding) {
  const diningBuildings = (featuresData.buildings || []).filter(
    (b) => b.campus && b.restaurants && b.restaurants.length > 0
  );
  const entries = [];
  let visible = true;
  let exaggeration = 1.0;

  for (const b of diningBuildings) {
    const count = b.restaurants.length;
    const openCount = b.restaurants.filter((r) => isRestaurantOpenFn(r)).length;
    const el = document.createElement('button');
    el.type = 'button';
    el.className = `dining-map-pill ${openCount > 0 ? 'has-open' : ''}`;
    const labelText = b.diningLabel || (count > 1 ? `${b.zh || b.en} · ${count}店` : b.restaurants[0].shortName || b.restaurants[0].name);
    el.innerHTML = `<span class="dmp-dot"></span><span>${escapeHtml(labelText)}</span>`;
    el.title = `${b.zh || b.en}（${count} 間餐廳 · 營業中 ${openCount}）`;
    el.style.display = 'none';
    el.addEventListener('click', (e) => {
      e.stopPropagation();
      if (onSelectBuilding) onSelectBuilding(b);
    });
    containerEl.appendChild(el);

    entries.push({
      b,
      el,
      x: b.cx,
      z: b.cz,
      gElev: b.gElev,
      h: b.h,
    });
  }

  const tmp = new THREE.Vector3();

  function update(camera, width, height, place, focused) {
    if (!visible) return;
    const candidates = [];

    for (const item of entries) {
      tmp.set(item.x, roofHeight(item.b, exaggeration) + 5, item.z);
      const dist = camera.position.distanceTo(tmp);
      if (!focused && dist > 1150) {
        item.el.style.display = 'none';
        continue;
      }
      tmp.project(camera);
      if (tmp.z >= 1.0 || tmp.z <= -1.0 || Math.abs(tmp.x) > 0.96 || Math.abs(tmp.y) > 0.94) {
        item.el.style.display = 'none';
        continue;
      }
      const sx = (tmp.x * 0.5 + 0.5) * width;
      const sy = (-tmp.y * 0.5 + 0.5) * height;
      candidates.push({ item, sx, sy, dist, count: item.b.restaurants.length });
    }

    // Prioritize multi-restaurant hubs (like Benjamin Franklin Centre & Lee Woo Sing) and closer venues
    candidates.sort((a, b) => b.count - a.count || a.dist - b.dist);
    for (const c of candidates) place(c.item.el, c.sx, c.sy);
  }

  function setVisible(v) {
    visible = v;
    containerEl.style.display = v ? 'block' : 'none';
  }

  function setExaggeration(exag) {
    exaggeration = exag;
  }

  function refreshHours() {
    let changed = false;
    for (const { b, el } of entries) {
      const open = b.restaurants.filter(isRestaurantOpenFn).length;
      const title = `${b.zh || b.en}（${b.restaurants.length} 間餐廳 · 營業中 ${open}）`;
      if (el.title === title) continue;
      el.classList.toggle('has-open', open > 0);
      el.title = title;
      changed = true;
    }
    return changed;
  }

  return { update, setVisible, setExaggeration, refreshHours };
}

/**
 * Projects compact emerald-teal sports badges onto CUHK PEU sports venues
 * (both indoor buildings and outdoor pitches/fields/pool/water sports centre).
 */
export function createSportsLabels(facilities, buildingById, sampler, containerEl, checkOpen, roofHeight, onSelectFacility) {
  const entries = [];
  let visible = true;
  let exaggeration = 1.0;

  // Deduplicate venues sharing the exact same building into one map pill (e.g. USC houses UG + UFRA)
  const grouped = new Map();
  for (const f of facilities || []) {
    const key = f.buildingId ? `b:${f.buildingId}` : `f:${f.id}`;
    if (!grouped.has(key)) grouped.set(key, []);
    grouped.get(key).push(f);
  }

  for (const list of grouped.values()) {
    const primary = list[0];
    const b = primary.buildingId ? buildingById.get(primary.buildingId) : null;
    const x = Number.isFinite(primary.x) ? primary.x : b?.cx;
    const z = Number.isFinite(primary.z) ? primary.z : b?.cz;
    if (!Number.isFinite(x) || !Number.isFinite(z)) continue;
    const onBuilding = Boolean(b && Math.hypot(x - b.cx, z - b.cz) < 15);

    const openCount = list.filter((f) => checkOpen?.getSportStatus?.(f).open).length;
    const el = document.createElement('button');
    el.type = 'button';
    el.className = `sports-map-pill ${openCount > 0 ? 'has-open' : ''}`;
    const labelText = list.length > 1
      ? `${b?.zh || primary.shortName} · ${list.length}設施`
      : (primary.shortName || primary.name);
    el.innerHTML = `<span class="smp-dot"></span><span>${escapeHtml(labelText)}</span>`;
    el.title = `${labelText}（開放中 ${openCount}/${list.length}）`;
    el.style.display = 'none';
    el.addEventListener('click', (e) => {
      e.stopPropagation();
      onSelectFacility?.(primary, b);
    });
    containerEl.appendChild(el);
    entries.push({ list, primary, b, onBuilding, el, x, z });
  }

  const tmp = new THREE.Vector3();

  function update(camera, width, height, place, focused) {
    if (!visible) return;
    const candidates = [];

    for (const item of entries) {
      const y = item.onBuilding
        ? roofHeight(item.b, exaggeration) + 5
        : sampler.sampleRaw(item.x, item.z) * exaggeration + 7;
      tmp.set(item.x, y, item.z);
      const dist = camera.position.distanceTo(tmp);
      if (!focused && dist > 1250) {
        item.el.style.display = 'none';
        continue;
      }
      tmp.project(camera);
      if (tmp.z >= 1.0 || tmp.z <= -1.0 || Math.abs(tmp.x) > 0.96 || Math.abs(tmp.y) > 0.94) {
        item.el.style.display = 'none';
        continue;
      }
      const sx = (tmp.x * 0.5 + 0.5) * width;
      const sy = (-tmp.y * 0.5 + 0.5) * height;
      candidates.push({ item, sx, sy, dist, count: item.list.length });
    }

    candidates.sort((a, b) => b.count - a.count || a.dist - b.dist);
    for (const c of candidates) place(c.item.el, c.sx, c.sy);
  }

  function setVisible(v) {
    visible = Boolean(v);
    containerEl.style.display = visible ? 'block' : 'none';
  }

  function setExaggeration(exag) {
    exaggeration = exag;
  }

  function refreshHours() {
    let changed = false;
    for (const { list, b, primary, el } of entries) {
      const open = list.filter((f) => checkOpen?.getSportStatus?.(f).open).length;
      const labelText = list.length > 1 ? `${b?.zh || primary.shortName} · ${list.length}設施` : (primary.shortName || primary.name);
      const title = `${labelText}（開放中 ${open}/${list.length}）`;
      if (el.title === title) continue;
      el.classList.toggle('has-open', open > 0);
      el.title = title;
      changed = true;
    }
    return changed;
  }

  return { update, setVisible, setExaggeration, refreshHours };
}
