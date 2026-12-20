/**
 * 跨画风双人角色渲染器 (`src/rig/couple.js`)
 *
 * 已完整适配用户指定的精细 SVG 绘本风角色建模 (`svg.html`)，并全面扩展至全片 18 幕动态骨骼、
 * 四季换装与 6 种跨画风渲染模式（illustration / watercolor / sunset_impasto / ink_silhouette / amber_ghost）：
 * 1. 全线采用暖巧克力手绘墨线 (`#52362B`) + 三段式水彩渐变肤色/发色/服饰；
 * 2. 女主辣条：深栗焦糖微卷长发 + 轻盈空气八字刘海 + 呆毛 + 琥珀双高光大眼 + 柔和腮红 +
 *    招牌淡紫奶油云朵针织开衫 + 奶油黄百褶裙 + 白色罗纹中筒袜与小白鞋 + 招手五指手掌（零项链/零纹身）；
 * 3. 男主十五：蓬松黑棕微碎短发 + 摩卡发丝高光 + 剑眉温润双眸 + **细框方形金属眼镜（镜片柔光与斜高光）** +
 *    招牌燕麦色雾霾蓝翻领衬衫外套 + 卡其褶皱长裤与小白鞋。
 */

import { TAU } from '../beat/timeline.js';
import { CHARACTER_ANCHORS, PALETTES, getWardrobe } from './wardrobe.js';
import { solveCharacterPose } from './pose.js';

/** 绘制平滑圆角胶囊肢体（零关节内凹空洞，支持柔和水彩渐变与暖巧克力墨线） */
function drawCapsuleLimb(ctx, x1, y1, x2, y2, w1, w2, fill, stroke = null, lw = 1.65) {
  const dx = x2 - x1;
  const dy = y2 - y1;
  const len = Math.hypot(dx, dy) || 1;
  const nx = -dy / len;
  const ny = dx / len;
  const angLeft = Math.atan2(ny, nx);
  const angRight = Math.atan2(-ny, -nx);

  ctx.beginPath();
  ctx.moveTo(x1 + nx * w1 * 0.5, y1 + ny * w1 * 0.5);
  ctx.lineTo(x2 + nx * w2 * 0.5, y2 + ny * w2 * 0.5);
  ctx.arc(x2, y2, w2 * 0.5, angLeft, angRight, true);
  ctx.lineTo(x1 - nx * w1 * 0.5, y1 - ny * w1 * 0.5);
  ctx.arc(x1, y1, w1 * 0.5, angRight, angLeft, true);
  ctx.closePath();
  ctx.fillStyle = fill;
  ctx.fill();
  if (stroke) {
    ctx.strokeStyle = stroke;
    ctx.lineWidth = lw;
    ctx.stroke();
  }
}

/** 绘制无缝双段弯曲肢体（单路径包络，彻底消除膝盖与手肘处的内部截断线，完美还原 svg.html 流畅裤管与衣袖） */
function drawSeamlessLimb(ctx, x0, y0, x1, y1, x2, y2, w0, w1, w2, fill, stroke = null, lw = 1.65) {
  const dx1 = x1 - x0;
  const dy1 = y1 - y0;
  const len1 = Math.hypot(dx1, dy1) || 1;
  const n1x = -dy1 / len1;
  const n1y = dx1 / len1;

  const dx2 = x2 - x1;
  const dy2 = y2 - y1;
  const len2 = Math.hypot(dx2, dy2) || 1;
  const n2x = -dy2 / len2;
  const n2y = dx2 / len2;

  // 关节处平滑平均法线
  let mx = n1x + n2x;
  let my = n1y + n2y;
  const mLen = Math.hypot(mx, my) || 1;
  mx /= mLen;
  my /= mLen;
  // 限制大幅弯曲时的尖刺扩张
  const dot = Math.max(0.45, n1x * mx + n1y * my);
  const mw = Math.min(w1 * 1.25, w1 / dot);

  const angEndL = Math.atan2(n2y, n2x);
  const angEndR = Math.atan2(-n2y, -n2x);
  const angStartL = Math.atan2(n1y, n1x);
  const angStartR = Math.atan2(-n1y, -n1x);

  ctx.beginPath();
  ctx.moveTo(x0 + n1x * w0 * 0.5, y0 + n1y * w0 * 0.5);
  const l = x1 + mx * mw * .5, top = y1 + my * mw * .5;
  const right = x1 - mx * mw * .5, bottom = y1 - my * mw * .5;
  const bend = .27;
  ctx.lineTo(l+dx1*-bend,top+dy1*-bend);
  ctx.quadraticCurveTo(l,top,l+dx2*bend,top+dy2*bend);
  ctx.lineTo(x2+n2x*w2*.5,y2+n2y*w2*.5);
  ctx.arc(x2, y2, w2 * 0.5, angEndL, angEndR, true);
  ctx.lineTo(right+dx2*bend,bottom+dy2*bend);
  ctx.quadraticCurveTo(right,bottom,right-dx1*bend,bottom-dy1*bend);
  ctx.lineTo(x0-n1x*w0*.5,y0-n1y*w0*.5);
  ctx.arc(x0, y0, w0 * 0.5, angStartR, angStartL, true);
  ctx.closePath();
  ctx.fillStyle = fill;
  ctx.fill();
  if (stroke) {
    ctx.strokeStyle = stroke;
    ctx.lineWidth = lw;
    ctx.stroke();
  }
}

/** 构造三段式线性渐变（供肤色、发丝与服饰快速复用） */
function makeGrad(ctx, x0, y0, x1, y1, c0, c1, c2 = null) {
  const g = ctx.createLinearGradient(x0, y0, x1, y1);
  if (c2) {
    g.addColorStop(0.0, c0);
    g.addColorStop(0.58, c1);
    g.addColorStop(1.0, c2);
  } else {
    g.addColorStop(0.0, c0);
    g.addColorStop(1.0, c1);
  }
  return g;
}

function resolveStyleColors(who, outfit, styleMode) {
  const anchor = CHARACTER_ANCHORS[who];
  if (styleMode === 'sunset_impasto') {
    return {
      isSilhouette: true,
      fillBody: '#251726',
      fillSecondary: '#311d2d',
      skin: '#2c1a29',
      hair: '#1e121f',
      rimStroke: '#ffb76b',
      rimWidth: 2.2,
      glassesRim: '#ffdca8',
      glassesGlint: 'rgba(255, 240, 200, 0.94)',
    };
  }
  if (styleMode === 'ink_silhouette') {
    return {
      isSilhouette: true,
      fillBody: '#2b2826',
      fillSecondary: '#3a3531',
      skin: '#36312d',
      hair: '#1f1c1a',
      rimStroke: 'rgba(255, 224, 172, 0.65)',
      rimWidth: 1.5,
      glassesRim: '#d9dfe6',
      glassesGlint: 'rgba(255, 250, 240, 0.85)',
    };
  }
  if (styleMode === 'amber_ghost') {
    return {
      isSilhouette: true,
      fillBody: 'rgba(244, 188, 106, 0.44)',
      fillSecondary: 'rgba(255, 214, 145, 0.38)',
      skin: 'rgba(255, 226, 175, 0.48)',
      hair: 'rgba(218, 152, 74, 0.52)',
      rimStroke: 'rgba(255, 243, 204, 0.88)',
      rimWidth: 1.9,
      glassesRim: 'rgba(255, 248, 225, 0.92)',
      glassesGlint: 'rgba(255, 255, 255, 0.88)',
    };
  }

  return {
    isSilhouette: false,
    outline: styleMode === 'watercolor' ? CHARACTER_ANCHORS.inkSoft : CHARACTER_ANCHORS.ink,
    anchor,
    skinLight: anchor.skinLight,
    skin: anchor.skin,
    skinShadow: anchor.skinShadow,
    hairLight: anchor.hairLight,
    hairBase: anchor.hairBase,
    hairMid: anchor.hairMid || anchor.hairBase,
    hairDark: anchor.hairDark,
    hairHighlight: anchor.hairHighlight,
    top: outfit.top,
    topDark: outfit.topDark || outfit.top,
    outer: outfit.outer || null,
    outerLight: outfit.outerLight || outfit.outer || null,
    outerDark: outfit.outerDark || outfit.outer || null,
    collar: outfit.collar || null,
    collarLight: outfit.collarLight || outfit.collar || null,
    ribColor: outfit.ribColor || outfit.outerDark || null,
    cloudPatch: outfit.cloudPatch || null,
    bottom: outfit.bottom,
    bottomLight: outfit.bottomLight || outfit.bottom,
    bottomDark: outfit.bottomDark || outfit.bottom,
    pleatColor: outfit.pleatColor || outfit.bottomDark || outfit.bottom,
    heelTab: outfit.heelTab || null,
    socks: Boolean(outfit.socks),
    scarf: outfit.scarf || null,
    trim: outfit.trim || null,
    shoes: outfit.shoes,
    glassesRim: CHARACTER_ANCHORS.shiwu.glassesRim,
    glassesGlint: CHARACTER_ANCHORS.shiwu.glassesGlint,
  };
}

/** 绘制辣条后层深栗棕色自然波浪长发（还原 svg.html #latiao-hair-back 立体发尾卷度与纯侧颜后束逻辑） */
function drawLatiaoBackHair(ctx, p, pal) {
  const { head, hairWave, headTurn, dir } = p;
  const r = p.metrics.headR;
  const absTurn = Math.abs(headTurn);
  const [w0, w1, w2, w3] = hairWave;
  const stroke = pal.isSilhouette ? pal.rimStroke : pal.outline;
  const lw = pal.isSilhouette ? pal.rimWidth : 1.75;

  ctx.save();
  ctx.translate(head.x, head.y);

  const backFill = pal.isSilhouette
    ? pal.hair
    : makeGrad(ctx, 0, -r * 0.8, 0, r * 3.1, pal.hairMid, pal.hairDark);
  const curlFill = pal.isSilhouette
    ? pal.hair
    : makeGrad(ctx, -r, -r * 0.6, r, r * 2.8, pal.hairLight, pal.hairBase, pal.hairDark);

  // 纯侧颜模式（红石咀初吻、望海翼相拥）：长发柔美倾泻于脑后与背脊一侧，绝不向前遮挡脸庞或伴侣眼镜！
  if (absTurn > 0.72) {
    const backDir = -dir;
    ctx.beginPath();
    ctx.moveTo(backDir * r * 0.15, -r * 1.18);
    ctx.bezierCurveTo(
      backDir * r * 1.18, -r * 1.05,
      backDir * r * 1.56 + w1 * 0.45, r * 0.55,
      backDir * r * 1.48 + w2 * 0.75, r * 2.55
    );
    ctx.quadraticCurveTo(backDir * r * 0.85 + w3 * 0.75, r * 3.12, backDir * r * 0.28 + w2 * 0.55, r * 2.72);
    ctx.bezierCurveTo(backDir * r * 0.15 + w1 * 0.3, r * 1.65, -dir * r * 0.08, r * 0.65, backDir * r * 0.15, -r * 1.18);
    ctx.closePath();
    ctx.fillStyle = backFill;
    ctx.fill();
    ctx.strokeStyle = stroke;
    ctx.lineWidth = lw;
    ctx.stroke();
    ctx.restore();
    return;
  }

  // 饱满柔和的及胸偏长后发主体（优雅越过双肩，两侧自然内扣与外翘卷发梢）
  ctx.beginPath();
  ctx.moveTo(-r * 1.04, -r * 0.45);
  ctx.bezierCurveTo(
    -r * 1.44 + w0 * 0.25, r * 0.45,
    -r * 1.56 + w1 * 0.55, r * 1.65,
    -r * 1.28 + w2 * 0.85, r * 2.68
  );
  ctx.quadraticCurveTo(-r * 0.72 + w3 * 0.85, r * 3.18, -r * 0.08 + w3 * 0.75, r * 2.86);
  ctx.quadraticCurveTo(r * 0.62 + w3 * 0.85, r * 3.22, r * 1.24 + w2 * 0.85, r * 2.7);
  ctx.bezierCurveTo(
    r * 1.54 + w1 * 0.55, r * 1.65,
    r * 1.42 + w0 * 0.25, r * 0.42,
    r * 1.02, -r * 0.45
  );
  ctx.bezierCurveTo(r * 0.62, -r * 1.28, -r * 0.62, -r * 1.28, -r * 1.04, -r * 0.45);
  ctx.closePath();
  ctx.fillStyle = backFill;
  ctx.fill();
  ctx.strokeStyle = stroke;
  ctx.lineWidth = lw;
  ctx.stroke();

  // 左右两侧标志性自然波浪卷发梢（非剪影模式绘制发卷描边，剪影模式保持外轮廓整洁无杂线）
  if (!pal.isSilhouette) {
    for (const sgn of [-1, 1]) {
      ctx.beginPath();
      ctx.moveTo(sgn * r * 1.26 + w1 * 0.45, r * 1.62);
      ctx.bezierCurveTo(
        sgn * r * 1.62 + w2 * 0.7, r * 1.98,
        sgn * r * 1.58 + w2 * 0.85, r * 2.52,
        sgn * r * 1.18 + w3 * 0.8, r * 2.78
      );
      ctx.quadraticCurveTo(sgn * r * 1.32 + w2 * 0.65, r * 2.38, sgn * r * 1.06 + w1 * 0.4, r * 2.02);
      ctx.closePath();
      ctx.fillStyle = curlFill;
      ctx.fill();
      ctx.strokeStyle = stroke;
      ctx.lineWidth = lw * 0.9;
      ctx.stroke();
    }
  }
  ctx.restore();
}

