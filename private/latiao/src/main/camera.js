/**
 * 2.5D 视差镜头与“画中画视窗层层放大”母题控制器 (`src/main/camera.js`)
 *
 * 贯穿全片的视窗递进链：
 * 方寸手机屏 (Bar 0–4) -> 新干线圆角车窗 (Bar 4–8) -> 中式月洞门 / 楼外楼木雕花窗 (Bar 25–31)
 * -> 苏州酒店全景落地窗 (Bar 56–61) -> 港珠澳跨海巴士宽幅车窗 (Bar 63–65)
 * -> 蛇口望海翼全景落地窗 (Bar 74–80) -> 悉尼冬日缩回两人手中的方寸手机屏 (Bar 81–85)
 */

import { WIDTH, HEIGHT, TAU, lerp } from '../beat/timeline.js';

/**
 * 执行带中心锚点缩放、平移与微旋转的 2.5D 镜头变换块
 */
export function withCameraTransform(ctx, {
  zoom = 1,
  panX = 0,
  panY = 0,
  anchorX = WIDTH / 2,
  anchorY = HEIGHT / 2,
  roll = 0,
} = {}, drawFn) {
  ctx.save();
  ctx.translate(anchorX + panX, anchorY + panY);
  if (roll) ctx.rotate(roll);
  ctx.scale(zoom, zoom);
  ctx.translate(-anchorX, -anchorY);
  drawFn(ctx);
  ctx.restore();
}

/**
 * 绘制原创极简手机边框与视窗遮罩（用于开场 Bar 0–4，支持从手机尺寸平滑放大至列车车窗）
 */
export function drawExpandingPhoneWindow(ctx, expandU = 0, innerDrawFn) {
  // expandU: 0 = 手中方寸竖屏手机 (420x780), 1 = 放大横向舒展为新干线宽幅车窗 (1460x760)
  const w = lerp(420, 1520, expandU);
  const h = lerp(780, 780, expandU);
  const r = lerp(44, 68, expandU);
  const x = (WIDTH - w) / 2;
  const y = (HEIGHT - h) / 2;

  ctx.save();
  ctx.beginPath();
  ctx.roundRect(x, y, w, h, r);
  ctx.clip();
  innerDrawFn(ctx, { x, y, w, h, r, expandU });
  ctx.restore();

  // 机身/窗框外沿高光边框
  ctx.save();
  ctx.strokeStyle = expandU < 0.5
    ? `rgba(52, 58, 70, ${1 - expandU * 0.4})`
    : 'rgba(218, 224, 232, 0.88)';
  ctx.lineWidth = lerp(11, 22, expandU);
  ctx.beginPath();
  ctx.roundRect(x, y, w, h, r);
  ctx.stroke();

  // 极简听筒微槽（无任何品牌标识，随放大消隐）
  if (expandU < 0.45) {
    ctx.globalAlpha = 1 - expandU / 0.45;
    ctx.fillStyle = '#2d333d';
    ctx.beginPath();
    ctx.roundRect(WIDTH / 2 - 36, y + 18, 72, 6, 3);
    ctx.fill();
  }
  ctx.restore();
}

