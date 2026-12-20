'use strict';
    // ==================== 3. 全量险种统一数据库 (142 条完整费率) ====================
    const PRODUCT_CATALOG = [
      { group: "分红基本计划 (With-profits)", items: [
        { code: "PLP2H", label: "PLP2H (分红计划2H)" },
        { code: "PLP2", label: "PLP2 (分红计划2)" },
        { code: "PC", label: "PC (分红计划)" },
        { code: "EGSP2", label: "EGSP2 / EGSP2H (特级隽升2)" },
        { code: "EGSP2SP", label: "EGSP2SP (特级隽升趸缴)" }
      ]},
      { group: "套餐产品 (Package Products)", items: [
        { code: "CIE3", label: "CIE3 / CIE3H (危疾加护保3)" },
        { code: "CIP2", label: "CIP2 / CIP2H (危疾全护保2)" },
        { code: "ECI", label: "ECI (早期危疾保)" },
        { code: "EGP", label: "EGP (特级隽升)" },
        { code: "MRTA2", label: "MRTA II (按揭保障)" },
        { code: "PPAS", label: "PPAS (意外及护老套餐)" },
        { code: "RHC", label: "RHC (健康保障)" }
      ]},
      { group: "投资连结产品 (Investment-linked)", items: [
        { code: "POPI", label: "POPI (投连寿险)" }
      ]},
      { group: "其他基本寿险 / 年金 (Others)", items: [
        { code: "LFREE", label: "LFREE (自由享寿险)" },
        { code: "LFREESP", label: "LFREESP (自由享趸缴)" },
        { code: "CIM3", label: "CIM3 / BCIM3 (加护保3)" },
        { code: "ENCASH", label: "ENCASH (现金宝)" },
        { code: "PRDA", label: "PRDA220 / PRDA210 (延期年金)" },
        { code: "TRST", label: "TRST (信托传承计划)" },
        { code: "ULWSP", label: "ULWSP (万用寿险趸缴)" },
        { code: "P10A", label: "P10A (10年年金)" },
        { code: "PLCS", label: "PLCS (终身储蓄)" },
        { code: "PHD", label: "PHD / PHD1 (健康保)" },
        { code: "CRC", label: "CRC / CRCH (危疾保)" },
        { code: "EGI", label: "EGI (储蓄保趸缴)" },
        { code: "EGIP", label: "EGIP (隽升储蓄)" },
        { code: "PRMESP", label: "PRMESP (尊尚医疗趸缴)" }
      ]},
      { group: "双重计划 (Dual Plans)", items: [
        { code: "DIB2", label: "DIB2 (双重保障计划2)" },
        { code: "CPE", label: "CPE / CPER (危疾终身)" },
        { code: "PMP", label: "PMP / PMPR (医疗终身)" },
        { code: "VSP", label: "VSP / VSPR (自愿医保尚宾)" },
        { code: "VEP", label: "VEP (自愿医保精英)" },
        { code: "CIT2", label: "CIT2 / CIT2R (危疾定期)" },
        { code: "PLT", label: "PLT / PLTR (定期寿险)" },
        { code: "PPM", label: "PPM / PPMR (医疗保障)" },
        { code: "C360", label: "C360 / C360S (癌症全方位)" },
        { code: "MCVIP", label: "MCVIP / MCVIPR (高端医疗)" }
      ]},
      { group: "独立附加险试算 (Standalone Riders)", items: [
        { code: "PAE", label: "PAE / PAA / PAP / PB / WP (意外及豁免)" },
        { code: "HCP", label: "HCP / JUHCP (住院现金)" },
        { code: "RTU", label: "RTU (定期增额保费)" },
        { code: "LC", label: "LC (长者终身)" },
        { code: "LCE", label: "LCE (长者储蓄)" },
        { code: "LTC1", label: "LTC1 (长期护理)" },
        { code: "CP", label: "CP (付款人豁免)" },
        { code: "ECS", label: "ECS / ECM (早期危疾附加)" }
      ]}
    ];

    const PRODUCT_DATA = [
      // --- 分红基本计划 (profit) ---
      { code: "PLP2H", cat: "profit", name: "分红计划 2H", isPi: false, term: "5", y1: 26.2, y2: 3.1, ren: 3.1, renYears: 3, renPeriod: "3-5年", extra: 2.5 },
      { code: "PLP2H", cat: "profit", name: "分红计划 2H", isPi: false, term: "10", y1: 37, y2: 4, ren: 4, renYears: 5, renPeriod: "3-7年", extra: 5 },
      { code: "PLP2H", cat: "profit", name: "分红计划 2H", isPi: false, term: "15", y1: 39, y2: 5.5, ren: 5.5, renYears: 5, renPeriod: "3-7年", extra: 5 },
      { code: "PLP2H", cat: "profit", name: "分红计划 2H", isPi: false, term: "20", y1: 42, y2: 7.2, ren: 7.2, renYears: 5, renPeriod: "3-7年", extra: 5 },
      { code: "PLP2H", cat: "profit", name: "分红计划 2H", isPi: false, term: "25", y1: 53, y2: 7.2, ren: 7.2, renYears: 5, renPeriod: "3-7年", extra: 5 },
      { code: "PLP2H", cat: "profit", name: "分红计划 2H", isPi: false, term: "30", y1: 60, y2: 7.2, ren: 7.2, renYears: 5, renPeriod: "3-7年", extra: 5 },
      { code: "PLP2H", cat: "profit", name: "分红计划 2H (PI)", isPi: true, term: "5", y1: 27.5, y2: 5, ren: 2, renYears: 3, renPeriod: "3-5年", extra: 2.5 },
      { code: "PLP2H", cat: "profit", name: "分红计划 2H (PI)", isPi: true, term: "10", y1: 37, y2: 9, ren: 3, renYears: 5, renPeriod: "3-7年", extra: 5 },
      { code: "PLP2H", cat: "profit", name: "分红计划 2H (PI)", isPi: true, term: "15", y1: 39, y2: 13, ren: 4, renYears: 5, renPeriod: "3-7年", extra: 5 },
      { code: "PLP2H", cat: "profit", name: "分红计划 2H (PI)", isPi: true, term: "20", y1: 42, y2: 18, ren: 5, renYears: 5, renPeriod: "3-7年", extra: 5 },
      { code: "PLP2H", cat: "profit", name: "分红计划 2H (PI)", isPi: true, term: "25", y1: 53, y2: 18, ren: 5, renYears: 5, renPeriod: "3-7年", extra: 5 },
      { code: "PLP2H", cat: "profit", name: "分红计划 2H (PI)", isPi: true, term: "30", y1: 60, y2: 18, ren: 5, renYears: 5, renPeriod: "3-7年", extra: 5 },

      { code: "PLP2", cat: "profit", name: "分红计划 2", isPi: false, term: "5", y1: 26.2, y2: 3.1, ren: 3.1, renYears: 3, renPeriod: "3-5年", extra: 2.5 },
      { code: "PLP2", cat: "profit", name: "分红计划 2", isPi: false, term: "10", y1: 37, y2: 4, ren: 4, renYears: 5, renPeriod: "3-7年", extra: 5 },
      { code: "PLP2", cat: "profit", name: "分红计划 2", isPi: false, term: "15", y1: 39, y2: 5.5, ren: 5.5, renYears: 5, renPeriod: "3-7年", extra: 5 },
      { code: "PLP2", cat: "profit", name: "分红计划 2", isPi: false, term: "20", y1: 42, y2: 7.2, ren: 7.2, renYears: 5, renPeriod: "3-7年", extra: 5 },
      { code: "PLP2", cat: "profit", name: "分红计划 2", isPi: false, term: "25", y1: 53, y2: 7.2, ren: 7.2, renYears: 5, renPeriod: "3-7年", extra: 5 },
      { code: "PLP2", cat: "profit", name: "分红计划 2", isPi: false, term: "30", y1: 60, y2: 7.2, ren: 7.2, renYears: 5, renPeriod: "3-7年", extra: 5 },
      { code: "PLP2", cat: "profit", name: "分红计划 2 (PI)", isPi: true, term: "5", y1: 27.5, y2: 5, ren: 2, renYears: 3, renPeriod: "3-5年", extra: 2.5 },
      { code: "PLP2", cat: "profit", name: "分红计划 2 (PI)", isPi: true, term: "10", y1: 37, y2: 9, ren: 3, renYears: 5, renPeriod: "3-7年", extra: 5 },
      { code: "PLP2", cat: "profit", name: "分红计划 2 (PI)", isPi: true, term: "15", y1: 39, y2: 13, ren: 4, renYears: 5, renPeriod: "3-7年", extra: 5 },
      { code: "PLP2", cat: "profit", name: "分红计划 2 (PI)", isPi: true, term: "20", y1: 42, y2: 18, ren: 5, renYears: 5, renPeriod: "3-7年", extra: 5 },
      { code: "PLP2", cat: "profit", name: "分红计划 2 (PI)", isPi: true, term: "25", y1: 53, y2: 18, ren: 5, renYears: 5, renPeriod: "3-7年", extra: 5 },
      { code: "PLP2", cat: "profit", name: "分红计划 2 (PI)", isPi: true, term: "30", y1: 60, y2: 18, ren: 5, renYears: 5, renPeriod: "3-7年", extra: 5 },

      { code: "PC", cat: "profit", name: "分红计划 PC", isPi: false, term: "21", y1: 42, y2: 3, ren: 3, renYears: 5, renPeriod: "3-7年", extra: 0 },
      { code: "PC", cat: "profit", name: "分红计划 PC", isPi: false, term: "25", y1: 45.5, y2: 3.3, ren: 3.3, renYears: 5, renPeriod: "3-7年", extra: 0 },
      { code: "PC", cat: "profit", name: "分红计划 PC (PI)", isPi: true, term: "21", y1: 42, y2: 3, ren: 3, renYears: 5, renPeriod: "3-7年", extra: 0 },
      { code: "PC", cat: "profit", name: "分红计划 PC (PI)", isPi: true, term: "25", y1: 47, y2: 3, ren: 3, renYears: 5, renPeriod: "3-7年", extra: 0 },

      { code: "EGSP2", cat: "profit", name: "特级隽升2 (≤65岁)", isPi: false, term: "3", y1: 13.7, y2: 3.2, ren: 3.2, renYears: 1, renPeriod: "第3年", extra: 1, afypFactor: 0.5 },
      { code: "EGSP2", cat: "profit", name: "特级隽升2 (≤65岁)", isPi: false, term: "5", y1: 26.2, y2: 3.1, ren: 3.1, renYears: 3, renPeriod: "3-5年", extra: 2.5 },
      { code: "EGSP2", cat: "profit", name: "特级隽升2 (≤65岁)", isPi: false, term: "8", y1: 33, y2: 3.3, ren: 3.3, renYears: 5, renPeriod: "3-7年", extra: 4 },
      { code: "EGSP2", cat: "profit", name: "特级隽升2 (≤65岁)", isPi: false, term: "12", y1: 37, y2: 4.8, ren: 4.8, renYears: 5, renPeriod: "3-7年", extra: 5 },
      { code: "EGSP2", cat: "profit", name: "特级隽升2 (>65岁)", isPi: false, term: "3 (>65岁)", y1: 7, y2: 2, ren: 2, renYears: 1, renPeriod: "第3年", extra: 1, afypFactor: 0.5 },
      { code: "EGSP2", cat: "profit", name: "特级隽升2 (>65岁)", isPi: false, term: "5 (>65岁)", y1: 12.5, y2: 2.8, ren: 2.8, renYears: 3, renPeriod: "3-5年", extra: 2.5 },
      { code: "EGSP2", cat: "profit", name: "特级隽升2 (PI, ≤65岁)", isPi: true, term: "3", y1: 16, y2: 2, ren: 2, renYears: 1, renPeriod: "第3年", extra: 1, afypFactor: 0.5 },
      { code: "EGSP2", cat: "profit", name: "特级隽升2 (PI, ≤65岁)", isPi: true, term: "5", y1: 27.5, y2: 5, ren: 2, renYears: 3, renPeriod: "3-5年", extra: 2.5 },
      { code: "EGSP2", cat: "profit", name: "特级隽升2 (PI, ≤65岁)", isPi: true, term: "8", y1: 33, y2: 7, ren: 2.5, renYears: 5, renPeriod: "3-7年", extra: 4 },
      { code: "EGSP2", cat: "profit", name: "特级隽升2 (PI, ≤65岁)", isPi: true, term: "12", y1: 37, y2: 11, ren: 3.5, renYears: 5, renPeriod: "3-7年", extra: 5 },
      { code: "EGSP2", cat: "profit", name: "特级隽升2 (PI, >65岁)", isPi: true, term: "3 (>65岁)", y1: 7, y2: 2, ren: 2, renYears: 1, renPeriod: "第3年", extra: 1, afypFactor: 0.5 },
      { code: "EGSP2", cat: "profit", name: "特级隽升2 (PI, >65岁)", isPi: true, term: "5 (>65岁)", y1: 12.5, y2: 5, ren: 2, renYears: 3, renPeriod: "3-5年", extra: 2.5 },

      { code: "EGSP2SP", cat: "profit", name: "特级隽升趸缴 (SP)", isPi: false, term: "1 (趸缴)", y1: 4.5, y2: 0, ren: 0, renYears: 0, renPeriod: "无续期", extra: 0, afypFactor: 0.1 },

      // --- 套餐产品 (package) ---
      { code: "CIE3", cat: "package", name: "危疾加护保 3", isPi: false, term: "10", y1: 30, y2: 6.7, ren: 6.7, renYears: 5, renPeriod: "3-7年", extra: 5 },
      { code: "CIE3", cat: "package", name: "危疾加护保 3", isPi: false, term: "15", y1: 35, y2: 6.7, ren: 6.7, renYears: 5, renPeriod: "3-7年", extra: 5 },
      { code: "CIE3", cat: "package", name: "危疾加护保 3", isPi: false, term: "20", y1: 40, y2: 6.7, ren: 6.7, renYears: 5, renPeriod: "3-7年", extra: 5 },
      { code: "CIE3", cat: "package", name: "危疾加护保 3", isPi: false, term: "25", y1: 48, y2: 6.7, ren: 6.7, renYears: 5, renPeriod: "3-7年", extra: 5 },
      { code: "CIE3", cat: "package", name: "危疾加护保 3 (PI)", isPi: true, term: "10", y1: 30, y2: 15, ren: 5, renYears: 5, renPeriod: "3-7年", extra: 5 },
      { code: "CIE3", cat: "package", name: "危疾加护保 3 (PI)", isPi: true, term: "15", y1: 35, y2: 15, ren: 5, renYears: 5, renPeriod: "3-7年", extra: 5 },
      { code: "CIE3", cat: "package", name: "危疾加护保 3 (PI)", isPi: true, term: "20", y1: 40, y2: 15, ren: 5, renYears: 5, renPeriod: "3-7年", extra: 5 },
      { code: "CIE3", cat: "package", name: "危疾加护保 3 (PI)", isPi: true, term: "25", y1: 48, y2: 15, ren: 5, renYears: 5, renPeriod: "3-7年", extra: 5 },

      { code: "CIP2", cat: "package", name: "危疾全护保 2", isPi: false, term: "10", y1: 30, y2: 6.7, ren: 6.7, renYears: 5, renPeriod: "3-7年", extra: 5 },
      { code: "CIP2", cat: "package", name: "危疾全护保 2", isPi: false, term: "15", y1: 35, y2: 6.7, ren: 6.7, renYears: 5, renPeriod: "3-7年", extra: 5 },
      { code: "CIP2", cat: "package", name: "危疾全护保 2", isPi: false, term: "20", y1: 40, y2: 6.7, ren: 6.7, renYears: 5, renPeriod: "3-7年", extra: 5 },
      { code: "CIP2", cat: "package", name: "危疾全护保 2", isPi: false, term: "25", y1: 48, y2: 6.7, ren: 6.7, renYears: 5, renPeriod: "3-7年", extra: 5 },
      { code: "CIP2", cat: "package", name: "危疾全护保 2", isPi: false, term: "30", y1: 50, y2: 6.7, ren: 6.7, renYears: 5, renPeriod: "3-7年", extra: 5 },
      { code: "CIP2", cat: "package", name: "危疾全护保 2 (BPO)", isPi: false, term: "10-14 (BPO)", y1: 30, y2: 6.7, ren: 6.7, renYears: 5, renPeriod: "3-7年", extra: 0 },
      { code: "CIP2", cat: "package", name: "危疾全护保 2 (BPO)", isPi: false, term: "15-19 (BPO)", y1: 35, y2: 6.7, ren: 6.7, renYears: 5, renPeriod: "3-7年", extra: 0 },
      { code: "CIP2", cat: "package", name: "危疾全护保 2 (BPO)", isPi: false, term: "20-24 (BPO)", y1: 40, y2: 6.7, ren: 6.7, renYears: 5, renPeriod: "3-7年", extra: 0 },
      { code: "CIP2", cat: "package", name: "危疾全护保 2 (BPO)", isPi: false, term: "25-29 (BPO)", y1: 48, y2: 6.7, ren: 6.7, renYears: 5, renPeriod: "3-7年", extra: 0 },

      { code: "ECI", cat: "package", name: "早期危疾保", isPi: false, term: "10", y1: 37, y2: 4, ren: 4, renYears: 5, renPeriod: "3-7年", extra: 5 },
      { code: "ECI", cat: "package", name: "早期危疾保", isPi: false, term: "15", y1: 39, y2: 5.5, ren: 5.5, renYears: 5, renPeriod: "3-7年", extra: 5 },
      { code: "ECI", cat: "package", name: "早期危疾保", isPi: false, term: "20", y1: 42, y2: 7.2, ren: 7.2, renYears: 5, renPeriod: "3-7年", extra: 5 },
      { code: "ECI", cat: "package", name: "早期危疾保", isPi: false, term: "25", y1: 53, y2: 7.2, ren: 7.2, renYears: 5, renPeriod: "3-7年", extra: 5 },
      { code: "ECI", cat: "package", name: "早期危疾保", isPi: false, term: "30", y1: 60, y2: 7.2, ren: 7.2, renYears: 5, renPeriod: "3-7年", extra: 5 },
      { code: "ECI", cat: "package", name: "早期危疾保 (PI)", isPi: true, term: "10", y1: 37, y2: 9, ren: 3, renYears: 5, renPeriod: "3-7年", extra: 5 },
      { code: "ECI", cat: "package", name: "早期危疾保 (PI)", isPi: true, term: "15", y1: 39, y2: 13, ren: 4, renYears: 5, renPeriod: "3-7年", extra: 5 },
      { code: "ECI", cat: "package", name: "早期危疾保 (PI)", isPi: true, term: "20", y1: 42, y2: 18, ren: 5, renYears: 5, renPeriod: "3-7年", extra: 5 },
      { code: "ECI", cat: "package", name: "早期危疾保 (PI)", isPi: true, term: "25", y1: 53, y2: 18, ren: 5, renYears: 5, renPeriod: "3-7年", extra: 5 },
      { code: "ECI", cat: "package", name: "早期危疾保 (PI)", isPi: true, term: "30", y1: 60, y2: 18, ren: 5, renYears: 5, renPeriod: "3-7年", extra: 5 },

      { code: "EGP", cat: "package", name: "特级隽升 EGP", isPi: false, term: "3", y1: 13.7, y2: 3.2, ren: 3.2, renYears: 1, renPeriod: "第3年", extra: 1, afypFactor: 0.5 },
      { code: "EGP", cat: "package", name: "特级隽升 EGP", isPi: false, term: "5", y1: 24, y2: 3, ren: 3, renYears: 3, renPeriod: "3-5年", extra: 2.5 },
      { code: "EGP", cat: "package", name: "特级隽升 EGP", isPi: false, term: "10", y1: 33, y2: 4, ren: 4, renYears: 5, renPeriod: "3-7年", extra: 5 },

      { code: "MRTA2", cat: "package", name: "按揭保障 MRTA II", isPi: false, term: "7-9", y1: 25, y2: 5, ren: 5, renYears: 5, renPeriod: "3-7年", extra: 0 },
      { code: "MRTA2", cat: "package", name: "按揭保障 MRTA II", isPi: false, term: "10-14", y1: 30, y2: 5, ren: 5, renYears: 5, renPeriod: "3-7年", extra: 0 },
      { code: "MRTA2", cat: "package", name: "按揭保障 MRTA II", isPi: false, term: "15+", y1: 35, y2: 5, ren: 5, renYears: 5, renPeriod: "3-7年", extra: 0 },

      { code: "PPAS", cat: "package", name: "PPAS 意外及护老套餐", isPi: false, term: "5RCT1S (≤60)", y1: 30, y2: 10, ren: 5, renYears: 3, renPeriod: "3-5年", extra: 2.5 },
      { code: "PPAS", cat: "package", name: "PPAS 意外及护老套餐", isPi: false, term: "5RCT1S (>60)", y1: 20, y2: 8, ren: 4, renYears: 3, renPeriod: "3-5年", extra: 2.5 },
      { code: "PPAS", cat: "package", name: "PPAS (LTC全期)", isPi: false, term: "LTC (12%全期)", y1: 12, y2: 12, ren: 12, renYears: 5, renPeriod: "全缴费期", extra: 0 },

      { code: "RHC", cat: "package", name: "RHC 健康保障计划", isPi: false, term: "至65岁 (@ANB65)", y1: 40, y2: 15, ren: 5, renYears: 5, renPeriod: "3-7年", extra: 5 },

      // --- 投资连结产品 (linked) ---
      { code: "POPI", cat: "linked", name: "POPI 投连寿险", isPi: false, term: "1 (趸缴)", y1: 2.1, y2: 0.1, ren: 0.15, renYears: 5, renPeriod: "至终身 (AV尾期)", extra: 0, afypFactor: 0.1 },

      // --- 其他基本寿险 / 年金 (others) ---
      { code: "LFREE", cat: "others", name: "自由享寿险 LFREE", isPi: false, term: "5", y1: 25, y2: 4, ren: 3, renYears: 3, renPeriod: "3-5年", extra: 2.5 },
      { code: "LFREE", cat: "others", name: "自由享寿险 LFREE", isPi: false, term: "10", y1: 35, y2: 5, ren: 4, renYears: 5, renPeriod: "3-7年", extra: 5 },
      { code: "LFREE", cat: "others", name: "自由享寿险 LFREE", isPi: false, term: "20", y1: 42, y2: 7, ren: 5, renYears: 5, renPeriod: "3-7年", extra: 5 },
      { code: "LFREE", cat: "others", name: "自由享寿险 LFREE", isPi: false, term: "30", y1: 50, y2: 7, ren: 5, renYears: 5, renPeriod: "3-7年", extra: 5 },

      { code: "LFREESP", cat: "others", name: "自由享趸缴 LFREESP", isPi: false, term: "1 (趸缴)", y1: 4.0, y2: 0, ren: 0, renYears: 0, renPeriod: "无续期", extra: 0, afypFactor: 0.1 },

      { code: "CIM3", cat: "others", name: "加护保 3 (CIM3)", isPi: false, term: "5", y1: 22, y2: 4, ren: 3, renYears: 3, renPeriod: "3-5年", extra: 2.5 },
      { code: "CIM3", cat: "others", name: "加护保 3 (CIM3)", isPi: false, term: "10", y1: 30, y2: 6.7, ren: 6.7, renYears: 5, renPeriod: "3-7年", extra: 5 },
      { code: "CIM3", cat: "others", name: "加护保 3 (CIM3)", isPi: false, term: "15", y1: 35, y2: 6.7, ren: 6.7, renYears: 5, renPeriod: "3-7年", extra: 5 },
      { code: "CIM3", cat: "others", name: "加护保 3 (CIM3)", isPi: false, term: "20", y1: 40, y2: 6.7, ren: 6.7, renYears: 5, renPeriod: "3-7年", extra: 5 },
      { code: "CIM3", cat: "others", name: "加护保 3 (CIM3)", isPi: false, term: "25", y1: 48, y2: 6.7, ren: 6.7, renYears: 5, renPeriod: "3-7年", extra: 5 },

      { code: "ENCASH", cat: "others", name: "现金宝 ENCASH", isPi: false, term: "5", y1: 22, y2: 3, ren: 3, renYears: 3, renPeriod: "3-5年", extra: 2.5 },
      { code: "ENCASH", cat: "others", name: "现金宝 ENCASH", isPi: false, term: "10", y1: 32, y2: 4, ren: 4, renYears: 5, renPeriod: "3-7年", extra: 5 },
      { code: "ENCASH", cat: "others", name: "现金宝 ENCASH", isPi: false, term: "15", y1: 36, y2: 5, ren: 5, renYears: 5, renPeriod: "3-7年", extra: 5 },
      { code: "ENCASH", cat: "others", name: "现金宝 ENCASH", isPi: false, term: "20", y1: 40, y2: 6, ren: 6, renYears: 5, renPeriod: "3-7年", extra: 5 },

      { code: "PRDA", cat: "others", name: "延期年金 PRDA (5年供款)", isPi: false, term: "5-10-20 / 5-15-20", y1: 22, y2: 3.5, ren: 3.5, renYears: 3, renPeriod: "3-5年", extra: 2.5 },
      { code: "PRDA", cat: "others", name: "延期年金 PRDA (10年供款)", isPi: false, term: "10-20-10 / 10-30-10", y1: 33, y2: 5, ren: 4, renYears: 5, renPeriod: "3-7年", extra: 5 },

      { code: "TRST", cat: "others", name: "信托传承 TRST (≤65岁)", isPi: false, term: "3 (≤65岁)", y1: 13.7, y2: 3.2, ren: 3.2, renYears: 1, renPeriod: "第3年", extra: 1, afypFactor: 0.5 },
      { code: "TRST", cat: "others", name: "信托传承 TRST (≤65岁)", isPi: false, term: "5 (≤65岁)", y1: 26.2, y2: 3.1, ren: 3.1, renYears: 3, renPeriod: "3-5年", extra: 2.5 },
      { code: "TRST", cat: "others", name: "信托传承 TRST (66-70岁)", isPi: false, term: "3 (66-70岁)", y1: 9.5, y2: 2.2, ren: 2.2, renYears: 1, renPeriod: "第3年", extra: 1, afypFactor: 0.5 },
      { code: "TRST", cat: "others", name: "信托传承 TRST (66-70岁)", isPi: false, term: "5 (66-70岁)", y1: 17.5, y2: 2.8, ren: 2.8, renYears: 3, renPeriod: "3-5年", extra: 2.5 },
      { code: "TRST", cat: "others", name: "信托传承 TRST (≥71岁)", isPi: false, term: "3 (≥71岁)", y1: 6.5, y2: 1.5, ren: 1.5, renYears: 1, renPeriod: "第3年", extra: 1, afypFactor: 0.5 },
      { code: "TRST", cat: "others", name: "信托传承 TRST (≥71岁)", isPi: false, term: "5 (≥71岁)", y1: 11.5, y2: 2.0, ren: 2.0, renYears: 3, renPeriod: "3-5年", extra: 2.5 },

      { code: "ULWSP", cat: "others", name: "万用寿险趸缴 ULWSP", isPi: false, term: "1 (19-65岁)", y1: 5.0, y2: 0, ren: 0, renYears: 0, renPeriod: "无续期", extra: 0, afypFactor: 0.1 },
      { code: "ULWSP", cat: "others", name: "万用寿险趸缴 ULWSP", isPi: false, term: "1 (66-75岁)", y1: 3.0, y2: 0, ren: 0, renYears: 0, renPeriod: "无续期", extra: 0, afypFactor: 0.1 },

      { code: "P10A", cat: "others", name: "10年年金 P10A", isPi: false, term: "10", y1: 28, y2: 4, ren: 3.5, renYears: 5, renPeriod: "3-7年", extra: 5 },
      { code: "PLCS", cat: "others", name: "PLCS 终身储蓄", isPi: false, term: "5", y1: 22, y2: 3, ren: 3, renYears: 3, renPeriod: "3-5年", extra: 2.5 },
      { code: "PLCS", cat: "others", name: "PLCS 终身储蓄", isPi: false, term: "10", y1: 32, y2: 4.5, ren: 4, renYears: 5, renPeriod: "3-7年", extra: 5 },
      { code: "PHD", cat: "others", name: "PHD / PHD1 健康保", isPi: false, term: "5", y1: 24, y2: 4, ren: 3, renYears: 3, renPeriod: "3-5年", extra: 2.5 },
      { code: "PHD", cat: "others", name: "PHD / PHD1 健康保", isPi: false, term: "10", y1: 34, y2: 6, ren: 4.5, renYears: 5, renPeriod: "3-7年", extra: 5 },
      { code: "CRC", cat: "others", name: "CRC / CRCH 危疾保", isPi: false, term: "至75岁 (@ANB75)", y1: 38, y2: 10, ren: 5, renYears: 5, renPeriod: "3-7年", extra: 5 },
      { code: "EGI", cat: "others", name: "EGI 储蓄保 (趸缴)", isPi: false, term: "1 (≤65岁)", y1: 4.2, y2: 0, ren: 0, renYears: 0, renPeriod: "无续期", extra: 0, afypFactor: 0.1 },
      { code: "EGI", cat: "others", name: "EGI 储蓄保 (趸缴)", isPi: false, term: "1 (>65岁)", y1: 2.5, y2: 0, ren: 0, renYears: 0, renPeriod: "无续期", extra: 0, afypFactor: 0.1 },
      { code: "EGIP", cat: "others", name: "EGIP 隽升储蓄", isPi: false, term: "3", y1: 13.7, y2: 3.2, ren: 3.2, renYears: 1, renPeriod: "第3年", extra: 1, afypFactor: 0.5 },
      { code: "EGIP", cat: "others", name: "EGIP 隽升储蓄", isPi: false, term: "5", y1: 25, y2: 3.1, ren: 3.1, renYears: 3, renPeriod: "3-5年", extra: 2.5 },
      { code: "PRMESP", cat: "others", name: "PRMESP 尊尚医疗趸缴", isPi: false, term: "1 (≤65岁)", y1: 4.5, y2: 0, ren: 0, renYears: 0, renPeriod: "无续期", extra: 0, afypFactor: 0.1 },
      { code: "PRMESP", cat: "others", name: "PRMESP 尊尚医疗趸缴", isPi: false, term: "1 (66-75岁)", y1: 2.8, y2: 0, ren: 0, renYears: 0, renPeriod: "无续期", extra: 0, afypFactor: 0.1 },

      // --- 双重计划 (dual) ---
      { code: "DIB2", cat: "dual", name: "DIB2 双重保障计划2", isPi: false, term: "10或以上", y1: 54, y2: 18, ren: 5, renYears: 5, renPeriod: "3-7年", extra: 5 },
      { code: "CPE", cat: "dual", name: "CPE / CPER 危疾终身", isPi: false, term: "终身或主险期", y1: 45, y2: 15, ren: 5, renYears: 5, renPeriod: "3-7年", extra: 5 },
      { code: "PMP", cat: "dual", name: "PMP / PMPR 医疗终身", isPi: false, term: "终身或主险期", y1: 25, y2: 15, ren: 7, renYears: 5, renPeriod: "全缴费期(8年+4.5%)", extra: 5 },
      { code: "VSP", cat: "dual", name: "VSP / VSPR 自愿医保尚宾", isPi: false, term: "至101岁", y1: 25, y2: 15, ren: 7, renYears: 5, renPeriod: "全缴费期(8年+4.5%)", extra: 5 },
      { code: "VEP", cat: "dual", name: "VEP 自愿医保精英", isPi: false, term: "终身", y1: 25, y2: 15, ren: 7, renYears: 5, renPeriod: "全缴费期", extra: 5 },
      { code: "CIT2", cat: "dual", name: "CIT2 / CIT2R 危疾定期", isPi: false, term: "至81岁", y1: 40, y2: 15, ren: 5, renYears: 5, renPeriod: "3-7年", extra: 5 },
      { code: "PLT", cat: "dual", name: "PLT / PLTR 定期寿险", isPi: false, term: "至86岁", y1: 40, y2: 15, ren: 5, renYears: 5, renPeriod: "3-7年", extra: 5 },
      { code: "PPM", cat: "dual", name: "PPM / PPMR 医疗保障", isPi: false, term: "终身或主险期", y1: 25, y2: 15, ren: 7, renYears: 5, renPeriod: "全缴费期", extra: 5 },
      { code: "C360", cat: "dual", name: "C360 / C360S 癌症全方位", isPi: false, term: "至81岁", y1: 35, y2: 15, ren: 5, renYears: 5, renPeriod: "3-7年", extra: 5 },
      { code: "MCVIP", cat: "dual", name: "MCVIP / MCVIPR 高端医疗", isPi: false, term: "终身或主险期", y1: 25, y2: 15, ren: 7, renYears: 5, renPeriod: "全缴费期", extra: 5 },

      // --- 附加险 (riders) ---
      { code: "PAE", cat: "riders", name: "PAE / PAA / PAP / PB / WP", isPi: false, term: "5", y1: 21.5, y2: 8, ren: 2.5, renYears: 3, renPeriod: "3-5年", extra: 2.5 },
      { code: "PAE", cat: "riders", name: "PAE / PAA / PAP / PB / WP", isPi: false, term: "10", y1: 31, y2: 11.5, ren: 4, renYears: 5, renPeriod: "3-7年", extra: 5 },
      { code: "PAE", cat: "riders", name: "PAE / PAA / PAP / PB / WP", isPi: false, term: "15", y1: 35, y2: 13, ren: 4.5, renYears: 5, renPeriod: "3-7年", extra: 5 },
      { code: "PAE", cat: "riders", name: "PAE / PAA / PAP / PB / WP", isPi: false, term: "20", y1: 39, y2: 14.5, ren: 5, renYears: 5, renPeriod: "3-7年", extra: 5 },
      { code: "PAE", cat: "riders", name: "PAE / PAA / PAP / PB / WP", isPi: false, term: "25", y1: 42, y2: 16, ren: 5.2, renYears: 5, renPeriod: "3-7年", extra: 5 },
      { code: "PAE", cat: "riders", name: "PAE / PAA / PAP / PB / WP", isPi: false, term: "30", y1: 45, y2: 17, ren: 5.5, renYears: 5, renPeriod: "3-7年", extra: 5 },
      { code: "HCP", cat: "riders", name: "HCP / JUHCP 住院现金", isPi: false, term: "全部年期", y1: 45, y2: 15, ren: 5, renYears: 5, renPeriod: "3-7年", extra: 0 },
      { code: "RTU", cat: "riders", name: "RTU 定期增额 (清单主险)", isPi: false, term: "清单主险 (2.4%)", y1: 2.4, y2: 2.4, ren: 2.4, renYears: 5, renPeriod: "全缴费期", extra: 0 },
      { code: "RTU", cat: "riders", name: "RTU 定期增额 (RP/KIDS)", isPi: false, term: "RP/KIDS (2.2%)", y1: 2.2, y2: 2.2, ren: 2.2, renYears: 5, renPeriod: "全缴费期", extra: 0 },
      { code: "LC", cat: "riders", name: "LC 长者终身", isPi: false, term: "45或以上", y1: 30, y2: 10, ren: 4, renYears: 5, renPeriod: "3-7年", extra: 0 },
      { code: "LCE", cat: "riders", name: "LCE 长者储蓄", isPi: false, term: "5", y1: 20, y2: 5, ren: 2.5, renYears: 3, renPeriod: "3-5年", extra: 2.5 },
      { code: "LCE", cat: "riders", name: "LCE 长者储蓄", isPi: false, term: "10", y1: 30, y2: 8, ren: 4, renYears: 5, renPeriod: "3-7年", extra: 5 },
      { code: "LCE", cat: "riders", name: "LCE 长者储蓄", isPi: false, term: "20", y1: 38, y2: 10, ren: 5, renYears: 5, renPeriod: "3-7年", extra: 5 },
      { code: "LCE", cat: "riders", name: "LCE 长者储蓄", isPi: false, term: "26", y1: 42, y2: 10, ren: 5, renYears: 5, renPeriod: "3-7年", extra: 5 },
      { code: "LTC1", cat: "riders", name: "LTC1 长期护理", isPi: false, term: "至100岁", y1: 35, y2: 12, ren: 5, renYears: 5, renPeriod: "3-7年", extra: 0 },
      { code: "CP", cat: "riders", name: "CP 付款人豁免", isPi: false, term: "同主险", y1: 30, y2: 10, ren: 4, renYears: 5, renPeriod: "3-7年", extra: 0 },
      { code: "ECS", cat: "riders", name: "ECS / ECM 早期危疾附加", isPi: false, term: "至86岁或主险期", y1: 35, y2: 12, ren: 5, renYears: 5, renPeriod: "3-7年", extra: 0 }
    ];

    // 预计算每条记录的 7 年总佣金率
    PRODUCT_DATA.forEach(item => {
      item.total7 = Number((item.y1 + item.extra + item.y2 + item.ren * item.renYears).toFixed(2));
    });

    function hasPiSchedule(code) {
      return PRODUCT_DATA.some(r => r.code === code && r.isPi);
    }

    function getTermsForProduct(code) {
      const records = PRODUCT_DATA.filter(r => r.code === code);
      const uniqueTerms = [...new Set(records.map(r => r.term))];
      return uniqueTerms.length > 0 ? uniqueTerms : ["10", "20"];
    }

    function lookupRateRule(code, isPi, term) {
      let candidates = PRODUCT_DATA.filter(r => r.code === code && r.isPi === isPi);
      let usedFallback = false;
      if (candidates.length === 0) {
        candidates = PRODUCT_DATA.filter(r => r.code === code);
        if (isPi) usedFallback = true;
      }
      if (candidates.length === 0) {
        return { y1: 30, y2: 6.7, ren: 6.7, renYears: 5, renPeriod: "3-7年", extra: 5, afypFactor: 1.0, usedFallback };
      }
      let exact = candidates.find(r => r.term === term) || candidates[0];
      let afypFactor = exact.afypFactor;
      if (afypFactor === undefined) {
        if (exact.term.startsWith('1 ') || exact.term === '1') afypFactor = 0.1;
        else if (/^3(?: |$)/.test(exact.term)) afypFactor = 0.5;
        else afypFactor = 1.0;
      }
      return { ...exact, afypFactor, usedFallback };
    }
    function computeScenario({ prod, isPi, term, payMode, discountPct, sharePct, inputPremium, hasExtraToggle, popiGrowthPct, riders }) {
      const fxRate = FX_RATES[currentCurrency] || 1.0;
      const shareFactor = Math.min(Math.max(sharePct, 1), 100) / 100;
      const discountFactor = 1 - (Math.min(Math.max(discountPct, 0), 90) / 100);

      const mainGrossHKD = inputPremium * fxRate;
      const mainNetHKD = mainGrossHKD * discountFactor;
      const mainRule = lookupRateRule(prod, isPi, term);
      const isBpoOrSp = term.includes('BPO') || mainRule.extra === 0;
      const hasAnnualExtra = (payMode === 'annual') && hasExtraToggle && !isBpoOrSp;

      const y1BaseRate = mainRule.y1;
      const actualExtraRate = hasAnnualExtra ? mainRule.extra : 0;
      const y2Rate = mainRule.y2;
      const renRate = mainRule.ren;
      const renYears = mainRule.renYears;

      const mainBaseY1HKD = ((mainNetHKD * y1BaseRate) / 100) * shareFactor;
      const mainExtraY1HKD = ((mainNetHKD * actualExtraRate) / 100) * shareFactor;

      let mainY2HKD = 0;
      let mainRenByYearHKD = [0, 0, 0, 0, 0]; // 第3~7年
      if (prod === 'POPI') {
        const g = (popiGrowthPct || 0) / 100;
        const avY2 = mainGrossHKD * Math.pow(1 + g, 1);
        mainY2HKD = (avY2 * 0.001) * shareFactor; // 第2年 0.10% AV
        for (let idx = 0; idx < 5; idx++) {
          const yr = idx + 3; // 3,4,5,6,7
          const av = mainGrossHKD * Math.pow(1 + g, yr - 1);
          const rateAv = yr <= 5 ? 0.001 : 0.0015;
          mainRenByYearHKD[idx] = (av * rateAv) * shareFactor;
        }
      } else {
        mainY2HKD = ((mainGrossHKD * y2Rate) / 100) * shareFactor;
        const renSingle = ((mainGrossHKD * renRate) / 100) * shareFactor;
        for (let idx = 0; idx < 5; idx++) {
          if (idx < renYears) mainRenByYearHKD[idx] = renSingle;
        }
      }

      const mainRenSum = mainRenByYearHKD.reduce((a, b) => a + b, 0);
      const mainLifetimeHKD = mainBaseY1HKD + mainExtraY1HKD + mainY2HKD + mainRenSum;
      const mainAfypHKD = mainGrossHKD * mainRule.afypFactor * shareFactor;

      let riderGrossTotalHKD = 0;
      let riderBaseY1HKD = 0;
      let riderExtraY1HKD = 0;
      let riderY2HKD = 0;
      let riderRenByYearHKD = [0, 0, 0, 0, 0];
      let riderLifetimeHKD = 0;
      let riderAfypHKD = 0;

      (riders || []).forEach(r => {
        const rGross = (r.premium || 0) * fxRate;
        const rNet = rGross * discountFactor;
        const rRule = lookupRateRule(r.code, false, r.term);
        const rExtraRate = (payMode === 'annual' && hasExtraToggle) ? rRule.extra : 0;

        const rBase = ((rNet * rRule.y1) / 100) * shareFactor;
        const rExtra = ((rNet * rExtraRate) / 100) * shareFactor;
        const rY2 = ((rGross * rRule.y2) / 100) * shareFactor;
        const rRen = ((rGross * rRule.ren) / 100) * shareFactor;

        riderGrossTotalHKD += rGross;
        riderBaseY1HKD += rBase;
        riderExtraY1HKD += rExtra;
        riderY2HKD += rY2;
        riderAfypHKD += rGross * rRule.afypFactor * shareFactor;

        let rLife = rBase + rExtra + rY2;
        for (let idx = 0; idx < 5; idx++) {
          if (idx < rRule.renYears) {
            riderRenByYearHKD[idx] += rRen;
            rLife += rRen;
          }
        }
        riderLifetimeHKD += rLife;
      });

      const totalGrossHKD = mainGrossHKD + riderGrossTotalHKD;
      const totalNetHKD = mainNetHKD + (riderGrossTotalHKD * discountFactor);
      const totalBaseY1HKD = mainBaseY1HKD + riderBaseY1HKD;
      const totalExtraY1HKD = mainExtraY1HKD + riderExtraY1HKD;
      const totalY1AmtHKD = totalBaseY1HKD + totalExtraY1HKD;
      const totalY2AmtHKD = mainY2HKD + riderY2HKD;
      const totalLifetimeHKD = mainLifetimeHKD + riderLifetimeHKD;
      const totalAfypHKD = mainAfypHKD + riderAfypHKD;
      const effectiveY1Rate = totalGrossHKD > 0 ? (totalY1AmtHKD / (totalGrossHKD * shareFactor)) * 100 : 0;

      return {
        mainRule, hasAnnualExtra, y1BaseRate, actualExtraRate, y2Rate, renRate, renYears,
        mainBaseY1HKD, mainExtraY1HKD, mainY2HKD, mainRenByYearHKD,
        riderBaseY1HKD, riderExtraY1HKD, riderY2HKD, riderRenByYearHKD,
        totalGrossHKD, totalNetHKD, totalBaseY1HKD, totalExtraY1HKD,
        totalY1AmtHKD, totalY2AmtHKD, totalLifetimeHKD, totalAfypHKD, effectiveY1Rate
      };
    }