/**
 * 绘制十五后发底层轮廓：
 * - `backHair === 'long'`（2023.08 悉尼 / 2024.03 蛇口 / 2024.08 东京）：日系蓬松微长后脑勺与自然层次后颈发尾；
 * - `backHair === 'short'`（2024.08 东京八広分别之后 2025.08–2026.10）：清爽推短收紧的后脑勺轮廓，利落露出耳后与后颈。
 */
function drawShiwuBackHair(ctx, p, pal, backHair = 'short') {
  const { head, headTilt, isFront, dir } = p;
  const r = p.metrics.headR;
  const isShort = backHair === 'short';

  ctx.save();
  ctx.translate(head.x, head.y);
  ctx.rotate(headTilt * 0.55);

  ctx.beginPath();
  if (isShort) {
    // 东京分别后：后脑勺明显剪短、贴合头骨收至耳中上方，利落露出耳后与后颈线条
    if (isFront) {
      ctx.moveTo(-r * 0.98, -r * 0.34);
      ctx.bezierCurveTo(-r * 1.02, -r * 0.04, -r * 0.96, r * 0.14, -r * 0.78, r * 0.24);
      ctx.quadraticCurveTo(0, r * 0.32, r * 0.78, r * 0.24);
      ctx.bezierCurveTo(r * 0.96, r * 0.14, r * 1.02, -r * 0.04, r * 0.98, -r * 0.34);
      ctx.quadraticCurveTo(0, -r * 1.4, -r * 0.98, -r * 0.34);
    } else {
      // 3/4 与纯侧颜视角：后脑勺侧（-dir）紧贴头骨高位收短至耳中上方，侧面轮廓干练利落
      ctx.scale(dir, 1); // +x 为面朝前侧，-x 为后脑勺侧
      ctx.moveTo(-r * 0.96, -r * 0.36);
      ctx.bezierCurveTo(-r * 1.01, -r * 0.08, -r * 0.94, r * 0.12, -r * 0.74, r * 0.24);
      ctx.quadraticCurveTo(-r * 0.18, r * 0.3, r * 0.74, r * 0.22);
      ctx.bezierCurveTo(r * 0.94, r * 0.1, r * 0.99, -r * 0.1, r * 0.96, -r * 0.36);
      ctx.quadraticCurveTo(0, -r * 1.4, -r * 0.96, -r * 0.36);
    }
  } else {
    // 东京及之前（2023.08 / 2024.03 / 2024.08）：蓬松略长的后脑勺与轻盈层次后颈发尾
    if (isFront) {
      ctx.moveTo(-r * 1.06, -r * 0.32);
      ctx.bezierCurveTo(-r * 1.16, r * 0.18, -r * 1.12, r * 0.68, -r * 0.92, r * 0.94);
      ctx.lineTo(-r * 0.86, r * 0.76);
      ctx.lineTo(-r * 0.64, r * 1.02);
      ctx.quadraticCurveTo(0, r * 1.06, r * 0.64, r * 1.02);
      ctx.lineTo(r * 0.86, r * 0.76);
      ctx.lineTo(r * 0.92, r * 0.94);
      ctx.bezierCurveTo(r * 1.12, r * 0.68, r * 1.16, r * 0.18, r * 1.06, -r * 0.32);
      ctx.quadraticCurveTo(0, -r * 1.48, -r * 1.06, -r * 0.32);
    } else {
      // 3/4 与侧颜视角：后脑勺侧（-x）蓬松略长并自然垂落至后颈发际线，与东京后短发形成清晰辨识
      ctx.scale(dir, 1); // +x 为面朝前侧，-x 为后脑勺侧
      ctx.moveTo(-r * 1.08, -r * 0.34);
      ctx.bezierCurveTo(-r * 1.24, r * 0.2, -r * 1.2, r * 0.72, -r * 0.96, r * 1.0);
      ctx.lineTo(-r * 0.86, r * 0.8);
      ctx.lineTo(-r * 0.56, r * 1.05);
      ctx.quadraticCurveTo(-r * 0.08, r * 0.98, r * 0.54, r * 0.66);
      ctx.lineTo(r * 0.78, r * 0.44);
      ctx.bezierCurveTo(r * 1.02, r * 0.24, r * 1.08, -r * 0.12, r * 0.98, -r * 0.34);
      ctx.quadraticCurveTo(-r * 0.04, -r * 1.48, -r * 1.08, -r * 0.34);
    }
  }
  ctx.closePath();
  ctx.fillStyle = pal.isSilhouette ? pal.hair : CHARACTER_ANCHORS.shiwu.hairBack;
  ctx.fill();
  ctx.strokeStyle = pal.isSilhouette ? pal.rimStroke : pal.outline;
  ctx.lineWidth = pal.isSilhouette ? pal.rimWidth * 0.85 : 1.7;
  ctx.stroke();
  ctx.restore();
}

/** 绘制辣条蓬松深栗微卷前发、四缕轻盈空气八字刘海、焦糖发丝高光与灵动呆毛（#latiao-hair-front） */
function drawLatiaoFrontHair(ctx, p, pal) {
  const { head, headTurn, headTilt, hairWave, dir } = p;
  const r = p.metrics.headR;
  const shift = headTurn * r * 0.38;
  const absTurn = Math.abs(headTurn);
  const w1 = hairWave[1] * 0.32;
  const stroke = pal.isSilhouette ? pal.rimStroke : pal.outline;
  const lw = pal.isSilhouette ? pal.rimWidth * 0.85 : 1.7;

  ctx.save();
  ctx.translate(head.x, head.y);
  ctx.rotate(headTilt * 0.55);

  const mainFill = pal.isSilhouette
    ? pal.hair
    : makeGrad(ctx, -r, -r * 1.3, r, r * 1.5, pal.hairLight, pal.hairBase, pal.hairDark);

  // 纯侧颜模式（红石咀初吻、望海翼相拥）：柔美侧颜发冠、额前微弧刘海与单侧垂肩鬓发，绝不遮挡侧颜亲吻鼻唇线！
  if (absTurn > 0.72) {
    ctx.beginPath();
    ctx.moveTo(-dir * r * 0.95, r * 0.4);
    ctx.bezierCurveTo(-dir * r * 1.12, -r * 0.62, -dir * r * 0.65, -r * 1.24, dir * r * 0.15, -r * 1.22);
    ctx.bezierCurveTo(dir * r * 0.78, -r * 1.18, dir * r * 0.98, -r * 0.65, dir * r * 0.96, -r * 0.16);
    ctx.quadraticCurveTo(dir * r * 0.58, -r * 0.45, dir * r * 0.25, -r * 0.32);
    ctx.quadraticCurveTo(dir * r * 0.05, r * 0.45, -dir * r * 0.25 + w1 * 0.35, r * 1.72);
    ctx.quadraticCurveTo(-dir * r * 0.78 + w1 * 0.3, r * 1.35, -dir * r * 0.95, r * 0.4);
    ctx.closePath();
    ctx.fillStyle = mainFill;
    ctx.fill();
    if (!pal.isSilhouette) {
      ctx.strokeStyle = stroke;
      ctx.lineWidth = lw;
      ctx.stroke();
      ctx.save();ctx.clip();ctx.scale(dir*r,r);
      ctx.lineWidth=.039;ctx.strokeStyle='rgba(255,212,152,.47)';
      ctx.beginPath();ctx.moveTo(.5,-1.16);ctx.bezierCurveTo(-.46,-1,-.75,.45,-.31,1.3);
      ctx.moveTo(.69,-1.15);ctx.quadraticCurveTo(.66,-.75,.92,-.37);ctx.stroke();
      ctx.restore();
    } else if (pal.rimStroke) {
      // 剪影模式仅沿受光顶弧与后背勾勒极细柔光边，画面干净高雅
      ctx.strokeStyle = pal.rimStroke;
      ctx.lineWidth = pal.rimWidth * 0.85;
      ctx.beginPath();
      ctx.moveTo(-dir * r * 0.95, r * 0.4);
      ctx.bezierCurveTo(-dir * r * 1.12, -r * 0.62, -dir * r * 0.65, -r * 1.24, dir * r * 0.15, -r * 1.22);
      ctx.bezierCurveTo(dir * r * 0.78, -r * 1.18, dir * r * 0.98, -r * 0.65, dir * r * 0.96, -r * 0.16);
      ctx.stroke();
    }
    ctx.restore();
    return;
  }

  // 顶部发冠与修饰脸型两侧波浪鬓发
  ctx.beginPath();
  ctx.moveTo(0, -r * 1.28);
  ctx.bezierCurveTo(-r * 0.9, -r * 1.28, -r * 1.34, -r * 0.65, -r * 1.32, r * 0.14);
  ctx.bezierCurveTo(-r * 1.3, r * 0.88, -r * 1.12 + w1 * 0.3, r * 1.48, -r * 0.92 + w1 * 0.45, r * 1.94);
  ctx.bezierCurveTo(-r * 0.78 + w1 * 0.25, r * 1.46, -r * 0.8, r * 0.9, -r * 0.88, r * 0.32);
  ctx.bezierCurveTo(-r * 0.92, -r * 0.06, -r * 0.72 + shift * 0.35, -r * 0.42, -r * 0.38 + shift * 0.45, -r * 0.56);
  ctx.quadraticCurveTo(shift * 0.48, -r * 0.24, r * 0.38 + shift * 0.45, -r * 0.56);
  ctx.bezierCurveTo(r * 0.72 + shift * 0.35, -r * 0.42, r * 0.92, -r * 0.06, r * 0.88, r * 0.32);
  ctx.bezierCurveTo(r * 0.8, r * 0.9, r * 0.78 + w1 * 0.25, r * 1.46, r * 0.92 + w1 * 0.45, r * 1.94);
  ctx.bezierCurveTo(r * 1.12 + w1 * 0.3, r * 1.48, r * 1.3, r * 0.88, r * 1.32, r * 0.14);
  ctx.bezierCurveTo(r * 1.34, -r * 0.65, r * 0.9, -r * 1.28, 0, -r * 1.28);
  ctx.closePath();
  ctx.fillStyle = mainFill;
  ctx.fill();
  ctx.strokeStyle = stroke;
  ctx.lineWidth = lw;
  ctx.stroke();

  // 四缕精致轻盈空气八字刘海（剪影模式下省去内部刘海描边，避免杂乱）
  if (!pal.isSilhouette) {
    const bangs = [
      [-0.56, -0.68, -0.78, -0.06, -0.44, -0.52],
      [-0.22, -0.74, -0.36, -0.1, -0.04, -0.64],
      [0.14, -0.72, 0.38, -0.1, 0.26, -0.68],
      [0.48, -0.66, 0.78, -0.06, 0.62, -0.62],
    ];
    for (const [x0, y0, tx, ty, x1, y1] of bangs) {
      ctx.beginPath();
      ctx.moveTo(x0 * r + shift * 0.45, y0 * r);
      ctx.quadraticCurveTo((x0 + tx) * 0.5 * r + shift * 0.48, (y0 + ty) * 0.52 * r, tx * r + shift * 0.5, ty * r);
      ctx.quadraticCurveTo((tx + x1) * 0.5 * r + shift * 0.48, (ty + y1) * 0.55 * r, x1 * r + shift * 0.45, y1 * r);
      ctx.closePath();
      ctx.fillStyle = mainFill;
      ctx.fill();
      ctx.strokeStyle = stroke;
      ctx.lineWidth = lw * 0.75;
      ctx.stroke();
    }

    ctx.save();ctx.scale(r,r);
    for(const side of [-1,1]){
      ctx.strokeStyle='rgba(245,177,107,.39)';
      ctx.lineWidth=.036;
      ctx.beginPath();ctx.moveTo(.08,-1.22);
      ctx.bezierCurveTo(side*.65,-1.14,side*1.5,-.44,side*.99+w1/r*.3,1.53);
      ctx.moveTo(side*.58,-1.08);ctx.quadraticCurveTo(side*1.17,-.71,side*1.12,.45);
      ctx.stroke();
    }
    ctx.restore();
    ctx.strokeStyle = pal.hairHighlight;
    ctx.lineWidth = 2.3;
    const hairAlpha = ctx.globalAlpha;
    ctx.globalAlpha = hairAlpha * 0.68;
    ctx.beginPath();
    ctx.moveTo(-r * 0.78, -r * 0.74);
    ctx.quadraticCurveTo(-r * 0.34, -r * 1.04, r * 0.14, -r * 0.96);
    ctx.stroke();
    ctx.lineWidth = 2.4;
    ctx.globalAlpha = hairAlpha * 0.58;
    ctx.beginPath();
    ctx.moveTo(r * 0.34, -r * 0.9);
    ctx.quadraticCurveTo(r * 0.68, -r * 0.8, r * 0.88, -r * 0.54);
    ctx.stroke();
    ctx.globalAlpha = hairAlpha;
  }

  // 头顶可爱小呆毛
  ctx.strokeStyle = pal.isSilhouette ? pal.rimStroke : pal.hairMid;
  ctx.lineWidth = 1.8;
  ctx.beginPath();
  ctx.moveTo(-r * 0.02, -r * 1.26);
  ctx.bezierCurveTo(r * 0.06, -r * 1.48, r * 0.26, -r * 1.5, r * 0.34, -r * 1.38);
  ctx.stroke();

  ctx.restore();
}

