/**
 * 《致辣条：穿过世界的每一扇窗》
 * 全片唯一文案、时间戳、站牌标识、聊天记录与生日祝福配置中心
 *
 * 【使用说明】
 * 1. 全片 18 幕（src/scenes/*.js）严禁硬编码任何展示文本，100% 实时读取本文件。
 * 2. 修改本文件保存后，刷新浏览器预览页即可即时看到排版效果；
 *    配合 `npm run render -- --scene <幕号>` 与 `npm run stitch` 可在数秒内更新成片。
 */

export const couple = {
  /** 女主名字（用于聊天备注、生日祝福等） */
  girlfriendName: '辣条',
  /** 男主名字（仅在聊天界面与片尾极小落款处自然使用，日常画面不刻意标名） */
  boyfriendName: '十五',
  /**
   * 生日年龄槽位：
   * - 保持 `null` 时，终幕显示："祝辣条生日快乐"
   * - 填入数字（如 `25`）时，自动切换为："祝辣条 25 岁生日快乐"
   */
  age: null,
};

/**
 * 开场（Bar 0–4｜2024.05）原创极简手机聊天界面文案
 * 可随时替换为更贴近日常口吻的真实聊天记录
 */
export const openingChat = {
  /** 顶部联系人显示名称（默认使用女主昵称） */
  get contactTitle() {
    return couple.girlfriendName;
  },
  /** 顶部极简状态小字（无任何商业软件商标） */
  statusText: 'ONLINE · 05.18',
  /** 正在输入提示文案 */
  typingIndicator: '正在输入…',
  /** 底部输入框占位微字 */
  inputHint: '发送消息',
  /** 消息气泡序列（bar 为相对于开场的小节时间点，0 ~ 4） */
  messages: [
    {
      sender: 'girl',
      time: '22:14',
      appearBar: 0.28,
      text: '要不要一起去东京玩？✈️🗼',
    },
    {
      sender: 'boy',
      time: '22:15',
      typingStartBar: 1.05,
      appearBar: 1.72,
      text: '好啊，随时出发！',
    },
  ],
};

/**
 * 全片交通节点显性标识牌文案
 * （遵循原则：仅车站/机场枢纽通过站牌、列车电子屏或航站楼导视牌自然呈现地名；
 *   故宫、天坛、晴空塔、西湖、红石咀、大三巴、黄金树、港珠澳大桥、海上世界等标志性地标绝不贴字）
 */
export const signage = {
  // 第 1 幕：新干线重逢与抵达东京
  shinkansenRomaji: 'HIKARI',
  shinkansenKana: 'ひかり',
  shinOsaka: '新大阪',
  shinOsakaRomaji: 'SHIN-OSAKA',
  nagoya: '名古屋',
  nagoyaRomaji: 'NAGOYA',
  tokyo: '東京',
  tokyoRomaji: 'TOKYO',

  // 第 5 幕：八広黄昏站台道别
  yahiroKanji: '八広',
  yahiroKana: 'やひろ',
  yahiroRomaji: 'YAHIRO',

  // 第 8 & 10 幕：北京双机场接送机
  capitalAirport: '首都机场',
  capitalAirportEn: 'ARRIVALS',
  daxingAirport: '大兴机场',
  daxingAirportEn: 'DEPARTURES',

  // 第 11 & 12 幕：合肥站接站与合肥南站送别
  hefeiStation: '合肥站',
  hefeiStationEn: 'HEFEI RAILWAY STATION',
  hefeiSouthStation: '合肥南站',
  hefeiSouthStationEn: 'HEFEI SOUTH',

  // 第 13 幕：江南手绘旅行地图（上海高铁至苏州 -> 自驾去杭州接辣条回苏州）
  shanghai: '上海',
  suzhou: '苏州',
  hangzhou: '杭州',

  // 第 17 幕：海上世界文化艺术中心入口实景镜面立牌
  seaWorldCenter: '海上世界文化艺术中心',
  seaWorldCenterEn: 'SEA WORLD CULTURE AND ARTS CENTER',
};

/**
 * 各幕画面角落极简电影感年月坐标
 */
