/**
 * 全片 4 轮画质精修专项审核接触表工具 (`tools/polish-review-sheet.js`)
 * 用法：
 *   node tools/polish-review-sheet.js --pass 2   # Scenes 05–08
 *   node tools/polish-review-sheet.js --pass 3   # Scenes 09–12
 *   node tools/polish-review-sheet.js --pass 4   # Scenes 13–17
 */

import fs from 'node:fs';
import path from 'node:path';
import { barToTime } from '../src/beat/timeline.js';
import { buildBundles, ROOT } from './build.js';
import { launchHeadlessBrowser, openLocalPage } from './headless.js';

const PASS_SPECS = {
  2: {
    title: '全片画质精修 · 第 2 轮接触表（Scenes 05–08：八広四季、杭州双幕、北京中轴线）',
    subtitle: '重点核验：八広夕阳晴空塔+四联屏风 | 植物园玻璃温室绣球锦鲤+海棠漏窗月洞门 | 楼外楼丝绸宫灯茶壶+雷峰塔雨雾西湖 | 首都T3+太和殿角楼+天坛祈年殿+天安门大剧院',
    outSheet: 'polish-p2-sheet.jpg',
    beats: [
      { bar: 20.15, label: '05-A · 八広（やひろ）黄昏高架站台、下町夕阳与远景晴空塔', hiRes: 'polish-p2-s05-yahiro.png' },
      { bar: 21.45, label: '05-B · 压纹通勤电车横扫拉出四联屏风《四季风物图》' },
      { bar: 22.15, label: '05-C · 秋枫冬雪春樱夏荷四联水彩屏风与翻页台历', hiRes: 'polish-p2-s05-seasons.png' },

      { bar: 23.65, label: '06-A · 杭州植物园水杉林、铁艺玻璃温室、绣球花与锦鲤荷塘', hiRes: 'polish-p2-s06-botanical.png' },
      { bar: 24.75, label: '06-B · 林荫丁达尔光束漫步与植物园温室穹顶全景' },
      { bar: 25.68, label: '06-C · 粉墙黛瓦海棠漏窗【月洞门】映出西湖与临湖木楼' },

      { bar: 27.15, label: '07-A · 楼外楼楠木雕花窗、丝绸宫灯、西湖醋鱼与青花龙井壶', hiRes: 'polish-p2-s07-louwailou.png' },
      { bar: 28.95, label: '07-B · 骤雨凝珠越窗推入烟雨西湖水墨长卷' },
      { bar: 30.35, label: '07-C · 五层雷峰塔、断桥御碑亭、斗笠乌篷船与轩窗赏雨剪影', hiRes: 'polish-p2-s07-westlake.png' },

      { bar: 31.55, label: '08-A · 【首都机场】T3 红金龙鳞天窗穹顶与窗外客机尾翼' },
      { bar: 33.05, label: '08-B · 景山万春亭、太和殿须弥座、两侧角楼与双侧春桃枝', hiRes: 'polish-p2-s08-forbiddencity.png' },
      { bar: 34.48, label: '08-C · 晚霞古柏【天坛祈年殿】与汉白玉丹陛桥大道', hiRes: 'polish-p2-s08-temple.png' },
    ],
    extraHiRes: [
      { bar: 35.55, file: 'polish-p2-s08-tiananmen-ncpa.png' },
    ],
  },
  3: {
    title: '全片画质精修 · 第 3 轮接触表（Scenes 09–12：京味胡同铜锅、魔法大兴、合肥风筝与红石咀初吻）',
    subtitle: '重点核验：颐和园十七孔桥白塔胡同 | 锤纹黄铜炭火铜锅涮肉(0烤鸭)与双奥夜色 | 哥特魔法城堡+大兴凤凰穹顶 | 合肥站天鹅湖骆岗风筝 | 巢湖红石咀油画日落初吻与合肥南站',
    outSheet: 'polish-p3-sheet.jpg',
    beats: [
      { bar: 37.0, label: '09-A · 颐和园佛香阁、十七孔桥、北海白塔与什刹海胡同', hiRes: 'polish-p3-s09-hutong.png' },
      { bar: 39.0, label: '09-B · 老北京胡同雅座黄铜炭火【铜锅涮肉】与手切羊肉', hiRes: 'polish-p3-s09-hotpot.png' },
      { bar: 40.55, label: '09-C · 白雾化夜空亮起织网【鸟巢】与晶泡【水立方】' },

      { bar: 42.15, label: '10-A · 奇幻哥特尖顶石堡、魔杖星火与过山车轨道', hiRes: 'polish-p3-s10-magic.png' },
      { bar: 43.75, label: '10-B · 【大兴机场】凤凰展翅蜂巢流金穹顶温暖送别', hiRes: 'polish-p3-s10-daxing.png' },
      { bar: 44.7, label: '10-C · 幕墙暖阳柔和过渡切入五月合肥' },

      { bar: 45.9, label: '11-A · 【合肥站】晴空站前广场重逢接过行李箱' },
      { bar: 47.7, label: '11-B · 合肥天鹅湖水岸花坛与无标现代都市天际线' },
      { bar: 48.75, label: '11-C · 骆岗公园野花草坪迎风奔跑放飞手绘纸鸢', hiRes: 'polish-p3-s11-kite.png' },

      { bar: 51.1, label: '12-A · 巢湖红石咀赤红砂岩礁石群与橘子海碎金落日' },
      { bar: 53.0, label: '12-B · 厚涂油画落日余晖与金色光尘环绕的温柔初吻', hiRes: 'polish-p3-s12-kiss.png' },
      { bar: 55.1, label: '12-C · 【合肥南站】暖灯高铁站台甜蜜笃定挥别', hiRes: 'polish-p3-s12-hefeisouth.png' },
    ],
    extraHiRes: [],
  },
  4: {
    title: '全片画质精修 · 第 4 轮接触表（Scenes 13–17：苏州台风、澳门港珠澳、香港城堡、蛇口终幕、悉尼冬日彩蛋）',
    subtitle: '重点核验：苏州套房落地窗台风三景 | 大三巴新葡京+藻井黄金树+港珠澳大桥 | 香港维港与马卡龙童话城堡 | 蛇口海上世界纯白大阶梯+望海翼相拥 | 悉尼大学砂岩拱廊冬日枯枝(0蓝花楹)',
    outSheet: 'polish-p4-sheet.jpg',
    beats: [
      { bar: 57.1, label: '13-A · 苏州高空暖灯套房落地窗狂风骤雨与虎丘斜塔', hiRes: 'polish-p4-s13-suzhou.png' },
      { bar: 58.6, label: '13-B · 台风窗外水墨流动平江路水巷白墙黛瓦与东方之门' },
      { bar: 61.55, label: '14-A · 澳门五层浮雕大三巴牌坊与老街尽头新葡京金色莲花塔', hiRes: 'polish-p4-s14-macau.png' },

      { bar: 62.65, label: '14-B · 华美藻井穹顶与千叶鎏金【黄金树】漫天金箔', hiRes: 'polish-p4-s14-goldtree.png' },
      { bar: 64.0, label: '14-C · 跨海巴士车窗掠过【港珠澳大桥】中国结与海豚桥塔', hiRes: 'polish-p4-s14-hzmb.png' },
      { bar: 67.1, label: '15-B · 香港马卡龙粉蓝金多尖塔童话城堡花园礼花', hiRes: 'polish-p4-s15-hkcastle.png' },

      { bar: 71.1, label: '16-A · 2022.07 深圳海上世界文化艺术中心临海纯白大阶梯' },
      { bar: 73.1, label: '16-B · 2024.03 跨时空琥珀残影同级台阶重叠与金色命运微光' },
      { bar: 77.2, label: '16-C · 2026.08 望海翼全景落地窗前相拥与深圳湾蓝调夜景', hiRes: 'polish-p4-s16-embrace.png' },

      { bar: 79.1, label: '16-D · 深圳湾漫天星尘勾勒终极生日祝福画框' },
      { bar: 83.0, label: '17-B · 2023.08 悉尼大学哥特砂岩拱廊与冬日枯枝(0蓝花楹)擦肩', hiRes: 'polish-p4-s17-sydney.png' },
      { bar: 86.2, label: '17-C · 终极彩蛋落版“幸好后来，你发来了那条去东京的消息。”' },
    ],
    extraHiRes: [
      { bar: 65.55, file: 'polish-p4-s15-victoria.png' },
      { bar: 74.9, file: 'polish-p4-s16-longtake.png' },
    ],
  },
};

