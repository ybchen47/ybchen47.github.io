/**
 * 第 13 幕：江南图卷，跨城相迎 (`src/scenes/scene12b_jiangnanMap.js`)
 * Bar 56–59 (6.0s, 2026.07) — 补足全片至恰好 90 小节 / 3 分 00 秒！
 *
 * 分镜与视觉工艺：
 * - 展开一幅温润典雅的手绘水彩《江南旅行地图》（太湖、西湖、杭州湾、长江口与复古罗盘玫瑰、折痕纸肌理）；
 * - 三座城市坐标清晰标明（全部文字严格读取自 `subtitles.signage`，零硬编码）：**上海**、**苏州**、**杭州**；
 * - Bar 56.0–57.2：十五从【上海】乘流线高铁沿铁路虚线飞驰至【苏州】；
 * - Bar 57.2–58.0：十五换乘复古小汽车从【苏州】沿太湖公路南下【杭州】，接上正在等候的辣条（绽放暖粉小爱心）；
 * - Bar 58.0–59.0：小汽车载着十五与辣条并肩沿着暖金归途弧线自【杭州】驶回【苏州】，画面边缘渐起微凉台风雨雾，
 *   无缝切入下一幕苏州高空酒店暖灯全景落地窗。
 */

import { TAU, clamp, lerp, smoothstep, smootherstep, createRng } from '../beat/timeline.js';
import { bakeAtelierLayer } from '../kit/atelier.js';

const POS_SH = { x: 1385, y: 462 };
const POS_SZ = { x: 968, y: 406 };
const POS_HZ = { x: 642, y: 748 };

/** 二次贝塞尔曲线采样与切线角 */
function sampleQuad(p0, cp, p1, u) {
  const t = clamp(u, 0, 1);
  const mt = 1 - t;
  const x = mt * mt * p0.x + 2 * mt * t * cp.x + t * t * p1.x;
  const y = mt * mt * p0.y + 2 * mt * t * cp.y + t * t * p1.y;
  const dx = 2 * mt * (cp.x - p0.x) + 2 * t * (p1.x - cp.x);
  const dy = 2 * mt * (cp.y - p0.y) + 2 * t * (p1.y - cp.y);
  return { x, y, ang: Math.atan2(dy, dx) };
}

/** 沿二次贝塞尔曲线渐进绘制路线 */
function traceQuadPartial(ctx, p0, cp, p1, uMax, steps = 36) {
  const end = clamp(uMax, 0, 1);
  if (end <= 0.002) return;
  ctx.beginPath();
  for (let i = 0; i <= steps; i++) {
    const u = (i / steps) * end;
    const pt = sampleQuad(p0, cp, p1, u);
    if (i === 0) ctx.moveTo(pt.x, pt.y);
    else ctx.lineTo(pt.x, pt.y);
  }
  ctx.stroke();
}

