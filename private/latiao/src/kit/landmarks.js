/**
 * 标志性地标与场景核心视觉元素几何造型库 (`src/kit/landmarks.js`)
 *
 * 【铁律保障】
 * - 纯几何与画笔路径造型，**0 文字标签、0 商业品牌商标、0 版权动漫角色**。
 * - 涵盖：富士山、东京铁塔+晴空塔双塔、地中海火山与蒸汽船、西湖水墨远山与雷峰塔/断桥、
 *   故宫太和殿/天坛祈年殿/国家大剧院、颐和园/白塔/黄铜炭火铜锅涮肉/鸟巢水立方、
 *   魔法尖顶城堡/大兴凤凰穹顶、天鹅湖都市天际线/风筝、巢湖红石咀赤红砂岩礁石、
 *   苏州虎丘塔/平江路飞檐/东方之门、澳门大三巴/金色莲花高塔/黄金树/港珠澳大桥海豚中国结斜拉塔、
 *   香港维港小轮/马卡龙多尖塔梦幻城堡、深圳海上世界纯白大阶梯、悉尼大学新哥特砂岩拱廊与冬日枯枝。
 */

import { TAU } from '../beat/timeline.js';

/** 东京铁塔精细建筑造型（含红白相间油漆段、12层交叉钢骨桁架、底部跨拱、双层灯火展望台与航标塔尖） */
export function drawTokyoTower(ctx, cx, baseY, height = 340, lit = true) {
  const topY = baseY - height;
  const mastStartU = 0.80;
  const widthAt = (u) => height * (0.215 * Math.pow(Math.max(0, 1 - u), 1.62) + 0.013);

  ctx.save();

  // 夜景暖橙红与底脚探照灯大气光晕
  if (lit) {
    const halo = ctx.createRadialGradient(cx, baseY - height * 0.48, height * 0.04, cx, baseY - height * 0.48, height * 0.78);
    halo.addColorStop(0, 'rgba(255, 126, 58, 0.46)');
    halo.addColorStop(0.45, 'rgba(255, 92, 42, 0.16)');
    halo.addColorStop(1, 'rgba(255, 80, 32, 0)');
    ctx.fillStyle = halo;
    ctx.beginPath();
    ctx.arc(cx, baseY - height * 0.48, height * 0.78, 0, TAU);
    ctx.fill();

    // 底部四脚向上投射的暖金探照光束
    const upGlow = ctx.createRadialGradient(cx, baseY - height * 0.06, 4, cx, baseY - height * 0.18, height * 0.34);
    upGlow.addColorStop(0, 'rgba(255, 206, 134, 0.42)');
    upGlow.addColorStop(1, 'rgba(255, 136, 62, 0)');
    ctx.fillStyle = upGlow;
    ctx.beginPath();
    ctx.arc(cx, baseY - height * 0.12, height * 0.34, 0, TAU);
    ctx.fill();
  }

  // 塔体内部半透明核心剪影，增强日景与夜景实体量感
  ctx.beginPath();
  ctx.moveTo(cx - widthAt(0), baseY);
  for (let s = 1; s <= 14; s++) {
    const u = (s / 14) * mastStartU;
    ctx.lineTo(cx - widthAt(u), baseY - height * u);
  }
  for (let s = 14; s >= 0; s--) {
    const u = (s / 14) * mastStartU;
    ctx.lineTo(cx + widthAt(u), baseY - height * u);
  }
  ctx.closePath();
  ctx.fillStyle = lit ? 'rgba(92, 32, 22, 0.36)' : 'rgba(182, 56, 36, 0.16)';
  ctx.fill();

  // 7 段真实红白相间航标油漆分段（国际橙红 vs 洁白）与 12 层 X 交叉钢骨桁架
  const redCol = lit ? '#ff6933' : '#df4528';
  const redHighlight = lit ? '#ff9d5c' : '#f26b48';
  const whiteCol = lit ? '#ffe9d2' : '#f8f5ef';
  const levels = 12;

  for (let lv = 0; lv < levels; lv++) {
    const u0 = (lv / levels) * mastStartU;
    const u1 = ((lv + 1) / levels) * mastStartU;
    const y0 = baseY - height * u0;
    const y1 = baseY - height * u1;
    const w0 = widthAt(u0);
    const w1 = widthAt(u1);
    const isWhiteBand = lv === 4 || lv === 8 || lv === 11;
    const bandStroke = isWhiteBand ? whiteCol : redCol;

    // 外斜钢柱（双侧粗主柱 + 左侧受光提亮）
    ctx.lineCap = 'round';
    ctx.lineWidth = Math.max(2.2, height * (0.0135 - u0 * 0.008));
    ctx.strokeStyle = bandStroke;
    ctx.beginPath();
    ctx.moveTo(cx - w0, y0);
    ctx.lineTo(cx - w1, y1);
    ctx.moveTo(cx + w0, y0);
    ctx.lineTo(cx + w1, y1);
    ctx.stroke();

    // 底部 2 层镂空拱门以上才画满宽 X 桁架，底层保留四脚分叉与拱跨
    if (lv >= 2) {
      // 横梁与双层斜交 X 钢骨
      ctx.lineWidth = Math.max(1.0, height * 0.0044);
      ctx.strokeStyle = isWhiteBand ? (lit ? 'rgba(255,240,220,0.82)' : 'rgba(246,242,235,0.92)') : redHighlight;
      ctx.beginPath();
      ctx.moveTo(cx - w0, y0);
      ctx.lineTo(cx + w0, y0);
      ctx.moveTo(cx - w0, y0);
      ctx.lineTo(cx + w1, y1);
      ctx.moveTo(cx + w0, y0);
      ctx.lineTo(cx - w1, y1);
      // 中央电梯核心竖肋
      ctx.moveTo(cx - w0 * 0.32, y0);
      ctx.lineTo(cx - w1 * 0.32, y1);
      ctx.moveTo(cx + w0 * 0.32, y0);
      ctx.lineTo(cx + w1 * 0.32, y1);
      ctx.stroke();
    } else {
      // 四脚斜撑内钢柱
      ctx.lineWidth = Math.max(1.4, height * 0.006);
      ctx.strokeStyle = redHighlight;
      ctx.beginPath();
      ctx.moveTo(cx - w0 * 0.66, y0);
      ctx.lineTo(cx - w1 * 0.52, y1);
      ctx.moveTo(cx + w0 * 0.66, y0);
      ctx.lineTo(cx + w1 * 0.52, y1);
      ctx.moveTo(cx - w0, y0);
      ctx.lineTo(cx - w1 * 0.52, y1);
      ctx.moveTo(cx + w0, y0);
      ctx.lineTo(cx + w1 * 0.52, y1);
      ctx.stroke();
    }
  }

  // 标志性底部双层半圆钢拱跨脚（镂空透视）
  const archR = widthAt(0) * 0.56;
  ctx.strokeStyle = lit ? '#ff8b4d' : '#df4528';
  ctx.lineWidth = Math.max(2.2, height * 0.01);
  ctx.beginPath();
  ctx.arc(cx, baseY + height * 0.01, archR, Math.PI * 1.04, Math.PI * 1.96);
  ctx.stroke();
  ctx.lineWidth = Math.max(1.1, height * 0.0045);
  ctx.beginPath();
  ctx.arc(cx, baseY + height * 0.01, archR * 0.84, Math.PI * 1.06, Math.PI * 1.94);
  ctx.stroke();

  // 底层 FootTown 建筑基座微轮廓
  ctx.fillStyle = lit ? '#1d2236' : '#c6bfb4';
  ctx.fillRect(cx - widthAt(0) * 0.82, baseY - height * 0.055, widthAt(0) * 1.64, height * 0.055);
  if (lit) {
    ctx.fillStyle = 'rgba(255, 214, 146, 0.55)';
    for (let k = -4; k <= 4; k++) {
      ctx.fillRect(cx + k * (widthAt(0) * 0.16) - 2, baseY - height * 0.036, 4, height * 0.018);
    }
  }

  // 顶部红白相间数字广播天线桅杆 + 微波天线托盘 + 航空红灯
  const mastBaseY = baseY - height * mastStartU;
  const mastH = mastBaseY - topY;
  for (let seg = 0; seg < 6; seg++) {
    const sy0 = topY + (seg / 6) * mastH;
    const sy1 = topY + ((seg + 1) / 6) * mastH;
    ctx.strokeStyle = seg % 2 === 0 ? whiteCol : redCol;
    ctx.lineWidth = Math.max(1.8, (height * 0.014) * (0.42 + (seg / 6) * 0.65));
    ctx.beginPath();
    ctx.moveTo(cx, sy0);
    ctx.lineTo(cx, sy1);
    ctx.stroke();
  }
  // 天线中段小型环台
  ctx.fillStyle = whiteCol;
  ctx.fillRect(cx - height * 0.022, topY + mastH * 0.52, height * 0.044, Math.max(2.5, height * 0.011));
  ctx.fillRect(cx - height * 0.016, topY + mastH * 0.28, height * 0.032, Math.max(2, height * 0.009));
  // 塔尖红灯
  if (lit) {
    ctx.fillStyle = '#ff4438';
    ctx.shadowColor = '#ff3828';
    ctx.shadowBlur = 10;
    ctx.beginPath();
    ctx.arc(cx, topY, Math.max(2.2, height * 0.008), 0, TAU);
    ctx.fill();
    ctx.shadowBlur = 0;
  }

  // 双层精致展望台（150m 主展望台双阶结构 + 250m 顶层展望台 + 细密窗格）
  const drawDeck = (dy, dw, dh, panes) => {
    ctx.save();
    // 底部斜撑托架
    ctx.fillStyle = lit ? '#8e3a28' : '#b83c26';
    ctx.beginPath();
    ctx.moveTo(cx - dw * 0.54, dy + dh);
    ctx.lineTo(cx + dw * 0.54, dy + dh);
    ctx.lineTo(cx + dw * 0.4, dy + dh + dh * 0.32);
    ctx.lineTo(cx - dw * 0.4, dy + dh + dh * 0.32);
    ctx.closePath();
    ctx.fill();

    // 展望台主体外框（白底红檐）
    if (lit) {
      ctx.shadowColor = '#ffaa45';
      ctx.shadowBlur = 16;
    }
    ctx.fillStyle = lit ? '#ffe6b3' : '#f7f4ec';
    ctx.beginPath();
    ctx.roundRect(cx - dw / 2, dy, dw, dh, 3);
    ctx.fill();
    ctx.shadowBlur = 0;

    // 上下红白饰带
    ctx.fillStyle = redCol;
    ctx.fillRect(cx - dw * 0.52, dy, dw * 1.04, Math.max(2, dh * 0.18));
    ctx.fillRect(cx - dw * 0.52, dy + dh * 0.82, dw * 1.04, Math.max(2, dh * 0.18));

    // 环绕式玻璃观景窗格
    const winY = dy + dh * 0.26;
    const winH = dh * 0.48;
    ctx.fillStyle = lit ? '#fff8df' : '#587fa6';
    ctx.fillRect(cx - dw * 0.45, winY, dw * 0.9, winH);
    ctx.fillStyle = lit ? 'rgba(130, 56, 24, 0.52)' : 'rgba(245, 248, 252, 0.72)';
    for (let p = 1; p < panes; p++) {
      const px = cx - dw * 0.45 + (dw * 0.9 * p) / panes;
      ctx.fillRect(px - 0.8, winY, 1.6, winH);
    }
    ctx.restore();
  };

  drawDeck(baseY - height * 0.395, height * 0.205, height * 0.062, 10);
  drawDeck(baseY - height * 0.695, height * 0.106, height * 0.04, 6);

  ctx.restore();
}

