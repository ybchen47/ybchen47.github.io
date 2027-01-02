// Pure-JS sports venue layout classifier & terrain terrace grader.
// Zero Three.js dependency — shared identically by js/geoWorker.js,
// js/campusScene.js (sync fallback), js/landmarks.js (LOD 0 slabs), and
// js/sportsDetails.js (high-detail mipmapped markings & 3D equipment).
//
// Grounds all CUHK outdoor sports complexes horizontally (eliminating hillside
// warp on tracks, soccer pitches, tennis/basketball courts, and pool deck)
// while protecting every vehicular road, rail line, and campus building.

import { bedHeight } from './waterGrid.js';

// Map OSM pitch index / coordinates to CUHK PEU data/sports.json facility IDs
// and real-world campus facility specifications verified against CUHK PEU.

function ringCenter(ring) {
  let sx = 0, sz = 0;
  for (let i = 0; i < ring.length; i++) { sx += ring[i][0]; sz += ring[i][1]; }
  return [sx / ring.length, sz / ring.length];
}

function fitOrientedRect(ring) {
  const [cx0, cz0] = ringCenter(ring);
  let bestL = 0, ang = 0;
  for (let i = 0; i < ring.length; i++) {
    const a = ring[i], b = ring[(i + 1) % ring.length];
    const L = Math.hypot(b[0] - a[0], b[1] - a[1]);
    if (L > bestL) { bestL = L; ang = Math.atan2(b[1] - a[1], b[0] - a[0]); }
  }
  const ux = Math.cos(ang), uz = Math.sin(ang);
  const vx = -uz, vz = ux;
  let uMin = Infinity, uMax = -Infinity, vMin = Infinity, vMax = -Infinity;
  for (let i = 0; i < ring.length; i++) {
    const dx = ring[i][0] - cx0, dz = ring[i][1] - cz0;
    const u = dx * ux + dz * uz;
    const v = dx * vx + dz * vz;
    if (u < uMin) uMin = u; if (u > uMax) uMax = u;
    if (v < vMin) vMin = v; if (v > vMax) vMax = v;
  }
  const uMid = (uMin + uMax) * 0.5;
  const vMid = (vMin + vMax) * 0.5;
  const cx = cx0 + uMid * ux + vMid * vx;
  const cz = cz0 + uMid * uz + vMid * vz;
  let len = uMax - uMin;
  let wid = vMax - vMin;
  // Ensure u-axis is always the longer axis
  if (wid > len) {
    return { cx, cz, ux: vx, uz: vz, vx: -ux, vz: -uz, len: wid, wid: len };
  }
  return { cx, cz, ux, uz, vx, vz, len, wid };
}

function fitStadiumOval(ring) {
  const [cx0, cz0] = ringCenter(ring);
  let sxx = 0, szz = 0, sxz = 0;
  for (let i = 0; i < ring.length; i++) {
    const dx = ring[i][0] - cx0, dz = ring[i][1] - cz0;
    sxx += dx * dx; szz += dz * dz; sxz += dx * dz;
  }
  const ang = 0.5 * Math.atan2(2 * sxz, sxx - szz);
  const ux = Math.cos(ang), uz = Math.sin(ang);
  const vx = -uz, vz = ux;
  let uMin = Infinity, uMax = -Infinity, vMin = Infinity, vMax = -Infinity;
  for (let i = 0; i < ring.length; i++) {
    const dx = ring[i][0] - cx0, dz = ring[i][1] - cz0;
    const u = dx * ux + dz * uz;
    const v = dx * vx + dz * vz;
    if (u < uMin) uMin = u; if (u > uMax) uMax = u;
    if (v < vMin) vMin = v; if (v > vMax) vMax = v;
  }
  const uMid = (uMin + uMax) * 0.5;
  const vMid = (vMin + vMax) * 0.5;
  const cx = cx0 + uMid * ux + vMid * vx;
  const cz = cz0 + uMid * uz + vMid * vz;
  const len = uMax - uMin;
  const wid = vMax - vMin;
  const outerR = wid * 0.5;
  const halfStraight = Math.max(0, len * 0.5 - outerR);
  // Orient u pointing South (+z) for consistent finish-straight side (west = +v or -v)
  if (uz < 0) {
    return { cx, cz, ux: -ux, uz: -uz, vx: -vx, vz: -vz, len, wid, outerR, halfStraight };
  }
  return { cx, cz, ux, uz, vx, vz, len, wid, outerR, halfStraight };
}

export function rectCorners(cx, cz, ux, uz, vx, vz, halfL, halfW) {
  return [
    [cx - halfL * ux - halfW * vx, cz - halfL * uz - halfW * vz],
    [cx + halfL * ux - halfW * vx, cz + halfL * uz - halfW * vz],
    [cx + halfL * ux + halfW * vx, cz + halfL * uz + halfW * vz],
    [cx - halfL * ux + halfW * vx, cz - halfL * uz + halfW * vz],
  ];
}

