/**
 * 按单幕 / 按章节 / 全片分段逐帧无头渲染器 (`tools/render.js`)
 *
 * 用法：
 *   node tools/render.js --scene 07          # 仅重渲第 07 幕（雨雾西湖），秒级输出至 build/segments/scene-07.mp4
 *   node tools/render.js --chapter 3         # 仅重渲第 3 章（第 06、07 幕）
 *   node tools/render.js --all               # 按 8 大章节分批重启浏览器进程渲染全部 18 幕（彻底防 Chromium 内存泄漏）
 */

import { spawn } from 'node:child_process';
import fs from 'node:fs';
import path from 'node:path';
import { FPS, SCENE_TIMELINE, barToTime } from '../src/beat/timeline.js';
import { buildBundles, ROOT } from './build.js';
import { FFMPEG_BIN, launchHeadlessBrowser, openLocalPage, probeMedia } from './headless.js';

function parseArgs(argv) {
  const opts = { scenes: null, chapters: null, all: false, fps: FPS };
  for (let i = 0; i < argv.length; i++) {
    const a = argv[i];
    if (a === '--all') opts.all = true;
    else if (a === '--scene' && argv[i + 1] !== undefined) {
      opts.scenes = argv[++i].split(',').map((s) => Number(s.trim()));
    } else if (a === '--chapter' && argv[i + 1] !== undefined) {
      opts.chapters = argv[++i].split(',').map((c) => Number(c.trim()));
    } else if (a === '--fps' && argv[i + 1] !== undefined) {
      opts.fps = Number(argv[++i]);
    }
  }
  if (!opts.scenes && !opts.chapters && !opts.all) {
    opts.scenes = [0]; // 默认快速验证首幕，避免误触长时全量导出
  }
  return opts;
}

async function renderSingleScene(page, sceneInfo, fps, outDir) {
  const segName = `scene-${String(sceneInfo.index).padStart(2, '0')}.mp4`;
  const outPath = path.join(outDir, segName);
  const startT = barToTime(sceneInfo.startBar);
  const endT = barToTime(sceneInfo.endBar);
  const durationSec = endT - startT;
  const frameCount = Math.round(durationSec * fps);

  const ffmpegArgs = [
    '-y',
    '-v', 'error',
    '-f', 'image2pipe',
    '-c:v', 'png',
    '-framerate', String(fps),
    '-i', '-',
    '-c:v', 'libx264',
    '-crf', '14',
    '-preset', 'fast',
    '-g', String(fps),
    '-pix_fmt', 'yuv420p',
    '-colorspace', 'bt709',
    '-color_primaries', 'bt709',
    '-color_trc', 'bt709',
    outPath,
  ];

  const ff = spawn(FFMPEG_BIN, ffmpegArgs, { stdio: ['pipe', 'inherit', 'inherit'] });
  const ffExit = new Promise((resolve, reject) => {
    ff.on('error', reject);
    ff.on('close', (code) => {
      if (code === 0) resolve();
      else reject(new Error(`ffmpeg exited with code ${code} on ${segName}`));
    });
  });

  const t0 = Date.now();
  for (let f = 0; f < frameCount; f++) {
    // 取帧中心略偏后 1e-4 秒，确保跨小节边界稳定落在目标幕内
    const t = Math.min(endT - 1e-4, startT + f / fps + 1e-4);
    const b64 = await page.evaluate((timeVal) => {
      window.__renderAt(timeVal);
      const url = document.getElementById('film-canvas').toDataURL('image/png');
      return url.slice(22); // strip "data:image/png;base64,"
    }, t);
    const pngBuf = Buffer.from(b64, 'base64');
    if (!ff.stdin.write(pngBuf)) {
      await new Promise((r) => ff.stdin.once('drain', r));
    }
  }
  ff.stdin.end();
  await ffExit;

  const elapsed = ((Date.now() - t0) / 1000).toFixed(1);
  const info = probeMedia(outPath);
  const vStream = info.streams[0];
  console.log(
    `[render] ✓ ${segName} (${sceneInfo.id}, Bar ${sceneInfo.startBar}–${sceneInfo.endBar}) -> `
    + `${vStream.nb_frames} frames, ${(Number(info.format.size) / 1048576).toFixed(2)} MiB in ${elapsed}s`
  );
  return outPath;
}

const opts = parseArgs(process.argv.slice(2));
await buildBundles();

const segDir = path.join(ROOT, 'build/segments');
fs.mkdirSync(segDir, { recursive: true });

// 按章节分组执行：每个章节单独启动并销毁一次 Chromium 进程，彻底阻断长时渲染内存累积
let targetScenes = SCENE_TIMELINE;
if (opts.scenes) {
  const set = new Set(opts.scenes);
  targetScenes = SCENE_TIMELINE.filter((s) => set.has(s.index));
} else if (opts.chapters) {
  const set = new Set(opts.chapters);
  targetScenes = SCENE_TIMELINE.filter((s) => set.has(s.chapter));
}

if (targetScenes.length === 0) {
  throw new Error('未匹配到任何目标场景，请检查 --scene (0..17) 或 --chapter (1..8) 参数');
}

const byChapter = new Map();
for (const s of targetScenes) {
  if (!byChapter.has(s.chapter)) byChapter.set(s.chapter, []);
  byChapter.get(s.chapter).push(s);
}

for (const [chapterId, scenes] of byChapter.entries()) {
  console.log(`\n[render] === 启动无头浏览器进程：第 ${chapterId} 章（共 ${scenes.length} 幕）===`);
  const browser = await launchHeadlessBrowser();
  try {
    const page = await openLocalPage(browser, 'index.html', '__playerReady');
    for (const sc of scenes) {
      await renderSingleScene(page, sc, opts.fps, segDir);
    }
  } finally {
    await browser.close();
  }
}

console.log('\n[render] 目标片段渲染完成！可运行 `npm run stitch` 无损拼接并混入配乐。');
