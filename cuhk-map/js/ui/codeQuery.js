/**
 * Building code, room/floor parser, and lightweight Simplified-to-Traditional
 * Chinese normalization for CUHK Campus Map search.
 */

// Compact Simplified -> Traditional table strictly covering all CJK characters
// across CUHK campus buildings, zones, restaurants, stations, and common aliases.
const SIMP_CHARS =
  '万业东临乐书云亚仪价众会伟伦体侧俪兰兴冯凤办区医华单卖卫厅厕变叶启员园国图场声处孙学实宾对尔尧层岭师库应庞张总扩术栋树楼汇汉汤沪润澜狮环瑶电疗礼筑简粤约级纪线统继综绿罗职联节荫营萨让记讲许诊诚课谊质贮贵费赏赛车轩较边达连遥郑钱铁银锟长闭阁阳际陈险顾预饭饮馆马验鱼鸡黄龙龚发台';
const TRAD_CHARS =
  '萬業東臨樂書雲亞儀價眾會偉倫體側儷蘭興馮鳳辦區醫華單賣衛廳廁變葉啟員園國圖場聲處孫學實賓對爾堯層嶺師庫應龐張總擴術棟樹樓匯漢湯滬潤瀾獅環瑤電療禮築簡粵約級紀線統繼綜綠羅職聯節蔭營薩讓記講許診誠課誼質貯貴費賞賽車軒較邊達連遙鄭錢鐵銀錕長閉閣陽際陳險顧預飯飲館馬驗魚雞黃龍龔發台';

const S2T_MAP = new Map();
for (let i = 0; i < SIMP_CHARS.length; i++) {
  S2T_MAP.set(SIMP_CHARS[i], TRAD_CHARS[i]);
}

/**
 * Convert full-width ASCII characters & full-width spaces to half-width.
 */
export function toHalfWidth(str) {
  return String(str || '')
    .replace(/\u3000/g, ' ')
    .replace(/[\uFF01-\uFF5E]/g, (ch) => String.fromCharCode(ch.charCodeAt(0) - 0xFEE0));
}

/**
 * Convert Simplified Chinese characters to Traditional Chinese for matching.
 */
export function toTraditional(str) {
  let out = '';
  for (const ch of String(str || '')) {
    out += S2T_MAP.get(ch) || ch;
  }
  return out;
}

/**
 * Normalize text for general haystack / query matching (half-width + S2T + lowercase).
 */
export function normalizeSearchText(str) {
  return toTraditional(toHalfWidth(str)).toLowerCase().replace(/\s+/g, ' ').trim();
}

/**
 * Format a raw floor string (e.g. "4", "G", "UG", "LG", "8–9") into standard HK floor label ("4/F", "G/F").
 */
export function formatFloorLabel(floorRaw) {
  if (floorRaw == null || floorRaw === '') return null;
  const s = String(floorRaw).trim().toUpperCase();
  if (!s) return null;
  if (s.endsWith('/F')) return s;
  return `${s}/F`;
}

/**
 * Infer floor for a given room token on a building with metadata `meta`.
 * Priority: 1. specialRooms  2. roomRule  3. null (樓層未知).
 */
export function inferRoomFloor(meta, roomRaw) {
  if (!meta || !roomRaw) return null;
  const cleanKey = toHalfWidth(roomRaw).toUpperCase().replace(/[\s\-_]+/g, '');
  if (!cleanKey) return null;

  // 1. Exact specialRooms lookup (e.g. LT1, L1, SWH1, LPNLT, C1, B6)
  if (meta.specialRooms) {
    for (const [k, floorVal] of Object.entries(meta.specialRooms)) {
      const normK = k.toUpperCase().replace(/[\s\-_]+/g, '');
      if (normK === cleanKey) {
        return formatFloorLabel(floorVal);
      }
    }
  }

  // 2. Regex roomRule lookup (e.g. 404 -> 4/F, 1009 -> 10/F, G01 -> G/F, UG03 -> UG/F)
  if (meta.roomRule && meta.roomRule.pattern) {
    try {
      const re = new RegExp(meta.roomRule.pattern, 'i');
      const m = cleanKey.match(re);
      if (m) {
        const rawFloor = m[meta.roomRule.floorGroup || 1];
        if (rawFloor) {
          const upper = rawFloor.toUpperCase();
          if (/^\d+$/.test(upper)) {
            const num = parseInt(upper, 10);
            if (num >= 1 && num <= 25) return formatFloorLabel(String(num));
          } else {
            return formatFloorLabel(upper);
          }
        }
      }
    } catch { /* ignore invalid pattern */ }
  }

  return null;
}

/**
 * Format display text for a room + optional inferred floor.
 * Examples:
 * - ("4/F", "404") -> "4/F 404 室"
 * - ("1/F", "LT1") -> "1/F LT1"
 * - (null, "9999") -> "9999（樓層未知）"
 */
export function formatRoomTarget(floorLabel, roomDisplay) {
  const room = String(roomDisplay || '').trim().toUpperCase();
  if (!room) return null;
  const isNamedHall = /^(LT|L\d|SWH|LPN|TYW|MPH|AUD)/i.test(room);
  const roomText = isNamedHall ? room : `${room} 室`;
  if (floorLabel) return `${floorLabel} ${roomText}`;
  return `${room}（樓層未知）`;
}

/**
 * Build a fast code lookup table from campusBuildings with attached `b.meta`.
 */