export function stadiumOutline(cx, cz, ux, uz, vx, vz, halfStraight, r, arcSegs = 22) {
  const pts = [];
  // South semicircle (+u), sweeping from +v to -v
  for (let i = 0; i <= arcSegs; i++) {
    const a = (i / arcSegs) * Math.PI;
    const cu = halfStraight + Math.sin(a) * r;
    const cv = Math.cos(a) * r;
    pts.push([cx + cu * ux + cv * vx, cz + cu * uz + cv * vz]);
  }
  // North semicircle (-u), sweeping from -v to +v
  for (let i = 0; i <= arcSegs; i++) {
    const a = Math.PI + (i / arcSegs) * Math.PI;
    const cu = -halfStraight + Math.sin(a) * r;
    const cv = Math.cos(a) * r;
    pts.push([cx + cu * ux + cv * vx, cz + cu * uz + cv * vz]);
  }
  return pts;
}

function robustDeckElev(ring, cx, cz, sampleRaw, fallbackY) {
  if (!sampleRaw) return fallbackY;
  const centerH = sampleRaw(cx, cz);
  const hs = [centerH];
  for (let i = 0; i < ring.length; i++) {
    const x = ring[i][0], z = ring[i][1];
    hs.push(sampleRaw(cx + (x - cx) * 0.78, cz + (z - cz) * 0.78));
  }
  hs.sort((a, b) => a - b);
  // Median elevation cleanly clears graded court interiors without rising to distant uphill cliffs
  const med = hs[Math.floor(hs.length * 0.5)];
  return Math.max(med, Math.min(centerH + 0.08, med + 0.6));
}

/**
 * Classifies all 27 features.json pitches into structured, level CUHK outdoor sports venues.
 * Keeps exact campus positions & orientations while resolving known OSM overlaps
 * (Lingnan track/pitch overlap, Court 3-5 compound split, Court 7 rooftop deck).
 */
