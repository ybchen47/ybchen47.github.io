/**
 * Real-time astronomical solar position & lighting state engine for CUHK
 * (22.4199°N, 114.207°E, Hong Kong Time UTC+8).
 *
 * Zero external dependencies — pure ES module.
 * Coordinate convention: +X East, +Y Up, +Z South.
 * Azimuth `az` is measured clockwise from true North (0 = N, 90 = E, 180 = S, 270 = W):
 *   dir = (cos(alt) * sin(az), sin(alt), -cos(alt) * cos(az))
 */

export const CUHK_LAT = 22.4199;
export const CUHK_LON = 114.207;
const DEG2RAD = Math.PI / 180;
const RAD2DEG = 180 / Math.PI;
const SUN_DIST = 1750;

function clamp(v, lo, hi) {
  return v < lo ? lo : v > hi ? hi : v;
}

function smoothstep(edge0, edge1, x) {
  const t = clamp((x - edge0) / (edge1 - edge0), 0, 1);
  return t * t * (3 - 2 * t);
}

export function hexToRgb01(hex) {
  const n = parseInt(String(hex).replace('#', ''), 16);
  return [((n >> 16) & 255) / 255, ((n >> 8) & 255) / 255, (n & 255) / 255];
}

function lerpHex(hexA, hexB, t) {
  const a = parseInt(hexA.slice(1), 16);
  const b = parseInt(hexB.slice(1), 16);
  const r = Math.round(((a >> 16) & 255) + (((b >> 16) & 255) - ((a >> 16) & 255)) * t);
  const g = Math.round(((a >> 8) & 255) + (((b >> 8) & 255) - ((a >> 8) & 255)) * t);
  const bl = Math.round((a & 255) + ((b & 255) - (a & 255)) * t);
  return '#' + ((1 << 24) | (r << 16) | (g << 8) | bl).toString(16).slice(1);
}

function lerpNum(a, b, t) {
  return a + (b - a) * t;
}

/**
 * Compact NOAA/Meeus solar position for given HKT calendar date and minutes since 00:00 HKT.
 * Returns altitude (deg), azimuth (deg CW from North), Three.js unit vector, and sunrise/sunset.
 */