const $ = id=>document.getElementById(id);
const icons={
 line:'<path d="M3 4v16h18M6 15l5-6 4 3 6-8"/>',
 calendar:'<rect x="3" y="5" width="18" height="16" rx="3"/><path d="M7 3v4m10-4v4M3 10h18m-13 5h3"/>',
 globe:'<circle cx="12" cy="12" r="9.5"/><path d="M2.5 12h19M12 2.5c6 5 6 14 0 19-6-5-6-14 0-19Z"/>',
 gift:'<rect x="3" y="8" width="18" height="5" rx="1"/><path d="M5 13v8h14v-8M12 8v13m0-13c-8 .5-8-6-4-5 2 0 4 5 4 5s2-5 4-5c4-1 4 5.5-4 5Z"/>',
 info:'<circle cx="12" cy="12" r="9.5"/><path d="M12 16v-5m0-4v.1"/>',
 calc:'<rect x="4" y="2" width="16" height="20" rx="3"/><path d="M8 7h8M8 12h.1m3.9 0h.1m3.9 0h.1M8 16.5h.1m3.9 0h.1M16 16v1"/>',
 plans:'<path d="M3 7V5a2 2 0 0 1 2-2h5l3 3h6a2 2 0 0 1 2 2v11a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2V7Zm0 3h18"/>',
 goal:'<circle cx="12" cy="12" r="9.5"/><circle cx="12" cy="12" r="5.5"/><circle cx="12" cy="12" r="1"/>',
 rates:'<rect x="3" y="3" width="18" height="18" rx="2"/><path d="M3 9h18M3 15h18M10 9v12"/>',
 down:'<path d="m6 9 6 6 6-6"/>',right:'<path d="m9 6 6 6-6 6"/>',x:'<path d="m6 6 12 12M18 6 6 18"/>',
 plus:'<path d="M5 12h14M12 5v14"/>',help:'<circle cx="12" cy="12" r="9.5"/><path d="M9 9a3 3 0 1 1 5 2.3c-1.4 1-2 1.2-2 2.4m0 3h.01"/>',
 reset:'<path d="M3 4v6h6M3 10a9 9 0 1 1 1.5 7"/>',copy:'<rect x="8" y="8" width="13" height="13" rx="2"/><path d="M15 5V4a1 1 0 0 0-1-1H5a2 2 0 0 0-2 2v9a1 1 0 0 0 1 1h1"/>',
 settings:'<path d="M3 7h3m6 0h9M3 17h9m6 0h3"/><circle cx="9" cy="7" r="3"/><circle cx="15" cy="17" r="3"/>',
 compare:'<rect x="2" y="5" width="8" height="14" rx="2"/><rect x="14" y="5" width="8" height="14" rx="2"/>',
 save:'<path d="M5 21V5a2 2 0 0 1 2-2h10a2 2 0 0 1 2 2v16l-7-4.5Z"/>',
 bars:'<path stroke-width="2.8" d="M5 19V9m7 10V4m7 15v-7"/>'
};
const icon=n=>`<svg class="ic" aria-hidden="true" viewBox="0 0 24 24" stroke="currentColor" stroke-linecap="round" stroke-linejoin="round" stroke-width="1.8" fill="none">${icons[n]}</svg>`;
document.querySelectorAll('[data-i]').forEach(el=>el.outerHTML=icon(el.dataset.i));
const esc=s=>String(s).replaceAll('&','&amp;').replaceAll('<','&lt;').replaceAll('>','&gt;').replaceAll('"','&quot;').replaceAll("'","&#39;");
const html=(id,s)=>$(id).innerHTML=s, put=(id,s)=>$(id).textContent=s;
const storeKey='lifeCalc.v2';
function read(){try{return JSON.parse(localStorage.getItem(storeKey))||{}}catch{return {}}}
const data=read(), saved=data.saved||[], compare=data.compare||[];
let currentCurrency=data.currency||'HKD', FX_RATES=data.fx||{HKD:1,USD:7.8,RMB:1.08};
function persist(){try{localStorage.setItem(storeKey,JSON.stringify({saved,compare,currency:currentCurrency,fx:FX_RATES}));return true}catch{toast('浏览器未允许本地存储，本次更改仅在当前页面有效');return false}}
const fx=()=>FX_RATES[currentCurrency],num=(v,d=0)=>Number(v).toLocaleString('en-US',{maximumFractionDigits:d}),amt=v=>num(v/fx()),money=v=>currentCurrency+' '+amt(v);
const products=PRODUCT_CATALOG.flatMap(g=>g.items.map(p=>({...p,name:p.label.split('(')[1].replace(')',''),group:g.group.split(' (')[0]})));
const product=code=>products.find(p=>p.code===code),label=code=>code+' · '+product(code).name;
const termName=t=>/^\d+$/.test(t)?t+' 年':t;
const opt=(v,s,sel)=>`<option value="${esc(v)}" ${v===sel?'selected':''}>${esc(s)}</option>`;
const terms=(code,t)=>getTermsForProduct(code).map(v=>opt(v,termName(v),t)).join('');
const modes={annual:'年缴',semi:'半年缴',quarterly:'季缴',monthly:'月缴'};
const tabs={calc:'佣金试算',plans:'方案管理',goal:'目标反推',rates:'费率查询'};
const defaults=()=>({prod:'ECI',isPi:false,term:'10',payMode:'annual',discountPct:0,sharePct:100,inputPremium:100000,hasExtraToggle:true,popiGrowthPct:5,riders:[]});
let plan=defaults(),result,cumulative=true,view='calc',pool='saved',timer;
function toast(msg){put('toast',msg);$('toast').classList.add('show');clearTimeout(timer);timer=setTimeout(()=>$('toast').classList.remove('show'),2400)}
function modal(title,markup,wide=false){
 put('modalTitle',title);html('inside',markup);$('pop').classList.toggle('wide',wide);
 if(!$('pop').open)$('pop').showModal();$('inside').scrollTop=0;
}
$('pop').onclick=e=>{
 if(e.target===$('pop')){const b=e.target.getBoundingClientRect();if(e.clientX<b.left||e.clientX>b.right||e.clientY<b.top||e.clientY>b.bottom)e.target.close()}};