export function buildCodeIndex(campusBuildings) {
  const byCode = new Map();
  const list = [];

  for (const b of campusBuildings) {
    const meta = b.meta;
    if (!meta || !meta.code) continue;
    const primary = String(meta.code).trim().toUpperCase();
    const keys = [primary, ...((meta.altCodes || []).map((c) => String(c).trim().toUpperCase()))];
    for (const k of keys) {
      if (!k || byCode.has(k)) continue;
      const rec = { key: k, primaryCode: primary, b, meta, isAlt: k !== primary };
      byCode.set(k, rec);
      list.push(rec);
    }
  }

  // Sort longest code first for unambiguous glued prefix splitting (e.g. RRSSB before RRS, AB1 before AB)
  list.sort((a, b) => b.key.length - a.key.length || a.key.localeCompare(b.key));
  return { byCode, list };
}

/**
 * Parse a user search string for CUHK building codes & room numbers.
 * Supports:
 * - "LSB", "lsb lt1", "LSB-LT1", "ＹＩＡ４０４", "ERB1009", "YIA 404", "Y"
 * Returns:
 * - { kind: 'exact', b, meta, code, room, floor, targetLabel, displayTitle, queryHash }
 * - { kind: 'prefix', candidates: [{ b, meta, code, matchedKey }] }
 * - null (not a code query)
 */
export function parseCodeQuery(rawQuery, codeIndex) {
  if (!rawQuery || !codeIndex || !codeIndex.list.length) return null;
  const half = toHalfWidth(rawQuery).trim();
  if (!half) return null;
  // Must be ASCII letters/digits/separators only to qualify as a code query
  if (!/^[A-Za-z0-9\s\-_/]+$/.test(half)) return null;

  const upper = half.toUpperCase().replace(/\s+/g, ' ');
  const compact = upper.replace(/[\s\-_/]+/g, '');
  if (!compact) return null;

  // 1. Exact building code match (including "PGH 1" -> "PGH1")
  const exactOnly = codeIndex.byCode.get(compact);
  if (exactOnly) {
    const bName = exactOnly.b.zh || exactOnly.b.en || exactOnly.primaryCode;
    return {
      kind: 'exact',
      b: exactOnly.b,
      meta: exactOnly.meta,
      code: exactOnly.primaryCode,
      room: null,
      floor: null,
      targetLabel: null,
      displayTitle: `${exactOnly.primaryCode} · ${bName}`,
      queryHash: exactOnly.primaryCode,
    };
  }

  // 2. Explicit separator form: "<CODE> <ROOM>" or "<CODE>-<ROOM>" (e.g. "LSB LT1", "YIA 404", "LHC LPN LT")
  const sepMatch = upper.match(/^([A-Z0-9]+)[\s\-_/]+([A-Z0-9\s\-_]+)$/);
  if (sepMatch) {
    const [, codeTok, restRaw] = sepMatch;
    const rec = codeIndex.byCode.get(codeTok);
    if (rec) {
      const roomDisplay = restRaw.trim().replace(/\s+/g, ' ');
      const floor = inferRoomFloor(rec.meta, roomDisplay);
      const targetLabel = formatRoomTarget(floor, roomDisplay);
      const bName = rec.b.zh || rec.b.en || rec.primaryCode;
      return {
        kind: 'exact',
        b: rec.b,
        meta: rec.meta,
        code: rec.primaryCode,
        room: roomDisplay,
        floor,
        targetLabel,
        displayTitle: `${rec.primaryCode} · ${bName} · ${targetLabel}`,
        queryHash: `${rec.primaryCode} ${roomDisplay}`,
      };
    }
  }

  // 3. Glued form without separator: "ERB1009", "YIA404", "LSBLT1", "SCL1"
  if (/^[A-Z0-9]+$/.test(compact)) {
    for (const rec of codeIndex.list) {
      if (compact.length > rec.key.length && compact.startsWith(rec.key)) {
        const tail = compact.slice(rec.key.length);
        // Require the glued tail to look like a room number/hall code (starts with digit, or known room prefix + digit, or "LT")
        const looksLikeRoom =
          /^\d/.test(tail) ||
          /^(LT\d*[A-Z]?|L\d+[A-Z]?|G\d+[A-Z]?|UG\d+[A-Z]?|LG\d+[A-Z]?|B\d+[A-Z]?|C\d+[A-Z]?|SWH\d*|LPNLT|TYWLT)$/i.test(tail);
        if (looksLikeRoom) {
          const floor = inferRoomFloor(rec.meta, tail);
          const targetLabel = formatRoomTarget(floor, tail);
          const bName = rec.b.zh || rec.b.en || rec.primaryCode;
          return {
            kind: 'exact',
            b: rec.b,
            meta: rec.meta,
            code: rec.primaryCode,
            room: tail,
            floor,
            targetLabel,
            displayTitle: `${rec.primaryCode} · ${bName} · ${targetLabel}`,
            queryHash: `${rec.primaryCode} ${tail}`,
          };
        }
      }
    }
  }

  // 4. Code prefix candidates (e.g. "Y", "LS", "ER", "PG")
  if (/^[A-Z0-9]{1,6}$/.test(compact)) {
    const seenIds = new Set();
    const candidates = [];
    for (const rec of codeIndex.list) {
      if (rec.key.startsWith(compact) && !seenIds.has(rec.b.id)) {
        seenIds.add(rec.b.id);
        candidates.push({
          b: rec.b,
          meta: rec.meta,
          code: rec.primaryCode,
          matchedKey: rec.key,
        });
      }
    }
    if (candidates.length) {
      candidates.sort((a, b) => a.code.length - b.code.length || a.code.localeCompare(b.code));
      return { kind: 'prefix', candidates };
    }
  }

  return null;
}
