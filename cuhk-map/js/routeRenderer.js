import * as THREE from 'three';
import { surfaceBuilder } from './surface.js';

const WALK_Y = 0.85;
const STEPS_Y = 0.88;
const TRANSIT_Y = 0.91;
const CAPSULE_RADIUS = 9.2; // Wide enough for zoomed-out overview stroke + white trim + navy halo

const routeVert = `
  attribute vec4 aLane;
  varying vec4 vLane;
  varying float vPixel;
  uniform float uViewHeight;
  void main() {
    vec4 eye = modelViewMatrix * vec4(position, 1.0);
    vLane = aLane;
    vPixel = -2.0 * eye.z / (uViewHeight * projectionMatrix[1][1]);
    gl_Position = projectionMatrix * eye;
  }
`;

// Matches routeSurface.js zoom-adaptive casing: dark navy halo, crisp white trim,
// vibrant route core, and animated forward chevrons that remain clear when zoomed out.
const routeFrag = `
  varying vec4 vLane;
  varying float vPixel;
  uniform vec3 uInk;
  uniform float uTime;
  uniform float uWidthScale;
  void main() {
    float u = vLane.x, v = abs(vLane.y);
    float d = length(vec2(max(max(-u, u - vLane.z), 0.0), v));
    float px = clamp(vPixel, 0.18, 2.55);
    float core = clamp(2.0 * px * uWidthScale, 1.38 * uWidthScale, 5.1 * uWidthScale);
    float trim = clamp(px, 0.42, 2.05);
    #if PASS == 0
      float radius = core + trim + max(0.36, 0.68 * px);
    #elif PASS == 1
      float radius = core + trim;
    #elif PASS == 2
      float radius = core;
    #else
      float spacing = max(22.0, core * 11.0);
      float speed = max(12.0, core * 4.5);
      float phase = mod(vLane.w - uTime * speed + spacing * 0.5, spacing) - spacing * 0.5;
      d = abs(phase + v * 0.95 - core * 0.25);
      float radius = core * 0.34;
      if (u < 0.0 || u > vLane.z || v > core * 0.76) discard;
    #endif
    float edge = clamp(fwidth(d) * 0.55, 0.02, 0.36);
    if (d >= radius + edge) discard;
    gl_FragColor = vec4(uInk, 1.0 - smoothstep(radius - edge, radius + edge, d));
    #include <colorspace_fragment>
  }
`;

function buildCapsuleGeometry(pts, sampler, startDist, r = CAPSULE_RADIUS) {
  if (!pts || pts.length < 2) return { geom: null, endDist: startDist };
  const clean = [];
  for (let i = 0; i < pts.length; i++) {
    if (!clean.length || Math.hypot(pts[i][0] - clean[clean.length - 1][0], pts[i][1] - clean[clean.length - 1][1]) > 0.05) {
      clean.push(pts[i]);
    }
  }
  if (clean.length < 2) return { geom: null, endDist: startDist };

  const laneCoords = [];
  let ax = 0, az = 0, dx = 1, dz = 0, segLen = 1, baseD = startDist;
  const surface = surfaceBuilder(sampler, (px, pz) => {
    const u = (px - ax) * dx + (pz - az) * dz;
    const v = (pz - az) * dx - (px - ax) * dz;
    laneCoords.push(u, v, segLen, baseD + u);
  });

  let cum = startDist;
  for (let i = 1; i < clean.length; i++) {
    ax = clean[i - 1][0];
    az = clean[i - 1][1];
    dx = clean[i][0] - ax;
    dz = clean[i][1] - az;
    segLen = Math.hypot(dx, dz);
    if (segLen < 0.05) continue;
    dx /= segLen;
    dz /= segLen;
    baseD = cum;
    const at = (u, v) => [ax + dx * u - dz * v, az + dz * u + dx * v];
    surface.quad(at(-r, r), at(segLen + r, r), at(segLen + r, -r), at(-r, -r));
    cum += segLen;
  }

  const geom = surface.geometry();
  geom.setAttribute('aLane', new THREE.Float32BufferAttribute(laneCoords, 4));
  return { geom, endDist: cum };
}