/** 东京晴空塔精细建筑造型（含白蓝圆柱渐缩晶格钢网、中央心柱、350m 天望甲板、450m 螺旋天望回廊与“粋”冰蓝流光） */
export function drawSkytree(ctx, cx, baseY, height = 430, lit = true) {
  const topY = baseY - height;
  const shaftTop = topY + height * 0.185;
  const widthAt = (u) => height * (0.088 * Math.pow(Math.max(0, 1 - u), 1.32) + 0.017);

  ctx.save();

  // “粋 (Iki)” 冷白淡青夜空大气光晕
  if (lit) {
    const halo = ctx.createRadialGradient(cx, baseY - height * 0.52, height * 0.03, cx, baseY - height * 0.52, height * 0.64);
    halo.addColorStop(0, 'rgba(118, 212, 255, 0.44)');
    halo.addColorStop(0.5, 'rgba(72, 168, 240, 0.15)');
    halo.addColorStop(1, 'rgba(62, 148, 232, 0)');
    ctx.fillStyle = halo;
    ctx.beginPath();
    ctx.arc(cx, baseY - height * 0.52, height * 0.64, 0, TAU);
    ctx.fill();
  }

  // 圆柱体立体明暗塔身底色（“晴空塔白”青瓷白蓝调）
  const maxW = widthAt(0);
  const bodyGrad = ctx.createLinearGradient(cx - maxW, 0, cx + maxW, 0);
  if (lit) {
    bodyGrad.addColorStop(0, '#5a94c4');
    bodyGrad.addColorStop(0.32, '#cceeff');
    bodyGrad.addColorStop(0.55, '#eefaff');
    bodyGrad.addColorStop(0.82, '#78b6e0');
    bodyGrad.addColorStop(1, '#3b6a96');
  } else {
    bodyGrad.addColorStop(0, '#9db2c7');
    bodyGrad.addColorStop(0.38, '#eef5fa');
    bodyGrad.addColorStop(0.75, '#cad8e6');
    bodyGrad.addColorStop(1, '#7f95ab');
  }

  ctx.beginPath();
  ctx.moveTo(cx - widthAt(0), baseY);
  for (let s = 1; s <= 16; s++) {
    const u = s / 16;
    ctx.lineTo(cx - widthAt(u), baseY - (baseY - shaftTop) * u);
  }
  for (let s = 16; s >= 0; s--) {
    const u = s / 16;
    ctx.lineTo(cx + widthAt(u), baseY - (baseY - shaftTop) * u);
  }
  ctx.closePath();
  ctx.fillStyle = bodyGrad;
  ctx.fill();

  // 中央“心柱”核心竖向流光脊线（粋 Iki 特色浅青灯带）
  if (lit) {
    const coreGrad = ctx.createLinearGradient(cx, shaftTop, cx, baseY);
    coreGrad.addColorStop(0, 'rgba(218, 250, 255, 0.92)');
    coreGrad.addColorStop(0.5, 'rgba(116, 224, 255, 0.72)');
    coreGrad.addColorStop(1, 'rgba(64, 178, 240, 0.35)');
    ctx.fillStyle = coreGrad;
    ctx.fillRect(cx - height * 0.007, shaftTop, height * 0.014, baseY - shaftTop);
  }

  // 密集交织的菱形钢管外骨架晶格（18 层）
  ctx.save();
  ctx.clip(); // 借用上面刚闭合的塔身路径裁切内部晶格
  ctx.strokeStyle = lit ? 'rgba(232, 250, 255, 0.56)' : 'rgba(72, 92, 114, 0.34)';
  ctx.lineWidth = Math.max(0.85, height * 0.0024);
  const segs = 18;
  for (let k = 0; k < segs; k++) {
    const u0 = k / segs;
    const u1 = (k + 1) / segs;
    const y0 = baseY - (baseY - shaftTop) * u0;
    const y1 = baseY - (baseY - shaftTop) * u1;
    const w0 = widthAt(u0);
    const w1 = widthAt(u1);
    ctx.beginPath();
    ctx.moveTo(cx - w0, y0);
    ctx.lineTo(cx + w1, y1);
    ctx.moveTo(cx + w0, y0);
    ctx.lineTo(cx - w1, y1);
    ctx.moveTo(cx - w0, y0);
    ctx.lineTo(cx + w0, y0);
    ctx.stroke();
  }
  ctx.restore();

  // 外缘高光钢骨勾边
  ctx.strokeStyle = lit ? 'rgba(220, 248, 255, 0.72)' : 'rgba(102, 122, 145, 0.55)';
  ctx.lineWidth = Math.max(1.2, height * 0.0038);
  ctx.beginPath();
  ctx.moveTo(cx - widthAt(0), baseY);
  ctx.quadraticCurveTo(cx - height * 0.036, baseY - height * 0.42, cx - widthAt(1), shaftTop);
  ctx.moveTo(cx + widthAt(0), baseY);
  ctx.quadraticCurveTo(cx + height * 0.036, baseY - height * 0.42, cx + widthAt(1), shaftTop);
  ctx.stroke();

  // 顶部数字广播增益塔尖（两级台阶渐变细柱 + 航空闪烁红点）
  ctx.strokeStyle = lit ? '#f2fcff' : '#dce6f0';
  ctx.lineWidth = Math.max(3.6, height * 0.011);
  ctx.beginPath();
  ctx.moveTo(cx, shaftTop + 4);
  ctx.lineTo(cx, topY + height * 0.085);
  ctx.stroke();
  ctx.lineWidth = Math.max(2.0, height * 0.0055);
  ctx.beginPath();
  ctx.moveTo(cx, topY + height * 0.085);
  ctx.lineTo(cx, topY);
  ctx.stroke();

  if (lit) {
    ctx.fillStyle = '#ff4a4a';
    ctx.shadowColor = '#ff3838';
    ctx.shadowBlur = 8;
    for (const ay of [topY + 2, topY + height * 0.085]) {
      ctx.beginPath();
      ctx.arc(cx, ay, Math.max(1.8, height * 0.006), 0, TAU);
      ctx.fill();
    }
    ctx.shadowBlur = 0;
  }

  // 350m 天望甲板（三层倒圆台流线玻璃环 + 顶部青蓝 Iki 霓虹冠环）
  const d1Y = baseY - height * 0.585;
  const d1H = height * 0.062;
  const d1TopW = height * 0.122;
  const d1BotW = height * 0.092;
  if (lit) {
    ctx.shadowColor = '#6bd4ff';
    ctx.shadowBlur = 18;
  }
  ctx.fillStyle = lit ? '#e4f8ff' : '#e6eff7';
  ctx.beginPath();
  ctx.moveTo(cx - d1TopW / 2, d1Y);
  ctx.lineTo(cx + d1TopW / 2, d1Y);
  ctx.lineTo(cx + d1BotW / 2, d1Y + d1H);
  ctx.lineTo(cx - d1BotW / 2, d1Y + d1H);
  ctx.closePath();
  ctx.fill();
  ctx.shadowBlur = 0;

  // 甲板三层细密观景窗条
  for (let row = 0; row < 3; row++) {
    const ry = d1Y + d1H * (0.18 + row * 0.26);
    const rw = d1TopW - row * (d1TopW - d1BotW) * 0.28;
    ctx.fillStyle = lit ? (row === 0 ? '#72e4ff' : '#fff7e0') : '#5d84a8';
    ctx.fillRect(cx - rw * 0.46, ry, rw * 0.92, Math.max(1.8, d1H * 0.14));
  }

  // 450m 天望回廊（标志性斜绕圆柱玻璃走廊 + 冰蓝发光边）
  const d2Y = baseY - height * 0.742;
  const d2W = height * 0.082;
  const d2H = height * 0.036;
  ctx.fillStyle = lit ? '#dcf6ff' : '#dde8f2';
  ctx.beginPath();
  ctx.roundRect(cx - d2W / 2, d2Y, d2W, d2H, 4);
  ctx.fill();
  // 标志性斜升螺旋玻璃走廊亮带
  ctx.strokeStyle = lit ? '#70e8ff' : '#5882a8';
  ctx.lineWidth = Math.max(2.2, d2H * 0.26);
  ctx.beginPath();
  ctx.moveTo(cx - d2W * 0.45, d2Y + d2H * 0.74);
  ctx.lineTo(cx + d2W * 0.45, d2Y + d2H * 0.26);
  ctx.stroke();

  ctx.restore();
}

