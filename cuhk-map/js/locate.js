import * as THREE from 'three';
import {
  wgs84ToMap,
  mapToWgs84,
  computeCampusBounds,
  isWithinCampusArea,
  verifyGeoTransform,
} from './geo.js';

/**
 * Lazy-loaded "Where Am I" (我在哪) Geolocation, Compass & 3D User Marker Module.
 *
 * Privacy guarantee:
 *   User coordinates stay strictly in ephemeral JS memory — never persisted to
 *   localStorage, never embedded in URLs, never uploaded, and in ?debug=1 only
 *   logged rounded to 0.001° (~110m).
 */

// Hong Kong magnetic declination (~3° West); applied strictly to magnetic-north sources.
export const MAGNETIC_DECLINATION_DEG = -3.0;

const DEG2RAD = Math.PI / 180;
const RAD2DEG = 180 / Math.PI;
const WATCH_OPTS = { enableHighAccuracy: true, maximumAge: 3000, timeout: 20000 };
const MAX_JUMP_SPEED_MPS = 15.0;
const LOW_ACC_THRESHOLD_M = 100.0;
const COMPASS_INTERVAL_MS = 50; // 20 Hz rate limit
const DEFAULT_HALF_CONE_DEG = 25.0; // 50° total fan angle

function clamp(v, lo, hi) {
  return v < lo ? lo : v > hi ? hi : v;
}

function wrapAngleDiffRad(from, to) {
  return Math.atan2(Math.sin(to - from), Math.cos(to - from));
}

function getScreenOrientationAngle() {
  if (typeof screen !== 'undefined' && screen.orientation && typeof screen.orientation.angle === 'number') {
    return screen.orientation.angle;
  }
  if (typeof window !== 'undefined' && typeof window.orientation === 'number') {
    return window.orientation;
  }
  return 0;
}

// --- 2D Point-to-Building-Footprint Distance (for "你在 XX 附近" < 30m check) ---
function pointInRing(x, z, ring) {
  let inside = false;
  for (let i = 0, j = ring.length - 1; i < ring.length; j = i++) {
    const xi = ring[i][0], zi = ring[i][1];
    const xj = ring[j][0], zj = ring[j][1];
    if ((zi > z) !== (zj > z) && x < ((xj - xi) * (z - zi)) / (zj - zi + 1e-12) + xi) {
      inside = !inside;
    }
  }
  return inside;
}

function distPointToSegSq(px, pz, ax, az, bx, bz) {
  const dx = bx - ax, dz = bz - az;
  const l2 = dx * dx + dz * dz;
  if (l2 < 1e-9) return (px - ax) * (px - ax) + (pz - az) * (pz - az);
  const t = clamp(((px - ax) * dx + (pz - az) * dz) / l2, 0, 1);
  const qx = ax + t * dx, qz = az + t * dz;
  return (px - qx) * (px - qx) + (pz - qz) * (pz - qz);
}

function distToPolygon(px, pz, ring) {
  if (!ring || ring.length < 3) return Infinity;
  if (pointInRing(px, pz, ring)) return 0;
  let bestSq = Infinity;
  for (let i = 0, j = ring.length - 1; i < ring.length; j = i++) {
    const d2 = distPointToSegSq(px, pz, ring[j][0], ring[j][1], ring[i][0], ring[i][1]);
    if (d2 < bestSq) bestSq = d2;
  }
  return Math.sqrt(bestSq);
}

// --- Procedural Canvas Textures for Blue Dot & Breathing Halo ---
function createBlueDotTexture() {
  const canvas = document.createElement('canvas');
  canvas.width = 128;
  canvas.height = 128;
  const ctx = canvas.getContext('2d');
  ctx.clearRect(0, 0, 128, 128);

  // Soft drop shadow
  const sh = ctx.createRadialGradient(64, 68, 22, 64, 68, 56);
  sh.addColorStop(0, 'rgba(15, 23, 42, 0.34)');
  sh.addColorStop(0.65, 'rgba(15, 23, 42, 0.14)');
  sh.addColorStop(1, 'rgba(15, 23, 42, 0)');
  ctx.fillStyle = sh;
  ctx.beginPath();
  ctx.arc(64, 68, 56, 0, Math.PI * 2);
  ctx.fill();

  // Crisp white outer border
  ctx.fillStyle = '#ffffff';
  ctx.beginPath();
  ctx.arc(64, 64, 44, 0, Math.PI * 2);
  ctx.fill();

  // Vibrant Apple-Maps style blue core
  const core = ctx.createRadialGradient(57, 56, 4, 64, 64, 34);
  core.addColorStop(0, '#52b2ff');
  core.addColorStop(0.55, '#0a84ff');
  core.addColorStop(1, '#0062e0');
  ctx.fillStyle = core;
  ctx.beginPath();
  ctx.arc(64, 64, 33, 0, Math.PI * 2);
  ctx.fill();

  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  return tex;
}

function createPulseTexture() {
  const canvas = document.createElement('canvas');
  canvas.width = 128;
  canvas.height = 128;
  const ctx = canvas.getContext('2d');
  const g = ctx.createRadialGradient(64, 64, 18, 64, 64, 62);
  g.addColorStop(0, 'rgba(59, 130, 246, 0.0)');
  g.addColorStop(0.52, 'rgba(59, 130, 246, 0.38)');
  g.addColorStop(0.82, 'rgba(59, 130, 246, 0.55)');
  g.addColorStop(1, 'rgba(59, 130, 246, 0.0)');
  ctx.fillStyle = g;
  ctx.fillRect(0, 0, 128, 128);
  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  return tex;
}