/** 绘制十五或辣条精致迷你圆形水彩头像徽章（保留银框眼镜与栗棕波浪长发锚点） */
function drawMiniAvatar(ctx, who, cx, cy, r = 24) {
  ctx.save();
  ctx.fillStyle = 'rgba(42, 32, 24, 0.24)';
  ctx.beginPath();
  ctx.arc(cx + 2, cy + 4, r + 1.5, 0, TAU);
  ctx.fill();

  ctx.save();
  ctx.beginPath();
  ctx.arc(cx, cy, r, 0, TAU);
  ctx.clip();

  ctx.fillStyle = who === 'shiwu' ? '#eef5fb' : '#fff4ec';
  ctx.fillRect(cx - r, cy - r, r * 2, r * 2);

  if (who === 'latiao') {
    // 辣条：深栗棕微卷长发 + 八字刘海 + 暖笑
    ctx.fillStyle = '#533529';
    ctx.beginPath();
    ctx.ellipse(cx, cy + 2, r * 0.66, r * 0.74, 0, 0, TAU);
    ctx.fill();
    ctx.fillStyle = '#2d2a32';
    ctx.beginPath();
    ctx.ellipse(cx, cy + r * 0.88, r * 0.56, r * 0.4, 0, 0, TAU);
    ctx.fill();
    ctx.fillStyle = '#ffeae0';
    ctx.beginPath();
    ctx.ellipse(cx, cy + 1, r * 0.42, r * 0.48, 0, 0, TAU);
    ctx.fill();
    ctx.fillStyle = '#5e3c2e';
    ctx.beginPath();
    ctx.arc(cx, cy - r * 0.08, r * 0.45, Math.PI * 1.02, Math.PI * 1.98);
    ctx.closePath();
    ctx.fill();
    ctx.strokeStyle = '#3f2820';
    ctx.lineWidth = 1.6;
    for (const sgn of [-1, 1]) {
      ctx.beginPath();
      ctx.arc(cx + sgn * r * 0.16, cy + r * 0.04, r * 0.075, Math.PI * 1.15, Math.PI * 1.85);
      ctx.stroke();
    }
    ctx.strokeStyle = '#c86868';
    ctx.lineWidth = 1.5;
    ctx.beginPath();
    ctx.arc(cx, cy + r * 0.16, r * 0.11, Math.PI * 0.18, Math.PI * 0.82);
    ctx.stroke();
  } else {
    // 十五：蓬松黑短发 + 标志性银灰细框方形金属眼镜 + 浅笑
    ctx.fillStyle = '#2a2628';
    ctx.beginPath();
    ctx.arc(cx, cy - r * 0.1, r * 0.52, Math.PI * 0.92, Math.PI * 2.08);
    ctx.fill();
    ctx.fillStyle = '#476582';
    ctx.beginPath();
    ctx.ellipse(cx, cy + r * 0.88, r * 0.58, r * 0.4, 0, 0, TAU);
    ctx.fill();
    ctx.fillStyle = '#fce5d4';
    ctx.beginPath();
    ctx.ellipse(cx, cy + 2, r * 0.42, r * 0.48, 0, 0, TAU);
    ctx.fill();
    ctx.fillStyle = '#2c282b';
    ctx.beginPath();
    ctx.arc(cx, cy - r * 0.14, r * 0.45, Math.PI * 1.05, Math.PI * 1.95);
    ctx.closePath();
    ctx.fill();
    // 银灰色细框方形金属眼镜（核心跨风格锚点）
    ctx.strokeStyle = '#8b95a2';
    ctx.lineWidth = 1.5;
    ctx.strokeRect(cx - r * 0.31, cy - r * 0.05, r * 0.25, r * 0.18);
    ctx.strokeRect(cx + r * 0.06, cy - r * 0.05, r * 0.25, r * 0.18);
    ctx.beginPath();
    ctx.moveTo(cx - r * 0.06, cy + r * 0.03);
    ctx.lineTo(cx + r * 0.06, cy + r * 0.03);
    ctx.stroke();
    // 眉眼与浅笑
    ctx.fillStyle = '#2c2420';
    ctx.beginPath();
    ctx.arc(cx - r * 0.18, cy + r * 0.04, 1.8, 0, TAU);
    ctx.arc(cx + r * 0.18, cy + r * 0.04, 1.8, 0, TAU);
    ctx.fill();
    ctx.strokeStyle = '#9c5a4c';
    ctx.lineWidth = 1.5;
    ctx.beginPath();
    ctx.arc(cx, cy + r * 0.18, r * 0.1, Math.PI * 0.16, Math.PI * 0.84);
    ctx.stroke();
  }
  ctx.restore();

  ctx.strokeStyle = '#fffaf0';
  ctx.lineWidth = 3.2;
  ctx.beginPath();
  ctx.arc(cx, cy, r, 0, TAU);
  ctx.stroke();
  ctx.strokeStyle = who === 'shiwu' ? '#4a7eb0' : '#d97a86';
  ctx.lineWidth = 2;
  ctx.beginPath();
  ctx.arc(cx, cy, r + 1.8, 0, TAU);
  ctx.stroke();
  ctx.restore();
}

/** 精致手绘高铁流线列车图标（放大精绘纯原创白蓝动车造型，朝向沿路径切线） */
function drawMiniHighSpeedTrain(ctx, x, y, ang, iconScale = 1.38) {
  ctx.save();
  ctx.translate(x, y);
  // 若朝左行驶，翻转车身保持车顶朝上
  const flipX = Math.cos(ang) < 0;
  const drawAng = flipX ? ang - Math.PI : ang;
  ctx.rotate(drawAng);
  ctx.scale(flipX ? -iconScale : iconScale, iconScale);

  // 底部柔影
  ctx.fillStyle = 'rgba(34, 48, 66, 0.28)';
  ctx.beginPath();
  ctx.ellipse(0, 12, 34, 6, 0, 0, TAU);
  ctx.fill();

  // 流线雪白高铁车身
  ctx.fillStyle = '#fdfefe';
  ctx.strokeStyle = '#36587a';
  ctx.lineWidth = 2;
  ctx.beginPath();
  ctx.moveTo(-34, 8);
  ctx.lineTo(-34, -10);
  ctx.quadraticCurveTo(-34, -15, -26, -15);
  ctx.lineTo(14, -15);
  ctx.quadraticCurveTo(32, -13, 38, 2);
  ctx.quadraticCurveTo(38, 8, 30, 8);
  ctx.closePath();
  ctx.fill();
  ctx.stroke();

  // 钴蓝腰带与驾驶室墨色流线风挡
  ctx.fillStyle = '#2d72b8';
  ctx.fillRect(-33, -1, 66, 4.5);
  ctx.fillStyle = '#23364c';
  ctx.beginPath();
  ctx.moveTo(14, -11);
  ctx.quadraticCurveTo(26, -10, 30, -3);
  ctx.lineTo(14, -3);
  ctx.closePath();
  ctx.fill();
  // 客厢小窗
  ctx.fillStyle = '#7bb8e6';
  for (const wx of [-24, -11, 2]) {
    ctx.fillRect(wx, -10, 9, 5.5);
  }
  ctx.restore();
}

