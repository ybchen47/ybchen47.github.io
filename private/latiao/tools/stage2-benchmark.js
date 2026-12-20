/**
 * 阶段 2 三大高难度艺术标杆（第 07、12、16 幕）分镜接触表与帧率/显存压测工具 (`tools/stage2-benchmark.js`)
 *
 * 产出：
 * 1. `out/review/stage2-benchmarks-sheet.jpg`（3 行 x 4 列 = 12 关键帧高清分镜演进接触表）
 * 2. 6 张原生 1080p 关键高潮帧 PNG（`stage2-s07-a/b.png`, `stage2-s12-a/b.png`, `stage2-s16-a/b.png`）
 * 3. `out/review/stage2-perf-report.json`（实测 1920x1080 离屏预烘焙耗时、逐帧平均合成耗时、等效实时帧率与显存占用）
 */

import fs from 'node:fs';
import path from 'node:path';
import { barToTime } from '../src/beat/timeline.js';
import { buildBundles, ROOT } from './build.js';
import { launchHeadlessBrowser, openLocalPage } from './headless.js';

const BENCHMARK_BEATS = [
  // 第 07 幕：楼外楼醋鱼与雨雾西湖 (Bar 26–31)
  { scene: 7, bar: 26.8, label: '07-A · 楼外楼木雕花窗、醋鱼龙井袅袅热气', hiRes: 'stage2-s07-indoor.png' },
  { scene: 7, bar: 28.4, label: '07-B · 骤雨打窗凝珠、镜头开始越桌推向窗外' },
  { scene: 7, bar: 29.2, label: '07-C · 越窗穿格瞬间、断桥与雷峰塔水墨视差展开' },
  { scene: 7, bar: 30.2, label: '07-D · 宋代烟雨西湖全卷与右下暖灯轩窗依偎剪影', hiRes: 'stage2-s07-inkscroll.png' },

  // 第 12 幕：巢湖红石咀日落初吻与南站送别 (Bar 50–56)
  { scene: 12, bar: 50.9, label: '12-A · 红石咀赤红层状礁石与橘子海碎金波光' },
  { scene: 12, bar: 52.1, label: '12-B · 半拍慢放中近景逆光凝视（银框眼镜金边）' },
  { scene: 12, bar: 53.3, label: '12-C · 夕阳光轮画框中央第一次接吻定格与金尘眩光', hiRes: 'stage2-s12-kiss.png' },
  { scene: 12, bar: 55.1, label: '12-D · 暖光叠化至【合肥南站】候车厅甜蜜挥别', hiRes: 'stage2-s12-station.png' },

  // 第 16 幕：海上世界大阶梯与望海翼时空交错 (Bar 69–80)
  { scene: 16, bar: 71.9, label: '16-A · 2022.07 海上世界纯白几何阶梯她独自吹风' },
  { scene: 16, bar: 73.35, label: '16-B · 2024.03 琥珀双重曝光同阶重叠与命运涟漪', hiRes: 'stage2-s16-overlap.png' },
  { scene: 16, bar: 75.35, label: '16-C · 2.5D 升空后拉穿窗退入望海翼房间瞬间' },
  { scene: 16, bar: 79.1, label: '16-D · 2026.08 落地窗紧拥、双手机朝下与星空生日祝福', hiRes: 'stage2-s16-finale.png' },
];

await buildBundles();

const reviewDir = path.join(ROOT, 'out/review');
fs.mkdirSync(reviewDir, { recursive: true });