/** 新干线圆角宽幅流线型车窗画框 */
export function drawShinkansenWindowFrame(ctx, {
  x = 220,
  y = 140,
  w = 1480,
  h = 720,
  r = 68,
} = {}, outsideDrawFn) {
  // 车厢柔和米灰内壁底色
  ctx.save();
  ctx.fillStyle = '#dfd9ce';
  ctx.fillRect(0, 0, WIDTH, HEIGHT);
  const wallGrad = ctx.createLinearGradient(0, 0, 0, HEIGHT);
  wallGrad.addColorStop(0, '#cfc7b8');
  wallGrad.addColorStop(0.5, '#eae4d8');
  wallGrad.addColorStop(1, '#bdb3a2');
  ctx.fillStyle = wallGrad;
  ctx.fillRect(0, 0, WIDTH, HEIGHT);

  // 窗外流动风景裁剪区
  ctx.save();
  ctx.beginPath();
  ctx.roundRect(x, y, w, h, r);
  ctx.clip();
  outsideDrawFn(ctx, { x, y, w, h });
  ctx.restore();

  // 车窗双层铝合金/暖白内衬圆角框与窗台
  ctx.strokeStyle = '#c2bbb0';
  ctx.lineWidth = 22;
  ctx.beginPath();
  ctx.roundRect(x, y, w, h, r);
  ctx.stroke();

  ctx.strokeStyle = '#f8f5ee';
  ctx.lineWidth = 6;
  ctx.beginPath();
  ctx.roundRect(x - 6, y - 6, w + 12, h + 12, r + 4);
  ctx.stroke();

  // 窗台横沿
  ctx.fillStyle = '#c8bfb0';
  ctx.beginPath();
  ctx.roundRect(x - 45, y + h + 8, w + 90, 26, 8);
  ctx.fill();
  ctx.restore();
}

/** 江南中式月洞门视窗遮罩（第 6 幕 -> 第 7 幕转场） */
export function drawMoonGateFrame(ctx, {
  cx = WIDTH / 2,
  cy = HEIGHT / 2 + 20,
  radius = 430,
  wallColor = '#ece6da',
} = {}, throughGateDrawFn) {
  ctx.save();
  ctx.fillStyle = wallColor;
  ctx.fillRect(0, 0, WIDTH, HEIGHT);

  // 粉墙黛瓦顶檐压边
  ctx.fillStyle = '#3b4045';
  ctx.fillRect(0, 0, WIDTH, 48);

  ctx.save();
  ctx.beginPath();
  ctx.arc(cx, cy, radius, 0, TAU);
  ctx.clip();
  throughGateDrawFn(ctx, { cx, cy, radius });
  ctx.restore();

  // 青砖镶边圆门框
  ctx.strokeStyle = '#5d6266';
  ctx.lineWidth = 22;
  ctx.beginPath();
  ctx.arc(cx, cy, radius, 0, TAU);
  ctx.stroke();

  ctx.strokeStyle = '#8b9094';
  ctx.lineWidth = 4;
  ctx.beginPath();
  ctx.arc(cx, cy, radius - 11, 0, TAU);
  ctx.stroke();
  ctx.restore();
}

/** 楼外楼中式木雕冰裂/回纹花窗（支持镜头推近穿越窗格的缩放与渐隐） */
export function drawChineseLatticeWindow(ctx, {
  pushProgress = 0, // 0 = 室内雅座全貌, 1 = 镜头已完全推入窗外烟雨西湖
} = {}) {
  if (pushProgress >= 0.995) return;
  const zoom = lerp(1.0, 2.75, pushProgress);
  const alpha = 1 - Math.max(0, (pushProgress - 0.62) / 0.38);

  withCameraTransform(ctx, { zoom, anchorX: 960, anchorY: 460 }, (g) => {
    g.save();
    g.globalAlpha = alpha;

    // 四周室内暖木墙框遮幅
    const winX = 180;
    const winY = 90;
    const winW = 1560;
    const winH = 740;

    g.fillStyle = '#2d1c14';
    g.fillRect(0, 0, WIDTH, winY);
    g.fillRect(0, winY + winH, WIDTH, HEIGHT - (winY + winH));
    g.fillRect(0, winY, winX, winH);
    g.fillRect(winX + winW, winY, WIDTH - (winX + winW), winH);

    // 雕花楠木主窗框
    g.strokeStyle = '#5c3824';
    g.lineWidth = 18;
    g.strokeRect(winX, winY, winW, winH);

    // 两侧古雅木格花棂（中央留出通透赏湖主视窗）
    g.strokeStyle = '#6e442c';
    g.lineWidth = 7;
    for (const sideX of [winX, winX + winW - 220]) {
      g.strokeRect(sideX, winY, 220, winH);
      for (let row = 1; row < 5; row++) {
        const ry = winY + (winH / 5) * row;
        g.beginPath();
        g.moveTo(sideX, ry);
        g.lineTo(sideX + 220, ry);
        g.stroke();
      }
      // 中式套方回纹角花
      g.strokeRect(sideX + 45, winY + 45, 130, winH - 90);
    }

    // 顶部木雕挂落楣子
    for (let i = 0; i < 12; i++) {
      const lx = winX + 220 + i * ((winW - 440) / 12);
      g.strokeRect(lx + 4, winY + 6, (winW - 440) / 12 - 8, 42);
    }

    g.restore();
  });
}