export function computeSolarPosition(year, month, day, minutesHKT) {
  // Convert HKT (UTC+8) to UTC fractional days for Julian Day
  const utcHours = minutesHKT / 60 - 8;
  let y = year, m = month;
  if (m <= 2) { y -= 1; m += 12; }
  const A = Math.floor(y / 100);
  const B = 2 - A + Math.floor(A / 4);
  const jd0 = Math.floor(365.25 * (y + 4716)) + Math.floor(30.6001 * (m + 1)) + day + B - 1524.5;
  const jd = jd0 + utcHours / 24;
  const T = (jd - 2451545.0) / 36525.0;

  // Geometric mean longitude & mean anomaly (deg)
  const L0 = ((280.46646 + T * (36000.76983 + 0.0003032 * T)) % 360 + 360) % 360;
  const M = 357.52911 + T * (35999.05029 - 0.0001537 * T);
  const Mrad = M * DEG2RAD;
  const e = 0.016708634 - T * (0.000042037 + 0.0000001267 * T);

  // Equation of center & apparent ecliptic longitude
  const C =
    Math.sin(Mrad) * (1.914602 - T * (0.004817 + 0.000014 * T)) +
    Math.sin(2 * Mrad) * (0.019993 - 0.000101 * T) +
    Math.sin(3 * Mrad) * 0.000289;
  const trueLon = L0 + C;
  const omega = 125.04 - 1934.136 * T;
  const appLon = trueLon - 0.00569 - 0.00478 * Math.sin(omega * DEG2RAD);

  // Obliquity & solar declination
  const eps0 = 23 + (26 + (21.448 - T * (46.815 + T * (0.00059 - 0.001813 * T))) / 60) / 60;
  const eps = (eps0 + 0.00256 * Math.cos(omega * DEG2RAD)) * DEG2RAD;
  const decRad = Math.asin(Math.sin(eps) * Math.sin(appLon * DEG2RAD));

  // Equation of time (minutes)
  const tanHalf = Math.tan(eps / 2);
  const yVar = tanHalf * tanHalf;
  const L0rad = L0 * DEG2RAD;
  const eqTimeMin =
    4 * RAD2DEG * (
      yVar * Math.sin(2 * L0rad) -
      2 * e * Math.sin(Mrad) +
      4 * e * yVar * Math.sin(Mrad) * Math.cos(2 * L0rad) -
      0.5 * yVar * yVar * Math.sin(4 * L0rad) -
      1.25 * e * e * Math.sin(2 * Mrad)
    );

  // True solar time & hour angle (deg; negative in morning, positive in afternoon)
  const tst = ((minutesHKT + eqTimeMin + 4 * CUHK_LON - 480) % 1440 + 1440) % 1440;
  const haDeg = tst / 4 - 180;
  const haRad = haDeg * DEG2RAD;
  const latRad = CUHK_LAT * DEG2RAD;

  // Altitude & azimuth (CW from North)
  const sinAlt = clamp(
    Math.sin(latRad) * Math.sin(decRad) + Math.cos(latRad) * Math.cos(decRad) * Math.cos(haRad),
    -1,
    1
  );
  const altRad = Math.asin(sinAlt);
  const azRad = (Math.atan2(
    -Math.sin(haRad) * Math.cos(decRad),
    Math.sin(decRad) * Math.cos(latRad) - Math.cos(decRad) * Math.sin(latRad) * Math.cos(haRad)
  ) + 2 * Math.PI) % (2 * Math.PI);

  // Three.js direction: +X East, +Y Up, +Z South
  const cosAlt = Math.cos(altRad);
  const dir = [
    cosAlt * Math.sin(azRad),
    sinAlt,
    -cosAlt * Math.cos(azRad),
  ];

  // Sunrise & sunset times (standard solar zenith 90.833 deg)
  const cosH0 = clamp(
    (Math.sin(-0.833 * DEG2RAD) - Math.sin(latRad) * Math.sin(decRad)) /
      (Math.cos(latRad) * Math.cos(decRad)),
    -1,
    1
  );
  const halfDayMin = Math.acos(cosH0) * RAD2DEG * 4;
  const solarNoonMin = 720 - 4 * CUHK_LON - eqTimeMin + 480;
  const sunriseMin = Math.round(solarNoonMin - halfDayMin);
  const sunsetMin = Math.round(solarNoonMin + halfDayMin);

  return {
    altDeg: altRad * RAD2DEG,
    azDeg: azRad * RAD2DEG,
    altRad,
    azRad,
    decDeg: decRad * RAD2DEG,
    dir,
    solarNoonMin: Math.round(solarNoonMin),
    sunriseMin,
    sunsetMin,
  };
}

export function formatMinutesHHMM(mins) {
  const m = ((Math.round(mins) % 1440) + 1440) % 1440;
  const hh = Math.floor(m / 60);
  const mm = m % 60;
  return `${String(hh).padStart(2, '0')}:${String(mm).padStart(2, '0')}`;
}

export function getHKDateParts(now = new Date()) {
  const hk = new Date(now.getTime() + 8 * 3600 * 1000);
  return {
    year: hk.getUTCFullYear(),
    month: hk.getUTCMonth() + 1,
    day: hk.getUTCDate(),
    minutesHKT: hk.getUTCHours() * 60 + hk.getUTCMinutes() + hk.getUTCSeconds() / 60,
  };
}