function nav(){
 html('nav',Object.entries(tabs).map(([k,v])=>`<button ${view===k?'aria-current="page"':''} onclick="go('${k}')">${icon(k)}${v}${k==='plans'&&compare.length?'<em></em>':''}</button>`).join(''));
}
function go(to){
 view=to;nav();put('title',tabs[to]);$('actions').hidden=to!=='calc';
 Object.keys(tabs).forEach(k=>$(k).hidden=k!==to);
 if(to==='plans')renderPlans();if(to==='goal')goalForm();if(to==='rates')ratesForm();
 window.scrollTo(0,0);if(view==='calc'){plot(cumulative);peek()}
}
function bind(id,value,change,min=0,max=99999999999,integer=false){
 const el=$(id),format=n=>num(n,integer?0:2);
 el.value=format(value);
 el.onfocus=()=>{el.value=el.value.replaceAll(',','');el.select()};
 el.oninput=()=>{
 let s=el.value.replace(/[,，\s]/g,'').replace('。','.');
 const match=s.match(integer?/^\d*/:min<0?/^-?\d*(?:\.\d{0,2})?/:/^\d*(?:\.\d{0,2})?/);
 s=match[0];let n=Number(s)||0;
 if(n>max||n<Math.min(0,min))s=String(Math.min(max,Math.max(min,n)));
 if(el.value!==s)el.value=s;
 value=Math.min(max,Math.max(min,n));change(value);
 };
 el.onblur=()=>{el.value=format(value)}
}
function active(id,index){Array.from($(id).children).forEach((btn,i)=>{btn.classList.toggle('on',index===i);btn.setAttribute('aria-pressed',index===i)})}
const preset=[3,5,10,20,50,100];
html('presets',preset.map(n=>`<button onclick="setPremium(${n*10000})">${n}万</button>`).join(''));
html('modes',Object.entries(modes).map(([k,m])=>`<button onclick="plan.payMode='${k}';update()">${m}</button>`).join(''));
function setPremium(n){plan.inputPremium=n;bind('premium',n,v=>{plan.inputPremium=v;update()});update()}
function setup(){
 html('productName',`<b>${plan.prod}</b> ${esc(product(plan.prod).name)}`);
 html('term',terms(plan.prod,plan.term));$('investor').value=plan.isPi?'pi':'std';
 $('growthField').hidden=plan.prod!=='POPI';
 for(let [id,key,min,max] of [['premium','inputPremium'],['discount','discountPct',0,90],['share','sharePct',1,100],['growth','popiGrowthPct',-20,30]]){
 bind(id,plan[key],v=>{plan[key]=v;update()},min,max)
 }
 renderRiders();update()
}
function resetPlan(){plan=defaults();cumulative=true;setup();toast('已恢复初始方案')}
function pick(){
 modal('选择产品','<div class="box"><input type="search" id="query" autofocus placeholder="搜索产品代码或中文名称" aria-label="搜索产品" oninput="renderMatches()"></div><div id="matches"></div>');
 renderMatches();$('query').focus()
}
function renderMatches(){
 const q=$('query').value.trim().toUpperCase();let group='';$('matches').scrollTop=0;
 html('matches',products.filter(p=>(p.code+p.label+p.group).toUpperCase().includes(q)).map(p=>{
 const title=p.group===group?'':`<h3>${p.group}</h3>`;group=p.group;
 return title+`<button class="option ${p.code===plan.prod?'chosen':''}" onclick="choose('${p.code}')">${esc(p.label)}</button>`
 }).join('')||'<p>没有匹配产品，请更换关键词。</p>')
}
function choose(code){
 plan.prod=code;const ts=getTermsForProduct(code);if(!ts.includes(plan.term))plan.term=ts[0];
 $('pop').close();setup()
}
function addRider(){plan.riders.push({code:'HCP',term:'全部年期',premium:8000});renderRiders();update()}
function changeRider(i,code){let r=plan.riders[i];r.code=code;const ts=getTermsForProduct(code);r.term=ts.includes(plan.term)?plan.term:ts[0];renderRiders();update()}
function renderRiders(){
 $('calc').classList.toggle('extended',plan.riders.length>0);
 const codes=['HCP','PAE','VSP','PMP','CPE','RTU','CP','ECS'];
 html('riders',plan.riders.map((r,i)=>`<div class="rider"><div class="between"><b>附加险 ${i+1}</b><button class="link" onclick="plan.riders.splice(${i},1);renderRiders();update()">移除</button></div>
 <select aria-label="附加险产品" onchange="changeRider(${i},this.value)">${codes.map(c=>opt(c,label(c),r.code)).join('')}</select>
 <div class="pair"><label>年期<select onchange="plan.riders[${i}].term=this.value;update()">${terms(r.code,r.term)}</select></label><label>年化保费 · ${currentCurrency}<span class="box"><input inputmode="decimal" id="r${i}"></span></label></div></div>`).join(''));
 plan.riders.forEach((r,i)=>bind('r'+i,r.premium,v=>{r.premium=v;update()}))
}
const single=p=>/^1\s/.test(p.term);
const frequency=p=>single(p)&&!p.riders.length?'趸缴':modes[p.payMode];
function update(){
 const sp=single(plan)&&!plan.riders.length;
 if(sp)plan.payMode='annual';
 $('modeField').hidden=sp;put('premiumLabel',single(plan)?'主险趸缴保费':'主险年化保费');
 const r=result=computeScenario(plan);
 document.querySelectorAll('.unit').forEach(el=>el.textContent=currentCurrency);
 $('fallback').hidden=!r.mainRule.usedFallback;
 active('presets',preset.indexOf(plan.inputPremium/10000));active('modes',Object.keys(modes).indexOf(plan.payMode));
 const div={semi:2,quarterly:4,monthly:12}[plan.payMode];
 put('install',div?(single(plan)?'附加险每期 ':'每期 ')+money((single(plan)?r.totalGrossHKD-plan.inputPremium*fx():r.totalGrossHKD)/div):'');
 const eligible=(r.mainRule.extra>0||plan.riders.some(x=>lookupRateRule(x.code,false,x.term).extra>0));
 $('extra').disabled=!eligible||!!div;$('extra').checked=!$('extra').disabled&&plan.hasExtraToggle;
 put('extraNote',!eligible?'此方案不适用年缴奖励':div?'仅年缴可享受此奖励':'核保接纳后 14 天内缴清全年保费');
 for(let [id,value] of Object.entries({first:r.totalY1AmtHKD,base:r.totalBaseY1HKD,bonus:r.totalExtraY1HKD,second:r.totalY2AmtHKD,life:r.totalLifetimeHKD,afyp:r.totalAfypHKD}))put(id,amt(value));
 $('hero').classList.toggle('large',[r.totalY1AmtHKD,r.totalY2AmtHKD,r.totalExtraY1HKD].some(v=>amt(v).length>8));
 html('rate',(plan.sharePct<100?'分佣前费率':'综合佣金率')+' <b>'+num(r.effectiveY1Rate,2)+'%</b>');put('peekAmount',money(r.totalY1AmtHKD));
 plot(cumulative);peek();
}
function annual(r){return [r.totalY1AmtHKD,r.totalY2AmtHKD,...r.mainRenByYearHKD.map((v,i)=>v+r.riderRenByYearHKD[i])]}
function fitAmounts(){
 const kpis=$('hero').querySelector('.kpis');
 kpis.classList.remove('stacked');
 kpis.classList.toggle('stacked',Array.from(kpis.querySelectorAll('b')).some(el=>el.offsetHeight>parseFloat(getComputedStyle(el).lineHeight)*1.55));
 $('results').classList.toggle('long',Math.max($('life').textContent.length,$('afyp').textContent.length)>9);
}
function plot(total){
 cumulative=total;active('viewMode',+total);
 const plot=$('plot'),w=plot.clientWidth;
 if(!w)return;
 fitAmounts();
 const raw=annual(result).map(n=>n/fx());
 let sum=0;
 const amounts=raw.map(v=>total?sum+=v:v);
 const max=Math.max(1,...amounts);
 const step=Math.pow(10,Math.floor(Math.log10(max/4)));
 const tick=[1,1.5,2,2.5,3,4,5,6,8,10].map(n=>n*step).find(n=>n*4>=max*1.07)||step*12;
 const ceiling=tick*4;
 const unitValue=n=>n>=1e8?num(n/1e8,2)+'亿':n>=1e4?num(n/1e4,2)+'万':num(n,2);
 plot.classList.toggle('cumulative',total);
 plot.classList.toggle('dense',max>=1000000||tick*4<10000&&tick*4>999);
 plot.setAttribute('aria-label',total?'各年累计佣金':'各年佣金');
 let grid=Array.from({length:5},(_,i)=>`<div class="guide" style="bottom:${25*i}%"><span>${unitValue(i*tick)}</span></div>`).join('');
 const points=[0,...amounts].map((v,i)=>[i*100,100-100*v/ceiling]);
 let path='M0 100';
 // Monotone cubic segments run through the cumulative year-end values.
 const slopes=points.slice(1).map((p,i)=>p[1]-points[i][1]);
 const tangent=i=>{
   if(i===0)return slopes[0];
   if(i===7)return slopes[6];
   const a=slopes[i-1],b=slopes[i];
   return a*b>0?2*a*b/(a+b):0
 };
 for(let i=1;i<=7;i++){
  const [x,y]=points[i],py=points[i-1][1];
  path+=` C ${x-200/3},${py+tangent(i-1)/3} ${x-100/3},${y-tangent(i)/3} ${x},${y}`
 }
 const curve=total?`<svg class="area" viewBox="0 0 700 100" preserveAspectRatio="none" aria-hidden="true">
 <defs><linearGradient id="greenFill" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="#37b88a" stop-opacity=".28"/><stop offset="1" stop-color="#37b88a" stop-opacity=".018"/></linearGradient></defs>
 <path d="${path} V100 Z" fill="url(#greenFill)"/><path d="${path}" vector-effect="non-scaling-stroke" stroke-width="2.7" stroke="#0c896d" fill="none"/></svg>`:'';
 const columns=amounts.map((v,i)=>{
   const x=100*(i+(total?1:.5))/7,y=100*v/ceiling;
   const full=num(v);
   let s=full.length*7>(w-65)/7?unitValue(v):full;
   if(w<410&&s.length>5&&v>=1e4)s=v>=1e8?num(v/1e8,1)+'亿':num(v/1e4,1)+'万';
   if(w<370&&s.length>=5&&v>=1e4&&!total)s=v>=1e8?num(v/1e8)+'亿':num(v/1e4)+'万';
   const label='第 '+(i+1)+' 年'+(total?'累计':'')+' '+currentCurrency+' '+full;
   return `<button class="col" style="--pos:${x}%;--val:${y}%" aria-label="${label}，查看明细" onclick="details(${i})">
   <span class="marker"></span><span class="pointText">${s}</span><span class="year">第${i+1}年</span>
   <span class="tooltip">第 ${i+1} 年${total?'累计':'佣金'}<b>${currentCurrency} ${full}</b></span></button>`
 }).join('');
 plot.innerHTML=`<div class="fieldChart">${grid}${curve}${columns}</div>`;
}
function details(index=-1){
 const r=result;
 let sum=0;
 modal('佣金明细 · '+currentCurrency,`<p>${esc(label(plan.prod))} · ${esc(termName(plan.term))} · ${frequency(plan)} · 分佣 ${plan.sharePct}%</p>
 <div class="stats">${[['整单年化保费',r.totalGrossHKD],['首年计佣基数',r.totalNetHKD],['个人 AFYP',r.totalAfypHKD],['附加险首年佣金',r.riderExtraY1HKD+r.riderBaseY1HKD]].map(([k,v])=>`<span>${k}<b>${amt(v)}</b></span>`).join('')}</div>
 <p>主险首年基础费率 ${r.y1BaseRate}% · 年缴奖励 ${r.actualExtraRate}%<br>本单占 MDRT 预设目标 ${num(r.totalY1AmtHKD/5000,2)}%</p>
 <div class="scroll"><table><thead><tr><th>年度</th><th>主险</th><th>附加险</th><th>合计</th><th>累计</th></tr></thead><tbody>${annual(r).map((v,i)=>{
 const rider=[r.riderBaseY1HKD+r.riderExtraY1HKD,r.riderY2HKD,...r.riderRenByYearHKD][i];
 return `<tr class="${i===index?'chosen':''}"><td>${i+1}</td><td>${amt(v-rider)}</td><td>${amt(rider)}</td><td>${amt(v)}</td><td>${amt(sum+=v)}</td></tr>`
 }).join('')}</tbody></table></div>
 <p>首年金额含适用的年缴奖励。金额四舍五入至整数。</p>
 <div class="between"><button class="link" onclick="compareTerms()" ${getTermsForProduct(plan.prod).length===1?'hidden':''}>对比不同年期</button><button class="btn" onclick="summary()">复制摘要</button></div>`,true)
}
function compareTerms(){
 modal('供款年期对比',`<p>${esc(label(plan.prod))} · ${currentCurrency} · 保持其余参数不变</p><div class="scroll"><table><thead><tr><th>年期</th><th>首年佣金</th><th>七年累计</th><th></th></tr></thead><tbody>${getTermsForProduct(plan.prod).map((term,i)=>{
 const r=computeScenario({...plan,term});
 return `<tr class="${term===plan.term?'chosen':''}"><td>${esc(termName(term))}</td><td>${amt(r.totalY1AmtHKD)}</td><td>${amt(r.totalLifetimeHKD)}</td><td><button class="link" onclick="plan.term=getTermsForProduct(plan.prod)[${i}];setup();$('pop').close()">选用</button></td></tr>`
 }).join('')}</tbody></table></div>`,true)
}
async function copy(text){
 try{await navigator.clipboard.writeText(text)}catch{
 const el=document.createElement('textarea');el.value=text;($('pop').open?$('inside'):document.body).append(el);el.select();let success=false;
 try{success=document.execCommand('copy')}catch{}el.remove();
 if(!success){modal('请选中并复制',`<textarea readonly rows="10">${esc(text)}</textarea>`);$('inside').firstChild.select();return}
 }
 if($('pop').open)$('pop').close();toast('摘要已复制')
}
function describe(p){
 return [label(p.prod),termName(p.term),frequency(p),p.isPi?'专业投资者':'非专业投资者','分佣 '+p.sharePct+'%','首年折扣 '+p.discountPct+'%',...p.riders.map(r=>r.code+' '+termName(r.term)+' '+num(r.premium,2)),p.prod==='POPI'?'年化回报 '+p.popiGrowthPct+'%':''].filter(Boolean).join(' · ')
}
function summary(){
 const r=result;
 copy(['个人寿险佣金试算 · '+currentCurrency,describe(plan),'整单年化保费 '+amt(r.totalGrossHKD),'个人 AFYP '+amt(r.totalAfypHKD),'首年预计佣金 '+amt(r.totalY1AmtHKD)+'（含年缴奖励 '+amt(r.totalExtraY1HKD)+'）','次年续期佣金 '+amt(r.totalY2AmtHKD),'前 7 年累计佣金 '+amt(r.totalLifetimeHKD),'费率基准 2026.01.01 · 仅供参考'].join('\n'))
}
function currencyDialog(){
 modal('币种与汇率',`<div id="currencies" class="segment">${['HKD','USD','RMB'].map(c=>`<button onclick="active('currencies',Array.from(this.parentNode.children).indexOf(this))">${c}</button>`).join('')}</div><p>切换币种时，当前输入的保费数字保持不变。已存方案按汇率折算显示。</p>
 <div class="pair">${['USD','RMB'].map(c=>`<label>1 ${c} 兑港元<div class="box"><input inputmode="decimal" id="fx${c}" value="${FX_RATES[c]}" /></div></label>`).join('')}</div>
 <p>汇率为手动设定值。</p><div class="between"><button class="link" onclick="$('fxUSD').value=7.80;$('fxRMB').value=1.08">恢复默认汇率</button><button class="btn solid" onclick="changeFx()">应用</button></div>`);
 active('currencies',['HKD','USD','RMB'].indexOf(currentCurrency))
}
function changeFx(){
 for(const id of ['fxUSD','fxRMB']){const el=$(id);if(!(Number(el.value)>0&&Number(el.value)<=10000)){el.setCustomValidity('请填写有效的正数汇率');el.reportValidity();el.oninput=()=>el.setCustomValidity('');return}}
 currentCurrency=$('currencies').querySelector('.on').textContent;
 FX_RATES={HKD:1,USD:+$('fxUSD').value,RMB:+$('fxRMB').value};
 $('pop').close();persist();setup();go(view)
}
function guide(){
 modal('计佣规则与追讨说明',`<p>本工具沿用原表 2026 年 1 月 1 日的 45 款产品、142 条费率及目标预设。试算金额按个人分佣比例计算，实际发放以公司规定为准。</p>
 <h3>首年佣金</h3><p>主险和附加险按扣除折扣后的保费分别计佣。综合佣金率为分佣前首年佣金占整单年化保费的比例。收到核保接纳通知后 14 个自然日内收妥首年全额年缴保费并交回公司，方可按表计入年缴奖励。非年缴、趸缴和 BPO 不适用。</p>
 <h3>续期与业绩</h3><p>续期按原保费和产品费率计算，图表仅展示前 7 年。部分产品于第 8 年起仍有佣金。趸缴或 1 年期的 AFYP 按 10% 折算，3 年期按 50%，5 年及以上按 100%。ANB 指下次生日年龄。</p>
 <h3>专业投资者与 POPI</h3><p>PI 表仅适用于经认证的专业投资者。POPI 按假设年化回报推算账户价值，第 2 至 5 年按其 0.10% 计佣，第 6 年起为 0.15%。第 8 年起服务代理人须兼为原介绍代理人。</p>
 <h3>佣金追讨</h3><p>首个保单年度内因非意外身故终止，或经查证涉及洗钱、欺诈或不当销售，已发佣金须全额退回。身故前 6 个月内缴付的 RTU 增额保费对应佣金会被全额扣回。</p>`,true)
}
function saveDialog(){
 modal('保存方案',`<label>方案名称<div class="box"><input id="note" maxlength="40" autofocus placeholder="${esc(label(plan.prod))}"></div></label><p>方案仅保存在当前浏览器中。</p><button class="btn solid full" onclick="remember(false,$('note').value.trim())">保存</button>`);
 $('note').onkeydown=e=>{if(e.key==='Enter')remember(false,$('note').value.trim())}
}
function snapshot(p,name=''){
 const r=computeScenario(p);
 return {p:JSON.parse(JSON.stringify(p)),name:name||label(p.prod),currency:currentCurrency,fx:fx(),gross:r.totalGrossHKD,afyp:r.totalAfypHKD,first:r.totalY1AmtHKD,second:r.totalY2AmtHKD,life:r.totalLifetimeHKD,bonus:r.totalExtraY1HKD}
}
function remember(isCompare,name='',item=snapshot(plan,name)){
 if($('pop').open)$('pop').close();
 pool=isCompare?'compare':'saved';
 if(isCompare&&compare.length>=3){go('plans');toast('最多对比 3 个方案，请先移除一个');return}
 (isCompare?compare:saved).push(item);
 nav();if(view==='plans')renderPlans();
 if(persist())toast(isCompare?'已加入对比 · '+compare.length+'/3':'已保存到方案管理')
}
function list(){return pool==='saved'?saved:compare}
function loadPlan(i){
 const s=list()[i];plan=JSON.parse(JSON.stringify(s.p));currentCurrency=s.currency;
 setup();go('calc');persist()
}
function removePlan(i){
 if(pool==='saved'&&!confirm('确定删除这份方案吗？'))return;
 list().splice(i,1);persist();nav();renderPlans()
}
const totals=key=>saved.reduce((sum,s)=>sum+s[key],0);
const fields={gross:'年化保费',afyp:'个人 AFYP',first:'首年佣金',second:'次年佣金',life:'七年累计'};
function renderPlans(){
 const items=list(),isSaved=pool==='saved';
 html('plans',`<div class="panel"><div class="between toolbar"><div class="segment small" id="subtabs"><button onclick="pool='saved';renderPlans()">已保存 (${saved.length})</button><button onclick="pool='compare';renderPlans()">方案对比 (${compare.length}/3)</button></div>
 <button class="link" onclick="go('calc')">${icon('plus')} 新建试算</button></div>
 ${!items.length?`<div class="empty">${icon(isSaved?'save':'compare')}<h3>${isSaved?'还没有保存的方案':'还没有对比方案'}</h3><p>在佣金试算中点击「${isSaved?'保存方案':'加入对比'}」即可在这里查看。</p><button class="btn solid" onclick="go('calc')">前往试算</button></div>`:
 isSaved?`<h3>组合合计 · ${currentCurrency}</h3><div class="stats">${Object.entries(fields).map(([k,v])=>`<span>${v}<b>${amt(totals(k))}</b></span>`).join('')}</div>
 <div class="actions wraprow"><button class="link" onclick="importGoal()">导入目标反推 ${icon('right')}</button><button class="ghost" onclick="exportSaved(false)">复制摘要</button><button class="ghost" onclick="exportSaved(true)">导出 CSV</button></div>
 ${items.map((s,i)=>`<div class="entry"><h3>${esc(s.name)}</h3><p>${esc(s.currency+' · '+describe(s.p))}</p>
 <div class="stats">${Object.entries(fields).map(([k,v])=>`<span>${v}<b>${amt(s[k])}</b></span>`).join('')}</div>
 <div class="actions"><button class="link" onclick="loadPlan(${i})">载入试算</button><button class="link" onclick="remember(true,'',saved[${i}])">加入对比</button><button class="ghost" onclick="removePlan(${i})">删除</button></div></div>`).join('')}`:
 compareTable(items)}
 </div>`);
 active('subtabs',isSaved?0:1)
}
function compareTable(items){
 const rows={...fields,bonus:'年缴奖励',delta:'首年差额'};
 return `<p>金额单位为 ${currentCurrency}，差额相对方案 1 计算。首年和七年最高值以绿色标出。</p><div class="scroll"><table class="compare"><thead><tr><th>方案</th>${items.map((s,i)=>`<th>${i+1}. ${esc(s.name)}</th>`).join('')}</tr></thead><tbody><tr><td>配置</td>${items.map(s=>`<td><span class="compactTerm">${esc(termName(s.p.term))}<br>${frequency(s.p)}<br>${s.p.sharePct}% 分佣</span><span class="longTerm">${esc(describe(s.p))} · ${s.currency}</span></td>`).join('')}</tr>
 ${Object.entries(rows).map(([k,v])=>`<tr><td>${v}</td>${items.map((s,i)=>`<td class="${['first','life'].includes(k)&&items.length>1&&s[k]===Math.max(...items.map(x=>x[k]))?'chosen':''}">${k==='delta'?i?amt(s.first-items[0].first):'—':amt(s[k])}</td>`).join('')}</tr>`).join('')}
 <tr><td>操作</td>${items.map((s,i)=>`<td><button class="link" onclick="loadPlan(${i})">载入</button> <button class="ghost" onclick="removePlan(${i})">移除</button></td>`).join('')}</tr></tbody></table></div><details class="compactTerm"><summary>完整方案配置</summary>${items.map((s,i)=>`<p>${i+1}. ${esc(describe(s.p))} · ${s.currency}</p>`).join('')}</details>`
}
function exportSaved(csv){
 const rows=[['方案名称','币种','配置（原币种）',...Object.values(fields)],...saved.map(s=>[s.name,currentCurrency,s.currency+' '+describe(s.p),...Object.keys(fields).map(k=>Math.round(s[k]/fx()))]),['合计',currentCurrency,'',...Object.keys(fields).map(k=>Math.round(totals(k)/fx()))]];
 if(!csv)return copy(rows.map(r=>r.join(' · ')).join('\n'));
 const str=rows.map(r=>r.map(s=>'"'+String(s).replace(/^\s*[=+@-]/,"'$&").replaceAll('"','""')+'"').join(',')).join('\r\n');
 const a=document.createElement('a');a.download='寿险方案.csv';a.href=URL.createObjectURL(new Blob(['\uFEFF',str],{type:'text/csv;charset=utf-8'}));a.click();setTimeout(()=>URL.revokeObjectURL(a.href),3000)
}
    const BENCHMARK_PLANS = [
      { code: 'ECI', term: '20', label: 'ECI 早期危疾保 (20年)' },
      { code: 'CIE3', term: '20', label: 'CIE3 危疾加护保3 (20年)' },
      { code: 'PLP2H', term: '20', label: 'PLP2H 分红计划2H (20年)' },
      { code: 'PLP2H', term: '30', label: 'PLP2H 分红计划2H (30年)' },
      { code: 'EGSP2', term: '5', label: 'EGSP2 特级隽升2 (5年)' },
      { code: 'EGSP2', term: '12', label: 'EGSP2 特级隽升2 (12年)' },
      { code: 'PRDA', term: '10-20-10 / 10-30-10', label: 'PRDA 延期年金 (10年)' },
      { code: 'DIB2', term: '10或以上', label: 'DIB2 双重保障2 (10年+)' }
    ];
