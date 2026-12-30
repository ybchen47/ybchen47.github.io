/**
 * Real-time Hong Kong (UTC+8) Timetable & Travel-Time Engine for CUHK Shuttle Buses.
 *
 * - Generates exact scheduled origin departures from official CUHK Transport Office
 *   timetables (Shuttle.pdf, NH.pdf, Meet-Class.pdf, PSLB.pdf).
 * - Resolves time-dependent conditional stop/route variants (e.g. Route 2 :45 Shaw
 *   Auditorium stop, Route N/H :00 PGH 1 & Area 39 stops, Paid Minibus UHC weekday stop).
 * - Estimates realistic campus travel times (cruising speed + dwell at served stops)
 *   to compute live en-route bus positions and per-stop ETAs.
 */

const DAY_SEC = 86400;

/**
 * Official CUHK conditional stops (stops not served by every departure),
 * their true departure-frequency cycle for free-speed demo simulation,
 * whether serving them requires a physical road detour (dashed highlight),
 * and their official diagram footnote.
 */
export const CONDITIONAL_STOPS = {
  '2': {
    stopIds: ['srrsh'],
    cycle: 2,
    serveModulos: [1], // :15 skips, :45 stops (1/2)
    hasDetour: false,
    shortNote: '逢 31–00 分班次停靠',
    serveLabel: '停邵逸夫堂',
    skipLabel: '不停邵逸夫堂',
  },
  '8': {
    stopIds: ['station'],
    cycle: 1,
    serveModulos: [0], // Teaching-day vs non-teaching-day terminus rule
    hasDetour: false,
    shortNote: '教學日停大學站；非教學日停大學站廣場及崇基教學樓',
    serveLabel: '教學日路線',
    skipLabel: '非教學日路線',
  },
  'N': {
    stopIds: ['pgh1'],
    cycle: 4,
    serveModulos: [0], // :00 detours both ways, :15/:30/:45 skip (1/4)
    hasDetour: true,
    shortNote: '逢 00 分班次來回加停',
    serveLabel: '繞經研究生宿舍一座',
    skipLabel: '不經研究生宿舍一座',
  },
  'H': {
    stopIds: ['pgh1', 'area39'],
    cycle: 3,
    serveModulos: [0], // :00 detours to PGH 1 & Area 39, :20/:40 skip (1/3)
    hasDetour: true,
    shortNote: '逢 00 分班次加停',
    serveLabel: '繞經研究生宿舍一座及 39 區',
    skipLabel: '不經研究生宿舍及 39 區',
  },
  '上行': {
    stopIds: ['pslb_uhc'],
    cycle: 3,
    serveModulos: [0, 1], // Mon–Fri 08:30–17:30 (19/30 ≈ 2/3)
    hasDetour: true,
    shortNote: '平日 08:30–17:30 途經',
    serveLabel: '途經大學保健醫療中心',
    skipLabel: '不經保健醫療中心',
  },
  '下行': {
    stopIds: ['pslb_uhc'],
    cycle: 5,
    serveModulos: [0, 1, 2], // Mon–Fri 08:45–17:45 (19/32 ≈ 3/5)
    hasDetour: true,
    shortNote: '平日 08:45–17:45 途經',
    serveLabel: '途經大學保健醫療中心',
    skipLabel: '不經保健醫療中心',
  },
};

export function isConditionalStop(routeCode, stopId) {
  const cfg = CONDITIONAL_STOPS[routeCode];
  return Boolean(cfg && cfg.stopIds.includes(stopId));
}

export function shouldDemoTripServeConditional(routeCode, tripIndex) {
  const cfg = CONDITIONAL_STOPS[routeCode];
  if (!cfg || cfg.cycle <= 1) return true;
  const mod = ((tripIndex % cfg.cycle) + cfg.cycle) % cfg.cycle;
  return cfg.serveModulos.includes(mod);
}

let debugNowOverrideMs = null;