// --- Smooth Altitude-Based Palette Keyframes ---
// Segments: deep night (< -6°), blue hour (-6°..0°), sunrise/sunset (0°..12°), daytime (> 12°).
const STOPS = [
  {
    alt: -18,
    sunCol: '#84a6d8', sunInt: 0.34,
    hemiSky: '#213458', hemiGnd: '#121a28', hemiInt: 0.50,
    fillCol: '#2e4a7a', fillInt: 0.26,
    bg: '#0c1525', fog: '#0d1728',
    skyHor: '#172744', skyZen: '#070d19',
    sunGlow: '#9ec0f0', sunGlowStr: 0.14,
    sea: '#12243b', contour: '#8fa9c8', contourAlpha: 0.52,
    exposure: 0.96,
  },
  {
    alt: -6,
    sunCol: '#84a6d8', sunInt: 0.32,
    hemiSky: '#283d66', hemiGnd: '#182132', hemiInt: 0.52,
    fillCol: '#385587', fillInt: 0.28,
    bg: '#142138', fog: '#16243d',
    skyHor: '#2d3f66', skyZen: '#0d1930',
    sunGlow: '#c98878', sunGlowStr: 0.20,
    sea: '#19304d', contour: '#8ba5c4', contourAlpha: 0.56,
    exposure: 0.96,
  },
  {
    alt: -2,
    sunCol: '#f28c5a', sunInt: 0.30,
    hemiSky: '#586790', hemiGnd: '#383846', hemiInt: 0.58,
    fillCol: '#596e98', fillInt: 0.28,
    bg: '#4b5575', fog: '#525c7c',
    skyHor: '#c47c6d', skyZen: '#223866',
    sunGlow: '#ff9666', sunGlowStr: 0.42,
    sea: '#2b4768', contour: '#7a90a8', contourAlpha: 0.65,
    exposure: 0.98,
  },
  {
    alt: 1.5,
    sunCol: '#ff944d', sunInt: 0.86,
    hemiSky: '#caa9ae', hemiGnd: '#766c68', hemiInt: 0.70,
    fillCol: '#7b97c4', fillInt: 0.34,
    bg: '#c29e96', fog: '#c9a69d',
    skyHor: '#f4ae78', skyZen: '#426ea6',
    sunGlow: '#ffb470', sunGlowStr: 0.56,
    sea: '#486d8a', contour: '#505c66', contourAlpha: 0.78,
    exposure: 1.01,
  },
  {
    alt: 7,
    sunCol: '#ffc886', sunInt: 1.32,
    hemiSky: '#e4e8f4', hemiGnd: '#a4aba6', hemiInt: 0.80,
    fillCol: '#a7c4ea', fillInt: 0.40,
    bg: '#dce2e8', fog: '#dee3e9',
    skyHor: '#f4d6b6', skyZen: '#6899cc',
    sunGlow: '#ffdfb0', sunGlowStr: 0.42,
    sea: '#6a97b3', contour: '#424d54', contourAlpha: 0.92,
    exposure: 1.03,
  },
  {
    alt: 16,
    sunCol: '#fff2db', sunInt: 1.58,
    hemiSky: '#f4f8ff', hemiGnd: '#b7c3bc', hemiInt: 0.86,
    fillCol: '#c2d9f5', fillInt: 0.44,
    bg: '#e4ebf1', fog: '#e4ebf1',
    skyHor: '#e4ebf1', skyZen: '#90bce4',
    sunGlow: '#fff5e0', sunGlowStr: 0.25,
    sea: '#7faac0', contour: '#3d474d', contourAlpha: 1.0,
    exposure: 1.04,
  },
  {
    alt: 68,
    sunCol: '#fff9ee', sunInt: 1.72,
    hemiSky: '#f8fbff', hemiGnd: '#bfc9c2', hemiInt: 0.92,
    fillCol: '#cde0f8', fillInt: 0.46,
    bg: '#e8eff5', fog: '#e8eff5',
    skyHor: '#e8eff5', skyZen: '#7fb2e2',
    sunGlow: '#fffaf0', sunGlowStr: 0.20,
    sea: '#84b1c7', contour: '#3d474d', contourAlpha: 1.0,
    exposure: 1.05,
  },
];

const CLASSIC_LEN = Math.hypot(920, 1280, 680);

export const CLASSIC_LIGHTING = {
  mode: 'classic',
  season: 'today',
  isClassic: true,
  isMoon: false,
  altDeg: 48,
  azDeg: 143,
  sunDir: [920 / CLASSIC_LEN, 1280 / CLASSIC_LEN, 680 / CLASSIC_LEN],
  shadowDir: [920 / CLASSIC_LEN, 1280 / CLASSIC_LEN, 680 / CLASSIC_LEN],
  sunPos: [920, 1280, 680],
  sunColor: '#fff6e8',
  sunIntensity: 1.62,
  hemiSky: '#f6f9ff',
  hemiGround: '#b9c4be',
  hemiIntensity: 0.88,
  fillColor: '#c6dbf5',
  fillIntensity: 0.44,
  bgColor: '#e4ebf1',
  fogColor: '#e4ebf1',
  skyHorizon: '#e4ebf1',
  skyZenith: '#9fc3e6',
  sunGlowColor: '#fff6e8',
  sunGlowStrength: 0.16,
  seaColor: '#82adc2',
  contourColor: '#3d474d',
  contourAlpha: 1.0,
  exposure: 1.04,
  nightFactor: 0.0,
  sunriseMin: 390,
  sunsetMin: 1090,
};