export function buildSportsPlan(featuresData, sampleRaw = null, { forGrading = false } = {}) {
  const pitches = featuresData?.pitches || [];
  const buildings = featuresData?.buildings || [];
  const byId = new Map(buildings.map((b) => [b.id, b]));

  const tracks = [];
  const soccerFields = [];
  const basketballCourts = [];
  const tennisCourts = [];
  const multiCourts = []; // archery, handball, volleyball
  const sharedAprons = []; // co-planar outer surround slabs joining multi-court batteries
  let pool = null;

  // Locate key stadiums first so contained courts & pitches align cleanly to the same level deck
  const haddonTrackRaw = pitches.find((p) => p.kind === 'track' && p.cx > 400);
  const lingnanTrackRaw = pitches.find((p) => p.kind === 'track' && p.cx < 350 && p.cz > 400);
  const haddonSoccerRaw = pitches.find((p) => p.sport === 'soccer' && p.cx > 400);

  // 1. Sir Philip Haddon-Cave Sports Field (夏鼎基運動場 — 400m 8-lane track + grass football pitch)
  let haddonDeckY = 24.15;
  if (haddonTrackRaw) {
    const ov = fitStadiumOval(haddonTrackRaw.o);
    haddonDeckY = sampleRaw ? robustDeckElev(haddonTrackRaw.o, ov.cx, ov.cz, sampleRaw, haddonTrackRaw.y || 24.15) : (haddonTrackRaw.y || 24.15);
    const trackWidth = 8.8; // 8 standard lanes fit cleanly outside central soccer pitch [25]
    const innerR = ov.outerR - trackWidth;
    tracks.push({
      id: 'haddon_track',
      facilityId: 'hcf',
      name: '夏鼎基運動場',
      ...ov,
      trackWidth,
      innerR,
      lanes: 8,
      deckY: haddonDeckY,
      hasLongJump: true,
      grandstand: {
        // West bank between University Sports Centre annex (x=452) and track straight (x=472)
        cx: 461.2,
        cz: 132.5,
        len: 60.0,
        depth: 13.5,
        tiers: 6,
        rise: 6.2,
        facingX: 1, // faces East onto finish straight
        facingZ: 0,
        deckY: haddonDeckY,
      },
      gradePoly: stadiumOutline(ov.cx, ov.cz, ov.ux, ov.uz, ov.vx, ov.vz, ov.halfStraight, ov.outerR + 1.4, 24),
    });

    const soc = haddonSoccerRaw ? fitOrientedRect(haddonSoccerRaw.o) : {
      cx: ov.cx, cz: ov.cz, ux: ov.ux, uz: ov.uz, vx: ov.vx, vz: ov.vz, len: 87.6, wid: 62.4,
    };
    soccerFields.push({
      id: 'haddon_soccer',
      facilityId: 'hcf',
      name: '夏鼎基運動場足球場',
      cx: soc.cx,
      cz: soc.cz,
      ux: ov.ux,
      uz: ov.uz,
      vx: ov.vx,
      vz: ov.vz,
      len: Math.min(soc.len, 88.0),
      wid: Math.min(soc.wid, 62.0),
      deckY: haddonDeckY,
      inTrack: true,
      hasGoals: true,
    });
  }

  // 2. Lingnan Stadium (嶺南運動場 — 4-lane all-weather track + central grass pitch + 6 basketball courts)
  let lingnanDeckY = 6.15;
  let lingnanOval = null;
  if (lingnanTrackRaw) {
    lingnanOval = fitStadiumOval(lingnanTrackRaw.o);
    lingnanDeckY = sampleRaw ? robustDeckElev(lingnanTrackRaw.o, lingnanOval.cx, lingnanOval.cz, sampleRaw, lingnanTrackRaw.y || 6.15) : (lingnanTrackRaw.y || 6.15);
    const trackWidth = 5.2; // 4 crisp lanes wrapping cleanly around central field & 6 basketball courts
    const innerR = lingnanOval.outerR - trackWidth;
    tracks.push({
      id: 'lingnan_track',
      facilityId: 'ln',
      name: '嶺南運動場',
      ...lingnanOval,
      trackWidth,
      innerR,
      lanes: 4,
      deckY: lingnanDeckY,
      hasLongJump: false,
      grandstand: {
        // West side nestled cleanly between Lingnan Gymnasium (x=186.7) and west straight (x=202)
        cx: 193.2,
        cz: 553.8,
        len: 32.0,
        depth: 10.0,
        tiers: 4,
        rise: 3.6,
        facingX: 1, // faces East onto stadium field
        facingZ: 0,
        deckY: lingnanDeckY,
      },
      gradePoly: stadiumOutline(lingnanOval.cx, lingnanOval.cz, lingnanOval.ux, lingnanOval.uz, lingnanOval.vx, lingnanOval.vz, lingnanOval.halfStraight, lingnanOval.outerR + 1.4, 24),
    });

    // Unified standard central grass football pitch (fixes OSM split overlap across straights)
    soccerFields.push({
      id: 'lingnan_soccer',
      facilityId: 'ln',
      name: '嶺南運動場足球場',
      cx: lingnanOval.cx,
      cz: lingnanOval.cz,
      ux: lingnanOval.ux,
      uz: lingnanOval.uz,
      vx: lingnanOval.vx,
      vz: lingnanOval.vz,
      len: 92.0,
      wid: 62.0,
      deckY: lingnanDeckY,
      inTrack: true,
      hasGoals: true,
    });

    // 6 full-size outdoor basketball courts nestled symmetrically in North & South D-ends
    // Positioned cleanly inside innerR=38.58m (max outer corner radius = 37.9m < 38.58m)
    const courtLen = 27.6;
    const courtWid = 14.8;
    const colSpacing = 15.2;
    for (const endSign of [-1, 1]) {
      const uCenter = endSign * 64.0;
      for (let col = -1; col <= 1; col++) {
        const vCenter = col * colSpacing;
        const bcx = lingnanOval.cx + uCenter * lingnanOval.ux + vCenter * lingnanOval.vx;
        const bcz = lingnanOval.cz + uCenter * lingnanOval.uz + vCenter * lingnanOval.vz;
        basketballCourts.push({
          id: `lingnan_bball_${endSign < 0 ? 'n' : 's'}_${col + 2}`,
          facilityId: 'ln',
          name: '嶺南運動場戶外籃球場',
          cx: bcx,
          cz: bcz,
          ux: lingnanOval.ux,
          uz: lingnanOval.uz,
          vx: lingnanOval.vx,
          vz: lingnanOval.vz,
          len: courtLen,
          wid: courtWid,
          padLen: courtLen + 0.7,
          padWid: courtWid + 0.35,
          deckY: lingnanDeckY,
          halfCourt: false,
          inTrack: true,
        });
      }
    }
  }

  // Group multi-court clusters so adjacent courts share a unified horizontal terrace & buffer
  const upperTennisRaw = [];
  const unitedTennisRaw = [];

  for (let idx = 0; idx < pitches.length; idx++) {
    const p = pitches[idx];
    if (!p?.o || p.o.length < 3) continue;

    // 3. University Swimming Pool (大學游泳池 — 50m x 18.4m E-W, preserves existing water.js surface)
    if (p.kind === 'swimming_pool') {
      const rect = fitOrientedRect(p.o);
      // Match water.js basin height exactly (bedHeight + 0.09)
      const bed = bedHeight(p);
      const waterY = bed + 0.09;
      // Deck surrounds pool cleanly (-187.4..-126.6, 198.4..225.2), connecting east to w696387728
      pool = {
        id: 'university_pool',
        facilityId: 'sp',
        name: '大學游泳池',
        cx: rect.cx,
        cz: rect.cz,
        ux: rect.ux >= 0 ? rect.ux : -rect.ux,
        uz: rect.ux >= 0 ? rect.uz : -rect.uz,
        vx: rect.ux >= 0 ? rect.vx : -rect.vx,
        vz: rect.ux >= 0 ? rect.vz : -rect.vz,
        len: rect.len, // 50.0m
        wid: rect.wid, // 18.4m
        lanes: 8,
        bedY: bed,
        waterY,
        deckY: waterY + 0.22,
        // Asymmetric deck: extra east apron connecting to changing rooms pavilion (x=-126.4)
        deckBounds: { xMin: -187.4, xMax: -126.6, zMin: 198.4, zMax: 225.2 },
        poolBounds: {
          xMin: Math.min(...p.o.map((q) => q[0])),
          xMax: Math.max(...p.o.map((q) => q[0])),
          zMin: Math.min(...p.o.map((q) => q[1])),
          zMax: Math.max(...p.o.map((q) => q[1])),
        },
        // Compact 3-tier north spectator terrace (clears z=192.2 footpath by >3.5m)
        stand: { xMin: -177.5, xMax: -139.5, zMin: 196.2, zMax: 199.4, tiers: 3, rise: 1.55 },
        gradePoly: [[-188.0, 195.8], [-126.4, 195.8], [-126.4, 225.6], [-188.0, 225.6]],
      };
      continue;
    }

    // Already handled tracks, Lingnan soccer [1,2], Haddon-Cave soccer [25], and Lingnan 6 basketball courts
    if (p.kind === 'track') continue;
    if (p.sport === 'soccer') continue;
    if (p.sport === 'basketball' && p.cx > 200 && p.cx < 290 && p.cz > 455 && p.cz < 645) continue;

    const rect = fitOrientedRect(p.o);

    // 4. Haddon-Cave Archery & Woodball Field [12]
    if (p.sport && p.sport.includes('archery')) {
      const deckY = sampleRaw ? robustDeckElev(p.o, rect.cx, rect.cz, sampleRaw, p.y || 24.4) : (p.y || 24.4);
      multiCourts.push({
        id: 'haddon_archery',
        facilityId: 'hcf',
        kind: 'archery',
        name: '射箭及木球場',
        ...rect,
        deckY,
        gradePoly: rectCorners(rect.cx, rect.cz, rect.ux, rect.uz, rect.vx, rect.vz, rect.len * 0.5 + 0.8, rect.wid * 0.5 + 0.8),
      });
      continue;
    }

    // 5. Lingnan adjacent unnamed Chung Chi pitches [15] (practice/handball) & [17] (volleyball)
    if (!p.sport && p.cx > 140 && p.cx < 200 && p.cz > 460 && p.cz < 610) {
      const deckY = sampleRaw ? robustDeckElev(p.o, rect.cx, rect.cz, sampleRaw, p.y || 9.5) : (p.y || 9.5);
      if (rect.len > 40) {
        multiCourts.push({
          id: 'lingnan_practice',
          facilityId: 'ln',
          kind: 'handball',
          name: '嶺南草地練習／手球場',
          ...rect,
          // Trim slightly inside 8-pt irregular polygon
          len: Math.min(rect.len, 56.0),
          wid: Math.min(rect.wid, 30.0),
          deckY,
          gradePoly: p.o,
        });
      } else {
        multiCourts.push({
          id: 'lingnan_volleyball',
          facilityId: 'ln',
          kind: 'volleyball',
          name: '嶺南戶外排球場',
          ...rect,
          deckY,
          gradePoly: rectCorners(rect.cx, rect.cz, rect.ux, rect.uz, rect.vx, rect.vz, rect.len * 0.5 + 0.6, rect.wid * 0.5 + 0.6),
        });
      }
      continue;
    }

    // 6. Standalone Outdoor Basketball Courts: Upper Campus [16] & International House 2 [13]
    if (p.sport === 'basketball') {
      const isHalf = rect.len < 22;
      const deckY = sampleRaw ? robustDeckElev(p.o, rect.cx, rect.cz, sampleRaw, p.y || 40.2) : (p.y || 40.2);
      const padLen = isHalf ? rect.len : Math.min(rect.len, 35.0);
      const padWid = isHalf ? rect.wid : Math.min(rect.wid, 19.2);
      const courtLen = isHalf ? rect.len - 0.8 : 28.0;
      const courtWid = isHalf ? rect.wid - 0.8 : 15.0;
      basketballCourts.push({
        id: isHalf ? 'ihouse_bball' : 'upper_bball',
        facilityId: 'tc8',
        name: isHalf ? '國際生舍堂半場籃球場' : '後山戶外籃球場',
        ...rect,
        len: courtLen,
        wid: courtWid,
        padLen,
        padWid,
        deckY,
        halfCourt: isHalf,
        inTrack: false,
        gradePoly: rectCorners(rect.cx, rect.cz, rect.ux, rect.uz, rect.vx, rect.vz, padLen * 0.5 + 0.8, padWid * 0.5 + 0.8),
      });
      continue;
    }

    // 7. Outdoor Tennis Courts
    if (p.sport === 'tennis') {
      // 7a. University Tennis Courts No. 3–5 compound polygon [14] (47.3m E-W x 35.8m N-S -> 3 N-S courts!)
      if (rect.len > 40 && rect.wid > 30) {
        const deckY = sampleRaw ? robustDeckElev(p.o, rect.cx, rect.cz, sampleRaw, p.y || 35.7) : (p.y || 35.7);
        // Subdivide along E-W long axis (ux, uz) into 3 equal N-S courts (playing axis = vx, vz)
        const nCourts = 3;
        const bayW = (rect.len - 1.2) / nCourts;
        const bayL = rect.wid - 0.8;
        sharedAprons.push({
          id: 'tc35_apron',
          facilityId: 'tc',
          kind: 'tennis_apron',
          cx: rect.cx,
          cz: rect.cz,
          ux: rect.ux,
          uz: rect.uz,
          vx: rect.vx,
          vz: rect.vz,
          len: rect.len,
          wid: rect.wid,
          deckY,
          gradePoly: rectCorners(rect.cx, rect.cz, rect.ux, rect.uz, rect.vx, rect.vz, rect.len * 0.5 + 1.0, rect.wid * 0.5 + 1.0),
        });
        for (let k = 0; k < nCourts; k++) {
          const offset = ((k - 1) * bayW);
          tennisCourts.push({
            id: `tc_${k + 3}`,
            facilityId: 'tc',
            name: `大學${['三', '四', '五'][k]}號網球場`,
            cx: rect.cx + offset * rect.ux,
            cz: rect.cz + offset * rect.uz,
            // Court long axis is N-S (rect.vx, rect.vz)
            ux: rect.vx,
            uz: rect.vz,
            vx: -rect.ux,
            vz: -rect.uz,
            padLen: bayL,
            padWid: bayW - 0.3,
            courtLen: 23.77,
            courtWid: 10.97,
            deckY,
            sharedApron: true,
          });
        }
        continue;
      }

      // 7b. University Tennis Court No. 7 [11] — sits cleanly atop EMO Annex w772869174 roof deck
      if (p.cx > 580 && p.cz < 90) {
        const emo = byId.get('w772869174');
        if (emo && emo.o?.length >= 4) {
          const rRoof = fitOrientedRect(emo.o);
          tennisCourts.push({
            id: 'tc_7',
            facilityId: 'htc',
            name: '大學七號網球場',
            cx: rRoof.cx,
            cz: rRoof.cz,
            ux: rRoof.ux,
            uz: rRoof.uz,
            vx: rRoof.vx,
            vz: rRoof.vz,
            padLen: Math.max(24.2, rRoof.len - 0.5),
            padWid: Math.max(11.4, rRoof.wid - 0.5),
            courtLen: Math.min(23.77, rRoof.len - 2.4),
            courtWid: Math.min(10.97, rRoof.wid - 1.4),
            deckY: emo.topY + 0.14,
            rooftopBuildingId: 'w772869174',
            sharedApron: false,
          });
          continue;
        }
      }

      // 7c. Upper Campus 3-court row [6, 7, 9] (cx ~ -110, cz ~ -482)
      if (p.cx > -150 && p.cx < -70 && p.cz < -450) {
        upperTennisRaw.push({ p, rect });
        continue;
      }

      // 7d. United College 2-court pair [8, 10] (cx ~ -372, cz ~ -32)
      if (p.cx < -340 && p.cz > -60 && p.cz < 0) {
        unitedTennisRaw.push({ p, rect });
        continue;
      }

      // 7e. Chung Chi Court 1 [22], University Court 6 [23], and PG Hall 6 Mini Court [26]
      // Keep exact OSM footprint so courts never encroach on adjacent EMO building or retaining banks
      const deckY = sampleRaw ? robustDeckElev(p.o, rect.cx, rect.cz, sampleRaw, p.y || 22.0) : (p.y || 22.0);
      const isMini = rect.len < 19.0;
      const padLen = rect.len;
      const padWid = rect.wid;
      const facId = p.cx > 500 ? 'htc' : 'tc8';
      tennisCourts.push({
        id: p.zh ? `tc_${idx}` : `tc_single_${idx}`,
        facilityId: facId,
        name: p.zh || (isMini ? '後山練習網球場' : '大學網球場'),
        ...rect,
        padLen,
        padWid,
        courtLen: isMini ? rect.len * 0.78 : Math.min(23.77, padLen - 1.2),
        courtWid: isMini ? rect.wid * 0.78 : Math.min(10.97, padWid - 1.0),
        deckY,
        isMini,
        sharedApron: false,
        gradePoly: rectCorners(rect.cx, rect.cz, rect.ux, rect.uz, rect.vx, rect.vz, padLen * 0.5 + 0.6, padWid * 0.5 + 0.6),
      });
    }
  }

  // Finalize co-planar multi-court tennis rows (United 2-court & Upper Campus 3-court)
  // so every adjacent court shares identical orientation, equal spacing & one level terrace!
  function buildUnifiedTennisRow(items, idPrefix, facilityId, label) {
    if (!items.length) return;
    // Use median orientation aligned consistently
    const ref = items[0].rect;
    let ux = ref.ux, uz = ref.uz;
    const vx = -uz, vz = ux;
    // Shared horizontal elevation (median across all courts in the row)
    const ys = items.map(({ p, rect }) => (sampleRaw ? robustDeckElev(p.o, rect.cx, rect.cz, sampleRaw, p.y || 39.2) : (p.y || 39.2)));
    ys.sort((a, b) => a - b);
    const deckY = ys[Math.floor(ys.length * 0.4)];

    // Project centers onto cross-axis v to find row span and unified center
    let uSum = 0, vMin = Infinity, vMax = -Infinity;
    const vs = items.map(({ rect }) => {
      const du = (rect.cx - ref.cx) * ux + (rect.cz - ref.cz) * uz;
      const dv = (rect.cx - ref.cx) * vx + (rect.cz - ref.cz) * vz;
      uSum += du;
      if (dv < vMin) vMin = dv;
      if (dv > vMax) vMax = dv;
      return dv;
    });
    const uAvg = uSum / items.length;
    const vMid = (vMin + vMax) * 0.5;
    const rowCx = ref.cx + uAvg * ux + vMid * vx;
    const rowCz = ref.cz + uAvg * uz + vMid * vz;
    const bayLen = Math.max(27.8, ref.len + 3.4);
    const rowWid = (vMax - vMin) + Math.max(13.8, ref.wid + 2.4);

    sharedAprons.push({
      id: `${idPrefix}_apron`,
      facilityId,
      kind: 'tennis_apron',
      cx: rowCx,
      cz: rowCz,
      ux,
      uz,
      vx,
      vz,
      len: bayLen,
      wid: rowWid,
      deckY,
      gradePoly: rectCorners(rowCx, rowCz, ux, uz, vx, vz, bayLen * 0.5 + 0.9, rowWid * 0.5 + 0.9),
    });

    vs.sort((a, b) => a - b);
    const stepV = items.length > 1 ? (vMax - vMin) / (items.length - 1) : 0;
    for (let k = 0; k < items.length; k++) {
      const dv = items.length > 1 ? (vMin + k * stepV - vMid) : 0;
      tennisCourts.push({
        id: `${idPrefix}_${k + 1}`,
        facilityId,
        name: label,
        cx: rowCx + dv * vx,
        cz: rowCz + dv * vz,
        ux,
        uz,
        vx,
        vz,
        padLen: bayLen - 0.8,
        padWid: Math.max(11.8, (stepV || 13.6) - 0.4),
        courtLen: 23.77,
        courtWid: 10.97,
        deckY,
        sharedApron: true,
      });
    }
  }

  buildUnifiedTennisRow(upperTennisRaw, 'upper_tc', 'tc8', '大學八號網球場');
  buildUnifiedTennisRow(unitedTennisRaw, 'united_tc', 'tc', '聯合書院網球場');

  // Raise each ground venue's deckY slightly if any corner still sits below a protected
  // uphill road/building edge (only during final display placement, never during grading)
  if (sampleRaw && !forGrading) {
    const bumpIfClipped = (pts, curY, maxBump = 2.0) => {
      let peak = curY;
      for (const [x, z] of pts) {
        const h = sampleRaw(x, z);
        if (h > peak) peak = h;
      }
      return peak > curY + 0.12 ? Math.min(curY + maxBump, peak - 0.12) : curY;
    };
    for (const a of sharedAprons) {
      const ny = bumpIfClipped(rectCorners(a.cx, a.cz, a.ux, a.uz, a.vx, a.vz, a.len * 0.5, a.wid * 0.5), a.deckY, 2.2);
      if (ny !== a.deckY) {
        const oldY = a.deckY;
        a.deckY = ny;
        for (const tc of tennisCourts) {
          if (tc.sharedApron && Math.abs(tc.deckY - oldY) < 0.05 && Math.hypot(tc.cx - a.cx, tc.cz - a.cz) < 40) {
            tc.deckY = ny;
          }
        }
      }
    }
    for (const tc of tennisCourts) {
      if (!tc.sharedApron && !tc.rooftopBuildingId) {
        tc.deckY = bumpIfClipped(rectCorners(tc.cx, tc.cz, tc.ux, tc.uz, tc.vx, tc.vz, tc.padLen * 0.5, tc.padWid * 0.5), tc.deckY, 2.6);
      }
    }
    for (const c of basketballCourts) {
      if (!c.inTrack) {
        c.deckY = bumpIfClipped(rectCorners(c.cx, c.cz, c.ux, c.uz, c.vx, c.vz, c.padLen * 0.5, c.padWid * 0.5), c.deckY, 1.5);
      }
    }
    for (const m of multiCourts) {
      m.deckY = bumpIfClipped(rectCorners(m.cx, m.cz, m.ux, m.uz, m.vx, m.vz, m.len * 0.5, m.wid * 0.5), m.deckY, 1.5);
    }
  }

  return {
    tracks,
    soccerFields,
    basketballCourts,
    tennisCourts,
    multiCourts,
    sharedAprons,
    pool,
  };
}