/** 绘制十五蓬松微碎黑短发 + 摩卡高光 + 银灰细框方形金属眼镜（#shiwu-hair-front + #shiwu-glasses） */
function drawShiwuHairAndGlasses(ctx, p, pal, backHair = 'short') {
  const { head, headTurn, headTilt, dir, isFront } = p;
  const r = p.metrics.headR;
  const shift = headTurn * r * .37;
  const absTurn = Math.abs(headTurn);
  const stroke = pal.isSilhouette ? pal.rimStroke : pal.outline;
  const lw = pal.isSilhouette ? pal.rimWidth * 0.85 : 1.75;
  const isShort = backHair === 'short';

  ctx.save();
  ctx.translate(head.x, head.y);
  ctx.rotate(headTilt * 0.55);

  // === 1. 【核心跨风格锚点】细框圆角方形金属眼镜（带柔和镜片反光底与斜向白色高光） ===
  const eyeY = r * 0.06;
  const frameCol = pal.isSilhouette ? pal.glassesRim :
    makeGrad(ctx,0,eyeY-8,0,eyeY+8,'#464553','#97a6b3','#535d6a');
  ctx.lineWidth = pal.isSilhouette ? 2.1 : 1.85;

  if (absTurn > 0.72) {
    // 纯侧颜（红石咀初吻、望海翼相拥）：精准侧面镜框 + 金属镜腿 + 镜片高光
    const fx = dir * r * 0.68;
    const gw = r * 0.38;
    const gh = r * 0.42;
    ctx.fillStyle = pal.isSilhouette ? 'rgba(255, 240, 210, 0.14)' : 'rgba(232, 244, 255, 0.3)';
    ctx.strokeStyle = frameCol;
    ctx.beginPath();
    ctx.roundRect(fx - (dir > 0 ? gw * 0.55 : gw * 0.45), eyeY - gh * 0.5, gw, gh, 4);
    ctx.fill();
    ctx.stroke();

    ctx.beginPath();
    ctx.moveTo(fx - dir * gw * 0.45, eyeY - gh * 0.14);
    ctx.lineTo(-dir * r * 0.16, eyeY - gh * 0.06);
    ctx.stroke();

    ctx.strokeStyle = pal.glassesGlint;
    ctx.lineWidth = 1.6;
    ctx.beginPath();
    ctx.moveTo(fx - gw * 0.12, eyeY + gh * 0.26);
    ctx.lineTo(fx + gw * 0.18, eyeY - gh * 0.24);
    ctx.stroke();
  } else {
    // 正面或 3/4 角度（还原 svg.html #shiwu-glasses 圆角矩形细框与斜纹镜片高光）
    const gw = r * 0.68;
    const gh = r * 0.48;
    const leftCx = shift - r * 0.42;
    const rightCx = shift + r * 0.42;
    const leftScale = headTurn < 0 ? .85 : 1;
    const rightScale = headTurn > 0 ? .85 : 1;
    const lW = gw * leftScale;
    const rW = gw * rightScale;

    const lensGrad = pal.isSilhouette
      ? 'rgba(255, 240, 210, 0.14)'
      : makeGrad(ctx, leftCx - lW * 0.5, eyeY - gh * 0.5, rightCx + rW * 0.5, eyeY + gh * 0.5,
        'rgba(255, 255, 255, 0.48)', 'rgba(255, 255, 255, 0.1)', 'rgba(220, 235, 245, 0.28)');

    ctx.fillStyle = lensGrad;
    ctx.strokeStyle = frameCol;
    ctx.beginPath();
    ctx.roundRect(leftCx - lW / 2, eyeY - gh / 2, lW, gh, 5);
    ctx.fill();
    ctx.stroke();
    ctx.beginPath();
    ctx.roundRect(rightCx - rW / 2, eyeY - gh / 2, rW, gh, 5);
    ctx.fill();
    ctx.stroke();

    // 柔和拱起金属鼻梁架与双侧镜腿
    ctx.beginPath();
    ctx.moveTo(leftCx + lW / 2, eyeY - 2);
    ctx.quadraticCurveTo((leftCx + lW / 2 + rightCx - rW / 2) * 0.5, eyeY - 6, rightCx - rW / 2, eyeY - 2);
    ctx.moveTo(leftCx - lW / 2, eyeY - 3);
    ctx.lineTo(-r * 0.96, eyeY - 1);
    ctx.moveTo(rightCx + rW / 2, eyeY - 3);
    ctx.lineTo(r * 0.96, eyeY - 1);
    ctx.stroke();

    // 标志性斜向白色镜片反光条纹
    ctx.strokeStyle = pal.glassesGlint;
    ctx.lineWidth = 1.7;
    ctx.beginPath();
    ctx.moveTo(leftCx - lW * 0.28, eyeY + gh * 0.34);
    ctx.lineTo(leftCx - lW * 0.02, eyeY - gh * 0.32);
    ctx.moveTo(rightCx - rW * 0.28, eyeY + gh * 0.34);
    ctx.lineTo(rightCx - rW * 0.02, eyeY - gh * 0.32);
    ctx.stroke();
  }

  // === 2. 蓬松微碎黑色短发（叠于镜框上沿自然交错；东京分别后后脑勺一侧收得更干练利落） ===
  const hairFill = pal.isSilhouette
    ? pal.hair
    : makeGrad(ctx, -r, -r * 1.4, r, r * 0.6, pal.hairLight, pal.hairBase, pal.hairDark);

  const trimLeft = isShort && !isFront && dir > 0;
  const trimRight = isShort && !isFront && dir < 0;
  const leftEdgeX = trimLeft ? -r * 0.96 : -r * 1.06;
  const leftEdgeY = trimLeft ? -r * 0.14 : -r * 0.02;
  const leftCrownX = trimLeft ? -r * 1.06 : -r * 1.18;
  const rightEdgeX = trimRight ? r * 0.96 : r * 1.06;
  const rightEdgeY = trimRight ? -r * 0.14 : -r * 0.02;
  const rightCrownX = trimRight ? r * 1.06 : r * 1.2;

  ctx.beginPath();
  ctx.moveTo(leftEdgeX, leftEdgeY);
  ctx.bezierCurveTo(leftCrownX, -r * 0.64, -r * 0.94, -r * 1.24, -r * 0.5, -r * 1.42);
  ctx.bezierCurveTo(-r * 0.28, -r * 1.56, -r * 0.06, -r * 1.58, r * 0.08, -r * 1.52);
  ctx.bezierCurveTo(r * 0.28, -r * 1.62, r * 0.62, -r * 1.5, r * 0.8, -r * 1.32);
  ctx.bezierCurveTo(r * 1.08, -r * 1.04, rightCrownX, -r * 0.52, rightEdgeX, rightEdgeY);
  // 蓬松参差微碎刘海发梢
  ctx.quadraticCurveTo(rightEdgeX * 0.88, -r * 0.44, r * 0.68 + shift * 0.3, -r * 0.68);
  ctx.quadraticCurveTo(r * 0.56 + shift * 0.35, -r * 0.45, r * 0.36 + shift * 0.4, -r * 0.32);
  ctx.quadraticCurveTo(r * 0.3 + shift * 0.38, -r * 0.58, r * 0.1 + shift * 0.4, -r * 0.75);
  ctx.quadraticCurveTo(-r * 0.04 + shift * 0.4, -r * 0.52, -r * 0.28 + shift * 0.4, -r * 0.32);
  ctx.quadraticCurveTo(-r * 0.32 + shift * 0.36, -r * 0.56, -r * 0.52 + shift * 0.3, -r * 0.72);
  ctx.quadraticCurveTo(leftEdgeX * 0.78 + shift * 0.2, -r * 0.48, leftEdgeX, leftEdgeY);
  ctx.closePath();
  ctx.fillStyle = hairFill;
  ctx.fill();
  ctx.strokeStyle = stroke;
  ctx.lineWidth = lw;
  ctx.stroke();

  // 顶部两簇活力碎发与柔和摩卡发丝高光弧线
  if (!pal.isSilhouette) {
    ctx.save();ctx.scale(r,r);
    ctx.strokeStyle='rgba(206,151,113,.42)';ctx.lineWidth=.032;
    ctx.beginPath();ctx.moveTo(-.97,-.46);ctx.quadraticCurveTo(-.89,-1.21,.06,-1.36);
    ctx.moveTo(.86,-.59);ctx.quadraticCurveTo(.65,-1.08,.25,-1.31);
    ctx.moveTo(.38,-1.36);ctx.quadraticCurveTo(.95,-1.1,.96,-.67);
    ctx.stroke();ctx.restore();
    ctx.strokeStyle = pal.hairHighlight;
    ctx.lineWidth = 1.8;
    const hairAlpha = ctx.globalAlpha;
    ctx.globalAlpha = hairAlpha * 0.65;
    ctx.beginPath();
    ctx.moveTo(-r * 0.64, -r * 1.02);
    ctx.quadraticCurveTo(-r * 0.22, -r * 1.24, r * 0.16, -r * 1.08);
    ctx.stroke();
    ctx.lineWidth = 2.3;
    ctx.globalAlpha = hairAlpha * 0.55;
    ctx.beginPath();
    ctx.moveTo(r * 0.34, -r * 1.04);
    ctx.quadraticCurveTo(r * 0.64, -r * 0.96, r * 0.82, -r * 0.74);
    ctx.stroke();
    ctx.globalAlpha = hairAlpha;
  }

  ctx.restore();
}

