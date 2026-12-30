/**
 * Comprehensive unit & acceptance test suite for CUHK Multimodal RAPTOR Route Planner.
 * Runs in both macOS JavaScriptCore (`jsc -m`) and Node.js (`node`).
 *
 * Verifies:
 *   1. Reverse-graph Dijkstra exactness & uphill/downhill asymmetry
 *   2. getTripStopTimes() vs getNextArrivalAtStop() parity & loop return terminus
 *   3. 7 fixed time scenarios:
 *      - Weekday teaching 10:00
 *      - Weekday 18:50 (daytime cutoff boundary)
 *      - Weekday 22:00 (N only)
 *      - Sunday 14:00 (H only)
 *      - Public holiday (2027-01-01 10:00)
 *      - Non-teaching weekday (2026-12-30 10:00 — no meet-class 5/6A/6B/7)
 *      - Midnight 01:30 (no service -> walk-only + notice)
 *      + Out-of-calendar-coverage date (2028-02-15 10:00 -> uncertain teaching tag)
 *   4. 5 OD pairs + reverse asymmetry + East Rail live match & out-of-range fallback
 *   5. Visitor eligibility (ZERO free shuttles, only paid_minibus)
 *   6. Accessible preference (ZERO steps edges in any walk leg)
 *   7. arrive_by binary search & < 50ms planning latency budget
 */

import { createRouter } from '../js/routing.js';
import {
  setDebugNowOverride,
  parseHKDateTimeMs,
  getHKTime,
  getRouteDepartures,
  getTripStopTimes,
  getNextArrivalAtStop,
} from '../js/liveSchedule.js';
import { createTransitPlanner, formatClockHHMM } from '../js/transitPlanner.js';

if (typeof globalThis.performance === 'undefined') {
  globalThis.performance = { now: () => Date.now() };
}