/** 精致复古旅行小轿车图标（放大精绘奶白配鼠尾草绿/玫瑰金双色车身，优雅沿公路行驶） */
function drawMiniRoadCar(ctx, x, y, ang, hasBoth = false, iconScale = 1.42) {
  ctx.save();
  ctx.translate(x, y);
  const flipX = Math.cos(ang) < 0;
  const drawAng = flipX ? ang - Math.PI : ang;
  ctx.rotate(drawAng);
  ctx.scale(flipX ? -iconScale : iconScale, iconScale);

  // 车底柔和投影
  ctx.fillStyle = 'rgba(42, 32, 24, 0.28)';
  ctx.beginPath();
  ctx.ellipse(0, 12, 28, 6.5, 0, 0, TAU);
  ctx.fill();

  // 车身主体（去接时温暖杏金，接上辣条后泛起淡淡玫瑰金暖意）
  ctx.fillStyle = hasBoth ? '#e88b86' : '#6ea08c';
  ctx.strokeStyle = '#3b332c';
  ctx.lineWidth = 2;
  ctx.beginPath();
  ctx.roundRect(-28, -4, 56, 15, [6, 10, 4, 4]);
  ctx.fill();
  ctx.stroke();

  // 奶油白圆润车顶与明亮车窗
  ctx.fillStyle = '#fcf6ea';
  ctx.beginPath();
  ctx.moveTo(-18, -4);
  ctx.quadraticCurveTo(-12, -18, 6, -18);
  ctx.quadraticCurveTo(18, -18, 22, -4);
  ctx.closePath();
  ctx.fill();
  ctx.stroke();

  ctx.fillStyle = '#a8d6f0';
  ctx.beginPath();
  ctx.roundRect(-13, -14, 13, 9, 3);
  ctx.roundRect(3, -14, 13, 9, 3);
  ctx.fill();

  // 前后车灯与车轮
  ctx.fillStyle = '#ffe892';
  ctx.beginPath();
  ctx.arc(26, 2, 3.2, 0, TAU);
  ctx.fill();
  for (const wx of [-16, 16]) {
    ctx.fillStyle = '#2c2928';
    ctx.beginPath();
    ctx.arc(wx, 11, 6.5, 0, TAU);
    ctx.fill();
    ctx.fillStyle = '#e8dfd0';
    ctx.beginPath();
    ctx.arc(wx, 11, 2.8, 0, TAU);
    ctx.fill();
  }
  ctx.restore();
}

/** 绘制一枚迷你浪漫桃红手绘爱心 */
function drawTinyHeart(ctx, x, y, size, color = '#e8687a', alpha = 1) {
  ctx.save();
  ctx.globalAlpha = alpha;
  ctx.translate(x, y);
  ctx.fillStyle = color;
  ctx.beginPath();
  ctx.moveTo(0, size * 0.35);
  ctx.bezierCurveTo(-size, -size * 0.35, -size * 0.95, -size * 1.15, 0, -size * 0.45);
  ctx.bezierCurveTo(size * 0.95, -size * 1.15, size, -size * 0.35, 0, size * 0.35);
  ctx.closePath();
  ctx.fill();
  ctx.restore();
}