/**
 * Override virtual clock (HKT epoch ms) for ?debug=1&now=YYYY-MM-DDTHH:MM testing.
 * Pass null to restore real wall-clock time.
 */
export function setDebugNowOverride(msOrNull) {
  debugNowOverrideMs = Number.isFinite(msOrNull) ? msOrNull : null;
}

export function getNowMs() {
  return debugNowOverrideMs !== null ? debugNowOverrideMs : Date.now();
}

/**
 * Parse an HKT ISO-like string ("2027-01-12T10:00" or "2027-01-12 10:00") into UTC epoch ms.
 */
export function parseHKDateTimeMs(str) {
  const m = /^(\d{4})-(\d{2})-(\d{2})[T ](\d{2}):(\d{2})(?::(\d{2}))?/.exec(String(str || '').trim());
  if (!m) return NaN;
  const [, y, mo, d, hh, mm, ss] = m;
  return Date.UTC(Number(y), Number(mo) - 1, Number(d), Number(hh) - 8, Number(mm), Number(ss || 0));
}

/**
 * Return current Hong Kong time (UTC+8, no DST) components.
 */
export function getHKTime(nowMs = getNowMs()) {
  const hk = new Date(nowMs + 8 * 3600 * 1000);
  const y = hk.getUTCFullYear();
  const m = String(hk.getUTCMonth() + 1).padStart(2, '0');
  const d = String(hk.getUTCDate()).padStart(2, '0');
  const hh = hk.getUTCHours();
  const mm = hk.getUTCMinutes();
  const ss = hk.getUTCSeconds();
  const ms = hk.getUTCMilliseconds();
  return {
    nowMs,
    dateStr: `${y}-${m}-${d}`,
    dow: hk.getUTCDay(), // 0 = Sun, 1 = Mon ... 6 = Sat
    hh,
    mm,
    ss,
    mins: hh * 60 + mm,
    secsOfDay: hh * 3600 + mm * 60 + ss + ms * 0.001,
    clockText: `${String(hh).padStart(2, '0')}:${String(mm).padStart(2, '0')}:${String(ss).padStart(2, '0')}`,
  };
}

function hm(h, m) {
  return h * 60 + m;
}

function fmtHM(totalMins) {
  const m = ((Math.round(totalMins) % 1440) + 1440) % 1440;
  return `${String(Math.floor(m / 60)).padStart(2, '0')}:${String(m % 60).padStart(2, '0')}`;
}

function genHourly(startMin, endMin, minutesList) {
  const out = [];
  const h0 = Math.floor(startMin / 60);
  const h1 = Math.floor(endMin / 60);
  for (let h = h0; h <= h1; h++) {
    for (const m of minutesList) {
      const t = h * 60 + m;
      if (t >= startMin && t <= endMin) out.push(t);
    }
  }
  return out;
}

/**
 * Evaluate whether a Hong Kong calendar date is a CUHK teaching day using
 * data/academicCalendar.json. Dates outside calendar coverage default to
 * `isTeachingDay: true` with `uncertain: true` so meet-class routes remain
 * eligible with a clear caveat label.
 */
export function evaluateTeachingDay(dateStr, dow, isHoliday, calendar = null) {
  if (dow === 0 || isHoliday) {
    return { isTeachingDay: false, inCoverage: true, uncertain: false };
  }
  if (!calendar || !calendar.coverageStart || !calendar.coverageEnd) {
    return { isTeachingDay: true, inCoverage: false, uncertain: true };
  }
  if (dateStr < calendar.coverageStart || dateStr > calendar.coverageEnd) {
    return { isTeachingDay: true, inCoverage: false, uncertain: true };
  }
  const inPeriod = (list) =>
    Array.isArray(list) && list.some((p) => dateStr >= p.start && dateStr <= p.end);
  const inTeaching = inPeriod(calendar.teachingPeriods);
  const inBreak = inPeriod(calendar.nonTeachingPeriods);
  return {
    isTeachingDay: inTeaching && !inBreak,
    inCoverage: true,
    uncertain: false,
  };
}

