// Shared architectural classification & setback profiles for ordinary CUHK campus buildings.
// Kept intentionally lightweight so buildings.js can assign facade parameters at startup
// while 3D rooftop/base detail geometry loads lazily after the opening flight.

// Buildings with dedicated bespoke models in js/landmarks/*.js — never overwrite or duplicate.
export const CUSTOM_LANDMARK_IDS = new Set([
  'w134410449',  // 大學圖書館 University Library (central.js)
  'w1072300300', // University Library Portico (central.js)
  'w201907977',  // 李兆基建築學大樓 Lee Shau Kee Architecture Building (east.js)
  'w201907981',  // 康本國際學術園 YIA (east.js)
  'r2712284',    // 大學書店 University Bookstore (east.js)
  'w697781253',  // 九龍中央獅子亭 Lion Pavilion (lake.js)
]);

export const ARCH = {
  TEACHING: 0,
  HOSTEL: 1,
  ADMIN_MODERN: 2,
  CIVIC_LOW: 3,
};

// Modern glass / administrative / clinical / research buildings with curtain-wall rhythm.
const ADMIN_MODERN_IDS = new Set([
  'w174133709',  // 大學行政樓 University Administration Building (UAB)
  'w135265606',  // 范克廉樓 Benjamin Franklin Centre (BFC)
  'w188010216',  // 李兆基樓 Lee Shau Kee Building (LSK)
  'w201907994',  // 伍何曼原樓 Wu Ho Man Yuen Building (WMY)
  'w185266979',  // 鄭裕彤樓 Cheng Yu Tung Building (CYT)
  'r2532440',    // 羅桂祥綜合生物醫學大樓 IBSB
  'w1080920665', // 香港中文大學醫院 CUHK Medical Centre
  'w135190717',  // 大學保健醫療中心 University Health Centre (UHC)
  'w230129212',  // 龐萬倫學生中心 Pommerenke Student Centre (PSC)
  'w135193913',  // 張祝珊師生康樂大樓 CCSA
  'w191713160',  // 李達三葉耀珍伉儷樓 LDSY
  'r2096073',    // 中國文化研究所 ICS
  'w1424777851', // 教學科研綜合大樓 Area 39
  'w1328114548', // 綜合科研實驗大樓（第2座）Area 39
  'w135906003',  // 上海總會科研技術中心
  'w185266978',  // East station modern tower
  'w1424900701', // 羅桂祥閣 Lo Kwee Seong Pavilion
  'w135311808',  // 蒙民偉工程學大樓 ERB
]);

// Residential college complexes whose OSM category may be academic/landmark rather than dormitory.
const RESIDENTIAL_COLLEGE_IDS = new Set([
  'w230185998', // 晨興書院 Morningside College
  'w194547401', // 伍宜孫書院 Wu Yee Sun College
  'r10266054',  // 和聲書院 Lee Woo Sing College
  'w194547399', // 敬文書院 C.W. Chu College
]);