export function initScene() {
  // 预烘焙江南复古水彩手绘旅行地图 (1920x1080)
  const jiangnanMapBg = bakeAtelierLayer({
    seed: 20260712,
    paper: {
      baseColor: '#f4ead7',
      tintColor: '#e5d4b6',
      mode: 'watercolor',
      grainStrength: 0.88,
      vignette: 0.24,
    },
    under2D: (ctx) => {
      // 温润复古羊皮纸底色
      const base = ctx.createRadialGradient(960, 520, 120, 960, 540, 1120);
      base.addColorStop(0.0, '#fbf4e4');
      base.addColorStop(0.65, '#efe2ca');
      base.addColorStop(1.0, '#dac6a4');
      ctx.fillStyle = base;
      ctx.fillRect(0, 0, 1920, 1080);

      // 东海、长江口与杭州湾青瓷水彩海域（右侧及右下角）
      const seaGrad = ctx.createLinearGradient(1120, 0, 1920, 1080);
      seaGrad.addColorStop(0.0, '#b5d6dc');
      seaGrad.addColorStop(0.55, '#92c0cc');
      seaGrad.addColorStop(1.0, '#72a7b8');
      ctx.fillStyle = seaGrad;
      ctx.beginPath();
      ctx.moveTo(1260, 0);
      ctx.quadraticCurveTo(1320, 160, 1468, 252);
      ctx.quadraticCurveTo(1560, 340, 1542, 472);
      ctx.quadraticCurveTo(1515, 588, 1345, 650);
      // 经典喇叭口杭州湾向西伸向杭州钱塘江口
      ctx.quadraticCurveTo(1080, 710, 795, 792);
      ctx.quadraticCurveTo(1065, 818, 1310, 886);
      ctx.quadraticCurveTo(1520, 940, 1690, 1080);
      ctx.lineTo(1920, 1080);
      ctx.lineTo(1920, 0);
      ctx.closePath();
      ctx.fill();

      // 长江水系（从左上蜿蜒汇入上海东北海口）
      ctx.fillStyle = '#9ec7d1';
      ctx.beginPath();
      ctx.moveTo(0, 162);
      ctx.quadraticCurveTo(480, 186, 860, 152);
      ctx.quadraticCurveTo(1140, 136, 1475, 255);
      ctx.lineTo(1445, 292);
      ctx.quadraticCurveTo(1120, 188, 860, 202);
      ctx.quadraticCurveTo(480, 232, 0, 206);
      ctx.closePath();
      ctx.fill();

      // 标志性【太湖】碧玉水彩湖面（苏州西南侧，经典弯月轮廓）
      const taihuGrad = ctx.createRadialGradient(782, 475, 16, 782, 485, 145);
      taihuGrad.addColorStop(0, '#a8d3d8');
      taihuGrad.addColorStop(1, '#79aeb9');
      ctx.fillStyle = taihuGrad;
      ctx.beginPath();
      ctx.moveTo(742, 368);
      ctx.bezierCurveTo(845, 364, 916, 434, 886, 522);
      ctx.bezierCurveTo(858, 594, 742, 608, 692, 542);
      ctx.bezierCurveTo(648, 484, 676, 378, 742, 368);
      ctx.closePath();
      ctx.fill();
      // 太湖西山岛小绿洲
      ctx.fillStyle = '#c4d8b4';
      ctx.beginPath();
      ctx.ellipse(814, 466, 20, 12, -0.3, 0, TAU);
      ctx.fill();

      // 标志性【西湖】翠波小湖泊与钱塘江细流（杭州城西）
      ctx.fillStyle = '#85b9c4';
      ctx.beginPath();
      ctx.ellipse(578, 742, 34, 24, -0.2, 0, TAU);
      ctx.fill();
      ctx.strokeStyle = '#8bbac5';
      ctx.lineWidth = 10;
      ctx.beginPath();
      ctx.moveTo(410, 965);
      ctx.quadraticCurveTo(590, 860, 808, 790);
      ctx.stroke();

      // 细密柔和的江南运河水网丝缕
      ctx.strokeStyle = 'rgba(116, 166, 178, 0.36)';
      ctx.lineWidth = 2.4;
      ctx.beginPath();
      ctx.moveTo(968, 220);
      ctx.quadraticCurveTo(960, 380, 922, 540);
      ctx.quadraticCurveTo(855, 650, 665, 748);
      ctx.moveTo(968, 420);
      ctx.quadraticCurveTo(1180, 442, 1385, 462);
      ctx.stroke();
    },
    drawBrush: (b) => {
      // p5.brush 江南青绿淡彩晕染（天目山与太湖绿意）
      b.noStroke();
      b.fill('#98b88c', 52);
      b.fillBleed(0.5);
      b.circle(320, 720, 180);
      b.circle(460, 880, 145);
      b.fill('#a4c496', 44);
      b.fillBleed(0.45);
      b.circle(720, 315, 110);
      b.circle(1140, 360, 95);
    },
    over2D: (ctx) => {
      // 1. 细腻经纬线网、地图海波纹与古典双线描金外框
      ctx.strokeStyle = 'rgba(138, 114, 84, 0.14)';
      ctx.lineWidth = 1.2;
      for (let gx = 160; gx < 1920; gx += 160) {
        ctx.beginPath();
        ctx.moveTo(gx, 48);
        ctx.lineTo(gx, 1032);
        ctx.stroke();
      }
      for (let gy = 140; gy < 1080; gy += 140) {
        ctx.beginPath();
        ctx.moveTo(48, gy);
        ctx.lineTo(1872, gy);
        ctx.stroke();
      }

      // 海面手绘短波浪纹
      ctx.strokeStyle = 'rgba(255, 252, 244, 0.42)';
      ctx.lineWidth = 1.6;
      const seaRng = createRng(202607);
      for (let w = 0; w < 38; w++) {
        const wx = 1360 + seaRng() * 500;
        const wy = 90 + seaRng() * 920;
        ctx.beginPath();
        ctx.arc(wx, wy, 10, Math.PI * 1.15, Math.PI * 1.85);
        ctx.arc(wx + 18, wy, 10, Math.PI * 1.15, Math.PI * 1.85);
        ctx.stroke();
      }

      // 江南水墨远山小山形符号（点缀浙北丘陵与吴中山峦）
      const drawHillIcon = (hx, hy, sc = 1) => {
        ctx.save();
        ctx.translate(hx, hy);
        ctx.scale(sc, sc);
        ctx.fillStyle = 'rgba(118, 152, 112, 0.44)';
        ctx.beginPath();
        ctx.moveTo(-36, 0);
        ctx.quadraticCurveTo(-10, -28, 8, -14);
        ctx.quadraticCurveTo(22, -24, 42, 0);
        ctx.closePath();
        ctx.fill();
        ctx.strokeStyle = 'rgba(84, 112, 82, 0.48)';
        ctx.lineWidth = 1.6;
        ctx.stroke();
        ctx.restore();
      };
      for (const [hx, hy, sc] of [
        [270, 560, 1.3], [390, 645, 1.1], [460, 775, 1.0],
        [330, 860, 1.25], [645, 420, 0.9], [520, 340, 1.05],
      ]) {
        drawHillIcon(hx, hy, sc);
      }

      // 2. 三座城市旁精致手绘迷你地标剪影（纯建筑图形，零商业商标）
      // 上海东方明珠与陆家嘴天际线小剪影 (在 POS_SH 右上侧)
      {
        const sx = POS_SH.x + 68;
        const sy = POS_SH.y + 8;
        ctx.fillStyle = 'rgba(72, 104, 134, 0.62)';
        ctx.fillRect(sx - 24, sy - 38, 12, 38);
        ctx.fillRect(sx + 16, sy - 54, 14, 54);
        ctx.strokeStyle = 'rgba(72, 104, 134, 0.78)';
        ctx.lineWidth = 2.4;
        ctx.beginPath();
        ctx.moveTo(sx, sy);
        ctx.lineTo(sx, sy - 76);
        ctx.stroke();
        ctx.fillStyle = '#c46c64';
        ctx.beginPath();
        ctx.arc(sx, sy - 26, 7.5, 0, TAU);
        ctx.arc(sx, sy - 52, 5.2, 0, TAU);
        ctx.fill();
      }
      // 苏州虎丘微倾古塔与小拱桥剪影 (在 POS_SZ 左上侧)
      {
        const sx = POS_SZ.x - 66;
        const sy = POS_SZ.y + 4;
        ctx.save();
        ctx.translate(sx, sy);
        ctx.rotate(0.05);
        ctx.fillStyle = 'rgba(92, 106, 98, 0.72)';
        for (let lv = 0; lv < 4; lv++) {
          const w = 22 - lv * 3.2;
          ctx.fillRect(-w * 0.4, -12 - lv * 11, w * 0.8, 10);
          ctx.fillRect(-w * 0.6, -13 - lv * 11, w * 1.2, 3);
        }
        ctx.restore();
      }
      // 杭州雷峰塔与西湖柔柳剪影 (在 POS_HZ 左侧)
      {
        const hx = POS_HZ.x - 68;
        const hy = POS_HZ.y + 4;
        ctx.fillStyle = 'rgba(136, 96, 68, 0.72)';
        for (let lv = 0; lv < 4; lv++) {
          const w = 26 - lv * 3.8;
          ctx.fillRect(hx - w * 0.36, hy - 10 - lv * 10, w * 0.72, 9);
          ctx.beginPath();
          ctx.moveTo(hx - w * 0.6, hy - 9 - lv * 10);
          ctx.lineTo(hx, hy - 14 - lv * 10);
          ctx.lineTo(hx + w * 0.6, hy - 9 - lv * 10);
          ctx.closePath();
          ctx.fill();
        }
      }

      // 3. 右下角复古航海罗盘玫瑰（纯几何装饰，零文字）
      {
        const rx = 1665;
        const ry = 875;
        ctx.save();
        ctx.translate(rx, ry);
        ctx.strokeStyle = 'rgba(136, 106, 72, 0.45)';
        ctx.lineWidth = 1.8;
        ctx.beginPath();
        ctx.arc(0, 0, 56, 0, TAU);
        ctx.stroke();
        ctx.beginPath();
        ctx.arc(0, 0, 44, 0, TAU);
        ctx.stroke();
        for (let p = 0; p < 8; p++) {
          const ang = (p / 8) * TAU;
          const len = p % 2 === 0 ? 50 : 32;
          ctx.fillStyle = p === 6 ? '#c45c48' : (p % 2 === 0 ? 'rgba(132, 98, 62, 0.68)' : 'rgba(176, 142, 98, 0.48)');
          ctx.beginPath();
          ctx.moveTo(0, 0);
          ctx.lineTo(Math.cos(ang - 0.16) * 10, Math.sin(ang - 0.16) * 10);
          ctx.lineTo(Math.cos(ang) * len, Math.sin(ang) * len);
          ctx.lineTo(Math.cos(ang + 0.16) * 10, Math.sin(ang + 0.16) * 10);
          ctx.closePath();
          ctx.fill();
        }
        ctx.restore();
      }

      // 4. 三道柔和手绘折叠地图竖折痕（赋予纸质旅行地图真实触感）
      for (const fx of [480, 960, 1440]) {
        const fg = ctx.createLinearGradient(fx - 18, 0, fx + 18, 0);
        fg.addColorStop(0, 'rgba(92, 72, 48, 0)');
        fg.addColorStop(0.48, 'rgba(92, 72, 48, 0.08)');
        fg.addColorStop(0.52, 'rgba(255, 252, 244, 0.22)');
        fg.addColorStop(1, 'rgba(92, 72, 48, 0)');
        ctx.fillStyle = fg;
        ctx.fillRect(fx - 18, 0, 36, 1080);
      }

      // 复古旅行地图双层描金边框
      ctx.strokeStyle = 'rgba(136, 104, 68, 0.42)';
      ctx.lineWidth = 3;
      ctx.strokeRect(42, 42, 1836, 996);
      ctx.lineWidth = 1.2;
      ctx.strokeRect(54, 54, 1812, 972);
    },
  });

  return {
    jiangnanMapBg,
  };
}