function makeEndpointPin(colorHex) {
  const g = new THREE.Group();
  const ring = new THREE.Mesh(
    new THREE.RingGeometry(2.4, 4.5, 24).rotateX(-Math.PI / 2),
    new THREE.MeshBasicMaterial({ color: colorHex, side: THREE.DoubleSide, transparent: true, opacity: 0.92, depthWrite: false })
  );
  ring.position.y = 1.05;
  ring.renderOrder = 24;
  g.add(ring);

  const stem = new THREE.Mesh(
    new THREE.CylinderGeometry(0.45, 0.25, 8.5, 10),
    new THREE.MeshStandardMaterial({ color: '#ffffff', roughness: 0.4 })
  );
  stem.position.y = 5.0;
  g.add(stem);

  const head = new THREE.Mesh(
    new THREE.SphereGeometry(2.45, 16, 12),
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

  const beaconRingGeom = new THREE.RingGeometry(2.7, 4.9, 24).rotateX(-Math.PI / 2);
  const beaconDiscGeom = new THREE.CircleGeometry(2.7, 24).rotateX(-Math.PI / 2);
  const beaconHeadGeom = new THREE.SphereGeometry(1.85, 14, 10);
  const whiteBasicMat = new THREE.MeshBasicMaterial({ color: '#ffffff', side: THREE.DoubleSide, depthWrite: false });
  const darkBasicMat = new THREE.MeshBasicMaterial({ color: '#1e293b', side: THREE.DoubleSide, depthWrite: false });
  const beaconMatCache = new Map();

  const uTime = { value: 0 };
  const uViewHeight = { value: 800 };
  const navyColor = new THREE.Color('#20263f');
  const whiteColor = new THREE.Color('#ffffff');
  const passMatCache = new Map();

  function getPassMaterials(colorHex, widthScale, polyUnits) {
    const key = `${colorHex}|${widthScale}|${polyUnits}`;
    if (passMatCache.has(key)) return passMatCache.get(key);
    const coreColor = new THREE.Color(colorHex || '#2563eb');
    const luma = coreColor.r * 0.2126 + coreColor.g * 0.7152 + coreColor.b * 0.0722;
    const inks = [navyColor, whiteColor, coreColor, luma > 0.38 ? navyColor : whiteColor];
    const mats = inks.map((ink, pass) =>
      new THREE.ShaderMaterial({
        vertexShader: routeVert,
        fragmentShader: routeFrag,
        defines: { PASS: pass },
        uniforms: {
          uInk: { value: ink },
          uTime,
          uViewHeight,
          uWidthScale: { value: widthScale },
        },
        side: THREE.DoubleSide,
        transparent: true,
        forceSinglePass: true,
        depthTest: true,
        depthWrite: false,
        toneMapped: false,
        polygonOffset: true,
        polygonOffsetUnits: polyUnits,
        polygonOffsetFactor: -0.5,
      })
    );
    passMatCache.set(key, mats);
    return mats;
  }

  function addLayeredRibbon(geom, colorHex, { y, baseOrder, widthScale, polyUnits }) {
    const mats = getPassMaterials(colorHex, widthScale, polyUnits);
    for (let pass = 0; pass < 4; pass++) {
      const mesh = new THREE.Mesh(geom, mats[pass]);
      mesh.position.y = y;
      mesh.scale.y = currentExag;
      mesh.renderOrder = baseOrder + pass;
      ribbonsGroup.add(mesh);
    }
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
    ring.renderOrder = 25;
    const disc = new THREE.Mesh(beaconDiscGeom, kind === 'alight' ? darkBasicMat : whiteBasicMat);
    disc.position.y = 1.2;
    disc.renderOrder = 24;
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
  hRing.renderOrder = 26;
  const hSphere = new THREE.Mesh(
    new THREE.SphereGeometry(2.1, 14, 10),
    new THREE.MeshBasicMaterial({ color: '#0891b2' })
  );
  hSphere.position.y = 6.2;
  hoverMarker.add(hRing, hSphere);
  hoverMarker.visible = false;
  group.add(hoverMarker);

  let currentRoute = null;
  let currentPlan = null;
  let currentStartCoord = null;
  let currentEndCoord = null;
  let currentBoundsPts = null;
  let currentRailOverlay = null;
  let currentExag = 1.0;
  let hoverXZ = null;

  function clearRibbons() {
    const disposed = new Set();
    while (ribbonsGroup.children.length) {
      const m = ribbonsGroup.children.pop();
      if (m.geometry && !disposed.has(m.geometry)) {
        disposed.add(m.geometry);
        m.geometry.dispose();
      }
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
      const { geom, endDist } = buildCapsuleGeometry(chain.pts, sampler, cumD);
      cumD = endDist;
      if (!geom) continue;
      if (chain.isSteps) {
        addLayeredRibbon(geom, '#ea580c', { y: STEPS_Y, baseOrder: 14, widthScale: 0.88, polyUnits: -58 });
      } else {
        addLayeredRibbon(geom, '#2563eb', { y: WALK_Y, baseOrder: 10, widthScale: 0.88, polyUnits: -54 });
      }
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
        const { geom } = buildCapsuleGeometry(leg.lanePts, sampler, 0);
        if (geom) {
          addLayeredRibbon(geom, leg.color || '#6b3fa0', { y: TRANSIT_Y, baseOrder: 18, widthScale: 1.0, polyUnits: -64 });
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

  function setViewHeight(height) {
    uViewHeight.value = Math.max(1, height || 800);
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
    setViewHeight,
    setVisible,
    update,
    getBounds,
    getRailOverlay: () => (group.visible ? currentRailOverlay : null),
    hasRoute: () => Boolean((currentRoute || currentPlan) && group.visible),
  };
}
