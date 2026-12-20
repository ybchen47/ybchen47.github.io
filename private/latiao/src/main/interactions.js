/**
 * 网页端浪漫互动特效叠层 (`src/main/interactions.js`)
 *
 * 严格渲染在独立全屏透明叠层 `<canvas id="fx-overlay">`（`pointer-events: none`），
 * 100% 与正片画布 `#film-canvas` 及无头成片导出完全隔离，不污染导出视频帧。
 *
 * 互动体验包含：
 * 1. 单击/双击画面：在点击位置绽放手绘水彩质感爱心、柔光涟漪环与随当前章节自动切换的氛围粒子
 *    （纸飞机、迷你花火、江南涟漪、春日桃花瓣、落日金尘、流金箔片、星尘光晕等）；
 * 2. 指针轻拂画面：留下一缕极克制轻盈的香槟金星尘微光轨迹；
 * 3. 点击底部 ♥ 按钮（或按 H 键）：从画面下方温柔升起爱心与祝福轻浮语（文案读自 `subtitles.js`）；
 * 4. 轻柔八音盒五声音阶点星音效（静音时自动静默，不与主配乐冲突）。
 */

import { TAU } from '../beat/timeline.js';
import { captions, getBirthdayHeadline } from '../data/subtitles.js';

const CHAPTER_THEMES = {
  1: { hearts: ['#f28ca0', '#f7b29c', '#ffd98a'], accent: 'plane', spark: '#ffe6a6' },
  2: { hearts: ['#ff889e', '#ffd47e', '#8ce0ff'], accent: 'spark', spark: '#ffd982' },
  3: { hearts: ['#f2a2ae', '#9bd2be', '#f7e5c6'], accent: 'petal', spark: '#d6f2e8' },
  4: { hearts: ['#f28a94', '#f7b8c6', '#ffd98e'], accent: 'petal', spark: '#ffd9c2' },
  5: { hearts: ['#ff9c7e', '#ffc875', '#f58ca8'], accent: 'gold', spark: '#ffe09c' },
  6: { hearts: ['#f59eb6', '#ffd878', '#98d8ff'], accent: 'foil', spark: '#ffe292' },
  7: { hearts: ['#f7b0b8', '#ffe092', '#fff3cf'], accent: 'star', spark: '#fff0be' },
  8: { hearts: ['#e8a4a8', '#f5d29c', '#fff4dc'], accent: 'star', spark: '#ffe8b4' },
};

const PENTATONIC_HZ = [1046.5, 1174.66, 1318.51, 1567.98, 1760.0, 2093.0];

function drawWatercolorHeart(ctx, size, fill, glow) {
  ctx.save();
  ctx.shadowColor = glow;
  ctx.shadowBlur = size * 0.9;
  ctx.fillStyle = fill;
  ctx.beginPath();
  ctx.moveTo(0, size * 0.34);
  ctx.bezierCurveTo(-size * 0.05, -size * 0.12, -size * 0.95, -size * 0.24, -size * 0.95, size * 0.36);
  ctx.bezierCurveTo(-size * 0.95, size * 0.86, -size * 0.28, size * 1.15, 0, size * 1.42);
  ctx.bezierCurveTo(size * 0.28, size * 1.15, size * 0.95, size * 0.86, size * 0.95, size * 0.36);
  ctx.bezierCurveTo(size * 0.95, -size * 0.24, size * 0.05, -size * 0.12, 0, size * 0.34);
  ctx.closePath();
  ctx.fill();

  // 左上角柔润水彩高光点
  ctx.shadowBlur = 0;
  ctx.fillStyle = 'rgba(255, 255, 255, 0.45)';
  ctx.beginPath();
  ctx.ellipse(-size * 0.38, size * 0.24, size * 0.22, size * 0.13, -0.55, 0, TAU);
  ctx.fill();
  ctx.restore();
}

function drawFourPointStar(ctx, size, color) {
  ctx.save();
  ctx.fillStyle = color;
  ctx.shadowColor = color;
  ctx.shadowBlur = size * 1.1;
  ctx.beginPath();
  for (let i = 0; i < 8; i++) {
    const rad = i % 2 === 0 ? size : size * 0.3;
    const ang = (i * Math.PI) / 4;
    const x = Math.cos(ang) * rad;
    const y = Math.sin(ang) * rad;
    if (i === 0) ctx.moveTo(x, y);
    else ctx.lineTo(x, y);
  }
  ctx.closePath();
  ctx.fill();
  ctx.restore();
}

