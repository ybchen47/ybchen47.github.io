/**
 * 角色设定色板与四季着装规则 (`src/rig/wardrobe.js`)
 *
 * 已全面适配新版精细 SVG 绘本风角色建模 (`svg.html`)：
 * - 统一采用暖巧克力墨线 (`#52362B`) 与三段式柔和水彩渐变质感；
 * - 女主（辣条）：清透暖桃肌 (`#FFF0E5 -> #F6C8AE`)、深栗焦糖微卷长发 + 空气八字刘海 + 呆毛、
 *   琥珀渐变大眼双高光、柔和玫瑰腮红、零项链/零纹身；招牌淡紫奶油云朵针织开衫 + 奶油黄百褶裙 + 罗纹袜小白鞋；
 * - 男主（十五）：温润阳光肌 (`#FFE9D8 -> #E5B698`)、蓬松黑棕微碎短发 + 摩卡高光、
 *   银灰深钛细框方形金属眼镜（镜片斜向高光）、招牌燕麦色雾霾蓝领衬衫外套 + 卡其褶皱长裤 + 小白鞋。
 */

export const CHARACTER_ANCHORS = {
  ink: '#52362B',
  inkSoft: 'rgba(82, 54, 43, 0.84)',
  latiao: {
    heightCm: 175,
    weightKg: 50,
    skinLight: '#FFF0E5',
    skin: '#FFE4D2',
    skinShadow: '#F6C8AE',
    neckShadow: '#E8B498',
    noseStroke: '#C98E72',
    kneeStroke: '#DCA88A',
    blush: '#F69E9E',
    hairLight: '#965F3B',
    hairBase: '#7C4B2C',
    hairMid: '#6B3E23',
    hairDark: '#472512',
    hairHighlight: '#B87E4F',
    irisTop: '#4A2713',
    irisMid: '#7A4824',
    irisBot: '#B87A44',
    lash: '#472716',
    brow: '#6B4229',
    lip: '#D96B6B',
    lipGentle: '#8C483E',
    tongue: '#F29B9B',
  },
  shiwu: {
    heightCm: 180,
    weightKg: 70,
    skinLight: '#FFE9D8',
    skin: '#FAD9C2',
    skinShadow: '#E5B698',
    neckShadow: '#DBA688',
    noseStroke: '#C79276',
    blush: '#F2A496',
    hairLight: '#4C3831',
    hairBase: '#352520',
    hairDark: '#1E1411',
    hairBack: '#221714',
    hairHighlight: '#6E544A',
    irisTop: '#2D1B12',
    irisMid: '#5C3B28',
    irisBot: '#8C5D3E',
    brow: '#352520',
    lip: '#7A453B',
    lipLaugh: '#D46A6A',
    glassesRim: '#4C525A',
    glassesRimSilver: '#B8C3CE',
    glassesGlint: 'rgba(255, 255, 255, 0.72)',
  },
};

export const PALETTES = {
  latiao: {
    creamWhite: '#FAF8F5',
    whiteMid: '#F8F4EE',
    whiteShadow: '#E6DED5',
    lilacLight: '#D4B8E6',
    lilacMid: '#C19ED9',
    lilacDark: '#A37EC0',
    lilacRib: '#B28ECF',
    lilacHeel: '#D5B6E0',
    cloudCream: '#F2E7C6',
    butterLight: '#FFF7E2',
    butterMid: '#F9ECC9',
    butterDark: '#EAD6A8',
    butterPleat: '#E3D0A3',
    vintageBlack: '#2E2B33',
    paleApricot: '#F3D8BE',
    apricotDark: '#D9B694',
    mistyBlue: '#95B5CE',
    mistyBlueDark: '#7195B2',
    dustyRose: '#DF9FA6',
    dustyRoseDark: '#C27D86',
    warmCamel: '#D9B68E',
    warmCamelDark: '#BA936A',
    woodButton: '#A06F4B',
  },
  shiwu: {
    whiteLight: '#FFFFFF',
    whiteMid: '#F8F4EE',
    oatmealLight: '#FAF4E6',
    oatmealMid: '#EFE5D0',
    oatmealDark: '#D9CBB2',
    collarBlueLight: '#9AC1D9',
    collarBlueMid: '#7FAAC5',
    collarBlueDark: '#618DA8',
    chinosLight: '#D6C2A5',
    chinosMid: '#C5AE8F',
    chinosDark: '#A68E6E',
    lightGrey: '#C7CDD4',
    lightGreyDark: '#9CA4AE',
    navyLight: '#3B4E6B',
    navyMid: '#2A3A52',
    navyDark: '#1C283B',
    charcoal: '#3A404A',
    charcoalDark: '#262B33',
  },
};