// --- Preallocated Terrain-Draped Accuracy Disc & Border (zero per-frame allocations) ---
function createDrapedAccuracyVisual() {
  const SEG = 36;
  // Center (1) + mid ring (SEG) + outer ring (SEG) = 1 + 2*SEG vertices
  const vertCount = 1 + SEG * 2;
  const fillPos = new Float32Array(vertCount * 3);
  const fillIdx = [];
  for (let i = 0; i < SEG; i++) {
    const ni = (i + 1) % SEG;
    const m0 = 1 + i, m1 = 1 + ni;
    const o0 = 1 + SEG + i, o1 = 1 + SEG + ni;
    fillIdx.push(0, m1, m0);
    fillIdx.push(m0, m1, o1);
    fillIdx.push(m0, o1, o0);
  }
  const fillGeo = new THREE.BufferGeometry();
  const fillAttr = new THREE.BufferAttribute(fillPos, 3).setUsage(THREE.DynamicDrawUsage);
  fillGeo.setAttribute('position', fillAttr);
  fillGeo.setIndex(fillIdx);

  const fillMat = new THREE.MeshBasicMaterial({
    color: '#2563eb',
    transparent: true,
    opacity: 0.14,
    side: THREE.DoubleSide,
    depthWrite: false,
    toneMapped: false,
    polygonOffset: true,
    polygonOffsetFactor: -1,
    polygonOffsetUnits: -75,
  });
  const fillMesh = new THREE.Mesh(fillGeo, fillMat);
  fillMesh.frustumCulled = false;
  fillMesh.renderOrder = 22;

  const ringPos = new Float32Array(SEG * 3);
  const ringGeo = new THREE.BufferGeometry();
  const ringAttr = new THREE.BufferAttribute(ringPos, 3).setUsage(THREE.DynamicDrawUsage);
  ringGeo.setAttribute('position', ringAttr);
  const ringMat = new THREE.LineBasicMaterial({
    color: '#3b82f6',
    transparent: true,
    opacity: 0.52,
    depthWrite: false,
    toneMapped: false,
  });
  const ringLine = new THREE.LineLoop(ringGeo, ringMat);
  ringLine.frustumCulled = false;
  ringLine.renderOrder = 23;

  // Precompute unit circle cosines & sines once
  const cosTable = new Float32Array(SEG);
  const sinTable = new Float32Array(SEG);
  for (let i = 0; i < SEG; i++) {
    const a = (i / SEG) * Math.PI * 2;
    cosTable[i] = Math.cos(a);
    sinTable[i] = Math.sin(a);
  }

  function updateGeometry(cx, cz, radius, sampler, exag) {
    const r = clamp(radius, 3, 600);
    const yOff = 0.96;
    const cy = sampler.sample(cx, cz, exag) + yOff;
    fillPos[0] = cx;
    fillPos[1] = cy;
    fillPos[2] = cz;
    for (let i = 0; i < SEG; i++) {
      const ca = cosTable[i], sa = sinTable[i];
      const mx = cx + ca * r * 0.5;
      const mz = cz + sa * r * 0.5;
      const ox = cx + ca * r;
      const oz = cz + sa * r;
      const mi = (1 + i) * 3;
      fillPos[mi] = mx;
      fillPos[mi + 1] = sampler.sample(mx, mz, exag) + yOff;
      fillPos[mi + 2] = mz;

      const oy = sampler.sample(ox, oz, exag) + yOff + 0.04;
      const oi = (1 + SEG + i) * 3;
      fillPos[oi] = ox;
      fillPos[oi + 1] = oy;
      fillPos[oi + 2] = oz;

      const ri = i * 3;
      ringPos[ri] = ox;
      ringPos[ri + 1] = oy + 0.05;
      ringPos[ri + 2] = oz;
    }
    fillAttr.needsUpdate = true;
    ringAttr.needsUpdate = true;
  }

  return { fillMesh, ringLine, fillMat, ringMat, updateGeometry };
}

// --- Gradient Heading Fan Cone (points along local -Z = North at rotation.y = 0) ---
function createHeadingFanMesh() {
  const geo = new THREE.PlaneGeometry(2, 2);
  geo.rotateX(-Math.PI / 2);
  const uniforms = {
    uHalfAngle: { value: DEFAULT_HALF_CONE_DEG * DEG2RAD },
    uColor: { value: new THREE.Color('#0a84ff') },
    uOpacity: { value: 0.78 },
  };
  const mat = new THREE.ShaderMaterial({
    uniforms,
    transparent: true,
    depthTest: false,
    depthWrite: false,
    side: THREE.DoubleSide,
    toneMapped: false,
    vertexShader: `
      varying vec2 vXZ;
      void main() {
        vXZ = position.xz;
        gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0);
      }
    `,
    fragmentShader: `
      uniform float uHalfAngle;
      uniform vec3 uColor;
      uniform float uOpacity;
      varying vec2 vXZ;
      void main() {
        float r = length(vXZ);
        if (r > 1.0 || r < 0.05) discard;
        // Forward direction in local plane is -Z (0, -1)
        vec2 dir = vXZ / max(r, 1e-4);
        float ang = acos(clamp(-dir.y, -1.0, 1.0));
        float edge = 1.0 - smoothstep(uHalfAngle * 0.65, uHalfAngle, ang);
        float radial = pow(1.0 - r, 1.08) * smoothstep(0.05, 0.18, r);
        float alpha = edge * radial * uOpacity;
        if (alpha < 0.008) discard;
        gl_FragColor = vec4(uColor, alpha);
      }
    `,
  });
  const mesh = new THREE.Mesh(geo, mat);
  mesh.name = 'UserHeadingFan';
  mesh.renderOrder = 24;
  mesh.visible = false;
  return { mesh, uniforms };
}

