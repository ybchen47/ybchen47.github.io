import {
  getHKTime,
  getNowMs,
  getRouteDepartures,
  getTripStopTimes,
  evaluateTeachingDay,
} from './liveSchedule.js';

/**
 * Time-dependent Multimodal RAPTOR Route Planner (Walking + CUHK Shuttle/Minibus + MTR East Rail).
 *
 * - Max 2 transit legs (max 1 transfer), up to 1 full loop on loop routes.
 * - Reuses walkGraph Dijkstra (forward & asymmetric reverse-graph) from js/routing.js.
 * - Supports academic calendar teaching days, rider eligibility (cuhk / visitor via route.category),
 *   depart-at / binary-search arrive-by, Pareto top-3 plan selection, East Rail live arrival matching,
 *   and "Missed this bus?" fallback.
 */

export const BOARD_BUFFER_SEC = 60;
export const TRANSFER_PENALTY_SEC = 180;
// Penalty applied to paid minibus plans for CUHK students/staff so free shuttles
// and walking rank ahead unless the paid minibus saves > 10 minutes.
export const PAID_MINIBUS_PENALTY_SEC = 600;
// Estimated walking + faregate entry/exit time between CUHK University Station
// shuttle bus terminus / concourse and MTR East Rail platform (~3 min).
export const RAIL_TRANSFER_SEC = 180;
export const RAIL_PLATFORM_POS = { x: 341.5, z: 625.0 };
export const RAIL_BRAND_COLOR = '#53b7e8';

const MAX_ACCESS_WALK_SEC = 1800;
const MAX_TRANSFER_EUCLID_M = 400;
const MAX_TRANSFER_WALK_SEC = 420;
const MAX_WAIT_SEC = 5400; // 90 min search horizon

export function formatClockHHMM(secsOfDay) {
  const m = ((Math.round(secsOfDay / 60) % 1440) + 1440) % 1440;
  return `${String(Math.floor(m / 60)).padStart(2, '0')}:${String(m % 60).padStart(2, '0')}`;
}

function hkMidnightMs(nowMs) {
  const hk = new Date(nowMs + 8 * 3600 * 1000);
  return Date.UTC(hk.getUTCFullYear(), hk.getUTCMonth(), hk.getUTCDate()) - 8 * 3600 * 1000;
}

function sliceCenterlineFallback(route, boardDist, alightDist, loopWrap) {
  const pts = route.path || [];
  if (pts.length < 2) return [];
  const cd = [0];
  let total = 0;
  for (let i = 1; i < pts.length; i++) {
    total += Math.hypot(pts[i][0] - pts[i - 1][0], pts[i][1] - pts[i - 1][1]);
    cd.push(total);
  }
  const scale = total / Math.max(1, route.lengthM || total);
  const slice = (d0, d1) => {
    const a = Math.max(0, Math.min(total, d0 * scale));
    const b = Math.max(0, Math.min(total, d1 * scale));
    if (b <= a + 0.5) return [];
    const out = [];
    for (let i = 0; i < pts.length - 1; i++) {
      if (cd[i + 1] < a) continue;
      if (!out.length) {
        const t = (a - cd[i]) / Math.max(1e-5, cd[i + 1] - cd[i]);
        out.push([pts[i][0] + (pts[i + 1][0] - pts[i][0]) * t, pts[i][1] + (pts[i + 1][1] - pts[i][1]) * t]);
      }
      if (cd[i + 1] >= b) {
        const t = (b - cd[i]) / Math.max(1e-5, cd[i + 1] - cd[i]);
        out.push([pts[i][0] + (pts[i + 1][0] - pts[i][0]) * t, pts[i][1] + (pts[i + 1][1] - pts[i][1]) * t]);
        break;
      }
      out.push([pts[i + 1][0], pts[i + 1][1]]);
    }
    return out;
  };
  if (loopWrap && alightDist < boardDist) {
    const t = slice(boardDist, route.lengthM || total);
    const h = slice(0, alightDist);
    return t.length && h.length ? [...t, ...h.slice(1)] : (t.length ? t : h);
  }
  return slice(boardDist, alightDist);
}

const attachedWalkGraphs = new WeakSet();

/**
 * Split long road/footpath edges in the in-memory walkGraph at each shuttle stop's
 * perpendicular projection onto the nearest main-component non-steps edge.
 * Prevents mid-block stops (e.g. wys_up on Residence Road) from snapping to an
 * off-road stair dead-end or a distant junction 30m away.
 */
function attachStopsToWalkGraph(router, stops) {
  const graph = router?.graph;
  if (!graph || !router.rebuildIndex || !stops?.length || attachedWalkGraphs.has(graph)) return;
  attachedWalkGraphs.add(graph);

  const { nodes, edges } = graph;
  const isMainAcc = router.isMainAccessibleNode || (() => true);

  const getEdgePts = (e) => {
    const na = nodes[e.a];
    const nb = nodes[e.b];
    const pts = [[na[0], na[1]]];
    const g = e.geom;
    if (g && g.length) {
      if (Array.isArray(g[0])) {
        for (const p of g) pts.push([p[0], p[1]]);
      } else {
        for (let k = 0; k < g.length; k += 2) pts.push([g[k], g[k + 1]]);
      }
    }
    pts.push([nb[0], nb[1]]);
    return pts;
  };

  const candEdges = [];
  for (let ei = 0; ei < edges.length; ei++) {
    const e = edges[ei];
    if (e.tier === 'steps' || e.type === 'connector') continue;
    if (!isMainAcc(e.a) || !isMainAcc(e.b)) continue;
    const pts = getEdgePts(e);
    let total = 0;
    const segs = [];
    for (let k = 0; k < pts.length - 1; k++) {
      const ax = pts[k][0], az = pts[k][1];
      const bx = pts[k + 1][0], bz = pts[k + 1][1];
      const len = Math.hypot(bx - ax, bz - az);
      segs.push({ ax, az, bx, bz, len, cum: total });
      total += len;
    }
    if (total >= 6) candEdges.push({ ei, e, segs, total });
  }

  const splitsByEdge = new Map();
  for (const s of stops) {
    let best = null;
    for (let ci = 0; ci < candEdges.length; ci++) {
      const ce = candEdges[ci];
      for (let k = 0; k < ce.segs.length; k++) {
        const sg = ce.segs[k];
        const dx = sg.bx - sg.ax, dz = sg.bz - sg.az;
        const l2 = dx * dx + dz * dz;
        const t = l2 > 1e-9 ? Math.max(0, Math.min(1, ((s.x - sg.ax) * dx + (s.z - sg.az) * dz) / l2)) : 0;
        const qx = sg.ax + t * dx, qz = sg.az + t * dz;
        const d = Math.hypot(s.x - qx, s.z - qz);
        if (!best || d < best.d) {
          best = { ce, d, qx, qz, along: sg.cum + t * sg.len };
        }
      }
    }
    if (!best || best.d > 15) continue;
    if (best.along < 3.0 || best.ce.total - best.along < 3.0) continue;
    let entry = splitsByEdge.get(best.ce.ei);
    if (!entry) {
      entry = { ce: best.ce, cuts: [] };
      splitsByEdge.set(best.ce.ei, entry);
    }
    entry.cuts.push({ along: best.along, x: best.qx, z: best.qz });
  }

  if (!splitsByEdge.size) return;

  const sliceInteriorGeom = (segs, d0, d1) => {
    const geom = [];
    for (let k = 0; k < segs.length; k++) {
      const sg = segs[k];
      const endD = sg.cum + sg.len;
      if (endD > d0 + 0.1 && endD < d1 - 0.1) {
        geom.push(sg.bx, sg.bz);
      }
    }
    return geom;
  };

  for (const { ce, cuts } of splitsByEdge.values()) {
    cuts.sort((a, b) => a.along - b.along);
    const merged = [];
    for (const c of cuts) {
      if (!merged.length || c.along - merged[merged.length - 1].along >= 2.5) {
        merged.push(c);
      }
    }
    const { ei, e, segs, total } = ce;
    const elevA = nodes[e.a][2] || 0;
    const elevB = nodes[e.b][2] || 0;

    const cutNodes = [];
    for (const c of merged) {
      const t = c.along / total;
      const elev = +(elevA + (elevB - elevA) * t).toFixed(1);
      const id = nodes.length;
      nodes.push([+c.x.toFixed(1), +c.z.toFixed(1), elev]);
      cutNodes.push({ id, along: c.along });
    }

    const breaks = [{ id: e.a, along: 0 }, ...cutNodes, { id: e.b, along: total }];
    for (let i = 0; i < breaks.length - 1; i++) {
      const b0 = breaks[i], b1 = breaks[i + 1];
      const frac = (b1.along - b0.along) / total;
      const subGeom = sliceInteriorGeom(segs, b0.along, b1.along);
      const subEdge = {
        a: b0.id,
        b: b1.id,
        len: e.len * frac,
        tier: e.tier,
        up: e.up * frac,
        down: e.down * frac,
        maxGrade: e.maxGrade,
      };
      if (subGeom.length) subEdge.geom = subGeom;
      if (i === 0) edges[ei] = subEdge;
      else edges.push(subEdge);
    }
  }

  router.rebuildIndex();
}