/** 覆雪富士山精细浮世绘/新海诚画风（含宝永山右侧微肩、东西受光阴阳坡面、立体雪沟与山腰柔雾云带） */
export function drawMountFuji(ctx, cx, baseY, width = 760, height = 270) {
  const topY = baseY - height;
  ctx.save();

  // 1. 构建带轻微左侧受光坡与右侧宝永山肩脊的真实富士山外轮廓
  const traceMountain = () => {
    ctx.beginPath();
    ctx.moveTo(cx - width * 0.52, baseY);
    ctx.bezierCurveTo(
      cx - width * 0.27, baseY - height * 0.22,
      cx - width * 0.14, baseY - height * 0.64,
      cx - width * 0.058, topY + height * 0.015
    );
    // 平缓微凹的火山口山巅轮廓
    ctx.quadraticCurveTo(cx, topY + height * 0.032, cx + width * 0.056, topY + height * 0.012);
    // 右坡与经典宝永山微凸山肩
    ctx.bezierCurveTo(
      cx + width * 0.115, baseY - height * 0.72,
      cx + width * 0.155, baseY - height * 0.56,
      cx + width * 0.195, baseY - height * 0.48
    );
    ctx.quadraticCurveTo(cx + width * 0.225, baseY - height * 0.47, cx + width * 0.242, baseY - height * 0.42);
    ctx.bezierCurveTo(
      cx + width * 0.32, baseY - height * 0.24,
      cx + width * 0.42, baseY - height * 0.08,
      cx + width * 0.52, baseY
    );
    ctx.closePath();
  };

  // 基础晴空群青大气渐变山体
  traceMountain();
  const bodyGrad = ctx.createLinearGradient(cx - width * 0.25, topY, cx + width * 0.28, baseY);
  bodyGrad.addColorStop(0.0, '#456b9e');
  bodyGrad.addColorStop(0.45, '#5d85b8');
  bodyGrad.addColorStop(0.82, '#8cb0d4');
  bodyGrad.addColorStop(1.0, '#bdd5ea');
  ctx.fillStyle = bodyGrad;
  ctx.fill();

  // 裁切至山体内部绘制光影山脊与雪冠，杜绝毛边溢出
  ctx.save();
  traceMountain();
  ctx.clip();

  // 2. 右侧（背光西坡）深邃青靛阴影面，塑造强烈立体体积感
  const shadowGrad = ctx.createLinearGradient(cx + width * 0.02, topY, cx + width * 0.48, baseY);
  shadowGrad.addColorStop(0, 'rgba(34, 58, 102, 0.72)');
  shadowGrad.addColorStop(0.65, 'rgba(54, 82, 128, 0.44)');
  shadowGrad.addColorStop(1, 'rgba(116, 152, 196, 0.14)');
  ctx.fillStyle = shadowGrad;
  ctx.beginPath();
  ctx.moveTo(cx + width * 0.01, topY);
  ctx.quadraticCurveTo(cx + width * 0.065, baseY - height * 0.44, cx + width * 0.16, baseY);
  ctx.lineTo(cx + width * 0.56, baseY);
  ctx.lineTo(cx + width * 0.56, topY);
  ctx.closePath();
  ctx.fill();

  // 3. 左侧受光面柔和冰川山脊暗沟纹
  ctx.strokeStyle = 'rgba(42, 68, 112, 0.22)';
  ctx.lineWidth = Math.max(2, width * 0.005);
  for (const [rx0, rx1] of [[-0.032, -0.22], [-0.012, -0.09], [0.028, 0.14], [0.048, 0.28]]) {
    ctx.beginPath();
    ctx.moveTo(cx + width * rx0, topY + height * 0.06);
    ctx.quadraticCurveTo(cx + width * (rx0 + rx1) * 0.46, baseY - height * 0.48, cx + width * rx1, baseY - height * 0.06);
    ctx.stroke();
  }

  // 4. 精细多指状锯齿积雪冠（左暖白受光 + 右淡冰蓝背光双色立体雪顶）
  const traceSnowCap = () => {
    ctx.beginPath();
    ctx.moveTo(cx - width * 0.08, topY - 4);
    ctx.lineTo(cx + width * 0.08, topY - 4);
    ctx.lineTo(cx + width * 0.175, topY + height * 0.37);
    ctx.lineTo(cx + width * 0.125, topY + height * 0.31);
    ctx.lineTo(cx + width * 0.098, topY + height * 0.42);
    ctx.lineTo(cx + width * 0.056, topY + height * 0.32);
    ctx.lineTo(cx + width * 0.026, topY + height * 0.44);
    ctx.lineTo(cx - width * 0.008, topY + height * 0.34);
    ctx.lineTo(cx - width * 0.048, topY + height * 0.45);
    ctx.lineTo(cx - width * 0.082, topY + height * 0.33);
    ctx.lineTo(cx - width * 0.122, topY + height * 0.41);
    ctx.lineTo(cx - width * 0.155, topY + height * 0.30);
    ctx.lineTo(cx - width * 0.185, topY + height * 0.35);
    ctx.closePath();
  };

  traceSnowCap();
  const snowGrad = ctx.createLinearGradient(cx - width * 0.14, topY, cx + width * 0.16, topY + height * 0.44);
  snowGrad.addColorStop(0.0, '#fffefb');
  snowGrad.addColorStop(0.5, '#f6f8fc');
  snowGrad.addColorStop(1.0, '#d2e2f4');
  ctx.fillStyle = snowGrad;
  ctx.fill();

  // 雪冠右侧背光冷冰蓝阴影面
  ctx.save();
  traceSnowCap();
  ctx.clip();
  ctx.fillStyle = 'rgba(138, 174, 218, 0.48)';
  ctx.beginPath();
  ctx.moveTo(cx + width * 0.008, topY);
  ctx.quadraticCurveTo(cx + width * 0.048, topY + height * 0.25, cx + width * 0.09, topY + height * 0.46);
  ctx.lineTo(cx + width * 0.22, topY + height * 0.46);
  ctx.lineTo(cx + width * 0.22, topY);
  ctx.closePath();
  ctx.fill();
  ctx.restore();

  // 5. 山脚大气透视薄雾渐融（呈现 50 公里外雄伟远山的空气感）
  const baseMist = ctx.createLinearGradient(0, baseY - height * 0.34, 0, baseY);
  baseMist.addColorStop(0, 'rgba(226, 240, 252, 0)');
  baseMist.addColorStop(0.65, 'rgba(224, 239, 252, 0.36)');
  baseMist.addColorStop(1, 'rgba(232, 244, 254, 0.72)');
  ctx.fillStyle = baseMist;
  ctx.fillRect(cx - width * 0.55, baseY - height * 0.34, width * 1.1, height * 0.36);

  ctx.restore();

  // 6. 环绕山腰的柔雾云带（使用羽化径向渐变软化边缘，绝无生硬几何切边）
  ctx.save();
  for (const [ox, oy, rx, ry, a] of [
    [-0.18, -0.22, 0.22, 0.045, 0.42],
    [0.02, -0.23, 0.28, 0.052, 0.50],
    [0.21, -0.20, 0.20, 0.042, 0.36],
  ]) {
    const gx = cx + width * ox;
    const gy = baseY + height * oy;
    const gr = width * rx;
    const g = ctx.createRadialGradient(gx, gy, gr * 0.1, gx, gy, gr);
    g.addColorStop(0, `rgba(255, 254, 250, ${a})`);
    g.addColorStop(0.6, `rgba(244, 249, 255, ${a * 0.45})`);
    g.addColorStop(1, 'rgba(244, 249, 255, 0)');
    ctx.fillStyle = g;
    ctx.save();
    ctx.translate(gx, gy);
    ctx.scale(1, (height * ry) / gr);
    ctx.beginPath();
    ctx.arc(0, 0, gr, 0, TAU);
    ctx.fill();
    ctx.restore();
  }
  ctx.restore();

  ctx.restore();
}

/** 剧场版立体厚涂晴空积云（单路径一体成型 + 柔焦径向受光高光，蓬松自然无贴纸边缘） */
export {paintCloud as drawVolumetricCloud} from './illustration.js';

