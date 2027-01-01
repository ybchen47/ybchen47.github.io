import { escapeHtml } from './ui/dom.js';
import * as THREE from 'three';
import { createWater } from './water.js';
import { bedHeight, waterFeatures, waterKind } from './waterGrid.js';
import { basinSurface } from './waterSurface.js';
import { footprintTriangles, surfaceBuilder } from './surface.js';

/**
 * Renders inland water bodies (Lake Ad Excellentiam / 未圓湖 & campus ponds),
 * campus sports stadiums / tracks / courts, and 3D-projected floating zone labels.
 */
export function buildLandmarks(featuresData, sampler, water = createWater()) {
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

  function addArea(feature, color, height) {
    const surface = surfaceBuilder(sampler);
    for (const triangle of footprintTriangles(feature.o, feature.i)) surface.add(triangle);
    const mat = new THREE.MeshBasicMaterial({
      color, side: THREE.DoubleSide, toneMapped: false,
      polygonOffset: true, polygonOffsetUnits: -Math.round(height * 100),
      polygonOffsetFactor: height > 0.11 ? -0.45 : -0.1,
    });
    nightTintTargets.push({
      mat,
      orig: mat.color.clone(),
      night: computeNightColor(color),
    });
    const mesh = new THREE.Mesh(surface.geometry(), mat);
    mesh.position.y = height;
    group.add(mesh);
  }

  for (const p of featuresData.pitches || []) {
    if (p.kind === 'swimming_pool') continue;
    if (p.kind === 'track' || p.sport === 'running' || p.sport === 'athletics') {
      addArea(p, '#ce9079', 0.11);
    } else if (p.sport === 'tennis' || p.sport === 'basketball') addArea(p, '#76a9a0', 0.14);
    else addArea(p, '#92be8d', 0.16);
  }

  function setExaggeration(exag) {
    for (const mesh of group.children) mesh.scale.y = exag;
    for (const mesh of basins) mesh.position.y = mesh.userData.bed * exag + .09;
  }

  function setNightFactor(t) {
    const f = Math.max(0, Math.min(1, t || 0));
    for (const item of nightTintTargets) {
      if (f <= 0.001) item.mat.color.copy(item.orig);
      else item.mat.color.copy(item.orig).lerp(item.night, f);
    }
  }

  return { group, water, lakeMesh, setExaggeration, setNightFactor };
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