export function createTransitPlanner({
  router,
  shuttleRoutes = [],
  shuttleStops = [],
  holidaySet = new Set(),
  academicCalendar = null,
  getRouteScheduleInfo = null,
  getRouteLaneSegment = null,
  debugMode = false,
}) {
  // Merge academicCalendar holidays (2026 + 2027) with features.json holidays
  const mergedHolidays = new Set(holidaySet);
  for (const d of academicCalendar?.holidays || []) mergedHolidays.add(d);

  const stops = shuttleStops;
  const nStops = stops.length;
  const stopIdxById = new Map();
  for (let i = 0; i < nStops; i++) stopIdxById.set(stops[i].id, i);

  // 0. Ensure every mid-block shuttle stop has a walkGraph vertex right on its road/footpath edge
  attachStopsToWalkGraph(router, stops);

  // 1. Snap every shuttleStop to nearest walkGraph node (standard & accessible)
  const snapStd = new Array(nStops);
  const snapAcc = new Array(nStops);
  const farWarnings = [];

  for (let i = 0; i < nStops; i++) {
    const s = stops[i];
    const hitStd = router.findNearestNode(s.x, s.z, { preferMain: true, forbidSteps: false, maxDist: 250 });
    const hitAcc = router.findNearestNode(s.x, s.z, { preferMain: true, forbidSteps: true, maxDist: 250 });
    snapStd[i] = hitStd ? { node: hitStd.node, distM: hitStd.dist } : { node: -1, distM: Infinity };
    snapAcc[i] = hitAcc ? { node: hitAcc.node, distM: hitAcc.dist } : { node: -1, distM: Infinity };
    if (hitStd && hitStd.dist > 40) {
      farWarnings.push({ id: s.id, zh: s.zh, distM: +hitStd.dist.toFixed(1) });
    }
  }
  if (debugMode && farWarnings.length) {
    console.warn('[CUHK Transit] Shuttle stops snapped > 40m from walkGraph:', farWarnings);
  }

  // 2. Route -> stop index mapping
  const routesByCode = new Map();
  const routesAtStop = Array.from({ length: nStops }, () => []);
  for (let ri = 0; ri < shuttleRoutes.length; ri++) {
    const r = shuttleRoutes[ri];
    routesByCode.set(r.code, r);
    const seen = new Set();
    for (const st of r.stops || []) {
      const si = stopIdxById.get(st.id);
      if (si !== undefined && !seen.has(si)) {
        seen.add(si);
        routesAtStop[si].push(ri);
      }
    }
  }

  // 3. Lazy-computed & cached inter-stop transfer walk times (<= 400m Euclidean)
  const transferCache = new Map(); // key: `${walkMode}|${stopIdx}` -> Array<{ toIdx, timeSec, distM, upM }>

  function getTransfersFrom(stopIdx, walkMode) {
    const key = `${walkMode}|${stopIdx}`;
    if (transferCache.has(key)) return transferCache.get(key);
    const s = stops[stopIdx];
    const snaps = walkMode === 'accessible' ? snapAcc : snapStd;
    const field = router.walkTimesFrom({ x: s.x, z: s.z }, { mode: walkMode });
    const list = [];
    for (let j = 0; j < nStops; j++) {
      if (j === stopIdx) continue;
      const o = stops[j];
      const euclid = Math.hypot(o.x - s.x, o.z - s.z);
      if (euclid > MAX_TRANSFER_EUCLID_M) continue;
      const sn = snaps[j];
      if (sn.node < 0) continue;
      const t = field.timeSec[sn.node];
      if (!Number.isFinite(t)) continue;
      const totalT = t + sn.distM / 1.35;
      if (totalT <= MAX_TRANSFER_WALK_SEC) {
        list.push({
          toIdx: j,
          timeSec: totalT,
          distM: field.distM[sn.node] + sn.distM,
          upM: field.upM[sn.node],
        });
      }
    }
    transferCache.set(key, list);
    return list;
  }

  // 4. Cached daily schedule expansion per (dateStr, dow, isHoliday, isTeachingDay)
  const dayScheduleCache = new Map();

  function getDaySchedule(dateStr, dow, isHoliday, isTeachingDay) {
    const hasLaneInfo = Boolean(getRouteScheduleInfo?.(shuttleRoutes[0]?.code));
    const key = `${dateStr}|${dow}|${isHoliday ? 1 : 0}|${isTeachingDay ? 1 : 0}|${hasLaneInfo ? 1 : 0}`;
    if (dayScheduleCache.has(key)) return dayScheduleCache.get(key);

    const perRoute = shuttleRoutes.map((rawRoute) => {
      const info = getRouteScheduleInfo?.(rawRoute.code);
      const route = info?.route || rawRoute;
      const totalLen = info?.totalLen || route.lengthM || 0;
      const bypassVariant = info?.bypassVariant || null;
      const trips = getRouteDepartures(route.code, dow, isHoliday, { isTeachingDay });
      const expanded = trips.map((trip) => {
        const stopTimes = getTripStopTimes(route, totalLen, trip, bypassVariant);
        const stopIdxs = stopTimes.map((st) => stopIdxById.get(st.stopId) ?? -1);
        return { trip, stopTimes, stopIdxs, totalLen };
      });
      return { route, totalLen, bypassVariant, trips: expanded };
    });

    if (dayScheduleCache.size > 6) dayScheduleCache.clear();
    dayScheduleCache.set(key, perRoute);
    return perRoute;
  }

  function isRouteAllowed(route, who) {
    if (who === 'visitor') return route.category === 'paid_minibus';
    return true;
  }

  /**
   * Core RAPTOR evaluation (max 2 transit legs = max 1 transfer) given precomputed
   * forward accessField & reverse egressField.
   */
  function runRaptorCore({
    departSec,
    dateStr,
    dow,
    isHoliday,
    isTeachingDay,
    who,
    walkMode,
    accessField,
    egressField,
    logDebug = false,
  }) {
    const t0 = performance.now();
    const snaps = walkMode === 'accessible' ? snapAcc : snapStd;
    const daySched = getDaySchedule(dateStr, dow, isHoliday, isTeachingDay);

    // Keep up to 2 Pareto labels per (round, stop): [0] earliest arrival, [1] lowest walk effort
    // Label: { arrSec, walkTime, walkDist, walkUp, transfers, leg, prevLabel, transferWalk }
    const rounds = [
      Array.from({ length: nStops }, () => []),
      Array.from({ length: nStops }, () => []),
      Array.from({ length: nStops }, () => []),
    ];

    const markedPrev = new Uint8Array(nStops);
    const roundCounts = [0, 0, 0];

    const tryInsertLabel = (roundArr, stopIdx, cand) => {
      const bag = roundArr[stopIdx];
      // Reject if strictly dominated by any existing label in this bag
      for (let i = 0; i < bag.length; i++) {
        const b = bag[i];
        if (b.arrSec <= cand.arrSec + 1 && b.walkDist <= cand.walkDist + 15 && b.walkUp <= cand.walkUp + 1) {
          return false;
        }
      }
      // Remove any existing labels strictly dominated by cand
      for (let i = bag.length - 1; i >= 0; i--) {
        const b = bag[i];
        if (cand.arrSec <= b.arrSec + 1 && cand.walkDist <= b.walkDist + 15 && cand.walkUp <= b.walkUp + 1) {
          bag.splice(i, 1);
        }
      }
      bag.push(cand);
      // Cap bag size at 2: keep earliest arrival + lowest walking effort
      if (bag.length > 2) {
        bag.sort((a, b) => a.arrSec - b.arrSec);
        const fastest = bag[0];
        let leastWalk = bag[1];
        for (let i = 2; i < bag.length; i++) {
          const scoreI = bag[i].walkDist + bag[i].walkUp * 12;
          const scoreBest = leastWalk.walkDist + leastWalk.walkUp * 12;
          if (scoreI < scoreBest) leastWalk = bag[i];
        }
        bag.length = 0;
        bag.push(fastest, leastWalk);
      }
      return true;
    };

    // Round 0: Access walking from origin to all reachable stops
    for (let s = 0; s < nStops; s++) {
      const sn = snaps[s];
      if (sn.node < 0) continue;
      const t = accessField.timeSec[sn.node];
      if (!Number.isFinite(t)) continue;
      const extraT = sn.distM / 1.35;
      const wTime = t + extraT;
      if (wTime > MAX_ACCESS_WALK_SEC) continue;
      rounds[0][s].push({
        arrSec: departSec + wTime,
        walkTime: wTime,
        walkDist: accessField.distM[sn.node] + sn.distM,
        walkUp: accessField.upM[sn.node],
        transfers: 0,
        leg: null,
        prevLabel: null,
        transferWalk: null,
      });
      markedPrev[s] = 1;
      roundCounts[0]++;
    }

    // Track whether any eligible service exists at all in this time window
    let anyEligibleTrips = false;

    // Rounds k = 1, 2 (max 2 transit legs = max 1 transfer)
    for (let k = 1; k <= 2; k++) {
      const markedNext = new Uint8Array(nStops);
      const candRoutes = new Uint8Array(shuttleRoutes.length);
      for (let s = 0; s < nStops; s++) {
        if (!markedPrev[s]) continue;
        for (const ri of routesAtStop[s]) candRoutes[ri] = 1;
      }

      for (let ri = 0; ri < shuttleRoutes.length; ri++) {
        if (!candRoutes[ri]) continue;
        const rData = daySched[ri];
        const route = rData.route;
        if (!isRouteAllowed(route, who)) continue;

        const trips = rData.trips;
        for (let ti = 0; ti < trips.length; ti++) {
          const tObj = trips[ti];
          const stList = tObj.stopTimes;
          const sIdxs = tObj.stopIdxs;
          const m = stList.length;
          if (m < 2) continue;
          // Quick horizon prune
          const lastArr = stList[m - 1].arrSec;
          if (lastArr < departSec || tObj.trip.depSec > departSec + MAX_WAIT_SEC + 1800) continue;
          anyEligibleTrips = true;

          // Base stops excluding synthetic loop-return entry for lap counting
          const hasLoopReturn = route.isLoop && stList[m - 1].isLoopReturn;
          const baseCount = hasLoopReturn ? m - 1 : m;
          const lastBaseStopId = baseCount > 0 ? stList[baseCount - 1].stopId : null;
          const hasDropOffTerminus =
            route.isLoop &&
            baseCount >= 2 &&
            lastBaseStopId !== stList[0].stopId &&
            (lastBaseStopId === 'station' || lastBaseStopId === 'piazza');
          // For single-terminus continuous loops (1, N, H), find the next scheduled departure
          // at the terminus so loop wrap-around strictly follows official timetable times.
          let nextScheduledTrip = null;
          if (route.isLoop && hasLoopReturn && !hasDropOffTerminus) {
            const retArr = stList[m - 1].arrSec;
            for (let nti = ti + 1; nti < trips.length; nti++) {
              const nt = trips[nti];
              if (nt.trip.depSec >= retArr - 15) {
                if (nt.trip.depSec - retArr <= 1200) nextScheduledTrip = nt;
                break;
              }
            }
          }

          for (let bi = 0; bi < baseCount; bi++) {
            // Do not allow boarding at an alighting-only drop-off terminus (e.g. station on 2/2S/4/8, piazza on 3)
            if (hasDropOffTerminus && bi === baseCount - 1) continue;
            const bStopIdx = sIdxs[bi];
            if (bStopIdx < 0 || !markedPrev[bStopIdx]) continue;
            const prevBag = rounds[k - 1][bStopIdx];
            if (!prevBag.length) continue;

            const boardSt = stList[bi];
            const minBoardReady = boardSt.arrSec - BOARD_BUFFER_SEC;

            // Find best feasible predecessor label at bStopIdx (earliest or lowest-walk)
            for (let li = 0; li < prevBag.length; li++) {
              const pLab = prevBag[li];
              if (pLab.arrSec > minBoardReady) continue;
              if (boardSt.arrSec - pLab.arrSec > MAX_WAIT_SEC) continue;
              // Avoid boarding the exact same route twice back-to-back
              if (pLab.leg && pLab.leg.route.code === route.code) continue;

              // 1. Standard forward alighting along this trip (including loop return back to origin)
              const maxAi = hasDropOffTerminus ? baseCount : m;
              for (let ai = bi + 1; ai < maxAi; ai++) {
                const aStopIdx = sIdxs[ai];
                if (aStopIdx < 0 || aStopIdx === bStopIdx) continue;
                const alightSt = stList[ai];
                const cand = {
                  arrSec: alightSt.arrSec,
                  walkTime: pLab.walkTime,
                  walkDist: pLab.walkDist,
                  walkUp: pLab.walkUp,
                  transfers: k - 1,
                  prevLabel: pLab,
                  transferWalk: null,
                  leg: {
                    route,
                    trip: tObj.trip,
                    boardStopIdx: bStopIdx,
                    alightStopIdx: aStopIdx,
                    boardStop: stops[bStopIdx],
                    alightStop: stops[aStopIdx],
                    boardArrSec: boardSt.arrSec,
                    boardDepSec: boardSt.depSec,
                    alightArrSec: alightSt.arrSec,
                    boardDist: boardSt.dist,
                    alightDist: alightSt.dist,
                    stopsCount: ai - bi,
                    useBypass: boardSt.useBypass,
                    loopWrap: false,
                    boardSeqIdx: bi,
                    alightSeqIdx: ai,
                    tripObj: tObj,
                    nextTripObj: null,
                    baseCount,
                  },
                };
                if (tryInsertLabel(rounds[k], aStopIdx, cand)) {
                  markedNext[aStopIdx] = 1;
                }
              }

              // 2. Loop wrap-around on true continuous loops (1, N, H): cross origin terminus onto
              //    the next scheduled departure (max 1 full lap, never fabricating off-schedule trips)
              if (nextScheduledTrip && bi > 0 && baseCount >= 2) {
                const ntStList = nextScheduledTrip.stopTimes;
                const ntSIdxs = nextScheduledTrip.stopIdxs;
                const ntBase = nextScheduledTrip.stopTimes.length - (ntStList[ntStList.length - 1]?.isLoopReturn ? 1 : 0);
                for (let ai = 1; ai < Math.min(bi, ntBase); ai++) {
                  const stopsRidden = (baseCount - bi) + ai;
                  if (stopsRidden >= baseCount) break; // strictly <= 1 full lap
                  const aStopIdx = ntSIdxs[ai];
                  if (aStopIdx < 0 || aStopIdx === bStopIdx) continue;
                  const wrapAlSt = ntStList[ai];
                  const cand = {
                    arrSec: wrapAlSt.arrSec,
                    walkTime: pLab.walkTime,
                    walkDist: pLab.walkDist,
                    walkUp: pLab.walkUp,
                    transfers: k - 1,
                    prevLabel: pLab,
                    transferWalk: null,
                    leg: {
                      route,
                      trip: tObj.trip,
                      boardStopIdx: bStopIdx,
                      alightStopIdx: aStopIdx,
                      boardStop: stops[bStopIdx],
                      alightStop: stops[aStopIdx],
                      boardArrSec: boardSt.arrSec,
                      boardDepSec: boardSt.depSec,
                      alightArrSec: wrapAlSt.arrSec,
                      boardDist: boardSt.dist,
                      alightDist: wrapAlSt.dist,
                      stopsCount: stopsRidden,
                      useBypass: boardSt.useBypass,
                      loopWrap: true,
                      boardSeqIdx: bi,
                      alightSeqIdx: ai,
                      tripObj: tObj,
                      nextTripObj: nextScheduledTrip,
                      baseCount,
                    },
                  };
                  if (tryInsertLabel(rounds[k], aStopIdx, cand)) {
                    markedNext[aStopIdx] = 1;
                  }
                }
              }
            }
          }
        }
      }

      // After Round 1: relax inter-stop walking transfers (<= 400m) for Round 2 boarding
      if (k === 1) {
        const transferMarked = Uint8Array.from(markedNext);
        for (let s = 0; s < nStops; s++) {
          if (!markedNext[s]) continue;
          const sBag = rounds[1][s];
          if (!sBag.length) continue;
          const xfers = getTransfersFrom(s, walkMode);
          for (let xi = 0; xi < xfers.length; xi++) {
            const xf = xfers[xi];
            for (let li = 0; li < sBag.length; li++) {
              const lab = sBag[li];
              if (lab.transferWalk) continue; // don't chain two foot transfers
              const cand = {
                arrSec: lab.arrSec + xf.timeSec,
                walkTime: lab.walkTime + xf.timeSec,
                walkDist: lab.walkDist + xf.distM,
                walkUp: lab.walkUp + xf.upM,
                transfers: lab.transfers,
                prevLabel: lab,
                transferWalk: {
                  fromStopIdx: s,
                  toStopIdx: xf.toIdx,
                  timeSec: xf.timeSec,
                  distM: xf.distM,
                  upM: xf.upM,
                },
                leg: null,
              };
              if (tryInsertLabel(rounds[1], xf.toIdx, cand)) {
                transferMarked[xf.toIdx] = 1;
              }
            }
          }
        }
        markedPrev.set(transferMarked);
      } else {
        markedPrev.set(markedNext);
      }

      let cnt = 0;
      for (let s = 0; s < nStops; s++) if (markedNext[s]) cnt++;
      roundCounts[k] = cnt;
      if (cnt === 0) break;
    }

    // Collect all feasible destination arrival candidates from Rounds 1 & 2
    const destCands = [];
    for (let k = 1; k <= 2; k++) {
      for (let s = 0; s < nStops; s++) {
        const bag = rounds[k][s];
        if (!bag.length) continue;
        const sn = snaps[s];
        if (sn.node < 0) continue;
        const egTime = egressField.timeSec[sn.node];
        if (!Number.isFinite(egTime)) continue;
        const extraT = sn.distM / 1.35;
        const wTime = egTime + extraT;
        if (wTime > MAX_ACCESS_WALK_SEC) continue;
        const wDist = egressField.distM[sn.node] + sn.distM;
        const wUp = egressField.upM[sn.node];

        for (let li = 0; li < bag.length; li++) {
          const lab = bag[li];
          if (lab.transferWalk) continue; // alight stop must come from a transit leg, not trailing transfer
          let isPaidMinibus = false;
          for (let cur = lab; cur; cur = cur.prevLabel) {
            if (cur.leg?.route?.category === 'paid_minibus') { isPaidMinibus = true; break; }
          }
          const totalArrSec = lab.arrSec + wTime;
          const totalWalkDist = lab.walkDist + wDist;
          const totalWalkUp = lab.walkUp + wUp;
          const paidPenalty = who === 'cuhk' && isPaidMinibus ? PAID_MINIBUS_PENALTY_SEC : 0;
          destCands.push({
            alightStopIdx: s,
            label: lab,
            isPaidMinibus,
            arrSec: totalArrSec,
            effectiveScore: totalArrSec + lab.transfers * TRANSFER_PENALTY_SEC + paidPenalty,
            transfers: lab.transfers,
            walkTimeSec: lab.walkTime + wTime,
            walkDistM: totalWalkDist,
            walkUpM: totalWalkUp,
            egressWalk: { timeSec: wTime, distM: wDist, upM: wUp },
          });
        }
      }
    }

    const elapsedMs = +(performance.now() - t0).toFixed(2);
    if (logDebug && debugMode) {
      console.log(
        `[CUHK RAPTOR] r0=${roundCounts[0]} stops, r1=${roundCounts[1]} stops, r2=${roundCounts[2]} stops | cands=${destCands.length} | ${elapsedMs}ms`
      );
    }

    return { destCands, anyEligibleTrips, roundCounts, raptorMs: elapsedMs, daySched };
  }

  /**
   * Unwind a winning RAPTOR candidate into ordered steps & compute exact walk polylines.
   */
  function materializeTransitPlan({
    cand,
    fromEndpoint,
    toEndpoint,
    departSec,
    walkMode,
    daySched,
    teachingInfo,
    railStartInfo,
    railEndDir,
    mtrFeed,
    dayStartMs,
    nowMs,
    timeMode,
    who,
  }) {
    // Collect transit legs & mid-transfers in chronological order
    const chain = [];
    let cur = cand.label;
    while (cur && (cur.leg || cur.transferWalk)) {
      chain.push(cur);
      cur = cur.prevLabel;
    }
    chain.reverse();

    const walkReq = (a, b) => router.findRoute(a, b, { mode: walkMode });
    const steps = [];
    const transitLegs = [];
    const walkLegs = [];
    let usesMeetClass = false;
    let minibusFare = null;
    let totalWalkDist = 0;
    let totalWalkUp = 0;
    let totalWalkTime = 0;

    if (railStartInfo) {
      steps.push({
        kind: 'rail',
        color: RAIL_BRAND_COLOR,
        title: railStartInfo.trainLabel
          ? `乘東鐵 ${railStartInfo.trainLabel} 抵大學站（實時）`
          : '於東鐵大學站出發',
        sub: railStartInfo.trainLabel ? `出閘步行約 ${Math.round(RAIL_TRANSFER_SEC / 60)} 分鐘` : '已到達大學站',
        focusPos: RAIL_PLATFORM_POS,
        durationSec: railStartInfo.trainLabel ? RAIL_TRANSFER_SEC : 0,
      });
    }

    // First leg: walk from origin to first boarding stop
    const firstBus = chain.find((c) => c.leg)?.leg;
    if (!firstBus) return null;
    const firstWalk = walkReq(fromEndpoint, { kind: 'point', x: firstBus.boardStop.x, z: firstBus.boardStop.z });
    const firstWalkSec = firstWalk?.ok ? firstWalk.totalTimeSec : Math.round(firstBus.boardArrSec - departSec);
    const firstWalkDist = firstWalk?.ok ? firstWalk.totalDist : 0;
    const firstWalkUp = firstWalk?.ok ? firstWalk.totalUp : 0;
    totalWalkDist += firstWalkDist;
    totalWalkUp += firstWalkUp;
    totalWalkTime += firstWalkSec;
    if (firstWalk?.ok) walkLegs.push(firstWalk);

    if (firstWalkDist >= 8) {
      steps.push({
        kind: 'walk',
        color: '#64748b',
        title: `步行至 ${firstBus.boardStop.zh} 站`,
        sub: `${Math.round(firstWalkDist)} m${firstWalkUp >= 2 ? ` · ↑${Math.round(firstWalkUp)} m` : ''}`,
        walkDistM: Math.round(firstWalkDist),
        walkUpM: Math.round(firstWalkUp),
        walkMin: Math.max(1, Math.round(firstWalkSec / 60)),
        focusPos: { x: firstBus.boardStop.x, z: firstBus.boardStop.z },
        walkRoute: firstWalk?.ok ? firstWalk : null,
        durationSec: firstWalkSec,
      });
    }

    let prevBusTimeCursor = departSec + firstWalkSec;

    const extractPassStops = (lg) => {
      const out = [];
      const pushFrom = (stList, sIdxs, fromI, toI) => {
        for (let idx = fromI; idx < toI; idx++) {
          const si = sIdxs[idx];
          if (si === undefined || si < 0) continue;
          const stObj = stops[si];
          const tEntry = stList[idx];
          if (!stObj || !tEntry) continue;
          out.push({
            id: stObj.id,
            zh: stObj.zh,
            x: stObj.x,
            z: stObj.z,
            timeLabel: formatClockHHMM(tEntry.arrSec),
          });
        }
      };
      if (lg.tripObj && Number.isInteger(lg.boardSeqIdx) && Number.isInteger(lg.alightSeqIdx)) {
        if (!lg.loopWrap) {
          pushFrom(lg.tripObj.stopTimes, lg.tripObj.stopIdxs, lg.boardSeqIdx + 1, lg.alightSeqIdx);
        } else if (lg.nextTripObj) {
          pushFrom(lg.tripObj.stopTimes, lg.tripObj.stopIdxs, lg.boardSeqIdx + 1, lg.baseCount || lg.tripObj.stopTimes.length);
          pushFrom(lg.nextTripObj.stopTimes, lg.nextTripObj.stopIdxs, 0, lg.alightSeqIdx);
        }
      }
      return out;
    };

    for (let i = 0; i < chain.length; i++) {
      const node = chain[i];
      if (node.transferWalk) {
        const fromSt = stops[node.transferWalk.fromStopIdx];
        const toSt = stops[node.transferWalk.toStopIdx];
        const xWalk = walkReq(
          { kind: 'point', x: fromSt.x, z: fromSt.z },
          { kind: 'point', x: toSt.x, z: toSt.z }
        );
        const xSec = xWalk?.ok ? xWalk.totalTimeSec : Math.round(node.transferWalk.timeSec);
        const xDist = xWalk?.ok ? xWalk.totalDist : node.transferWalk.distM;
        const xUp = xWalk?.ok ? xWalk.totalUp : node.transferWalk.upM;
        totalWalkDist += xDist;
        totalWalkUp += xUp;
        totalWalkTime += xSec;
        if (xWalk?.ok) walkLegs.push(xWalk);
        steps.push({
          kind: 'walk',
          isTransfer: true,
          color: '#64748b',
          title: `步行轉乘至 ${toSt.zh} 站`,
          sub: `${Math.round(xDist)} m${xUp >= 2 ? ` · ↑${Math.round(xUp)} m` : ''}`,
          walkDistM: Math.round(xDist),
          walkUpM: Math.round(xUp),
          walkMin: Math.max(1, Math.round(xSec / 60)),
          focusPos: { x: toSt.x, z: toSt.z },
          walkRoute: xWalk?.ok ? xWalk : null,
          durationSec: xSec,
        });
        prevBusTimeCursor += xSec;
      } else if (node.leg) {
        const lg = node.leg;
        if (lg.route.category === 'meet_class') usesMeetClass = true;
        if (lg.route.category === 'paid_minibus' && lg.route.fare) minibusFare = lg.route.fare;

        const waitSec = Math.round(lg.boardArrSec - prevBusTimeCursor);
        const waitMin = Math.max(0, Math.round(waitSec / 60));
        const isTightCatch = waitSec <= 180; // <= 3 min slack after walking to stop
        const rideSec = Math.max(30, Math.round(lg.alightArrSec - lg.boardArrSec));
        const rideMin = Math.max(1, Math.round(rideSec / 60));
        const passStops = extractPassStops(lg);
        const prevStopZh = passStops.length ? passStops[passStops.length - 1].zh : null;
        const lanePts =
          getRouteLaneSegment?.(lg.route.code, lg.boardDist, lg.alightDist, {
            useBypass: lg.useBypass,
            loopWrap: lg.loopWrap,
          }) || sliceCenterlineFallback(lg.route, lg.boardDist, lg.alightDist, lg.loopWrap);

        const transitLegObj = {
          route: lg.route,
          routeCode: lg.route.code,
          color: lg.route.color,
          textDark: Boolean(lg.route.textDark),
          depLabel: lg.trip.depLabel,
          variantLabel: lg.trip.variantLabel,
          boardStop: lg.boardStop,
          alightStop: lg.alightStop,
          boardArrSec: lg.boardArrSec,
          boardTimeLabel: formatClockHHMM(lg.boardArrSec),
          alightArrSec: lg.alightArrSec,
          alightTimeLabel: formatClockHHMM(lg.alightArrSec),
          stopsCount: lg.stopsCount,
          passStops,
          prevStopZh,
          waitSec,
          waitMin,
          isTightCatch,
          rideSec,
          rideMin,
          useBypass: lg.useBypass,
          loopWrap: lg.loopWrap,
          lanePts,
        };
        transitLegs.push(transitLegObj);

        const isPaidLeg = lg.route.category === 'paid_minibus';
        const routeDisp = isPaidLeg ? `收費小巴 ${lg.route.code}` : `${lg.route.code} 號線`;
        steps.push({
          kind: 'bus',
          color: lg.route.color,
          textDark: Boolean(lg.route.textDark),
          routeCode: lg.route.code,
          isPaidMinibus: isPaidLeg,
          depLabel: lg.trip.depLabel,
          title: `乘搭 ${routeDisp}`,
          sub: `${lg.route.zh}${lg.trip.variantLabel ? ` · ${lg.trip.variantLabel}` : ''}`,
          focusPos: { x: lg.boardStop.x, z: lg.boardStop.z },
          transitLeg: transitLegObj,
          durationSec: Math.max(60, Math.round(lg.alightArrSec - prevBusTimeCursor)),
        });
        steps.push({
          kind: 'alight',
          color: lg.route.color,
          textDark: Boolean(lg.route.textDark),
          title: `於 ${lg.alightStop.zh} 下車`,
          sub: prevStopZh ? `經過 ${prevStopZh} 之後` : '',
          focusPos: { x: lg.alightStop.x, z: lg.alightStop.z },
          transitLeg: transitLegObj,
          durationSec: 0,
        });
        prevBusTimeCursor = lg.alightArrSec;
      }
    }

    // Final leg: walk from last alighting stop to destination
    const lastBus = transitLegs[transitLegs.length - 1];
    const lastWalk = walkReq({ kind: 'point', x: lastBus.alightStop.x, z: lastBus.alightStop.z }, toEndpoint);
    const lastWalkSec = lastWalk?.ok ? lastWalk.totalTimeSec : Math.round(cand.egressWalk.timeSec);
    const lastWalkDist = lastWalk?.ok ? lastWalk.totalDist : cand.egressWalk.distM;
    const lastWalkUp = lastWalk?.ok ? lastWalk.totalUp : cand.egressWalk.upM;
    totalWalkDist += lastWalkDist;
    totalWalkUp += lastWalkUp;
    totalWalkTime += lastWalkSec;
    if (lastWalk?.ok) walkLegs.push(lastWalk);

    let arrivedDestSec = lastBus.alightArrSec + lastWalkSec;

    if (lastWalkDist >= 8) {
      steps.push({
        kind: 'walk',
        color: '#64748b',
        title: toEndpoint.kind === 'rail' ? '步行至大學站' : '步行至目的地',
        sub: `${Math.round(lastWalkDist)} m${lastWalkUp >= 2 ? ` · ↑${Math.round(lastWalkUp)} m` : ''}`,
        walkDistM: Math.round(lastWalkDist),
        walkUpM: Math.round(lastWalkUp),
        walkMin: Math.max(1, Math.round(lastWalkSec / 60)),
        focusPos: { x: lastBus.alightStop.x, z: lastBus.alightStop.z },
        walkRoute: lastWalk?.ok ? lastWalk : null,
        durationSec: lastWalkSec,
      });
    }

    // Optional MTR East Rail transfer & live train match when destination is University Station
    const railEnd = buildEastRailEndStep({
      toEndpoint,
      railEndDir,
      arrivedStationSec: arrivedDestSec,
      dayStartMs,
      nowMs,
      timeMode,
      mtrFeed,
    });
    if (railEnd) {
      steps.push(...railEnd.steps);
      arrivedDestSec = railEnd.finalArrSec;
    }

    // Compute "Missed this bus?" next departure on the first bus leg
    const missedBus = computeMissedBusFallback(transitLegs[0], daySched, lastBus.alightArrSec - transitLegs[0].boardArrSec + lastWalkSec);

    const totalSec = Math.max(60, Math.round(arrivedDestSec - departSec));
    const isPaidMinibus = transitLegs.some((l) => l.route.category === 'paid_minibus');
    const paidTag = who === 'visitor' ? '收費 7HKD' : '收費 6HKD';
    const tags = isPaidMinibus ? [paidTag, '按時刻表估算'] : ['按時刻表估算'];
    if (railEnd?.liveMatched || railStartInfo?.trainLabel) tags.push('實時');
    if (usesMeetClass) {
      tags.push(teachingInfo.uncertain ? '教學日方提供，請留意' : '教學日');
    }

    return {
      kind: 'transit',
      isPaidMinibus,
      routeSignature: transitLegs.map((l) => `${l.routeCode}:${l.boardStop.id}->${l.alightStop.id}`).join('|'),
      departSec,
      arrivalSec: arrivedDestSec,
      departLabel: formatClockHHMM(departSec),
      arrivalLabel: formatClockHHMM(arrivedDestSec),
      totalSec,
      transfers: cand.transfers,
      walkDistM: Math.round(totalWalkDist),
      walkUpM: Math.round(totalWalkUp),
      walkTimeSec: Math.round(totalWalkTime),
      firstWalkSec: Math.round(firstWalkSec),
      fare: minibusFare,
      tags,
      usesMeetClass,
      steps,
      walkLegs,
      transitLegs,
      railEnd,
      railStartInfo,
      missedBus,
      originLabel: fromEndpoint.label || '起點',
      destLabel: toEndpoint.label || '目的地',
      destIsRail: toEndpoint.kind === 'rail',
      originPos: firstWalk?.startCoord
        ? { x: firstWalk.startCoord[0], z: firstWalk.startCoord[1] }
        : Number.isFinite(fromEndpoint.x)
          ? { x: fromEndpoint.x, z: fromEndpoint.z }
          : firstBus.boardStop ? { x: firstBus.boardStop.x, z: firstBus.boardStop.z } : null,
      destPos: lastWalk?.endCoord
        ? { x: lastWalk.endCoord[0], z: lastWalk.endCoord[1] }
        : Number.isFinite(toEndpoint.x)
          ? { x: toEndpoint.x, z: toEndpoint.z }
          : lastBus.alightStop ? { x: lastBus.alightStop.x, z: lastBus.alightStop.z } : null,
    };
  }

  function buildEastRailEndStep({ toEndpoint, railEndDir, arrivedStationSec, dayStartMs, nowMs, timeMode, mtrFeed }) {
    if (toEndpoint.kind !== 'rail' || !railEndDir || railEndDir === 'none') return null;
    const platformArrSec = arrivedStationSec + RAIL_TRANSFER_SEC;
    const platformArrMs = dayStartMs + platformArrSec * 1000;
    const dirLabel = railEndDir === 'down' ? '往金鐘（南行）' : '往羅湖／落馬洲（北行）';

    const steps = [
      {
        kind: 'walk',
        color: '#64748b',
        title: `步行約 ${Math.round(RAIL_TRANSFER_SEC / 60)} 分鐘至東鐵月台（含入閘）`,
        sub: `預計 ${formatClockHHMM(platformArrSec)} 抵達月台`,
        focusPos: RAIL_PLATFORM_POS,
        durationSec: RAIL_TRANSFER_SEC,
      },
    ];

    const trains = mtrFeed && !mtrFeed.error ? mtrFeed[railEndDir] : null;
    const withinLiveWindow = timeMode === 'now' || Math.abs(platformArrMs - nowMs) < 3600000;
    const matched = withinLiveWindow && Array.isArray(trains)
      ? trains.find((tr) => tr.etaMs >= platformArrMs)
      : null;

    if (matched) {
      const waitSec = Math.max(0, Math.round((matched.etaMs - platformArrMs) / 1000));
      const trainArrSec = platformArrSec + waitSec;
      const trainHM = formatClockHHMM(trainArrSec);
      steps.push({
        kind: 'rail',
        color: RAIL_BRAND_COLOR,
        title: `${trainHM} 往 ${matched.dest}（實時）`,
        sub: `${matched.plat ? `${matched.plat} 號月台 · ` : ''}月台候車約 ${Math.max(0, Math.round(waitSec / 60))} 分鐘`,
        focusPos: RAIL_PLATFORM_POS,
        durationSec: waitSec,
        live: true,
      });
      return {
        steps,
        finalArrSec: trainArrSec,
        liveMatched: true,
        badgeText: `東鐵 · ${trainHM} 往 ${matched.dest}`,
        waitSec,
        dest: matched.dest,
        plat: matched.plat,
      };
    }

    steps.push({
      kind: 'rail',
      color: RAIL_BRAND_COLOR,
      title: `東鐵綫 ${dirLabel}`,
      sub: '超出實時資料範圍，請以車站顯示為準',
      focusPos: RAIL_PLATFORM_POS,
      durationSec: 0,
      live: false,
    });
    return {
      steps,
      finalArrSec: platformArrSec,
      liveMatched: false,
      badgeText: `東鐵 · ${dirLabel}`,
      note: '超出實時資料範圍，請以車站顯示為準',
    };
  }

  function computeMissedBusFallback(firstLeg, daySched, afterBoardDurationSec) {
    if (!firstLeg) return null;
    const rData = daySched.find((r) => r.route.code === firstLeg.routeCode);
    if (!rData) return null;
    const stopId = firstLeg.boardStop.id;
    let nextBoardSec = Infinity;
    let nextDepLabel = null;
    for (const tObj of rData.trips) {
      for (const st of tObj.stopTimes) {
        if (st.isLoopReturn) continue;
        if (st.stopId === stopId && st.arrSec > firstLeg.boardArrSec + 5 && st.arrSec < nextBoardSec) {
          nextBoardSec = st.arrSec;
          nextDepLabel = tObj.trip.depLabel;
        }
      }
    }
    const isPaid = firstLeg.route?.category === 'paid_minibus';
    const routeName = isPaid ? `收費小巴 ${firstLeg.routeCode}` : `${firstLeg.routeCode} 號線`;
    if (!Number.isFinite(nextBoardSec)) {
      return { hasNext: false, note: `此班已為 ${routeName} 今日尾班車` };
    }
    const extraWaitSec = nextBoardSec - firstLeg.boardArrSec;
    return {
      hasNext: true,
      routeCode: firstLeg.routeCode,
      routeName,
      stopName: firstLeg.boardStop.zh,
      nextBoardSec,
      nextBoardLabel: formatClockHHMM(nextBoardSec),
      nextDepLabel,
      extraWaitMin: Math.max(1, Math.round(extraWaitSec / 60)),
      nextArrivalLabel: formatClockHHMM(nextBoardSec + Math.max(60, afterBoardDurationSec)),
    };
  }

  function buildWalkOnlyPlan({ walkRes, fromEndpoint, toEndpoint, departSec, railStartInfo, railEndDir, mtrFeed, dayStartMs, nowMs, timeMode }) {
    if (!walkRes || !walkRes.ok) return null;
    const steps = [];
    if (railStartInfo && railStartInfo.trainLabel) {
      steps.push({
        kind: 'rail',
        color: RAIL_BRAND_COLOR,
        title: `乘東鐵 ${railStartInfo.trainLabel} 抵大學站（實時）`,
        sub: `出閘步行約 ${Math.round(RAIL_TRANSFER_SEC / 60)} 分鐘`,
        focusPos: RAIL_PLATFORM_POS,
        durationSec: RAIL_TRANSFER_SEC,
      });
    }
    let arrSec = departSec + walkRes.totalTimeSec;
    const railEnd = buildEastRailEndStep({
      toEndpoint,
      railEndDir,
      arrivedStationSec: arrSec,
      dayStartMs,
      nowMs,
      timeMode,
      mtrFeed,
    });
    if (railEnd) {
      steps.push(...railEnd.steps);
      arrSec = railEnd.finalArrSec;
    }

    return {
      kind: 'walk_only',
      isPaidMinibus: false,
      label: '純步行',
      routeSignature: 'WALK',
      departSec,
      arrivalSec: arrSec,
      departLabel: formatClockHHMM(departSec),
      arrivalLabel: formatClockHHMM(arrSec),
      totalSec: Math.max(1, Math.round(arrSec - departSec)),
      transfers: 0,
      walkDistM: Math.round(walkRes.totalDist),
      walkUpM: Math.round(walkRes.totalUp),
      walkDownM: Math.round(walkRes.totalDown || 0),
      walkTimeSec: Math.round(walkRes.totalTimeSec),
      firstWalkSec: Math.round(walkRes.totalTimeSec),
      hasSteps: walkRes.hasSteps,
      approxStepsCount: walkRes.approxStepsCount,
      relaxedNotice: walkRes.notice || null,
      fare: null,
      tags: railEnd?.liveMatched ? ['純步行', '實時'] : ['純步行'],
      steps,
      walkLegs: [walkRes],
      transitLegs: [],
      railEnd,
      railStartInfo,
      missedBus: null,
    };
  }

  /**
   * Main public planning entry point.
   *
   * opts:
   *  - walkMode: 'fastest' | 'least_climb' | 'accessible'
   *  - who: 'cuhk' | 'visitor'
   *  - timeMode: 'now' | 'depart_at' | 'arrive_by'
   *  - targetMs: UTC epoch ms (for depart_at / arrive_by, or virtual now)
   *  - railEndDir: 'none' | 'down' | 'up' (when destination is University Station)
   *  - railStartTrain: null | { etaMs, dest, plat } (when origin is University Station)
   *  - mtrFeed: latest parseLiveTrains() payload
   */
  function planTrip(fromEndpoint, toEndpoint, opts = {}) {
    const tStart = performance.now();
    const {
      walkMode = 'fastest',
      who = 'cuhk',
      timeMode = 'now',
      targetMs = getNowMs(),
      railEndDir = 'none',
      railStartTrain = null,
      mtrFeed = null,
    } = opts;

    const nowMs = getNowMs();
    let baseMs = timeMode === 'now' ? nowMs : targetMs;
    let railStartInfo = null;
    if (fromEndpoint.kind === 'rail') {
      if (railStartTrain && Number.isFinite(railStartTrain.etaMs)) {
        const trHK = getHKTime(railStartTrain.etaMs);
        railStartInfo = {
          trainLabel: `${String(trHK.hh).padStart(2, '0')}:${String(trHK.mm).padStart(2, '0')} 往 ${railStartTrain.dest || '大學'}`,
          etaMs: railStartTrain.etaMs,
        };
        baseMs = railStartTrain.etaMs + RAIL_TRANSFER_SEC * 1000;
      } else {
        railStartInfo = { trainLabel: null };
      }
    }

    const hk = getHKTime(baseMs);
    const dayStartMs = hkMidnightMs(baseMs);
    const isHoliday = mergedHolidays.has(hk.dateStr);
    const teachingInfo = evaluateTeachingDay(hk.dateStr, hk.dow, isHoliday, academicCalendar);
    const walkDate = new Date(baseMs);

    // 1. Precompute forward & reverse walk fields ONCE (shared across arrive_by binary search!)
    const accessField = router.walkTimesFrom(fromEndpoint, { mode: walkMode, now: walkDate });
    const egressField = router.walkTimesTo(toEndpoint, { mode: walkMode, now: walkDate });

    // 2. Always compute pure walking plan for baseline comparison
    const walkRes = router.findRoute(fromEndpoint, toEndpoint, { mode: walkMode, now: walkDate });

    let effectiveDepartSec = hk.secsOfDay;
    let raptorOut = null;

    if (timeMode === 'arrive_by') {
      // Binary search over departure time in [targetArrSec - 5400, targetArrSec] to find
      // the latest feasible departure time arriving <= targetArrSec (subtract rail transfer if applicable)
      const railTailSec = toEndpoint.kind === 'rail' && railEndDir && railEndDir !== 'none' ? RAIL_TRANSFER_SEC : 0;
      const targetStationArrSec = hk.secsOfDay - railTailSec;
      let lo = Math.max(0, targetStationArrSec - 5400);
      let hi = Math.max(lo, targetStationArrSec);
      let bestFeasibleDep = null;
      let bestFeasibleOut = null;

      for (let it = 0; it < 12 && hi - lo >= 30; it++) {
        const mid = (lo + hi) * 0.5;
        const probe = runRaptorCore({
          departSec: mid,
          dateStr: hk.dateStr,
          dow: hk.dow,
          isHoliday,
          isTeachingDay: teachingInfo.isTeachingDay,
          who,
          walkMode,
          accessField,
          egressField,
          logDebug: false,
        });
        const earliestArr = probe.destCands.length
          ? Math.min(...probe.destCands.map((c) => c.arrSec))
          : Infinity;
        if (earliestArr <= targetStationArrSec) {
          bestFeasibleDep = mid;
          bestFeasibleOut = probe;
          lo = mid;
        } else {
          hi = mid;
        }
      }

      if (bestFeasibleOut && bestFeasibleDep !== null) {
        effectiveDepartSec = Math.floor(bestFeasibleDep / 60) * 60;
        raptorOut = bestFeasibleOut;
      } else {
        // Fall back to departing based on pure walk duration
        const walkDur = walkRes?.ok ? walkRes.totalTimeSec : 1200;
        effectiveDepartSec = Math.max(0, targetStationArrSec - walkDur);
        raptorOut = runRaptorCore({
          departSec: effectiveDepartSec,
          dateStr: hk.dateStr,
          dow: hk.dow,
          isHoliday,
          isTeachingDay: teachingInfo.isTeachingDay,
          who,
          walkMode,
          accessField,
          egressField,
          logDebug: true,
        });
      }
    } else {
      raptorOut = runRaptorCore({
        departSec: effectiveDepartSec,
        dateStr: hk.dateStr,
        dow: hk.dow,
        isHoliday,
        isTeachingDay: teachingInfo.isTeachingDay,
        who,
        walkMode,
        accessField,
        egressField,
        logDebug: true,
      });
    }

    const walkOnlyPlan = buildWalkOnlyPlan({
      walkRes,
      fromEndpoint,
      toEndpoint,
      departSec: effectiveDepartSec,
      railStartInfo,
      railEndDir,
      mtrFeed,
      dayStartMs,
      nowMs,
      timeMode,
    });

    // 3. Filter out candidates strictly dominated by pure walking, then Pareto-filter on
    //    (arrivalSec, transfers, walkDistM, walkUpM)
    const pureWalkArr = walkRes?.ok ? effectiveDepartSec + walkRes.totalTimeSec : Infinity;
    const pureWalkDist = walkRes?.ok ? walkRes.totalDist : Infinity;
    const pureWalkUp = walkRes?.ok ? walkRes.totalUp : Infinity;

    const rawCands = raptorOut.destCands.filter((c) => {
      if (!Number.isFinite(pureWalkArr)) return true;
      // Reject transit plans that are slower than walking AND barely save any walking or climbing
      if (c.arrSec >= pureWalkArr - 30) {
        if (c.walkDistM >= pureWalkDist * 0.85 && c.walkUpM >= pureWalkUp - 8) return false;
        if (c.walkDistM >= pureWalkDist - 40 && c.walkUpM >= pureWalkUp - 4) return false;
      }
      return true;
    });

    const candHasPaidMinibus = (c) => {
      let cur = c.label;
      while (cur) {
        if (cur.leg?.route?.category === 'paid_minibus') return true;
        cur = cur.prevLabel;
      }
      return false;
    };

    const pareto = [];
    for (let i = 0; i < rawCands.length; i++) {
      const c = rawCands[i];
      let dominated = false;
      for (let j = 0; j < rawCands.length; j++) {
        if (i === j) continue;
        const o = rawCands[j];
        if (
          o.arrSec <= c.arrSec &&
          o.transfers <= c.transfers &&
          o.walkDistM <= c.walkDistM + 20 &&
          o.walkUpM <= c.walkUpM + 2 &&
          (o.arrSec < c.arrSec - 15 || o.transfers < c.transfers || o.walkDistM < c.walkDistM - 40 || o.walkUpM < c.walkUpM - 3)
        ) {
          dominated = true;
          break;
        }
      }
      if (!dominated) pareto.push(c);
    }

    // Deduplicate candidates by route sequence + boarding/alighting stops (keeping best effectiveScore)
    const sigKey = (c) => {
      const parts = [];
      let cur = c.label;
      while (cur) {
        if (cur.leg) parts.push(`${cur.leg.route.code}:${cur.leg.boardStop.id}-${cur.leg.alightStop.id}`);
        cur = cur.prevLabel;
      }
      return parts.reverse().join('|');
    };
    const bySig = new Map();
    for (const c of pareto) {
      const k = sigKey(c);
      const prev = bySig.get(k);
      if (!prev || c.effectiveScore < prev.effectiveScore) bySig.set(k, c);
    }
    const uniquePareto = [...bySig.values()];

    // Pick top 2 distinct transit plans:
    //   1) Earliest arrival (breaking close ties by transfer penalty & free shuttle)
    //   2) Least walking / least climbing (only if clearly distinct from #1!)
    const pickedCands = [];
    if (uniquePareto.length) {
      uniquePareto.sort((a, b) => a.effectiveScore - b.effectiveScore || a.arrSec - b.arrSec);
      const fastest = uniquePareto[0];
      pickedCands.push({ role: '最早到達', cand: fastest });

      let bestEffort = null;
      let bestEffortScore = Infinity;
      for (let i = 1; i < uniquePareto.length; i++) {
        const c = uniquePareto[i];
        // Must arrive within 20 min of fastest AND offer meaningful walk/climb savings
        if (c.arrSec > fastest.arrSec + 1200) continue;
        const savesWalk = fastest.walkDistM - c.walkDistM >= (c.isPaidMinibus && fastest.isPaidMinibus ? 150 : 80);
        const savesClimb = fastest.walkUpM - c.walkUpM >= 8;
        const fewerTransfers = c.transfers < fastest.transfers;
        if (!savesWalk && !savesClimb && !fewerTransfers) continue;
        const paidBias = who === 'cuhk' && c.isPaidMinibus ? PAID_MINIBUS_PENALTY_SEC : 0;
        const effortScore = c.walkDistM + c.walkUpM * 14 + (c.arrSec - fastest.arrSec) * 0.65 + c.transfers * 160 + paidBias;
        if (effortScore < bestEffortScore) {
          bestEffortScore = effortScore;
          bestEffort = c;
        }
      }
      if (bestEffort) {
        const role =
          fastest.walkUpM - bestEffort.walkUpM >= 10
            ? '最少爬坡'
            : bestEffort.transfers < fastest.transfers
              ? '免轉乘'
              : '最少步行';
        pickedCands.push({ role, cand: bestEffort });
      }
    }

    // Materialize chosen transit plans
    const plans = [];
    for (const { role, cand } of pickedCands) {
      const mat = materializeTransitPlan({
        cand,
        fromEndpoint,
        toEndpoint,
        departSec: effectiveDepartSec,
        walkMode,
        daySched: raptorOut.daySched,
        teachingInfo,
        railStartInfo,
        railEndDir,
        mtrFeed,
        dayStartMs,
        nowMs,
        timeMode,
        who,
      });
      if (!mat) continue;
      mat.label = role;
      // Tag if transit saves < 2 minutes over pure walking
      if (walkOnlyPlan && walkOnlyPlan.arrivalSec - mat.arrivalSec < 120) {
        mat.tags.push('步行差不多');
      }
      // Attach pure-walk comparison inside missedBus
      if (mat.missedBus && walkOnlyPlan) {
        mat.missedBus.walkOnlyArrLabel = walkOnlyPlan.arrivalLabel;
        mat.missedBus.walkOnlyMin = Math.max(1, Math.round(walkOnlyPlan.totalSec / 60));
      }
      plans.push(mat);
    }

    // Always append pure walking plan for unified comparison
    if (walkOnlyPlan) plans.push(walkOnlyPlan);

    // Sort all displayed plans directly by total duration, applying PAID_MINIBUS_PENALTY_SEC
    // for CUHK students/staff so paid minibus drops to the end unless it saves > 10 minutes.
    const rankSec = (p) => p.totalSec + (who === 'cuhk' && p.isPaidMinibus ? PAID_MINIBUS_PENALTY_SEC : 0);
    plans.sort((a, b) => rankSec(a) - rankSec(b) || a.totalSec - b.totalSec || a.walkDistM - b.walkDistM);
    for (let i = 0; i < plans.length; i++) {
      if (plans[i].isPaidMinibus) {
        plans[i].label = i === 0 ? '收費小巴 · 最快' : '收費小巴';
      }
    }

    // Helpful contextual notice
    let notice = null;
    if (!raptorOut.anyEligibleTrips) {
      notice =
        who === 'visitor'
          ? '目前時段收費小巴暫無服務，以下為純步行方案。'
          : '目前時段校巴／小巴暫無服務，以下為純步行方案。';
    } else if (!pickedCands.length && walkOnlyPlan) {
      notice = '此起終點直接步行更快捷方便，以下提供純步行方案。';
    } else if (timeMode === 'arrive_by' && plans.length && plans[0].arrivalSec > hk.secsOfDay + 60) {
      notice = `未能趕及 ${formatClockHHMM(hk.secsOfDay)} 前到達，已列出最接近的出發方案。`;
    }

    const totalMs = +(performance.now() - tStart).toFixed(2);
    if (debugMode) {
      console.log(
        `[CUHK Transit Plan] total=${totalMs}ms | date=${hk.dateStr} dow=${hk.dow} hol=${isHoliday} teach=${teachingInfo.isTeachingDay}(cov=${teachingInfo.inCoverage}) | plans=${plans.length}`
      );
    }

    return {
      ok: plans.length > 0,
      plans,
      notice,
      reason: plans.length ? null : (walkRes?.reason || '找不到可用綜合或步行路線'),
      meta: {
        dateStr: hk.dateStr,
        dow: hk.dow,
        isHoliday,
        teachingInfo,
        who,
        walkMode,
        timeMode,
        departSec: effectiveDepartSec,
        departLabel: formatClockHHMM(effectiveDepartSec),
        totalMs,
        raptorMs: raptorOut.raptorMs,
        roundCounts: raptorOut.roundCounts,
        anyEligibleTrips: raptorOut.anyEligibleTrips,
      },
    };
  }

  return {
    planTrip,
    farWarnings,
    getStopSnap: (stopId, accessible = false) => {
      const idx = stopIdxById.get(stopId);
      if (idx === undefined) return null;
      return accessible ? snapAcc[idx] : snapStd[idx];
    },
  };
}
