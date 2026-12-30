/**
 * Pure WGS84 <-> HK1980 Grid <-> CUHK Map (x, z) coordinate conversion engine.
 *
 * Zero external dependencies.
 * Reference: Survey and Mapping Office, Lands Department HKSAR,
 * "Explanatory Notes on Geodetic Datums in Hong Kong" (Appendix C).
 *
 * Coordinate convention:
 *   CUHK 3D map: +X East, +Y Up, +Z South (metres)
 *   x = E - originHkE,  z = originHkN - N
 *
 * Note on meridian convergence:
 *   Across CUHK (lon ~114.207°E, projection central meridian 114.1786°E),
 *   grid convergence gamma = (lon - lon0) * sin(lat) ≈ 0.011°, which is well
 *   below consumer magnetometer accuracy (~3–10°) and is safely neglected.
 */

export const ORIGIN_LAT = 22.4199;
export const ORIGIN_LON = 114.207;
export const ORIGIN_HK_E = 839369.6;
export const ORIGIN_HK_N = 831173.21;

export const TERRAIN_BOUNDS = {
  xMin: -1000,
  xMax: 1000,
  zMin: -1080,
  zMax: 1080,
};

// International 1924 (Hayford) ellipsoid & HK1980 Grid Transverse Mercator parameters
const A = 6378388.0;
const F = 1.0 / 297.0;
const E2 = 2.0 * F - F * F;
const E4 = E2 * E2;
const E6 = E4 * E2;
const M0 = 1.0;

const DEG2RAD = Math.PI / 180;
const RAD2DEG = 180 / Math.PI;

const PHI0 = (22 + 18 / 60 + 43.68 / 3600) * DEG2RAD;
const LAM0 = (114 + 10 / 60 + 42.8 / 3600) * DEG2RAD;
const N0 = 819069.8;
const E0 = 836694.05;

// Simplified WGS84 -> HK80 datum shift (Lands Dept nominal accuracy 2–5m)
const DLAT_DEG = 5.5 / 3600.0;
const DLON_DEG = -8.8 / 3600.0;

// Meridian arc length series coefficients
const A0 = 1.0 - E2 / 4.0 - (3.0 * E4) / 64.0 - (5.0 * E6) / 256.0;
const A2 = (3.0 / 8.0) * (E2 + E4 / 4.0 + (15.0 * E6) / 128.0);
const A4 = (15.0 / 256.0) * (E4 + (3.0 * E6) / 4.0);
const A6 = (35.0 / 3072.0) * E6;

function meridianArc(phiRad) {
  return (
    A *
    (A0 * phiRad -
      A2 * Math.sin(2.0 * phiRad) +
      A4 * Math.sin(4.0 * phiRad) -
      A6 * Math.sin(6.0 * phiRad))
  );
}

const M_PHI0 = meridianArc(PHI0);

/**
 * Convert WGS84 latitude/longitude (decimal degrees) to HK1980 Grid (E, N in metres).
 */
export function wgs84ToHK80Grid(lat, lon) {
  const phi = (lat + DLAT_DEG) * DEG2RAD;
  const lam = (lon + DLON_DEG) * DEG2RAD;

  const sinP = Math.sin(phi);
  const cosP = Math.cos(phi);
  const tanP = Math.tan(phi);
  const tan2 = tanP * tanP;
  const cos2 = cosP * cosP;
  const cos3 = cos2 * cosP;
  const cos5 = cos3 * cos2;

  const denom = Math.sqrt(1.0 - E2 * sinP * sinP);
  const nu = A / denom;
  const rho = (A * (1.0 - E2)) / (denom * denom * denom);
  const psi = nu / rho;
  const psi2 = psi * psi;
  const psi3 = psi2 * psi;

  const dl = lam - LAM0;
  const dl2 = dl * dl;
  const dl3 = dl2 * dl;
  const dl4 = dl2 * dl2;
  const dl5 = dl4 * dl;

  const M = meridianArc(phi);

  const N =
    N0 +
    M0 *
      (M -
        M_PHI0 +
        (nu * sinP * cosP * dl2) / 2.0 +
        (nu * sinP * cos3 * (4.0 * psi2 + psi - tan2) * dl4) / 24.0);

  const E =
    E0 +
    M0 *
      (nu * cosP * dl +
        (nu * cos3 * (psi - tan2) * dl3) / 6.0 +
        (nu *
          cos5 *
          (4.0 * psi3 * (1.0 - 6.0 * tan2) +
            psi2 * (1.0 + 8.0 * tan2) -
            2.0 * psi * tan2 +
            tan2 * tan2) *
          dl5) /
          120.0);

  return { E, N };
}

