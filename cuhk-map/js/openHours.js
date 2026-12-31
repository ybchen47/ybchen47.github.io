const HK_WEEKDAYS = ['sun', 'mon', 'tue', 'wed', 'thu', 'fri', 'sat'];

/**
 * Evaluates whether a ueatwhat.com restaurant is currently open using Hong Kong Time (UTC+8).
 */
export function createHongKongOpenChecker(holidaysList = []) {
  const holidaySet = new Set(holidaysList || []);

  function getHKNowParts() {
    const nowDate =
      typeof window !== 'undefined' && Number.isFinite(window.__CUHK_DEBUG_NOW_MS)
        ? new Date(window.__CUHK_DEBUG_NOW_MS)
        : new Date();
    try {
      const fmt = new Intl.DateTimeFormat('en-CA', {
        timeZone: 'Asia/Hong_Kong',
        year: 'numeric',
        month: '2-digit',
        day: '2-digit',
        weekday: 'short',
        hour: '2-digit',
        minute: '2-digit',
        hour12: false,
      });
      const parts = {};
      for (const p of fmt.formatToParts(nowDate)) {
        parts[p.type] = p.value;
      }
      const dateStr = `${parts.year}-${parts.month}-${parts.day}`;
      const month = parseInt(parts.month, 10) || (nowDate.getMonth() + 1);
      const wdMap = { Sun: 'sun', Mon: 'mon', Tue: 'tue', Wed: 'wed', Thu: 'thu', Fri: 'fri', Sat: 'sat' };
      const dayKey = wdMap[parts.weekday] || HK_WEEKDAYS[nowDate.getDay()];
      const hh = parseInt(parts.hour, 10) % 24;
      const mm = parseInt(parts.minute, 10) || 0;
      return { dateStr, month, dayKey, mins: hh * 60 + mm };
    } catch {
      return {
        dateStr: nowDate.toISOString().slice(0, 10),
        month: nowDate.getMonth() + 1,
        dayKey: HK_WEEKDAYS[nowDate.getDay()],
        mins: nowDate.getHours() * 60 + nowDate.getMinutes(),
      };
    }
  }

  function toMins(hhmm) {
    if (!hhmm || !hhmm.includes(':')) return -1;
    const [h, m] = hhmm.split(':').map(Number);
    return h * 60 + m;
  }

  function evalSlots(mins, slots, texts) {
    if (!slots || slots.length === 0) {
      return { open: false, state: 'red', label: texts.closedDay };
    }
    const sorted = [...slots].sort((a, b) => String(a.start).localeCompare(String(b.start)));
    for (const s of sorted) {
      const a = toMins(s.start);
      const b = toMins(s.end);
      if (a >= 0 && b >= 0 && mins >= a && mins <= b) {
        if (texts.closingSoon && b - mins <= 30 && s.end !== '23:59') {
          return { open: false, state: 'red', label: texts.closingSoon };
        }
        return { open: true, state: 'green', label: texts.open };
      }
    }
    const last = sorted[sorted.length - 1];
    const lastEnd = toMins(last.end);
    if (lastEnd >= 0 && mins > lastEnd) {
      return { open: false, state: 'red', label: texts.endedToday };
    }
    return { open: false, state: 'yellow', label: texts.laterToday };
  }

  function getStatus(rest) {
    const { dateStr, dayKey, mins } = getHKNowParts();
    const texts = {
      open: '營業中',
      closingSoon: '可能已停止點餐',
      laterToday: '稍後營業',
      endedToday: '今日已結束營業',
      closedDay: '今日休息',
    };
    const reg = rest.regularHours || {};
    if (!Object.values(reg).some((arr) => arr && arr.length > 0)) {
      return { open: false, state: 'red', label: '已停止營業' };
    }
    if (holidaySet.has(dateStr) && rest.holidayHours) {
      const hol = rest.holidayHours;
      if (hol.type === 'closed') return { open: false, state: 'red', label: '今日休息' };
      if (hol.type === 'special') return evalSlots(mins, hol.slots || [], texts);
    }
    return evalSlots(mins, reg[dayKey] || [], texts);
  }

  function getRouteStatus(route) {
    const { dateStr, dayKey, mins } = getHKNowParts();
    const isHol = holidaySet.has(dateStr);
    const isSun = dayKey === 'sun';
    const isSat = dayKey === 'sat';
    const isWeekday = !isSun && !isSat && !isHol;
    const isMonSatNonHol = !isSun && !isHol;
    const code = route.code;

    let slots = [];
    if (code === 'H') {
      slots = isSun || isHol ? [{ start: '08:20', end: '23:20' }] : [];
    } else if (code === 'N') {
      slots = isMonSatNonHol ? [{ start: '19:00', end: '23:30' }] : [];
    } else if (code === '上行') {
      slots = [{ start: '08:30', end: '23:00' }];
    } else if (code === '下行') {
      slots = isMonSatNonHol
        ? [{ start: '07:00', end: '08:15' }, { start: '08:45', end: '21:15' }]
        : [{ start: '08:45', end: '21:15' }];
    } else if (route.category === 'meet_class') {
      if (!isHol && !isSun) {
        if (code === '5') {
          slots = isWeekday ? [{ start: '09:18', end: '17:26' }] : isSat ? [{ start: '09:18', end: '13:26' }] : [];
        } else if (code === '6A') {
          slots = isWeekday ? [{ start: '09:10', end: '17:10' }] : isSat ? [{ start: '09:10', end: '13:10' }] : [];
        } else if (code === '6B') {
          slots = isWeekday ? [{ start: '12:20', end: '17:20' }] : [];
        } else if (code === '7') {
          slots = isWeekday ? [{ start: '08:18', end: '17:18' }] : isSat ? [{ start: '08:18', end: '13:18' }] : [];
        }
      }
    } else if (isMonSatNonHol && route.hours) {
      const m = route.hours.match(/(\d{2}:\d{2})\s*[–-]\s*(\d{2}:\d{2})/);
      if (m) slots = [{ start: m[1], end: m[2] }];
    }

    // Shuttle buses strictly show 2 states: 服務正常 (green) vs 服務時間已過 (red)
    for (const s of slots) {
      const a = toMins(s.start);
      const b = toMins(s.end);
      if (a >= 0 && b >= 0 && mins >= a && mins <= b) {
        return { open: true, state: 'green', label: '服務正常' };
      }
    }
    return { open: false, state: 'red', label: '服務時間已過' };
  }

  function getSportStatus(facility) {
    if (!facility) return { open: false, state: 'red', label: '暫停開放', seasonKey: 'yearRound', seasonLabel: '' };
    const { dateStr, month, dayKey, mins } = getHKNowParts();
    const isHol = holidaySet.has(dateStr);
    const isSummer = month >= 6 && month <= 8;

    if (facility.scheduleType === 'seasonal_months' && Array.isArray(facility.openMonths)) {
      if (!facility.openMonths.includes(month)) {
        return {
          open: false,
          state: 'red',
          label: facility.offSeasonLabel || '冬季休池',
          seasonKey: 'yearRound',
          seasonLabel: '泳季：約 5–12 月',
        };
      }
    }

    let table = facility.yearRound || {};
    let seasonKey = 'yearRound';
    let seasonLabel = facility.scheduleType === 'seasonal_months' ? '泳季時段（約 5–12 月）' : '全年劃一時段';
    if (facility.scheduleType === 'winter_summer') {
      seasonKey = isSummer ? 'summer' : 'winter';
      seasonLabel = isSummer ? '夏令時段（6/1 – 8/31）' : '冬令時段（9/1 – 5/31）';
      table = (isSummer ? facility.summer : facility.winter) || {};
    }

    const slots = isHol && Array.isArray(table.hol) ? table.hol : (table[dayKey] || []);
    const res = evalSlots(mins, slots, {
      open: '開放中',
      closingSoon: null,
      laterToday: '稍後開放',
      endedToday: '今日已結束',
      closedDay: isHol ? '假期休息' : '今日休息',
    });
    return { ...res, seasonKey, seasonLabel };
  }

  function isOpenNow(rest) {
    return getStatus(rest).open;
  }
  isOpenNow.getStatus = getStatus;
  isOpenNow.getRouteStatus = getRouteStatus;
  isOpenNow.getSportStatus = getSportStatus;
  return isOpenNow;
}

export function restaurantStatus(checkOpen, restaurant) {
  if (checkOpen.getStatus) return checkOpen.getStatus(restaurant);
  const open = checkOpen(restaurant);
  return { open, state: open ? 'green' : 'red', label: open ? '營業中' : '今日關閉' };
}

export function sportStatus(checkOpen, facility) {
  if (checkOpen?.getSportStatus) return checkOpen.getSportStatus(facility);
  return { open: false, state: 'red', label: '暫停開放', seasonKey: 'yearRound', seasonLabel: '' };
}
