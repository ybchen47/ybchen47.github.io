import * as THREE from 'three';

/**
 * Renders inland water bodies (Lake Ad Excellentiam / 未圓湖 & campus ponds),
 * campus sports stadiums / tracks / courts, and 3D-projected floating zone labels.
 */
export function buildLandmarks(featuresData) {
  const group = new THREE.Group();
  group.name = 'LandmarksGroup';
  const animatedItems = [];

  // 1. Inland water bodies (未圓湖 etc.)
  const waterMat = new THREE.MeshStandardMaterial({
    color: '#6ca8c4',
    roughness: 0.22,
    metalness: 0.14,
    transparent: true,
    opacity: 0.92,
    polygonOffset: true,
    polygonOffsetFactor: -2,
  });

  for (const w of featuresData.waters || []) {
    const mesh = createFlatPolygonMesh(w.o, w.y, waterMat);
    if (!mesh) continue;
    mesh.receiveShadow = true;
    group.add(mesh);
    animatedItems.push({ mesh, baseY: w.y, extra: 0.35 });
  }

  // 2. Sports fields, stadiums, tennis courts & swimming pools
  const turfMat = new THREE.MeshStandardMaterial({
    color: '#8fb78f',
    roughness: 0.92,
    metalness: 0.0,
    polygonOffset: true,
    polygonOffsetFactor: -2,
  });
  const trackMat = new THREE.MeshStandardMaterial({
    color: '#c98f76',
    roughness: 0.88,
    metalness: 0.0,
    polygonOffset: true,
    polygonOffsetFactor: -2,
  });
  const courtMat = new THREE.MeshStandardMaterial({
    color: '#7da39e',
    roughness: 0.85,
    metalness: 0.0,
    polygonOffset: true,
    polygonOffsetFactor: -2,
  });
  const poolMat = new THREE.MeshStandardMaterial({
    color: '#6ec0d8',
    roughness: 0.24,
    metalness: 0.1,
    polygonOffset: true,
    polygonOffsetFactor: -2,
  });

  for (const p of featuresData.pitches || []) {
    let mat = turfMat;
    let extra = 0.45;
    if (p.kind === 'swimming_pool') {
      mat = poolMat;
      extra = 0.50;
    } else if (p.kind === 'track' || p.sport === 'running' || p.sport === 'athletics') {
      mat = trackMat;
      extra = 0.24;
    } else if (p.sport === 'tennis' || p.sport === 'basketball') {
      mat = courtMat;
      extra = 0.46;
    } else if (p.sport === 'soccer') {
      mat = turfMat;
      extra = 0.48;
    }

    const mesh = createFlatPolygonMesh(p.o, p.y, mat);
    if (!mesh) continue;
    mesh.receiveShadow = true;
    mesh.renderOrder = p.kind === 'track' ? 1 : 2;
    group.add(mesh);
    animatedItems.push({ mesh, baseY: p.y, extra });
  }

  function setExaggeration(exag) {
    for (const item of animatedItems) {
      item.mesh.position.y = item.baseY * exag + item.extra;
    }
  }

  return {
    group,
    setExaggeration,
  };
}

function createFlatPolygonMesh(ring, baseY, material) {
  if (!ring || ring.length < 3) return null;
  const shape = new THREE.Shape();
  shape.moveTo(ring[0][0], -ring[0][1]);
  for (let i = 1; i < ring.length; i++) {
    shape.lineTo(ring[i][0], -ring[i][1]);
  }
  shape.closePath();

  const geom = new THREE.ShapeGeometry(shape);
  geom.rotateX(-Math.PI / 2);
  const mesh = new THREE.Mesh(geom, material);
  mesh.position.y = baseY;
  return mesh;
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
    el.innerHTML = `<span class="zl-dot" style="background:${info.accent}"></span><span>${info.zh}</span>`;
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

  function update(camera, width, height) {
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
    const placed = [];

    for (const p of projected) {
      // Avoid overlapping top-left / bottom bars or colliding with a closer pill
      const collides = placed.some(
        (q) => Math.abs(p.sx - q.sx) < 76 && Math.abs(p.sy - q.sy) < 24
      );
      if (collides) {
        p.item.el.style.display = 'none';
        continue;
      }
      placed.push(p);
      p.item.el.style.display = 'inline-flex';
      p.item.el.style.left = `${p.sx}px`;
      p.item.el.style.top = `${p.sy}px`;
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
export function createDiningLabels(featuresData, containerEl, isRestaurantOpenFn, onSelectBuilding) {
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
    el.innerHTML = `<span class="dmp-dot"></span><span>${labelText}</span>`;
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

  function update(camera, width, height) {
    if (!visible) return;
    const candidates = [];

    for (const item of entries) {
      tmp.set(item.x, item.gElev * exaggeration + item.h + 5, item.z);
      const dist = camera.position.distanceTo(tmp);
      if (dist > 2550) {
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
      if ((sx < 340 && sy < 660) || sy > height - 76) {
        item.el.style.display = 'none';
        continue;
      }
      candidates.push({ item, sx, sy, dist, count: item.b.restaurants.length });
    }

    // Prioritize multi-restaurant hubs (like Benjamin Franklin Centre & Lee Woo Sing) and closer venues
    candidates.sort((a, b) => b.count - a.count || a.dist - b.dist);
    const placed = [];

    for (const c of candidates) {
      const collides = placed.some(
        (q) => Math.abs(c.sx - q.sx) < 64 && Math.abs(c.sy - q.sy) < 20
      );
      if (collides) {
        c.item.el.style.display = 'none';
        continue;
      }
      placed.push(c);
      c.item.el.style.display = 'inline-flex';
      c.item.el.style.left = `${c.sx}px`;
      c.item.el.style.top = `${c.sy}px`;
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