/**
 * Evaluate complete lighting state for given mode ('classic' | 'live' | 'custom'),
 * season ('today' | 'summer' | 'winter'), and optional custom minutesHKT [0..1440].
 */
export function evaluateLighting({ mode = 'classic', season = 'today', minutesHKT = null, now = new Date() } = {}) {
  const hk = getHKDateParts(now);
  let year = hk.year, month = hk.month, day = hk.day;
  if (mode === 'custom') {
    if (season === 'summer') { month = 6; day = 21; }
    else if (season === 'winter') { month = 12; day = 21; }
  }
  const mins = mode === 'live' ? hk.minutesHKT : (Number.isFinite(minutesHKT) ? minutesHKT : hk.minutesHKT);
  const solar = computeSolarPosition(year, month, day, mins);

  if (mode === 'classic') {
    return {
      ...CLASSIC_LIGHTING,
      minutesHKT: mins,
      sunriseMin: solar.sunriseMin,
      sunsetMin: solar.sunsetMin,
    };
  }

  const alt = solar.altDeg;
  let i = 0;
  while (i < STOPS.length - 2 && alt > STOPS[i + 1].alt) i++;
  const s0 = STOPS[i], s1 = STOPS[i + 1];
  const t = clamp((alt - s0.alt) / Math.max(0.01, s1.alt - s0.alt), 0, 1);

  const nightFactor = smoothstep(3.0, -6.0, alt);
  const isMoon = alt < -4.0;

  // Shadow direction: clamp solar altitude >= 8° near horizon to avoid long-shadow artifacts;
  // at night (alt < -4°) orient soft cool moonlight at a sculpting oblique elevation.
  let shadowDir;
  let sunIntensity = lerpNum(s0.sunInt, s1.sunInt, t);
  if (isMoon) {
    const mLen = Math.hypot(-680, 1180, 620);
    shadowDir = [-680 / mLen, 1180 / mLen, 620 / mLen];
  } else {
    const clampedAlt = Math.max(8.0, alt) * DEG2RAD;
    const cosC = Math.cos(clampedAlt);
    shadowDir = [cosC * Math.sin(solar.azRad), Math.sin(clampedAlt), -cosC * Math.cos(solar.azRad)];
    if (alt < 8.0) {
      const fade = smoothstep(-4.0, 8.0, alt);
      sunIntensity = lerpNum(0.22, sunIntensity, fade);
    }
  }

  const sunPos = [shadowDir[0] * SUN_DIST, shadowDir[1] * SUN_DIST, shadowDir[2] * SUN_DIST];

  return {
    mode,
    season,
    minutesHKT: mins,
    isClassic: false,
    isMoon,
    altDeg: +alt.toFixed(2),
    azDeg: +solar.azDeg.toFixed(2),
    sunDir: solar.dir,
    shadowDir,
    sunPos,
    sunColor: lerpHex(s0.sunCol, s1.sunCol, t),
    sunIntensity,
    hemiSky: lerpHex(s0.hemiSky, s1.hemiSky, t),
    hemiGround: lerpHex(s0.hemiGnd, s1.hemiGnd, t),
    hemiIntensity: lerpNum(s0.hemiInt, s1.hemiInt, t),
    fillColor: lerpHex(s0.fillCol, s1.fillCol, t),
    fillIntensity: lerpNum(s0.fillInt, s1.fillInt, t),
    bgColor: lerpHex(s0.bg, s1.bg, t),
    fogColor: lerpHex(s0.fog, s1.fog, t),
    skyHorizon: lerpHex(s0.skyHor, s1.skyHor, t),
    skyZenith: lerpHex(s0.skyZen, s1.skyZen, t),
    sunGlowColor: lerpHex(s0.sunGlow, s1.sunGlow, t),
    sunGlowStrength: lerpNum(s0.sunGlowStr, s1.sunGlowStr, t),
    seaColor: lerpHex(s0.sea, s1.sea, t),
    contourColor: lerpHex(s0.contour, s1.contour, t),
    contourAlpha: lerpNum(s0.contourAlpha, s1.contourAlpha, t),
    exposure: lerpNum(s0.exposure, s1.exposure, t),
    nightFactor,
    sunriseMin: solar.sunriseMin,
    sunsetMin: solar.sunsetMin,
  };
}