/**
 * Return scheduled origin departure list for a route on a given HK day.
 * Each item: { depSec, depMin, depLabel, skipStopIds: Set<string>, variantLabel: string | null }
 * Pass `{ isTeachingDay: false }` to exclude Meet-Class routes (5, 6A, 6B, 7) on non-teaching days.
 */
export function getRouteDepartures(routeCode, dow, isHoliday, { isTeachingDay = true } = {}) {
  const isSunOrHol = dow === 0 || isHoliday;
  const isWeekday = dow >= 1 && dow <= 5 && !isHoliday;
  const isSat = dow === 6 && !isHoliday;
  const isMonSat = (isWeekday || isSat);

  let depMins = [];
  switch (routeCode) {
    case '1':
      if (isMonSat) depMins = genHourly(hm(7, 40), hm(18, 55), [10, 25, 40, 55]);
      break;
    case '2':
      if (isMonSat) depMins = genHourly(hm(7, 45), hm(18, 45), [15, 45]);
      break;
    case '2S':
      if (isMonSat) depMins = genHourly(hm(8, 0), hm(18, 30), [0, 30]);
      break;
    case '3':
      if (isMonSat) depMins = genHourly(hm(9, 0), hm(18, 40), [0, 20, 40]);
      break;
    case '4':
      if (isMonSat) depMins = genHourly(hm(7, 30), hm(18, 50), [10, 30, 50]);
      break;
    case '8':
      if (isMonSat) depMins = genHourly(hm(7, 35), hm(18, 35), [15, 35, 55]);
      break;
    case 'N':
      if (isMonSat) depMins = genHourly(hm(19, 0), hm(23, 30), [0, 15, 30, 45]);
      break;
    case 'H':
      if (isSunOrHol) depMins = genHourly(hm(8, 20), hm(23, 20), [0, 20, 40]);
      break;
    case '5':
      if (isTeachingDay) {
        if (isWeekday) depMins = genHourly(hm(9, 18), hm(17, 26), [18, 22, 26]);
        else if (isSat) depMins = genHourly(hm(9, 18), hm(13, 26), [18, 22, 26]);
      }
      break;
    case '6A':
      if (isTeachingDay) {
        if (isWeekday) depMins = genHourly(hm(9, 10), hm(17, 10), [10]);
        else if (isSat) depMins = genHourly(hm(9, 10), hm(13, 10), [10]);
      }
      break;
    case '6B':
      if (isTeachingDay && isWeekday) depMins = genHourly(hm(12, 20), hm(17, 20), [20]);
      break;
    case '7':
      if (isTeachingDay) {
        if (isWeekday) depMins = genHourly(hm(8, 18), hm(17, 18), [0, 18]);
        else if (isSat) depMins = genHourly(hm(8, 18), hm(13, 18), [0, 18]);
      }
      break;
    case '上行':
      depMins = genHourly(hm(8, 30), hm(23, 0), [0, 30]);
      break;
    case '下行': {
      const early = isMonSat ? genHourly(hm(7, 0), hm(8, 15), [0, 15, 30, 45]) : [];
      const main = genHourly(hm(8, 45), hm(21, 15), [15, 45]);
      depMins = [...early, ...main];
      break;
    }
    default:
      depMins = [];
  }

  return depMins.map((depMin) => {
    const mm = depMin % 60;
    const skipStopIds = new Set();
    let variantLabel = null;

    if (routeCode === '2') {
      // # 逢 31 至 00 分開出的班次將停邵逸夫堂
      if (mm >= 31 || mm === 0) {
        variantLabel = '停邵逸夫堂';
      } else {
        skipStopIds.add('srrsh');
        variantLabel = '不停邵逸夫堂';
      }
    } else if (routeCode === 'N') {
      // # 逢 00 分開出的班次來回加停賽馬會研究生宿舍一座
      if (mm === 0) {
        variantLabel = '加停研究生宿舍一座';
      } else {
        skipStopIds.add('pgh1');
        variantLabel = '不經研究生宿舍一座';
      }
    } else if (routeCode === 'H') {
      // # 逢 00 分班次加停研究生宿舍一座及 39 區（上行）
      if (mm === 0) {
        variantLabel = '加停研究生宿舍一座及 39 區';
      } else {
        skipStopIds.add('pgh1');
        skipStopIds.add('area39');
        variantLabel = '不經研究生宿舍及 39 區';
      }
    } else if (routeCode === '上行') {
      // 平日 08:30–17:30 途經大學保健醫療中心
      if (isWeekday && depMin >= hm(8, 30) && depMin <= hm(17, 30)) {
        variantLabel = '途經大學保健醫療中心';
      } else {
        skipStopIds.add('pslb_uhc');
        variantLabel = '不經保健醫療中心';
      }
    } else if (routeCode === '下行') {
      // 平日 08:45–17:45 停大學保健醫療中心
      if (isWeekday && depMin >= hm(8, 45) && depMin <= hm(17, 45)) {
        variantLabel = '途經大學保健醫療中心';
      } else {
        skipStopIds.add('pslb_uhc');
        variantLabel = '不經保健醫療中心';
      }
    }

    return {
      depMin,
      depSec: depMin * 60,
      depLabel: fmtHM(depMin),
      skipStopIds,
      variantLabel,
    };
  });
}