export const timelineLabels = {
  s00_invite: '2024.05',
  s01_shinkansen: '2024.08',
  s02_shibuya: '2024.08',
  s03_sumida: '2024.08',
  s04_disneysea: '2024.08',
  s05_yahiro: '2024.08',
  s06_botanical: '2025.08',
  s07_westlake: '2025.08',
  s08_centralAxis: '2026.03',
  s09_hutongHotpot: '2026.03',
  s10_magicDaxing: '2026.03',
  s11_hefeiKite: '2026.05',
  s12_chaohuKiss: '2026.05',
  s12b_jiangnanMap: '2026.07',
  s13_suzhouTyphoon: '2026.07',
  s14_macauBridge: '2026.09',
  s15_hkCastle: '2026.10',
  s16_shekou2022: '2022.07',
  s16_shekou2024: '2024.03',
  s16_shekou2026: '2026.08',
  s17_sydney2023: '2023.08',
};

/**
 * 叙事过渡字幕、终幕生日祝福与片尾彩蛋文案
 */
export const captions = {
  /** 第 5 幕四季流转提示小字 */
  oneYearLater: '一年后……',

  /** 第 5 幕转场：辣条发给十五的杭州邀约对话气泡（无手机框，漂浮于四季长卷之上） */
  hangzhouInvite: '你来杭州，我请你吃西湖醋鱼！',

  /** 第 16 幕开端（Bar 69–70）非线性过渡黑屏文案 */
  shekouTransition: '但其实，我们的故事，比东京更早开始……',

  /** 第 16 幕望海翼落地窗海天线逐行叙事字幕（Bar 78–79） */
  shekouNarrativeLines: [
    '2022年7月，你曾独自站在这座阶梯',
    '2024年3月，我也曾走过同样的台阶',
    '幸好兜兜转转，所有的擦肩，最终都指向了此刻的相拥。',
  ],

  /** 生日纪念日期（典雅鎏金星芒眉标，展示于“祝辣条生日快乐”正上方；留空则自动隐藏） */
  birthdayDate: '2026年12月14日',

  /** 生日主祝福语模板（由 getBirthdayHeadline() 自动根据 couple.age 生成） */
  birthdayTemplateNoAge: '祝{name}生日快乐',
  birthdayTemplateWithAge: '祝{name} {age} 岁生日快乐',

  /** 生日祝福副标题诺言 */
  birthdayPromise: '过去错过的风景，以后我们一起重走；未来的每一站，我都与你并肩。',

  /**
   * 可选专属情话槽位：
   * - 默认为空字符串 `""` 时，不占用任何排版空间；
   * - 填入文字后，将在生日诺言下方自动以柔和金粉衬线体居中优雅排布。
   */
  extraLoveNote: '',

  /** 第 17 幕片尾彩蛋（Bar 80–81）倒带提示字幕 */
  postCreditsIntro: 'PS：其实在去东京之前，命运早就给过一次剧透……',

  /** 第 17 幕终极彩蛋落版主文案（Bar 85–87） */
  postCreditsEnding: '幸好后来，你发来了那条去东京的消息。',

  /** 右下角极小落款前缀 */
  signaturePrefix: '—— ',

  /**
   * 网页交互祝福轻浮语（点击底部 ♥ 按钮或按 H 键时，伴随水彩爱心与星尘温柔浮现；
   * 仅作用于网页互动叠层，绝不进入视频成片画布）
   */
  interactiveWhispers: [
    '穿过世界的每一扇窗，都有你在身旁',
    '从悉尼的冬风，到蛇口的晚风',
    '所有擦肩，最终都指向此刻的相拥',
    '未来的每一站，我都与你并肩',
    '幸好后来，你发来了那条去东京的消息',
  ],
};

/**
 * 动态计算终幕生日主祝福语
 */
export function getBirthdayHeadline() {
  const name = couple.girlfriendName || '辣条';
  if (couple.age !== null && couple.age !== undefined && String(couple.age).trim() !== '') {
    return captions.birthdayTemplateWithAge
      .replace('{name}', name)
      .replace('{age}', String(couple.age).trim());
  }
  return captions.birthdayTemplateNoAge.replace('{name}', name);
}

/**
 * 动态计算片尾彩蛋落款
 */
export function getSignatureText() {
  return `${captions.signaturePrefix}${couple.boyfriendName || '十五'}`;
}

/**
 * 预览器 UI 章节与分幕标题元数据（仅供播放器底部导航与接触表检视使用，不污染正片画面）
 */