/** 绘制干净纤细脖颈（严格置于上衣领口/翻领/围巾后方、下颌下方，避免脖子遮盖衣领与围巾） */
function drawNeck(ctx, p, pal) {
  const { who, head } = p;
  const r = p.metrics.headR;
  const anchor = CHARACTER_ANCHORS[who];
  const stroke = pal.isSilhouette ? pal.rimStroke : pal.outline;
  const lw = pal.isSilhouette ? pal.rimWidth : 1.7;

  const neckW = who === 'latiao' ? 13.5 : 19.0;
  const neckTopY = head.y + r * 0.65;
  const neckBotY = p.shoulder.y + 18;

  ctx.save();
  ctx.beginPath();
  ctx.moveTo(head.x - neckW * 0.45, neckTopY);
  ctx.lineTo(head.x + neckW * 0.45, neckTopY);
  ctx.lineTo(p.shoulder.x + neckW * 0.55, neckBotY);
  ctx.lineTo(p.shoulder.x - neckW * 0.55, neckBotY);
  ctx.closePath();
  ctx.fillStyle = pal.isSilhouette
    ? pal.skin
    : makeGrad(ctx, head.x - neckW, neckTopY, head.x + neckW, neckBotY, pal.skinLight, pal.skin, pal.skinShadow);
  ctx.fill();

  // 下颌投射在颈部上缘的柔和暖影（裁切于颈部轮廓内）
  if (!pal.isSilhouette) {
    ctx.save();
    ctx.clip();
    ctx.fillStyle = anchor.neckShadow;
    ctx.globalAlpha *= 0.48;
    ctx.beginPath();
    ctx.ellipse(head.x, head.y + r * 1.07, neckW * 0.54, 6.2, 0, 0, TAU);
    ctx.fill();
    ctx.restore();
  }

  // 仅描左右两侧颈部外轮廓线，避免颈底出现切入衣领/胸口的横线
  ctx.beginPath();
  ctx.moveTo(head.x - neckW * 0.45, neckTopY);
  ctx.lineTo(p.shoulder.x - neckW * 0.55, neckBotY);
  ctx.moveTo(head.x + neckW * 0.45, neckTopY);
  ctx.lineTo(p.shoulder.x + neckW * 0.55, neckBotY);
  ctx.strokeStyle = stroke;
  ctx.lineWidth = lw * 0.95;
  ctx.stroke();
  ctx.restore();
}

/** 绘制精致鹅蛋脸、小耳朵、琥珀/暖棕渐变大眼双高光、柔晕腮红与灵动笑颜 */
function drawHeadAndFace(ctx, p, pal) {
  const { who, head, headTurn, headTilt, dir, eyeBlink, isUpbeat, isLaugh, action } = p;
  const r = p.metrics.headR;
  const anchor = CHARACTER_ANCHORS[who];
  const stroke = pal.isSilhouette ? pal.rimStroke : pal.outline;
  const lw = pal.isSilhouette ? pal.rimWidth : 1.7;

  // === 1. 脸部轮廓与可爱双耳（覆盖于脖颈上端之前，自然呈现下颌立体遮挡） ===
  ctx.save();
  ctx.translate(head.x, head.y);
  ctx.rotate(headTilt * 0.55);

  const absTurn = Math.abs(headTurn);
  const skinFill = pal.isSilhouette
    ? pal.skin
    : makeGrad(ctx, -r, -r, r, r * 1.1, pal.skinLight, pal.skin, pal.skinShadow);

  // 左右小巧耳朵（非纯侧颜时两侧可见）
  if (absTurn <= 0.72) {
    for (const sgn of [-1, 1]) {
      ctx.beginPath();
      ctx.ellipse(sgn * r * 0.96, r * 0.12, r * 0.16, r * 0.22, sgn * 0.15, 0, TAU);
      ctx.fillStyle = skinFill;
      ctx.fill();
      ctx.strokeStyle = stroke;
      ctx.lineWidth = lw * 0.92;
      ctx.stroke();
    }
  }

  // 甜美鹅蛋脸 / 阳光少年下颌弧线（纯侧颜采用原版圆润绘本轮廓与温柔鼻尖弧线）
  ctx.beginPath();
  if (absTurn > 0.72) {
    ctx.ellipse(0, 0, r * 0.88, r * 1.04, 0, 0, TAU);
    ctx.moveTo(dir * r * 0.78, -r * 0.08);
    ctx.quadraticCurveTo(dir * r * 1.06, r * 0.14, dir * r * 0.84, r * 0.26);
  } else {
    const fw = who === 'latiao' ? r * 0.94 : r * 0.96;
    ctx.moveTo(-fw, -r * 0.24);
    ctx.bezierCurveTo(-fw, -r * 1.18, fw, -r * 1.18, fw, -r * 0.24);
    ctx.bezierCurveTo(fw, r * 0.52, fw * 0.62, r * 1.04, 0, r * 1.12);
    ctx.bezierCurveTo(-fw * 0.62, r * 1.04, -fw, r * 0.52, -fw, -r * 0.24);
    ctx.closePath();
  }
  ctx.fillStyle = skinFill;
  ctx.fill();
  ctx.strokeStyle = stroke;
  ctx.lineWidth = lw;
  ctx.stroke();

  // === 3. 非剪影模式下的精致五官（100% 还原 svg.html 温暖绘本表情） ===
  if (!pal.isSilhouette) {
    const shift = headTurn * r * .37;
    const eyeY = r * 0.08;

    if (absTurn > 0.72) {
      // 纯侧颜柔美微合眼与温柔浅笑
      const ex = dir * r * 0.48;
      ctx.strokeStyle = anchor.lash || anchor.brow;
      ctx.lineWidth = 2.0;
      ctx.beginPath();
      ctx.moveTo(ex - dir * 5, eyeY - 1);
      ctx.quadraticCurveTo(ex + dir * 2, eyeY + 3, ex + dir * 8, eyeY);
      ctx.stroke();

      ctx.strokeStyle = anchor.lipGentle || anchor.lip;
      ctx.lineWidth = 1.7;
      ctx.beginPath();
      ctx.moveTo(dir * r * 0.68, r * 0.52);
      ctx.quadraticCurveTo(dir * r * 0.52, r * 0.58, dir * r * 0.42, r * 0.49);
      ctx.stroke();
    } else {
      // 柔和羽化玫瑰腮红（无硬边，模拟 svg.html blur-blush）
      const blushY = r * 0.44;
      const blushAlpha = who === 'latiao' ? 0.54 : 0.32;
      for (const sgn of [-1, 1]) {
        const bx = shift*.55 + sgn*r*.53;
        const br = who === 'latiao' ? r * 0.3 : r * 0.25;
        const bg = ctx.createRadialGradient(bx, blushY, 1, bx, blushY, br);
        bg.addColorStop(0, who === 'latiao' ? `rgba(246, 158, 158, ${blushAlpha})` : `rgba(242, 164, 150, ${blushAlpha})`);
        bg.addColorStop(1, 'rgba(246, 158, 158, 0)');
        ctx.fillStyle = bg;
        ctx.beginPath();
        ctx.ellipse(bx, blushY, br * 1.18, br * 0.72, 0, 0, TAU);
        ctx.fill();
      }

      // 左右双眸与精致眉形
      const eyeSpread = who === 'latiao' ? r * 0.44 : r * 0.42;
      for (const sgn of [-1, 1]) {
        const ex = shift + sgn * eyeSpread;
        // 眉毛
        ctx.strokeStyle = anchor.brow;
        ctx.lineWidth = who === 'latiao' ? 1.8 : 2.5;
        ctx.beginPath();
        ctx.moveTo(ex - r * 0.2, eyeY - r * 0.36);
        ctx.quadraticCurveTo(ex, eyeY - r * 0.45, ex + r * 0.2, eyeY - r * 0.35);
        ctx.stroke();

        // 眨眼 / 开心弯眼 / 琥珀暖棕渐变大眼双高光
        if (eyeBlink < 0.25) {
          ctx.strokeStyle = anchor.lash || anchor.brow;
          ctx.lineWidth = 2.2;
          ctx.beginPath();
          ctx.moveTo(ex - r * 0.2, eyeY + 1);
          ctx.quadraticCurveTo(ex, eyeY + r * 0.12, ex + r * 0.2, eyeY + 1);
          ctx.stroke();
        } else if (isLaugh) {
          ctx.strokeStyle = anchor.lash || anchor.brow;
          ctx.lineWidth = 2.4;
          ctx.beginPath();
          ctx.moveTo(ex - r * 0.2, eyeY + r * 0.04);
          ctx.quadraticCurveTo(ex, eyeY - r * 0.16, ex + r * 0.2, eyeY + r * 0.04);
          ctx.stroke();
        } else {
          const rx = r*(who==='latiao'?.22:.175)*(1-Math.max(0,sgn*headTurn)*.22);
          const ry = r*(who==='latiao'?.22:.17)*Math.max(.18,eyeBlink);
          // 纯白眼白
          ctx.fillStyle = '#FFFFFF';
          ctx.beginPath();
          ctx.ellipse(ex, eyeY, rx, ry, 0, 0, TAU);
          ctx.fill();

          // 琥珀/暖棕三段渐变虹膜
          const ix = ex - sgn * r * .015+p.gazeX;
          const iy = eyeY + r * .015+p.gazeY;
          const irx = rx * 0.78;
          const iry = ry * 0.84;
          ctx.fillStyle = makeGrad(ctx, ix, iy - iry, ix, iy + iry, anchor.irisTop, anchor.irisMid, anchor.irisBot);
          ctx.beginPath();
          ctx.ellipse(ix, iy, irx, iry, 0, 0, TAU);
          ctx.fill();
          ctx.strokeStyle = anchor.irisTop;
          ctx.lineWidth = 1.0;
          ctx.stroke();

          // 深邃瞳孔
          ctx.fillStyle = who === 'latiao' ? '#2E1609' : '#1B0E08';
          ctx.beginPath();
          ctx.ellipse(ix,iy,irx*.52,iry*.67,0,0,TAU);
          ctx.fill();

          // 标志性双白色星光高光（一大一小，灵魂神韵！）
          ctx.fillStyle = '#FFFFFF';
          ctx.beginPath();
          ctx.arc(ix - irx * 0.36, iy - iry * 0.38, irx * 0.35, 0, TAU);
          ctx.fill();
          ctx.beginPath();
          ctx.arc(ix + irx * 0.38, iy + iry * 0.34, irx * 0.18, 0, TAU);
          ctx.fill();

          // 浓密微弯上睫毛线（辣条眼尾带俏皮小翘睫）
          ctx.strokeStyle = anchor.lash || anchor.brow;
          ctx.lineWidth = who === 'latiao' ? 2.6 : 2.2;
          ctx.beginPath();
          ctx.moveTo(ex - rx * 1.12, eyeY - ry * 0.28);
          ctx.bezierCurveTo(ex - rx * 0.5, eyeY - ry * 1.16, ex + rx * 0.5, eyeY - ry * 1.16, ex + rx * 1.12, eyeY - ry * 0.28);
          ctx.stroke();

          if (who === 'latiao') {
            ctx.lineWidth = 1.65;
            ctx.beginPath();
            ctx.moveTo(ex + sgn * rx * 1.05, eyeY - ry * 0.36);
            ctx.lineTo(ex + sgn * rx * 1.38, eyeY - ry * 0.56);
            ctx.stroke();
          }
        }
      }

      // 精致小巧鼻尖 / 挺拔鼻梁暗示
      ctx.strokeStyle = anchor.noseStroke;
      ctx.lineWidth = 1.35;
      ctx.beginPath();
      if (who === 'latiao') {
        ctx.moveTo(shift, r * 0.3);
        ctx.quadraticCurveTo(shift + 2.2, r * 0.38, shift - 1.2, r * 0.42);
      } else {
        ctx.moveTo(shift, r * 0.18);
        ctx.lineTo(shift, r * 0.38);
        ctx.quadraticCurveTo(shift + 2, r * 0.44, shift - 2, r * 0.46);
      }
      ctx.stroke();

      // 灵动微笑嘴型（开心灿烂露齿笑 vs 温润抿嘴笑）
      const mouthY = r * 0.62;
      if ((who === 'latiao' && isUpbeat && action !== 'walk_phone') || (who === 'shiwu' && isLaugh)) {
        const mw = r * 0.22;
        const mh = r * 0.28;
        ctx.beginPath();
        ctx.moveTo(shift - mw, mouthY);
        ctx.quadraticCurveTo(shift, mouthY + 3, shift + mw, mouthY);
        ctx.bezierCurveTo(shift + mw * 0.92, mouthY + mh, shift + mw * 0.35, mouthY + mh * 1.12, shift, mouthY + mh * 1.12);
        ctx.bezierCurveTo(shift - mw * 0.35, mouthY + mh * 1.12, shift - mw * 0.92, mouthY + mh, shift - mw, mouthY);
        ctx.closePath();
        ctx.fillStyle = who === 'latiao' ? anchor.lip : anchor.lipLaugh;
        ctx.fill();
        ctx.strokeStyle = stroke;
        ctx.lineWidth = 1.4;
        ctx.stroke();

        // 洁白上齿微光与粉嫩舌尖
        ctx.fillStyle = '#FFFFFF';
        ctx.beginPath();
        ctx.moveTo(shift - mw * 0.82, mouthY + 1);
        ctx.quadraticCurveTo(shift, mouthY + 3.5, shift + mw * 0.82, mouthY + 1);
        ctx.lineTo(shift + mw * 0.72, mouthY + 5);
        ctx.quadraticCurveTo(shift, mouthY + 6.5, shift - mw * 0.72, mouthY + 5);
        ctx.closePath();
        ctx.fill();

        if (who === 'latiao') {
          ctx.fillStyle = anchor.tongue;
          ctx.beginPath();
          ctx.ellipse(shift, mouthY + mh * 0.86, mw * 0.46, mh * 0.24, 0, 0, TAU);
          ctx.fill();
        }
      } else {
        ctx.strokeStyle = who === 'latiao' ? anchor.lipGentle : anchor.lip;
        ctx.lineWidth = 1.8;
        ctx.beginPath();
        ctx.moveTo(shift - r * 0.22, mouthY + 2);
        ctx.quadraticCurveTo(shift, mouthY + r * 0.16, shift + r * 0.22, mouthY + 2);
        ctx.stroke();
      }
    }
  }

  ctx.restore();
}