const target={amount:500000,done:0,premium:100000,months:12,pi:false,extra:true};
function importGoal(){target.done=totals('first');go('goal')}
function goalForm(){
 html('goal',`<div class="panel"><div class="between wraprow"><h2>年度佣金目标 · ${currentCurrency}</h2><button class="link" onclick="importGoal()" ${saved.length?'':'disabled'}>从已保存方案导入</button></div>
 <div class="segment" id="tiers">${['MDRT','COT','TOT'].map((n,i)=>`<button onclick="target.amount=${[1,3,6][i]*500000};goalForm()">${n}</button>`).join('')}</div>
 <div class="pair">${['目标首年佣金','已达成佣金','件均年化保费','剩余月数'].map((n,i)=>`<label class="field">${n}<div class="box"><input id="g${i}" inputmode="decimal"></div></label>`).join('')}
 <label>投资者类别<select onchange="target.pi=this.value==='pi';solve()">${opt('std','非专业投资者',target.pi?'pi':'std')}${opt('pi','专业投资者',target.pi?'pi':'std')}</select></label>
 <label>年缴奖励<select onchange="target.extra=this.value==='yes';solve()">${opt('yes','计入奖励',target.extra?'yes':'no')}${opt('no','不计奖励',target.extra?'yes':'no')}</select></label></div>
 <p>目标预设沿用原表，可按个人计划调整。已达成佣金可从保存的方案合计导入。</p></div><div class="panel"><h2>目标进度</h2><div id="progress"></div><div class="scroll" id="bench"></div><p>按单一产品、全额分佣、无折扣估算。无独立 PI 费率时按标准费率计算。</p></div>`);
 ['amount','done','premium','months'].forEach((k,i)=>bind('g'+i,i===3?target[k]:target[k]/fx(),v=>{target[k]=i===3?v:v*fx();solve()},i===1?0:1,i===3?12:99999999999,i===3));
 solve()
}
function solve(){
 active('tiers',[500000,1500000,3000000].indexOf(target.amount));
 const gap=Math.max(0,target.amount-target.done),pct=100*target.done/target.amount;
 html('progress',`<div class="stats"><span>达成率<b>${num(pct,1)}%</b></span><span>尚欠佣金<b>${amt(gap)}</b></span><span>月均需完成<b>${amt(gap/target.months)}</b></span></div><div class="track"><div style="width:${Math.min(100,pct)}%"></div></div>`);
 html('bench',`<table><thead><tr><th>产品与年期</th><th>需签保费</th><th>总件数</th><th>件/月</th></tr></thead><tbody>${BENCHMARK_PLANS.map(b=>{
 const r=lookupRateRule(b.code,target.pi,b.term),prem=gap*100/(r.y1+(target.extra?r.extra:0)),count=Math.ceil(prem/target.premium);
 return `<tr><td>${b.label}</td><td>${num(Math.ceil(prem/fx()))}</td><td>${num(count)}</td><td>${num(Math.ceil(count/target.months))}</td></tr>`
 }).join('')}</tbody></table>`)
}
const filter={q:'',cat:'',pi:'',sort:'',dir:1};
function ratesForm(){
 html('rates',`<div class="panel"><div class="filters"><div class="box"><input type="search" placeholder="搜索产品名称或代码" aria-label="搜索产品" value="${esc(filter.q)}" oninput="filter.q=this.value;rateRows()"></div><select aria-label="产品类别" onchange="filter.cat=this.value;rateRows()">${Object.entries({'':'全部产品',profit:'分红计划',package:'套餐产品',linked:'投连产品',others:'寿险及年金',dual:'双重计划',riders:'附加险'}).map(([v,s])=>opt(v,s,filter.cat)).join('')}</select><select aria-label="投资者类别" onchange="filter.pi=this.value;rateRows()">${['全部客群','非专业投资者','专业投资者'].map((s,i)=>opt(['','false','true'][i],s,filter.pi)).join('')}</select></div>
 <p id="rateCount"></p><div class="pair rateSort"><select aria-label="排序依据" onchange="filter.sort=this.value;rateRows()">${Object.entries({'':'原表顺序',code:'产品代码',term:'供款年期',y1:'首年费率',extra:'年缴奖励',y2:'次年费率',ren:'续期费率',total7:'七年总率'}).map(([v,s])=>opt(v,s,filter.sort)).join('')}</select><button class="btn" onclick="filter.dir*=-1;if(!filter.sort)filter.sort='code';ratesForm()">${filter.dir===1?'↑ 升序':'↓ 降序'}</button></div><div class="scroll" id="rateList"></div></div>`);rateRows()
}
function rateRows(){
 const rows=PRODUCT_DATA.filter(r=>(!filter.cat||filter.cat===r.cat)&&(!filter.pi||String(r.isPi)===filter.pi)&&(product(r.code).label+r.code+r.name+r.term).toUpperCase().includes(filter.q.trim().toUpperCase()));
 const k=filter.sort;if(k)rows.sort((a,b)=>filter.dir*(typeof a[k]==='number'?a[k]-b[k]:a[k].localeCompare(b[k],'zh',{numeric:true})));
 put('rateCount','共 '+rows.length+' 条费率 · 七年总率含年缴奖励，POPI 按账户价值另计。');
 $('rateList').scrollTop=0;
 html('rateList',!rows.length?'<div class="empty">未找到匹配的费率</div>':`<table><thead><tr>${Object.entries({code:'产品',term:'供款年期',y1:'首年',extra:'奖励',y2:'次年',ren:'续期',total7:'七年总率'}).map(([v,s])=>`<th><button onclick="filter.dir=filter.sort==='${v}'?-filter.dir:1;filter.sort='${v}';rateRows()">${s} ${k===v?filter.dir===1?'↑':'↓':'↕'}</button></th>`).join('')}<th>AFYP</th><th>操作</th></tr></thead><tbody>${rows.map(r=>{
 const i=PRODUCT_DATA.indexOf(r);
 return `<tr><td><b>${r.code} ${r.isPi?'· PI':''}</b><small>${esc(r.name)}</small></td><td>${esc(termName(r.term))}</td><td data-label="首年">${r.y1}%</td><td data-label="奖励">${r.extra}%</td><td data-label="次年">${r.y2}%</td><td data-label="续期">${r.ren}%<small>${esc(r.renPeriod)}</small></td><td data-label="七年总率">${r.code==='POPI'?'—':r.total7+'%'}</td><td data-label="AFYP">${lookupRateRule(r.code,r.isPi,r.term).afypFactor*100}%</td><td><button class="link" onclick="applyRate(${i})">试算</button>　<button class="link" onclick="applyRate(${i},true)">对比</button></td></tr>`
 }).join('')}</tbody></table>`)
}
function applyRate(i,add=false){
 const r=PRODUCT_DATA[i],p={...plan,prod:r.code,term:r.term,isPi:r.isPi};
 if(single(p)&&!p.riders.length)p.payMode='annual';
 if(add)return remember(true,'',snapshot(p));
 plan=p;setup();go('calc')
}
function peek(){
 $('peek').classList.toggle('show',view==='calc'&&$('first').getBoundingClientRect().bottom<12&&$('results').getBoundingClientRect().top>innerHeight*.55)
}
addEventListener('scroll',peek,{passive:true});
addEventListener('resize',()=>{if(view==='calc'){plot(cumulative);peek()}});

nav();setup();