/**
 * Compute realistic live cruise speed (m/s) and dwell duration (s) per stop.
 */
function getLiveParams(route) {
  const isMinibus = route.vehicle === 'minibus';
  return {
    cruiseSpeed: isMinibus ? 6.5 : 6.9, // ~23.4 km/h minibus, ~24.8 km/h coach
    dwellSec: isMinibus ? 16 : 20,      // boarding/alighting dwell at each served stop
  };
}

/**
 * Evaluate a single scheduled trip at `nowSec` (seconds since HK midnight).
 * If `bypassVariant` ({ totalLen, stops }) is provided and this trip skips all
 * conditional detour stops, evaluates along the shorter mainline bypass geometry!
 * Returns null if the trip has not departed yet or has already completed its run.
 */
export function evaluateTripAtTime(route, totalLen, trip, nowSec, bypassVariant = null) {
  const elapsed = nowSec - trip.depSec;
  if (elapsed < 0 || totalLen < 5) return null;

  const cond = CONDITIONAL_STOPS[route.code];
  const useBypass = Boolean(
    bypassVariant &&
    cond &&
    cond.hasDetour &&
    cond.stopIds.some((id) => trip.skipStopIds.has(id))
  );
  const effLen = useBypass ? bypassVariant.totalLen : totalLen;
  const rawStops = useBypass ? bypassVariant.stops : (route.stops || []);

  const { cruiseSpeed, dwellSec } = getLiveParams(route);
  const servedStops = [];
  for (let i = 0; i < rawStops.length; i++) {
    const st = rawStops[i];
    if (i > 0 && trip.skipStopIds.has(st.id)) continue;
    const d = st.distOnLane !== undefined ? st.distOnLane : st.dist || 0;
    servedStops.push({ stop: st, dist: Math.max(0, Math.min(effLen, d)) });
  }

  // Walk segments: start at dist = 0 (origin), drive to each served stop, dwell, then finish at effLen.
  let tCursor = 0;
  let dCursor = 0;

  for (let i = 0; i < servedStops.length; i++) {
    const { stop, dist: stopD } = servedStops[i];
    const segDist = Math.max(0, stopD - dCursor);
    const segTime = segDist / cruiseSpeed;

    // 1. Driving toward this stop
    if (elapsed < tCursor + segTime) {
      const segElapsed = elapsed - tCursor;
      const dist = dCursor + segElapsed * cruiseSpeed;
      const remDist = Math.max(0, stopD - dist);
      const remSec = Math.max(0, tCursor + segTime - elapsed);
      const speedFactor = remDist < 22 ? 0.42 + 0.58 * (remDist / 22) : 1.0;
      return {
        active: true,
        useBypass,
        dist,
        dwelling: false,
        speedFactor,
        liveSpeedMps: cruiseSpeed * speedFactor,
        currentStopName: i > 0 ? servedStops[i - 1].stop.zh : stop.zh,
        nextStop: stop,
        nextStopDist: remDist,
        nextStopEtaSec: remSec,
        depLabel: trip.depLabel,
        variantLabel: trip.variantLabel,
      };
    }
    tCursor += segTime;
    dCursor = stopD;

    // 2. Dwelling at this stop (origin has brief 8s boarding; intermediate/final stops have dwellSec)
    const thisDwell = i === 0 ? 8 : dwellSec;
    if (elapsed < tCursor + thisDwell) {
      const nextObj = servedStops[i + 1] ? servedStops[i + 1].stop : stop;
      return {
        active: true,
        useBypass,
        dist: stopD,
        dwelling: true,
        speedFactor: 0.0,
        liveSpeedMps: 0.0,
        currentStopName: stop.zh,
        nextStop: nextObj,
        nextStopDist: 0,
        nextStopEtaSec: 0,
        depLabel: trip.depLabel,
        variantLabel: trip.variantLabel,
      };
    }
    tCursor += thisDwell;
  }

  // 3. Final leg back to effLen (for loop routes returning to origin terminus)
  const tailDist = Math.max(0, effLen - dCursor);
  const tailTime = tailDist / cruiseSpeed;
  if (elapsed < tCursor + tailTime) {
    const segElapsed = elapsed - tCursor;
    const dist = dCursor + segElapsed * cruiseSpeed;
    const remDist = Math.max(0, effLen - dist);
    const remSec = Math.max(0, tCursor + tailTime - elapsed);
    const firstStop = servedStops[0] ? servedStops[0].stop : null;
    const speedFactor = remDist < 22 ? 0.42 + 0.58 * (remDist / 22) : 1.0;
    return {
      active: true,
      useBypass,
      dist,
      dwelling: false,
      speedFactor,
      liveSpeedMps: cruiseSpeed * speedFactor,
      currentStopName: servedStops.length ? servedStops[servedStops.length - 1].stop.zh : '',
      nextStop: firstStop,
      nextStopDist: remDist,
      nextStopEtaSec: remSec,
      depLabel: trip.depLabel,
      variantLabel: trip.variantLabel,
    };
  }

  return null;
}