/** 绘制精致白色罗纹袜与绘本风圆润小白鞋/冬靴（还原 svg.html 鞋尾色块、厚底与交叉鞋带） */
function drawSculptedFootwear(ctx, leg, who, outfit, pal, dir) {
  const stroke = pal.isSilhouette ? pal.rimStroke : pal.outline;
  const lw = pal.isSilhouette ? pal.rimWidth * 0.85 : 1.7;
  const isBareLeg = outfit.garment === 'svg_cardigan_skirt' || outfit.garment === 'summer_pleated_skirt' || outfit.garment === 'summer_dress';

  // 1. 白色罗纹中筒袜（仅辣条裙装时露腿显示）
  if (!pal.isSilhouette && pal.socks && isBareLeg) {
    const sx0 = leg.mx + (leg.ex - leg.mx) * 0.62;
    const sy0 = leg.my + (leg.ey - leg.my) * 0.62;
    drawCapsuleLimb(ctx, sx0, sy0, leg.ex, leg.ey - 2, 14.5, 13.5, '#FAF8F5', stroke, lw * 0.9);
    // 罗纹细竖纹
    ctx.strokeStyle = '#E0D8CE';
    ctx.lineWidth = 1.0;
    ctx.beginPath();
    ctx.moveTo(sx0 - 3, sy0 + 4);
    ctx.lineTo(leg.ex - 3, leg.ey - 4);
    ctx.moveTo(sx0 + 3, sy0 + 4);
    ctx.lineTo(leg.ex + 3, leg.ey - 4);
    ctx.stroke();
  }

  // 2. 圆润精致小白鞋 / 冬季短靴
  ctx.save();
  ctx.translate(leg.ex, leg.ey + 4);
  const footDir = dir === 0 ? 1 : dir;
  const shoeLen = who === 'shiwu' ? 28 : 24;
  const shoeH = who === 'shiwu' ? 14 : 13;

  const shoeFill = pal.isSilhouette
    ? pal.fillBody
    : makeGrad(ctx, 0, -shoeH, 0, 4, outfit.garment==='winter_coat'?'#82604b':'#fff',pal.shoes, outfit.garment==='winter_coat'?'#38262a':'#e5dcd0');

  ctx.beginPath();
  ctx.moveTo(-footDir * shoeLen * 0.36, -shoeH * 0.88);
  ctx.lineTo(footDir * shoeLen * 0.24, -shoeH * 0.84);
  ctx.bezierCurveTo(footDir * shoeLen * 0.72, -shoeH * 0.56, footDir * shoeLen * 0.88, -shoeH * 0.14, footDir * shoeLen * 0.82, 2);
  ctx.bezierCurveTo(footDir * shoeLen * 0.5, 6, -footDir * shoeLen * 0.26, 6, -footDir * shoeLen * 0.4, 2);
  ctx.bezierCurveTo(-footDir * shoeLen * 0.48, -shoeH * 0.25, -footDir * shoeLen * 0.44, -shoeH * 0.65, -footDir * shoeLen * 0.36, -shoeH * 0.88);
  ctx.closePath();
  ctx.fillStyle = shoeFill;
  ctx.fill();
  ctx.strokeStyle = stroke;
  ctx.lineWidth = lw;
  ctx.stroke();

  if (!pal.isSilhouette) {
    // 辣条小白鞋淡紫/浅蓝装饰鞋尾贴片
    if (pal.heelTab) {
      ctx.fillStyle = pal.heelTab;
      ctx.beginPath();
      ctx.roundRect(-footDir * shoeLen * 0.42 - (footDir < 0 ? 8 : 0), -shoeH * 0.82, 8, shoeH * 0.62, 3);
      ctx.fill();
    }
    // 暖米白橡胶厚鞋底边线
    ctx.strokeStyle = outfit.garment==='winter_coat'?'#352123':'#DDD5CB';
    ctx.lineWidth = 2.8;
    ctx.beginPath();
    ctx.moveTo(-footDir * shoeLen * 0.36, 1.5);
    ctx.quadraticCurveTo(footDir * shoeLen * 0.22, 4.5, footDir * shoeLen * 0.78, 1.5);
    ctx.stroke();
    // 精致斜向鞋带小横纹
    ctx.strokeStyle = '#8C7466';
    ctx.lineWidth = 1.25;
    ctx.beginPath();
    ctx.moveTo(footDir * 2, -shoeH * 0.58);
    ctx.lineTo(footDir * 9, -shoeH * 0.42);
    ctx.moveTo(footDir * 5, -shoeH * 0.32);
    ctx.lineTo(footDir * 12, -shoeH * 0.18);
    ctx.stroke();
  }
  ctx.restore();
}

/** 绘制辣条纤细招手五指手掌（仅在招手/正面定妆时绽放 svg.html 标志性俏皮手感） */
function drawWavingHand(ctx, arm, pal, dir) {
  const ang = Math.atan2(arm.ey - arm.my, arm.ex - arm.mx);
  const stroke = pal.isSilhouette ? pal.rimStroke : pal.outline;
  ctx.save();
  ctx.translate(arm.ex, arm.ey);
  ctx.rotate(ang + Math.PI * 0.5);
  ctx.scale(dir >= 0 ? 1 : -1, 1);

  const fill = pal.isSilhouette ? pal.skin : makeGrad(ctx, -10, -24, 10, 4, pal.skinLight, pal.skin, pal.skinShadow);
  ctx.fillStyle = fill;
  ctx.strokeStyle = stroke;
  ctx.lineWidth = pal.isSilhouette ? pal.rimWidth * 0.75 : 1.5;

  // 圆润手掌与自然张开的五根纤细手指
  ctx.beginPath();
  ctx.ellipse(0, -6, 6.5, 7.5, 0, 0, TAU);
  ctx.fill();
  ctx.stroke();

  const fingers = [
    [-6.5, -8, -11.5, -14],
    [-4.2, -12, -6.5, -22],
    [-0.5, -13, -0.5, -24.5],
    [3.2, -12, 5.2, -22.5],
    [6.0, -9, 9.5, -16.5],
  ];
  for (const [x0, y0, x1, y1] of fingers) {
    drawCapsuleLimb(ctx, x0, y0, x1, y1, 3.2, 2.5, fill, stroke, pal.isSilhouette ? 1.0 : 1.25);
  }
  ctx.restore();
}