/** 天坛祈年殿博物馆级精细建筑造型（三重群青琉璃瓦垄攒尖飞檐、和玺彩画斗拱、雕花朱红隔扇窗、三层汉白玉祈谷坛螭首与丹陛御路） */
export function drawTempleOfHeaven(ctx, cx, baseY, scale = 1) {
  ctx.save();
  ctx.translate(cx, baseY);
  ctx.scale(scale, scale);

  // 1. 三层汉白玉圆形祈谷坛基座（带受光立体渐变、雕花栏板、望柱莲花头与两侧螭首排水石雕）
  for (let i = 0; i < 3; i++) {
    const w = 420 - i * 56;
    const h = 21;
    const ty = -h - i * 21;

    // 立体圆柱感汉白玉石台渐变（左暖金受光 -> 右冷灰背影）
    const marbleGrad = ctx.createLinearGradient(-w / 2, ty, w / 2, ty);
    marbleGrad.addColorStop(0.0, '#fcf7ec');
    marbleGrad.addColorStop(0.42, '#f4ecdc');
    marbleGrad.addColorStop(0.78, '#dfd4c0');
    marbleGrad.addColorStop(1.0, '#c6b9a2');
    ctx.fillStyle = marbleGrad;
    ctx.fillRect(-w / 2, ty, w, h);

    // 须弥座底层叠涩阴影与顶缘束腰压线
    ctx.fillStyle = 'rgba(116, 100, 82, 0.34)';
    ctx.fillRect(-w / 2, ty + h - 4, w, 4);
    ctx.fillStyle = '#fffcf5';
    ctx.fillRect(-w / 2 - 3, ty, w + 6, 3);

    // 精致汉白玉雕花栏板与莲花望柱列
    const posts = 16 - i * 2;
    ctx.fillStyle = 'rgba(248, 241, 228, 0.92)';
    ctx.fillRect(-w / 2, ty - 7, w, 7);
    ctx.strokeStyle = 'rgba(156, 142, 122, 0.42)';
    ctx.lineWidth = 1;
    ctx.strokeRect(-w / 2, ty - 7, w, 7);

    for (let p = 0; p <= posts; p++) {
      const px = -w / 2 + (w / posts) * p;
      ctx.fillStyle = '#fdf9f0';
      ctx.fillRect(px - 2.2, ty - 11, 4.4, 12);
      // 柱头圆润莲花小宝珠
      ctx.beginPath();
      ctx.arc(px, ty - 11.5, 2.3, 0, TAU);
      ctx.fill();
    }

    // 坛台左右边缘标志性汉白玉雕龙螭首微凸细节
    ctx.fillStyle = '#f2e8d6';
    ctx.fillRect(-w / 2 - 8, ty + 1, 8, 4.5);
    ctx.fillRect(w / 2, ty + 1, 8, 4.5);
  }

  // 中央三出陛汉白玉御路台阶与云龙丹陛石雕斜坡
  ctx.fillStyle = '#efe7d8';
  ctx.fillRect(-38, -64, 76, 64);
  ctx.fillStyle = '#e2d7c4';
  ctx.fillRect(-15, -64, 30, 64);
  // 丹陛石雕浅浮雕云纹暗示
  ctx.strokeStyle = 'rgba(150, 134, 112, 0.55)';
  ctx.lineWidth = 1.4;
  ctx.strokeRect(-15, -64, 30, 64);
  for (let st = 0; st < 9; st++) {
    const sy = -58 + st * 7;
    ctx.beginPath();
    ctx.moveTo(-36, sy);
    ctx.lineTo(-17, sy);
    ctx.moveTo(17, sy);
    ctx.lineTo(36, sy);
    ctx.stroke();
  }
  // 台阶两侧斜坡白玉扶手栏板
  ctx.fillStyle = '#faf5ea';
  ctx.fillRect(-41, -66, 5, 66);
  ctx.fillRect(36, -66, 5, 66);

  // 2. 三重朱红圆柱殿身、青绿金和玺斗拱额枋与深蓝琉璃瓦垄攒尖飞檐
  const tiers = [
    { y: -63, bodyW: 196, bodyH: 46, roofW: 274, roofH: 42, cols: 8, hasDoors: true },
    { y: -130, bodyW: 150, bodyH: 32, roofW: 214, roofH: 38, cols: 6, hasDoors: false },
    { y: -188, bodyW: 106, bodyH: 26, roofW: 168, roofH: 54, cols: 4, hasDoors: false },
  ];

  for (let idx = 0; idx < tiers.length; idx++) {
    const tier = tiers[idx];
    const bodyTop = tier.y - tier.bodyH;

    // 立体圆柱朱红殿身（左暖红受光 -> 右深绯阴影）
    const bodyGrad = ctx.createLinearGradient(-tier.bodyW / 2, bodyTop, tier.bodyW / 2, bodyTop);
    bodyGrad.addColorStop(0.0, '#b8322a');
    bodyGrad.addColorStop(0.45, '#9d2420');
    bodyGrad.addColorStop(0.85, '#781b18');
    bodyGrad.addColorStop(1.0, '#5a1312');
    ctx.fillStyle = bodyGrad;
    ctx.fillRect(-tier.bodyW / 2, bodyTop, tier.bodyW, tier.bodyH);

    // 殿内朱红明柱与雕花格扇菱花金窗细节
    const stepX = tier.bodyW / tier.cols;
    for (let c = 0; c < tier.cols; c++) {
      const gx = -tier.bodyW / 2 + c * stepX;
      if (tier.hasDoors) {
        // 温暖透光的金色隔扇菱花窗格
        ctx.fillStyle = (c === 3 || c === 4) ? '#f0c56e' : '#c89b52';
        ctx.globalAlpha = (c === 3 || c === 4) ? 0.65 : 0.36;
        ctx.fillRect(gx + 4, bodyTop + 14, stepX - 8, tier.bodyH - 17);
        ctx.globalAlpha = 1;
        // 细腻窗棂横格
        ctx.strokeStyle = 'rgba(116, 26, 22, 0.72)';
        ctx.lineWidth = 1;
        ctx.strokeRect(gx + 4, bodyTop + 14, stepX - 8, tier.bodyH - 17);
      }
      // 圆柱投影与高光柱身
      ctx.fillStyle = 'rgba(54, 10, 10, 0.42)';
      ctx.fillRect(gx - 2.4, bodyTop + 11, 4.8, tier.bodyH - 11);
      ctx.fillStyle = '#cf463a';
      ctx.fillRect(gx - 1.2, bodyTop + 11, 2.2, tier.bodyH - 11);
    }

    // 华丽青绿和玺彩画斗拱额枋带（群青 + 石绿 + 鎏金三色叠层 + 细密斗拱齿影）
    ctx.fillStyle = '#1b4744';
    ctx.fillRect(-tier.bodyW / 2 - 4, bodyTop, tier.bodyW + 8, 12);
    ctx.fillStyle = '#2d7266';
    ctx.fillRect(-tier.bodyW / 2 - 3, bodyTop + 2, tier.bodyW + 6, 5);
    ctx.fillStyle = '#ebbf5a';
    ctx.fillRect(-tier.bodyW / 2 - 4, bodyTop + 9.5, tier.bodyW + 8, 2.6);
    // 细密斗拱托块节奏
    ctx.fillStyle = '#e5b852';
    for (let d = -tier.bodyW / 2 + 4; d < tier.bodyW / 2 - 4; d += 11) {
      ctx.fillRect(d, bodyTop + 2.5, 4.5, 4.5);
    }

    // 顶层中轴悬挂鎏金雕框小匾额（纯装饰几何金框，0 可读文字）
    if (idx === 2) {
      ctx.fillStyle = '#204578';
      ctx.strokeStyle = '#f2c862';
      ctx.lineWidth = 2;
      ctx.fillRect(-10, bodyTop + 10, 20, 14);
      ctx.strokeRect(-10, bodyTop + 10, 20, 14);
    }

    // 标志性群青深蓝琉璃攒尖大屋顶（反宇飞檐 + 左右日光立体渐变 + 放射瓦垄高光）
    const roofTopY = bodyTop - tier.roofH;
    const traceRoof = () => {
      ctx.beginPath();
      ctx.moveTo(-tier.roofW / 2 - 12, bodyTop + 3);
      ctx.quadraticCurveTo(-tier.roofW * 0.44, bodyTop - 6, -tier.roofW * 0.24, bodyTop - tier.roofH * 0.48);
      ctx.quadraticCurveTo(-tier.roofW * 0.08, roofTopY + tier.roofH * 0.14, 0, roofTopY);
      ctx.quadraticCurveTo(tier.roofW * 0.08, roofTopY + tier.roofH * 0.14, tier.roofW * 0.24, bodyTop - tier.roofH * 0.48);
      ctx.quadraticCurveTo(tier.roofW * 0.44, bodyTop - 6, tier.roofW / 2 + 12, bodyTop + 3);
      ctx.quadraticCurveTo(0, bodyTop + 8, -tier.roofW / 2 - 12, bodyTop + 3);
      ctx.closePath();
    };

    traceRoof();
    const roofGrad = ctx.createLinearGradient(-tier.roofW / 2, roofTopY, tier.roofW / 2, bodyTop + 6);
    roofGrad.addColorStop(0.0, '#3a6eb8');
    roofGrad.addColorStop(0.32, '#27579c');
    roofGrad.addColorStop(0.66, '#1a3d73');
    roofGrad.addColorStop(1.0, '#10264c');
    ctx.fillStyle = roofGrad;
    ctx.fill();

    // 裁切在琉璃瓦面内绘制放射状琉璃瓦垄线与夕阳高光琉璃光泽
    ctx.save();
    traceRoof();
    ctx.clip();
    const ribs = 18 - idx * 3;
    for (let r = -ribs; r <= ribs; r++) {
      const frac = r / ribs;
      ctx.strokeStyle = frac < -0.15
        ? 'rgba(138, 188, 245, 0.34)'
        : frac < 0.2
          ? 'rgba(92, 146, 212, 0.22)'
          : 'rgba(12, 24, 52, 0.36)';
      ctx.lineWidth = 1.25;
      ctx.beginPath();
      ctx.moveTo(0, roofTopY - 2);
      ctx.quadraticCurveTo(frac * tier.roofW * 0.26, bodyTop - tier.roofH * 0.34, frac * (tier.roofW * 0.54), bodyTop + 8);
      ctx.stroke();
    }
    ctx.restore();

    // 飞檐檐口鎏金瓦当滴水亮线与起翘翼角
    ctx.strokeStyle = 'rgba(246, 208, 118, 0.72)';
    ctx.lineWidth = 2.2;
    ctx.beginPath();
    ctx.moveTo(-tier.roofW / 2 - 11, bodyTop + 3);
    ctx.quadraticCurveTo(0, bodyTop + 8, tier.roofW / 2 + 11, bodyTop + 3);
    ctx.stroke();
  }

  // 3. 殿顶多节莲花座鎏金宝顶与流光相轮尖刹
  ctx.fillStyle = '#d9a43c';
  ctx.beginPath();
  ctx.ellipse(0, -267, 16, 6, 0, 0, TAU);
  ctx.fill();
  const finialGrad = ctx.createRadialGradient(-3, -278, 2, 0, -276, 13);
  finialGrad.addColorStop(0, '#fff7cf');
  finialGrad.addColorStop(0.55, '#f4ca5e');
  finialGrad.addColorStop(1, '#b88022');
  ctx.fillStyle = finialGrad;
  ctx.beginPath();
  ctx.arc(0, -277, 10.5, 0, TAU);
  ctx.fill();
  ctx.fillRect(-3.2, -304, 6.4, 24);
  ctx.beginPath();
  ctx.arc(0, -306, 5.2, 0, TAU);
  ctx.fill();

  ctx.restore();
}

