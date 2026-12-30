import * as THREE from 'three';
import { surfaceBuilder } from './surface.js';

const RIBBON_Y = 0.88; // Strictly above all road tiers (0.23–0.67) and shuttle highlights (0.81)
const RIBBON_HALF_W = 2.3;

const routeVert = `
  attribute vec2 aRouteUV;
  varying vec2 vRouteUV;
  void main() {
    vRouteUV = aRouteUV;
    gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0);
  }
`;

const routeFrag = `
  varying vec2 vRouteUV;
  uniform vec3 uColor;
  uniform float uTime;
  void main() {
    float dist = vRouteUV.x;
    float side = abs(vRouteUV.y); // 0 at center, 1 at outer border
    // Crisp white casing around vibrant core
    vec3 col = mix(uColor, vec3(1.0), smoothstep(0.68, 0.80, side));
    // Animated forward-flowing white chevrons along centerline
    float phase = mod(dist - uTime * 11.0, 14.0) - 7.0;
    float chevron = abs(phase + side * 3.8);
    float arrow = (1.0 - smoothstep(0.9, 1.55, chevron)) * (1.0 - smoothstep(0.42, 0.58, side));
    col = mix(col, vec3(1.0), arrow * 0.92);
    float alpha = 1.0 - smoothstep(0.92, 1.0, side);
    if (alpha < 0.02) discard;
    gl_FragColor = vec4(col, alpha * 0.96);
    #include <colorspace_fragment>
  }
`;

function computePerp(pts, i) {
  const n = pts.length;
  let dx1 = 0, dz1 = 0, dx2 = 0, dz2 = 0;
  if (i > 0) {
    dx1 = pts[i][0] - pts[i - 1][0];
    dz1 = pts[i][1] - pts[i - 1][1];
    const l1 = Math.hypot(dx1, dz1) || 1;
    dx1 /= l1; dz1 /= l1;
  }
  if (i < n - 1) {
    dx2 = pts[i + 1][0] - pts[i][0];
    dz2 = pts[i + 1][1] - pts[i][1];
    const l2 = Math.hypot(dx2, dz2) || 1;
    dx2 /= l2; dz2 /= l2;
  }
  if (i === 0) return [-dz2, dx2];
  if (i === n - 1) return [-dz1, dx1];
  const n1x = -dz1, n1z = dx1;
  let mx = n1x - dz2, mz = n1z + dx2;
  const ml = Math.hypot(mx, mz);
  if (ml < 0.08) return [n1x, n1z];
  mx /= ml; mz /= ml;
  const miter = Math.min(1.45, 1.0 / Math.max(0.5, mx * n1x + mz * n1z));
  return [mx * miter, mz * miter];
}

function buildChainGeometry(pts, sampler, startDist, halfW = RIBBON_HALF_W) {
  if (!pts || pts.length < 2) return { geom: null, endDist: startDist };
  const clean = [];
  for (let i = 0; i < pts.length; i++) {
    if (!clean.length || Math.hypot(pts[i][0] - clean[clean.length - 1][0], pts[i][1] - clean[clean.length - 1][1]) > 0.05) {
      clean.push(pts[i]);
    }
  }
  if (clean.length < 2) return { geom: null, endDist: startDist };

  const uvs = [];
  let ax = 0, az = 0, dx = 1, dz = 0, segLen = 1, baseD = startDist;
  const surface = surfaceBuilder(sampler, (px, pz) => {
    const u = (px - ax) * dx + (pz - az) * dz;
    const v = ((pz - az) * dx - (px - ax) * dz) / halfW;
    uvs.push(baseD + Math.max(0, Math.min(segLen, u)), Math.max(-1, Math.min(1, v)));
  });

  const perps = clean.map((_, i) => computePerp(clean, i));
  let cum = startDist;
  for (let i = 1; i < clean.length; i++) {
    const a = clean[i - 1], b = clean[i];
    const pa = perps[i - 1], pb = perps[i];
    ax = a[0]; az = a[1];
    dx = b[0] - ax; dz = b[1] - az;
    segLen = Math.hypot(dx, dz);
    if (segLen < 0.05) continue;
    dx /= segLen; dz /= segLen;
    baseD = cum;
    const w = halfW;
    surface.quad(
      [a[0] + pa[0] * w, a[1] + pa[1] * w],
      [b[0] + pb[0] * w, b[1] + pb[1] * w],
      [b[0] - pb[0] * w, b[1] - pb[1] * w],
      [a[0] - pa[0] * w, a[1] - pa[1] * w]
    );
    cum += segLen;
  }

  const geom = surface.geometry();
  geom.setAttribute('aRouteUV', new THREE.Float32BufferAttribute(uvs, 2));
  return { geom, endDist: cum };
}