/** 绘制躯干、精细四季服饰（云朵开衫、百褶裙、雾霾蓝领外套、卡其褶皱裤、风衣与冬日大衣围巾） */
function drawTorsoAndGarments(ctx, p, outfit, pal) {
  const { who, shoulder, hip, leftLeg, rightLeg, leftArm, rightArm, hemSway, isFront, dir, action } = p;
  const m = p.metrics;
  const gType = outfit.garment || 'svg_overshirt';
  const stroke = pal.isSilhouette ? pal.rimStroke : pal.outline;
  const lw = pal.isSilhouette ? pal.rimWidth : 1.75;

  const isBareLegSkirt = gType === 'svg_cardigan_skirt' || gType === 'summer_pleated_skirt' || gType === 'summer_dress';
  const isLongCoat = gType === 'spring_trench' || gType === 'winter_coat' || gType === 'academy_cloak';
  const isShortSleeve = gType === 'summer_pleated_skirt' || gType === 'summer_dress' || gType === 'short_overshirt';

  // === 1. 双腿与裤管 / 膝盖柔痕 / 罗纹袜小白鞋 ===
  const drawSingleLeg = (leg, footDir) => {
    const thighW = who === 'latiao' ? (isBareLegSkirt ? 18 : 19) : 29;
    const kneeW = who === 'latiao' ? (isBareLegSkirt ? 14.5 : 16) : 25;
    const ankleW = who === 'latiao' ? (isBareLegSkirt ? 12 : 14) : 22;

    const legFill = pal.isSilhouette
      ? pal.fillBody
      : isBareLegSkirt
        ? makeGrad(ctx, leg.ox - 10, leg.oy, leg.ox + 10, leg.ey, '#FCE0CD', '#FFECE0', '#F2C4A9')
        : makeGrad(ctx, leg.ox - 14, leg.oy, leg.ox + 14, leg.ey, pal.bottomLight, pal.bottom, pal.bottomDark);

    // 使用单路径无缝四肢绘制，彻底消除膝盖处分段截断线
    drawSeamlessLimb(ctx, leg.ox, leg.oy, leg.mx, leg.my, leg.ex, leg.ey, thighW, kneeW, ankleW, legFill, stroke, lw);

    // 膝盖柔和立体小弧线（辣条露腿）或卡其长裤自然膝盖/裤脚褶皱（十五长裤）
    if (!pal.isSilhouette) {
      if (isBareLegSkirt) {
        ctx.strokeStyle = CHARACTER_ANCHORS.latiao.kneeStroke;
        ctx.lineWidth = 1.3;
        ctx.beginPath();
        ctx.moveTo(leg.mx - 4, leg.my);
        ctx.quadraticCurveTo(leg.mx, leg.my + 3, leg.mx + 4, leg.my - 0.5);
        ctx.stroke();
      } else if (who === 'shiwu') {
        ctx.strokeStyle = 'rgba(122, 98, 73, 0.48)';
        ctx.lineWidth = 1.3;
        ctx.beginPath();
        ctx.moveTo(leg.mx - 8, leg.my + 1);
        ctx.quadraticCurveTo(leg.mx, leg.my + 4.5, leg.mx + 8, leg.my);
        ctx.moveTo(leg.ex - 7, leg.ey - 10);
        ctx.quadraticCurveTo(leg.ex, leg.ey - 7, leg.ex + 7, leg.ey - 10);
        ctx.stroke();
      }
    }

    drawSculptedFootwear(ctx, leg, who, outfit, pal, footDir);
  };

  const backLeg = dir >= 0 ? leftLeg : rightLeg;
  const frontLeg = dir >= 0 ? rightLeg : leftLeg;
  const backArm = dir >= 0 ? leftArm : rightArm;
  const frontArm = dir >= 0 ? rightArm : leftArm;

  drawSingleLeg(backLeg, isFront ? -1 : dir);
  drawSingleLeg(frontLeg, isFront ? 1 : dir);

  // === 2. 手臂、无缝长袖、罗纹袖口与云朵拼色 ===
  const sleeveFill = (arm) => {
    if (pal.isSilhouette) return pal.fillSecondary;
    const base = pal.outer || pal.top;
    const light = pal.outerLight || base;
    const dark = pal.outerDark || pal.topDark || base;
    return makeGrad(ctx, arm.ox - 10, arm.oy, arm.ex + 10, arm.ey, light, base, dark);
  };
  const skinFillArm = (arm) =>
    pal.isSilhouette ? pal.skin : makeGrad(ctx, arm.mx, arm.my, arm.ex, arm.ey, pal.skinLight, pal.skin, pal.skinShadow);

  const drawSingleArm = (arm, isWavingArm = false) => {
    const uW = who === 'latiao' ? 15.5 : 21;
    const eW = who === 'latiao' ? 13.5 : 18.5;
    const wW = who === 'latiao' ? 11.5 : 15;
    const sFill = sleeveFill(arm);

    if (isShortSleeve) {
      drawCapsuleLimb(ctx, arm.ox, arm.oy, arm.mx, arm.my, uW, eW, sFill, stroke, lw * 0.92);
      drawCapsuleLimb(ctx, arm.mx, arm.my, arm.ex, arm.ey, eW * 0.82, wW * 0.8, skinFillArm(arm), stroke, lw * 0.85);
    } else {
      // 长袖采用单路径无缝弯曲衣袖，手肘完全流畅无截断线
      drawSeamlessLimb(ctx, arm.ox, arm.oy, arm.mx, arm.my, arm.ex, arm.ey, uW, eW, wW * 1.05, sFill, stroke, lw * 0.92);
      if (!pal.isSilhouette && pal.cloudPatch) {
        ctx.fillStyle = pal.cloudPatch;
        ctx.beginPath();
        ctx.ellipse((arm.ox + arm.mx) * 0.5, (arm.oy + arm.my) * 0.5, 6.2, 4.2, 0.3, 0, TAU);
        ctx.fill();
        ctx.beginPath();
        ctx.ellipse((arm.mx + arm.ex) * 0.5, (arm.my + arm.ey) * 0.5, 5.2, 3.8, -0.2, 0, TAU);
        ctx.fill();
      }
      if (!pal.isSilhouette && pal.ribColor) {
        const cx = arm.mx + (arm.ex - arm.mx) * 0.86;
        const cy = arm.my + (arm.ey - arm.my) * 0.86;
        drawCapsuleLimb(ctx, cx, cy, arm.ex, arm.ey, wW * 1.12, wW * 1.08, pal.ribColor, stroke, lw * 0.8);
      }
    }

    // 手掌（招手时绘出五指纤细招手手掌并与袖口无缝贴合）
    if (isWavingArm && who === 'latiao') {
      drawWavingHand(ctx, arm, pal, isFront ? -1 : dir);
    } else {
      const grip=['cheer','selfie','walk_phone','run_kite'].includes(action);
      ctx.save();
      ctx.translate(arm.ex,arm.ey);
      ctx.rotate(Math.atan2(arm.ey-arm.my,arm.ex-arm.mx)-Math.PI/2);
      const size=who==='latiao'?.85:1;
      ctx.scale((arm===leftArm?-1:1)*size,size*(grip?.74:1));
      ctx.fillStyle = pal.isSilhouette?pal.skin:makeGrad(ctx,-6,-1,6,8,pal.skinLight,pal.skin,pal.skinShadow);
      ctx.strokeStyle = stroke;
      ctx.lineWidth = lw*.87;
      ctx.beginPath();
      ctx.moveTo(-5,-4);ctx.bezierCurveTo(-5,0,-10,4,-8,6);
      ctx.quadraticCurveTo(-7,8,-5,5);ctx.bezierCurveTo(-6,14,4,16,6,8);
      ctx.quadraticCurveTo(8,4,5,-4);ctx.quadraticCurveTo(1,-6,-5,-4);
      ctx.fill();ctx.stroke();
      if(!pal.isSilhouette){
        ctx.strokeStyle=pal.anchor.noseStroke;ctx.lineWidth=.9;
        ctx.beginPath();ctx.moveTo(-2,7);ctx.lineTo(-2,11);ctx.moveTo(1,8);ctx.lineTo(1,12);ctx.stroke();
      }
      ctx.restore();
    }
  };

  if (!isFront) {
    drawSingleArm(backArm, false);
  }

  // === 2B. 脖颈层（置于后侧手臂与背发之前、所有上衣/连衣裙/翻领/围巾之后，彻底修正图层遮挡） ===
  drawNeck(ctx, p, pal);

  // === 3. 躯干主层与精细多层穿搭 ===
  const sw = isFront ? m.shoulderW * 0.54 : m.shoulderW * 0.36;
  const ww = isFront ? m.waistW * 0.52 : m.waistW * 0.36;
  const hw = isFront ? m.hipW * 0.56 : m.hipW * 0.4;

  // --- 3A. 辣条高腰奶油黄/雾霾蓝立体百褶裙（先绘裙身，再叠开衫下摆） ---
  if (gType === 'svg_cardigan_skirt' || gType === 'summer_pleated_skirt') {
    ctx.save();
    if(action==='sit_window'){
      ctx.translate(hip.x,hip.y);ctx.rotate(-dir*.83);ctx.translate(-hip.x,-hip.y);
    }
    const skirtLen = 78;
    const hemW = hw * 1.85;
    const skirtFill = pal.isSilhouette
      ? pal.fillBody
      : makeGrad(ctx, hip.x, hip.y, hip.x, hip.y + skirtLen, pal.bottomLight, pal.bottom, pal.bottomDark);

    ctx.beginPath();
    ctx.moveTo(hip.x - ww * 1.06, hip.y - 4);
    ctx.lineTo(hip.x + ww * 1.06, hip.y - 4);
    ctx.quadraticCurveTo(hip.x + hemW * 0.86 + hemSway * 0.35, hip.y + skirtLen * 0.52, hip.x + hemW + hemSway * 0.55, hip.y + skirtLen);
    ctx.quadraticCurveTo(hip.x + hemSway * 0.35, hip.y + skirtLen + 9, hip.x - hemW + hemSway * 0.45, hip.y + skirtLen);
    ctx.quadraticCurveTo(hip.x - hemW * 0.86 + hemSway * 0.25, hip.y + skirtLen * 0.52, hip.x - ww * 1.06, hip.y - 4);
    ctx.closePath();
    ctx.fillStyle = skirtFill;
    ctx.fill();
    ctx.strokeStyle = stroke;
    ctx.lineWidth = lw;
    ctx.stroke();

    // 百褶裙立体阴影折面与细密褶线（还原 svg.html #latiao-skirt）
    if (!pal.isSilhouette) {
      const pleats = [-0.66, -0.22, 0.24, 0.68];
      for (const frac of pleats) {
        const tx = hip.x + frac * ww * 0.92;
        const bx = hip.x + frac * hemW * 0.88 + hemSway * 0.45;
        ctx.fillStyle = pal.pleatColor;
        const pleatAlpha=ctx.globalAlpha;
        ctx.globalAlpha *= 0.78;
        ctx.beginPath();
        ctx.moveTo(tx, hip.y + 4);
        ctx.lineTo(bx - 5, hip.y + skirtLen + 2);
        ctx.lineTo(bx + 4.5, hip.y + skirtLen + 2);
        ctx.lineTo(tx + 4.5, hip.y + 4);
        ctx.closePath();
        ctx.fill();
        ctx.globalAlpha = pleatAlpha;

        ctx.strokeStyle = 'rgba(140, 115, 91, 0.62)';
        ctx.lineWidth = 1.15;
        ctx.beginPath();
        ctx.moveTo(tx, hip.y + 4);
        ctx.lineTo(bx - 4, hip.y + skirtLen + 1);
        ctx.stroke();
      }
      // 高腰平整腰头
      ctx.fillStyle = pal.bottomLight;
      ctx.strokeStyle = stroke;
      ctx.lineWidth = lw * 0.85;
      ctx.beginPath();
      ctx.roundRect(hip.x - ww * 1.08, hip.y - 6, ww * 2.16, 10, 3);
      ctx.fill();
      ctx.stroke();
    }
    ctx.restore();
  }

  // --- 3B. 连衣裙（杭州 / 澳门优雅收腰连衣长裙） ---
  if (gType === 'summer_dress') {
    const skirtLen = 104;
    const hemW = hw * 1.85;
    const dressFill = pal.isSilhouette
      ? pal.fillBody
      : makeGrad(ctx, shoulder.x, shoulder.y, shoulder.x, hip.y + skirtLen, pal.top, pal.bottom, pal.bottomDark);

    ctx.beginPath();
    ctx.moveTo(shoulder.x - sw * 0.86, shoulder.y + 2);
    ctx.quadraticCurveTo(shoulder.x, shoulder.y + 12, shoulder.x + sw * 0.86, shoulder.y + 2);
    ctx.lineTo(hip.x + ww * 0.95, hip.y);
    ctx.quadraticCurveTo(hip.x + hemW * 0.92 + hemSway * 0.35, hip.y + skirtLen * 0.55, hip.x + hemW + hemSway * 0.5, hip.y + skirtLen);
    ctx.quadraticCurveTo(hip.x + hemSway * 0.35, hip.y + skirtLen + 9, hip.x - hemW + hemSway * 0.45, hip.y + skirtLen);
    ctx.quadraticCurveTo(hip.x - hemW * 0.92 + hemSway * 0.25, hip.y + skirtLen * 0.55, hip.x - ww * 0.95, hip.y);
    ctx.closePath();
    ctx.fillStyle = dressFill;
    ctx.fill();
    ctx.strokeStyle = stroke;
    ctx.lineWidth = lw;
    ctx.stroke();

    if (!pal.isSilhouette && pal.collar) {
      // 精致撞色娃娃领/小翻领
      ctx.fillStyle = pal.collar;
      ctx.beginPath();
      ctx.ellipse(shoulder.x - 9, shoulder.y + 8, 10, 5, 0.35, 0, TAU);
      ctx.ellipse(shoulder.x + 9, shoulder.y + 8, 10, 5, -0.35, 0, TAU);
      ctx.fill();
      ctx.stroke();
    }
  } else {
    // --- 3C. 内搭纯白圆领 T 恤 / 柔棉内搭（弧形圆领自然环抱颈底） ---
    const innerFill = pal.isSilhouette
      ? pal.fillBody
      : makeGrad(ctx, shoulder.x - sw, shoulder.y, shoulder.x + sw, hip.y, '#FFFFFF', pal.top, pal.topDark);
    const colHalf = Math.min(sw * 0.58, who === 'latiao' ? 9.5 : 12.8);
    ctx.beginPath();
    ctx.moveTo(shoulder.x - sw, shoulder.y + 15);
    ctx.quadraticCurveTo(shoulder.x - sw, shoulder.y - 2, shoulder.x - colHalf, shoulder.y - 1);
    if (pal.isSilhouette) {
      ctx.lineTo(shoulder.x + colHalf, shoulder.y - 1);
    } else {
      ctx.quadraticCurveTo(shoulder.x, shoulder.y + 9, shoulder.x + colHalf, shoulder.y - 1);
    }
    ctx.quadraticCurveTo(shoulder.x + sw, shoulder.y - 2, shoulder.x + sw, shoulder.y + 15);
    ctx.lineTo(hip.x + ww * 1.05, hip.y + 4);
    ctx.lineTo(hip.x - ww * 1.05, hip.y + 4);
    ctx.closePath();
    ctx.fillStyle = innerFill;
    ctx.fill();
    ctx.strokeStyle = stroke;
    ctx.lineWidth = lw * 0.92;
    if (pal.isSilhouette) {
      // 剪影模式仅描外轮廓肩线与腰侧，并与 drawNeck 颈底宽度精确对接，让颈肩逆光金边无缝连贯
      const silNeckHalf = (who === 'latiao' ? 13.5 : 19.0) * 0.55;
      ctx.beginPath();
      ctx.moveTo(shoulder.x - silNeckHalf, shoulder.y - 1);
      ctx.quadraticCurveTo(shoulder.x - sw, shoulder.y - 2, shoulder.x - sw, shoulder.y + 15);
      ctx.lineTo(hip.x - ww * 1.05, hip.y + 4);
      ctx.moveTo(shoulder.x + silNeckHalf, shoulder.y - 1);
      ctx.quadraticCurveTo(shoulder.x + sw, shoulder.y - 2, shoulder.x + sw, shoulder.y + 15);
      ctx.lineTo(hip.x + ww * 1.05, hip.y + 4);
      ctx.stroke();
    } else {
      ctx.stroke();
    }

    if (!pal.isSilhouette) {
      // 内搭柔和衣褶线
      ctx.strokeStyle = 'rgba(218, 208, 198, 0.85)';
      ctx.lineWidth = 1.25;
      ctx.beginPath();
      ctx.moveTo(shoulder.x - ww * 0.52, (shoulder.y + hip.y) * 0.52);
      ctx.quadraticCurveTo(shoulder.x, (shoulder.y + hip.y) * 0.52 + 5, shoulder.x + ww * 0.52, (shoulder.y + hip.y) * 0.52);
      ctx.stroke();
    }
  }

  // --- 3D. 辣条招牌淡紫奶油云朵针织开衫（剪影模式下省去内部双襟分割线保持外剪影洁净） ---
  if (gType === 'svg_cardigan_skirt' && pal.outer && !pal.isSilhouette) {
    const cardFill = pal.isSilhouette
      ? pal.fillSecondary
      : makeGrad(ctx, shoulder.x - sw, shoulder.y, shoulder.x + sw, hip.y, pal.outerLight, pal.outer, pal.outerDark);

    for (const sgn of [-1, 1]) {
      ctx.beginPath();
      ctx.moveTo(shoulder.x + sgn * sw * 1.06, shoulder.y + 3);
      ctx.lineTo(shoulder.x + sgn * sw * 0.34, shoulder.y + 6);
      ctx.lineTo(hip.x + sgn * ww * 0.28, hip.y + 6);
      ctx.quadraticCurveTo(hip.x + sgn * ww * 0.85, hip.y + 9, hip.x + sgn * (ww * 1.18 + 3), hip.y + 2);
      ctx.closePath();
      ctx.fillStyle = cardFill;
      ctx.fill();
      ctx.strokeStyle = stroke;
      ctx.lineWidth = lw;
      ctx.stroke();

      if (!pal.isSilhouette) {
        ctx.save();ctx.clip();
        // 招牌奶油云朵软萌拼色块
        if (pal.cloudPatch) {
          ctx.fillStyle = pal.cloudPatch;
          ctx.beginPath();
          ctx.ellipse(shoulder.x + sgn * sw * 0.68, shoulder.y + 32, 9.5, 8.5, sgn * 0.2, 0, TAU);
          ctx.fill();
          ctx.beginPath();
          ctx.ellipse(shoulder.x + sgn * sw * 0.72, hip.y - 10, 8.5, 6.5, -sgn * 0.15, 0, TAU);
          ctx.fill();
        }
        // 罗纹下摆边
        ctx.fillStyle = pal.ribColor;
        ctx.fillRect(
          sgn < 0 ? hip.x - ww * 1.18 : hip.x + ww * 0.28,
          hip.y - 1,
          ww * 0.9,
          7
        );
        ctx.restore();
      }
    }

    // 4 颗温润木质小纽扣（沿右襟精致排布）
    if (!pal.isSilhouette) {
      ctx.fillStyle = PALETTES.latiao.woodButton;
      ctx.strokeStyle = stroke;
      ctx.lineWidth = 1.0;
      for (let b = 0; b < 4; b++) {
        const by = shoulder.y + 18 + b * 13.5;
        ctx.beginPath();
        ctx.arc(shoulder.x*(1-(by-shoulder.y)/(hip.y-shoulder.y)) + ww * 0.44, by, 2.3, 0, TAU);
        ctx.fill();
        ctx.stroke();
      }
    }
  }

  // --- 3E. 十五招牌燕麦色拼接雾霾蓝翻领衬衫外套（剪影模式下省去内部门襟分割线保持剪影纯洁） ---
  if ((gType === 'svg_overshirt' || gType === 'short_overshirt') && pal.outer && !pal.isSilhouette) {
    const shirtFill = pal.isSilhouette
      ? pal.fillSecondary
      : makeGrad(ctx, shoulder.x - sw, shoulder.y, shoulder.x + sw, hip.y + 14, pal.outerLight, pal.outer, pal.outerDark);
    const collarFill = pal.isSilhouette
      ? pal.fillBody
      : makeGrad(ctx, shoulder.x, shoulder.y - 6, shoulder.x, shoulder.y + 28, pal.collarLight || '#9AC1D9', pal.collar || '#7FAAC5');

    const hemDrop = 14;
    for (const sgn of [-1, 1]) {
      ctx.beginPath();
      ctx.moveTo(shoulder.x + sgn * sw * 1.08, shoulder.y + 4);
      ctx.lineTo(shoulder.x + sgn * sw * 0.36, shoulder.y + 2);
      ctx.lineTo(hip.x + sgn * ww * 0.28, hip.y + hemDrop);
      ctx.quadraticCurveTo(hip.x + sgn * ww * 0.85, hip.y + hemDrop + 3, hip.x + sgn * ww * 1.16, hip.y + hemDrop - 2);
      ctx.closePath();
      ctx.fillStyle = shirtFill;
      ctx.fill();
      ctx.strokeStyle = stroke;
      ctx.lineWidth = lw;
      ctx.stroke();

      // 标志性雾霾蓝竖向门襟饰边
      if (!pal.isSilhouette && pal.collar) {
        ctx.beginPath();
        ctx.moveTo(shoulder.x + sgn * sw * 0.44, shoulder.y + 3);
        ctx.lineTo(shoulder.x + sgn * sw * 0.28, shoulder.y + 3);
        ctx.lineTo(hip.x + sgn * ww * 0.2, hip.y + hemDrop);
        ctx.lineTo(hip.x + sgn * ww * 0.38, hip.y + hemDrop);
        ctx.closePath();
        ctx.fillStyle = collarFill;
        ctx.fill();
        ctx.strokeStyle = stroke;
        ctx.lineWidth = 1.25;
        ctx.stroke();
      }
    }

    if (!pal.isSilhouette) {
      // 门襟 4 颗米白小纽扣
      ctx.fillStyle = '#FAF4E6';
      ctx.strokeStyle = stroke;
      ctx.lineWidth = 1.0;
      for (let b = 0; b < 4; b++) {
        ctx.beginPath();
        ctx.arc(shoulder.x*(1-(24+b*20)/(hip.y+hemDrop-shoulder.y))-ww*.32, shoulder.y + 24 + b * 20, 2.2, 0, TAU);
        ctx.fill();
        ctx.stroke();
      }

      // 左胸带盖纽扣口袋
      const px = shoulder.x + sw * .86 - 16;
      const py = shoulder.y + 32;
      ctx.fillStyle = '#EFE4CE';
      ctx.strokeStyle = stroke;
      ctx.lineWidth = 1.3;
      ctx.beginPath();
      ctx.roundRect(px, py, 16, 22, [1, 1, 4, 4]);
      ctx.fill();
      ctx.stroke();
      ctx.fillStyle = '#FAF4E6';
      ctx.beginPath();
      ctx.moveTo(px, py);
      ctx.lineTo(px + 16, py);
      ctx.lineTo(px + 16, py + 6);
      ctx.lineTo(px + 8, py + 10);
      ctx.lineTo(px, py + 6);
      ctx.closePath();
      ctx.fill();
      ctx.stroke();

      // 标志性雾霾蓝双侧尖翻领
      if (pal.collar) {
        for (const sgn of [-1, 1]) {
          ctx.fillStyle = collarFill;
          ctx.strokeStyle = stroke;
          ctx.lineWidth = 1.5;
          ctx.beginPath();
          ctx.moveTo(shoulder.x + sgn * sw * 0.34, shoulder.y - 2);
          ctx.quadraticCurveTo(shoulder.x + sgn * sw * 0.58, shoulder.y + 8, shoulder.x + sgn * sw * 0.56, shoulder.y + 20);
          ctx.lineTo(shoulder.x + sgn * sw * 0.24, shoulder.y + 12);
          ctx.closePath();
          ctx.fill();
          ctx.stroke();
        }
      }
    }
  }

  // --- 3F. 长风衣 / 悉尼冬日毛呢大衣 / 原创学院披风 ---
  if (isLongCoat && pal.outer) {
    const coatLen = gType === 'academy_cloak' ? 116 : 112;
    const hemSpread = gType === 'academy_cloak' ? hw * 2.15 : hw * 1.52;
    const coatFill = pal.isSilhouette
      ? pal.fillSecondary
      : makeGrad(ctx, shoulder.x - sw, shoulder.y, shoulder.x + sw, hip.y + coatLen, pal.outerLight, pal.outer, pal.outerDark);

    ctx.beginPath();
    ctx.moveTo(shoulder.x - sw * 1.06, shoulder.y + 2);
    ctx.lineTo(shoulder.x + sw * 1.06, shoulder.y + 2);
    ctx.quadraticCurveTo(
      hip.x + hemSpread * 0.72 + hemSway * 0.35,
      hip.y + coatLen * 0.45,
      hip.x + hemSpread + hemSway * 0.65,
      hip.y + coatLen
    );
    ctx.quadraticCurveTo(
      hip.x + hemSway * 0.35,
      hip.y + coatLen + 8,
      hip.x - hemSpread + hemSway * 0.5,
      hip.y + coatLen
    );
    ctx.quadraticCurveTo(
      hip.x - hemSpread * 0.72 + hemSway * 0.25,
      hip.y + coatLen * 0.45,
      shoulder.x - sw * 1.06,
      shoulder.y + 2
    );
    ctx.closePath();
    ctx.fillStyle = coatFill;
    ctx.fill();
    ctx.strokeStyle = stroke;
    ctx.lineWidth = lw;
    ctx.stroke();
    if (!pal.isSilhouette) {
      ctx.save();ctx.clip();
      ctx.fillStyle=makeGrad(ctx,hip.x-hemSpread,hip.y,hip.x+hemSpread,hip.y,
        'rgba(85,44,35,.28)','rgba(255,237,196,.08)','rgba(72,33,28,.24)');
      ctx.fillRect(hip.x-80,shoulder.y-15,160,300);
      for(const side of [-1,1]){
        ctx.fillStyle='rgba(51,29,34,.11)';
        ctx.beginPath();
        ctx.moveTo(hip.x+side*ww*.7,hip.y-8);
        ctx.quadraticCurveTo(hip.x+side*ww*.55,hip.y+50,hip.x+side*hemSpread*.76,hip.y+coatLen+10);
        ctx.lineTo(hip.x+side*hemSpread*.42,hip.y+coatLen+10);ctx.fill();
      }
      ctx.restore();
    }

    if (!pal.isSilhouette) {
      // 翻领 V 口内露出的柔白内搭（自然衔接颈部与风衣领口）
      ctx.fillStyle = pal.top || '#FAF4E8';
      ctx.beginPath();
      ctx.moveTo(shoulder.x - sw * 0.34, shoulder.y + 2);
      ctx.quadraticCurveTo(shoulder.x, shoulder.y + 8, shoulder.x + sw * 0.34, shoulder.y + 2);
      ctx.lineTo(shoulder.x, shoulder.y + 25);
      ctx.closePath();
      ctx.fill();

      // 典雅翻领与前襟线 / 学院披风滚边（0 版权徽章）
      ctx.strokeStyle = pal.trim || stroke;
      ctx.lineWidth = gType === 'academy_cloak' ? 2.8 : 1.5;
      ctx.beginPath();
      ctx.moveTo(shoulder.x - sw * 0.35, shoulder.y + 3);
      ctx.lineTo(shoulder.x, shoulder.y + 26);
      ctx.lineTo(shoulder.x + sw * 0.35, shoulder.y + 3);
      ctx.moveTo(shoulder.x, shoulder.y + 26);
      ctx.lineTo(hip.x + hemSway * 0.35, hip.y + coatLen);
      ctx.stroke();

      // 大衣双排扣细节
      if (gType !== 'academy_cloak') {
        ctx.fillStyle = PALETTES.latiao.woodButton;
        for (let b = 0; b < 3; b++) {
          const by = shoulder.y + 42 + b * 24;
          ctx.beginPath();
          ctx.arc(shoulder.x - 8, by, 2.5, 0, TAU);
          ctx.fill();
          ctx.beginPath();
          ctx.arc(shoulder.x + 8, by, 2.5, 0, TAU);
          ctx.fill();
        }
      }
    }
  }

  // --- 3G. 2023.08 悉尼冬日蓬松保暖羊绒围巾 ---
  if (outfit.scarf) {
    const scarfCol = pal.isSilhouette ? pal.fillSecondary : outfit.scarf;
    ctx.fillStyle = scarfCol;
    ctx.strokeStyle = stroke;
    ctx.lineWidth = lw * 0.85;
    ctx.beginPath();
    ctx.roundRect(shoulder.x - sw * 0.85, shoulder.y - 9, sw * 1.7, 19, 8);
    ctx.fill();
    ctx.stroke();
    // 随冬风轻垂的围巾尾端
    ctx.beginPath();
    ctx.moveTo(shoulder.x + dir * 4, shoulder.y + 8);
    ctx.lineTo(shoulder.x + dir * 18, shoulder.y + 8);
    ctx.lineTo(shoulder.x + dir * 15 + hemSway * 0.45, shoulder.y + 62);
    ctx.lineTo(shoulder.x + dir * 1 + hemSway * 0.45, shoulder.y + 60);
    ctx.closePath();
    ctx.fill();
    ctx.stroke();
  }

  // === 4. 前侧手臂绘制 ===
  if (isFront) {
    drawSingleArm(leftArm, who === 'latiao' && action === 'stand');
    drawSingleArm(rightArm, false);
  } else {
    if(action==='selfie' && who==='latiao')drawSingleArm(backArm);
    drawSingleArm(frontArm,action==='wave');
  }
}

