/**
 * 阶段 3 分批（Batch 1 / 2 / 3）多节点高清接触表与核心地标核验工具 (`tools/stage3-batch-sheet.js`)
 *
 * 用法：
 *   node tools/stage3-batch-sheet.js --batch 1   # 审阅第 1 批（00~04 开场与东京上篇 5 幕，15 格接触表）
 *   node tools/stage3-batch-sheet.js --batch 2   # 审阅第 2 批（05, 06, 08, 09, 10 东京下+江南+北京 5 幕）
 *   node tools/stage3-batch-sheet.js --batch 3   # 审阅第 3 批（11, 13, 14, 15, 17 合肥+苏港澳+悉尼彩蛋 5 幕）
 */

import fs from 'node:fs';
import path from 'node:path';
import { barToTime } from '../src/beat/timeline.js';
import { buildBundles, ROOT } from './build.js';
import { launchHeadlessBrowser, openLocalPage } from './headless.js';

const BATCH_SPECS = {
  1: {
    title: '阶段 3 · 第一批接触表（开场 + 东京上篇：Scenes 00–04）',
    subtitle: '重点核验：0商标聊天屏变车窗 | 新大阪/名古屋/ひかり/東京站牌与富士山 | 涩谷无Logo霓虹自拍 | 晴空塔+东京塔双塔同框镜面水影 | 地中海港口火山蒸汽船0版权IP',
    outSheet: 'stage3-batch1-sheet.jpg',
    extraHiRes: [
      { bar: 7.45, file: 'stage3-b1-s01-tokyo-station.png' },
    ],
    beats: [
      { bar: 0.72, label: '00-A · 十五握持手机，辣条发来东京邀约气泡' },
      { bar: 2.15, label: '00-B · 秒回出发！绽放八角星芒与折纸飞机航迹', hiRes: 'stage3-b1-s00-invite.png' },
      { bar: 3.55, label: '00-C · 塔形涂鸦延展为高速铁轨，手机框放大化车窗' },

      { bar: 4.45, label: '01-A · HIKARI/ひかり驶离【新大阪】，辣条靠窗独坐' },
      { bar: 5.52, label: '01-B · 停靠【名古屋】，十五背双肩包上车惊喜重逢' },
      { bar: 6.42, label: '01-C · 车窗流动覆雪富士山与盛夏积云，靠窗合影', hiRes: 'stage3-b1-s01-fuji.png' },

      { bar: 8.48, label: '02-A · 涩谷多向斜交斑马线绿灯与无Logo波普霓虹' },
      { bar: 9.58, label: '02-B · 镜头环绕微倾，复古微单自拍取景框定格', hiRes: 'stage3-b1-s02-shibuya.png' },
      { bar: 10.12, label: '02-C · 微湿柏油夜街彩色霓虹倒影与轻快穿行' },

      { bar: 11.48, label: '03-A · 隅田川屋形船摇曳，东京铁塔+晴空塔双塔同框' },
      { bar: 12.68, label: '03-B · 强拍巨型花火双塔间炸裂与水面彩色镜面倒影', hiRes: 'stage3-b1-s03-sumida.png' },
      { bar: 14.32, label: '03-C · 垂落金粉花火在河面连成发光星光航道' },

      { bar: 15.48, label: '04-A · 暖黄海港串灯、威尼斯钟楼、火山与复古蒸汽船' },
      { bar: 16.82, label: '04-B · 原创星月发箍欢跳、彩光音乐喷泉与海港烟火', hiRes: 'stage3-b1-s04-harbor.png' },
      { bar: 18.45, label: '04-C · 海港灯火柔化融解为黄昏暖橘光晕衔接八広' },
    ],
  },
  2: {
    title: '阶段 3 · 第二批接触表（八広四季 + 杭州植物园 + 古今北京：Scenes 05, 06, 08, 09, 10）',
    subtitle: '重点核验：八広/やひろ站牌与电车横扫四季台历 | 水杉丁达尔光与月洞门 | 首都机场+故宫景山天坛大剧院 | 颐和园白塔+黄铜炭火铜锅涮肉(0烤鸭)与双奥 | 魔法披风与大兴凤凰穹顶',
    outSheet: 'stage3-batch2-sheet.jpg',
    extraHiRes: [],
    beats: [
      { bar: 20.2, label: '05-A · 八広（やひろ）黄昏高架站台微笑挥别', hiRes: 'stage3-b2-s05-yahiro.png' },
      { bar: 21.42, label: '05-B · 通勤电车横扫匹配剪辑拉出四季流转拼贴' },
      { bar: 21.85, label: '05-C · 翻页台历画框“一年后……”与夏绿衔接江南' },

      { bar: 23.6, label: '06-A · 杭州植物园水杉浓荫丁达尔光束与睡莲荷塘', hiRes: 'stage3-b2-s06-botanical.png' },
      { bar: 24.7, label: '06-B · 林荫石径并肩漫步与远景清透玻璃温室拱顶' },
      { bar: 25.65, label: '06-C · 推过古典青砖圆月洞门视窗映出西湖水波' },

      { bar: 31.55, label: '08-A · 【首都机场】到达大厅接机并肩走出' },
      { bar: 33.1, label: '08-B · 故宫朱红宫墙与景山春桃俯瞰紫禁城琉璃金顶', hiRes: 'stage3-b2-s08-beijing.png' },
      { bar: 34.8, label: '08-C · 三重蓝瓦金顶天坛祈年殿与大剧院水上银穹' },

      { bar: 37.0, label: '09-A · 颐和园佛香阁、北海白塔与什刹海胡同灰瓦' },
      { bar: 39.0, label: '09-B · 温馨圆桌黄铜炭火【铜锅涮肉】羊肉麻酱白雾', hiRes: 'stage3-b2-s09-hotpot.png' },
      { bar: 40.55, label: '09-C · 白雾升腾化夜云，亮起鸟巢红钢网与水立方蓝泡' },

      { bar: 42.1, label: '10-A · 原创学院披风在尖顶石堡前挥杖星火与过山车' },
      { bar: 43.7, label: '10-B · 【大兴机场】凤凰展翅放射状流金穹顶温暖送机', hiRes: 'stage3-b2-s10-daxing.png' },
      { bar: 44.7, label: '10-C · 巨型幕墙折射初夏暖阳无缝切入五月合肥' },
    ],
  },
  3: {
    title: '阶段 3 · 第三批接触表（合肥风筝 + 苏港澳 + 悉尼冬日彩蛋：Scenes 11, 13, 14, 15, 17）',
    subtitle: '重点核验：合肥站+天鹅湖天际线(0商标)+骆岗风筝(0图书馆) | 苏州台风全景落地窗水墨三景 | 大三巴新葡京莲花塔+黄金树金箔+港珠澳大桥车窗 | 香港马卡龙城堡 | 悉尼冬日枯枝(0蓝花楹)擦肩',
    outSheet: 'stage3-batch3-sheet.jpg',
    extraHiRes: [
      { bar: 64.0, file: 'stage3-b3-s14-hzmb.png' },
    ],
    beats: [
      { bar: 45.9, label: '11-A · 【合肥站】广场十五迎上接过辣条行李箱' },
      { bar: 47.7, label: '11-B · 天鹅湖现代都市天际线水岸漫步（0商业Logo）' },
      { bar: 48.7, label: '11-C · 骆岗公园大草坪迎风奔跑放飞彩色纸鸢', hiRes: 'stage3-b3-s11-kite.png' },

      { bar: 56.7, label: '13-A · 苏州酒店全景落地窗狂风暴雨 vs 暖灯裹被捧热饮' },
      { bar: 58.5, label: '13-B · 落地窗外水墨流动虎丘斜塔、平江飞檐与东方之门', hiRes: 'stage3-b3-s13-suzhou.png' },
      { bar: 60.55, label: '13-C · 台风渐歇乌云裂开金光铺满整面落地窗' },

      { bar: 61.55, label: '14-A · 澳门大三巴石雕立面与老街尽头新葡京金色莲花塔' },
      { bar: 62.65, label: '14-B · 藻井穹顶天光倾泻、黄金树升起舒展与漫天金箔', hiRes: 'stage3-b3-s14-goldtree.png' },
      { bar: 64.0, label: '14-C · 跨海巴士宽幅车窗掠过港珠澳大桥中国结与海豚塔' },

      { bar: 65.55, label: '15-A · 湛蓝维港绿白渡轮剪影与五彩气球牵手漫步' },
      { bar: 67.1, label: '15-B · 香港马卡龙粉蓝金多尖塔梦幻城堡广场转圈礼花', hiRes: 'stage3-b3-s15-hkcastle.png' },
      { bar: 68.55, label: '15-C · 灿烂笑颜温柔渐暗留白，准备开启蛇口回溯' },

      { bar: 80.5, label: '17-A · 黑屏复古倒带提示语引出 2023.08 宿命剧透' },
      { bar: 83.0, label: '17-B · 悉尼大学砂岩拱廊与冬日枯枝、大衣看手机擦肩微光', hiRes: 'stage3-b3-s17-sydney.png' },
      { bar: 86.2, label: '17-C · 终极彩蛋落版文案与右下角“—— 十五”极小落款' },
    ],
  },
};

const batchArgIdx = process.argv.indexOf('--batch');
const batchNum = batchArgIdx >= 0 ? Number(process.argv[batchArgIdx + 1]) : 1;
const spec = BATCH_SPECS[batchNum];
if (!spec) {
  throw new Error(`未知批次 --batch ${batchNum}，支持 1, 2, 3`);
}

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
    console.log(`[batch-${batchNum}] ✓ 导出 1080p 专项核查帧: out/review/${ex.file}`);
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
      console.log(`[batch-${batchNum}] ✓ 导出 1080p 原生帧: out/review/${item.hiRes}`);
    }
    tiles.push({ bar: item.bar, label: item.label, dataUrl: pngUrl });
  }

  // 合成 3 列 x 5 行高清分镜审阅接触表 (2880 x 3040)
  const boardJpg = await page.evaluate(async ({ items, title, subtitle }) => {
    const cols = 3;
    const rows = 5;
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
  console.log(`[batch-${batchNum}] ✓ 15 格接触表已生成: out/review/${spec.outSheet}`);
} finally {
  await browser.close();
}
