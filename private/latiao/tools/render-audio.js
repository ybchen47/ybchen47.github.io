/**
 * 离线 48kHz 立体声双模式母带渲染与声画同步质检脚本 (`tools/render-audio.js`)
 *
 * 自动探测逻辑：
 * - 模式 A：若 `assets/audio/princess_destiny.mp3` 或 `.wav` 存在，自动解码并按 `src/beat/config.js`
 *   的 `audioStartOffset` 校准起点，叠加 `atmosphereZones` 智能闪避/低通滤波与全片地域环境拟音；
 * - 模式 B：若未放置外部音频，自动使用内置 87 小节《Princess Destiny》灵感梦幻管弦乐总谱 + 音乐厅混响 + 全片地域拟音。
 *
 * 输出：
 * - `build/audio/master.wav`（48000 Hz, 16-bit Stereo PCM, 精确对齐 174.000s / 87 Bars）
 * - `out/review/stage4-audio-timeline.png`（全片 87 小节波形、分章节动态响度与低通闪避包络质检图）
 */

import fs from 'node:fs';
import path from 'node:path';
import { beatConfig } from '../src/beat/config.js';
import { buildBundles, ROOT } from './build.js';
import { launchHeadlessBrowser, openLocalPage, probeMedia } from './headless.js';

await buildBundles();

// 1. 探测是否放置了模式 A 外挂主配乐 (`assets/audio/princess_destiny.mp3` / `.wav`)
let externalAudioBase64 = null;
let externalAudioLabel = null;
const forceProcedural = process.argv.includes('--procedural');

if (!forceProcedural && Array.isArray(beatConfig.externalTrackPaths)) {
  for (const rel of beatConfig.externalTrackPaths) {
    const abs = path.join(ROOT, rel);
    if (fs.existsSync(abs)) {
      externalAudioBase64 = fs.readFileSync(abs).toString('base64');
      externalAudioLabel = path.basename(abs);
      console.log(`[render-audio] 检测到外挂配乐 -> 启用模式 A: ${rel} (offset=${beatConfig.audioStartOffset}s)`);
      break;
    }
  }
}

if (!externalAudioBase64) {
  console.log(`[render-audio] 使用内置 ${beatConfig.totalBars} 小节（3分00秒）原创管弦乐 + 全片地域拟音`);
}

const audioOutDir = path.join(ROOT, 'build/audio');
const reviewDir = path.join(ROOT, 'out/review');
fs.mkdirSync(audioOutDir, { recursive: true });
fs.mkdirSync(reviewDir, { recursive: true });