const passIdx = process.argv.indexOf('--pass');
const passNum = passIdx >= 0 ? Number(process.argv[passIdx + 1]) : 2;
const spec = PASS_SPECS[passNum];
if (!spec) throw new Error(`未知轮次 --pass ${passNum}，支持 2, 3, 4`);

await buildBundles();

const reviewDir = path.join(ROOT, 'out/review');
fs.mkdirSync(reviewDir, { recursive: true });

const browser = await launchHeadlessBrowser();
try {
  const page = await openLocalPage(browser, 'index.html', '__playerReady');

  for (const ex of spec.extraHiRes) {
    const t = barToTime(ex.bar);
    const pngUrl = await page.evaluate((tv) => {
      window.__renderAt(tv);
      return document.getElementById('film-canvas').toDataURL('image/png');
    }, t);
    fs.writeFileSync(path.join(reviewDir, ex.file), Buffer.from(pngUrl.split(',')[1], 'base64'));
    console.log(`[polish-p${passNum}] ✓ 导出 1080p 专项帧: out/review/${ex.file}`);
  }

  const tiles = [];
  for (const item of spec.beats) {
    const t = barToTime(item.bar);
    const pngUrl = await page.evaluate((tv) => {
      window.__renderAt(tv);
      return document.getElementById('film-canvas').toDataURL('image/png');
    }, t);

    if (item.hiRes) {
      fs.writeFileSync(path.join(reviewDir, item.hiRes), Buffer.from(pngUrl.split(',')[1], 'base64'));
      console.log(`[polish-p${passNum}] ✓ 导出 1080p 原生帧: out/review/${item.hiRes}`);
    }
    tiles.push({ bar: item.bar, label: item.label, dataUrl: pngUrl });
  }

  // 合成 3 列 x 4 行高清分镜审阅接触表
  const boardJpg = await page.evaluate(async ({ items, title, subtitle }) => {
    const cols = 3;
    const rows = Math.ceil(items.length / cols);
    const tileW = 880;
    const tileH = 495;
    const padX = 48;
    const padY = 76;
    const headerH = 118;

    const board = document.createElement('canvas');
    board.width = padX + cols * (tileW + padX);
    board.height = headerH + rows * (tileH + padY) + 32;
    const g = board.getContext('2d');

    g.fillStyle = '#11151d';
    g.fillRect(0, 0, board.width, board.height);

    g.fillStyle = '#f6ebd7';
    g.font = '700 34px "Noto Serif SC", serif';
    g.fillText(title, padX, 60);

    g.fillStyle = '#a8b5c6';
    g.font = '400 16px "Noto Serif SC", monospace';
    g.fillText(subtitle, padX, 96);

    for (let i = 0; i < items.length; i++) {
      const it = items[i];
      const c = i % cols;
      const r = Math.floor(i / cols);
      const x = padX + c * (tileW + padX);
      const y = headerH + 16 + r * (tileH + padY);

      const img = new Image();
      img.src = it.dataUrl;
      await new Promise((res) => { img.onload = res; });

      g.strokeStyle = 'rgba(235, 206, 156, 0.34)';
      g.lineWidth = 2;
      g.strokeRect(x - 1, y - 1, tileW + 2, tileH + 2);
      g.drawImage(img, x, y, tileW, tileH);

      g.fillStyle = '#f2e5cf';
      g.font = '700 18.5px "Noto Serif SC", serif';
      g.fillText(it.label, x, y + tileH + 27);

      g.fillStyle = '#e5ba73';
      g.font = '400 14.5px "JetBrains Mono", monospace';
      g.fillText(`Bar ${it.bar.toFixed(2)}  (${(it.bar * 2).toFixed(2)}s)`, x, y + tileH + 50);
    }
    return board.toDataURL('image/jpeg', 0.93);
  }, { items: tiles, title: spec.title, subtitle: spec.subtitle });

  const outPath = path.join(reviewDir, spec.outSheet);
  fs.writeFileSync(outPath, Buffer.from(boardJpg.split(',')[1], 'base64'));
  console.log(`[polish-p${passNum}] ✓ 12 格高清接触表已生成: out/review/${spec.outSheet}`);
} finally {
  await browser.close();
}