// Notable CUHK buildings with recognizable stepped / terraced / crown roof silhouettes.
// Every setback is placed strictly inside the verified polygon interior (respecting holes).
export const SETBACK_PROFILES = {
  // Central Campus & Mall
  w134410450: { kind: 'library_lantern', inset: 4.2, height: 2.2, glazed: true },  // 科學館 University Science Centre
  w174133709: { kind: 'modern_crown',   inset: 3.8, height: 2.9, glazed: true },   // 大學行政樓 UAB
  w135265606: { kind: 'modern_crown',   inset: 4.0, height: 2.7, glazed: true },   // 范克廉樓 BFC
  w107139030: { kind: 'stage_house',    inset: 4.8, height: 4.4, glazed: false },  // 邵逸夫堂 Sir Run Run Shaw Hall
  w134410719: { kind: 'teaching_crown', inset: 3.8, height: 2.9, glazed: true },   // 蒙民偉樓 MMW
  w188010216: { kind: 'modern_crown',   inset: 4.2, height: 3.2, glazed: true },   // 李兆基樓 LSK
  w134410448: { kind: 'teaching_crown', inset: 3.4, height: 2.6, glazed: false },  // 李卓敏基本醫學大樓 BMS
  w135311808: { kind: 'modern_crown',   inset: 3.4, height: 3.4, glazed: true },   // 蒙民偉工程學大樓 ERB
  w135312912: { kind: 'teaching_crown', inset: 3.8, height: 3.2, glazed: false },  // 何善衡工程學大樓 SHB
  r1806438:   { kind: 'courtyard_crown', inset: 2.6, height: 2.4, glazed: true },  // 邵逸夫夫人樓 LSB
  w134410446: { kind: 'teaching_crown', inset: 3.6, height: 2.4, glazed: false },  // 高錕樓 CKK
  w134410451: { kind: 'teaching_crown', inset: 3.6, height: 2.4, glazed: false },  // 馬臨樓 ML
  w107139024: { kind: 'teaching_crown', inset: 3.4, height: 2.5, glazed: false },  // 碧秋樓 HCA
  w134410444: { kind: 'teaching_crown', inset: 3.2, height: 2.4, glazed: false },  // 田家炳樓 TKP

  // East Campus & Chung Chi
  w201907994: { kind: 'modern_crown',   inset: 3.8, height: 4.0, glazed: true },   // 伍何曼原樓 WMY
  w185266979: { kind: 'modern_crown',   inset: 3.6, height: 3.8, glazed: true },   // 鄭裕彤樓 CYT
  w1080920665:{ kind: 'hospital_crown', inset: 6.5, height: 4.6, glazed: true },   // 中大醫院 CUHKMC
  w135156315: { kind: 'chapel_crown',   inset: 3.2, height: 3.4, glazed: true },   // 崇基學院禮拜堂 Chung Chi Chapel
  w138223977: { kind: 'teaching_crown', inset: 3.2, height: 2.8, glazed: false },  // 王福元樓 FYB
  w138223978: { kind: 'teaching_crown', inset: 3.0, height: 2.8, glazed: false },  // 信和樓 SB
  w138223979: { kind: 'teaching_crown', inset: 3.2, height: 2.8, glazed: false },  // 陳國本樓 CKB
  w135181545: { kind: 'teaching_crown', inset: 3.0, height: 3.0, glazed: false },  // 許讓成樓 HYS
  w135156235: { kind: 'teaching_crown', inset: 3.4, height: 2.5, glazed: false },  // 何添樓 HTB
  w135021154: { kind: 'library_lantern', inset: 4.2, height: 2.4, glazed: true },  // 牟路思怡圖書館 CCL

  // New Asia, United & College Libraries
  w134408696: { kind: 'library_lantern', inset: 3.6, height: 2.6, glazed: true },  // 錢穆圖書館 NAL
  w135193166: { kind: 'library_lantern', inset: 3.4, height: 2.6, glazed: true },  // 胡忠多媒體圖書館 UCL
  r3086286:   { kind: 'courtyard_crown', inset: 2.6, height: 2.3, glazed: false }, // 鄭棟材樓 UCC
  w135193913: { kind: 'modern_crown',    inset: 3.6, height: 2.6, glazed: true },  // 張祝珊師生康樂大樓 CCSA

  // Area 39 & Tall Hostels
  r2532440:   { kind: 'courtyard_crown', inset: 2.6, height: 2.8, glazed: true },  // 羅桂祥綜合生物醫學大樓 IBSB
  w1424777851:{ kind: 'modern_crown',    inset: 4.6, height: 3.0, glazed: true },  // 教學科研綜合大樓
  w1328114548:{ kind: 'modern_crown',    inset: 4.4, height: 2.8, glazed: true },  // 綜合科研實驗大樓（第2座）
  w696387742: { kind: 'hostel_crown',    inset: 2.8, height: 2.4, glazed: false }, // PGH1
  w667717925: { kind: 'hostel_crown',    inset: 2.8, height: 2.6, glazed: false }, // PGH2
  w667717927: { kind: 'hostel_crown',    inset: 2.8, height: 2.6, glazed: false }, // PGH3
  w174133698: { kind: 'hostel_crown',    inset: 2.6, height: 2.8, glazed: false }, // 何添堂
};