const browser = await launchHeadlessBrowser();
try {
  const page = await openLocalPage(browser, 'index.html', '__playerReady');

  // 1. 捕获 12 个关键分镜节点与 6 张原生 1080p 大图
  const tiles = [];
  for (const item of BENCHMARK_BEATS) {
    const t = barToTime(item.bar);
    const dataUrl = await page.evaluate((timeVal) => {
      window.__renderAt(timeVal);
      return document.getElementById('film-canvas').toDataURL('image/png');
    }, t);

    if (item.hiRes) {
      const outPng = path.join(reviewDir, item.hiRes);
      fs.writeFileSync(outPng, Buffer.from(dataUrl.split(',')[1], 'base64'));
      console.log(`[stage2] ✓ 导出 1080p 原生帧: out/review/${item.hiRes}`);
    }

    tiles.push({
      bar: item.bar,
      label: item.label,
      dataUrl,
    });
  }

  // 2. 排版 4 列 x 3 行高清演进接触表 (3520 x 1980)
  const boardJpg = await page.evaluate(async (items) => {
    const cols = 4;
    const rows = 3;
    const tileW = 800;
    const tileH = 450;
    const padX = 44;
    const padY = 74;
    const headerH = 114;

    const board = document.createElement('canvas');
    board.width = padX + cols * (tileW + padX);
    board.height = headerH + rows * (tileH + padY) + 32;
    const g = board.getContext('2d');

    g.fillStyle = '#11151d';
    g.fillRect(0, 0, board.width, board.height);

    g.fillStyle = '#f6ebd7';
    g.font = '700 34px "Noto Serif SC", serif';
    g.fillText('《致辣条：穿过世界的每一扇窗》 · 阶段 2 三大高难度艺术标杆分镜演进表 (Scenes 07 / 12 / 16)', padX, 62);

    g.fillStyle = '#a8b4c4';
    g.font = '400 17px "JetBrains Mono", monospace';
    g.fillText('Row 1: 雨雾西湖宣纸水墨越窗  |  Row 2: 巢湖红石咀厚涂橘子海逆光初吻  |  Row 3: 蛇口大阶梯双重曝光与 2.5D 穿窗长镜头', padX, 96);

    for (let i = 0; i < items.length; i++) {
      const it = items[i];
      const c = i % cols;
      const r = Math.floor(i / cols);
      const x = padX + c * (tileW + padX);
      const y = headerH + 16 + r * (tileH + padY);

      const img = new Image();
      img.src = it.dataUrl;
      await new Promise((res) => { img.onload = res; });

      g.strokeStyle = 'rgba(236, 206, 156, 0.35)';
      g.lineWidth = 2;
      g.strokeRect(x - 1, y - 1, tileW + 2, tileH + 2);
      g.drawImage(img, x, y, tileW, tileH);

      g.fillStyle = '#f2e5cf';
      g.font = '700 17.5px "Noto Serif SC", serif';
      g.fillText(it.label, x, y + tileH + 26);

      g.fillStyle = '#e5ba73';
      g.font = '400 14px "JetBrains Mono", monospace';
      g.fillText(`Bar ${it.bar.toFixed(2)}  (${(it.bar * 2).toFixed(2)}s)`, x, y + tileH + 49);
    }

    return board.toDataURL('image/jpeg', 0.93);
  }, tiles);

  const sheetPath = path.join(reviewDir, 'stage2-benchmarks-sheet.jpg');
  fs.writeFileSync(sheetPath, Buffer.from(boardJpg.split(',')[1], 'base64'));
  console.log('[stage2] ✓ 12 格分镜演进接触表已生成: out/review/stage2-benchmarks-sheet.jpg');

  // 3. 离屏缓存预烘焙耗时、逐帧合成耗时与显存稳定性实测（连续跑完 07、12、16 三幕全部 1320 帧）
  const perfReport = await page.evaluate(() => {
    const dir = window.__director;
    dir.cache.clearAll();

    const targets = [
      { sceneIndex: 7, name: 'Scene 07 · 雨雾西湖水墨推窗', startBar: 26, endBar: 31 },
      { sceneIndex: 12, name: 'Scene 12 · 红石咀橘子海初吻', startBar: 50, endBar: 56 },
      { sceneIndex: 16, name: 'Scene 16 · 蛇口双重曝光2.5D长镜头', startBar: 69, endBar: 80 },
    ];

    const results = [];
    for (const item of targets) {
      dir.cache.clearAll();
      const tBake0 = performance.now();
      dir.ensureSceneBaked(item.sceneIndex);
      const bakeMs = +(performance.now() - tBake0).toFixed(2);
      const memAfterBake = dir.cache.getTelemetry();

      const startT = item.startBar * 2.0;
      const endT = item.endBar * 2.0;
      const frames = Math.round((endT - startT) * 30);

      let sumMs = 0;
      let maxFrameMs = 0;
      for (let f = 0; f < frames; f++) {
        const ft = startT + f / 30 + 1e-4;
        const tf0 = performance.now();
        dir.renderAt(ft);
        const dt = performance.now() - tf0;
        sumMs += dt;
        if (dt > maxFrameMs) maxFrameMs = dt;
      }

      const avgFrameMs = +(sumMs / frames).toFixed(2);
      const theoreticalFps = +(1000 / Math.max(0.1, avgFrameMs)).toFixed(1);
      const endMem = dir.cache.getTelemetry();

      results.push({
        sceneIndex: item.sceneIndex,
        name: item.name,
        framesTested: frames,
        initSceneBakeMs: bakeMs,
        offscreenMemoryMB: memAfterBake.activeMB,
        avgRenderAtMs: avgFrameMs,
        pMaxRenderAtMs: +maxFrameMs.toFixed(2),
        theoreticalRealtimeFps: theoreticalFps,
        activeCachedScenesAtEnd: endMem.activeCount,
      });
    }

    return results;
  });

  const perfPath = path.join(reviewDir, 'stage2-perf-report.json');
  fs.writeFileSync(perfPath, JSON.stringify(perfReport, null, 2), 'utf8');
  console.log('[stage2] ✓ 帧率与显存压测报告:');
  for (const r of perfReport) {
    console.log(
      `  - ${r.name}: initScene=${r.initSceneBakeMs}ms | 离屏显存=${r.offscreenMemoryMB} MB | `
      + `renderAt均值=${r.avgRenderAtMs}ms/帧 (等效 ${r.theoreticalRealtimeFps} FPS @ 1080p, 实测 ${r.framesTested} 帧)`
    );
  }
} finally {
  await browser.close();
}