// ---------------- Pure Terrain Grading for Level Sports Platforms ----------------

function buildProtectedMask(grid, roads, campusBuildings, basins = []) {
  const { cols, rows, xMin, zMin, step } = grid;
  const mask = new Uint8Array(cols * rows);
  for (const tier of ['highway', 'campus', 'service', 'rail']) {
    for (const line of roads?.[tier] || []) {
      for (let j = 1; j < line.length; j++) {
        const [ax, az] = line[j - 1], [bx, bz] = line[j];
        const n = Math.max(1, Math.ceil((Math.hypot(ax - bx, az - bz) / step) * 4));
        for (let i = 0; i <= n; i++) {
          const c = Math.floor((ax + ((bx - ax) * i) / n - xMin) / step);
          const r = Math.floor((az + ((bz - az) * i) / n - zMin) / step);
          if (c < 0 || r < 0 || r >= rows - 1 || c >= cols - 1) continue;
          const k = r * cols + c;
          mask[k] = mask[k + 1] = mask[k + cols] = mask[k + cols + 1] = 1;
        }
      }
    }
  }
  for (const b of campusBuildings || []) {
    if (!b?.o || b.o.length < 3) continue;
    let x0 = Infinity, x1 = -Infinity, z0 = Infinity, z1 = -Infinity;
    for (let i = 0; i < b.o.length; i++) {
      const x = b.o[i][0], z = b.o[i][1];
      if (x < x0) x0 = x; if (x > x1) x1 = x;
      if (z < z0) z0 = z; if (z > z1) z1 = z;
    }
    const c0 = Math.max(0, Math.floor((x0 - xMin) / step));
    const c1 = Math.min(cols - 1, Math.ceil((x1 - xMin) / step));
    const r0 = Math.max(0, Math.floor((z0 - zMin) / step));
    const r1 = Math.min(rows - 1, Math.ceil((z1 - zMin) / step));
    for (let r = r0; r <= r1; r++) {
      for (let c = c0; c <= c1; c++) mask[r * cols + c] = 1;
    }
  }
  // Protect interior water basin grid nodes (Lake Ad Excellentiam & pool) while letting
  // adjacent sports terraces (Lingnan northeast curve) stay cleanly level!
  for (const f of basins || []) {
    if (!f?.o || f.o.length < 3) continue;
    const poly = f.o.map(([x, z]) => [(x - xMin) / step, (z - zMin) / step]);
    let zLo = Infinity, zHi = -Infinity;
    const edges = [];
    for (let i = 0; i < poly.length; i++) {
      const a = poly[i], b = poly[(i + 1) % poly.length];
      edges.push([a[0], a[1], b[0] - a[0], b[1] - a[1]]);
      if (a[1] < zLo) zLo = a[1]; if (a[1] > zHi) zHi = a[1];
    }
    for (let r = Math.max(0, Math.ceil(zLo)); r <= Math.min(rows - 1, Math.floor(zHi)); r++) {
      const hits = [];
      for (const [u, v, dx, dz] of edges) {
        if ((v > r) !== (v + dz > r)) hits.push(u + (dx * (r - v)) / dz);
      }
      hits.sort((a, b) => a - b);
      for (let k = 1; k < hits.length; k += 2) {
        for (let c = Math.max(0, Math.ceil(hits[k - 1])); c <= Math.min(cols - 1, Math.floor(hits[k])); c++) {
          mask[r * cols + c] = 1;
        }
      }
    }
  }
  return mask;
}

