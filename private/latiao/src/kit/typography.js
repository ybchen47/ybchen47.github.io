/**
 * 全片统一字体加载、角落时空年月坐标、交通枢纽站牌与电影字幕排版器 (`src/kit/typography.js`)
 *
 * 严格遵守三大地名与文字呈现纪律：
 * 1. 所有文案均由调用方从 `src/data/subtitles.js` 注入，本模块不含任何业务文本常量。
 * 2. 交通节点（新大阪、名古屋、東京、八広/やひろ、首都机场、大兴机场、合肥站、合肥南站）以自然站牌/电子屏呈现。
 * 3. 角落极简年月标签（如 `2024.08`）采用本地打包的等宽/衬线小字克制淡入。
 */

import { clamp, easeOutCubic, lerp, smoothstep } from '../beat/timeline.js';

export const FONTS = {
  serifSC: '"Noto Serif SC", serif',
  serifJP: '"Noto Serif JP", "Noto Serif SC", serif',
  mono: '"JetBrains Mono", "Noto Serif SC", monospace',
};

/** 显式等待本地打包的中/日/等宽字体全部就绪，防止无头浏览器首帧缺字 */
export async function ensureLocalFontsLoaded() {
  if (typeof document === 'undefined' || !document.fonts) return;
  await Promise.all([
    document.fonts.load('400 28px "Noto Serif SC"', '致辣条穿过世界的每一扇窗合肥站首都大兴机场'),
    document.fonts.load('700 48px "Noto Serif SC"', '祝辣条生日快乐十五'),
    document.fonts.load('400 28px "Noto Serif JP"', 'ひかり新大阪名古屋東京八広やひろ'),
    document.fonts.load('400 22px "JetBrains Mono"', '2024.08 2026.10'),
    document.fonts.ready,
  ]);
}

function roundRectPath(ctx, x, y, w, h, r = 10) {
  const rad = Math.min(r, w / 2, h / 2);
  ctx.beginPath();
  ctx.moveTo(x + rad, y);
  ctx.arcTo(x + w, y, x + w, y + h, rad);
  ctx.arcTo(x + w, y + h, x, y + h, rad);
  ctx.arcTo(x, y + h, x, y, rad);
  ctx.arcTo(x, y, x + w, y, rad);
  ctx.closePath();
}

/**
 * 交通枢纽自然物理标识牌绘制器
 * 支持款式：
 * - 'jr-platform'：日本新干线白底蓝线站名牌（新大阪 / 名古屋 / 東京）
 * - 'shinkansen-led'：车身侧面橙绿点阵电子屏（HIKARI / ひかり）
 * - 'private-rail'：东京下町私铁黄昏站名牌
 * - 'airport-board'：现代机场航站楼深蓝/墨灰导视灯箱（首都机场 / 大兴机场）
 * - 'crh-station'：中国高铁车站站房赤红雕塑字/蓝白站台牌（合肥站 / 合肥南站）
 */