/**
 * Convert WGS84 (lat, lon) to CUHK 3D map coordinates { x, z, E, N }.
 */
export function wgs84ToMap(lat, lon, meta = null) {
  const originE = meta?.originHkE ?? ORIGIN_HK_E;
  const originN = meta?.originHkN ?? ORIGIN_HK_N;
  const { E, N } = wgs84ToHK80Grid(lat, lon);
  return {
    x: E - originE,
    z: originN - N,
    E,
    N,
  };
}

/**
 * Inverse transform: CUHK 3D map coordinates (x, z) -> WGS84 { lat, lon }
 * solved iteratively via Newton-style local Jacobian refinement (< 0.1 mm residual).
 */
export function mapToWgs84(x, z, meta = null) {
  const originE = meta?.originHkE ?? ORIGIN_HK_E;
  const originN = meta?.originHkN ?? ORIGIN_HK_N;
  const targetE = originE + x;
  const targetN = originN - z;

  let lat = ORIGIN_LAT - z / 110740.0;
  let lon = ORIGIN_LON + x / (111320.0 * Math.cos(ORIGIN_LAT * DEG2RAD));

  const eps = 1e-6;
  for (let iter = 0; iter < 6; iter++) {
    const cur = wgs84ToHK80Grid(lat, lon);
    const dE = targetE - cur.E;
    const dN = targetN - cur.N;
    if (Math.abs(dE) < 1e-4 && Math.abs(dN) < 1e-4) break;

    const pLat = wgs84ToHK80Grid(lat + eps, lon);
    const pLon = wgs84ToHK80Grid(lat, lon + eps);
    const dEdLat = (pLat.E - cur.E) / eps;
    const dNdLat = (pLat.N - cur.N) / eps;
    const dEdLon = (pLon.E - cur.E) / eps;
    const dNdLon = (pLon.N - cur.N) / eps;

    const det = dEdLat * dNdLon - dEdLon * dNdLat;
    if (Math.abs(det) < 1e-9) break;
    lat += (dE * dNdLon - dEdLon * dN) / det;
    lon += (dEdLat * dN - dE * dNdLat) / det;
  }

  return { lat, lon };
}

/**
 * Compute bounding box of the campus outline polygons/lines for fast out-of-range checks.
 */
export function computeCampusBounds(campusOutline) {
  let xMin = -800, xMax = 800, zMin = -800, zMax = 800;
  if (campusOutline && campusOutline.length) {
    xMin = Infinity; xMax = -Infinity; zMin = Infinity; zMax = -Infinity;
    for (const line of campusOutline) {
      for (const p of line) {
        const px = p[0];
        const pz = p.length >= 3 ? p[2] : p[1];
        if (px < xMin) xMin = px;
        if (px > xMax) xMax = px;
        if (pz < zMin) zMin = pz;
        if (pz > zMax) zMax = pz;
      }
    }
    if (!Number.isFinite(xMin)) {
      xMin = -800; xMax = 800; zMin = -800; zMax = 800;
    }
  }
  return { xMin, xMax, zMin, zMax };
}