function levelPolygonTerrace(grid, ring, targetElevM, protectedNodes) {
  if (!ring || ring.length < 3) return;
  const { cols, rows, step, heights, xMin, zMin, scale } = grid;
  const yGrid = targetElevM / scale;
  const poly = ring.map(([x, z]) => [(x - xMin) / step, (z - zMin) / step]);
  const edges = [];
  let zLo = Infinity, zHi = -Infinity;
  for (let i = 0; i < poly.length; i++) {
    const a = poly[i], b = poly[(i + 1) % poly.length];
    edges.push([a[0], a[1], b[0] - a[0], b[1] - a[1]]);
    if (a[1] < zLo) zLo = a[1];
    if (a[1] > zHi) zHi = a[1];
  }

  const leveled = new Set();
  const mark = (idx) => {
    if (protectedNodes[idx]) return;
    heights[idx] = yGrid;
    leveled.add(idx);
  };

  // Level boundary-touched triangles so court edges sit cleanly on the terrace
  for (const [u, v, dx, dz] of edges) {
    const cuts = [0, 1];
    for (const [start, d] of [[u, dx], [v, dz], [u + v, dx + dz]]) {
      if (Math.abs(d) < 1e-6) continue;
      for (let k = Math.floor(Math.min(start, start + d)) + 1; k < Math.max(start, start + d); k++) {
        cuts.push((k - start) / d);
      }
    }
    cuts.sort((a, b) => a - b);
    for (let j = 1; j < cuts.length; j++) {
      const t = (cuts[j - 1] + cuts[j]) * 0.5;
      const x = u + t * dx, z = v + t * dz;
      const c = Math.floor(x), r = Math.floor(z);
      if (c < 0 || r < 0 || r >= rows - 1 || c >= cols - 1) continue;
      const idx = r * cols + c;
      mark(idx + 1);
      mark(idx + cols);
      mark(x - c + z - r <= 1 ? idx : idx + cols + 1);
    }
  }

  // Scanline fill interior nodes
  const rStart = Math.max(0, Math.ceil(zLo));
  const rEnd = Math.min(rows - 1, Math.floor(zHi));
  for (let r = rStart; r <= rEnd; r++) {
    const hits = [];
    for (const [u, v, dx, dz] of edges) {
      if ((v > r) !== (v + dz > r)) hits.push(u + (dx * (r - v)) / dz);
    }
    hits.sort((a, b) => a - b);
    for (let k = 1; k < hits.length; k += 2) {
      const cStart = Math.max(0, Math.ceil(hits[k - 1]));
      const cEnd = Math.min(cols - 1, Math.floor(hits[k]));
      for (let c = cStart; c <= cEnd; c++) mark(r * cols + c);
    }
  }

  if (!leveled.size) return;

  // Carve uphill cut-bank by 1 full 5m grid cell so adjacent sloped terrain triangles
  // never drape over court corners (never touches protected roads, buildings, or water!).
  const carved = new Set(leveled);
  for (const idx of leveled) {
    const r = Math.floor(idx / cols), c = idx - r * cols;
    for (let dr = -1; dr <= 1; dr++) {
      for (let dc = -1; dc <= 1; dc++) {
        if (!dr && !dc) continue;
        const nr = r + dr, nc = c + dc;
        if (nr <= 0 || nr >= rows - 1 || nc <= 0 || nc >= cols - 1) continue;
        const nb = nr * cols + nc;
        if (carved.has(nb) || protectedNodes[nb]) continue;
        if (heights[nb] > yGrid) {
          heights[nb] = yGrid;
          carved.add(nb);
        }
      }
    }
  }

  // Smoothly blend a 10m (2-ring) natural slope fringe around each leveled court terrace
  const fringe = [];
  let frontier = [...carved];
  for (let pass = 0; pass < 2; pass++) {
    const next = [];
    for (const idx of frontier) {
      for (const nb of [idx + 1, idx - 1, idx + cols, idx - cols]) {
        if (carved.has(nb) || protectedNodes[nb]) continue;
        if (nb < cols || nb >= heights.length - cols || nb % cols === 0 || nb % cols === cols - 1) continue;
        carved.add(nb);
        next.push(nb);
        fringe.push(nb);
      }
    }
    frontier = next;
  }
  for (let pass = 0; pass < 8; pass++) {
    for (const idx of fringe) {
      const mean = (heights[idx - 1] + heights[idx + 1] + heights[idx - cols] + heights[idx + cols]) * 0.25;
      heights[idx] = 0.25 * heights[idx] + 0.75 * mean;
    }
  }
}