function makeEndpointPin(colorHex) {
  const g = new THREE.Group();
  const ring = new THREE.Mesh(
    new THREE.RingGeometry(2.2, 4.1, 24).rotateX(-Math.PI / 2),
    new THREE.MeshBasicMaterial({ color: colorHex, side: THREE.DoubleSide, transparent: true, opacity: 0.9, depthWrite: false })
  );
  ring.position.y = 0.95;
  ring.renderOrder = 14;
  g.add(ring);

  const stem = new THREE.Mesh(
    new THREE.CylinderGeometry(0.45, 0.25, 8.5, 10),
    new THREE.MeshStandardMaterial({ color: '#ffffff', roughness: 0.4 })
  );
  stem.position.y = 5.0;
  g.add(stem);

  const head = new THREE.Mesh(
    new THREE.SphereGeometry(2.35, 16, 12),
    new THREE.MeshStandardMaterial({ color: colorHex, roughness: 0.35, metalness: 0.08 })
  );
  head.position.y = 10.2;
  g.add(head);
  return g;
}

export function createWalkRouteRenderer(sampler) {
  const group = new THREE.Group();
  group.name = 'WalkRouteGroup';

  const ribbonsGroup = new THREE.Group();
  const beaconsGroup = new THREE.Group();
  group.add(ribbonsGroup, beaconsGroup);

  const startPin = makeEndpointPin('#16a34a');
  const endPin = makeEndpointPin('#dc2626');
  startPin.visible = false;
  endPin.visible = false;
  group.add(startPin, endPin);

  const beaconRingGeom = new THREE.RingGeometry(2.6, 4.7, 24).rotateX(-Math.PI / 2);
  const beaconDiscGeom = new THREE.CircleGeometry(2.6, 24).rotateX(-Math.PI / 2);
  const beaconHeadGeom = new THREE.SphereGeometry(1.75, 14, 10);
  const whiteBasicMat = new THREE.MeshBasicMaterial({ color: '#ffffff', side: THREE.DoubleSide, depthWrite: false });
  const darkBasicMat = new THREE.MeshBasicMaterial({ color: '#1e293b', side: THREE.DoubleSide, depthWrite: false });
  const transitMatCache = new Map();
  const beaconMatCache = new Map();

  function getTransitRibbonMat(colorHex) {
    const key = colorHex || '#6b3fa0';
    if (transitMatCache.has(key)) return transitMatCache.get(key);
    const mat = new THREE.ShaderMaterial({
      vertexShader: routeVert,
      fragmentShader: routeFrag,
      uniforms: { uColor: { value: new THREE.Color(key) }, uTime },
      side: THREE.DoubleSide,
      transparent: true,
      depthTest: true,
      depthWrite: false,
      toneMapped: false,
      polygonOffset: true,
      polygonOffsetUnits: -64,
      polygonOffsetFactor: -0.6,
    });
    transitMatCache.set(key, mat);
    return mat;
  }

  function getBeaconMat(colorHex) {
    const key = colorHex || '#6b3fa0';
    if (beaconMatCache.has(key)) return beaconMatCache.get(key);
    const mat = new THREE.MeshBasicMaterial({ color: key, side: THREE.DoubleSide, transparent: true, opacity: 0.96, depthWrite: false });
    beaconMatCache.set(key, mat);
    return mat;
  }

  function addStopBeacon(x, z, colorHex, kind = 'board') {
    const bg = new THREE.Group();
    const ring = new THREE.Mesh(beaconRingGeom, getBeaconMat(kind === 'transfer' ? '#f59e0b' : colorHex));
    ring.position.y = 1.25;
    ring.renderOrder = 15;
    const disc = new THREE.Mesh(beaconDiscGeom, kind === 'alight' ? darkBasicMat : whiteBasicMat);
    disc.position.y = 1.2;
    disc.renderOrder = 14;
    const head = new THREE.Mesh(beaconHeadGeom, getBeaconMat(kind === 'transfer' ? '#f59e0b' : colorHex));
    head.position.y = 6.2;
    bg.add(ring, disc, head);
    bg.userData.xz = [x, z];
    bg.position.set(x, sampler.sampleRaw(x, z) * currentExag, z);
    beaconsGroup.add(bg);
  }

  // Elevation profile hover marker (cyan glowing beacon)
  const hoverMarker = new THREE.Group();
  const hRing = new THREE.Mesh(
    new THREE.RingGeometry(2.4, 4.6, 24).rotateX(-Math.PI / 2),
    new THREE.MeshBasicMaterial({ color: '#06b6d4', side: THREE.DoubleSide, transparent: true, opacity: 0.92, depthWrite: false })
  );
  hRing.position.y = 1.15;
  hRing.renderOrder = 16;
  const hSphere = new THREE.Mesh(
    new THREE.SphereGeometry(2.1, 14, 10),
    new THREE.MeshBasicMaterial({ color: '#0891b2' })
  );
  hSphere.position.y = 6.2;
  hoverMarker.add(hRing, hSphere);
  hoverMarker.visible = false;
  group.add(hoverMarker);

  const uTime = { value: 0 };
  const walkMat = new THREE.ShaderMaterial({
    vertexShader: routeVert,
    fragmentShader: routeFrag,
    uniforms: { uColor: { value: new THREE.Color('#2563eb') }, uTime },
    side: THREE.DoubleSide,
    transparent: true,
    depthTest: true,
    depthWrite: false,
    toneMapped: false,
    polygonOffset: true,
    polygonOffsetUnits: -58,
    polygonOffsetFactor: -0.6,
  });
  const stepsMat = new THREE.ShaderMaterial({
    vertexShader: routeVert,
    fragmentShader: routeFrag,
    uniforms: { uColor: { value: new THREE.Color('#ea580c') }, uTime },
    side: THREE.DoubleSide,
    transparent: true,
    depthTest: true,
    depthWrite: false,
    toneMapped: false,
    polygonOffset: true,
    polygonOffsetUnits: -60,
    polygonOffsetFactor: -0.6,
  });

  let currentRoute = null;
  let currentPlan = null;
  let currentStartCoord = null;
  let currentEndCoord = null;
  let currentBoundsPts = null;
  let currentRailOverlay = null;
  let currentExag = 1.0;
  let hoverXZ = null;

  function clearRibbons() {
    while (ribbonsGroup.children.length) {
      const m = ribbonsGroup.children.pop();
      m.geometry?.dispose();
    }
    while (beaconsGroup.children.length) {
      beaconsGroup.remove(beaconsGroup.children[beaconsGroup.children.length - 1]);
    }
  }

  function positionPin(pin, coord) {
    if (!coord) { pin.visible = false; return; }
    const [x, z] = coord;
    pin.position.set(x, sampler.sampleRaw(x, z) * currentExag, z);
    pin.visible = true;
  }

  function addWalkChains(walkRes) {
    let cumD = 0;
    for (const chain of walkRes?.renderChains || []) {
      const { geom, endDist } = buildChainGeometry(chain.pts, sampler, cumD);
      cumD = endDist;
      if (!geom) continue;
      const mesh = new THREE.Mesh(geom, chain.isSteps ? stepsMat : walkMat);
      mesh.position.y = RIBBON_Y;
      mesh.scale.y = currentExag;
      mesh.renderOrder = chain.isSteps ? 12 : 11;
      ribbonsGroup.add(mesh);
    }
  }

  function setRoute(route) {
    clearRibbons();
    hoverMarker.visible = false;
    hoverXZ = null;
    currentPlan = null;
    currentRailOverlay = null;
    currentRoute = route && route.ok ? route : null;
    if (!currentRoute) {
      currentStartCoord = currentEndCoord = currentBoundsPts = null;
      startPin.visible = false;
      endPin.visible = false;
      return;
    }

    addWalkChains(currentRoute);
    currentStartCoord = currentRoute.startCoord;
    currentEndCoord = currentRoute.endCoord;
    currentBoundsPts = currentRoute.fullPts;
    positionPin(startPin, currentStartCoord);
    positionPin(endPin, currentEndCoord);
  }

  function setMultimodalPlan(plan) {
    clearRibbons();
    hoverMarker.visible = false;
    hoverXZ = null;
    currentRoute = null;
    currentPlan = plan || null;
    currentRailOverlay = null;
    if (!currentPlan) {
      currentStartCoord = currentEndCoord = currentBoundsPts = null;
      startPin.visible = false;
      endPin.visible = false;
      return;
    }

    const ptsAll = [];
    for (const wl of currentPlan.walkLegs || []) {
      addWalkChains(wl);
      for (const p of wl.fullPts || []) ptsAll.push(p);
    }

    const legs = currentPlan.transitLegs || [];
    for (let i = 0; i < legs.length; i++) {
      const leg = legs[i];
      if (leg.lanePts?.length >= 2) {
        const { geom } = buildChainGeometry(leg.lanePts, sampler, 0, 2.85);
        if (geom) {
          const mesh = new THREE.Mesh(geom, getTransitRibbonMat(leg.color));
          mesh.position.y = RIBBON_Y + 0.08;
          mesh.scale.y = currentExag;
          mesh.renderOrder = 13;
          ribbonsGroup.add(mesh);
        }
        for (const p of leg.lanePts) ptsAll.push(p);
      }
      if (leg.boardStop) {
        addStopBeacon(leg.boardStop.x, leg.boardStop.z, leg.color, i > 0 ? 'transfer' : 'board');
      }
      if (leg.alightStop) {
        addStopBeacon(leg.alightStop.x, leg.alightStop.z, leg.color, i < legs.length - 1 ? 'transfer' : 'alight');
      }
    }

    if (currentPlan.railEnd) {
      currentRailOverlay = { x: 341.5, z: 625.0, text: currentPlan.railEnd.badgeText || '東鐵綫 · 大學站' };
      ptsAll.push([341.5, 625.0]);
    } else if (currentPlan.railStartInfo?.trainLabel) {
      currentRailOverlay = { x: 341.5, z: 625.0, text: `東鐵 · ${currentPlan.railStartInfo.trainLabel}` };
      ptsAll.push([341.5, 625.0]);
    }

    const firstWl = currentPlan.walkLegs?.[0];
    const lastWl = currentPlan.walkLegs?.[currentPlan.walkLegs.length - 1];
    currentStartCoord = firstWl?.startCoord || (legs[0]?.boardStop ? [legs[0].boardStop.x, legs[0].boardStop.z] : null);
    currentEndCoord = lastWl?.endCoord || (legs[legs.length - 1]?.alightStop ? [legs[legs.length - 1].alightStop.x, legs[legs.length - 1].alightStop.z] : null);
    currentBoundsPts = ptsAll.length ? ptsAll : null;
    positionPin(startPin, currentStartCoord);
    positionPin(endPin, currentEndCoord);
  }

  function clear() {
    setRoute(null);
  }

  function setHoverPoint(x, z) {
    if (!Number.isFinite(x) || !Number.isFinite(z)) {
      hoverMarker.visible = false;
      hoverXZ = null;
      return;
    }
    hoverXZ = [x, z];
    hoverMarker.position.set(x, sampler.sampleRaw(x, z) * currentExag, z);
    hoverMarker.visible = true;
  }

  function setExaggeration(exag) {
    currentExag = exag;
    for (const m of ribbonsGroup.children) m.scale.y = exag;
    for (const bg of beaconsGroup.children) {
      const [x, z] = bg.userData.xz;
      bg.position.y = sampler.sampleRaw(x, z) * exag;
    }
    if (currentStartCoord) positionPin(startPin, currentStartCoord);
    if (currentEndCoord) positionPin(endPin, currentEndCoord);
    if (hoverXZ) setHoverPoint(hoverXZ[0], hoverXZ[1]);
  }

  function setVisible(visible) {
    group.visible = Boolean(visible);
  }

  function update(dt) {
    if ((!currentRoute && !currentPlan) || !group.visible) return;
    uTime.value = (uTime.value + Math.min(dt, 0.08)) % 1400;
  }

  function getBounds() {
    if (!currentBoundsPts?.length) return null;
    let minX = Infinity, maxX = -Infinity, minZ = Infinity, maxZ = -Infinity;
    for (const [x, z] of currentBoundsPts) {
      if (x < minX) minX = x; if (x > maxX) maxX = x;
      if (z < minZ) minZ = z; if (z > maxZ) maxZ = z;
    }
    const cx = (minX + maxX) * 0.5;
    const cz = (minZ + maxZ) * 0.5;
    const cy = sampler.sample(cx, cz, currentExag);
    return { cx, cy, cz, path: currentBoundsPts };
  }

  return {
    group,
    setRoute,
    setMultimodalPlan,
    clear,
    setHoverPoint,
    setExaggeration,
    setVisible,
    update,
    getBounds,
    getRailOverlay: () => (group.visible ? currentRailOverlay : null),
    hasRoute: () => Boolean((currentRoute || currentPlan) && group.visible),
  };
}