/** 老北京丰盛京味雅桌：黄铜炭火铜锅涮肉 + 果木片皮北京烤鸭（配荷叶薄饼蒸笼、甜面酱葱丝黄瓜条、手切羊肉卷、鲜蔬与二八麻酱碗） */
export function drawCopperHotpotTable(ctx, cx, cy, t = 0, scale = 1) {
  ctx.save();
  ctx.translate(cx, cy);
  ctx.scale(scale, scale);

  // 1. 加大款温润老榆木圆桌厚重桌沿与宽阔桌面（充足空间从容摆下铜锅涮肉与一整套北京烤鸭）
  ctx.fillStyle = '#472818';
  ctx.beginPath();
  ctx.ellipse(0, 62, 344, 98, 0, 0, TAU);
  ctx.fill();

  const tableGrad = ctx.createRadialGradient(0, 16, 36, 0, 48, 348);
  tableGrad.addColorStop(0, '#925b3b');
  tableGrad.addColorStop(0.62, '#6f4027');
  tableGrad.addColorStop(1, '#4b2918');
  ctx.fillStyle = tableGrad;
  ctx.beginPath();
  ctx.ellipse(0, 48, 342, 96, 0, 0, TAU);
  ctx.fill();
  ctx.strokeStyle = '#aa6e47';
  ctx.lineWidth = 3.5;
  ctx.stroke();

  // 桌面温润中式暗金圆桌边线
  ctx.strokeStyle = 'rgba(232, 184, 118, 0.24)';
  ctx.lineWidth = 1.6;
  ctx.beginPath();
  ctx.ellipse(0, 48, 326, 88, 0, 0, TAU);
  ctx.stroke();

  // 2. 后侧配菜：左后翠绿油菜鲜蔬青瓷盘 + 右后清香糖蒜粉丝碟
  ctx.fillStyle = '#e7efe8';
  ctx.beginPath();
  ctx.ellipse(-148, -6, 48, 16, -0.1, 0, TAU);
  ctx.fill();
  for (let v = -2; v <= 2; v++) {
    ctx.fillStyle = v % 2 === 0 ? '#4e8a4c' : '#6ca864';
    ctx.beginPath();
    ctx.ellipse(-148 + v * 12, -8, 11, 5.5, -0.25 + v * 0.12, 0, TAU);
    ctx.fill();
  }

  ctx.fillStyle = '#f5f1e6';
  ctx.beginPath();
  ctx.ellipse(134, -12, 44, 15, 0.1, 0, TAU);
  ctx.fill();
  ctx.strokeStyle = 'rgba(235, 224, 198, 0.9)';
  ctx.lineWidth = 2;
  for (let f = -2; f <= 2; f++) {
    ctx.beginPath();
    ctx.arc(134 + f * 8, -13, 7, 0.2, Math.PI * 1.4);
    ctx.stroke();
  }

  // 3. 左侧经典手切鲜羊肉卷大盘（青花瓷椭圆盘 + 红白大理石纹手切羊肉卷）
  {
    const lx = -212;
    const ly = 44;
    ctx.fillStyle = '#f7f3ea';
    ctx.strokeStyle = '#5c7c9e';
    ctx.lineWidth = 1.8;
    ctx.beginPath();
    ctx.ellipse(lx, ly, 72, 27, -0.08, 0, TAU);
    ctx.fill();
    ctx.stroke();
    ctx.strokeStyle = 'rgba(92, 124, 158, 0.35)';
    ctx.lineWidth = 1;
    ctx.beginPath();
    ctx.ellipse(lx, ly, 62, 21, -0.08, 0, TAU);
    ctx.stroke();
    for (let row = 0; row < 2; row++) {
      for (let k = -2; k <= 2; k++) {
        const mx = lx + k * 19 + (row === 1 ? 6 : -4);
        const my = ly - 5 + row * 11 + Math.abs(k) * 1.2;
        ctx.fillStyle = '#c43e3a';
        ctx.beginPath();
        ctx.ellipse(mx, my, 10.5, 6.4, -0.2, 0, TAU);
        ctx.fill();
        ctx.fillStyle = '#fbe9e3';
        ctx.beginPath();
        ctx.ellipse(mx - 2.4, my - 0.8, 4.4, 4.2, -0.2, 0, TAU);
        ctx.fill();
      }
    }
  }

  // 4. 右侧重头戏：【果木片皮北京烤鸭】大盘 + 竹编荷叶薄饼小笼屉 + 甜面酱葱丝黄瓜条三味碟
  {
    // 4a. 右后小竹笼屉（内盛叠放整齐的半透明荷叶薄饼）
    const bx = 256;
    const by = 4;
    ctx.fillStyle = '#b48148';
    ctx.beginPath();
    ctx.ellipse(bx, by + 6, 35, 14, 0, 0, TAU);
    ctx.fill();
    ctx.fillStyle = '#d4a364';
    ctx.fillRect(bx - 35, by - 8, 70, 14);
    ctx.fillStyle = '#e4bc82';
    ctx.beginPath();
    ctx.ellipse(bx, by - 8, 35, 13, 0, 0, TAU);
    ctx.fill();
    ctx.strokeStyle = '#996a36';
    ctx.lineWidth = 1.6;
    ctx.stroke();
    // 笼屉内折成扇形的洁白薄荷叶饼
    for (let p = -2; p <= 2; p++) {
      ctx.fillStyle = p % 2 === 0 ? '#fdf9f0' : '#f4ece0';
      ctx.beginPath();
      ctx.ellipse(bx + p * 8, by - 9 + Math.abs(p) * 0.8, 12, 6.2, p * 0.14, 0, TAU);
      ctx.fill();
      ctx.strokeStyle = 'rgba(186, 168, 142, 0.55)';
      ctx.lineWidth = 0.9;
      ctx.stroke();
    }

    // 4b. 青花白瓷椭圆大盘盛放油润红亮【北京片皮烤鸭】（两层扇形码放的焦糖枣红脆皮鸭片）
    const dx = 196;
    const dy = 52;
    ctx.fillStyle = 'rgba(32, 16, 10, 0.32)';
    ctx.beginPath();
    ctx.ellipse(dx + 3, dy + 6, 86, 33, 0.06, 0, TAU);
    ctx.fill();

    ctx.fillStyle = '#faf6ee';
    ctx.strokeStyle = '#4e729c';
    ctx.lineWidth = 2.2;
    ctx.beginPath();
    ctx.ellipse(dx, dy, 85, 32, 0.06, 0, TAU);
    ctx.fill();
    ctx.stroke();
    // 青花缠枝内圈纹饰
    ctx.strokeStyle = 'rgba(78, 114, 156, 0.45)';
    ctx.lineWidth = 1.2;
    ctx.setLineDash([5, 4]);
    ctx.beginPath();
    ctx.ellipse(dx, dy, 75, 26, 0.06, 0, TAU);
    ctx.stroke();
    ctx.setLineDash([]);

    // 盘缘衬底翠绿香菜/黄瓜片装饰
    for (const [gx, gy] of [[-56, -8], [-48, 11], [54, -9], [50, 12]]) {
      ctx.fillStyle = '#5a9c52';
      ctx.beginPath();
      ctx.ellipse(dx + gx, dy + gy, 9, 5, 0.3, 0, TAU);
      ctx.fill();
    }

    // 码放成饱满拱形的双排油亮枣红脆皮烤鸭片（外焦糖红亮脆皮 + 内嫩白鸭肉 + 琥珀高光油润感）
    const duckSlices = [
      // 后排高叠脆皮鸭片
      [-42, -8, -0.35], [-26, -12, -0.22], [-10, -14, -0.08], [6, -14, 0.06], [22, -12, 0.2], [38, -8, 0.34],
      // 前排饱满鸭片
      [-48, 5, -0.38], [-32, 2, -0.24], [-15, 0, -0.1], [2, 0, 0.04], [19, 2, 0.18], [36, 5, 0.32], [49, 8, 0.42],
      // 顶层精选枣红酥脆鸭皮
      [-18, -6, -0.14], [0, -7, 0.0], [18, -5, 0.14],
    ];
    for (const [ox, oy, rot] of duckSlices) {
      ctx.save();
      ctx.translate(dx + ox, dy + oy);
      ctx.rotate(rot);
      // 底层嫩肉边缘
      ctx.fillStyle = '#e7bfa6';
      ctx.beginPath();
      ctx.ellipse(0, 3.2, 13.5, 6.2, 0, 0, TAU);
      ctx.fill();
      // 枣红油亮果木烤脆鸭皮
      const skinGrad = ctx.createLinearGradient(-12, -6, 12, 5);
      skinGrad.addColorStop(0.0, '#78220d');
      skinGrad.addColorStop(0.45, '#b84218');
      skinGrad.addColorStop(0.8, '#dc6a26');
      skinGrad.addColorStop(1.0, '#8a2b10');
      ctx.fillStyle = skinGrad;
      ctx.beginPath();
      ctx.ellipse(0, 0, 14, 6.6, 0, 0, TAU);
      ctx.fill();
      // 油润脆皮高光亮点
      ctx.fillStyle = 'rgba(255, 224, 168, 0.56)';
      ctx.beginPath();
      ctx.ellipse(-3, -2.4, 5.5, 1.8, -0.15, 0, TAU);
      ctx.fill();
      ctx.restore();
    }

    // 4c. 烤鸭绝配：甜面酱小碗 + 翠绿京葱丝与黄瓜条小碟
    const sx = 124;
    const sy = 96;
    // 甜面酱小瓷碟
    ctx.fillStyle = '#faf5ec';
    ctx.strokeStyle = '#7c8ea0';
    ctx.lineWidth = 1.2;
    ctx.beginPath();
    ctx.ellipse(sx, sy, 20, 9.5, 0, 0, TAU);
    ctx.fill();
    ctx.stroke();
    ctx.fillStyle = '#4a2114';
    ctx.beginPath();
    ctx.ellipse(sx, sy, 14.5, 6.4, 0, 0, TAU);
    ctx.fill();
    ctx.fillStyle = 'rgba(255, 210, 168, 0.35)';
    ctx.beginPath();
    ctx.ellipse(sx - 4, sy - 2, 4.5, 1.8, -0.2, 0, TAU);
    ctx.fill();

    // 葱丝黄瓜条白瓷长碟
    const cxDish = 192;
    const cyDish = 99;
    ctx.fillStyle = '#faf6ee';
    ctx.strokeStyle = '#7c8ea0';
    ctx.lineWidth = 1.2;
    ctx.beginPath();
    ctx.ellipse(cxDish, cyDish, 36, 11, -0.04, 0, TAU);
    ctx.fill();
    ctx.stroke();
    // 翠绿黄瓜条
    ctx.strokeStyle = '#5ea64e';
    ctx.lineWidth = 2.6;
    for (let g = -2; g <= 1; g++) {
      ctx.beginPath();
      ctx.moveTo(cxDish - 24, cyDish + g * 2.6);
      ctx.lineTo(cxDish - 2, cyDish + g * 2.2 - 1);
      ctx.stroke();
    }
    // 洁白京葱丝
    ctx.strokeStyle = '#eef4e4';
    ctx.lineWidth = 2;
    for (let g = -2; g <= 2; g++) {
      ctx.beginPath();
      ctx.moveTo(cxDish + 3, cyDish + g * 2.1);
      ctx.lineTo(cxDish + 26, cyDish + g * 2.0 + 0.5);
      ctx.stroke();
    }
  }

  // 5. 两侧二八麻酱小料碗与温润茉莉花茶杯
  for (const [mx, my, tx, ty] of [
    [-122, 92, -264, 82],
    [42, 102, 276, 80],
  ]) {
    ctx.fillStyle = '#faf6ee';
    ctx.strokeStyle = '#8b9eb0';
    ctx.lineWidth = 1.2;
    ctx.beginPath();
    ctx.ellipse(mx, my, 27, 12.5, 0, 0, TAU);
    ctx.fill();
    ctx.stroke();
    ctx.fillStyle = '#a47748';
    ctx.beginPath();
    ctx.ellipse(mx, my, 21, 8.8, 0, 0, TAU);
    ctx.fill();
    ctx.fillStyle = '#d46a52';
    ctx.beginPath();
    ctx.arc(mx - 5, my - 1, 3.2, 0, TAU);
    ctx.fill();
    ctx.fillStyle = '#5c9150';
    ctx.beginPath();
    ctx.arc(mx + 5, my + 1, 2.8, 0, TAU);
    ctx.fill();

    // 茉莉花茶杯
    ctx.fillStyle = '#f2ede2';
    ctx.beginPath();
    ctx.ellipse(tx, ty, 13.5, 6.8, 0, 0, TAU);
    ctx.fill();
    ctx.fillStyle = '#d9aa56';
    ctx.beginPath();
    ctx.ellipse(tx, ty - 1, 9.8, 4.4, 0, 0, TAU);
    ctx.fill();
  }

  // 6. 中央主角：黄铜炭火火锅高脚底座、进风炉膛与跳动橙红果木炭火（微微偏左 -16 平衡右侧烤鸭大盘）
  ctx.save();
  ctx.translate(-16, -2);

  const baseGrad = ctx.createLinearGradient(-64, 30, 64, 30);
  baseGrad.addColorStop(0, '#8b5720');
  baseGrad.addColorStop(0.45, '#e2b25c');
  baseGrad.addColorStop(1, '#7a4919');
  ctx.fillStyle = baseGrad;
  ctx.beginPath();
  ctx.ellipse(0, 50, 66, 22, 0, 0, TAU);
  ctx.fill();
  ctx.fillRect(-46, 24, 92, 26);

  const emberPulse = 0.78 + 0.22 * Math.sin(t * 5.2);
  ctx.fillStyle = `rgba(255, 114, 46, ${emberPulse})`;
  ctx.shadowColor = '#ff6222';
  ctx.shadowBlur = 14;
  ctx.beginPath();
  ctx.roundRect(-20, 31, 40, 13, 6);
  ctx.fill();
  ctx.shadowBlur = 0;

  // 饱满锤纹黄铜锅肚与滚沸清汤槽
  const potGrad = ctx.createLinearGradient(-96, 0, 96, 0);
  potGrad.addColorStop(0.0, '#8d5820');
  potGrad.addColorStop(0.28, '#e3b25a');
  potGrad.addColorStop(0.48, '#fbe19d');
  potGrad.addColorStop(0.75, '#c98e3a');
  potGrad.addColorStop(1.0, '#784818');
  ctx.fillStyle = potGrad;
  ctx.beginPath();
  ctx.ellipse(0, 10, 98, 40, 0, 0, TAU);
  ctx.fill();
  ctx.strokeStyle = '#f8dc94';
  ctx.lineWidth = 2;
  ctx.stroke();

  // 滚沸清汤池、葱段姜片红枸杞与咕嘟气泡
  const brothGrad = ctx.createRadialGradient(0, 0, 26, 0, 2, 86);
  brothGrad.addColorStop(0, '#fff2d2');
  brothGrad.addColorStop(1, '#e8cb9c');
  ctx.fillStyle = brothGrad;
  ctx.beginPath();
  ctx.ellipse(0, 1, 86, 28, 0, 0, TAU);
  ctx.fill();

  ctx.fillStyle = '#5e9652';
  ctx.fillRect(-62, -4, 15, 4);
  ctx.fillRect(46, 4, 16, 4);
  ctx.fillStyle = '#d43c32';
  for (const [gx, gy] of [[-44, 10], [54, -8], [16, 17]]) {
    ctx.beginPath();
    ctx.arc(gx, gy, 3.2, 0, TAU);
    ctx.fill();
  }

  ctx.fillStyle = `rgba(255, 114, 46, ${emberPulse})`;
  ctx.shadowColor = '#ff6222';
  ctx.shadowBlur = 12;
  ctx.beginPath();
  ctx.roundRect(-18, 49, 36, 9, 4);
  ctx.fill();
  ctx.shadowBlur = 0;

  for (let b = 0; b < 12; b++) {
    const ang = (b / 12) * TAU + t * 1.5;
    const rad = 46 + Math.sin(t * 4.5 + b) * 18;
    const bx = Math.cos(ang) * rad;
    const by = Math.sin(ang) * rad * 0.32;
    const br = 2.4 + 2.1 * Math.abs(Math.sin(t * 6.5 + b * 1.4));
    ctx.fillStyle = 'rgba(255, 253, 245, 0.88)';
    ctx.beginPath();
    ctx.arc(bx, by, br, 0, TAU);
    ctx.fill();
  }

  // 高耸锥形黄铜烟囱、收腰环箍与透气拔火顶盖
  ctx.fillStyle = potGrad;
  ctx.beginPath();
  ctx.moveTo(-29, 4);
  ctx.lineTo(-16, -98);
  ctx.lineTo(16, -98);
  ctx.lineTo(29, 4);
  ctx.closePath();
  ctx.fill();

  ctx.fillStyle = '#f3cd78';
  ctx.beginPath();
  ctx.ellipse(0, -98, 19, 6, 0, 0, TAU);
  ctx.fill();
  ctx.fillStyle = '#5c3312';
  ctx.beginPath();
  ctx.ellipse(0, -98, 12, 3.5, 0, 0, TAU);
  ctx.fill();

  // 双侧铜环提手耳
  ctx.strokeStyle = '#e5b258';
  ctx.lineWidth = 4.5;
  ctx.beginPath();
  ctx.arc(-100, 10, 12, 0, TAU);
  ctx.arc(100, 10, 12, 0, TAU);
  ctx.stroke();

  // 柔和羽化升腾的涮锅热气白雾
  for (let s = 0; s < 9; s++) {
    const u = ((t * 0.42 + s / 9) % 1);
    const sx = Math.sin(u * 5.2 + s * 1.7) * (24 + u * 26);
    const sy = -14 - u * 165;
    const r = 24 + u * 48;
    const puff = ctx.createRadialGradient(sx, sy, 2, sx, sy, r);
    puff.addColorStop(0, `rgba(255, 250, 242, ${(1 - u) * 0.28})`);
    puff.addColorStop(1, 'rgba(255, 250, 242, 0)');
    ctx.fillStyle = puff;
    ctx.beginPath();
    ctx.arc(sx, sy, r, 0, TAU);
    ctx.fill();
  }

  ctx.restore();
  ctx.restore();
}