/**
 * Levels the display terrain grid beneath all outdoor sports terraces so tracks,
 * football fields, basketball/tennis courts, and pool aprons stay genuinely flat
 * and transition organically into surrounding CUHK hillsides.
 */
export function gradeSportsTerraces(grid, pitches, roads, campusBuildings, basins = []) {
  if (!grid || !pitches?.length) return grid;
  const { cols, rows, xMin, zMin, step, scale, heights } = grid;
  const sampleRaw = (x, z) => {
    const fx = (x - xMin) / step, fz = (z - zMin) / step;
    const ix = Math.max(0, Math.min(cols - 2, Math.floor(fx)));
    const iz = Math.max(0, Math.min(rows - 2, Math.floor(fz)));
    const tx = Math.max(0, Math.min(1, fx - ix)), tz = Math.max(0, Math.min(1, fz - iz));
    const h00 = heights[iz * cols + ix] * scale;
    const h10 = heights[iz * cols + ix + 1] * scale;
    const h01 = heights[(iz + 1) * cols + ix] * scale;
    const h11 = heights[(iz + 1) * cols + ix + 1] * scale;
    if (tx + tz <= 1) return h00 + tx * (h10 - h00) + tz * (h01 - h00);
    return h11 + (1 - tx) * (h01 - h11) + (1 - tz) * (h10 - h11);
  };

  const plan = buildSportsPlan({ pitches, buildings: campusBuildings || [] }, sampleRaw, { forGrading: true });
  const protectedNodes = buildProtectedMask(grid, roads, campusBuildings, basins);

  // Grade ground 0.25m below each court's target deck and widen pad footprint slightly
  // so adjacent hillside cut triangles never encroach over court edges!
  const targets = [];
  for (const t of plan.tracks) {
    targets.push([stadiumOutline(t.cx, t.cz, t.ux, t.uz, t.vx, t.vz, t.halfStraight, t.outerR + 2.4, 24), t.deckY - 0.25]);
  }
  for (const a of plan.sharedAprons) {
    targets.push([rectCorners(a.cx, a.cz, a.ux, a.uz, a.vx, a.vz, a.len * 0.5 + 2.8, a.wid * 0.5 + 2.8), a.deckY - 0.25]);
  }
  for (const c of plan.basketballCourts) {
    if (!c.inTrack) {
      targets.push([rectCorners(c.cx, c.cz, c.ux, c.uz, c.vx, c.vz, c.padLen * 0.5 + 3.2, c.padWid * 0.5 + 3.2), c.deckY - 0.25]);
    }
  }
  for (const c of plan.tennisCourts) {
    if (!c.sharedApron && !c.rooftopBuildingId) {
      targets.push([rectCorners(c.cx, c.cz, c.ux, c.uz, c.vx, c.vz, c.padLen * 0.5 + 2.6, c.padWid * 0.5 + 2.6), c.deckY - 0.25]);
    }
  }
  for (const m of plan.multiCourts) {
    if (m.gradePoly) targets.push([m.gradePoly, m.deckY - 0.25]);
  }

  // Grade highest terraces first so lower stadiums/courts carve cleanly without
  // an adjacent upper court's fringe smoothing pushing terrain back onto them!
  targets.sort((a, b) => b[1] - a[1]);
  for (const [poly, elev] of targets) {
    levelPolygonTerrace(grid, poly, elev, protectedNodes);
  }
  return grid;
}