/**
 * Self-check verifying Hong Kong Summer & Winter Solstice solar positions.
 * Confirms East-rise (+X, shadow -X), West-set (-X, shadow +X), Summer high/slightly North
 * at solar noon, Winter noon due South (~44°).
 */
export function verifySolarPositions() {
  const cases = [
    ['夏至 08:00', 2026, 6, 21, 8 * 60],
    ['夏至 12:00', 2026, 6, 21, 12 * 60],
    ['夏至 12:25(真太陽正午)', 2026, 6, 21, 12 * 60 + 25],
    ['夏至 17:30', 2026, 6, 21, 17 * 60 + 30],
    ['冬至 08:00', 2026, 12, 21, 8 * 60],
    ['冬至 12:00', 2026, 12, 21, 12 * 60],
    ['冬至 17:30', 2026, 12, 21, 17 * 60 + 30],
  ];
  const rows = cases.map(([label, y, m, d, mins]) => {
    const s = computeSolarPosition(y, m, d, mins);
    return {
      label,
      altDeg: +s.altDeg.toFixed(1),
      azDeg: +s.azDeg.toFixed(1),
      dirX: +s.dir[0].toFixed(3),
      dirY: +s.dir[1].toFixed(3),
      dirZ: +s.dir[2].toFixed(3),
      shadowX: +(-s.dir[0]).toFixed(3),
      shadowZ: +(-s.dir[2]).toFixed(3),
      sunrise: formatMinutesHHMM(s.sunriseMin),
      sunset: formatMinutesHHMM(s.sunsetMin),
    };
  });
  const ok =
    rows[0].dirX > 0.5 && rows[0].shadowX < -0.5 &&           // Summer 08:00 East -> shadow West
    rows[1].altDeg > 80 &&                                     // Summer 12:00 very high
    rows[2].altDeg > 88 && rows[2].dirZ < 0 &&                 // Summer solar noon near zenith, slightly North (-Z)
    rows[3].dirX < -0.5 && rows[3].shadowX > 0.5 &&            // Summer 17:30 West -> shadow East
    rows[4].dirX > 0.5 && rows[4].shadowX < -0.5 &&            // Winter 08:00 East -> shadow West
    rows[5].altDeg > 41 && rows[5].altDeg < 47 && rows[5].dirZ > 0.5 && // Winter noon South (~44°)
    rows[6].dirX < -0.5 && rows[6].shadowX > 0.5;              // Winter 17:30 West -> shadow East
  return { ok, rows };
}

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

/**
 * Build single-draw-call warm streetlamp halo point cloud along campus & main footpath roads.
 * Skips points falling inside building footprints. Lazy-initialized only when nightFactor > 0.05.
 */