/** 绘制角色手持小道具（悉尼/开场发光手机、港口原创蝴蝶结/星芒发箍、魔法木杖、苏州暖饮马克杯） */
function drawOptionalProp(ctx, p, prop, pal) {
  if (!prop) return;
  const hand = p.dir >= 0 ? p.rightArm : p.leftArm;

  if (prop === 'phone_glow') {
    ctx.save();
    ctx.translate(hand.ex + p.dir * 5, hand.ey - 4);
    ctx.rotate(p.dir * -0.35);
    const g = ctx.createRadialGradient(0, -4, 1, 0, -4, 30);
    g.addColorStop(0, 'rgba(255, 244, 214, 0.62)');
    g.addColorStop(1, 'rgba(255, 244, 214, 0)');
    ctx.fillStyle = g;
    ctx.beginPath();
    ctx.arc(0, -4, 30, 0, TAU);
    ctx.fill();

    ctx.fillStyle = '#242B36';
    ctx.beginPath();
    ctx.roundRect(-5.5, -12, 11, 21, 2.6);
    ctx.fill();
    ctx.fillStyle = '#FFF6DE';
    ctx.fillRect(-4, -10, 8, 16.5);
    ctx.fillStyle='#febc96';ctx.fillRect(-2.8,-6,5.6,2);
    ctx.fillStyle='#b8cfd5';ctx.fillRect(-1,-2,4,2);
    ctx.fillStyle=pal.skin;ctx.strokeStyle=pal.outline;ctx.lineWidth=.8;
    ctx.beginPath();ctx.ellipse(-p.dir*3,4,3.7,2.5,-p.dir*.25,0,TAU);ctx.fill();ctx.stroke();
    ctx.restore();
  } else if (prop === 'wand') {
    ctx.save();
    ctx.translate(hand.ex, hand.ey);
    ctx.strokeStyle = '#6B442A';
    ctx.lineWidth = 3.2;
    ctx.beginPath();
    ctx.moveTo(0, 0);
    ctx.lineTo(p.dir * 28, -26);
    ctx.stroke();

    ctx.fillStyle = '#FFE58F';
    ctx.beginPath();
    ctx.arc(p.dir * 29, -27, 4.8, 0, TAU);
    ctx.fill();
    ctx.restore();
  } else if (prop === 'warm_mug') {
    ctx.save();
    ctx.translate(hand.ex + p.dir * 3, hand.ey - 3);
    ctx.fillStyle = '#FAF2E4';
    ctx.strokeStyle = pal.isSilhouette ? pal.rimStroke : CHARACTER_ANCHORS.ink;
    ctx.lineWidth = 1.5;
    ctx.beginPath();
    ctx.roundRect(-7, -9, 14, 16, 3);
    ctx.fill();
    ctx.stroke();
    ctx.restore();
  } else if (prop === 'cute_headband' && !pal.isSilhouette) {
    // 仅在第 4 幕海港乐园使用的原创立体蝴蝶结 / 四角星芒发箍（严格规避鼠耳版权意象）
    const { head, headTilt, who } = p;
    const r = p.metrics.headR;
    ctx.save();
    ctx.translate(head.x, head.y);
    ctx.rotate(headTilt * 0.55);
    if (who === 'latiao') {
      ctx.fillStyle = '#E598A2';
      ctx.strokeStyle = CHARACTER_ANCHORS.ink;
      ctx.lineWidth = 1.5;
      ctx.beginPath();
      ctx.moveTo(0, -r * 1.18);
      ctx.lineTo(-16, -r * 1.44);
      ctx.lineTo(-13, -r * 1.06);
      ctx.closePath();
      ctx.fill();
      ctx.stroke();
      ctx.beginPath();
      ctx.moveTo(0, -r * 1.18);
      ctx.lineTo(16, -r * 1.44);
      ctx.lineTo(13, -r * 1.06);
      ctx.closePath();
      ctx.fill();
      ctx.stroke();
      ctx.fillStyle = '#FFF3D6';
      ctx.beginPath();
      ctx.arc(0, -r * 1.18, 4.2, 0, TAU);
      ctx.fill();
      ctx.stroke();
    } else {
      ctx.fillStyle = '#F6CF78';
      ctx.strokeStyle = CHARACTER_ANCHORS.ink;
      ctx.lineWidth = 1.4;
      ctx.beginPath();
      ctx.moveTo(0, -r * 1.64);
      ctx.lineTo(5, -r * 1.44);
      ctx.lineTo(15, -r * 1.38);
      ctx.lineTo(5, -r * 1.32);
      ctx.lineTo(0, -r * 1.14);
      ctx.lineTo(-5, -r * 1.32);
      ctx.lineTo(-15, -r * 1.38);
      ctx.lineTo(-5, -r * 1.44);
      ctx.closePath();
      ctx.fill();
      ctx.stroke();
    }
    ctx.restore();
  }
}

