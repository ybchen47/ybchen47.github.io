/**
 * 纯函数确定性粒子与氛围光效系统 (`src/kit/particles.js`)
 * 所有粒子位置、透明度与生命周期仅依赖 `(t, seed)`，无帧间可变状态，支持任意拖动与并行分段导出。
 */

import { TAU, clamp, createRng, smoothstep } from '../beat/timeline.js';

/** 细腻斜雨或狂风暴雨（用于第 7 幕雨雾西湖 & 第 13 幕苏州台风窗外） */
export function drawRainStreaks(ctx, t, {
  x = 0,
  y = 0,
  w = 1920,
  h = 1080,
  count = 140,
  angle = 0.22,
  speed = 1150,
  length = 44,
  color = 'rgba(218, 232, 240, 0.34)',
  lineWidth = 1.35,
  seed = 707,
} = {}) {
  const rng = createRng(seed);
  const dx = Math.sin(angle);
  const dy = Math.cos(angle);
  ctx.save();
  ctx.beginPath();
  ctx.rect(x, y, w, h);
  ctx.clip();
  ctx.strokeStyle = color;
  ctx.lineWidth = lineWidth;
  ctx.beginPath();
  for (let i = 0; i < count; i++) {
    const rx = rng();
    const ry = rng();
    const spd = speed * (0.75 + rng() * 0.55);
    const len = length * (0.65 + rng() * 0.75);
    const travel = (ry * (h + 240) + t * spd) % (h + 240) - 120;
    const px = x + ((rx * (w + 320) + travel * Math.tan(angle) + w * 2) % (w + 320)) - 160;
    const py = y + travel;
    ctx.moveTo(px, py);
    ctx.lineTo(px + dx * len, py + dy * len);
  }
  ctx.stroke();
  ctx.restore();
}

/** 玻璃窗面滑落水珠与雨痕（用于楼外楼窗玻璃、苏州落地窗） */
export function drawGlassRaindrops(ctx, t, {
  x = 0,
  y = 0,
  w = 1920,
  h = 1080,
  count = 55,
  speed = 68,
  seed = 1313,
  tint = '235, 244, 250',
} = {}) {
  const rng = createRng(seed);
  ctx.save();
  ctx.beginPath();
  ctx.rect(x, y, w, h);
  ctx.clip();
  for (let i = 0; i < count; i++) {
    const bx = x + rng() * w;
    const baseOffset = rng() * h;
    const spd = speed * (0.35 + rng() * 0.95);
    const wiggle = Math.sin(t * (1.8 + rng() * 2.2) + i) * (2.5 + rng() * 4);
    const py = y + ((baseOffset + t * spd) % (h + 80)) - 40;
    const r = 2.1 + rng() * 3.8;
    const trail = 18 + rng() * 48;

    const grad = ctx.createLinearGradient(bx, py - trail, bx, py + r);
    grad.addColorStop(0, `rgba(${tint}, 0)`);
    grad.addColorStop(0.75, `rgba(${tint}, 0.22)`);
    grad.addColorStop(1, `rgba(${tint}, 0.55)`);
    ctx.strokeStyle = grad;
    ctx.lineWidth = r * 0.72;
    ctx.beginPath();
    ctx.moveTo(bx - wiggle * 0.4, py - trail);
    ctx.quadraticCurveTo(bx + wiggle * 0.5, py - trail * 0.45, bx + wiggle, py);
    ctx.stroke();

    ctx.fillStyle = `rgba(${tint}, 0.68)`;
    ctx.beginPath();
    ctx.ellipse(bx + wiggle, py, r * 0.82, r * 1.15, 0, 0, TAU);
    ctx.fill();
  }
  ctx.restore();
}

