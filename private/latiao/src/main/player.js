/**
 * 浏览器交互放映播放器入口 (`src/main/player.js`)
 *
 * 功能：
 * - 极简顶部标题栏与深色 / 浅色模式一键切换；
 * - 底部播放/暂停、进度条、8 大章节快捷跳转胶囊、18 幕下拉直达、静音与沉浸放映；
 * - 统一采用内置原创管弦乐与地域拟音单音轨引擎；
 * - 暴露 `window.__director`、`window.__renderAt(t)` 与 `window.__renderMasterAudio()` 供无头渲染导出器调用。
 */

import { DualModeAudioController, renderOfflineMasterWav } from '../../audio/engine.js';
import { FPS, barToTime, totalDuration, SCENE_TIMELINE } from '../beat/timeline.js';
import { uiCatalog } from '../data/subtitles.js';
import { FilmDirector } from './director.js';
import { createInteractiveOverlay } from './interactions.js';

function formatMMSS(sec) {
  const s = Math.max(0, Math.floor(sec));
  const m = Math.floor(s / 60);
  const rem = s % 60;
  return `${String(m).padStart(2, '0')}:${String(rem).padStart(2, '0')}`;
}

function initThemeToggle() {
  const themeBtn = document.getElementById('btn-theme');
  const root = document.documentElement;
  const storageKey = 'latiao-theme';

  let initial = 'dark';
  try {
    const saved = localStorage.getItem(storageKey);
    if (saved === 'light' || saved === 'dark') {
      initial = saved;
    } else if (window.matchMedia && window.matchMedia('(prefers-color-scheme: light)').matches) {
      initial = 'light';
    }
  } catch {
    // 无本地存储权限时静默使用默认深色主题
  }

  function applyTheme(theme) {
    const isDark = theme === 'dark';
    root.setAttribute('data-theme', theme);
    if (themeBtn) {
      themeBtn.setAttribute('aria-pressed', String(isDark));
      themeBtn.textContent = isDark ? '☀ 浅色模式' : '☾ 深色模式';
    }
    try {
      localStorage.setItem(storageKey, theme);
    } catch {
      // 忽略隐私模式下写入限制
    }
  }

  applyTheme(initial);
  if (themeBtn) {
    themeBtn.addEventListener('click', () => {
      const next = root.getAttribute('data-theme') === 'dark' ? 'light' : 'dark';
      applyTheme(next);
    });
  }
}