/** 澳门璀璨黄金树博物馆级精雕造型（鎏金大理石莲台底座 + 盘根古干 + 12 枝舒展金枝与两百余片闪烁 24K 金叶树冠，0 商业商标） */
export function drawGoldenTree(ctx, cx, baseY, riseProgress = 1, t = 0) {
  const scaleY = 0.25 + 0.75 * riseProgress;
  ctx.save();
  ctx.translate(cx, baseY);
  ctx.scale(1, scaleY);

  // 1. 穹顶倾泻暖金天光光柱（柔边羽化）
  const beam = ctx.createLinearGradient(0, -600, 0, 0);
  beam.addColorStop(0.0, 'rgba(255, 240, 168, 0.42)');
  beam.addColorStop(0.55, 'rgba(255, 206, 98, 0.18)');
  beam.addColorStop(1.0, 'rgba(255, 196, 82, 0.02)');
  ctx.fillStyle = beam;
  ctx.beginPath();
  ctx.moveTo(-148, -600);
  ctx.lineTo(148, -600);
  ctx.lineTo(340, 0);
  ctx.lineTo(-340, 0);
  ctx.closePath();
  ctx.fill();

  // 2. 华丽巴洛克雕花鎏金升降莲台基座
  const plinthGrad = ctx.createLinearGradient(-115, 0, 115, 0);
  plinthGrad.addColorStop(0.0, '#6e4214');
  plinthGrad.addColorStop(0.32, '#e2b254');
  plinthGrad.addColorStop(0.55, '#fff0b2');
  plinthGrad.addColorStop(0.82, '#c68a2c');
  plinthGrad.addColorStop(1.0, '#5a3410');
  ctx.fillStyle = plinthGrad;
  ctx.beginPath();
  ctx.ellipse(0, 10, 118, 22, 0, 0, TAU);
  ctx.fill();
  ctx.fillRect(-94, -22, 188, 30);
  ctx.fillStyle = '#ffe592';
  ctx.beginPath();
  ctx.ellipse(0, -22, 96, 17, 0, 0, TAU);
  ctx.fill();

  // 3. 盘根错节、带金属高光沟壑的 24K 鎏金雕塑古树主干
  const trunkGrad = ctx.createLinearGradient(-34, -220, 34, -220);
  trunkGrad.addColorStop(0.0, '#854e10');
  trunkGrad.addColorStop(0.28, '#e6b244');
  trunkGrad.addColorStop(0.52, '#fff2b6');
  trunkGrad.addColorStop(0.78, '#c68420');
  trunkGrad.addColorStop(1.0, '#6d3e0c');
  ctx.fillStyle = trunkGrad;
  ctx.beginPath();
  ctx.moveTo(-64, -18);
  ctx.bezierCurveTo(-34, -46, -24, -125, -22, -235);
  ctx.lineTo(22, -235);
  ctx.bezierCurveTo(24, -125, 34, -46, 64, -18);
  ctx.closePath();
  ctx.fill();

  // 树干纹理雕琢金筋
  ctx.strokeStyle = 'rgba(110, 62, 14, 0.45)';
  ctx.lineWidth = 2.4;
  for (const [x0, x1] of [[-26, -8], [0, 2], [28, 10]]) {
    ctx.beginPath();
    ctx.moveTo(x0, -20);
    ctx.quadraticCurveTo(x0 * 0.4, -125, x1, -230);
    ctx.stroke();
  }

  // 4. 树冠背后璀璨华丽圣光金晕
  const crownGlow = ctx.createRadialGradient(0, -325, 28, 0, -325, 295);
  crownGlow.addColorStop(0.0, 'rgba(255, 248, 204, 0.85)');
  crownGlow.addColorStop(0.45, 'rgba(255, 206, 86, 0.44)');
  crownGlow.addColorStop(1.0, 'rgba(230, 158, 36, 0)');
  ctx.fillStyle = crownGlow;
  ctx.beginPath();
  ctx.arc(0, -325, 295, 0, TAU);
  ctx.fill();

  // 5. 12 根错落扭曲舒展的鎏金主枝、二级分叉细枝与两百余片繁盛闪烁雕金叶冠
  const branches = [-1.24, -1.02, -0.78, -0.54, -0.30, -0.10, 0.10, 0.30, 0.54, 0.78, 1.02, 1.24];
  for (let i = 0; i < branches.length; i++) {
    const ang = branches[i];
    const spread = ang * (0.45 + 0.55 * riseProgress);
    const len = 188 + (i % 3 === 0 ? 48 : i % 2 === 0 ? 24 : 8);
    const bx = Math.sin(spread) * len;
    const by = -222 - Math.cos(spread) * (146 + (i % 3) * 22);

    ctx.strokeStyle = i % 2 === 0 ? '#f6cb5a' : '#df9f32';
    ctx.lineWidth = 7.5;
    ctx.lineCap = 'round';
    ctx.beginPath();
    ctx.moveTo(0, -215);
    ctx.quadraticCurveTo(bx * 0.46, -264, bx, by);
    ctx.stroke();

    // 二级分叉金枝
    ctx.lineWidth = 3.6;
    ctx.beginPath();
    ctx.moveTo(bx * 0.58, -230 + (by + 230) * 0.58);
    ctx.lineTo(bx * 0.94 + (ang > 0 ? 34 : -34), by + 28);
    ctx.stroke();

    // 繁茂密匝的 24K 金箔雕刻树叶团簇（外暗金 -> 中流金 -> 闪耀白金高光尖）
    for (let l = 0; l < 16; l++) {
      const a2 = (l / 16) * TAU + i * 0.63;
      const dist = 10 + (l % 4) * 16;
      const lx = bx + Math.cos(a2) * dist * 1.24;
      const ly = by + Math.sin(a2) * dist * 0.82;
      const shimmer = 0.72 + 0.28 * Math.sin(t * 4.8 + i * 1.1 + l * 0.7);
      ctx.fillStyle = l % 4 === 0
        ? `rgba(255, 253, 232, ${shimmer})`
        : l % 3 === 0
          ? `rgba(255, 224, 114, ${shimmer * 0.96})`
          : l % 2 === 0
            ? `rgba(244, 188, 56, ${shimmer * 0.94})`
            : `rgba(204, 138, 28, ${shimmer * 0.92})`;
      ctx.beginPath();
      ctx.ellipse(lx, ly, 11, 5.2, a2, 0, TAU);
      ctx.fill();
    }
  }
  ctx.restore();
}