/**
 * Return all currently active en-route trips for a route at `hkTime`.
 */
export function getActiveTripsForRoute(route, totalLen, hkTime, holidaySet, bypassVariant = null) {
  const isHoliday = holidaySet.has(hkTime.dateStr);
  const trips = getRouteDepartures(route.code, hkTime.dow, isHoliday);
  const active = [];
  for (const trip of trips) {
    const state = evaluateTripAtTime(route, totalLen, trip, hkTime.secsOfDay, bypassVariant);
    if (state) active.push({ trip, state });
  }
  return active;
}

/**
 * Single source of truth for per-stop estimated arrival & departure times
 * along a scheduled trip. Handles skipStopIds, conditional stops, bypassVariant
 * detours, duplicate stop visits (e.g. PGH1 uphill & downhill), and loop-route
 * return arrivals back at the origin terminus.
 *
 * Returns Array<{ stopId, zh, en, seq, dist, arrSec, depSec, useBypass, isLoopReturn }>
 */
export function getTripStopTimes(route, totalLen, trip, bypassVariant = null) {
  if (!route || totalLen < 5) return [];
  const cond = CONDITIONAL_STOPS[route.code];
  const useBypass = Boolean(
    bypassVariant &&
    cond &&
    cond.hasDetour &&
    cond.stopIds.some((id) => trip.skipStopIds.has(id))
  );
  const effLen = useBypass ? bypassVariant.totalLen : totalLen;
  const rawStops = useBypass ? bypassVariant.stops : (route.stops || []);
  const { cruiseSpeed, dwellSec } = getLiveParams(route);

  const out = [];
  let tCursor = 0;
  let dCursor = 0;

  for (let i = 0; i < rawStops.length; i++) {
    const st = rawStops[i];
    if (i > 0 && trip.skipStopIds.has(st.id)) continue;
    const stopD = Math.max(0, Math.min(effLen, st.distOnLane !== undefined ? st.distOnLane : st.dist || 0));
    tCursor += Math.max(0, stopD - dCursor) / cruiseSpeed;
    dCursor = stopD;
    const arrSec = trip.depSec + tCursor;
    const dwell = i === 0 ? 8 : dwellSec;
    const depSec = arrSec + dwell;
    out.push({
      stopId: st.id,
      zh: st.zh,
      en: st.en,
      seq: out.length,
      dist: stopD,
      arrSec,
      depSec,
      useBypass,
      isLoopReturn: false,
    });
    tCursor += dwell;
  }

  // Loop routes physically return from their last listed stop back to the origin terminus at effLen
  if (route.isLoop && out.length >= 2) {
    const origin = out[0];
    const last = out[out.length - 1];
    if (effLen - dCursor > 15 && last.stopId !== origin.stopId) {
      tCursor += Math.max(0, effLen - dCursor) / cruiseSpeed;
      const arrSec = trip.depSec + tCursor;
      out.push({
        stopId: origin.stopId,
        zh: origin.zh,
        en: origin.en,
        seq: out.length,
        dist: effLen,
        arrSec,
        depSec: arrSec,
        useBypass,
        isLoopReturn: true,
      });
    }
  }

  return out;
}