export function drawTransitSignboard(ctx, {
  variant = 'jr-platform',
  x = 960,
  y = 220,
  scale = 1,
  primaryText = '',
  kanaText = '',
  subText = '',
} = {}) {
  if (!primaryText) return;
  ctx.save();
  ctx.translate(x, y);
  ctx.scale(scale, scale);

  if (variant === 'jr-platform') {
    const w = 260;
    const h = 92;
    roundRectPath(ctx, -w / 2, -h / 2, w, h, 7);
    ctx.fillStyle = '#faf8f2';
    ctx.fill();
    ctx.lineWidth = 2.4;
    ctx.strokeStyle = '#24374d';
    ctx.stroke();

    // 东海道新干线经典群青蓝横带
    ctx.fillStyle = '#1b4f9c';
    ctx.fillRect(-w / 2 + 3, h / 2 - 22, w - 6, 12);

    ctx.fillStyle = '#1b2430';
    ctx.font = `700 34px ${FONTS.serifJP}`;
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.fillText(primaryText, 0, -14);

    if (subText) {
      ctx.fillStyle = '#334861';
      ctx.font = `400 13px ${FONTS.mono}`;
      ctx.fillText(subText, 0, 14);
    }
  } else if (variant === 'shinkansen-led') {
    const w = 210;
    const h = 46;
    roundRectPath(ctx, -w / 2, -h / 2, w, h, 5);
    ctx.fillStyle = '#15191e';
    ctx.fill();
    ctx.strokeStyle = '#4f5d6b';
    ctx.lineWidth = 1.6;
    ctx.stroke();

    ctx.fillStyle = '#ffb347';
    ctx.font = `700 17px ${FONTS.mono}`;
    ctx.textAlign = 'left';
    ctx.textBaseline = 'middle';
    ctx.fillText(primaryText, -w / 2 + 16, 0);

    if (kanaText) {
      ctx.fillStyle = '#8ef0a8';
      ctx.font = `700 18px ${FONTS.serifJP}`;
      ctx.textAlign = 'right';
      ctx.fillText(kanaText, w / 2 - 16, 0);
    }
  } else if (variant === 'private-rail') {
    const w = 270;
    const h = 110;
    // 站牌立柱
    ctx.fillStyle = '#4c4642';
    ctx.fillRect(-w / 2 + 18, h / 2, 10, 130);
    ctx.fillRect(w / 2 - 28, h / 2, 10, 130);

    roundRectPath(ctx, -w / 2, -h / 2, w, h, 6);
    ctx.fillStyle = '#fbf4e4';
    ctx.fill();
    ctx.strokeStyle = '#3e352f';
    ctx.lineWidth = 2.6;
    ctx.stroke();

    ctx.fillStyle = '#c44d34';
    ctx.fillRect(-w / 2 + 3, 14, w - 6, 8);

    ctx.fillStyle = '#251e1a';
    ctx.font = `700 34px ${FONTS.serifJP}`;
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.fillText(primaryText, 0, -24);

    if (kanaText) {
      ctx.font = `400 17px ${FONTS.serifJP}`;
      ctx.fillStyle = '#4b3e36';
      ctx.fillText(kanaText, 0, 2);
    }
    if (subText) {
      ctx.font = `400 13px ${FONTS.mono}`;
      ctx.fillStyle = '#4b3e36';
      ctx.fillText(subText, 0, 36);
    }
  } else if (variant === 'airport-board') {
    const w = 310;
    const h = 76;
    roundRectPath(ctx, -w / 2, -h / 2, w, h, 8);
    ctx.fillStyle = '#18283a';
    ctx.fill();
    ctx.strokeStyle = '#d8b979';
    ctx.lineWidth = 2;
    ctx.stroke();

    ctx.fillStyle = '#f8f2e4';
    ctx.font = `700 28px ${FONTS.serifSC}`;
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.fillText(primaryText, 0, -9);

    if (subText) {
      ctx.fillStyle = '#e5c687';
      ctx.font = `400 13px ${FONTS.mono}`;
      ctx.fillText(subText, 0, 20);
    }
  } else if (variant === 'crh-station') {
    const w = 280;
    const h = 84;
    roundRectPath(ctx, -w / 2, -h / 2, w, h, 8);
    ctx.fillStyle = 'rgba(248, 246, 240, 0.94)';
    ctx.fill();
    ctx.strokeStyle = '#334559';
    ctx.lineWidth = 2.2;
    ctx.stroke();

    ctx.fillStyle = '#b6312c';
    ctx.font = `700 34px ${FONTS.serifSC}`;
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.fillText(primaryText, 0, -10);

    if (subText) {
      ctx.fillStyle = '#36495e';
      ctx.font = `400 12px ${FONTS.mono}`;
      ctx.fillText(subText, 0, 22);
    }
  }

  ctx.restore();
}

/**
 * 居中叙事字幕（支持黑屏过渡与海天线温柔叠字，支持克制上浮、微缩放与细线渐展转场）
 */
export function drawCenteredCaption(ctx, text, {
  x = 960,
  y = 540,
  size = 34,
  color = '#f7efe2',
  alpha = 1,
  weight = 400,
  shadow = true,
  offsetY = 0,
  scale = 1,
  underline = 0,
  underlineWidth = 140,
  underlineColor = 'rgba(247, 232, 198, 0.48)',
} = {}) {
  if (!text || alpha <= 0.01) return;
  const a = clamp(alpha, 0, 1);
  ctx.save();
  ctx.globalAlpha = a;
  ctx.translate(x, y + offsetY);
  if (scale !== 1) ctx.scale(scale, scale);
  ctx.font = `${weight} ${size}px ${FONTS.serifSC}`;
  ctx.fillStyle = color;
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  if (shadow) {
    ctx.shadowColor = 'rgba(8, 12, 22, 0.72)';
    ctx.shadowBlur = 16;
  }
  ctx.fillText(text, 0, 0);

  if (underline > 0.01) {
    const hw = underlineWidth * 0.5 * clamp(underline, 0, 1);
    ctx.shadowBlur = 0;
    ctx.strokeStyle = underlineColor;
    ctx.lineWidth = 1.25;
    ctx.beginPath();
    ctx.moveTo(-hw, size * 0.88);
    ctx.lineTo(hw, size * 0.88);
    ctx.stroke();
  }
  ctx.restore();
}