/** 高空全景落地窗框（用于第 13 幕苏州台风酒店 & 第 16 幕深圳蛇口望海翼） */
export function drawFloorToCeilingWindow(ctx, {
  marginX = 110,
  topY = 54,
  floorY = 928,
  mullionColor = '#1b222c',
  glassReflectionAlpha = 0.14,
  frameAlpha = 1,
} = {}) {
  if (frameAlpha <= 0.01) return;
  const winW = WIDTH - marginX * 2;
  const winH = floorY - topY;

  ctx.save();
  ctx.globalAlpha = frameAlpha;

  // 室内天花暗部、两侧窗帘垂褶与木地板
  ctx.fillStyle = '#12161f';
  ctx.fillRect(0, 0, WIDTH, topY);
  ctx.fillRect(0, topY, marginX, winH);
  ctx.fillRect(WIDTH - marginX, topY, marginX, winH);

  const floorGrad = ctx.createLinearGradient(0, floorY, 0, HEIGHT);
  floorGrad.addColorStop(0, '#221b18');
  floorGrad.addColorStop(1, '#110e0d');
  ctx.fillStyle = floorGrad;
  ctx.fillRect(0, floorY, WIDTH, HEIGHT - floorY);

  // 落地窗极窄金属竖向窗梃（三分全景比例）
  ctx.strokeStyle = mullionColor;
  ctx.lineWidth = 12;
  ctx.strokeRect(marginX, topY, winW, winH);

  ctx.lineWidth = 7;
  for (const frac of [0.24, 0.76]) {
    const mx = marginX + winW * frac;
    ctx.beginPath();
    ctx.moveTo(mx, topY);
    ctx.lineTo(mx, floorY);
    ctx.stroke();
  }

  // 玻璃柔和斜向微反光带
  if (glassReflectionAlpha > 0) {
    const refl = ctx.createLinearGradient(marginX, topY, marginX + winW * 0.65, floorY);
    refl.addColorStop(0, `rgba(255, 245, 228, ${glassReflectionAlpha})`);
    refl.addColorStop(0.38, 'rgba(255, 245, 228, 0)');
    refl.addColorStop(0.72, `rgba(210, 232, 255, ${glassReflectionAlpha * 0.6})`);
    refl.addColorStop(1, 'rgba(210, 232, 255, 0)');
    ctx.fillStyle = refl;
    ctx.fillRect(marginX + 6, topY + 6, winW - 12, winH - 12);
  }

  ctx.restore();
}

/** 港珠澳大桥跨海穿梭巴士宽幅观景车窗（第 14 幕后半段 Bar 63–65） */
export function drawCrossSeaBusWindow(ctx, outsideDrawFn) {
  const x = 120;
  const y = 120;
  const w = 1680;
  const h = 720;
  const r = 34;

  ctx.save();
  ctx.fillStyle = '#1f252e';
  ctx.fillRect(0, 0, WIDTH, HEIGHT);

  ctx.save();
  ctx.beginPath();
  ctx.roundRect(x, y, w, h, r);
  ctx.clip();
  outsideDrawFn(ctx, { x, y, w, h });
  ctx.restore();

  ctx.strokeStyle = '#36404e';
  ctx.lineWidth = 18;
  ctx.beginPath();
  ctx.roundRect(x, y, w, h, r);
  ctx.stroke();

  // 中央细车窗立柱
  ctx.fillStyle = '#262e38';
  ctx.fillRect(WIDTH * 0.64, y, 18, h);
  ctx.restore();
}