/**
 * Factory creating the lazy-loaded geolocation + compass + 3D visual controller.
 */
export function createLocationController({
  scene,
  sampler,
  featuresData,
  mapCtrl,
  debugMode = false,
  onStateChange,
  onPositionUpdate,
  onToast,
  onInvalidate,
}) {
  const meta = featuresData?.meta || null;
  const campusBounds = computeCampusBounds(featuresData?.campusOutline);
  const campusBuildings = (featuresData?.buildings || []).filter((b) => b.campus && b.o && b.o.length >= 3);

  // Precompute building bounding boxes once for fast nearest-building lookup
  const namedBldgBoxes = campusBuildings
    .filter((b) => b.zh || b.en)
    .map((b) => {
      let xMin = Infinity, xMax = -Infinity, zMin = Infinity, zMax = -Infinity;
      for (const [px, pz] of b.o) {
        if (px < xMin) xMin = px;
        if (px > xMax) xMax = px;
        if (pz < zMin) zMin = pz;
        if (pz > zMax) zMax = pz;
      }
      return { b, xMin, xMax, zMin, zMax };
    });

  const diningBuildings = campusBuildings.filter((b) => b.restaurants && b.restaurants.length > 0);

  if (debugMode) {
    const geoCheck = verifyGeoTransform(featuresData?.buildings, meta);
    console.group('[CUHK Geo Self-Check]');
    console.log('Origin:', geoCheck.origin, 'RoundTripErrDeg:', geoCheck.roundTripErrDeg);
    console.table(geoCheck.landmarks);
    console.log('All geo assertions passed:', geoCheck.ok);
    console.groupEnd();
  }

  // --- 3D Group (lazily created right here inside locate.js) ---
  const group = new THREE.Group();
  group.name = 'UserLocationGroup';
  group.visible = false;

  const accuracyVis = createDrapedAccuracyVisual();
  group.add(accuracyVis.fillMesh, accuracyVis.ringLine);

  const headingFan = createHeadingFanMesh();
  group.add(headingFan.mesh);

  const pulseMat = new THREE.SpriteMaterial({
    map: createPulseTexture(),
    color: '#3b82f6',
    transparent: true,
    opacity: 0,
    depthTest: false,
    depthWrite: false,
    toneMapped: false,
  });
  const pulseSprite = new THREE.Sprite(pulseMat);
  pulseSprite.name = 'UserLocationPulse';
  pulseSprite.renderOrder = 25;
  group.add(pulseSprite);

  const dotMat = new THREE.SpriteMaterial({
    map: createBlueDotTexture(),
    color: '#ffffff',
    transparent: true,
    opacity: 1,
    depthTest: false,
    depthWrite: false,
    toneMapped: false,
  });
  const dotSprite = new THREE.Sprite(dotMat);
  dotSprite.name = 'UserLocationDot';
  dotSprite.renderOrder = 26;
  group.add(dotSprite);

  // Invisible pick sphere centered on the blue dot for click-to-inspect
  const dotHitMesh = new THREE.Mesh(
    new THREE.SphereGeometry(1, 10, 8),
    new THREE.MeshBasicMaterial({ visible: false })
  );
  dotHitMesh.name = 'UserLocationHit';
  group.add(dotHitMesh);

  scene.add(group);

  // --- Internal State (strictly in-memory; never stored to localStorage) ---
  // 'off' | 'locating' | 'follow' | 'heading' | 'free'
  let state = 'off';
  let watchId = null;
  let pausedByHidden = false;
  let suppressed = false; // true during Driver View
  let exaggeration = 1.0;
  let nightFactor = 0.0;
  let privacyNoticeShown = false;

  let hasFix = false;
  let inCampus = false;
  let outOfBoundsNotified = false;
  let lastLowAccToastMs = 0;

  // Raw previous sample for jump-speed rejection
  let prevRawX = 0, prevRawZ = 0, prevRawTimeMs = 0, hasPrevRaw = false;

  // Filtered target & smoothly interpolated display state
  let targetX = 0, targetZ = 0, targetAcc = 20;
  let dispX = 0, dispZ = 0, dispAcc = 20;
  let lastDrapedX = NaN, lastDrapedZ = NaN, lastDrapedAcc = NaN, lastDrapedExag = NaN;
  let lastDotScreenScale = NaN;

  // Pulse animation burst timer (runs ~3.6s after each fix/activation, then rests to preserve idle skip)
  let pulseRemaining = 0;
  let pulsePhase = 0;

  // Heading / compass state
  let hasCompassSensor = false;
  let compassDenied = false;
  let hasHeadingVal = false;
  let targetHeadingRad = 0;
  let dispHeadingRad = 0;
  let headingHalfConeRad = DEFAULT_HALF_CONE_DEG * DEG2RAD;
  let lastCompassEventMs = 0;
  let orientationListenerType = null; // 'absolute' | 'standard' | null

  // Waiters for one-shot fix promises (e.g. "📍 我的位置" or #route=from:me)
  const pendingFixResolvers = [];

  // Mock GPS / mock walk state (strictly ?debug=1)
  let mockGpsActive = false;
  let mockWalkState = null;

  // Scratch vectors (zero per-frame allocations)
  const _dotPos = new THREE.Vector3();
  const _camPos = new THREE.Vector3();

  function setState(next) {
    if (state === next) return;
    state = next;
    syncGroupVisibility();
    onStateChange?.({
      state,
      hasFix,
      inCampus,
      hasHeading: hasHeadingVal,
      isMockWalking: Boolean(mockWalkState),
    });
    onInvalidate?.();
  }

  function syncGroupVisibility() {
    group.visible = !suppressed && state !== 'off' && hasFix && inCampus;
    headingFan.mesh.visible = group.visible && hasHeadingVal;
  }

  function triggerPulseBurst(durationSec = 3.6) {
    pulseRemaining = Math.max(pulseRemaining, durationSec);
    onInvalidate?.();
  }

  function resolvePendingFixes(result) {
    while (pendingFixResolvers.length) {
      const fn = pendingFixResolvers.shift();
      try { fn(result); } catch { /* ignore */ }
    }
  }

  // --- Compass Orientation Listeners ---
  function onDeviceOrientation(e) {
    const now = performance.now();
    if (now - lastCompassEventMs < COMPASS_INTERVAL_MS) return;

    const screenAngle = getScreenOrientationAngle();
    let headingDeg = null;
    let halfConeDeg = DEFAULT_HALF_CONE_DEG;

    if (typeof e.webkitCompassHeading === 'number' && !Number.isNaN(e.webkitCompassHeading)) {
      // iOS Safari magnetic north heading + HK magnetic declination + screen rotation
      headingDeg = (e.webkitCompassHeading + MAGNETIC_DECLINATION_DEG + screenAngle + 720) % 360;
      if (typeof e.webkitCompassAccuracy === 'number' && e.webkitCompassAccuracy > 0 && e.webkitCompassAccuracy < 180) {
        halfConeDeg = clamp(e.webkitCompassAccuracy, 12, 48);
      }
      hasCompassSensor = true;
    } else if (typeof e.alpha === 'number' && !Number.isNaN(e.alpha)) {
      if (orientationListenerType === 'absolute' || e.absolute === true) {
        // Android / standard absolute orientation (magnetic north) -> true north
        headingDeg = (360 - e.alpha + MAGNETIC_DECLINATION_DEG + screenAngle + 720) % 360;
        hasCompassSensor = true;
      }
    }

    if (headingDeg === null) return;
    lastCompassEventMs = now;
    const rad = headingDeg * DEG2RAD;
    if (!hasHeadingVal) {
      dispHeadingRad = rad;
      hasHeadingVal = true;
      syncGroupVisibility();
      onStateChange?.({ state, hasFix, inCampus, hasHeading: true, isMockWalking: Boolean(mockWalkState) });
    }
    targetHeadingRad = rad;
    headingHalfConeRad = halfConeDeg * DEG2RAD;
    headingFan.uniforms.uHalfAngle.value = headingHalfConeRad;
    onInvalidate?.();
  }

  function attachCompassListeners() {
    if (orientationListenerType || typeof window === 'undefined' || compassDenied) return;
    if ('ondeviceorientationabsolute' in window) {
      orientationListenerType = 'absolute';
      window.addEventListener('deviceorientationabsolute', onDeviceOrientation, true);
    } else if ('DeviceOrientationEvent' in window) {
      orientationListenerType = 'standard';
      window.addEventListener('deviceorientation', onDeviceOrientation, true);
    }
  }

  function detachCompassListeners() {
    if (!orientationListenerType || typeof window === 'undefined') return;
    if (orientationListenerType === 'absolute') {
      window.removeEventListener('deviceorientationabsolute', onDeviceOrientation, true);
    } else {
      window.removeEventListener('deviceorientation', onDeviceOrientation, true);
    }
    orientationListenerType = null;
  }

  // --- Core Geolocation Fix Pipeline ---
  function handleRawFix({ lat, lon, accuracy = 15, heading = null, speed = null, timestamp = Date.now(), isMock = false }) {
    if (state === 'off') return;
    if (!Number.isFinite(lat) || !Number.isFinite(lon)) return;

    if (debugMode) {
      // Privacy rule: even in ?debug=1, round logged coordinates to 0.001° (~110m)
      console.log(
        `[CUHK Locate] fix (~${lat.toFixed(3)}, ~${lon.toFixed(3)}) acc=${Math.round(accuracy)}m` +
        (heading != null ? ` hdg=${Math.round(heading)}°` : '')
      );
    }

    const mapped = wgs84ToMap(lat, lon, meta);
    const area = isWithinCampusArea(mapped.x, mapped.z, campusBounds);

    if (!area.inside) {
      inCampus = false;
      syncGroupVisibility();
      if (!outOfBoundsNotified) {
        outOfBoundsNotified = true;
        onToast?.('你目前不在中大範圍內', 'warn', 4200);
      }
      resolvePendingFixes({ ok: false, reason: '你目前不在中大範圍內' });
      onInvalidate?.();
      return;
    }

    const wasOutside = outOfBoundsNotified;
    outOfBoundsNotified = false;
    inCampus = true;

    const acc = Math.max(3, Number.isFinite(accuracy) ? accuracy : 20);
    const nowMs = Number.isFinite(timestamp) ? timestamp : Date.now();

    // Reject impossible jump spikes (> 15 m/s) unless mock or first fix after resume
    if (!isMock && hasPrevRaw && nowMs > prevRawTimeMs + 50) {
      const dtSec = (nowMs - prevRawTimeMs) / 1000;
      const jumpDist = Math.hypot(mapped.x - prevRawX, mapped.z - prevRawZ);
      if (jumpDist / dtSec > MAX_JUMP_SPEED_MPS) {
        if (debugMode) console.log(`[CUHK Locate] discarded jump spike (${(jumpDist / dtSec).toFixed(1)} m/s)`);
        return;
      }
    }
    prevRawX = mapped.x;
    prevRawZ = mapped.z;
    prevRawTimeMs = nowMs;
    hasPrevRaw = true;

    const isFirstFix = !hasFix;
    if (isFirstFix) {
      targetX = dispX = mapped.x;
      targetZ = dispZ = mapped.z;
      targetAcc = dispAcc = acc;
      hasFix = true;
    } else {
      // Accuracy-weighted smoothing (higher precision -> stronger weight)
      const prevVar = targetAcc * targetAcc;
      const newVar = acc * acc;
      const w = isMock ? 0.85 : clamp(prevVar / (prevVar + newVar), 0.18, 0.88);
      targetX += (mapped.x - targetX) * w;
      targetZ += (mapped.z - targetZ) * w;
      targetAcc += (acc - targetAcc) * 0.45;
    }

    // Low accuracy warning (> 100m), rate-limited to avoid spamming
    if (acc > LOW_ACC_THRESHOLD_M && nowMs - lastLowAccToastMs > 18000) {
      lastLowAccToastMs = nowMs;
      onToast?.('定位精度較低（室內或訊號弱）', 'warn', 3800);
    }

    // Heading fallback from GPS movement vector (true north — NO magnetic declination!)
    if (
      (isMock && Number.isFinite(heading)) ||
      (!hasCompassSensor && Number.isFinite(heading) && Number.isFinite(speed) && speed > 1.0)
    ) {
      const rad = (((heading % 360) + 360) % 360) * DEG2RAD;
      if (!hasHeadingVal) {
        dispHeadingRad = rad;
        hasHeadingVal = true;
      }
      targetHeadingRad = rad;
      headingHalfConeRad = DEFAULT_HALF_CONE_DEG * DEG2RAD;
      headingFan.uniforms.uHalfAngle.value = headingHalfConeRad;
    }

    syncGroupVisibility();
    triggerPulseBurst(3.2);

    if (state === 'locating' || wasOutside) {
      setState('follow');
      mapCtrl.flyTo({
        x: targetX,
        z: targetZ,
        distance: 260,
        durationMs: 760,
      });
    } else {
      onStateChange?.({
        state,
        hasFix,
        inCampus,
        hasHeading: hasHeadingVal,
        isMockWalking: Boolean(mockWalkState),
      });
    }

    const posPayload = {
      x: targetX,
      z: targetZ,
      elev: sampler.sampleRaw(targetX, targetZ),
      accuracy: targetAcc,
    };
    resolvePendingFixes({ ok: true, ...posPayload });
    onPositionUpdate?.(posPayload);
    onInvalidate?.();
  }

  function handleGeoError(err) {
    if (state === 'off') return;
    const code = err?.code;
    if (code === 1) {
      // PERMISSION_DENIED
      onToast?.(
        '定位權限已被拒絕。請在瀏覽器網址列或系統「設定 → 隱私權 → 定位服務」中重新允許定位存取。',
        'error',
        6500
      );
      resolvePendingFixes({ ok: false, reason: '定位權限已被拒絕' });
      stop({ silent: true });
    } else if (code === 2) {
      onToast?.('無法取得位置訊號（POSITION_UNAVAILABLE），請移至開闊處後再點擊定位重試。', 'warn', 4800);
      resolvePendingFixes({ ok: false, reason: '暫時無法取得位置訊號' });
      if (!hasFix) setState('off');
    } else if (code === 3) {
      onToast?.('定位請求逾時，請稍後再次點擊定位按鈕重試。', 'warn', 4500);
      resolvePendingFixes({ ok: false, reason: '定位逾時' });
      if (!hasFix) setState('off');
    } else {
      onToast?.('定位時發生未知錯誤，請稍後重試。', 'warn', 4000);
      resolvePendingFixes({ ok: false, reason: '定位失敗' });
      if (!hasFix) setState('off');
    }
  }

  function startWatch() {
    if (watchId !== null || mockGpsActive) return;
    if (!navigator.geolocation) {
      onToast?.('此瀏覽器不支援定位功能', 'error', 4000);
      setState('off');
      return;
    }
    hasPrevRaw = false;
    watchId = navigator.geolocation.watchPosition(
      (pos) => {
        const c = pos.coords;
        handleRawFix({
          lat: c.latitude,
          lon: c.longitude,
          accuracy: c.accuracy,
          heading: c.heading,
          speed: c.speed,
          timestamp: pos.timestamp,
        });
      },
      handleGeoError,
      WATCH_OPTS
    );
  }

  function clearGeoWatch() {
    if (watchId !== null && navigator.geolocation) {
      navigator.geolocation.clearWatch(watchId);
    }
    watchId = null;
  }

  // Pause GPS & compass when tab/page goes into background; resume automatically on return
  function onVisibilityChange() {
    if (state === 'off') return;
    if (document.hidden) {
      pausedByHidden = true;
      clearGeoWatch();
      detachCompassListeners();
    } else if (pausedByHidden) {
      pausedByHidden = false;
      hasPrevRaw = false; // reset jump detector after lock-screen resume
      if (!mockGpsActive) startWatch();
      if (!compassDenied) attachCompassListeners();
    }
  }
  document.addEventListener('visibilitychange', onVisibilityChange);

  // --- Public Lifecycle & Controls ---
  function start({ orientationPermPromise = null, mockCoords = null } = {}) {
    if (!privacyNoticeShown) {
      privacyNoticeShown = true;
      onToast?.('位置只在本機使用，不會上傳', 'info', 3400);
    }

    if (orientationPermPromise && typeof orientationPermPromise.then === 'function') {
      orientationPermPromise.then((res) => {
        if (res === 'granted') {
          compassDenied = false;
          if (state !== 'off') attachCompassListeners();
        } else {
          compassDenied = true;
        }
      });
    } else if (!compassDenied) {
      attachCompassListeners();
    }

    if (state === 'off') {
      hasFix = false;
      inCampus = false;
      outOfBoundsNotified = false;
      hasPrevRaw = false;
      setState('locating');
    }

    if (debugMode && mockCoords) {
      mockGpsActive = true;
      handleRawFix({
        lat: mockCoords.lat,
        lon: mockCoords.lon,
        heading: mockCoords.heading,
        accuracy: mockCoords.accuracy ?? 12,
        speed: mockCoords.heading != null ? 1.4 : 0,
        isMock: true,
      });
    } else if (!mockGpsActive) {
      startWatch();
    }
  }

  function stop({ silent = false } = {}) {
    stopMockWalk();
    clearGeoWatch();
    detachCompassListeners();
    mockGpsActive = false;
    pausedByHidden = false;
    hasFix = false;
    inCampus = false;
    hasPrevRaw = false;
    outOfBoundsNotified = false;
    pulseRemaining = 0;
    setState('off');
    resolvePendingFixes({ ok: false, reason: '已關閉定位' });
    if (!silent) onToast?.('已關閉定位', 'info', 2000);
  }

  function cycleMode({ orientationPermPromise = null, mockCoords = null } = {}) {
    if (state === 'off') {
      start({ orientationPermPromise, mockCoords });
      return;
    }
    if (state === 'locating') {
      if (debugMode && mockCoords) start({ mockCoords });
      return;
    }
    if (!hasFix || !inCampus) {
      if (outOfBoundsNotified) onToast?.('你目前不在中大範圍內', 'warn', 3500);
      return;
    }
    if (state === 'free') {
      setState('follow');
      mapCtrl.flyTo({
        x: dispX,
        z: dispZ,
        distance: Math.min(mapCtrl.target.distance, 320),
        durationMs: 560,
      });
      triggerPulseBurst(2.2);
      return;
    }
    if (state === 'follow') {
      if (hasHeadingVal) {
        setState('heading');
        triggerPulseBurst(2.0);
      } else {
        // Heading unavailable: skip heading-up mode, gently re-center
        mapCtrl.flyTo({ x: dispX, z: dispZ, durationMs: 480 });
        triggerPulseBurst(1.8);
      }
      return;
    }
    if (state === 'heading') {
      setState('follow');
    }
  }

  function onUserManualInteract() {
    if (state === 'follow' || state === 'heading') {
      setState('free');
    }
  }

  function requestCurrentPosition({ orientationPermPromise = null, mockCoords = null } = {}) {
    if (hasFix && inCampus && state !== 'off') {
      return Promise.resolve({
        ok: true,
        x: targetX,
        z: targetZ,
        elev: sampler.sampleRaw(targetX, targetZ),
        accuracy: targetAcc,
      });
    }
    return new Promise((resolve) => {
      pendingFixResolvers.push(resolve);
      if (state === 'off') start({ orientationPermPromise, mockCoords });
    });
  }

  // --- Proximity Info for Blue-Dot Popup Card ---
  function getLocationInfo() {
    if (!hasFix || !inCampus) return null;
    const x = dispX, z = dispZ;
    const elev = sampler.sampleRaw(x, z);

    // Nearest named campus building by actual outer polygon distance (< 30m)
    let nearBldg = null;
    let nearDist = 30.0;
    for (let i = 0; i < namedBldgBoxes.length; i++) {
      const item = namedBldgBoxes[i];
      const bdx = Math.max(0, item.xMin - x, x - item.xMax);
      const bdz = Math.max(0, item.zMin - z, z - item.zMax);
      if (bdx * bdx + bdz * bdz >= nearDist * nearDist) continue;
      const d = distToPolygon(x, z, item.b.o);
      if (d < nearDist) {
        nearDist = d;
        nearBldg = item.b;
      }
    }

    // Nearby dining buildings sorted by distance
    const nearbyDining = diningBuildings
      .map((b) => ({ b, distM: Math.hypot(b.cx - x, b.cz - z) }))
      .sort((a, c) => a.distM - c.distM)
      .slice(0, 5);

    return {
      x,
      z,
      elev,
      accuracy: targetAcc,
      nearestBuilding: nearBldg,
      nearestBuildingDistM: nearBldg ? nearDist : null,
      nearbyDining,
      state,
      hasHeading: hasHeadingVal,
    };
  }

  // --- Per-Frame Update (zero allocations; returns true ONLY when scene needs redraw) ---
  function update(dt, camera, viewportHeight) {
    let dirty = false;
    const safeDt = Math.min(0.08, Math.max(0.001, dt));

    // Advance ?debug=1 mock walk along planned route (1.4 m/s)
    if (mockWalkState && state !== 'off') {
      const mw = mockWalkState;
      mw.dist += mw.speed * safeDt;
      if (mw.dist >= mw.totalLen) {
        mw.dist = mw.totalLen;
        stopMockWalk();
      }
      mw.emitAccum += safeDt;
      if (mw.emitAccum >= 0.35 || !mockWalkState) {
        if (mockWalkState) mw.emitAccum = 0;
        let segIdx = 0;
        while (segIdx < mw.cum.length - 2 && mw.cum[segIdx + 1] < mw.dist) segIdx++;
        const a = mw.pts[segIdx], b = mw.pts[segIdx + 1];
        const segLen = Math.max(1e-4, mw.cum[segIdx + 1] - mw.cum[segIdx]);
        const frac = clamp((mw.dist - mw.cum[segIdx]) / segLen, 0, 1);
        const wx = a[0] + (b[0] - a[0]) * frac;
        const wz = a[1] + (b[1] - a[1]) * frac;
        const hdgDeg = ((Math.atan2(b[0] - a[0], -(b[1] - a[1])) * RAD2DEG) + 360) % 360;
        const wgs = mapToWgs84(wx, wz, meta);
        handleRawFix({
          lat: wgs.lat,
          lon: wgs.lon,
          accuracy: 8,
          heading: hdgDeg,
          speed: mw.speed,
          isMock: true,
        });
        dirty = true;
      }
    }

    if (!group.visible) return dirty;

    // 1. Smoothly interpolate visual blue dot position & accuracy
    const posAlpha = 1 - Math.exp(-8.5 * safeDt);
    const dx = targetX - dispX;
    const dz = targetZ - dispZ;
    if (Math.abs(dx) + Math.abs(dz) > 0.015) {
      dispX += dx * posAlpha;
      dispZ += dz * posAlpha;
      dirty = true;
    } else if (dx !== 0 || dz !== 0) {
      dispX = targetX;
      dispZ = targetZ;
      dirty = true;
    }

    const da = targetAcc - dispAcc;
    if (Math.abs(da) > 0.05) {
      dispAcc += da * posAlpha;
      dirty = true;
    }

    // 2. Smoothly interpolate heading across 0/360°
    if (hasHeadingVal) {
      const hDiff = wrapAngleDiffRad(dispHeadingRad, targetHeadingRad);
      if (Math.abs(hDiff) > 0.002) {
        dispHeadingRad += hDiff * (1 - Math.exp(-12 * safeDt));
        dirty = true;
      }
      headingFan.mesh.rotation.y = -dispHeadingRad;
    }

    // 3. Position blue dot, fan, and hit sphere on terrain
    const groundY = sampler.sample(dispX, dispZ, exaggeration);
    const dotY = groundY + 1.6;
    _dotPos.set(dispX, dotY, dispZ);
    dotSprite.position.copy(_dotPos);
    pulseSprite.position.copy(_dotPos);
    dotHitMesh.position.copy(_dotPos);
    headingFan.mesh.position.set(dispX, groundY + 1.15, dispZ);

    // Fixed screen-space size (~16px dot diameter, ~46px fan radius)
    _camPos.copy(camera.position);
    const camDist = Math.max(10, _camPos.distanceTo(_dotPos));
    const worldPerPx =
      (2.0 * camDist * Math.tan(camera.fov * 0.5 * DEG2RAD)) / Math.max(1, viewportHeight);
    const dotScale = worldPerPx * 24.0; // canvas circle fills ~68% of 128px -> ~16px dot
    if (!Number.isFinite(lastDotScreenScale) || Math.abs(dotScale - lastDotScreenScale) / Math.max(0.01, lastDotScreenScale) > 0.004) {
      lastDotScreenScale = dotScale;
      dirty = true;
    }
    dotSprite.scale.set(dotScale, dotScale, 1);
    const hitR = Math.max(4, worldPerPx * 18.0);
    dotHitMesh.scale.set(hitR, hitR, hitR);

    const fanRadius = clamp(worldPerPx * 76.0, 18, 125);
    headingFan.mesh.scale.set(fanRadius, 1, fanRadius);

    // 4. Breathing pulse animation (bounded burst so stationary mode stops redrawing)
    if (pulseRemaining > 0) {
      pulseRemaining = Math.max(0, pulseRemaining - safeDt);
      pulsePhase = (pulsePhase + safeDt * 0.62) % 1.0;
      const pScale = dotScale * (0.95 + pulsePhase * 1.55);
      const fadeEnvelope = Math.min(1, pulseRemaining / 0.6);
      pulseSprite.scale.set(pScale, pScale, 1);
      pulseMat.opacity = Math.sin(pulsePhase * Math.PI) * 0.62 * fadeEnvelope;
      pulseSprite.visible = pulseMat.opacity > 0.01;
      dirty = true;
    } else if (pulseSprite.visible) {
      pulseSprite.visible = false;
      pulseMat.opacity = 0;
      dirty = true;
    }

    // 5. Re-drape accuracy circle only when center, radius, or exaggeration changed
    if (
      !Number.isFinite(lastDrapedX) ||
      Math.abs(dispX - lastDrapedX) > 0.05 ||
      Math.abs(dispZ - lastDrapedZ) > 0.05 ||
      Math.abs(dispAcc - lastDrapedAcc) > 0.1 ||
      lastDrapedExag !== exaggeration
    ) {
      accuracyVis.updateGeometry(dispX, dispZ, dispAcc, sampler, exaggeration);
      lastDrapedX = dispX;
      lastDrapedZ = dispZ;
      lastDrapedAcc = dispAcc;
      lastDrapedExag = exaggeration;
      dirty = true;
    }

    // 6. Camera follow (only translates focus + optional heading azimuth; never overrides zoom/pitch)
    if (!suppressed && (state === 'follow' || state === 'heading')) {
      const targetAz = state === 'heading' && hasHeadingVal ? -dispHeadingRad : null;
      if (mapCtrl.followPoint(dispX, groundY, dispZ, safeDt, targetAz)) {
        dirty = true;
      }
    }

    return dirty;
  }

  function setExaggeration(exag) {
    exaggeration = exag;
    lastDrapedExag = NaN;
    onInvalidate?.();
  }

  function setNightFactor(t) {
    nightFactor = clamp(t || 0, 0, 1);
    accuracyVis.fillMat.opacity = 0.14 + nightFactor * 0.09;
    accuracyVis.ringMat.color.set(nightFactor > 0.5 ? '#60a5fa' : '#3b82f6');
    accuracyVis.ringMat.opacity = 0.52 + nightFactor * 0.24;
    headingFan.uniforms.uColor.value.set(nightFactor > 0.5 ? '#38bdf8' : '#0a84ff');
    headingFan.uniforms.uOpacity.value = 0.76 + nightFactor * 0.16;
    onInvalidate?.();
  }

  function setSuppressed(v) {
    suppressed = Boolean(v);
    syncGroupVisibility();
    onInvalidate?.();
  }

  function pickHit(raycaster) {
    if (!group.visible) return false;
    return raycaster.intersectObject(dotHitMesh, false).length > 0;
  }

  // --- ?debug=1 Mock GPS & Mock Walk Helpers ---
  function injectMockPosition(lat, lon, headingDeg = null, accuracy = 12) {
    if (!debugMode) return;
    mockGpsActive = true;
    if (state === 'off') {
      hasFix = false;
      inCampus = false;
      outOfBoundsNotified = false;
      setState('locating');
    }
    handleRawFix({
      lat,
      lon,
      accuracy,
      heading: headingDeg,
      speed: headingDeg != null ? 1.4 : 0,
      isMock: true,
    });
  }

  function injectMockError(code) {
    if (!debugMode) return;
    if (state === 'off') setState('locating');
    handleGeoError({ code });
  }

  function startMockWalk(pts, speedMps = 1.4) {
    if (!debugMode || !pts || pts.length < 2) return false;
    const cum = [0];
    let total = 0;
    for (let i = 1; i < pts.length; i++) {
      total += Math.hypot(pts[i][0] - pts[i - 1][0], pts[i][1] - pts[i - 1][1]);
      cum.push(total);
    }
    if (total < 1) return false;
    mockGpsActive = true;
    clearGeoWatch();
    mockWalkState = { pts, cum, totalLen: total, dist: 0, speed: speedMps, emitAccum: 0.4 };
    if (state === 'off') setState('locating');
    // Emit starting point immediately
    const wgs = mapToWgs84(pts[0][0], pts[0][1], meta);
    const hdgDeg = ((Math.atan2(pts[1][0] - pts[0][0], -(pts[1][1] - pts[0][1])) * RAD2DEG) + 360) % 360;
    handleRawFix({ lat: wgs.lat, lon: wgs.lon, accuracy: 8, heading: hdgDeg, speed: speedMps, isMock: true });
    onStateChange?.({ state, hasFix, inCampus, hasHeading: hasHeadingVal, isMockWalking: true });
    onInvalidate?.();
    return true;
  }

  function stopMockWalk() {
    if (!mockWalkState) return;
    mockWalkState = null;
    onStateChange?.({ state, hasFix, inCampus, hasHeading: hasHeadingVal, isMockWalking: false });
    onInvalidate?.();
  }

  function getWorldPosition(targetVec) {
    if (!group.visible) return null;
    targetVec.copy(dotSprite.position);
    return targetVec;
  }

  return {
    group,
    start,
    stop,
    cycleMode,
    onUserManualInteract,
    requestCurrentPosition,
    getLocationInfo,
    getWorldPosition,
    update,
    setExaggeration,
    setNightFactor,
    setSuppressed,
    pickHit,
    injectMockPosition,
    injectMockError,
    startMockWalk,
    stopMockWalk,
    getState: () => state,
    isActive: () => state !== 'off',
    isFollowing: () => state === 'follow' || state === 'heading',
    isAnimating: () => Boolean(mockWalkState) || pulseRemaining > 0,
    isMockWalking: () => Boolean(mockWalkState),
    verifyGeo: () => verifyGeoTransform(featuresData?.buildings, meta),
  };
}