/**
 * 按时空与季节自动映射的双人绘本风穿搭方案
 * （全面保留 svg.html 招牌造型工艺：云朵开衫、百褶裙、罗纹袜小白鞋、雾霾蓝领燕麦外套与卡其长裤）
 */
export const WARDROBES = {
  // 2024.08 东京：轻盈盛夏装（奶白短袖 + 雾霾蓝百褶半裙 / 米白雾霾蓝领短袖衬衣 + 藏青长裤）
  midsummer: {
    labelKey: 's01_shinkansen',
    latiao: {
      top: PALETTES.latiao.creamWhite,
      topDark: PALETTES.latiao.whiteShadow,
      bottom: PALETTES.latiao.mistyBlue,
      bottomDark: PALETTES.latiao.mistyBlueDark,
      pleatColor: '#7B9EB8',
      heelTab: PALETTES.latiao.mistyBlue,
      garment: 'summer_pleated_skirt',
      socks: true,
      shoes: PALETTES.latiao.creamWhite,
    },
    shiwu: {
      top: PALETTES.shiwu.whiteLight,
      outer: PALETTES.shiwu.oatmealLight,
      outerDark: PALETTES.shiwu.oatmealDark,
      collar: PALETTES.shiwu.collarBlueMid,
      collarLight: PALETTES.shiwu.collarBlueLight,
      bottom: PALETTES.shiwu.navyMid,
      bottomDark: PALETTES.shiwu.navyDark,
      garment: 'short_overshirt',
      backHair: 'long',
      shoes: PALETTES.shiwu.whiteMid,
    },
  },

  // 2025.08 杭州：江南盛夏清透穿搭（浅杏奶油连衣裙 / 浅灰短袖衬衣 + 卡其长裤）
  midsummer_hz: {
    labelKey: 's06_botanical',
    latiao: {
      top: PALETTES.latiao.paleApricot,
      topDark: PALETTES.latiao.apricotDark,
      bottom: PALETTES.latiao.butterLight,
      bottomDark: PALETTES.latiao.butterDark,
      pleatColor: '#E5CFA6',
      heelTab: PALETTES.latiao.paleApricot,
      garment: 'summer_dress',
      socks: true,
      shoes: PALETTES.latiao.creamWhite,
    },
    shiwu: {
      top: PALETTES.shiwu.whiteLight,
      outer: PALETTES.shiwu.lightGrey,
      outerDark: PALETTES.shiwu.lightGreyDark,
      collar: PALETTES.shiwu.collarBlueMid,
      collarLight: PALETTES.shiwu.collarBlueLight,
      bottom: PALETTES.shiwu.chinosMid,
      bottomDark: PALETTES.shiwu.chinosDark,
      garment: 'short_overshirt',
      backHair: 'short',
      shoes: PALETTES.shiwu.whiteMid,
    },
  },

  // 2026.03 北京：初春长风衣与招牌燕麦雾霾蓝领外套
  early_spring: {
    labelKey: 's08_centralAxis',
    latiao: {
      top: PALETTES.latiao.creamWhite,
      outer: PALETTES.latiao.paleApricot,
      outerDark: PALETTES.latiao.apricotDark,
      bottom: PALETTES.latiao.vintageBlack,
      bottomDark: '#1C1A20',
      heelTab: PALETTES.latiao.paleApricot,
      garment: 'spring_trench',
      socks: false,
      shoes: PALETTES.latiao.vintageBlack,
    },
    shiwu: {
      top: PALETTES.shiwu.whiteLight,
      outer: PALETTES.shiwu.oatmealMid,
      outerDark: PALETTES.shiwu.oatmealDark,
      collar: PALETTES.shiwu.collarBlueMid,
      collarLight: PALETTES.shiwu.collarBlueLight,
      bottom: PALETTES.shiwu.navyMid,
      bottomDark: PALETTES.shiwu.navyDark,
      garment: 'svg_overshirt',
      backHair: 'short',
      shoes: PALETTES.shiwu.whiteMid,
    },
  },

  // 2026.03 北京奇幻魔法乐园：原创学院风披风（严禁版权徽章）
  wizard_spring: {
    labelKey: 's10_magicDaxing',
    latiao: {
      top: PALETTES.latiao.creamWhite,
      outer: PALETTES.latiao.vintageBlack,
      outerDark: '#1A1820',
      trim: PALETTES.latiao.dustyRose,
      bottom: PALETTES.latiao.vintageBlack,
      bottomDark: '#1A1820',
      garment: 'academy_cloak',
      socks: false,
      shoes: PALETTES.latiao.vintageBlack,
    },
    shiwu: {
      top: PALETTES.shiwu.whiteLight,
      outer: PALETTES.shiwu.navyMid,
      outerDark: PALETTES.shiwu.navyDark,
      trim: PALETTES.shiwu.oatmealMid,
      bottom: PALETTES.shiwu.charcoal,
      bottomDark: PALETTES.shiwu.charcoalDark,
      garment: 'academy_cloak',
      backHair: 'short',
      shoes: PALETTES.shiwu.charcoal,
    },
  },

  // 2026.05 合肥 & 默认主定妆：【100% 还原 svg.html 招牌造型】
  // 辣条：淡紫奶油云朵针织开衫 + 白色内搭 + 奶油黄百褶裙 + 白色罗纹袜 + 紫粉尾小白鞋
  // 十五：白色圆领T恤 + 燕麦色拼接雾霾蓝翻领外套 + 卡其长裤 + 小白鞋
  early_summer: {
    labelKey: 's11_hefeiKite',
    latiao: {
      top: PALETTES.latiao.creamWhite,
      outer: PALETTES.latiao.lilacMid,
      outerLight: PALETTES.latiao.lilacLight,
      outerDark: PALETTES.latiao.lilacDark,
      ribColor: PALETTES.latiao.lilacRib,
      cloudPatch: PALETTES.latiao.cloudCream,
      bottom: PALETTES.latiao.butterMid,
      bottomLight: PALETTES.latiao.butterLight,
      bottomDark: PALETTES.latiao.butterDark,
      pleatColor: PALETTES.latiao.butterPleat,
      heelTab: PALETTES.latiao.lilacHeel,
      garment: 'svg_cardigan_skirt',
      socks: true,
      shoes: PALETTES.latiao.creamWhite,
    },
    shiwu: {
      top: PALETTES.shiwu.whiteLight,
      outer: PALETTES.shiwu.oatmealMid,
      outerLight: PALETTES.shiwu.oatmealLight,
      outerDark: PALETTES.shiwu.oatmealDark,
      collar: PALETTES.shiwu.collarBlueMid,
      collarLight: PALETTES.shiwu.collarBlueLight,
      collarDark: PALETTES.shiwu.collarBlueDark,
      bottom: PALETTES.shiwu.chinosMid,
      bottomLight: PALETTES.shiwu.chinosLight,
      bottomDark: PALETTES.shiwu.chinosDark,
      garment: 'svg_overshirt',
      backHair: 'short',
      shoes: PALETTES.shiwu.whiteMid,
    },
  },

  // 2026.07 苏州高空酒店室内：柔软居家休闲服
  cozy_indoor: {
    labelKey: 's13_suzhouTyphoon',
    latiao: {
      top: PALETTES.latiao.creamWhite,
      topDark: PALETTES.latiao.whiteShadow,
      trim: PALETTES.latiao.dustyRose,
      bottom: PALETTES.latiao.dustyRose,
      bottomDark: PALETTES.latiao.dustyRoseDark,
      garment: 'loungewear',
      socks: true,
      shoes: PALETTES.latiao.creamWhite,
    },
    shiwu: {
      top: PALETTES.shiwu.oatmealMid,
      topDark: PALETTES.shiwu.oatmealDark,
      trim: PALETTES.shiwu.collarBlueLight,
      bottom: PALETTES.shiwu.lightGrey,
      bottomDark: PALETTES.shiwu.lightGreyDark,
      garment: 'loungewear',
      backHair: 'short',
      shoes: PALETTES.shiwu.oatmealMid,
    },
  },

  // 2026.09 澳门：夏末轻薄利落穿搭（复古黑优雅长裙 / 燕麦雾霾蓝领外套 + 藏青长裤）
  late_summer: {
    labelKey: 's14_macauBridge',
    latiao: {
      top: PALETTES.latiao.vintageBlack,
      topDark: '#1A1820',
      collar: PALETTES.latiao.creamWhite,
      bottom: PALETTES.latiao.vintageBlack,
      bottomDark: '#1A1820',
      pleatColor: '#1E1C24',
      heelTab: PALETTES.latiao.dustyRose,
      garment: 'summer_dress',
      socks: true,
      shoes: PALETTES.latiao.creamWhite,
    },
    shiwu: {
      top: PALETTES.shiwu.whiteLight,
      outer: PALETTES.shiwu.oatmealMid,
      outerLight: PALETTES.shiwu.oatmealLight,
      outerDark: PALETTES.shiwu.oatmealDark,
      collar: PALETTES.shiwu.collarBlueMid,
      collarLight: PALETTES.shiwu.collarBlueLight,
      bottom: PALETTES.shiwu.navyMid,
      bottomDark: PALETTES.shiwu.navyDark,
      garment: 'svg_overshirt',
      backHair: 'short',
      shoes: PALETTES.shiwu.whiteMid,
    },
  },

  // 2026.10 香港：秋日晴空童话明媚轻薄装（淡紫云朵/雾霾蓝裙装 + 燕麦蓝领卡其裤）
  late_summer_hk: {
    labelKey: 's15_hkCastle',
    latiao: {
      top: PALETTES.latiao.creamWhite,
      outer: PALETTES.latiao.lilacMid,
      outerLight: PALETTES.latiao.lilacLight,
      outerDark: PALETTES.latiao.lilacDark,
      ribColor: PALETTES.latiao.lilacRib,
      cloudPatch: PALETTES.latiao.cloudCream,
      bottom: PALETTES.latiao.mistyBlue,
      bottomLight: '#B1CDE2',
      bottomDark: PALETTES.latiao.mistyBlueDark,
      pleatColor: '#7FA1BD',
      heelTab: PALETTES.latiao.lilacHeel,
      garment: 'svg_cardigan_skirt',
      socks: true,
      shoes: PALETTES.latiao.creamWhite,
    },
    shiwu: {
      top: PALETTES.shiwu.whiteLight,
      outer: PALETTES.shiwu.oatmealLight,
      outerDark: PALETTES.shiwu.oatmealDark,
      collar: PALETTES.shiwu.collarBlueMid,
      collarLight: PALETTES.shiwu.collarBlueLight,
      bottom: PALETTES.shiwu.chinosMid,
      bottomDark: PALETTES.shiwu.chinosDark,
      garment: 'short_overshirt',
      backHair: 'short',
      shoes: PALETTES.shiwu.whiteMid,
    },
  },

  // 2022.07 / 2024.03 / 2026.08 深圳蛇口：海滨夏末清透装
  late_summer_shekou: {
    labelKey: 's16_shekou2026',
    latiao: {
      top: PALETTES.latiao.creamWhite,
      topDark: PALETTES.latiao.whiteShadow,
      bottom: PALETTES.latiao.butterMid,
      bottomDark: PALETTES.latiao.butterDark,
      pleatColor: PALETTES.latiao.butterPleat,
      heelTab: PALETTES.latiao.lilacHeel,
      garment: 'summer_pleated_skirt',
      socks: true,
      shoes: PALETTES.latiao.creamWhite,
    },
    shiwu: {
      top: PALETTES.shiwu.whiteLight,
      outer: PALETTES.shiwu.oatmealLight,
      outerDark: PALETTES.shiwu.oatmealDark,
      collar: PALETTES.shiwu.collarBlueMid,
      collarLight: PALETTES.shiwu.collarBlueLight,
      bottom: PALETTES.shiwu.chinosMid,
      bottomDark: PALETTES.shiwu.chinosDark,
      garment: 'svg_overshirt',
      backHair: 'short',
      shoes: PALETTES.shiwu.whiteMid,
    },
  },

  // 2023.08 悉尼（南半球冬日）：长款毛呢大衣与温暖羊绒围巾（严禁夏装）
  sydney_winter: {
    labelKey: 's17_sydney2023',
    latiao: {
      top: PALETTES.latiao.creamWhite,
      outer: PALETTES.latiao.warmCamel,
      outerDark: PALETTES.latiao.warmCamelDark,
      scarf: PALETTES.latiao.creamWhite,
      bottom: PALETTES.latiao.vintageBlack,
      bottomDark: '#1C1A20',
      garment: 'winter_coat',
      socks: false,
      shoes: '#47342A',
    },
    shiwu: {
      top: PALETTES.shiwu.oatmealLight,
      outer: PALETTES.shiwu.navyMid,
      outerDark: PALETTES.shiwu.navyDark,
      scarf: PALETTES.shiwu.oatmealMid,
      bottom: PALETTES.shiwu.charcoal,
      bottomDark: PALETTES.shiwu.charcoalDark,
      garment: 'winter_coat',
      backHair: 'long',
      shoes: '#3B2D26',
    },
  },
};

export function getWardrobe(season = 'early_summer') {
  return WARDROBES[season] || WARDROBES.early_summer;
}