/** 绘制清晰雅致的地图城市坐标图钉与名称标牌 */
function drawCityPin(ctx, pos, label, accentCol, alpha = 1, pulse = 0, labelAbove = false) {
  if (alpha <= 0.01) return;
  ctx.save();
  ctx.globalAlpha = alpha;

  if (pulse > 0.01) {
    ctx.strokeStyle = accentCol;
    ctx.globalAlpha = alpha * (1 - pulse) * 0.65;
    ctx.lineWidth = 2.6;
    ctx.beginPath();
    ctx.arc(pos.x, pos.y, 12 + pulse * 34, 0, TAU);
    ctx.stroke();
    ctx.globalAlpha = alpha;
  }

  // 外环白底 + 核心彩点
  ctx.fillStyle = '#fffaf0';
  ctx.beginPath();
  ctx.arc(pos.x, pos.y, 13, 0, TAU);
  ctx.fill();
  ctx.strokeStyle = accentCol;
  ctx.lineWidth = 3.5;
  ctx.stroke();

  ctx.fillStyle = accentCol;
  ctx.beginPath();
  ctx.arc(pos.x, pos.y, 5.5, 0, TAU);
  ctx.fill();

  // 城市名温润羊皮纸圆角胶囊标签
  ctx.font = '700 28px "Noto Serif SC", "Songti SC", serif';
  const tw = Math.ceil(ctx.measureText(label).width);
  const bw = tw + 34;
  const bh = 44;
  const bx = pos.x - bw * 0.5;
  const by = labelAbove ? pos.y - bh - 20 : pos.y + 22;

  ctx.fillStyle = 'rgba(42, 32, 24, 0.16)';
  ctx.beginPath();
  ctx.roundRect(bx + 2, by + 4, bw, bh, 22);
  ctx.fill();

  ctx.fillStyle = 'rgba(255, 250, 240, 0.94)';
  ctx.strokeStyle = accentCol;
  ctx.lineWidth = 2;
  ctx.beginPath();
  ctx.roundRect(bx, by, bw, bh, 22);
  ctx.fill();
  ctx.stroke();

  ctx.fillStyle = '#362a20';
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.fillText(label, pos.x, by + bh * 0.52);
  ctx.restore();
}