/** 璀璨和风花火绽放（支持双层芯入菊、抛物垂柳金丝尾迹、烟雾内核光晕与水面镜面波纹倒影） */
export function drawFireworkBurst(ctx, localT, {
  cx,
  cy,
  radius = 180,
  rays = 48,
  primary = '#ffbe6b',
  secondary = '#ff5e6c',
  coreColor = '#fff4cf',
  willow = false,
  alphaScale = 1,
  mirrorY = null,
  mirrorMaxY = 900,
  seed = 303,
} = {}) {
  if (localT <= 0 || localT >= 2.8) return;
  const u = clamp(localT / 2.6, 0, 1);
  const expand = 1 - (1 - u) ** 3.1;
  const fade = (1 - smoothstep(0.46, 1.0, u)) * alphaScale;
  if (fade <= 0.01) return;

  const paintBurst = (ox, oy, squashY = 1, blurAlpha = 1) => {
    const rng = createRng(seed);
    ctx.save();
    ctx.globalCompositeOperation = 'screen';

    // 1. 绽放中心温暖光球内核（彻底消除空心灰洞，呈现绚烂通透光晕）
    const glowR = radius * (0.42 + expand * 0.72);
    const coreGlow = ctx.createRadialGradient(ox, oy, 2, ox, oy, glowR);
    coreGlow.addColorStop(0.0, `rgba(255, 250, 224, ${fade * blurAlpha * (1 - u * 0.45) * 0.56})`);
    coreGlow.addColorStop(0.35, `rgba(255, 198, 128, ${fade * blurAlpha * 0.24})`);
    coreGlow.addColorStop(1.0, 'rgba(255, 160, 96, 0)');
    ctx.fillStyle = coreGlow;
    ctx.beginPath();
    ctx.ellipse(ox, oy, glowR, glowR * squashY, 0, 0, TAU);
    ctx.fill();

    // 2. 外圈主花瓣与垂柳弧形尾迹（从更近中心处发散，饱满灿烂）
    ctx.globalAlpha = fade * blurAlpha;
    ctx.lineCap = 'round';
    const gravAmt = (willow ? 72 : 42) * u * u * squashY;
    for (let i = 0; i < rays; i++) {
      const ang = (i / rays) * TAU + (rng() - 0.5) * 0.11;
      const tier = i % 4 === 0 ? 1.0 : i % 2 === 0 ? 0.78 : 0.52;
      const dist = radius * expand * tier * (0.86 + rng() * 0.24);
      const ex = ox + Math.cos(ang) * dist;
      const ey = oy + Math.sin(ang) * dist * squashY + gravAmt * (0.7 + tier * 0.35);
      const mx = ox + Math.cos(ang) * dist * 0.58;
      const my = oy + Math.sin(ang) * dist * 0.58 * squashY + gravAmt * 0.22;
      const sx = ox + Math.cos(ang) * dist * (willow ? 0.12 : 0.18);
      const sy = oy + Math.sin(ang) * dist * (willow ? 0.12 : 0.18) * squashY + gravAmt * 0.06;

      const trailColor = tier < 0.6 ? coreColor : (i % 2 === 0 ? primary : secondary);
      ctx.strokeStyle = trailColor;
      ctx.lineWidth = (willow ? 2.2 : 2.7 - u * 1.25) * (tier > 0.85 ? 1.18 : 0.85);
      ctx.beginPath();
      ctx.moveTo(sx, sy);
      ctx.quadraticCurveTo(mx, my, ex, ey);
      ctx.stroke();

      // 绽放星火尖端高光粒（后期微弱闪烁余烬）
      const sparkFlicker = u > 0.52 ? (0.45 + 0.55 * Math.abs(Math.sin(localT * 18 + i * 2.3))) : 1;
      ctx.fillStyle = '#fff9e6';
      ctx.globalAlpha = fade * blurAlpha * sparkFlicker;
      ctx.beginPath();
      ctx.arc(ex, ey, Math.max(1.3, 3.5 * (1 - u * 0.52) * (tier > 0.8 ? 1.15 : 0.85)), 0, TAU);
      ctx.fill();
      ctx.globalAlpha = fade * blurAlpha;
    }

    // 3. 芯入菊双层内环高亮星冠（饱满点亮花芯）
    for (const [ringFrac, cnt] of [[0.18, 12], [0.38, Math.floor(rays * 0.45)]]) {
      const innerDist = radius * expand * ringFrac;
      for (let j = 0; j < cnt; j++) {
        const ang = (j / cnt) * TAU + ringFrac;
        const ix = ox + Math.cos(ang) * innerDist;
        const iy = oy + Math.sin(ang) * innerDist * squashY + gravAmt * ringFrac;
        ctx.fillStyle = coreColor;
        ctx.beginPath();
        ctx.arc(ix, iy, Math.max(1.2, 2.8 * (1 - u * 0.48)), 0, TAU);
        ctx.fill();
      }
    }

    ctx.restore();
  };

  paintBurst(cx, cy, 1, 1);
  if (mirrorY !== null) {
    ctx.save();
    ctx.beginPath();
    ctx.rect(0, mirrorY, 1920, Math.max(10, mirrorMaxY - mirrorY));
    ctx.clip();
    const reflectedY = mirrorY + (mirrorY - cy) * 0.58;
    paintBurst(cx, reflectedY, 0.48, 0.46);
    ctx.restore();
  }
}

/** 漫天飘落金箔 / 温暖星尘（用于澳门黄金树、红石咀落日光尘、蛇口星空祝福） */
export function drawFloatingStardust(ctx, t, {
  x = 0,
  y = 0,
  w = 1920,
  h = 1080,
  count = 75,
  palette = ['#ffe7a3', '#ffca6b', '#fff6dc'],
  driftY = -22,
  shimmerSpeed = 3.1,
  sizeRange = [1.6, 4.6],
  alpha = 0.8,
  foilShape = false,
  seed = 1616,
} = {}) {
  const rng = createRng(seed);
  ctx.save();
  for (let i = 0; i < count; i++) {
    const bx = rng() * w;
    const by = rng() * h;
    const spdX = (rng() - 0.5) * 26;
    const spdY = driftY * (0.55 + rng() * 0.9);
    const px = x + ((bx + t * spdX + Math.sin(t * 0.9 + i) * 18 + w * 4) % w);
    const py = y + ((by + t * spdY + h * 4) % h);
    const sz = sizeRange[0] + rng() * (sizeRange[1] - sizeRange[0]);
    const twinkle = 0.38 + 0.62 * (0.5 + 0.5 * Math.sin(t * shimmerSpeed + i * 1.73));
    const col = palette[i % palette.length];

    ctx.save();
    ctx.globalAlpha = alpha * twinkle;
    ctx.translate(px, py);
    if (foilShape) {
      const spin = t * (1.2 + (i % 5) * 0.3) + i;
      ctx.rotate(spin * 0.45);
      ctx.scale(1, 0.35 + 0.65 * Math.abs(Math.cos(spin)));
      ctx.fillStyle = col;
      ctx.fillRect(-sz, -sz * 0.7, sz * 2, sz * 1.4);
    } else {
      const g = ctx.createRadialGradient(0, 0, 0, 0, 0, sz * 2.4);
      g.addColorStop(0, '#ffffff');
      g.addColorStop(0.35, col);
      g.addColorStop(1, 'rgba(255, 220, 150, 0)');
      ctx.fillStyle = g;
      ctx.beginPath();
      ctx.arc(0, 0, sz * 2.4, 0, TAU);
      ctx.fill();
    }
    ctx.restore();
  }
  ctx.restore();
}