export const uiCatalog = {
  projectTitle: '致辣条：穿过世界的每一扇窗',
  projectSubtitle: '90 小节 · 3 分 00 秒 · 19 幕非线性旅行纪实',
  chapters: [
    { id: 1, title: '第一章 · 心动起点', startBar: 0, endBar: 4 },
    { id: 2, title: '第二章 · 东京初行', startBar: 4, endBar: 23 },
    { id: 3, title: '第三章 · 江南重逢', startBar: 23, endBar: 31 },
    { id: 4, title: '第四章 · 古今北京', startBar: 31, endBar: 45 },
    { id: 5, title: '第五章 · 合肥定情', startBar: 45, endBar: 56 },
    { id: 6, title: '第六章 · 风雨晴空', startBar: 56, endBar: 72 },
    { id: 7, title: '第七章 · 时空交错', startBar: 72, endBar: 83 },
    { id: 8, title: '片尾彩蛋 · 悉尼擦肩', startBar: 83, endBar: 90 },
  ],
  scenes: [
    { index: 0, id: 's00_invite', chapter: 1, title: '序幕 · 萤屏传书，心动启程', windowMotif: '方寸手机屏幕' },
    { index: 1, id: 's01_shinkansen', chapter: 2, title: '第1幕 · 驰光铁道，初逢东京', windowMotif: '新干线流线车窗' },
    { index: 2, id: 's02_shibuya', chapter: 2, title: '第2幕 · 涩谷流霓，并肩人海', windowMotif: '都市霓虹取景框' },
    { index: 3, id: 's03_sumida', chapter: 2, title: '第3幕 · 隅田桥畔，双塔花火', windowMotif: '跨河大桥观景栏' },
    { index: 4, id: 's04_disneysea', chapter: 2, title: '第4幕 · 港湾星灯，奇幻良宵', windowMotif: '拱廊串灯视窗' },
    { index: 5, id: 's05_yahiro', chapter: 2, title: '第5幕 · 八広挥别，岁序流年', windowMotif: '电车车窗与台历框' },
    { index: 6, id: 's06_botanical', chapter: 3, title: '第6幕 · 杉林重逢，月门入画', windowMotif: '水杉林与中式月洞门' },
    { index: 7, id: 's07_westlake', chapter: 3, title: '第7幕 · 花窗听雨，烟墨西湖', windowMotif: '中式木雕花窗' },
    { index: 8, id: 's08_centralAxis', chapter: 4, title: '第8幕 · 红墙春色，中轴暮霞', windowMotif: '朱红宫门与飞檐画框' },
    { index: 9, id: 's09_hutongHotpot', chapter: 4, title: '第9幕 · 胡同烟火，双奥星夜', windowMotif: '胡同花窗与升腾白雾' },
    { index: 10, id: 's10_magicDaxing', chapter: 4, title: '第10幕 · 魔法星火，凤翼离别', windowMotif: '星火拱门与凤凰穹顶窗' },
    { index: 11, id: 's11_hefeiKite', chapter: 5, title: '第11幕 · 初夏奔赴，晴空纸鸢', windowMotif: '晴空风筝俯瞰视窗' },
    { index: 12, id: 's12_chaohuKiss', chapter: 5, title: '第12幕 · 巢湖橘海，落日初吻', windowMotif: '橘子海落日光晕画框' },
    { index: 13, id: 's12b_jiangnanMap', chapter: 6, title: '第13幕 · 江南图卷，跨城相迎', windowMotif: '手绘江南旅行地图' },
    { index: 14, id: 's13_suzhouTyphoon', chapter: 6, title: '第14幕 · 姑苏听风，暖窗避雨', windowMotif: '高空酒店全景落地窗' },
    { index: 15, id: 's14_macauBridge', chapter: 6, title: '第15幕 · 濠江流金，长桥跨海', windowMotif: '跨海巴士全景车窗' },
    { index: 16, id: 's15_hkCastle', chapter: 6, title: '第16幕 · 维港夜色，晴空童话', windowMotif: '维港星夜与童话画框' },
    { index: 17, id: 's16_shekou', chapter: 7, title: '第17幕 · 蛇口叠影，望海星辰', windowMotif: '望海翼全景落地窗' },
    { index: 18, id: 's17_sydney', chapter: 8, title: '彩蛋 · 悉尼冬风，宿命擦肩', windowMotif: '哥特拱廊缩回双手机屏' },
  ],
};