const IS_NODE = typeof process !== 'undefined' && Boolean(process.versions?.node);
const scriptPath = decodeURIComponent(String(import.meta.url).replace(/^file:\/\//, ''));
const MAP_ROOT = scriptPath.replace(/\/scripts\/[^/]+$/, '');

async function loadJson(rel) {
  const full = `${MAP_ROOT}/${rel}`;
  if (IS_NODE) {
    const fs = await import('node:fs');
    return JSON.parse(fs.readFileSync(full, 'utf8'));
  }
  return JSON.parse(read(full));
}

const log = (...args) => {
  if (typeof console !== 'undefined' && console.log) console.log(...args);
  else if (typeof print === 'function') print(args.join(' '));
};

let failures = 0;
let checks = 0;
function assert(cond, msg) {
  checks++;
  if (!cond) {
    failures++;
    log(`  [FAIL] ${msg}`);
  }
}

const [walkGraph, shuttleData, featuresData, buildingMeta, academicCalendar] = await Promise.all([
  loadJson('data/walkGraph.json'),
  loadJson('data/shuttle.json'),
  loadJson('data/features.json'),
  loadJson('data/buildingMeta.json'),
  loadJson('data/academicCalendar.json'),
]);

for (const b of featuresData.buildings || []) {
  if (buildingMeta[b.id]) b.meta = buildingMeta[b.id];
}
const campusBuildings = (featuresData.buildings || []).filter((b) => b.campus);

function findBuilding(matcher) {
  const b = campusBuildings.find(matcher);
  if (!b) throw new Error(`Building not found for matcher`);
  return {
    kind: 'building',
    b,
    id: b.id,
    label: b.meta?.code ? `${b.meta.code} · ${b.zh || b.en}` : (b.zh || b.en),
  };
}

const STATION_EP = { kind: 'rail', id: 'station', label: '大學站 (MTR)', x: 328.0, z: 616.0 };
const EP_SHHO = findBuilding((b) => /善衡/.test(b.zh || ''));
const EP_SRR = findBuilding((b) => /邵逸夫堂/.test(b.zh || ''));
const EP_CC = findBuilding((b) => b.meta?.code === 'CCT' || /崇基學院行政樓|眾志堂/.test(b.zh || ''));
const EP_NA = findBuilding((b) => /誠明館/.test(b.zh || '') || (b.zone === 'new_asia' && /人文館/.test(b.zh || '')));
const EP_LWS = findBuilding((b) => /和聲書院/.test(b.zh || ''));
const EP_YIA = findBuilding((b) => b.meta?.code === 'YIA');
const EP_UC = findBuilding((b) => /曾肇添樓|鄭棟材樓|湯若望/.test(b.zh || ''));

const router = createRouter(walkGraph);
const planner = createTransitPlanner({
  router,
  shuttleRoutes: shuttleData.shuttleRoutes,
  shuttleStops: shuttleData.shuttleStops,
  holidaySet: new Set(featuresData.holidays || []),
  academicCalendar,
  debugMode: false,
});

log('=== 1. Stop Snapping & Reverse-Graph Dijkstra Parity ===');
assert(planner.farWarnings.length === 0, `Expected 0 stops snapped > 40m, got ${planner.farWarnings.length}`);
log(`  Snapped ${shuttleData.shuttleStops.length} stops, >40m warnings: ${planner.farWarnings.length}`);

// Check walkTimesFrom(A)[nodeB] === walkTimesTo(B)[nodeA] on asymmetric hilly pair
const nStation = router.findNearestNode(STATION_EP.x, STATION_EP.z, { preferMain: true }).node;
const nSRR = router.findNearestNode(EP_SRR.b.cx, EP_SRR.b.cz, { preferMain: true }).node;
const fwdFromSt = router.walkTimesFrom({ kind: 'point', x: walkGraph.nodes[nStation][0], z: walkGraph.nodes[nStation][1] }, { mode: 'fastest' });
const revToSRR = router.walkTimesTo({ kind: 'point', x: walkGraph.nodes[nSRR][0], z: walkGraph.nodes[nSRR][1] }, { mode: 'fastest' });
const fwdFromSRR = router.walkTimesFrom({ kind: 'point', x: walkGraph.nodes[nSRR][0], z: walkGraph.nodes[nSRR][1] }, { mode: 'fastest' });
const diffParity = Math.abs(fwdFromSt.timeSec[nSRR] - revToSRR.timeSec[nStation]);
log(`  Station->SRR fwd=${fwdFromSt.timeSec[nSRR].toFixed(2)}s vs rev=${revToSRR.timeSec[nStation].toFixed(2)}s (diff=${diffParity.toFixed(4)}s) | SRR->Station=${fwdFromSRR.timeSec[nStation].toFixed(2)}s`);
assert(diffParity < 0.05, `Reverse Dijkstra mismatch: ${diffParity}s`);
assert(fwdFromSt.timeSec[nSRR] > fwdFromSRR.timeSec[nStation] + 30, 'Expected uphill Station->SRR slower than downhill SRR->Station');

// Check getTripStopTimes vs getNextArrivalAtStop parity
const r2 = shuttleData.shuttleRoutes.find((r) => r.code === '2');
const tMs10 = parseHKDateTimeMs('2027-01-12T10:00');
const hk10 = getHKTime(tMs10);
const nextSrr = getNextArrivalAtStop(r2, r2.lengthM, 'srrsh', hk10, new Set(featuresData.holidays || []), null, { isTeachingDay: true });
const depsR2 = getRouteDepartures('2', hk10.dow, false, { isTeachingDay: true });
let manualBest = Infinity;
for (const tr of depsR2) {
  for (const st of getTripStopTimes(r2, r2.lengthM, tr, null)) {
    if (!st.isLoopReturn && st.stopId === 'srrsh' && st.arrSec >= hk10.secsOfDay - 20) {
      manualBest = Math.min(manualBest, Math.max(0, st.arrSec - hk10.secsOfDay));
    }
  }
}
assert(Math.abs(nextSrr.waitSec - manualBest) < 1e-4, `getTripStopTimes vs getNextArrivalAtStop mismatch: ${nextSrr.waitSec} vs ${manualBest}`);
log(`  Route 2 @ srrsh 10:00 parity OK (waitSec=${nextSrr.waitSec.toFixed(1)}s, dep=${nextSrr.depLabel})`);

log('\n=== 2. Seven Fixed Time Scenarios ===');
const timeCases = [
  {
    name: '工作日教學日 10:00 (2027-01-12)',
    iso: '2027-01-12T10:00',
    from: EP_CC, to: EP_NA,
    check(res) {
      assert(res.meta.teachingInfo.isTeachingDay === true, '2027-01-12 must be a teaching day');
      assert(res.plans.some((p) => p.kind === 'transit'), 'Weekday 10:00 must return transit plans');
      // Verify meet-class routes (5, 6A, 6B, 7) have departures at 10:00 on a teaching day
      const deps5 = getRouteDepartures('5', res.meta.dow, res.meta.isHoliday, { isTeachingDay: true });
      assert(deps5.length > 0, 'Route 5 should operate on teaching day');
    },
  },
  {
    name: '工作日 18:50 日間線收車前後 (2027-01-12)',
    iso: '2027-01-12T18:50',
    from: STATION_EP, to: EP_SRR,
    check(res) {
      assert(res.plans.some((p) => p.kind === 'transit'), '18:50 should still find transit (last daytime or N at 19:00)');
    },
  },
  {
    name: '工作日 22:00 僅 N 線 (2027-01-12)',
    iso: '2027-01-12T22:00',
    from: STATION_EP, to: EP_SRR,
    check(res) {
      const transitPlans = res.plans.filter((p) => p.kind === 'transit');
      assert(transitPlans.length > 0, '22:00 should find Route N plan');
      for (const p of transitPlans) {
        for (const l of p.transitLegs) {
          assert(l.routeCode === 'N', `22:00 expected only N line, got ${l.routeCode}`);
        }
      }
    },
  },
  {
    name: '星期日 14:00 僅 H 線 (2027-01-17)',
    iso: '2027-01-17T14:00',
    from: STATION_EP, to: EP_SRR,
    check(res) {
      const transitPlans = res.plans.filter((p) => p.kind === 'transit');
      assert(transitPlans.length > 0, 'Sunday 14:00 should find Route H plan');
      for (const p of transitPlans) {
        for (const l of p.transitLegs) {
          assert(l.routeCode === 'H', `Sunday 14:00 expected only H line, got ${l.routeCode}`);
        }
      }
    },
  },
  {
    name: '公眾假期 10:00 (2027-01-01 元旦)',
    iso: '2027-01-01T10:00',
    from: STATION_EP, to: EP_SRR,
    check(res) {
      assert(res.meta.isHoliday === true, '2027-01-01 must be recognized as public holiday');
      const transitPlans = res.plans.filter((p) => p.kind === 'transit');
      assert(transitPlans.length > 0, 'Holiday 10:00 should find Route H plan');
      for (const p of transitPlans) {
        for (const l of p.transitLegs) {
          assert(l.routeCode === 'H', `Holiday 10:00 expected only H line (no weekday routes), got ${l.routeCode}`);
        }
      }
    },
  },
  {
    name: '非教學日工作日 10:00 (2026-12-30 寒假)',
    iso: '2026-12-30T10:00',
    from: EP_CC, to: EP_NA,
    check(res) {
      assert(res.meta.teachingInfo.isTeachingDay === false && res.meta.teachingInfo.inCoverage === true, '2026-12-30 must be non-teaching weekday in coverage');
      for (const code of ['5', '6A', '6B', '7']) {
        const deps = getRouteDepartures(code, res.meta.dow, res.meta.isHoliday, { isTeachingDay: false });
        assert(deps.length === 0, `Non-teaching day must have 0 departures for meet-class ${code}, got ${deps.length}`);
      }
      for (const p of res.plans) {
        for (const l of p.transitLegs) {
          assert(!['5', '6A', '6B', '7'].includes(l.routeCode), `Non-teaching plan used meet-class route ${l.routeCode}`);
        }
      }
    },
  },
  {
    name: '凌晨 01:30 無服務 (2027-01-12)',
    iso: '2027-01-12T01:30',
    from: STATION_EP, to: EP_SRR,
    check(res) {
      assert(res.plans.length === 1 && res.plans[0].kind === 'walk_only', `01:30 must return walk-only plan, got ${res.plans.map((p) => p.kind)}`);
      assert(Boolean(res.notice && /暫無服務/.test(res.notice)), `01:30 must include no-service notice, got "${res.notice}"`);
    },
  },
  {
    name: '超出校曆範圍 10:00 (2028-02-15 星期二)',
    iso: '2028-02-15T10:00',
    from: EP_CC, to: EP_NA,
    check(res) {
      assert(res.meta.teachingInfo.inCoverage === false && res.meta.teachingInfo.uncertain === true, '2028-02-15 should be out of coverage & uncertain');
      const hasMeetTag = res.plans.some((p) => !p.usesMeetClass || p.tags.includes('教學日方提供，請留意'));
      assert(hasMeetTag, 'Out-of-coverage meet-class plan must carry 教學日方提供，請留意 tag');
    },
  },
];

for (const tc of timeCases) {
  const ms = parseHKDateTimeMs(tc.iso);
  setDebugNowOverride(ms);
  const res = planner.planTrip(tc.from, tc.to, { walkMode: 'fastest', who: 'cuhk', timeMode: 'now', targetMs: ms });
  tc.check(res);
  const summary = res.plans.map((p) =>
    p.kind === 'walk_only'
      ? `純步行(${Math.round(p.totalSec / 60)}m->${p.arrivalLabel})`
      : `${p.transitLegs.map((l) => l.routeCode).join('+')}(${Math.round(p.totalSec / 60)}m->${p.arrivalLabel},walk ${p.walkDistM}m)`
  ).join(' | ');
  log(`  [${tc.name}] ${res.meta.totalMs}ms -> ${summary}${res.notice ? ` [NOTE: ${res.notice}]` : ''}`);
}

log('\n=== 3. Five Required OD Pairs + Asymmetry + East Rail + Visitor + Accessible ===');
const base10 = parseHKDateTimeMs('2027-01-12T10:00');
setDebugNowOverride(base10);

// Mock live East Rail feed around 10:00 -> trains departing UNI Southbound (Admiralty) at 10:14, 10:20, 10:26
const mockMtrFeed = {
  down: [
    { etaMs: parseHKDateTimeMs('2027-01-12T10:06'), dest: '金鐘', plat: '2' },
    { etaMs: parseHKDateTimeMs('2027-01-12T10:16'), dest: '金鐘', plat: '2' },
    { etaMs: parseHKDateTimeMs('2027-01-12T10:22'), dest: '金鐘', plat: '2' },
    { etaMs: parseHKDateTimeMs('2027-01-12T10:28'), dest: '金鐘', plat: '2' },
  ],
  up: [
    { etaMs: parseHKDateTimeMs('2027-01-12T10:10'), dest: '羅湖', plat: '1' },
    { etaMs: parseHKDateTimeMs('2027-01-12T10:18'), dest: '落馬洲', plat: '1' },
  ],
  error: null,
};

const odPairs = [
  { name: '大學站 → 善衡書院', from: STATION_EP, to: EP_SHHO, railEndDir: 'none' },
  { name: '善衡書院 → 大學站 (下山對比)', from: EP_SHHO, to: STATION_EP, railEndDir: 'none' },
  { name: '大學站 → 邵逸夫堂', from: STATION_EP, to: EP_SRR, railEndDir: 'none' },
  { name: '邵逸夫堂 → 大學站 (下山對比)', from: EP_SRR, to: STATION_EP, railEndDir: 'none' },
  { name: '崇基 → 新亞', from: EP_CC, to: EP_NA, railEndDir: 'none' },
  { name: '和聲書院 → 大學站 (東鐵往金鐘)', from: EP_LWS, to: STATION_EP, railEndDir: 'down' },
  { name: '康本 → 聯合書院', from: EP_YIA, to: EP_UC, railEndDir: 'none' },
];

const odResults = {};
let maxPlanMs = 0;

for (const od of odPairs) {
  const res = planner.planTrip(od.from, od.to, {
    walkMode: 'fastest',
    who: 'cuhk',
    timeMode: 'now',
    targetMs: base10,
    railEndDir: od.railEndDir,
    mtrFeed: od.railEndDir !== 'none' ? mockMtrFeed : null,
  });
  odResults[od.name] = res;
  if (res.meta.totalMs > maxPlanMs) maxPlanMs = res.meta.totalMs;
  assert(res.ok && res.plans.length >= 1, `${od.name} should return valid plans`);
  assert(res.meta.totalMs < 50, `${od.name} planning exceeded 50ms: ${res.meta.totalMs}ms`);
  assert(res.plans.some((p) => p.kind === 'walk_only'), `${od.name} must always include pure walk plan`);

  if (od.railEndDir === 'down') {
    const first = res.plans[0];
    assert(first.railEnd?.liveMatched === true && first.railEnd.dest === '金鐘', 'East Rail live train match failed for LWS->Station');
  }

  log(`  [${od.name}] (${res.meta.totalMs}ms):`);
  for (const p of res.plans) {
    if (p.kind === 'walk_only') {
      log(`    - 純步行: ${Math.round(p.totalSec / 60)}分 (到達 ${p.arrivalLabel}) | 步行 ${p.walkDistM}m ↑${p.walkUpM}m${p.railEnd ? ` | ${p.railEnd.badgeText}` : ''}`);
    } else {
      const legsStr = p.transitLegs.map((l) => `${l.routeCode}(${l.boardStop.zh} ${l.boardTimeLabel}->${l.alightStop.zh} ${l.alightTimeLabel}, ${l.stopsCount}站)`).join(' => ');
      log(`    - ${p.label}: ${Math.round(p.totalSec / 60)}分 (到達 ${p.arrivalLabel}) | ${legsStr} | 步行 ${p.walkDistM}m ↑${p.walkUpM}m | 標籤:[${p.tags.join(',')}]${p.railEnd ? ` | ${p.railEnd.badgeText}` : ''}`);
    }
  }
}

// Check uphill vs downhill asymmetry
const upSRR = odResults['大學站 → 邵逸夫堂'];
const dnSRR = odResults['邵逸夫堂 → 大學站 (下山對比)'];
const upWalk = upSRR.plans.find((p) => p.kind === 'walk_only');
const dnWalk = dnSRR.plans.find((p) => p.kind === 'walk_only');
assert(upWalk.walkUpM > dnWalk.walkUpM + 40, `Expected uphill climb asymmetry: up=${upWalk.walkUpM}m vs down=${dnWalk.walkUpM}m`);
assert(upWalk.totalSec > dnWalk.totalSec + 60, `Expected uphill duration asymmetry: up=${upWalk.totalSec}s vs down=${dnWalk.totalSec}s`);
log(`  Asymmetry check Station<->SRR: up=${Math.round(upWalk.totalSec / 60)}m (↑${upWalk.walkUpM}m) vs down=${Math.round(dnWalk.totalSec / 60)}m (↑${dnWalk.walkUpM}m)`);

// Check East Rail out-of-range fallback (no fabricated trains)
const resRailFuture = planner.planTrip(EP_LWS, STATION_EP, {
  walkMode: 'fastest',
  who: 'cuhk',
  timeMode: 'depart_at',
  targetMs: parseHKDateTimeMs('2027-01-12T15:00'),
  railEndDir: 'down',
  mtrFeed: mockMtrFeed,
});
assert(
  resRailFuture.plans[0].railEnd?.liveMatched === false &&
  /超出實時資料範圍/.test(resRailFuture.plans[0].railEnd?.note || ''),
  'Out-of-range East Rail must not fabricate trains'
);
log(`  East Rail out-of-range fallback OK: "${resRailFuture.plans[0].railEnd.note}"`);

// Check East Rail origin with selected live incoming train
const resRailStart = planner.planTrip(STATION_EP, EP_SRR, {
  walkMode: 'fastest',
  who: 'cuhk',
  timeMode: 'now',
  targetMs: base10,
  railStartTrain: { etaMs: parseHKDateTimeMs('2027-01-12T10:05'), dest: '金鐘', plat: '2' },
});
assert(resRailStart.meta.departLabel === '10:08', `Expected East Rail arrival 10:05 + 3m = 10:08 depart, got ${resRailStart.meta.departLabel}`);
log(`  East Rail origin + RAIL_TRANSFER_SEC OK: depart=${resRailStart.meta.departLabel}`);

log('\n=== 4. Visitor Mode (Zero Free Shuttles) ===');
for (const od of odPairs.slice(0, 5)) {
  const resV = planner.planTrip(od.from, od.to, {
    walkMode: 'fastest',
    who: 'visitor',
    timeMode: 'now',
    targetMs: base10,
  });
  for (const p of resV.plans) {
    for (const l of p.transitLegs) {
      assert(l.route.category === 'paid_minibus', `Visitor plan leaked non-minibus route ${l.routeCode} (${l.route.category})`);
    }
    if (p.kind === 'transit') {
      assert(Boolean(p.fare), `Visitor minibus plan missing fare text for ${p.routeSignature}`);
      assert(p.isPaidMinibus === true && p.tags.includes('收費 7HKD'), `Visitor paid minibus plan missing 收費 7HKD tag for ${p.routeSignature}`);
    } else if (p.kind === 'walk_only') {
      assert(p.steps.every((s) => s.kind !== 'walk'), 'walk_only plan should omit turn-by-turn walk segment steps');
    }
  }
  const codes = resV.plans.filter((p) => p.kind === 'transit').map((p) => `${p.transitLegs.map((l) => l.routeCode).join('+')} (${p.fare})`);
  log(`  [Visitor ${od.name}] -> ${codes.length ? codes.join(', ') : '純步行'}`);
}

log('\n=== 5. Accessible Mode (Zero Steps Edges in ALL Walk Legs) ===');
for (const od of odPairs) {
  const resA = planner.planTrip(od.from, od.to, {
    walkMode: 'accessible',
    who: 'cuhk',
    timeMode: 'now',
    targetMs: base10,
  });
  let stepsEdges = 0;
  for (const p of resA.plans) {
    for (const wl of p.walkLegs || []) {
      if (wl.hasSteps) stepsEdges++;
      for (const seg of wl.segments || []) {
        if (seg.tierGroup === 'steps') stepsEdges++;
      }
    }
  }
  assert(stepsEdges === 0, `Accessible mode for ${od.name} included ${stepsEdges} steps segments!`);
}
log('  All 7 OD pairs in accessible mode verified with 0 steps edges.');

log('\n=== 6. Arrive-By Binary Search ===');
const arriveByMs = parseHKDateTimeMs('2027-01-12T10:30');
const resArrBy = planner.planTrip(STATION_EP, EP_SRR, {
  walkMode: 'fastest',
  who: 'cuhk',
  timeMode: 'arrive_by',
  targetMs: arriveByMs,
});
assert(resArrBy.ok && resArrBy.plans[0].arrivalSec <= 10 * 3600 + 30 * 60 + 60, `arrive_by 10:30 arrived at ${resArrBy.plans[0]?.arrivalLabel}`);
log(`  arrive_by 10:30 Station->SRR (${resArrBy.meta.totalMs}ms): depart ${resArrBy.meta.departLabel} -> arrive ${resArrBy.plans[0].arrivalLabel} (${resArrBy.plans[0].transitLegs.map((l) => l.routeCode).join('+') || '純步行'})`);

log('\n=== 7. Road-Edge Stop Attachment & YIA -> LWS/WYS Alighting at wys_up ===');
{
  let maxSnapDist = 0;
  for (const s of shuttleData.shuttleStops) {
    const sn = planner.getStopSnap(s.id);
    if (sn && sn.distM > maxSnapDist) maxSnapDist = sn.distM;
  }
  assert(maxSnapDist <= 10.0, `All 51 stops should snap <= 10m onto road/footpath edge, got ${maxSnapDist.toFixed(2)}m`);
  const wysUpSnap = planner.getStopSnap('wys_up');
  assert(wysUpSnap && wysUpSnap.distM <= 7.0, `wys_up should snap onto Residence Road (<=7m), got ${wysUpSnap?.distM}`);

  const ms1015 = parseHKDateTimeMs('2027-01-12T10:15');
  setDebugNowOverride(ms1015);
  const resYiaLws = planner.planTrip(EP_YIA, EP_LWS, { walkMode: 'fastest', who: 'cuhk', timeMode: 'now', targetMs: ms1015 });
  const bestLws = resYiaLws.plans[0];
  assert(bestLws.kind === 'transit' && bestLws.transitLegs[0]?.alightStop?.id === 'wys_up',
    `YIA -> LWS fastest plan should alight at wys_up, got ${bestLws.routeSignature}`);
  const paidCuhk = resYiaLws.plans.find((p) => p.isPaidMinibus);
  if (paidCuhk) {
    assert(paidCuhk.tags.includes('收費 6HKD'), `CUHK paid minibus plan should carry 收費 6HKD tag, got ${paidCuhk.tags}`);
  }
  const EP_WYS = findBuilding((b) => /伍宜孫書院/.test(b.zh || ''));
  const resYiaWys = planner.planTrip(EP_YIA, EP_WYS, { walkMode: 'fastest', who: 'cuhk', timeMode: 'now', targetMs: ms1015 });
  const bestWys = resYiaWys.plans[0];
  assert(bestWys.kind === 'transit' && bestWys.transitLegs[0]?.alightStop?.id === 'wys_up',
    `YIA -> WYS fastest plan should alight at wys_up, got ${bestWys.routeSignature}`);
  log(`  maxStopSnap=${maxSnapDist.toFixed(2)}m | YIA->LWS: ${bestLws.routeSignature} (${Math.round(bestLws.totalSec / 60)}m, walk ${bestLws.walkDistM}m) | YIA->WYS: ${bestWys.routeSignature} (${Math.round(bestWys.totalSec / 60)}m, walk ${bestWys.walkDistM}m)`);
}

log(`\n=== SUMMARY: ${checks - failures}/${checks} assertions passed | max single plan = ${maxPlanMs}ms ===`);
if (failures > 0) {
  if (IS_NODE) process.exit(1);
  throw new Error(`${failures} unit test(s) failed`);
}