/**
 * Estimate the next upcoming arrival(s) at `stopId` on `route` at `hkTime`.
 * Shares the exact per-stop arrival estimation of `getTripStopTimes()`.
 * Returns { etaMin, waitSec, arrTimeLabel, depLabel, variantLabel, isConditional } or null.
 */
export function getNextArrivalAtStop(route, totalLen, stopId, hkTime, holidaySet, bypassVariant = null, opts = {}) {
  const isHoliday = holidaySet.has(hkTime.dateStr);
  const trips = getRouteDepartures(route.code, hkTime.dow, isHoliday, opts);

  let bestSec = Infinity;
  let bestInfo = null;

  for (const trip of trips) {
    const stopTimes = getTripStopTimes(route, totalLen, trip, bypassVariant);
    for (let i = 0; i < stopTimes.length; i++) {
      const st = stopTimes[i];
      if (st.isLoopReturn) continue; // Return-to-terminus is alighting-only; next departure handles boarding
      if (st.stopId === stopId && st.arrSec >= hkTime.secsOfDay - 20) {
        const waitSec = Math.max(0, st.arrSec - hkTime.secsOfDay);
        if (waitSec < bestSec) {
          bestSec = waitSec;
          bestInfo = {
            etaMin: Math.round(waitSec / 60),
            waitSec,
            arrTimeLabel: fmtHM(st.arrSec / 60),
            depLabel: trip.depLabel,
            variantLabel: trip.variantLabel,
            isConditional: isConditionalStop(route.code, stopId),
          };
        }
        // Keep scanning later occurrences on the same trip (e.g. PGH1 uphill vs downhill)
      }
    }
  }

  return bestInfo;
}

/**
 * Return the next scheduled origin departure for `route` at `hkTime`.
 */
export function getNextRouteDeparture(routeCode, hkTime, holidaySet) {
  const isHoliday = holidaySet.has(hkTime.dateStr);
  const trips = getRouteDepartures(routeCode, hkTime.dow, isHoliday);
  for (const trip of trips) {
    if (trip.depSec >= hkTime.secsOfDay) {
      return {
        depLabel: trip.depLabel,
        etaMin: Math.max(0, Math.round((trip.depSec - hkTime.secsOfDay) / 60)),
        variantLabel: trip.variantLabel,
      };
    }
  }
  return null;
}

export { DAY_SEC };