/** 港珠澳大桥宏伟跨海斜拉索桥塔（立体混凝土青州“中国结”主塔 + 三座连排江海“中华白海豚”塔 + 桥面路灯与密集扇形钢索） */
export function drawHzmbBridgeTowers(ctx, offsetX, seaY) {
  ctx.save();

  // 1. 远近贯通的优雅曲线混凝土箱梁跨海大桥桥面、防撞护栏与海面桥墩列
  const deckYAt = (x) => {
    const u = x / 1920;
    // 二次贝塞尔纵坡曲线 (seaY-28 -> seaY-64 -> seaY-24)
    return (1 - u) * (1 - u) * (seaY - 28) + 2 * (1 - u) * u * (seaY - 68) + u * u * (seaY - 24);
  };

  // 水中混凝土桥墩群（带海面碎白水花圈）
  for (let p = 0; p < 14; p++) {
    const px = ((p * 185 + offsetX * 0.75) % 2400 + 2400) % 2400 - 240;
    const dy = deckYAt(px);
    ctx.fillStyle = '#a8b7c6';
    ctx.fillRect(px - 6, dy + 8, 12, seaY - dy + 16);
    ctx.fillStyle = '#7e91a6';
    ctx.fillRect(px, dy + 8, 6, seaY - dy + 16);
    ctx.fillStyle = 'rgba(235, 248, 255, 0.55)';
    ctx.beginPath();
    ctx.ellipse(px, seaY + 22, 16, 3.2, 0, 0, TAU);
    ctx.fill();
  }

  // 双层质感桥面主梁（上亮白护栏 + 下青灰箱梁阴影）
  ctx.strokeStyle = '#6c7e92';
  ctx.lineWidth = 13;
  ctx.beginPath();
  ctx.moveTo(0, seaY - 24);
  ctx.quadraticCurveTo(960, seaY - 64, 1920, seaY - 20);
  ctx.stroke();
  ctx.strokeStyle = '#eef4fa';
  ctx.lineWidth = 6.5;
  ctx.beginPath();
  ctx.moveTo(0, seaY - 29);
  ctx.quadraticCurveTo(960, seaY - 69, 1920, seaY - 25);
  ctx.stroke();

  // 桥面整齐纤细的现代银白海湾路灯柱列
  ctx.strokeStyle = 'rgba(235, 245, 255, 0.72)';
  ctx.lineWidth = 1.6;
  for (let lx = 40; lx < 1920; lx += 76) {
    const dy = deckYAt(lx);
    ctx.beginPath();
    ctx.moveTo(lx, dy - 4);
    ctx.lineTo(lx, dy - 22);
    ctx.stroke();
  }

  // 2. 核心地标桥塔：青州航道桥“中国结”主塔 + 三连排江海直达船航道桥“中华白海豚”塔
  const towers = [
    { x: 470 + offsetX, type: 'knot', h: 335 },
    { x: 1090 + offsetX, type: 'dolphin', h: 278 },
    { x: 1320 + offsetX, type: 'dolphin', h: 288 },
    { x: 1550 + offsetX, type: 'dolphin', h: 272 },
  ];

  for (const tw of towers) {
    const base = deckYAt(tw.x);
    const top = base - tw.h;

    // 密集精致的双侧扇形竖琴斜拉钢索（11 对半透明亮银钢缆）
    ctx.strokeStyle = 'rgba(244, 250, 255, 0.56)';
    ctx.lineWidth = 1.3;
    const cables = tw.type === 'knot' ? 11 : 8;
    for (let s = 1; s <= cables; s++) {
      const cy = top + (tw.type === 'knot' ? 76 : 48) + s * ((tw.h - 115) / cables);
      const span = (tw.type === 'knot' ? 34 : 22) * s + 42;
      ctx.beginPath();
      ctx.moveTo(tw.x, cy);
      ctx.lineTo(tw.x - span, deckYAt(tw.x - span) - 3);
      ctx.moveTo(tw.x, cy);
      ctx.lineTo(tw.x + span, deckYAt(tw.x + span) - 3);
      ctx.stroke();
    }

    if (tw.type === 'knot') {
      // === 青州航道桥立体 H 型【中国结主塔】 ===
      // 主混凝土塔柱（左受光象牙白 + 右冷灰阴影）
      for (const sgn of [-1, 1]) {
        ctx.fillStyle = sgn < 0 ? '#f6f9fc' : '#cedae6';
        ctx.beginPath();
        ctx.moveTo(tw.x + sgn * 32, seaY + 22);
        ctx.lineTo(tw.x + sgn * 18, top + 62);
        ctx.lineTo(tw.x + sgn * 8, top + 62);
        ctx.lineTo(tw.x + sgn * 18, seaY + 22);
        ctx.closePath();
        ctx.fill();
      }
      // 塔柱横向混凝土连系梁
      ctx.fillStyle = '#e5eef6';
      ctx.fillRect(tw.x - 24, base - 4, 48, 9);
      ctx.fillRect(tw.x - 20, top + 125, 40, 8);

      // 标志性镂空立体双菱形【中国结】塔顶艺术雕塑
      ctx.strokeStyle = '#ffffff';
      ctx.lineWidth = 8.5;
      ctx.lineJoin = 'round';
      ctx.beginPath();
      ctx.moveTo(tw.x, top);
      ctx.lineTo(tw.x + 42, top + 56);
      ctx.lineTo(tw.x, top + 112);
      ctx.lineTo(tw.x - 42, top + 56);
      ctx.closePath();
      ctx.stroke();
      // 内部交叉编织结环
      ctx.strokeStyle = '#d4e2ef';
      ctx.lineWidth = 4.2;
      ctx.beginPath();
      ctx.moveTo(tw.x, top + 20);
      ctx.lineTo(tw.x + 26, top + 56);
      ctx.lineTo(tw.x, top + 92);
      ctx.lineTo(tw.x - 26, top + 56);
      ctx.closePath();
      ctx.stroke();
    } else {
      // === 江海航道桥流线钢结构【中华白海豚跃海塔】 ===
      const dolGrad = ctx.createLinearGradient(tw.x - 32, top, tw.x + 32, base);
      dolGrad.addColorStop(0.0, '#ffffff');
      dolGrad.addColorStop(0.55, '#e8f1f8');
      dolGrad.addColorStop(1.0, '#a8bccf');
      ctx.fillStyle = dolGrad;
      ctx.strokeStyle = '#8aa1b8';
      ctx.lineWidth = 2;

      // 优雅跃起的双弧海豚剪影钢塔（中央镂空流线孔洞）
      ctx.beginPath();
      ctx.moveTo(tw.x - 24, seaY + 20);
      ctx.bezierCurveTo(tw.x - 38, base - tw.h * 0.48, tw.x - 28, top + 52, tw.x + 2, top);
      ctx.bezierCurveTo(tw.x + 26, top + 56, tw.x + 36, base - tw.h * 0.45, tw.x + 22, seaY + 20);
      ctx.lineTo(tw.x + 9, seaY + 20);
      ctx.bezierCurveTo(tw.x + 18, base - tw.h * 0.44, tw.x + 12, top + 74, tw.x, top + 46);
      ctx.bezierCurveTo(tw.x - 14, top + 74, tw.x - 20, base - tw.h * 0.44, tw.x - 11, seaY + 20);
      ctx.closePath();
      ctx.fill();
      ctx.stroke();
    }
  }
  ctx.restore();
}