export function hashBuildingId(id) {
  let h = 2166136261;
  const s = String(id || '');
  for (let i = 0; i < s.length; i++) {
    h ^= s.charCodeAt(i);
    h = Math.imul(h, 16777619);
  }
  return ((h >>> 0) % 10000) / 10000;
}

export function classifyBuilding(b) {
  const id = b.id || '';
  const cat = b.cat || '';
  const h = Number(b.h) || 12;
  const lv = Number(b.lv) || 0;
  const area = Number(b.area) || 200;
  const text = `${b.zh || ''} ${b.en || ''}`;
  const seed = hashBuildingId(id);

  let arch = ARCH.TEACHING;

  if (ADMIN_MODERN_IDS.has(id) || cat === 'medical') {
    arch = ARCH.ADMIN_MODERN;
  } else if (cat === 'dormitory' || RESIDENTIAL_COLLEGE_IDS.has(id)) {
    arch = ARCH.HOSTEL;
  } else if (
    cat === 'sports' || cat === 'dining' || cat === 'transport' ||
    id === 'w107139030' || id === 'w135156315' || id === 'w107139025' ||
    (h < 10.2 && !(cat === 'academic' && area >= 800)) ||
    (cat === 'campus_other' && area < 420 && h < 14)
  ) {
    arch = ARCH.CIVIC_LOW;
  } else if (/行政|科研|綜合大樓|醫院|admin|research|hospital|amenities/i.test(text) && !/科學館|science centre/i.test(text) && h >= 13) {
    arch = ARCH.ADMIN_MODERN;
  } else if (/宿舍|賓館|書院|hostel|residence|dorm/i.test(text) && !/邵逸夫堂|祖堯堂|方潤華堂/.test(text)) {
    arch = ARCH.HOSTEL;
  } else {
    arch = ARCH.TEACHING;
  }

  // Derive realistic floor-to-floor height aligned cleanly beneath the roof parapet
  // so the top row of windows never clips mid-pane at the roof line.
  let minF = 3.2, maxF = 4.6, defF = 3.75, bayW = 3.0;
  if (arch === ARCH.HOSTEL) {
    minF = 2.85; maxF = 3.45; defF = 3.15; bayW = 2.55;
  } else if (arch === ARCH.ADMIN_MODERN) {
    minF = 3.30; maxF = 4.50; defF = 3.85; bayW = 2.25;
  } else if (arch === ARCH.CIVIC_LOW) {
    minF = 3.50; maxF = 5.20; defF = 4.10; bayW = 3.40;
  }

  const parapetAllowance = h >= 10 ? 0.9 : 0.65;
  const usableH = Math.max(3.2, h - parapetAllowance);
  let rawFloorH = defF;
  if (lv >= 1) {
    const inferred = usableH / lv;
    if (inferred >= minF * 0.78 && inferred <= maxF * 1.25) {
      rawFloorH = Math.max(minF, Math.min(maxF, inferred));
    }
  }
  const estFloors = Math.max(1, Math.round(usableH / rawFloorH));
  const floorH = Math.max(minF * 0.92, Math.min(maxF * 1.15, usableH / estFloors));

  return {
    arch,
    floorH: +floorH.toFixed(3),
    bayW,
    seed,
    floors: estFloors,
    isCustomLandmark: CUSTOM_LANDMARK_IDS.has(id),
    setback: SETBACK_PROFILES[id] || null,
  };
}