/** 路线小标签（高铁 / 自驾接你，文本 100% 源自 subtitles.js） */
function drawRoutePill(ctx, x, y, text, bgCol, textCol, alpha = 1) {
  if (alpha <= 0.01 || !text) return;
  ctx.save();
  ctx.globalAlpha = alpha;
  ctx.font = '600 21px "Noto Serif SC", "Songti SC", serif';
  const tw = Math.ceil(ctx.measureText(text).width);
  const bw = tw + 28;
  const bh = 34;
  ctx.fillStyle = bgCol;
  ctx.beginPath();
  ctx.roundRect(x - bw * 0.5, y - bh * 0.5, bw, bh, 17);
  ctx.fill();
  ctx.fillStyle = textCol;
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.fillText(text, x, y + 1);
  ctx.restore();
}

export function renderAt(ctx, clock, layers, sub) {
  const { localBar, t } = clock;

  // 1. 地图展开并局部聚焦放大至【沪-苏-杭】江南核心三角区（视觉饱满、人物与交通工具更醒目）
  const unfoldU = smootherstep(0.0, 0.34, localBar);
  const mapZoom = lerp(1.34, 1.44, smootherstep(0.0, 3.0, localBar));
  const focusX = lerp(1030, 965, smootherstep(0.35, 2.85, localBar));
  const focusY = lerp(552, 578, smootherstep(0.35, 2.85, localBar));

  ctx.fillStyle = '#261e18';
  ctx.fillRect(0, 0, 1920, 1080);

  ctx.save();
  ctx.translate(960, 540);
  ctx.scale(lerp(0.22, 1.0, unfoldU) * mapZoom, lerp(0.90, 1.0, unfoldU) * mapZoom);
  ctx.translate(-focusX, -focusY);
  ctx.drawImage(layers.jiangnanMapBg, 0, 0);

  // 展开瞬间的柔和折扇阴影淡出
  if (unfoldU < 0.99) {
    ctx.fillStyle = `rgba(42, 30, 20, ${(1 - unfoldU) * 0.25})`;
    ctx.fillRect(0, 0, 1920, 1080);
  }

  // 三段核心旅程贝塞尔控制点：
  // Leg 1: 上海 -> 苏州（高铁，微微北拱）
  const cpTrain = { x: 1185, y: 365 };
  // Leg 2: 苏州 -> 杭州（自驾去接辣条，沿太湖东岸江南陆路南下，绝不穿湖面）
  const cpDriveOut = { x: 912, y: 608 };
  // Leg 3: 杭州 -> 苏州（接上辣条共同返回苏州，沿更东侧优雅回环形成陆上双程弧线）
  const cpDriveBack = { x: 1018, y: 656 };

  const leg1U = smootherstep(0.36, 1.18, localBar); // 高铁：上海 -> 苏州
  const leg2U = smootherstep(1.24, 2.02, localBar); // 开车：苏州 -> 杭州
  const leg3U = smootherstep(2.12, 2.86, localBar); // 接回：杭州 -> 苏州

  // 2. 渐进绘制三段手绘路线轨迹
  // Leg 1：钴蓝高铁铁路线（实底 + 铁路虚线枕木感）
  if (leg1U > 0.005) {
    ctx.save();
    ctx.lineCap = 'round';
    ctx.strokeStyle = 'rgba(45, 114, 184, 0.26)';
    ctx.lineWidth = 11;
    traceQuadPartial(ctx, POS_SH, cpTrain, POS_SZ, leg1U);
    ctx.strokeStyle = '#2d72b8';
    ctx.lineWidth = 4.6;
    ctx.setLineDash([14, 10]);
    traceQuadPartial(ctx, POS_SH, cpTrain, POS_SZ, leg1U);
    ctx.setLineDash([]);
    ctx.restore();
  }

  // Leg 2：暖琥珀金去程公路线（苏州 -> 杭州）
  if (leg2U > 0.005) {
    ctx.save();
    ctx.lineCap = 'round';
    ctx.strokeStyle = 'rgba(218, 152, 68, 0.26)';
    ctx.lineWidth = 11;
    traceQuadPartial(ctx, POS_SZ, cpDriveOut, POS_HZ, leg2U);
    ctx.strokeStyle = '#d48d3b';
    ctx.lineWidth = 4.4;
    ctx.setLineDash([10, 8]);
    traceQuadPartial(ctx, POS_SZ, cpDriveOut, POS_HZ, leg2U);
    ctx.setLineDash([]);
    ctx.restore();
  }

  // Leg 3：玫瑰暖金双人返程公路线（杭州 -> 苏州）
  if (leg3U > 0.005) {
    ctx.save();
    ctx.lineCap = 'round';
    ctx.strokeStyle = 'rgba(226, 108, 118, 0.28)';
    ctx.lineWidth = 12;
    traceQuadPartial(ctx, POS_HZ, cpDriveBack, POS_SZ, leg3U);
    ctx.strokeStyle = '#d96472';
    ctx.lineWidth = 4.8;
    traceQuadPartial(ctx, POS_HZ, cpDriveBack, POS_SZ, leg3U);
    ctx.restore();
  }

  // 3. 绘制三座城市地标图钉与清晰中文名（纯城名，不加多余路线标签，100% 读取自 subtitles.signage）
  const pinAlpha = smoothstep(0.18, 0.42, localBar);
  const szPulse = localBar > 1.14 && localBar < 1.55
    ? clamp((localBar - 1.14) / 0.41, 0, 1)
    : (localBar > 2.80 ? clamp((localBar - 2.80) / 0.25, 0, 1) : 0);
  const hzPulse = localBar > 1.98 && localBar < 2.45 ? clamp((localBar - 1.98) / 0.47, 0, 1) : 0;

  drawCityPin(ctx, POS_SH, sub.signage.shanghai, '#2d72b8', pinAlpha, 0, false);
  drawCityPin(ctx, POS_SZ, sub.signage.suzhou, '#4a8568', pinAlpha, szPulse, true);
  drawCityPin(ctx, POS_HZ, sub.signage.hangzhou, '#d96472', pinAlpha, hzPulse, false);

  // 4. 在杭州等候的辣条放大头像（被接上车前轻轻摇晃期待）
  const pickedUp = localBar >= 2.04;
  if (!pickedUp && pinAlpha > 0.05) {
    const bob = Math.sin(t * 4.2) * 4;
    drawMiniAvatar(ctx, 'latiao', POS_HZ.x, POS_HZ.y - 58 + bob, 33);
  }

  // 5. 放大醒目的动态交通工具与乘车头像（高铁 -> 单人开车去杭州 -> 双人幸福开车回苏州）
  if (localBar < 1.22) {
    const pt = sampleQuad(POS_SH, cpTrain, POS_SZ, leg1U);
    drawMiniHighSpeedTrain(ctx, pt.x, pt.y, pt.ang, 1.38);
    drawMiniAvatar(ctx, 'shiwu', pt.x, pt.y - 56, 32);
  } else if (localBar < 2.08) {
    const pt = sampleQuad(POS_SZ, cpDriveOut, POS_HZ, leg2U);
    drawMiniRoadCar(ctx, pt.x, pt.y, pt.ang, false, 1.42);
    drawMiniAvatar(ctx, 'shiwu', pt.x, pt.y - 58, 32);
  } else {
    const pt = sampleQuad(POS_HZ, cpDriveBack, POS_SZ, leg3U);
    drawMiniRoadCar(ctx, pt.x, pt.y, pt.ang, true, 1.42);
    // 接上辣条！两人大头像并肩贴在一起，中间飘起一颗温暖小爱心
    drawMiniAvatar(ctx, 'shiwu', pt.x - 31, pt.y - 60, 31);
    drawMiniAvatar(ctx, 'latiao', pt.x + 31, pt.y - 60, 31);
    drawTinyHeart(ctx, pt.x, pt.y - 104 + Math.sin(t * 6) * 3.5, 15, '#e85f75', 0.96);
  }

  // 杭州接上辣条瞬间绽放的三颗欢喜小爱心与暖金微光
  if (localBar >= 1.98 && localBar <= 2.48) {
    const u = (localBar - 1.98) / 0.50;
    const a = (1 - u) * 0.95;
    drawTinyHeart(ctx, POS_HZ.x - 38 * u, POS_HZ.y - 60 - 52 * u, 16, '#ef6f82', a);
    drawTinyHeart(ctx, POS_HZ.x + 42 * u, POS_HZ.y - 52 - 64 * u, 13, '#f4997a', a);
    drawTinyHeart(ctx, POS_HZ.x + 4 * u, POS_HZ.y - 76 - 72 * u, 11, '#f2c05c', a);
  }

  ctx.restore();

  // 6. Bar 58.55–59：两人回到苏州瞬间，天色微暗并飘起第一缕青灰台风雨丝，自然衔接苏州高空酒店暖灯落地窗
  const stormIn = smootherstep(2.60, 2.99, localBar);
  if (stormIn > 0.01) {
    const stormWash = ctx.createRadialGradient(960, 410, 120, 960, 540, 1180);
    stormWash.addColorStop(0, `rgba(28, 42, 54, ${stormIn * 0.42})`);
    stormWash.addColorStop(1, `rgba(18, 28, 38, ${stormIn * 0.86})`);
    ctx.fillStyle = stormWash;
    ctx.fillRect(0, 0, 1920, 1080);

    ctx.save();
    ctx.strokeStyle = `rgba(198, 224, 242, ${stormIn * 0.42})`;
    ctx.lineWidth = 1.5;
    ctx.beginPath();
    for (let r = 0; r < 90; r++) {
      const rx = ((r * 137 + t * 520) % 2100) - 90;
      const ry = ((r * 211 + t * 880) % 1200) - 60;
      ctx.moveTo(rx, ry);
      ctx.lineTo(rx - 14, ry + 40);
    }
    ctx.stroke();
    ctx.restore();
  }
}