/**
 * 绘制单个角色（辣条或十五），原点 `(x, y)` 为脚底中心
 */
export function drawCharacter(ctx, who = 'latiao', {
  x = 960,
  y = 860,
  scale = 1,
  season = 'early_summer',
  style = 'illustration',
  action = 'stand',
  facing = 1,
  t = 0,
  wind = 0.35,
  lean = 0,
  prop = null,
  alpha = 1,
  reach = 0,
  phaseOffset = 0,
  lookUp = 0,
  glance = 0,
  backHair = null,
} = {}) {
  const wardrobePair = getWardrobe(season);
  const outfit = wardrobePair[who] || wardrobePair.latiao;
  const pal = resolveStyleColors(who, outfit, style);
  const resolvedBackHair = backHair || outfit.backHair || 'short';
  const p = solveCharacterPose(who, { action, t, facing, wind, lean, reach, phaseOffset, lookUp, glance, travelling:prop==='travel_case' });

  ctx.save();
  ctx.globalAlpha *= alpha;
  ctx.translate(x, y);
  ctx.scale(scale, scale);
  ctx.lineCap = 'round';
  ctx.lineJoin = 'round';

  // 柔和暖赭脚底接地水彩投影（还原 svg.html ground-shadow）
  if (action !== 'sit_window' && action !== 'tea' && action !== 'cozy_bed') {
    for(const foot of [p.leftLeg,p.rightLeg]){
      ctx.save();ctx.translate(foot.ex+5*p.dir,.8);
      ctx.scale(1,.21);
      ctx.globalAlpha*=.38+Math.max(0, .6 + (foot.ey+8)*.065);
      const sg = ctx.createRadialGradient(0,0,0,0,0,27);
    sg.addColorStop(0, 'rgba(45, 29, 35, 0.38)');
    sg.addColorStop(.54,"rgba(53,36,42,.16)");
    sg.addColorStop(1, 'rgba(140, 102, 74, 0)');
    ctx.fillStyle = sg;
    ctx.beginPath();
    ctx.arc(0,0,27,0,TAU);
    ctx.fill();ctx.restore();
    }
  }

  if (who === 'latiao') {
    drawLatiaoBackHair(ctx, p, pal);
  } else {
    drawShiwuBackHair(ctx, p, pal, resolvedBackHair);
  }
  if(prop==='travel_case'){
    const {ex,ey}=p.rightArm;
    ctx.save();ctx.translate(ex,0);
    ctx.fillStyle='#37243144';ctx.beginPath();ctx.ellipse(6,-1,32,4,0,0,TAU);ctx.fill();
    ctx.strokeStyle='#564149';ctx.lineWidth=2;
    ctx.beginPath();ctx.moveTo(-8,-67);ctx.lineTo(-8,ey+5);ctx.lineTo(8,ey+5);ctx.lineTo(8,-67);ctx.stroke();
    ctx.fillStyle='#372f39';
    for(const x of [-12,12]){ctx.beginPath();ctx.arc(x,-4,4,0,TAU);ctx.fill();}
    ctx.fillStyle=makeGrad(ctx,-20,-35,20,-35,'#c69677','#f8ebce','#d7ad88');
    ctx.beginPath();ctx.roundRect(-20,-81,40,74,7);ctx.fill();ctx.stroke();
    ctx.strokeStyle='#9661428a';ctx.lineWidth=1.6;
    for(let dx=-12;dx<=12;dx+=8){ctx.beginPath();ctx.moveTo(dx,-74);ctx.lineTo(dx,-14);ctx.stroke();}
    ctx.fillStyle='#aa5639';ctx.fillRect(5,-67,10,14);
    ctx.fillStyle='#f3d7a0';ctx.fillRect(7,-64,6,4);ctx.restore();
  }
  drawTorsoAndGarments(ctx, p, outfit, pal);
  drawHeadAndFace(ctx, p, pal);
  if (who === 'latiao') {
    drawLatiaoFrontHair(ctx, p, pal);
  } else {
    drawShiwuHairAndGlasses(ctx, p, pal, resolvedBackHair);
  }
  drawOptionalProp(ctx, p, prop, pal);

  ctx.restore();
  return p;
}

/**
 * 绘制双人同框（自动锁定登对身高差、亲密间距与红石咀初吻/望海翼相拥精确贴合距）
 */
export function drawCouple(ctx, {
  x = 960,
  y = 860,
  scale = 1,
  spacing = 86,
  season = 'early_summer',
  style = 'illustration',
  interaction = 'walk_together',
  t = 0,
  wind = 0.35,
  facing = 1,
  alpha = 1,
  boyLeft = true,
  latiaoProp = null,
  shiwuProp = null,
  lookUp = 0,
  shiwuBackHair = null,
} = {}) {
  const sgn = boyLeft ? -1 : 1;

  if (interaction === 'sunset_kiss') {
    // 红石咀初吻：纯侧颜长发收束脑后，精准双唇轻触间距 (84px * scale)，清晰展现双方鼻唇线与十五眼镜金边反光
    drawCharacter(ctx, 'shiwu', {
      x: x + sgn * 42 * scale,
      y,
      scale,
      season,
      style,
      action: 'kiss',
      facing: -sgn,
      t,
      wind,
      alpha,
      backHair: shiwuBackHair,
    });
    drawCharacter(ctx, 'latiao', {
      x: x - sgn * 42 * scale,
      y,
      scale,
      season,
      style,
      action: 'kiss',
      facing: sgn,
      t,
      wind,
      alpha,
      phaseOffset: 0.8,
    });
    return;
  }

  if (interaction === 'window_embrace') {
    // 蛇口望海翼全景落地窗前额头轻靠相拥 (76px * scale，清晰展现双人侧颜剪影与眼镜反光)
    drawCharacter(ctx, 'shiwu', {
      x: x + sgn * 38 * scale,
      y,
      scale,
      season,
      style,
      action: 'embrace',
      facing: -sgn,
      t,
      wind: wind * 0.25,
      alpha,
      backHair: shiwuBackHair,
    });
    drawCharacter(ctx, 'latiao', {
      x: x - sgn * 38 * scale,
      y,
      scale,
      season,
      style,
      action: 'embrace',
      facing: sgn,
      t,
      wind: wind * 0.25,
      alpha,
      phaseOffset: 0.5,
    });
    return;
  }

  const actionMap = {
    walk_together: 'walk',
    stand_together: 'stand',
    selfie_together: 'selfie',
    cheer_together: 'cheer',
    run_kite: 'run_kite',
    sit_together: 'sit_window',
    cozy_bed: 'cozy_bed',
  };
  const act = actionMap[interaction] || 'stand';
  const safeSpacing = Math.max(spacing, act==="walk" ? 98 : 84);

  drawCharacter(ctx, 'shiwu', {
    x: x + sgn * (safeSpacing * 0.5) * scale,
    y,
    scale,
    season,
    style,
    action: act,
    facing,
    t,
    wind,
    prop: shiwuProp,
    alpha,
    lookUp,
    backHair: shiwuBackHair,
  });
  drawCharacter(ctx, 'latiao', {
    x: x - sgn * (safeSpacing * 0.5) * scale,
    y,
    scale,
    season,
    style,
    action: act,
    facing,
    t,
    wind,
    prop: latiaoProp,
    alpha,
    phaseOffset: 1.15,
    lookUp,
  });
}