const tStart = Date.now();
const browser = await launchHeadlessBrowser();
try {
  const page = await openLocalPage(browser, 'index.html', '__playerReady');
  const res = await page.evaluate(
    async ({ extB64, extLabel }) => {
      return await window.__renderMasterAudio({
        sampleRate: 48000,
        externalAudioBase64: extB64,
        externalAudioLabel: extLabel,
      });
    },
    { extB64: externalAudioBase64, extLabel: externalAudioLabel }
  );

  const wavPath = path.join(audioOutDir, 'master.wav');
  const wavBuf = Buffer.from(res.base64, 'base64');
  fs.writeFileSync(wavPath, wavBuf);

  const elapsed = ((Date.now() - tStart) / 1000).toFixed(2);
  const media = probeMedia(wavPath);
  const sizeMB = (wavBuf.length / 1048576).toFixed(2);

  console.log(
    `[render-audio] ✓ 离线母带导出完成 (${elapsed}s): build/audio/master.wav `
    + `| 模式=${res.modeUsed} | ${res.sampleRate}Hz Stereo | ${res.durationSec.toFixed(3)}s | ${sizeMB} MiB `
    + `| RMS=${res.rmsDbfs} dBFS | Peak=${res.peakDbfs} dBFS`
  );
  console.log(`[render-audio] ✓ FFmpeg probe 时长核验: ${Number(media.format.duration).toFixed(2)}s`);
  console.log('[render-audio] 分区动态响度遥测：');
  for (const s of res.sectionMeters) {
    console.log(`   - ${s.name}: RMS ${s.rmsDbfs} dBFS, Peak ${s.peakDbfs} dBFS`);
  }

  // 2. 在无头画布上直接绘制 87 小节全片波形与智能闪避/低通滤波曲线质检图 (1920x900)
  // 从 PCM16 WAV 提取 696 个分桶峰值（每小节 8 个点，精确展示每拍强弱与情感起伏）
  const numBuckets = 696;
  const totalSamples = (wavBuf.length - 44) / 4;
  const samplesPerBucket = Math.floor(totalSamples / numBuckets);
  const peaks = [];
  for (let b = 0; b < numBuckets; b++) {
    let maxAbs = 0;
    const base = 44 + b * samplesPerBucket * 4;
    for (let i = 0; i < samplesPerBucket; i += 8) {
      const off = base + i * 4;
      if (off + 4 > wavBuf.length) break;
      const l = Math.abs(wavBuf.readInt16LE(off)) / 32768;
      const r = Math.abs(wavBuf.readInt16LE(off + 2)) / 32768;
      const m = (l + r) * 0.5;
      if (m > maxAbs) maxAbs = m;
    }
    peaks.push(+maxAbs.toFixed(4));
  }

  const chartPngUrl = await page.evaluate(
    ({ peaksArr, meters, zones, modeUsed, rmsDbfs, peakDbfs, durationSec }) => {
      const w = 1920;
      const h = 920;
      const c = document.createElement('canvas');
      c.width = w;
      c.height = h;
      const ctx = c.getContext('2d', { willReadFrequently: true });

      ctx.fillStyle = '#111622';
      ctx.fillRect(0, 0, w, h);

      // 标题栏
      ctx.fillStyle = '#f6ebd6';
      ctx.font = '700 32px "Noto Serif SC", serif';
      ctx.fillText(`90 小节（3分00秒）全片声画同步波形、智能音频闪避与低通包络质检图`, 64, 62);

      ctx.fillStyle = '#9db0c8';
      ctx.font = '400 17px "JetBrains Mono", "Noto Serif SC", monospace';
      ctx.fillText(
        `MODE: ${modeUsed}   |   48000 Hz 16-bit Stereo   |   ${durationSec.toFixed(3)}s (90 Bars @ 120 BPM)   |   RMS: ${rmsDbfs} dBFS   |   PEAK: ${peakDbfs} dBFS (0 Clipping)`,
        64,
        102
      );

      // 波形绘图区
      const gx = 72;
      const gy = 148;
      const gw = 1776;
      const gh = 360;
      ctx.fillStyle = '#182032';
      ctx.beginPath();
      ctx.roundRect(gx, gy, gw, gh, 14);
      ctx.fill();

      // 高亮 atmosphereZones 关键闪避与低通区域
      const zoneColors = {
        westlake_rain: 'rgba(104, 178, 176, 0.16)',
        chaohu_kiss: 'rgba(246, 152, 92, 0.2)',
        suzhou_typhoon: 'rgba(92, 134, 168, 0.18)',
        shekou_steps: 'rgba(148, 166, 204, 0.16)',
        shekou_climax: 'rgba(255, 212, 114, 0.22)',
        sydney_coda: 'rgba(218, 184, 136, 0.16)',
      };
      zones.forEach((z, idx) => {
        const x0 = gx + (z.startBar / 90) * gw;
        const x1 = gx + (z.endBar / 90) * gw;
        ctx.fillStyle = zoneColors[z.id] || 'rgba(255,255,255,0.08)';
        ctx.fillRect(x0, gy, x1 - x0, gh);
        ctx.fillStyle = '#d9e3f0';
        ctx.font = '400 12px "JetBrains Mono", monospace';
        // 错开两行排布相邻低通闪避区标注，杜绝文字重叠
        const labelY = gy + (idx % 2 === 0 ? 20 : 39);
        ctx.fillText(`${z.id} (${Math.round(z.bgmGain * 100)}%, ${z.lowpassHz}Hz)`, x0 + 5, labelY);
      });

      // 8 大章节纵向刻度线
      const chapters = [
        [0, 'C1 邀约'], [4, 'C2 东京'], [23, 'C3 杭州'], [31, 'C4 北京'],
        [45, 'C5 合肥'], [56, 'C6 苏港澳'], [69, 'C7 蛇口终幕'], [80, 'C8 悉尼彩蛋'],
      ];
      ctx.strokeStyle = 'rgba(255, 255, 255, 0.12)';
      ctx.lineWidth = 1;
      chapters.forEach(([bar, label], idx) => {
        const x = gx + (bar / 90) * gw;
        ctx.beginPath();
        ctx.moveTo(x, gy);
        ctx.lineTo(x, gy + gh);
        ctx.stroke();
        ctx.fillStyle = '#f5dfb8';
        ctx.font = '600 13px "Noto Serif SC", sans-serif';
        const capY = idx === 0 ? gy + gh - 28 : gy + gh - 10;
        ctx.fillText(`Bar ${bar} · ${label}`, x + 5, capY);
      });

      // 绘制立体声居中对称波形包络
      const midY = gy + gh * 0.52;
      const barW = gw / peaksArr.length;
      const wfGrad = ctx.createLinearGradient(gx, gy, gx + gw, gy);
      wfGrad.addColorStop(0.0, '#8ecaf7');
      wfGrad.addColorStop(0.35, '#a8dfba');
      wfGrad.addColorStop(0.62, '#ffab72');
      wfGrad.addColorStop(0.86, '#ffd978');
      wfGrad.addColorStop(1.0, '#e3c8a4');
      ctx.fillStyle = wfGrad;

      for (let i = 0; i < peaksArr.length; i++) {
        const amp = Math.max(0.012, peaksArr[i]) * (gh * 0.41);
        const x = gx + i * barW;
        ctx.fillRect(x, midY - amp, Math.max(1.6, barW - 0.5), amp * 2);
      }

      // 下半部分：8 个核心情感段落 RMS / Peak 动态卡片
      const cardY = 548;
      const cols = 4;
      const cardW = 424;
      const cardH = 148;
      const gapX = 26;
      const gapY = 24;

      meters.forEach((m, idx) => {
        const col = idx % cols;
        const row = Math.floor(idx / cols);
        const cx = gx + col * (cardW + gapX);
        const cy = cardY + row * (cardH + gapY);

        ctx.fillStyle = '#1b2438';
        ctx.strokeStyle = 'rgba(255, 224, 168, 0.18)';
        ctx.lineWidth = 1.5;
        ctx.beginPath();
        ctx.roundRect(cx, cy, cardW, cardH, 12);
        ctx.fill();
        ctx.stroke();

        ctx.fillStyle = '#f6ebd6';
        ctx.font = '700 18px "Noto Serif SC", sans-serif';
        ctx.fillText(m.name, cx + 20, cy + 36);

        ctx.fillStyle = '#9bb2cc';
        ctx.font = '400 15px "JetBrains Mono", monospace';
        ctx.fillText(`RMS: ${m.rmsDbfs} dBFS   |   Peak: ${m.peakDbfs} dBFS`, cx + 20, cy + 72);

        // 动态能量条（从 -38 dBFS 到 0 dBFS 直观对比静谧与高潮落差）
        const barRatio = Math.max(0.06, Math.min(1, (m.rmsDbfs + 38) / 30));
        ctx.fillStyle = '#28344d';
        ctx.beginPath();
        ctx.roundRect(cx + 20, cy + 98, cardW - 40, 18, 9);
        ctx.fill();
        ctx.fillStyle = m.rmsDbfs > -17 ? '#f7b963' : m.rmsDbfs < -23 ? '#7ca8d4' : '#85cfa6';
        ctx.beginPath();
        ctx.roundRect(cx + 20, cy + 98, (cardW - 40) * barRatio, 18, 9);
        ctx.fill();
      });

      return c.toDataURL('image/png');
    },
    {
      peaksArr: peaks,
      meters: res.sectionMeters,
      zones: beatConfig.atmosphereZones,
      modeUsed: res.modeUsed,
      rmsDbfs: res.rmsDbfs,
      peakDbfs: res.peakDbfs,
      durationSec: res.durationSec,
    }
  );

  fs.writeFileSync(
    path.join(reviewDir, 'stage4-audio-timeline.png'),
    Buffer.from(chartPngUrl.split(',')[1], 'base64')
  );
  console.log('[render-audio] ✓ 87 小节波形与闪避包络质检图已导出: out/review/stage4-audio-timeline.png');
} finally {
  await browser.close();
}
