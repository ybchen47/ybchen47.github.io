/**
 * 全片 19 幕独立场景注册表 (`src/scenes/index.js`)
 * 每幕严格暴露 `initScene()` 离屏静态烘焙方法与纯函数 `renderAt(ctx, clock, layers, subtitles)`。
 */

import * as s00 from './scene00_invite.js';
import * as s01 from './scene01_shinkansen.js';
import * as s02 from './scene02_shibuya.js';
import * as s03 from './scene03_sumida.js';
import * as s04 from './scene04_disneysea.js';
import * as s05 from './scene05_yahiro.js';
import * as s06 from './scene06_botanical.js';
import * as s07 from './scene07_westlake.js';
import * as s08 from './scene08_centralAxis.js';
import * as s09 from './scene09_hutongHotpot.js';
import * as s10 from './scene10_magicDaxing.js';
import * as s11 from './scene11_hefeiKite.js';
import * as s12 from './scene12_chaohuKiss.js';
import * as s12b from './scene12b_jiangnanMap.js';
import * as s13 from './scene13_suzhouTyphoon.js';
import * as s14 from './scene14_macauBridge.js';
import * as s15 from './scene15_hkCastle.js';
import * as s16 from './scene16_shekou.js';
import * as s17 from './scene17_sydney.js';

export const SCENE_MODULES = [
  s00,
  s01,
  s02,
  s03,
  s04,
  s05,
  s06,
  s07,
  s08,
  s09,
  s10,
  s11,
  s12,
  s12b,
  s13,
  s14,
  s15,
  s16,
  s17,
];