/** 香港秋日马卡龙粉蓝金七尖塔博物馆级原创梦幻童话城堡（含圆柱立体石墙、瓦鳞蓝尖顶、悬挑角楼、哥特玫瑰花窗、彩旗与护城河石桥，0 迪士尼商标/版权造型） */
export function drawMacaronFairyCastle(ctx, cx, baseY, scale = 1) {
  ctx.save();
  ctx.translate(cx, baseY);
  ctx.scale(scale, scale);

  // 1. 城堡底层雕花城墙、护城河拱桥基座与玫瑰花环墙面
  const wallGrad = ctx.createLinearGradient(-225, -162, 225, 0);
  wallGrad.addColorStop(0.0, '#fff2f5');
  wallGrad.addColorStop(0.5, '#fae0e6');
  wallGrad.addColorStop(1.0, '#e3bfc9');
  ctx.fillStyle = wallGrad;
  ctx.fillRect(-222, -156, 444, 156);

  // 柔和石墙砌缝与鎏金水平腰线
  ctx.strokeStyle = 'rgba(198, 152, 166, 0.28)';
  ctx.lineWidth = 1.2;
  for (let sy = -132; sy < 0; sy += 24) {
    ctx.beginPath();
    ctx.moveTo(-222, sy);
    ctx.lineTo(222, sy);
    ctx.stroke();
  }
  ctx.fillStyle = '#ebd082';
  ctx.fillRect(-226, -160, 452, 6);
  // 精致女儿墙城垛
  for (let b = -216; b <= 204; b += 22) {
    ctx.fillStyle = '#fff4f7';
    ctx.fillRect(b, -172, 12, 13);
    ctx.fillStyle = '#ebd082';
    ctx.fillRect(b - 1, -174, 14, 3);
  }

  // 2. 七座高低错落的梦幻塔楼（粉白/香槟奶油墙身 + 宝石蓝/天青/玫瑰蓝渐层瓦鳞尖顶 + 悬挑小箭塔 + 飘扬三角旗）
  const towers = [
    { x: -214, w: 50, h: 178, spireH: 92, c1: '#fff0f3', c2: '#dfb8c2', r1: '#7ea8dc', r2: '#4e77b3', flag: '#ff9eb8' },
    { x: 214, w: 50, h: 174, spireH: 90, c1: '#fff0f3', c2: '#dfb8c2', r1: '#7ea8dc', r2: '#4e77b3', flag: '#ffd966' },
    { x: -146, w: 62, h: 238, spireH: 112, c1: '#fff4f6', c2: '#e4c2cb', r1: '#6898d4', r2: '#3f68a6', flag: '#ffd966' },
    { x: 146, w: 62, h: 232, spireH: 108, c1: '#fff4f6', c2: '#e4c2cb', r1: '#6898d4', r2: '#3f68a6', flag: '#ff9eb8' },
    { x: -82, w: 74, h: 286, spireH: 126, c1: '#fff8f4', c2: '#e9cdd4', r1: '#86b5e8', r2: '#507eb8', flag: '#a6e4ff' },
    { x: 82, w: 74, h: 276, spireH: 120, c1: '#fff8f4', c2: '#e9cdd4', r1: '#86b5e8', r2: '#507eb8', flag: '#a6e4ff' },
    { x: 0, w: 124, h: 348, spireH: 176, c1: '#fffaf6', c2: '#ebd2d8', r1: '#5688cc', r2: '#325a96', flag: '#ff8da8', main: true },
  ];

  for (const tw of towers) {
    // 圆柱立体渐变塔身
    const bodyGrad = ctx.createLinearGradient(tw.x - tw.w / 2, 0, tw.x + tw.w / 2, 0);
    bodyGrad.addColorStop(0.0, tw.c1);
    bodyGrad.addColorStop(0.58, tw.c1);
    bodyGrad.addColorStop(1.0, tw.c2);
    ctx.fillStyle = bodyGrad;
    ctx.fillRect(tw.x - tw.w / 2, -tw.h, tw.w, tw.h);

    // 塔顶雕花金饰檐口与悬臂托座
    ctx.fillStyle = '#f2d384';
    ctx.fillRect(tw.x - tw.w * 0.56, -tw.h - 4, tw.w * 1.12, 7);
    ctx.fillStyle = '#fff5f8';
    for (let k = -tw.w * 0.46; k <= tw.w * 0.42; k += 12) {
      ctx.fillRect(tw.x + k, -tw.h + 3, 6, 6);
    }

    // 主塔两侧精致悬挑小箭塔 (Bartizan Turrets)
    if (tw.main) {
      for (const sgn of [-1, 1]) {
        const bx = tw.x + sgn * 62;
        const by = -255;
        ctx.fillStyle = '#fff4f6';
        ctx.fillRect(bx - 12, by, 24, 58);
        ctx.fillStyle = '#5a8ad0';
        ctx.beginPath();
        ctx.moveTo(bx - 16, by);
        ctx.lineTo(bx, by - 48);
        ctx.lineTo(bx + 16, by);
        ctx.closePath();
        ctx.fill();
        ctx.fillStyle = '#f2cc68';
        ctx.fillRect(bx - 14, by - 2, 28, 4);
      }
    }

    // 精致金框天蓝彩绘哥特尖拱窗（含朱丽叶小阳台）
    const winYs = tw.main ? [-tw.h + 44, -tw.h + 158] : [-tw.h + 36, -tw.h + 94];
    for (const wy of winYs) {
      if (wy > -72) continue;
      ctx.fillStyle = '#79a8dc';
      ctx.beginPath();
      ctx.roundRect(tw.x - 10, wy, 20, 32, [10, 10, 1, 1]);
      ctx.fill();
      ctx.strokeStyle = '#ecc86c';
      ctx.lineWidth = 1.8;
      ctx.stroke();
      // 十字窗棂与迷你金栏杆
      ctx.beginPath();
      ctx.moveTo(tw.x, wy);
      ctx.lineTo(tw.x, wy + 32);
      ctx.moveTo(tw.x - 10, wy + 18);
      ctx.lineTo(tw.x + 10, wy + 18);
      ctx.stroke();
      ctx.fillStyle = '#f2d384';
      ctx.fillRect(tw.x - 14, wy + 31, 28, 4);
    }

    // 蓝宝石渐层瓦鳞锥形尖顶
    const traceSpire = () => {
      ctx.beginPath();
      ctx.moveTo(tw.x - tw.w * 0.65, -tw.h - 2);
      ctx.quadraticCurveTo(tw.x - tw.w * 0.22, -tw.h - tw.spireH * 0.48, tw.x, -tw.h - tw.spireH);
      ctx.quadraticCurveTo(tw.x + tw.w * 0.22, -tw.h - tw.spireH * 0.48, tw.x + tw.w * 0.65, -tw.h - 2);
      ctx.closePath();
    };
    traceSpire();
    const roofGrad = ctx.createLinearGradient(tw.x - tw.w * 0.55, -tw.h, tw.x + tw.w * 0.55, -tw.h);
    roofGrad.addColorStop(0.0, tw.r1);
    roofGrad.addColorStop(0.45, '#8fc0f2');
    roofGrad.addColorStop(1.0, tw.r2);
    ctx.fillStyle = roofGrad;
    ctx.fill();

    // 尖顶细密瓦片横饰纹
    ctx.save();
    traceSpire();
    ctx.clip();
    ctx.strokeStyle = 'rgba(255, 255, 255, 0.24)';
    ctx.lineWidth = 1.2;
    for (let ry = -tw.h - 14; ry > -tw.h - tw.spireH + 14; ry -= 15) {
      ctx.beginPath();
      ctx.moveTo(tw.x - tw.w * 0.65, ry);
      ctx.lineTo(tw.x + tw.w * 0.65, ry);
      ctx.stroke();
    }
    ctx.restore();

    // 鎏金宝顶尖杆与迎风飘扬的燕尾彩旗
    const tipY = -tw.h - tw.spireH;
    ctx.strokeStyle = '#ebc462';
    ctx.lineWidth = 3;
    ctx.beginPath();
    ctx.moveTo(tw.x, tipY);
    ctx.lineTo(tw.x, tipY - 26);
    ctx.stroke();
    ctx.fillStyle = '#fff0a8';
    ctx.beginPath();
    ctx.arc(tw.x, tipY - 12, 4, 0, TAU);
    ctx.fill();
    ctx.fillStyle = tw.flag;
    ctx.beginPath();
    ctx.moveTo(tw.x + 1, tipY - 26);
    ctx.lineTo(tw.x + 24, tipY - 21);
    ctx.lineTo(tw.x + 16, tipY - 16);
    ctx.lineTo(tw.x + 24, tipY - 12);
    ctx.lineTo(tw.x + 1, tipY - 12);
    ctx.closePath();
    ctx.fill();
  }

  // 3. 主塔中央璀璨【鎏金哥特玫瑰花窗】（八瓣几何辐射花棂）
  const rY = -236;
  const roseGrad = ctx.createRadialGradient(0, rY, 3, 0, rY, 26);
  roseGrad.addColorStop(0, '#fff7cf');
  roseGrad.addColorStop(0.55, '#9ed0fc');
  roseGrad.addColorStop(1, '#5888c4');
  ctx.fillStyle = roseGrad;
  ctx.beginPath();
  ctx.arc(0, rY, 25, 0, TAU);
  ctx.fill();
  ctx.strokeStyle = '#ecc566';
  ctx.lineWidth = 3;
  ctx.stroke();
  ctx.lineWidth = 1.6;
  for (let s = 0; s < 8; s++) {
    const a = (s / 8) * TAU;
    ctx.beginPath();
    ctx.moveTo(0, rY);
    ctx.lineTo(Math.cos(a) * 25, rY + Math.sin(a) * 25);
    ctx.stroke();
  }

  // 4. 宏伟鎏金玫瑰大拱门、阶梯门廊与两侧玫瑰花拱柱
  ctx.fillStyle = '#edd07c';
  ctx.beginPath();
  ctx.arc(0, -64, 44, Math.PI, 0);
  ctx.lineTo(44, 0);
  ctx.lineTo(-44, 0);
  ctx.closePath();
  ctx.fill();
  ctx.fillStyle = '#8b6848';
  ctx.beginPath();
  ctx.arc(0, -60, 32, Math.PI, 0);
  ctx.lineTo(32, 0);
  ctx.lineTo(-32, 0);
  ctx.closePath();
  ctx.fill();
  // 拱门内微透暖金童话大厅柔光
  const doorWarm = ctx.createRadialGradient(0, -34, 4, 0, -34, 34);
  doorWarm.addColorStop(0, '#fff4cf');
  doorWarm.addColorStop(1, 'rgba(218, 166, 92, 0.25)');
  ctx.fillStyle = doorWarm;
  ctx.beginPath();
  ctx.arc(0, -60, 30, Math.PI, 0);
  ctx.lineTo(30, 0);
  ctx.lineTo(-30, 0);
  ctx.closePath();
  ctx.fill();

  ctx.restore();
}

/** 深圳蛇口海上世界文化艺术中心临海纯净白色几何大阶梯 */
export function drawSeaWorldWhiteSteps(ctx, {
  cx = 960,
  baseY = 890,
  width = 1360,
  stepsCount = 11,
  warmTint = 0, // 0 = 2022.07 盛夏炽白, 1 = 2024.03 初春暖金, 2 = 2026.08 蓝调时刻暮蓝
} = {}) {
  ctx.save();
  for (let i = stepsCount - 1; i >= 0; i--) {
    const frac = i / stepsCount;
    const w = width * (1 - frac * 0.28);
    const y = baseY - i * 24;
    const h = 25;

    let topCol = '#f7f8fa';
    let riserCol = '#dce3ec';
    if (warmTint > 0 && warmTint <= 1) {
      topCol = '#fbf2e1';
      riserCol = '#e2cfaF';
    } else if (warmTint > 1) {
      topCol = '#9cb2cc';
      riserCol = '#667e9c';
    }

    ctx.fillStyle = topCol;
    ctx.fillRect(cx - w / 2, y - h, w, 9);
    ctx.fillStyle = riserCol;
    ctx.fillRect(cx - w / 2, y - h + 9, w, h - 9);
  }
  ctx.restore();
}

/** 悉尼大学新哥特式砂岩拱廊（Quadrangle）与南半球 8 月冬日清冽枯枝（严禁画蓝花楹） */
export function drawSydneyWinterQuadrangle(ctx) {
  ctx.save();
  // 草坪与石板步道
  ctx.fillStyle = '#aeb997';
  ctx.fillRect(0, 720, 1920, 360);
  ctx.fillStyle = '#d8d0c1';
  ctx.fillRect(0, 815, 1920, 140);

  // 蜜金色新哥特砂岩主楼与尖拱连廊
  const sandstone = '#d8bc93';
  const sandstoneDark = '#b8986d';
  ctx.fillStyle = sandstone;
  ctx.fillRect(140, 250, 1640, 480);

  // 中央哥特钟楼方塔与城垛
  ctx.fillStyle = '#dfc59e';
  ctx.fillRect(810, 110, 300, 620);
  for (let c = 0; c < 9; c++) {
    ctx.fillRect(810 + c * 35, 92, 22, 20);
  }
  // 钟楼表盘
  ctx.fillStyle = '#36322d';
  ctx.beginPath();
  ctx.arc(960, 210, 32, 0, TAU);
  ctx.fill();
  ctx.strokeStyle = '#e8cf9c';
  ctx.lineWidth = 3;
  ctx.stroke();

  // 一排尖拱哥特拱廊 (Pointed Gothic Arches)
  for (let i = 0; i < 9; i++) {
    const ax = 240 + i * 180;
    const ay = 730;
    const aw = 112;
    const ah = 215;

    ctx.fillStyle = '#534434';
    ctx.beginPath();
    ctx.moveTo(ax - aw / 2, ay);
    ctx.lineTo(ax - aw / 2, ay - ah * 0.58);
    ctx.quadraticCurveTo(ax - aw * 0.42, ay - ah * 0.92, ax, ay - ah);
    ctx.quadraticCurveTo(ax + aw * 0.42, ay - ah * 0.92, ax + aw / 2, ay - ah * 0.58);
    ctx.lineTo(ax + aw / 2, ay);
    ctx.closePath();
    ctx.fill();

    ctx.strokeStyle = sandstoneDark;
    ctx.lineWidth = 5;
    ctx.stroke();
  }

  // 南半球 8 月冬日落叶乔木清冽枯枝（绝无紫色蓝花楹花簇）
  const drawWinterTree = (tx, ty, flip = 1) => {
    ctx.save();
    ctx.translate(tx, ty);
    ctx.scale(flip, 1);
    ctx.strokeStyle = '#4e433a';
    ctx.lineWidth = 11;
    ctx.beginPath();
    ctx.moveTo(0, 0);
    ctx.quadraticCurveTo(8, -140, 2, -260);
    ctx.stroke();

    const twigs = [
      [0, -180, -95, -310, -155, -370],
      [2, -210, 88, -325, 165, -395],
      [-4, -245, -45, -360, -85, -430],
      [4, -250, 38, -375, 72, -445],
    ];
    for (const [x0, y0, x1, y1, x2, y2] of twigs) {
      ctx.lineWidth = 4.5;
      ctx.beginPath();
      ctx.moveTo(x0, y0);
      ctx.quadraticCurveTo(x1, y1, x2, y2);
      ctx.stroke();

      ctx.lineWidth = 2;
      ctx.beginPath();
      ctx.moveTo(x1, y1);
      ctx.lineTo(x1 + (x2 - x1) * 0.5, y1 - 54);
      ctx.stroke();
    }
    ctx.restore();
  };

  drawWinterTree(155, 815, 1);
  drawWinterTree(1765, 815, -1);
  ctx.restore();
}
