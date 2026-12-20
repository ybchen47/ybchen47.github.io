/**
 * 无头浏览器与 FFmpeg 公共环境辅助 (`tools/headless.js`)
 * 使用 `file://` + `--allow-file-access-from-files` 离线加载本地打包字体与脚本，
 * 无需绑定任何本地网络端口，在严格沙盒与离线环境下均可稳定运行。
 */

import puppeteer from 'puppeteer';
import ffmpegStatic from 'ffmpeg-static';
import { spawnSync } from 'node:child_process';
import fs from 'node:fs';
import path from 'node:path';
import { pathToFileURL } from 'node:url';
import { ROOT } from './build.js';

process.chdir(ROOT);
export const FFMPEG_BIN = process.env.FFMPEG_PATH || ffmpegStatic || 'ffmpeg';

function resolveLocalChromePath() {
  if (process.env.CHROME_PATH && fs.existsSync(process.env.CHROME_PATH)) {
    return process.env.CHROME_PATH;
  }
  const cacheBase = path.join(ROOT, '.toolchain/puppeteer/chrome');
  if (fs.existsSync(cacheBase)) {
    for (const ver of fs.readdirSync(cacheBase)) {
      const candidate = path.join(
        cacheBase,
        ver,
        'chrome-mac-arm64/Google Chrome for Testing.app/Contents/MacOS/Google Chrome for Testing'
      );
      if (fs.existsSync(candidate)) return candidate;
    }
  }
  const shell = path.join(ROOT,'.toolchain/puppeteer/chrome-headless-shell');
  if(fs.existsSync(shell)){
    for(const ver of fs.readdirSync(shell)){
      const exe=path.join(shell,ver,'chrome-headless-shell-mac-arm64/chrome-headless-shell');
      if(fs.existsSync(exe)) return exe;
    }
  }
  return puppeteer.executablePath();
}

export async function launchHeadlessBrowser() {
  const executablePath = resolveLocalChromePath();
  return puppeteer.launch({
    headless: true,
    pipe: true,
    executablePath,
    defaultViewport: {
      width: 1920,
      height: 1080,
      deviceScaleFactor: 1,
    },
    args: [
      '--no-sandbox',
      '--disable-setuid-sandbox',
      '--disable-dev-shm-usage',
      '--allow-file-access-from-files',
      '--disable-accelerated-2d-canvas',
      '--use-gl=angle',
      '--use-angle=metal',
      '--enable-webgl',
      '--enable-unsafe-swiftshader',
      '--ignore-gpu-blocklist',
      '--force-color-profile=srgb',
      '--mute-audio',
      '--no-first-run',
      '--disable-extensions',
      '--disable-background-timer-throttling',
      '--disable-renderer-backgrounding',
    ],
  });
}

export async function openLocalPage(browser, htmlFileName = 'index.html', readyFlag = '__playerReady') {
  const page = await browser.newPage();
  page.on('pageerror', (err) => {
    console.error(`[browser:${htmlFileName}]`, err.message);
  });
  const fileUrl = pathToFileURL(path.join(ROOT, htmlFileName)).href;
  await page.goto(fileUrl, { waitUntil: 'load', timeout: 30000 });
  await page.waitForFunction((flag) => window[flag] === true, { timeout: 30000 }, readyFlag);
  return page;
}

export function probeMedia(filePath) {
  const stat = fs.statSync(filePath);
  const res = spawnSync(FFMPEG_BIN, ['-hide_banner', '-i', filePath], { encoding: 'utf8' });
  const log = `${res.stdout || ''}\n${res.stderr || ''}`;

  const durMatch = /Duration:\s*(\d+):(\d+):(\d+(?:\.\d+)?)/.exec(log);
  const duration = durMatch
    ? Number(durMatch[1]) * 3600 + Number(durMatch[2]) * 60 + Number(durMatch[3])
    : 0;

  const vidMatch = /Video:\s*([^,\s]+)[\s\S]*?(\d{3,5})x(\d{3,5})[\s\S]*?(\d+(?:\.\d+)?)\s*fps/.exec(log);
  const width = vidMatch ? Number(vidMatch[2]) : 1920;
  const height = vidMatch ? Number(vidMatch[3]) : 1080;
  const fps = vidMatch ? Number(vidMatch[4]) : 30;
  const nbFrames = Math.round(duration * fps);
  const hasAudio = /Audio:\s*/.test(log);

  const streams = [
    {
      codec_type: 'video',
      codec_name: vidMatch ? vidMatch[1] : 'h264',
      width,
      height,
      fps,
      nb_frames: String(nbFrames),
    },
  ];
  if (hasAudio) {
    streams.push({ codec_type: 'audio' });
  }

  return {
    streams,
    format: {
      size: String(stat.size),
      duration: String(duration),
    },
  };
}