/** 绘制一枚精致四角金色星芒 ✦ */
function drawTinyGoldStar(ctx, x, y, r, color = '#ffe4a8') {
  ctx.save();
  ctx.translate(x, y);
  ctx.fillStyle = color;
  ctx.beginPath();
  ctx.moveTo(0, -r);
  ctx.quadraticCurveTo(r * 0.16, -r * 0.16, r, 0);
  ctx.quadraticCurveTo(r * 0.16, r * 0.16, 0, r);
  ctx.quadraticCurveTo(-r * 0.16, r * 0.16, -r, 0);
  ctx.quadraticCurveTo(-r * 0.16, -r * 0.16, 0, -r);
  ctx.closePath();
  ctx.fill();
  ctx.restore();
}

/**
 * 终幕深圳湾星空生日祝福、纪念日期眉标与可选情话槽位优雅排版
 * （分层渐入：星芒日期眉标轻落 -> 主标题金辉上浮 -> 中心星芒金线舒展 -> 诺言轻浮）
 * - `birthdayDate` 为空字符串时自动隐藏；
 * - `extraLoveNote` 为空字符串时不占用高度，祝福主体自动居中。
 */
export function drawBirthdayBlessingBlock(ctx, {
  dateText = '',
  headline,
  promise,
  extraLoveNote = '',
  alpha = 1,
  enterProgress = 1,
  centerY = 365,
} = {}) {
  if (alpha <= 0.01) return;
  const hasDate = Boolean(dateText && dateText.trim().length > 0);
  const hasExtra = Boolean(extraLoveNote && extraLoveNote.trim().length > 0);
  const baseOffset = hasExtra ? -22 : 0;
  const masterA = clamp(alpha, 0, 1);
  const ep = clamp(enterProgress, 0, 1);

  const dateU = smoothstep(0.0, 0.44, ep);
  const dateEase = easeOutCubic(dateU);
  const headU = smoothstep(0.10, 0.60, ep);
  const headEase = easeOutCubic(headU);
  const lineU = easeOutCubic(smoothstep(0.26, 0.76, ep));
  const promU = smoothstep(0.40, 0.94, ep);
  const promEase = easeOutCubic(promU);
  const extraU = smoothstep(0.56, 1.0, ep);
  const extraEase = easeOutCubic(extraU);

  ctx.save();
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';

  // 0. 纪念日期星芒鎏金眉标（居于主标题正上方：渐变金线 + 四角星芒 + 细腻磨砂香槟金框）
  if (hasDate && dateU > 0.01) {
    const dt = dateText.trim();
    const dy = centerY + baseOffset - 76 + lerp(-8, 0, dateEase);
    ctx.save();
    ctx.globalAlpha = masterA * dateU;
    ctx.font = `500 22px ${FONTS.serifSC}`;
    // 测量展开字距后的精致日期宽度
    const chars = Array.from(dt);
    const track = 4.2;
    const widths = chars.map((ch) => ctx.measureText(ch).width);
    const totalTextW = widths.reduce((sum, w) => sum + w, 0) + track * Math.max(0, chars.length - 1);

    const pillW = totalTextW + 52;
    const pillH = 38;
    const pillX = 960 - pillW * 0.5;
    const pillY = dy - pillH * 0.5;

    // 两侧对称渐隐香槟金翼线 + 迷你星芒
    const wingLen = 78 * dateEase;
    for (const sgn of [-1, 1]) {
      const xStart = 960 + sgn * (pillW * 0.5 + 14);
      const xEnd = xStart + sgn * wingLen;
      const wg = ctx.createLinearGradient(xStart, dy, xEnd, dy);
      wg.addColorStop(0, 'rgba(255, 226, 162, 0.72)');
      wg.addColorStop(1, 'rgba(255, 226, 162, 0)');
      ctx.strokeStyle = wg;
      ctx.lineWidth = 1.25;
      ctx.beginPath();
      ctx.moveTo(xStart, dy);
      ctx.lineTo(xEnd, dy);
      ctx.stroke();
      drawTinyGoldStar(ctx, xStart - sgn * 4, dy, 5.2 * dateEase, '#ffe5a8');
    }

    // 微透深蓝星夜磨砂胶囊 + 纤细鎏金双光边
    roundRectPath(ctx, pillX, pillY, pillW, pillH, pillH * 0.5);
    ctx.fillStyle = 'rgba(12, 20, 40, 0.44)';
    ctx.fill();
    ctx.strokeStyle = 'rgba(255, 224, 158, 0.58)';
    ctx.lineWidth = 1.15;
    ctx.stroke();

    // 逐字微间距绘制日期文字（电影海报名牌级呼吸感）
    ctx.shadowColor = 'rgba(255, 208, 128, 0.55)';
    ctx.shadowBlur = 12;
    ctx.fillStyle = '#fde6b8';
    ctx.textAlign = 'left';
    let curX = 960 - totalTextW * 0.5;
    for (let i = 0; i < chars.length; i++) {
      ctx.fillText(chars[i], curX, dy + 1);
      curX += widths[i] + track;
    }
    ctx.restore();
  }

  // 1. 星尘金辉主标题（克制轻盈上浮 + 微幅缩放舒展）
  if (headU > 0.01) {
    ctx.save();
    ctx.globalAlpha = masterA * headU;
    ctx.translate(960, centerY + baseOffset + lerp(16, 0, headEase));
    const hs = lerp(0.978, 1.0, headEase);
    ctx.scale(hs, hs);
    ctx.shadowColor = 'rgba(255, 198, 108, 0.78)';
    ctx.shadowBlur = 26;
    ctx.fillStyle = '#fff3d1';
    ctx.font = `700 66px ${FONTS.serifSC}`;
    ctx.fillText(headline, 0, 0);
    ctx.restore();
  }

  // 2. 中心四角星芒 + 对称渐隐香槟金分割线（由中点向两侧温柔舒展）
  if (lineU > 0.01) {
    const ly = centerY + baseOffset + 54;
    const hw = 228 * lineU;
    ctx.save();
    ctx.globalAlpha = masterA * lineU;
    ctx.shadowColor = 'rgba(255, 224, 163, 0.62)';
    ctx.shadowBlur = 10;
    for (const sgn of [-1, 1]) {
      const lg = ctx.createLinearGradient(960 + sgn * 14, ly, 960 + sgn * hw, ly);
      lg.addColorStop(0, 'rgba(255, 228, 168, 0.82)');
      lg.addColorStop(1, 'rgba(255, 228, 168, 0)');
      ctx.strokeStyle = lg;
      ctx.lineWidth = 1.4;
      ctx.beginPath();
      ctx.moveTo(960 + sgn * 14, ly);
      ctx.lineTo(960 + sgn * hw, ly);
      ctx.stroke();
    }
    drawTinyGoldStar(ctx, 960, ly, 6.2 * lineU, '#fff0c4');
    ctx.restore();
  }

  // 3. 诺言副标题（慢半拍柔和上浮）
  if (promU > 0.01) {
    ctx.save();
    ctx.globalAlpha = masterA * promU;
    ctx.shadowColor = 'rgba(8, 14, 28, 0.85)';
    ctx.shadowBlur = 14;
    ctx.fillStyle = '#f4ead8';
    ctx.font = `400 28px ${FONTS.serifSC}`;
    ctx.fillText(promise, 960, centerY + baseOffset + 96 + lerp(12, 0, promEase));
    ctx.restore();
  }

  // 4. 可选专属情话槽位
  if (hasExtra && extraU > 0.01) {
    ctx.save();
    ctx.globalAlpha = masterA * extraU;
    ctx.shadowColor = 'rgba(8, 14, 28, 0.85)';
    ctx.shadowBlur = 14;
    ctx.fillStyle = '#ffd9cf';
    ctx.font = `400 25px ${FONTS.serifSC}`;
    ctx.fillText(extraLoveNote.trim(), 960, centerY + baseOffset + 144 + lerp(10, 0, extraEase));
    ctx.restore();
  }
  ctx.restore();
}