async function bootPlayer() {
  initThemeToggle();

  const canvas = document.getElementById('film-canvas');
  const loadingEl = document.getElementById('loading-overlay');
  const playBtn = document.getElementById('btn-play');
  const scrubber = document.getElementById('scrubber');
  const timeReadout = document.getElementById('time-readout');
  const chapterBar = document.getElementById('chapter-pills');
  const sceneSelect = document.getElementById('scene-select');
  const muteBtn = document.getElementById('btn-mute');
  const loveBtn = document.getElementById('btn-love');
  const fxOverlay = document.getElementById('fx-overlay');

  const director = new FilmDirector(canvas, { windowRadius: 1 });
  const audio = new DualModeAudioController();

  await director.init();

  const duration = totalDuration();
  scrubber.max = String(duration);

  // 动态构建 8 个章节胶囊按钮与 18 幕下拉选项
  uiCatalog.chapters.forEach((ch) => {
    const pill = document.createElement('button');
    pill.type = 'button';
    pill.className = 'pill';
    pill.dataset.chapterId = String(ch.id);
    pill.textContent = ch.title;
    pill.addEventListener('click', () => {
      seekTo(barToTime(ch.startBar) + 0.001);
    });
    chapterBar.appendChild(pill);
  });

  uiCatalog.scenes.forEach((sc) => {
    const opt = document.createElement('option');
    opt.value = String(sc.index);
    opt.textContent = sc.title;
    sceneSelect.appendChild(opt);
  });

  let currentT = 0;
  let currentChapter = 1;
  let playing = false;
  let lastFrame = -1;

  const fx = createInteractiveOverlay({
    overlayCanvas: fxOverlay,
    targetCanvas: canvas,
    getChapter: () => currentChapter,
    getAudioController: () => audio,
  });

  function paintFrame(t) {
    const info = director.renderAt(t);
    const { clock } = info;

    currentChapter = clock.chapter;
    lastFrame = Math.round(t * FPS);
    scrubber.value = String(t);
    timeReadout.textContent = `${formatMMSS(t)} / ${formatMMSS(duration)}`;
    sceneSelect.value = String(clock.sceneIndex);

    chapterBar.querySelectorAll('.pill').forEach((btn) => {
      btn.classList.toggle('active', Number(btn.dataset.chapterId) === clock.chapter);
    });
    return info;
  }

  function seekTo(targetT) {
    currentT = Math.max(0, Math.min(duration, targetT));
    audio.seek(currentT);
    paintFrame(currentT);
  }

  function togglePlay() {
    playing = !playing;
    playBtn.textContent = playing ? '暂停 ❚❚' : '播放 ▶';
    if (playing) {
      if (currentT >= duration - 0.05) currentT = 0;
      lastFrame = -1;
      audio.play(currentT);
    } else {
      audio.pause();
    }
  }

  playBtn.addEventListener('click', togglePlay);

  scrubber.addEventListener('input', (e) => {
    seekTo(Number(e.target.value));
  });

  sceneSelect.addEventListener('change', (e) => {
    const idx = Number(e.target.value);
    const targetBar = SCENE_TIMELINE[idx]?.startBar ?? 0;
    seekTo(barToTime(targetBar) + 0.001);
  });

  muteBtn.addEventListener('click', () => {
    audio.setMuted(!audio.muted);
    muteBtn.textContent = audio.muted ? '取消静音' : '静音 M';
  });

  if (loveBtn && fx) {
    loveBtn.addEventListener('click', () => {
      fx.spawnLoveFountain();
    });
  }

  // 键盘快捷键：空格播放暂停，左右键跳 1 小节，逗号句号逐帧微调，M 静音，H 绽放爱心祝福
  window.addEventListener('keydown', (e) => {
    if (e.target.tagName === 'SELECT' || e.target.tagName === 'INPUT') return;
    if (e.code === 'Space') {
      e.preventDefault();
      togglePlay();
    } else if (e.code === 'ArrowRight') {
      seekTo(currentT + barToTime(1));
    } else if (e.code === 'ArrowLeft') {
      seekTo(currentT - barToTime(1));
    } else if (e.key === '.') {
      if (playing) togglePlay();
      seekTo(currentT + 1 / FPS);
    } else if (e.key === ',') {
      if (playing) togglePlay();
      seekTo(currentT - 1 / FPS);
    } else if (e.key === 'm' || e.key === 'M') {
      muteBtn.click();
    } else if ((e.key === 'h' || e.key === 'H') && fx) {
      fx.spawnLoveFountain();
    }
  });

  // 与声音使用同一时钟。静态景物预烘焙超过一帧时直接追上当前节拍。
  function rafLoop() {
    if (playing) {
      const playhead = audio.anchorFilmTime + audio.ctx.currentTime - audio.anchorAudioTime;
      const frame = Math.min(Math.floor(playhead * FPS), Math.round(duration * FPS));
      if (frame !== lastFrame) {
        currentT = Math.min(duration, frame / FPS);
        audio.tick(playhead);
        paintFrame(currentT);
        if (playhead >= duration) {
          playing = false;
          playBtn.textContent = '重播 ↺';
          audio.pause();
        }
      }
    }
    requestAnimationFrame(rafLoop);
  }

  const view = document.getElementById('cinema');
  function toggleCinema() {
    const active = document.body.classList.toggle('cinema');
    view.setAttribute('aria-pressed', String(active));
    view.textContent = active ? '退出放映' : '沉浸放映';
  }
  view.addEventListener('click', toggleCinema);
  canvas.addEventListener('click', () => {
    if (document.body.classList.contains('cinema')) togglePlay();
  });
  window.addEventListener('keydown', (e) => {
    if (e.code === 'Escape' && document.body.classList.contains('cinema')) toggleCinema();
  });

  // 暴露确定性无头渲染 API 供 Puppeteer 分段视频与离线 48kHz 音频导出器调用
  window.__director = director;
  window.__fx = fx;
  window.__renderAt = (t) => {
    if (playing) togglePlay();
    currentT = t;
    return paintFrame(t);
  };
  window.__renderMasterAudio = async (opts = {}) => {
    const res = await renderOfflineMasterWav(opts);
    const bytes = res.bytes;
    const chunkSize = 0x8000;
    let bin = '';
    for (let i = 0; i < bytes.length; i += chunkSize) {
      bin += String.fromCharCode.apply(null, bytes.subarray(i, i + chunkSize));
    }
    return {
      base64: btoa(bin),
      sampleRate: res.sampleRate,
      durationSec: res.durationSec,
      peakDbfs: res.peakDbfs,
      rmsDbfs: res.rmsDbfs,
      modeUsed: res.modeUsed,
      sectionMeters: res.sectionMeters,
    };
  };
  window.__playerReady = true;

  paintFrame(0);
  if (loadingEl) loadingEl.style.display = 'none';
  requestAnimationFrame(rafLoop);
}

bootPlayer();