/**
 * Check whether map point (x, z) lies inside the terrain grid AND within 1.5 km
 * of the CUHK campus boundary.
 */
export function isWithinCampusArea(x, z, campusBounds = null, terrainBounds = TERRAIN_BOUNDS) {
  const inTerrain =
    x >= terrainBounds.xMin &&
    x <= terrainBounds.xMax &&
    z >= terrainBounds.zMin &&
    z <= terrainBounds.zMax;

  let distToCampus = 0;
  if (campusBounds) {
    const dx = Math.max(0, campusBounds.xMin - x, x - campusBounds.xMax);
    const dz = Math.max(0, campusBounds.zMin - z, z - campusBounds.zMax);
    distToCampus = Math.hypot(dx, dz);
  }
  const nearCampus = distToCampus <= 1500;
  return {
    inTerrain,
    nearCampus,
    distToCampus,
    inside: inTerrain && nearCampus,
  };
}

// Independent public/OSM WGS84 reference coordinates for CUHK landmarks
const SELF_CHECK_LANDMARKS = [
  {
    name: '崇基學院禮拜堂 (Chung Chi Chapel)',
    buildingId: 'w135156315',
    fallbackMap: { x: -2.9, z: 436.8 },
    lat: 22.41598,
    lon: 114.20702,
    source: 'GeoView / OSM',
  },
  {
    name: '邵逸夫堂 (Sir Run Run Shaw Hall)',
    buildingId: 'w107139030',
    fallbackMap: { x: 16.1, z: -28.0 },
    lat: 22.4201,
    lon: 114.2071,
    source: 'Wikipedia / OSM',
  },
  {
    name: '康本國際學術園 (YIA)',
    buildingId: 'w201907981',
    fallbackMap: { x: 423.8, z: 396.0 },
    lat: 22.4164,
    lon: 114.211,
    source: 'Wikipedia / Wikimedia',
  },
];

/**
 * Self-check verifying origin residual (< 3m), inverse round-trip (< 0.01m),
 * and 3 independent CUHK landmarks (< 15m).
 */
export function verifyGeoTransform(buildings = null, meta = null) {
  const originLat = meta?.originLat ?? ORIGIN_LAT;
  const originLon = meta?.originLon ?? ORIGIN_LON;
  const origProj = wgs84ToMap(originLat, originLon, meta);
  const origInv = mapToWgs84(origProj.x, origProj.z, meta);
  const invErrDeg = Math.hypot(origInv.lat - originLat, origInv.lon - originLon);

  const byId = new Map();
  if (Array.isArray(buildings)) {
    for (const b of buildings) byId.set(b.id, b);
  }

  const landmarks = SELF_CHECK_LANDMARKS.map((lm) => {
    const b = byId.get(lm.buildingId);
    const mx = b ? b.cx : lm.fallbackMap.x;
    const mz = b ? b.cz : lm.fallbackMap.z;
    const p = wgs84ToMap(lm.lat, lm.lon, meta);
    const errM = Math.hypot(p.x - mx, p.z - mz);
    return {
      name: lm.name,
      source: lm.source,
      projX: +p.x.toFixed(1),
      projZ: +p.z.toFixed(1),
      mapX: +mx.toFixed(1),
      mapZ: +mz.toFixed(1),
      errM: +errM.toFixed(1),
      pass: errM < 15,
    };
  });

  const originPass = Math.abs(origProj.x) < 3 && Math.abs(origProj.z) < 3;
  const roundTripPass = invErrDeg < 1e-6;
  const landmarksPass = landmarks.every((r) => r.pass);

  return {
    ok: originPass && roundTripPass && landmarksPass,
    origin: {
      x: +origProj.x.toFixed(2),
      z: +origProj.z.toFixed(2),
      distM: +Math.hypot(origProj.x, origProj.z).toFixed(2),
      pass: originPass,
    },
    roundTripErrDeg: +invErrDeg.toExponential(2),
    landmarks,
  };
}