export function createStreetLampLayer(THREE, roadsData, sampler, buildings = [], sampleBridgeY = null) {
  const coords = [];
  const spacing = 35.0;
  const minGapSq = 22.0 * 22.0;

  // Precompute building bounding boxes for fast indoor exclusion
  const bBoxes = [];
  for (const b of buildings || []) {
    if (!b.o || b.o.length < 3) continue;
    let x0 = Infinity, x1 = -Infinity, z0 = Infinity, z1 = -Infinity;
    for (const [px, pz] of b.o) {
      if (px < x0) x0 = px; if (px > x1) x1 = px;
      if (pz < z0) z0 = pz; if (pz > z1) z1 = pz;
    }
    bBoxes.push({ x0, x1, z0, z1, o: b.o, i: b.i });
  }

  function insideAnyBuilding(x, z) {
    for (let k = 0; k < bBoxes.length; k++) {
      const bb = bBoxes[k];
      if (x < bb.x0 || x > bb.x1 || z < bb.z0 || z > bb.z1) continue;
      if (pointInRing(x, z, bb.o)) {
        let inHole = false;
        if (bb.i) {
          for (const hole of bb.i) {
            if (pointInRing(x, z, hole)) { inHole = true; break; }
          }
        }
        if (!inHole) return true;
      }
    }
    return false;
  }

  const buckets = new Map();
  function tryAdd(x, z) {
    if (insideAnyBuilding(x, z)) return;
    const cx = Math.floor(x / 25), cz = Math.floor(z / 25);
    for (let dx = -1; dx <= 1; dx++) {
      for (let dz = -1; dz <= 1; dz++) {
        for (const [ox, oz] of buckets.get(`${cx + dx},${cz + dz}`) || []) {
          const d2 = (x - ox) * (x - ox) + (z - oz) * (z - oz);
          if (d2 < minGapSq) return;
        }
      }
    }
    const k = `${cx},${cz}`;
    if (!buckets.has(k)) buckets.set(k, []);
    buckets.get(k).push([x, z]);
    const bridgeY = sampleBridgeY ? sampleBridgeY(x, z) : null;
    const ySurf = bridgeY !== null ? Math.max(sampler.sampleRaw(x, z), bridgeY) : sampler.sampleRaw(x, z);
    coords.push(x, ySurf, z);
  }

  for (const tier of ['campus', 'footpath']) {
    const lines = roadsData?.[tier] || [];
    for (const line of lines) {
      if (!line || line.length < 2) continue;
      let acc = spacing * 0.5;
      for (let i = 1; i < line.length; i++) {
        const ax = line[i - 1][0], az = line[i - 1][1];
        const bx = line[i][0], bz = line[i][1];
        const seg = Math.hypot(bx - ax, bz - az);
        if (seg < 0.2) continue;
        while (acc <= seg) {
          const t = acc / seg;
          tryAdd(ax + (bx - ax) * t, az + (bz - az) * t);
          acc += spacing;
        }
        acc -= seg;
      }
    }
  }

  const count = coords.length / 3;
  const baseY = new Float32Array(count);
  const positions = new Float32Array(coords.length);
  for (let i = 0; i < count; i++) {
    positions[i * 3] = coords[i * 3];
    baseY[i] = coords[i * 3 + 1];
    positions[i * 3 + 2] = coords[i * 3 + 2];
    positions[i * 3 + 1] = baseY[i] + 4.8;
  }

  const geom = new THREE.BufferGeometry();
  geom.setAttribute('position', new THREE.BufferAttribute(positions, 3));

  // Procedural 64x64 warm radial glow sprite
  const canvas = document.createElement('canvas');
  canvas.width = 64;
  canvas.height = 64;
  const ctx = canvas.getContext('2d');
  const grad = ctx.createRadialGradient(32, 32, 1, 32, 32, 31);
  grad.addColorStop(0.0, 'rgba(255, 244, 214, 1.0)');
  grad.addColorStop(0.26, 'rgba(255, 206, 128, 0.78)');
  grad.addColorStop(0.62, 'rgba(255, 168, 76, 0.22)');
  grad.addColorStop(1.0, 'rgba(255, 150, 50, 0.0)');
  ctx.fillStyle = grad;
  ctx.fillRect(0, 0, 64, 64);
  const tex = new THREE.CanvasTexture(canvas);

  const mat = new THREE.PointsMaterial({
    map: tex,
    color: '#ffe2ad',
    size: 15,
    sizeAttenuation: true,
    transparent: true,
    opacity: 0.0,
    blending: THREE.AdditiveBlending,
    depthWrite: false,
    toneMapped: false,
  });

  const points = new THREE.Points(geom, mat);
  points.name = 'StreetLamps';
  points.visible = false;
  points.renderOrder = 9;

  function setNightFactor(t) {
    points.visible = t > 0.05;
    mat.opacity = clamp((t - 0.05) / 0.95, 0, 1) * 0.76;
  }

  function setExaggeration(exag) {
    const pos = geom.attributes.position;
    for (let i = 0; i < count; i++) {
      pos.setY(i, baseY[i] * exag + 4.8);
    }
    pos.needsUpdate = true;
    geom.computeBoundingSphere();
  }

  return { points, count, setNightFactor, setExaggeration };
}