function drawMiniPlane(ctx, size, color) {
  ctx.save();
  ctx.fillStyle = color;
  ctx.strokeStyle = 'rgba(255, 248, 232, 0.85)';
  ctx.lineWidth = 1;
  ctx.beginPath();
  ctx.moveTo(size * 1.1, 0);
  ctx.lineTo(-size * 0.9, -size * 0.65);
  ctx.lineTo(-size * 0.45, 0);
  ctx.lineTo(-size * 0.9, size * 0.65);
  ctx.closePath();
  ctx.fill();
  ctx.stroke();
  ctx.restore();
}

function drawPetal(ctx, size, color) {
  ctx.save();
  ctx.fillStyle = color;
  ctx.beginPath();
  ctx.ellipse(0, 0, size * 0.95, size * 0.48, 0, 0, TAU);
  ctx.fill();
  ctx.restore();
}

/**
 * 初始化全屏互动特效引擎
 */
export function createInteractiveOverlay({
  overlayCanvas,
  targetCanvas,
  getChapter = () => 1,
  getAudioController = () => null,
}) {
  if (!overlayCanvas || !targetCanvas) return null;
  const ctx = overlayCanvas.getContext('2d');
  const particles = [];
  const ripples = [];
  const whispers = [];
  let whisperIdx = 0;
  let noteIdx = 0;
  let lastMoveX = -999;
  let lastMoveY = -999;
  let lastClickAt = 0;
  let lastNow = performance.now();
  let running = false;

  function resize() {
    const dpr = Math.min(window.devicePixelRatio || 1, 2);
    overlayCanvas.width = Math.round(window.innerWidth * dpr);
    overlayCanvas.height = Math.round(window.innerHeight * dpr);
    overlayCanvas.style.width = `${window.innerWidth}px`;
    overlayCanvas.style.height = `${window.innerHeight}px`;
    ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
  }
  resize();
  window.addEventListener('resize', resize);

  /** 极轻柔的八音盒五声音阶点星音（仅在非静音且浏览器允许播放时触发） */
  function playGentleChime(strong = false) {
    const audio = getAudioController();
    if (!audio || audio.muted) return;
    try {
      const ac = audio.ensureContext();
      if (!ac || ac.state !== 'running') return;
      const now = ac.currentTime;
      const freq = PENTATONIC_HZ[noteIdx % PENTATONIC_HZ.length];
      noteIdx += 1;

      const osc = ac.createOscillator();
      const overtone = ac.createOscillator();
      const gain = ac.createGain();
      osc.type = 'sine';
      overtone.type = 'triangle';
      osc.frequency.setValueAtTime(freq, now);
      overtone.frequency.setValueAtTime(freq * 2, now);

      const peak = strong ? 0.048 : 0.032;
      gain.gain.setValueAtTime(0.0001, now);
      gain.gain.linearRampToValueAtTime(peak, now + 0.012);
      gain.gain.exponentialRampToValueAtTime(0.0001, now + (strong ? 0.72 : 0.52));

      const overGain = ac.createGain();
      overGain.gain.value = 0.22;

      osc.connect(gain);
      overtone.connect(overGain);
      overGain.connect(gain);
      gain.connect(ac.destination);

      osc.start(now);
      overtone.start(now);
      osc.stop(now + 0.78);
      overtone.stop(now + 0.78);
    } catch {
      // 忽略自动播放策略限制
    }
  }

  function themeForCurrentChapter() {
    const ch = Number(getChapter()) || 1;
    return CHAPTER_THEMES[ch] || CHAPTER_THEMES[1];
  }

  /** 在屏幕坐标 `(x, y)` 处绽放温柔水彩爱心 + 章节氛围粒子 + 柔光涟漪环 */
  function spawnBurst(x, y, { large = false, silent = false } = {}) {
    const theme = themeForCurrentChapter();
    if (!silent) playGentleChime(large);

    ripples.push({
      x,
      y,
      r: 8,
      maxR: large ? 96 : 62,
      color: theme.spark,
      age: 0,
      life: large ? 0.85 : 0.65,
    });

    // 主水彩爱心（1–3 颗错落轻盈上浮）
    const heartCount = large ? 5 : 2;
    for (let i = 0; i < heartCount; i++) {
      const ang = -Math.PI * 0.5 + (Math.random() - 0.5) * (large ? 1.5 : 1.0);
      const spd = (large ? 62 : 42) + Math.random() * 48;
      particles.push({
        kind: 'heart',
        x: x + (Math.random() - 0.5) * 14,
        y: y + (Math.random() - 0.5) * 10,
        vx: Math.cos(ang) * spd,
        vy: Math.sin(ang) * spd - 16,
        size: (i === 0 ? 11.5 : 7.5 + Math.random() * 4.5) * (large ? 1.15 : 1),
        rot: (Math.random() - 0.5) * 0.4,
        vrot: (Math.random() - 0.5) * 1.1,
        swayPhase: Math.random() * TAU,
        swayAmp: 14 + Math.random() * 14,
        color: theme.hearts[i % theme.hearts.length],
        glow: theme.spark,
        age: 0,
        life: 1.35 + Math.random() * 0.55,
      });
    }

    // 章节呼应氛围小粒子（星芒 / 迷你花火 / 桃花瓣 / 纸飞机 / 金箔）
    const accentCount = large ? 10 : 6;
    for (let i = 0; i < accentCount; i++) {
      const ang = (i / accentCount) * TAU + Math.random() * 0.45;
      const spd = (large ? 76 : 48) + Math.random() * 54;
      const kind = i === 0 && theme.accent === 'plane'
        ? 'plane'
        : i % 2 === 0
          ? theme.accent === 'petal'
            ? 'petal'
            : theme.accent === 'foil'
              ? 'foil'
              : 'star'
          : 'dot';
      particles.push({
        kind,
        x,
        y,
        vx: Math.cos(ang) * spd,
        vy: Math.sin(ang) * spd - 18,
        size: kind === 'plane' ? 9.5 : 3.2 + Math.random() * 4.2,
        rot: kind === 'plane' ? ang : Math.random() * TAU,
        vrot: kind === 'plane' ? 0 : (Math.random() - 0.5) * 3.6,
        swayPhase: Math.random() * TAU,
        swayAmp: kind === 'petal' || kind === 'foil' ? 22 : 6,
        color: i % 2 === 0 ? theme.spark : theme.hearts[i % theme.hearts.length],
        glow: theme.spark,
        age: 0,
        life: 0.95 + Math.random() * 0.65,
      });
    }

    ensureLoop();
  }

  /** 从影片视口底部轻盈升起一波“送心祝福”爱心泉与温柔衬线轻浮语 */
  function spawnLoveFountain() {
    const rect = targetCanvas.getBoundingClientRect();
    const theme = themeForCurrentChapter();
    playGentleChime(true);

    const baseY = rect.bottom - 24;
    const count = 11;
    for (let i = 0; i < count; i++) {
      const rx = rect.left + rect.width * (0.2 + Math.random() * 0.6);
      particles.push({
        kind: i % 3 === 0 ? 'star' : 'heart',
        x: rx,
        y: baseY + Math.random() * 14,
        vx: (Math.random() - 0.5) * 34,
        vy: -(88 + Math.random() * 64),
        size: i % 3 === 0 ? 5.5 + Math.random() * 3.5 : 8.5 + Math.random() * 6,
        rot: (Math.random() - 0.5) * 0.45,
        vrot: (Math.random() - 0.5) * 1.2,
        swayPhase: Math.random() * TAU,
        swayAmp: 22 + Math.random() * 18,
        color: theme.hearts[i % theme.hearts.length],
        glow: theme.spark,
        age: -(i * 0.045),
        life: 2.15 + Math.random() * 0.7,
      });
    }

    // 轮播一句读自 subtitles.js 的温柔祝福轻浮语
    const pool = [getBirthdayHeadline(), ...(captions.interactiveWhispers || [])].filter(Boolean);
    if (pool.length > 0) {
      const text = pool[whisperIdx % pool.length];
      whisperIdx += 1;
      whispers.push({
        text,
        x: rect.left + rect.width * (0.34 + Math.random() * 0.32),
        y: rect.bottom - 58,
        vy: -36,
        age: 0,
        life: 2.9,
      });
    }

    ensureLoop();
  }

  /** 指针轻拂画面时的极淡星尘微光 */
  function spawnCursorMote(x, y) {
    const theme = themeForCurrentChapter();
    particles.push({
      kind: 'dot',
      x,
      y,
      vx: (Math.random() - 0.5) * 14,
      vy: -(12 + Math.random() * 18),
      size: 1.8 + Math.random() * 1.9,
      rot: 0,
      vrot: 0,
      swayPhase: Math.random() * TAU,
      swayAmp: 8,
      color: theme.spark,
      glow: theme.spark,
      alphaScale: 0.52,
      age: 0,
      life: 0.75 + Math.random() * 0.35,
    });
    ensureLoop();
  }

  function step(now) {
    const dt = Math.min(0.05, Math.max(0.001, (now - lastNow) / 1000));
    lastNow = now;
    ctx.clearRect(0, 0, window.innerWidth, window.innerHeight);

    // 1. 柔光涟漪环
    for (let i = ripples.length - 1; i >= 0; i--) {
      const rp = ripples[i];
      rp.age += dt;
      if (rp.age >= rp.life) {
        ripples.splice(i, 1);
        continue;
      }
      const u = rp.age / rp.life;
      const ease = 1 - (1 - u) ** 3;
      const rad = rp.r + (rp.maxR - rp.r) * ease;
      ctx.save();
      ctx.globalAlpha = (1 - u) * 0.52;
      ctx.strokeStyle = rp.color;
      ctx.lineWidth = 1.8 * (1 - u * 0.6);
      ctx.beginPath();
      ctx.arc(rp.x, rp.y, rad, 0, TAU);
      ctx.stroke();
      ctx.restore();
    }

    // 2. 爱心与章节氛围粒子
    for (let i = particles.length - 1; i >= 0; i--) {
      const p = particles[i];
      p.age += dt;
      if (p.age < 0) continue;
      if (p.age >= p.life) {
        particles.splice(i, 1);
        continue;
      }
      const u = p.age / p.life;
      const fadeIn = Math.min(1, u / 0.14);
      const fadeOut = 1 - Math.max(0, (u - 0.55) / 0.45);
      const alpha = fadeIn * fadeOut * (p.alphaScale ?? 0.92);

      // 柔顺阻尼与轻盈微风漂浮
      p.vx *= 1 - dt * 1.7;
      p.vy = p.vy * (1 - dt * 1.1) - 10 * dt;
      p.x += (p.vx + Math.sin(p.age * 3.2 + p.swayPhase) * p.swayAmp) * dt;
      p.y += p.vy * dt;
      p.rot += p.vrot * dt;

      ctx.save();
      ctx.globalAlpha = Math.max(0, alpha);
      ctx.translate(p.x, p.y);
      ctx.rotate(p.rot);
      const scale = 0.85 + 0.25 * Math.sin(Math.min(1, u * 3) * Math.PI * 0.5);
      ctx.scale(scale, scale);

      if (p.kind === 'heart') {
        drawWatercolorHeart(ctx, p.size, p.color, p.glow);
      } else if (p.kind === 'star') {
        drawFourPointStar(ctx, p.size, p.color);
      } else if (p.kind === 'plane') {
        drawMiniPlane(ctx, p.size, p.color);
      } else if (p.kind === 'petal') {
        drawPetal(ctx, p.size, p.color);
      } else if (p.kind === 'foil') {
        const flip = Math.max(0.22, Math.abs(Math.cos(p.age * 7 + p.swayPhase)));
        ctx.fillStyle = p.color;
        ctx.fillRect(-p.size * 0.65, -p.size * 0.45 * flip, p.size * 1.3, p.size * 0.9 * flip);
      } else {
        ctx.fillStyle = p.color;
        ctx.shadowColor = p.glow;
        ctx.shadowBlur = 6;
        ctx.beginPath();
        ctx.arc(0, 0, p.size, 0, TAU);
        ctx.fill();
      }
      ctx.restore();
    }

    // 3. 温柔衬线祝福轻浮语
    for (let i = whispers.length - 1; i >= 0; i--) {
      const w = whispers[i];
      w.age += dt;
      if (w.age >= w.life) {
        whispers.splice(i, 1);
        continue;
      }
      const u = w.age / w.life;
      const alpha = Math.min(1, u / 0.16) * (1 - Math.max(0, (u - 0.68) / 0.32));
      w.y += w.vy * dt * (1 - u * 0.45);

      ctx.save();
      ctx.globalAlpha = Math.max(0, alpha * 0.94);
      ctx.font = '400 18px "Noto Serif SC", serif';
      ctx.textAlign = 'center';
      ctx.textBaseline = 'middle';
      ctx.shadowColor = 'rgba(10, 14, 24, 0.78)';
      ctx.shadowBlur = 12;
      ctx.fillStyle = '#fff5df';
      ctx.fillText(w.text, w.x, w.y);
      ctx.restore();
    }

    if (particles.length > 0 || ripples.length > 0 || whispers.length > 0) {
      requestAnimationFrame(step);
    } else {
      running = false;
    }
  }

  function ensureLoop() {
    if (!running) {
      running = true;
      lastNow = performance.now();
      requestAnimationFrame(step);
    }
  }

  // 绑定画面单击/双击（单次轻点绽放小束爱心，连续双击绽放饱满花束）
  targetCanvas.addEventListener('pointerdown', (e) => {
    if (e.button !== 0) return;
    const now = performance.now();
    const isDouble = now - lastClickAt < 340;
    lastClickAt = now;
    spawnBurst(e.clientX, e.clientY, { large: isDouble });
  });

  // 指针在影片画布上轻抚移动时，按距离节流洒出微弱香槟星尘
  targetCanvas.addEventListener('pointermove', (e) => {
    if (e.pointerType !== 'mouse') return;
    const dist = Math.hypot(e.clientX - lastMoveX, e.clientY - lastMoveY);
    if (dist >= 44) {
      lastMoveX = e.clientX;
      lastMoveY = e.clientY;
      spawnCursorMote(e.clientX, e.clientY);
    }
  });

  return {
    spawnBurst,
    spawnLoveFountain,
  };
}
