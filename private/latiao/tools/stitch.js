/**
 * 分段视频无损拼接与双模式音轨合成工具 (`tools/stitch.js`)
 *
 * 自动收集 `build/segments/scene-XX.mp4` 执行 `ffmpeg -f concat -c:v copy` 秒级无损拼接；
 * 若 `assets/audio/princess_destiny.mp3` / `.wav` 或 `build/audio/master.wav` 存在，自动对齐偏移并混入立体声音轨。
 */

import { execFileSync } from 'node:child_process';
import fs from 'node:fs';
import path from 'node:path';
import { beatConfig } from '../src/beat/config.js';
import { SCENE_TIMELINE } from '../src/beat/timeline.js';
import { ROOT } from './build.js';
import { FFMPEG_BIN, probeMedia } from './headless.js';

const segDir = path.join(ROOT, 'build/segments');
const outDir = path.join(ROOT, 'out');
fs.mkdirSync(outDir, { recursive: true });

const availableSegments = SCENE_TIMELINE
  .map((s) => ({
    scene: s,
    file: path.join(segDir, `scene-${String(s.index).padStart(2, '0')}.mp4`),
  }))
  .filter((item) => fs.existsSync(item.file));

if (availableSegments.length === 0) {
  throw new Error('build/segments/ 下尚无已渲染片段，请先运行 `node tools/render.js --all` 或 `--scene <id>`');
}

const isFullFilm = availableSegments.length === SCENE_TIMELINE.length;
const listPath = path.join(segDir, 'concat-list.txt');
fs.writeFileSync(
  listPath,
  availableSegments.map((it) => `file '${path.basename(it.file)}'`).join('\n') + '\n',
  'utf8'
);

// 优先级探测音轨：1. 已离线混音的 build/audio/master.wav  2. assets/audio/princess_destiny.(mp3|wav)
let audioPath = path.join(ROOT, 'build/audio/master.wav');
let useStartOffset = 0;
if (!fs.existsSync(audioPath)) {
  audioPath = '';
  for (const rel of beatConfig.externalTrackPaths) {
    const candidate = path.join(ROOT, rel);
    if (fs.existsSync(candidate)) {
      audioPath = candidate;
      useStartOffset = beatConfig.audioStartOffset || 0;
      break;
    }
  }
}

const outName = isFullFilm
  ? '致辣条-穿过世界的每一扇窗-1080p.mp4'
  : `致辣条-预览拼接-${availableSegments.length}幕.mp4`;
const outPath = path.join(outDir, outName);

const args = ['-y', '-v', 'error', '-f', 'concat', '-safe', '0', '-i', listPath];

if (audioPath) {
  if (useStartOffset > 0) {
    args.push('-ss', String(useStartOffset));
  }
  args.push(
    '-i', audioPath,
    '-map', '0:v:0',
    '-map', '1:a:0',
    '-c:v', 'copy',
    '-c:a', 'aac',
    '-b:a', '256k',
    '-ar', '48000',
    '-shortest'
  );
  console.log(`[stitch] 混入音轨: ${path.relative(ROOT, audioPath)} (offset=${useStartOffset}s)`);
} else {
  args.push('-c:v', 'copy', '-an');
  console.log('[stitch] 当前未检测到离线主音轨，先输出纯视频无损拼接流');
}

args.push('-movflags', '+faststart', outPath);
execFileSync(FFMPEG_BIN, args, { stdio: 'inherit' });

const info = probeMedia(outPath);
const v = info.streams.find((s) => s.codec_type === 'video');
console.log(
  `[stitch] ✓ 输出完成: ${path.relative(ROOT, outPath)} (${v.width}x${v.height}, `
  + `${v.nb_frames} frames, ${Number(info.format.duration).toFixed(2)}s, ${(Number(info.format.size) / 1048576).toFixed(2)} MiB)`
);
