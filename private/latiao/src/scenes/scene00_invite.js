import {wash,wood,townLights,leaves} from '../kit/illustration.js';
/**
 * 【全片画质精修 · 第 1 批】开场：屏幕里的东京邀约 (`src/scenes/scene00_invite.js`)
 * Bar 0–4 (8.0s, 2024.05)
 *
 * 视觉母题起点：
 * - 深夜暖光书桌实景焦外氛围（左窗清冷月光白纱帘与黄铜暖灯、右桌原木书架、陶瓷热茶杯、手绘明信片与摊开旅行手账）；
 * - 十五手中的方寸智能手机屏幕（极简原创信纸质感聊天界面，0 商业软件图标/品牌色，含贴合新绘本立绘风格的辣条手绘小头像）；
 * - Bar 1.72 秒回确认瞬间，屏幕外绽放缤纷手绘星芒、糖果金粉流光、虚线航迹与三架彩色折纸飞机；
 * - Bar 3–4 屏幕内手绘东京铁塔延展为新干线高架铁轨、接触网门架与盛夏远山原野，手机边框精确放大对接第 01 幕新干线圆角车窗 (1480x720)。
 */

import { TAU, clamp, lerp, smoothstep, smootherstep, createRng } from '../beat/timeline.js';
import { bakeAtelierLayer } from '../kit/atelier.js';
import { drawTokyoTower, drawVolumetricCloud } from '../kit/landmarks.js';
import { drawFloatingStardust } from '../kit/particles.js';
import { FONTS } from '../kit/typography.js';

export function initScene() {
  // 1. 深夜书桌温馨焦外全景（全静物一次离屏烘焙，零逐帧开销）
  const nightDeskBokeh = bakeAtelierLayer({
    seed: 20240500,
    paper: {
      baseColor: '#161726',
      tintColor: '#2c2336',
      mode: 'cinema',
      grainStrength: 0.72,
      vignette: 0.42,
    },
    under2D: (ctx) => {
      const wallGrad = ctx.createLinearGradient(0, 0, 1920, 1080);
      wallGrad.addColorStop(0.0, '#161b2f');
      wallGrad.addColorStop(0.45, '#1d1c2e');
      wallGrad.addColorStop(0.78, '#281f2d');
      wallGrad.addColorStop(1.0, '#1e1620');
      ctx.fillStyle = wallGrad;
      ctx.fillRect(0, 0, 1920, 1080);
    },
    over2D: (ctx) => {
      ctx.save();

      // 左侧夜窗、星月微光与轻柔垂坠的半透明白纱窗帘褶皱
      const winGrad = ctx.createLinearGradient(0, 0, 440, 620);
      winGrad.addColorStop(0, 'rgba(92, 132, 192, 0.28)');
      winGrad.addColorStop(0.65, 'rgba(64, 96, 152, 0.14)');
      winGrad.addColorStop(1, 'rgba(28, 36, 62, 0)');
      ctx.fillStyle = winGrad;
      ctx.fillRect(0, 0, 460, 740);

      townLights(ctx,43,0,338,608);
      wash(ctx,196,158,120,120,'#f5dcaa',.36);
      ctx.fillStyle='#fff1c9';
      ctx.fill(new Path2D('M188 129 A30 30 0 1 0 208 170 A27 27 0 0 1 188 129'));
      // 窗格木框暗影
      ctx.strokeStyle = 'rgba(20, 26, 44, 0.55)';
      ctx.lineWidth = 14;
      ctx.strokeRect(42, -10, 340, 620);
      ctx.lineWidth = 8;
      ctx.beginPath();
      ctx.moveTo(212, 0);
      ctx.lineTo(212, 610);
      ctx.moveTo(42, 310);
      ctx.lineTo(382, 310);
      ctx.stroke();

      // 月光斜影与垂坠纱帘柔褶
      for (let f = 0; f < 6; f++) {
        const fx = 24 + f * 66;
        const foldGrad = ctx.createLinearGradient(fx, 0, fx + 52, 0);
        foldGrad.addColorStop(0, 'rgba(208, 224, 248, 0.02)');
        foldGrad.addColorStop(0.45, 'rgba(218, 232, 255, 0.11)');
        foldGrad.addColorStop(1, 'rgba(130, 154, 198, 0.02)');
        ctx.fillStyle = foldGrad;
        ctx.beginPath();
        ctx.moveTo(fx, 0);
        ctx.quadraticCurveTo(fx + 18, 380, fx - 12, 780);
        ctx.lineTo(fx + 44, 780);
        ctx.quadraticCurveTo(fx + 66, 380, fx + 52, 0);
        ctx.closePath();
        ctx.fill();
      }

      // 右后方温馨原木书架、彩色书脊与垂落常春藤绿植剪影
      ctx.fillStyle = '#241c24';
      ctx.fillRect(1420, 175, 480, 22);
      ctx.fillRect(1420, 415, 480, 22);
      const bookCols = ['#7e4442', '#4c657c', '#9c7849', '#576f5c', '#8b5768', '#68597e', '#b57b52', '#46586b'];
      let bx = 1455;
      for (let i = 0; i < 11; i++) {
        const bw = 22 + (i % 3) * 9;
        const bh = 110 + ((i * 29) % 58);
        ctx.fillStyle = bookCols[i % bookCols.length];
        ctx.globalAlpha = 0.62;
        ctx.beginPath();
        ctx.roundRect(bx, 175 - bh, bw, bh, 3);
        ctx.fill();
        ctx.fillStyle = 'rgba(255, 236, 198, 0.18)';
        ctx.fillRect(bx + 4, 175 - bh + 18, bw - 8, 5);
        bx += bw + 4;
      }
      ctx.globalAlpha = 1;

      // 书架下层小花盆与柔垂常春藤枝叶
      ctx.fillStyle = '#8b5b47';
      ctx.beginPath();
      ctx.moveTo(1485, 415);
      ctx.lineTo(1545, 415);
      ctx.lineTo(1556, 355);
      ctx.lineTo(1474, 355);
      ctx.closePath();
      ctx.fill();
      ctx.fillStyle = '#3c5e4b';
      for (const [lx, ly, lr, ang] of [
        [1495, 344, 18, -0.4], [1525, 338, 20, 0.3], [1474, 368, 15, -0.7],
        [1458, 405, 14, -0.5], [1448, 446, 13, -0.3], [1548, 365, 16, 0.6],
        [1566, 408, 14, 0.4], [1575, 452, 12, 0.3],
      ]) {
        ctx.beginPath();
        ctx.ellipse(lx, ly, lr, lr * 0.56, ang, 0, TAU);
        ctx.fill();
      }

      // 下方温暖胡桃木书桌台面与自然透视木纹反光
      const deskGrad = ctx.createLinearGradient(0, 745, 0, 1080);
      deskGrad.addColorStop(0.0, '#3a2722');
      deskGrad.addColorStop(0.35, '#2f1f1b');
      deskGrad.addColorStop(1.0, '#1b1110');
      ctx.fillStyle = deskGrad;
      ctx.fillRect(0, 745, 1920, 335);
      ctx.fillStyle = 'rgba(255, 208, 152, 0.1)';
      ctx.fillRect(0, 745, 1920, 4);

      wood(ctx,0,745,1920,335);
      wash(ctx,280,835,560,185,'#f7ac59',.4);
      wash(ctx,1460,870,400,130,'#b9704d',.2);
      for(const [x,y,w,h] of [[238,824,98,27],[413,876,216,85],[1534,842,152,32]])wash(ctx,x,y,w,h,'#140e19',.69);
      // 左前桌面：复古黄铜细杆台灯与暖橘琥珀灯罩光晕
      const lampGlow = ctx.createRadialGradient(255, 515, 24, 255, 555, 520);
      lampGlow.addColorStop(0.0, 'rgba(255, 222, 152, 0.52)');
      lampGlow.addColorStop(0.35, 'rgba(248, 174, 102, 0.24)');
      lampGlow.addColorStop(0.72, 'rgba(218, 126, 86, 0.08)');
      lampGlow.addColorStop(1.0, 'rgba(0, 0, 0, 0)');
      ctx.fillStyle = lampGlow;
      ctx.beginPath();
      ctx.arc(255, 555, 520, 0, TAU);
      ctx.fill();

      // 黄铜底座与灯杆
      ctx.fillStyle = '#8b6844';
      ctx.beginPath();
      ctx.ellipse(235, 815, 76, 18, 0, 0, TAU);
      ctx.fill();
      ctx.strokeStyle = '#a88052';
      ctx.lineWidth = 9;
      ctx.beginPath();
      ctx.moveTo(235, 810);
      ctx.quadraticCurveTo(212, 650, 255, 520);
      ctx.stroke();

      // 复古绿釉/琥珀双色暖灯罩
      const shadeGrad = ctx.createLinearGradient(165, 455, 345, 535);
      shadeGrad.addColorStop(0, '#c87e4c');
      shadeGrad.addColorStop(0.5, '#f2b872');
      shadeGrad.addColorStop(1, '#9e5c38');
      ctx.fillStyle = shadeGrad;
      ctx.beginPath();
      ctx.moveTo(195, 445);
      ctx.lineTo(315, 445);
      ctx.lineTo(352, 532);
      ctx.lineTo(158, 532);
      ctx.closePath();
      ctx.fill();
      ctx.fillStyle = 'rgba(255, 244, 206, 0.85)';
      ctx.beginPath();
      ctx.ellipse(255, 532, 92, 15, 0, 0, TAU);
      ctx.fill();

      ctx.lineWidth=1.5;
      for(let k=-8;k<=8;k++){
        ctx.strokeStyle=k%2?'#ffe2a55e':'#86533b58';
        ctx.beginPath();ctx.moveTo(255+7*k,446);ctx.lineTo(255+11*k,525);ctx.stroke();
      }
      ctx.strokeStyle='#ffdda788';ctx.lineWidth=2;
      ctx.beginPath();ctx.moveTo(240,805);ctx.quadraticCurveTo(217,651,260,544);ctx.stroke();
      // 左侧桌面摊开的淡米色旅行笔记与手绘富士山明信片（纯图形，零文字）
      ctx.save();
      ctx.translate(415, 845);
      ctx.rotate(-0.14);
      ctx.fillStyle = '#e7dac6';
      ctx.beginPath();
      ctx.roundRect(-125, -62, 250, 134, 6);
      ctx.fill();
      ctx.strokeStyle = 'rgba(130, 108, 86, 0.35)';
      ctx.lineWidth = 1.5;
      ctx.beginPath();
      ctx.moveTo(0, -60);
      ctx.lineTo(0, 70);
      ctx.stroke();
      ctx.strokeStyle='#81665382';ctx.lineWidth=1.1;
      for(let i=0;i<8;i++){
        ctx.beginPath();ctx.moveTo(-102,-36+i*11);
        ctx.quadraticCurveTo(-69,-40+i*11,-21-i%3*9,-34+i*11);ctx.stroke();
      }
      ctx.fillStyle='#bb5c42';ctx.fill(new Path2D('M-22 10 h8 v78 l-4 -6 -4 6Z'));
      // 右页贴着一张迷你水彩明信片剪影
      ctx.fillStyle = '#b9d6ee';
      ctx.fillRect(20, -40, 86, 56);
      ctx.fillStyle = '#5a7ea8';
      ctx.beginPath();
      ctx.moveTo(32, 16);
      ctx.lineTo(63, -24);
      ctx.lineTo(94, 16);
      ctx.closePath();
      ctx.fill();
      ctx.fillStyle = '#fff9f0';
      ctx.beginPath();
      ctx.moveTo(55, -14);
      ctx.lineTo(63, -24);
      ctx.lineTo(71, -14);
      ctx.closePath();
      ctx.fill();
      ctx.restore();

      // 右侧桌面：温润奶白陶瓷热茶杯、瓷碟与一枚迷你复古钢笔
      ctx.fillStyle = 'rgba(18, 10, 10, 0.35)';
      ctx.beginPath();
      ctx.ellipse(1540, 842, 74, 20, 0, 0, TAU);
      ctx.fill();
      ctx.fillStyle = '#d4c8b8';
      ctx.beginPath();
      ctx.ellipse(1535, 835, 68, 17, 0, 0, TAU);
      ctx.fill();
      const mugGrad = ctx.createLinearGradient(1485, 760, 1585, 760);
      mugGrad.addColorStop(0, '#c8b8a6');
      mugGrad.addColorStop(0.38, '#f4ebe0');
      mugGrad.addColorStop(1, '#9e8d7d');
      ctx.fillStyle = mugGrad;
      ctx.beginPath();
      ctx.roundRect(1490, 748, 88, 84, [8, 8, 22, 22]);
      ctx.fill();
      ctx.strokeStyle = '#d8cbbd';
      ctx.lineWidth = 8;
      ctx.beginPath();
      ctx.arc(1580, 788, 20, -Math.PI * 0.48, Math.PI * 0.48);
      ctx.stroke();
      ctx.fillStyle = '#7e5234';
      ctx.beginPath();
      ctx.ellipse(1534, 754, 37, 9, 0, 0, TAU);
      ctx.fill();

      ctx.save();ctx.translate(1375,924);ctx.rotate(-.23);
      ctx.fillStyle='#161a29';ctx.beginPath();ctx.roundRect(0,0,178,13,5);ctx.fill();
      ctx.fillStyle='#d6a565';ctx.fillRect(105,0,4,13);ctx.fillRect(119,1,48,3);
      ctx.fill(new Path2D('M0 1 L-21 6 L0 12Z'));ctx.restore();
      // 枝条从盆沿伸向书架两侧。
      ctx.lineWidth=2.5;ctx.strokeStyle='#405345';
      ctx.stroke(new Path2D('M1502 350 Q1460 336 1449 455 M1524 346 Q1568 340 1576 460'));
      leaves(ctx,1512,325,42,['#263b36','#476654','#648558','#9b9969'],400,.77);
      // 柔和电影级暖金/樱粉/冰蓝焦外梦幻光斑
      const bokehSpots = [
        [385, 255, 210, 'rgba(255, 202, 128, 0.16)'],
        [1520, 295, 250, 'rgba(242, 156, 152, 0.15)'],
        [520, 805, 230, 'rgba(136, 178, 234, 0.12)'],
        [1400, 770, 235, 'rgba(255, 214, 146, 0.16)'],
        [960, 540, 440, 'rgba(255, 212, 154, 0.11)'],
      ];
      for (const [x, y, r, col] of bokehSpots) {
        const g = ctx.createRadialGradient(x, y, 8, x, y, r);
        g.addColorStop(0, col);
        g.addColorStop(1, 'rgba(0, 0, 0, 0)');
        ctx.fillStyle = g;
        ctx.beginPath();
        ctx.arc(x, y, r, 0, TAU);
        ctx.fill();
      }
      ctx.restore();
    },
  });

  // 2. Bar 3–4 延展出的盛夏新干线远景田野晴空缓冲层
  const summerTrackSky = bakeAtelierLayer({
    width: 1520,
    height: 760,
    seed: 20240534,
    paper: {
      baseColor: '#5698d8',
      tintColor: '#eef6fd',
      mode: 'watercolor',
      grainStrength: 0.65,
      vignette: 0.1,
    },
    under2D: (ctx, w, h) => {
      const sky = ctx.createLinearGradient(0, 0, 0, h * 0.62);
      sky.addColorStop(0, '#367bc2');
      sky.addColorStop(0.55, '#82bce8');
      sky.addColorStop(1, '#eaf5fd');
      ctx.fillStyle = sky;
      ctx.fillRect(0, 0, w, h);
    },
    over2D: (ctx, w, h) => {
      drawVolumetricCloud(ctx, 320, 220, 0.72, { alpha: 0.92 });
      drawVolumetricCloud(ctx, 1180, 195, 0.84, { alpha: 0.94 });

      // 远山青黛与层叠翡翠田野
      ctx.fillStyle = '#759cc2';
      ctx.beginPath();
      ctx.moveTo(0, 425);
      ctx.quadraticCurveTo(360, 345, 760, 405);
      ctx.quadraticCurveTo(1160, 335, w, 415);
      ctx.lineTo(w, h);
      ctx.lineTo(0, h);
      ctx.closePath();
      ctx.fill();

      const field = ctx.createLinearGradient(0, 418, 0, h);
      field.addColorStop(0, '#7eb072');
      field.addColorStop(0.5, '#5f9458');
      field.addColorStop(1, '#447044');
      ctx.fillStyle = field;
      ctx.fillRect(0, 422, w, h - 422);
      const rand=createRng(843);
      for(let i=0;i<85;i++){
        const u=i*19;
        leaves(ctx,u,423,10+rand()*26,['#547e65','#7e9e6e','#b8c584'],173+i);
        if(i%8===2){
          ctx.fillStyle='#fff1d1';ctx.fillRect(u-18,405,36,23);
          ctx.fillStyle='#455a6c';ctx.beginPath();ctx.moveTo(u-22,407);ctx.lineTo(u-11,395);ctx.lineTo(u+14,395);ctx.lineTo(u+22,407);ctx.fill();
        }
      }
      for(let i=0;i<48;i++){
        const y=436+rand()**2*316;
        ctx.fillStyle=i%3?'#d7ea695c':'#f8efa060';
        ctx.beginPath();ctx.moveTo(0,y);ctx.lineTo(w,y-(y-430)*.23);
        ctx.lineTo(w,y-(y-430)*.23+rand()*(y-420)*.032+1);ctx.closePath();ctx.fill();
      }
      wash(ctx,665,300,970,580,'#fff5cd',.36);
    },
  });

  return { nightDeskBokeh, summerTrackSky };
}

function drawHandDrawnStar(ctx, x, y, r, rot = 0, color = '#ffe59e', alpha = 1) {
  ctx.save();
  ctx.globalAlpha *= alpha;
  ctx.translate(x, y);
  ctx.rotate(rot);
  ctx.fillStyle = color;
  ctx.shadowColor = color;
  ctx.shadowBlur = 10;
  ctx.beginPath();
  for (let i = 0; i < 8; i++) {
    const rad = i % 2 === 0 ? r : r * 0.28;
    const ang = (i / 8) * TAU;
    if (i === 0) ctx.moveTo(Math.cos(ang) * rad, Math.sin(ang) * rad);
    else ctx.lineTo(Math.cos(ang) * rad, Math.sin(ang) * rad);
  }
  ctx.closePath();
  ctx.fill();
  ctx.restore();
}

function drawOrigamiPlane(ctx, x, y, angle, scale = 1, alpha = 1, tint = '#fff8ea', fold = '#e4c8a6') {
  if (alpha <= 0.01) return;
  ctx.save();
  ctx.globalAlpha *= alpha;
  ctx.translate(x, y);
  ctx.rotate(angle);
  ctx.scale(scale, scale);

  ctx.fillStyle = tint;
  ctx.strokeStyle = '#c48952';
  ctx.lineWidth = 1.6;
  ctx.beginPath();
  ctx.moveTo(28, 0);
  ctx.lineTo(-19, -15);
  ctx.lineTo(-9, 2);
  ctx.closePath();
  ctx.fill();
  ctx.stroke();

  ctx.fillStyle = fold;
  ctx.beginPath();
  ctx.moveTo(28, 0);
  ctx.lineTo(-9, 2);
  ctx.lineTo(-16, 16);
  ctx.closePath();
  ctx.fill();
  ctx.stroke();

  // 中央折痕细节
  ctx.strokeStyle = 'rgba(155, 108, 68, 0.45)';
  ctx.lineWidth = 1;
  ctx.beginPath();
  ctx.moveTo(24, 0);
  ctx.lineTo(-10, 8);
  ctx.stroke();
  ctx.restore();
}

/** 贴合新绘本立绘风格的辣条微缩水彩头像徽章 */
function drawLatiaoMiniAvatar(ctx, cx, cy, r = 20) {
  ctx.save();
  // 淡紫丁香圆形底圈
  const bg = ctx.createRadialGradient(cx - 4, cy - 5, 2, cx, cy, r);
  bg.addColorStop(0, '#f8e9f2');
  bg.addColorStop(1, '#dfcbe3');
  ctx.fillStyle = bg;
  ctx.beginPath();
  ctx.arc(cx, cy, r, 0, TAU);
  ctx.fill();

  ctx.save();
  ctx.beginPath();
  ctx.arc(cx, cy, r, 0, TAU);
  ctx.clip();

  // 丁香紫针织小毛衣肩线
  ctx.fillStyle = '#c8b3d8';
  ctx.beginPath();
  ctx.ellipse(cx, cy + r * 0.92, r * 0.72, r * 0.44, 0, 0, TAU);
  ctx.fill();

  // 深栗棕色微卷长发后影
  ctx.fillStyle = '#5a3628';
  ctx.beginPath();
  ctx.ellipse(cx, cy + 2, r * 0.68, r * 0.78, 0, 0, TAU);
  ctx.fill();

  // 白皙鹅蛋脸
  ctx.fillStyle = '#fceddf';
  ctx.beginPath();
  ctx.ellipse(cx, cy + 1, r * 0.46, r * 0.5, 0, 0, TAU);
  ctx.fill();

  // 柔软八字刘海
  ctx.fillStyle = '#6c4230';
  ctx.beginPath();
  ctx.arc(cx, cy - 3, r * 0.5, Math.PI * 1.05, Math.PI * 1.95);
  ctx.quadraticCurveTo(cx + 2, cy - 2, cx, cy - 7);
  ctx.quadraticCurveTo(cx - 2, cy - 2, cx - r * 0.48, cy - 3);
  ctx.fill();

  // 琥珀微弯笑眼与腮红
  ctx.fillStyle = '#52362b';
  ctx.beginPath();
  ctx.arc(cx - 4.2, cy + 1.5, 1.4, 0, TAU);
  ctx.arc(cx + 4.2, cy + 1.5, 1.4, 0, TAU);
  ctx.fill();
  ctx.fillStyle = 'rgba(244, 152, 146, 0.48)';
  ctx.beginPath();
  ctx.arc(cx - 6.5, cy + 4.5, 2.3, 0, TAU);
  ctx.arc(cx + 6.5, cy + 4.5, 2.3, 0, TAU);
  ctx.fill();
  ctx.restore();

  ctx.strokeStyle = 'rgba(136, 108, 96, 0.35)';
  ctx.lineWidth = 1.4;
  ctx.beginPath();
  ctx.arc(cx, cy, r, 0, TAU);
  ctx.stroke();
  ctx.restore();
}

export function renderAt(ctx, clock, layers, sub) {
  const { localBar, spanBars, t } = clock;
  ctx.drawImage(layers.nightDeskBokeh, 0, 0);

  // Bar 3 -> 4：手机框 (430x800, 居中) 精准平滑变形对接第 01 幕新干线圆角车窗 (x:220, y:140, w:1480, h:720, r:68)
  const expandU = smootherstep(3.0, 3.78, localBar);
  const w = lerp(430, 1480, expandU);
  const h = lerp(800, 720, expandU);
  const x = lerp((1920 - 430) / 2, 220, expandU);
  const y = lerp((1080 - 800) / 2, 140, expandU);
  const r = lerp(46, 68, expandU);
  if(expandU<.7){
    ctx.save();ctx.globalAlpha=.64*(1-expandU/.7);ctx.shadowColor='#15101f';ctx.shadowBlur=44;
    ctx.fillStyle='#181624';ctx.beginPath();ctx.roundRect(x,y+9,w,h,r);ctx.fill();ctx.restore();
  }

  // 热茶杯上方极细腻的静谧热气漂浮
  if (expandU < 0.45) {
    ctx.save();
    ctx.globalAlpha = (1 - expandU / 0.45) * 0.22;
    ctx.strokeStyle = '#fff3e2';
    ctx.lineWidth = 3;
    ctx.lineCap = 'round';
    for (let s = 0; s < 3; s++) {
      const sy0 = 740 - ((t * 28 + s * 36) % 90);
      ctx.beginPath();
      ctx.moveTo(1522 + s * 12, sy0);
      ctx.quadraticCurveTo(1514 + s * 12 + Math.sin(t * 2 + s) * 8, sy0 - 22, 1526 + s * 12, sy0 - 44);
      ctx.stroke();
    }
    ctx.restore();
  }

  // Bar 1.72 回复发出瞬间：周围绽放男生内心暗喜的缤纷星芒、暖金波纹与折纸飞机航迹
  const joyIn = smoothstep(1.72, 2.15, localBar);
  const joyOut = 1 - smoothstep(3.15, 3.85, localBar);
  const joy = joyIn * joyOut;

  if (joy > 0.01) {
    const halo = ctx.createRadialGradient(960, 540, 90, 960, 540, 720);
    halo.addColorStop(0, `rgba(255, 222, 142, ${0.46 * joy})`);
    halo.addColorStop(0.5, `rgba(246, 158, 138, ${0.2 * joy})`);
    halo.addColorStop(1, 'rgba(255, 198, 110, 0)');
    ctx.fillStyle = halo;
    ctx.fillRect(0, 0, 1920, 1080);

    // 双重喜悦扩散同心金线圆环
    const ringU = clamp((localBar - 1.72) / 1.4, 0, 1);
    ctx.save();
    ctx.strokeStyle = `rgba(255, 232, 166, ${(1 - ringU) * 0.58 * joy})`;
    ctx.lineWidth = 2.2;
    ctx.beginPath();
    ctx.arc(960, 540, 240 + ringU * 390, 0, TAU);
    ctx.stroke();
    ctx.strokeStyle = `rgba(255, 186, 174, ${(1 - ringU) * 0.36 * joy})`;
    ctx.lineWidth = 1.4;
    ctx.beginPath();
    ctx.arc(960, 540, 210 + ringU * 280, 0, TAU);
    ctx.stroke();
    ctx.restore();

    drawFloatingStardust(ctx, t, {
      count: 96,
      palette: ['#fff6d8', '#ffd884', '#ffb6a6', '#a8deff'],
      alpha: joy * 0.94,
      seed: 2405,
    });

    // 缤纷手绘八角闪烁星芒
    const rng = createRng(518);
    const starCols = ['#ffe8a3', '#ffb9a8', '#b8e4ff', '#ffe2ec'];
    for (let s = 0; s < 14; s++) {
      const ang = (s / 14) * TAU + 0.22;
      const dist = 305 + (s % 3) * 125 + Math.sin(t * 2 + s) * 14;
      const sx = 960 + Math.cos(ang) * dist * 1.28;
      const sy = 540 + Math.sin(ang) * dist * 0.78;
      const pulse = 0.48 + 0.52 * Math.sin(t * 4.5 + s * 1.3);
      drawHandDrawnStar(ctx, sx, sy, (9 + rng() * 12) * pulse, t * 0.4 + s, starCols[s % starCols.length], joy);
    }

    // 虚线弧形航迹与三架缤纷折纸飞机
    const flightU = smoothstep(1.74, 3.25, localBar);
    ctx.save();
    ctx.setLineDash([7, 7]);
    ctx.strokeStyle = `rgba(255, 232, 182, ${0.46 * joy})`;
    ctx.lineWidth = 2;
    ctx.beginPath();
    ctx.moveTo(730, 590);
    ctx.quadraticCurveTo(490, 455, 295, 225);
    ctx.moveTo(1190, 545);
    ctx.quadraticCurveTo(1435, 425, 1625, 205);
    ctx.stroke();
    ctx.setLineDash([]);
    ctx.restore();

    drawOrigamiPlane(ctx, lerp(735, 295, flightU), lerp(585, 225, flightU) - Math.sin(flightU * Math.PI) * 46, -2.38, 1.36, joy, '#fff9ee', '#e8cfa9');
    drawOrigamiPlane(ctx, lerp(1185, 1625, flightU), lerp(545, 205, flightU) - Math.sin(flightU * Math.PI) * 54, -0.58, 1.42, joy, '#ffeef0', '#e6bec6');
    drawOrigamiPlane(ctx, lerp(1150, 1530, clamp(flightU * 1.15 - 0.15, 0, 1)), lerp(690, 610, flightU) - Math.sin(flightU * Math.PI) * 30, -0.22, 1.02, joy * 0.85, '#eef8ff', '#bdd8ec');
  }

  // Bar 3.3–4.0：手机外围渐现新干线米灰车厢内壁
  if (expandU > 0.35) {
    ctx.save();
    ctx.globalAlpha = smoothstep(0.35, 0.66, expandU);
    const cabinGrad = ctx.createLinearGradient(0, 0, 0, 1080);
    cabinGrad.addColorStop(0, '#cfc7b8');
    cabinGrad.addColorStop(0.5, '#eae4d8');
    cabinGrad.addColorStop(1, '#bdb3a2');
    ctx.fillStyle = cabinGrad;
    ctx.fillRect(0, 0, 1920, 1080);
    ctx.restore();
  }



  // 手机屏幕 -> 新干线车窗内部视窗裁切区
  ctx.save();
  ctx.beginPath();
  ctx.roundRect(x, y, w, h, r);
  ctx.clip();

  // 信纸暖白底
  const screenGrad = ctx.createLinearGradient(x, y, x, y + h);
  screenGrad.addColorStop(0, '#fdf9f2');
  screenGrad.addColorStop(1, '#f3ebdc');
  ctx.fillStyle = screenGrad;
  ctx.fillRect(x, y, w, h);

  // 展开后窗里的风景被站台接住
  if (expandU > 0.02) {
    ctx.save();
    ctx.globalAlpha = smoothstep(0.02, 0.56, expandU);
    ctx.drawImage(layers.summerTrackSky, 200, 125);
    ctx.restore();
  }

  // 聊天界面内容层
  const chatAlpha = 1 - smoothstep(2.92, 3.24, localBar);
  if (chatAlpha > 0.01) {
    ctx.save();
    ctx.globalAlpha = chatAlpha;

    // 淡雅信纸点阵底纹
    ctx.fillStyle = 'rgba(148, 128, 108, 0.12)';
    for (let gx = x + 28; gx < x + w - 20; gx += 26) {
      for (let gy = y + 110; gy < y + h - 85; gy += 26) {
        ctx.fillRect(gx, gy, 1.6, 1.6);
      }
    }

    // 原创极简聊天顶栏（0 商业软件商标）
    ctx.fillStyle = 'rgba(249, 243, 234, 0.96)';
    ctx.fillRect(x, y, w, 96);
    ctx.strokeStyle = 'rgba(130, 112, 96, 0.16)';
    ctx.lineWidth = 1;
    ctx.beginPath();
    ctx.moveTo(x, y + 96);
    ctx.lineTo(x + w, y + 96);
    ctx.stroke();

    // 贴合新绘本立绘风格的辣条微型水彩头像徽章
    const avX = x + w / 2 - 58;
    const avY = y + 52;
    drawLatiaoMiniAvatar(ctx, avX, avY, 21);

    ctx.fillStyle = '#2e2520';
    ctx.font = `700 22px ${FONTS.serifSC}`;
    ctx.textAlign = 'left';
    ctx.textBaseline = 'middle';
    ctx.fillText(sub.openingChat.contactTitle, avX + 30, y + 44);

    ctx.fillStyle = '#8e7e70';
    ctx.font = `400 10.5px ${FONTS.mono}`;
    ctx.fillText(sub.openingChat.statusText, avX + 30, y + 67);

    // 消息气泡 1：辣条发来东京邀约
    const msg0 = sub.openingChat.messages[0];
    if (msg0 && localBar >= msg0.appearBar) {
      const pop = smoothstep(msg0.appearBar, msg0.appearBar + 0.22, localBar);
      const bx = x + 26;
      const by = y + 136 + (1 - pop) * 16;
      ctx.save();
      ctx.globalAlpha *= pop;
      ctx.shadowColor = 'rgba(84, 62, 46, 0.1)';
      ctx.shadowBlur = 14;
      ctx.fillStyle = '#ffffff';
      ctx.strokeStyle = 'rgba(148, 128, 108, 0.24)';
      ctx.lineWidth = 1.2;
      ctx.beginPath();
      ctx.roundRect(bx, by, 357, 70, [18, 18, 18, 4]);
      ctx.fill();
      ctx.shadowBlur = 0;
      ctx.stroke();

      ctx.fillStyle = '#2c2521';
      ctx.font = `400 22px ${FONTS.serifSC}`;
      ctx.textAlign = 'left';
      ctx.fillText(msg0.text, bx + 18, by + 36);

      ctx.fillStyle = '#9c8f82';
      ctx.font = `400 11px ${FONTS.mono}`;
      ctx.fillText(msg0.time, bx + 6, by + 86);
      ctx.restore();
    }

    // 正在输入三点呼吸动画
    const msg1 = sub.openingChat.messages[1];
    if (msg1 && localBar >= msg1.typingStartBar && localBar < msg1.appearBar) {
      const tx = x + w - 122;
      const ty = y + 252;
      ctx.fillStyle = '#ebe1d1';
      ctx.beginPath();
      ctx.roundRect(tx, ty, 94, 44, 16);
      ctx.fill();
      for (let d = 0; d < 3; d++) {
        const bounce = Math.sin(t * 9.5 - d * 0.9) * 3.8;
        ctx.fillStyle = '#736558';
        ctx.beginPath();
        ctx.arc(tx + 29 + d * 18, ty + 22 + bounce, 3.6, 0, TAU);
        ctx.fill();
      }
    }

    // 消息气泡 2：十五立刻回复
    if (msg1 && localBar >= msg1.appearBar) {
      const pop = smoothstep(msg1.appearBar, msg1.appearBar + 0.18, localBar);
      const bw = 260;
      const bx = x + w - bw - 26;
      const by = y + 248 + (1 - pop) * 14;
      ctx.save();
      ctx.globalAlpha *= pop;
      ctx.shadowColor = 'rgba(36, 58, 88, 0.2)';
      ctx.shadowBlur = 14;
      const bubbleGrad = ctx.createLinearGradient(bx, by, bx + bw, by + 64);
      bubbleGrad.addColorStop(0, '#365070');
      bubbleGrad.addColorStop(1, '#283d58');
      ctx.fillStyle = bubbleGrad;
      ctx.beginPath();
      ctx.roundRect(bx, by, bw, 64, [18, 18, 4, 18]);
      ctx.fill();
      ctx.shadowBlur = 0;

      ctx.fillStyle = '#fbf6ec';
      ctx.font = `400 22px ${FONTS.serifSC}`;
      ctx.textAlign = 'left';
      ctx.fillText(msg1.text, bx + 22, by + 33);

      ctx.fillStyle = '#9c8f82';
      ctx.font = `400 11px ${FONTS.mono}`;
      ctx.textAlign = 'right';
      ctx.fillText(msg1.time, bx + bw - 6, by + 80);
      ctx.restore();

      // 屏幕下半部浮现精美水彩明信片式迷你东京铁塔与白云插画（为 Bar 3–4 延展铁轨埋伏笔）
      const doodleAlpha = smoothstep(1.86, 2.45, localBar);
      ctx.save();
      ctx.globalAlpha *= doodleAlpha * 0.72;
      const cardX = x + 46;
      const cardY = y + 412;
      const cardW = w - 92;
      const cardH = 235;
      const cardSky = ctx.createLinearGradient(cardX, cardY, cardX, cardY + cardH);
      cardSky.addColorStop(0, 'rgba(136, 188, 232, 0.28)');
      cardSky.addColorStop(1, 'rgba(255, 224, 188, 0.16)');
      ctx.fillStyle = cardSky;
      ctx.beginPath();
      ctx.roundRect(cardX, cardY, cardW, cardH, 16);
      ctx.fill();
      ctx.strokeStyle = 'rgba(208, 152, 114, 0.35)';
      ctx.setLineDash([5, 5]);
      ctx.lineWidth = 1.4;
      ctx.stroke();
      ctx.setLineDash([]);
      drawTokyoTower(ctx, x + w / 2, cardY + cardH - 18, 185, false);
      ctx.restore();
    }

    // 底部极简胶囊输入栏
    ctx.fillStyle = 'rgba(255, 255, 255, 0.92)';
    ctx.strokeStyle = 'rgba(138, 120, 102, 0.2)';
    ctx.lineWidth = 1;
    ctx.beginPath();
    ctx.roundRect(x + 22, y + h - 72, w - 44, 46, 23);
    ctx.fill();
    ctx.stroke();
    ctx.fillStyle = '#a89b8e';
    ctx.font = `400 14px ${FONTS.serifSC}`;
    ctx.textAlign = 'left';
    ctx.fillText(sub.openingChat.inputHint, x + 44, y + h - 48);

    ctx.restore();
  }

  // Bar 3.0–4.0 转场：严格单点透视的新干线双线高架铁轨、独立双股轨枕与锚定在挡墙上的接触网门架
  if (expandU > 0.04) {
    const railAlpha = smoothstep(0.04, 0.52, expandU);
    const vanishX = 960;
    // 严格锁定 summerTrackSky 地平线 (drawImage y=125 + 田野地平线 422 = 547)，杜绝钢轨伸入天空
    const horizonY = 547;
    const bottomY = y + h + 28;
    const minScale = 0.032;
    const projY = (z) => lerp(horizonY, bottomY, z);
    const projScale = (z) => lerp(minScale, 1.0, z);

    ctx.save();
    ctx.globalAlpha = railAlpha;

    // 1. 地面高架桥面、双线道床、独立轨枕与四根反光钢轨（严格裁切于地平线下方 y >= horizonY）
    ctx.save();
    ctx.beginPath();
    ctx.rect(x, horizonY, w, bottomY - horizonY + 10);
    ctx.clip();

    // 高架混凝土声屏障外沿护墙（与接触网门架立柱精确锚定）
    const parapetGrad = ctx.createLinearGradient(0, horizonY, 0, bottomY);
    parapetGrad.addColorStop(0, '#a7aeb6');
    parapetGrad.addColorStop(0.35, '#c6c9ce');
    parapetGrad.addColorStop(1, '#d9dce0');
    ctx.fillStyle = parapetGrad;
    ctx.beginPath();
    ctx.moveTo(vanishX - 705 * minScale, horizonY);
    ctx.lineTo(vanishX + 705 * minScale, horizonY);
    ctx.lineTo(vanishX + 705, bottomY);
    ctx.lineTo(vanishX - 705, bottomY);
    ctx.closePath();
    ctx.fill();

    // 碎石道床主体（微暖灰砾石质感）
    const ballastGrad = ctx.createLinearGradient(0, horizonY, 0, bottomY);
    ballastGrad.addColorStop(0, '#969c9f');
    ballastGrad.addColorStop(0.45, '#b6b4ad');
    ballastGrad.addColorStop(1, '#c5c0b6');
    ctx.fillStyle = ballastGrad;
    ctx.beginPath();
    ctx.moveTo(vanishX - 635 * minScale, horizonY);
    ctx.lineTo(vanishX + 635 * minScale, horizonY);
    ctx.lineTo(vanishX + 635, bottomY);
    ctx.lineTo(vanishX - 635, bottomY);
    ctx.closePath();
    ctx.fill();

    // 左右护墙内侧立体阴影边线与中央排水槽分隔带（清晰区分上下行双线铁轨）
    ctx.strokeStyle = 'rgba(66, 74, 86, 0.45)';
    ctx.lineWidth = 2.4;
    for (const sgn of [-1, 1]) {
      ctx.beginPath();
      ctx.moveTo(vanishX + sgn * 635 * minScale, horizonY);
      ctx.lineTo(vanishX + sgn * 635, bottomY);
      ctx.stroke();
    }
    ctx.fillStyle = 'rgba(92, 96, 102, 0.24)';
    ctx.beginPath();
    ctx.moveTo(vanishX - 68 * minScale, horizonY);
    ctx.lineTo(vanishX + 68 * minScale, horizonY);
    ctx.lineTo(vanishX + 68, bottomY);
    ctx.lineTo(vanishX - 68, bottomY);
    ctx.closePath();
    ctx.fill();

    // 飞驰掠过的双股独立混凝土轨枕（左右两条线路各自居中铺设，近大远小且远端平滑淡入）
    for (let s = 0; s < 20; s++) {
      const phase = (s / 20 + t * 2.15) % 1;
      const z = phase ** 2.35;
      const sy = projY(z);
      const sc = projScale(z);
      const fade = smoothstep(0.015, 0.14, z);
      ctx.strokeStyle = `rgba(74, 80, 90, ${(0.68 * fade).toFixed(3)})`;
      ctx.lineWidth = 1.1 + sc * 5.2;
      ctx.beginPath();
      // 左线轨枕 (-550..-108)
      ctx.moveTo(vanishX - 550 * sc, sy);
      ctx.lineTo(vanishX - 108 * sc, sy);
      // 右线轨枕 (+108..+550)
      ctx.moveTo(vanishX + 108 * sc, sy);
      ctx.lineTo(vanishX + 550 * sc, sy);
      ctx.stroke();
    }

    // 四根严格收敛于地平线灭点 (vanishX, horizonY) 的高速反光钢轨（左线 -472/-186，右线 +186/+472）
    for (const railX of [-472, -186, 186, 472]) {
      const x0 = vanishX + railX * minScale;
      const x1 = vanishX + railX;
      // 钢轨暗钢主体（近粗远细梯形填充，消除等宽描边在远端挤成黑团的问题）
      ctx.fillStyle = '#33465a';
      ctx.beginPath();
      ctx.moveTo(x0 - 0.9, horizonY);
      ctx.lineTo(x0 + 0.9, horizonY);
      ctx.lineTo(x1 + 5.2, bottomY);
      ctx.lineTo(x1 - 5.2, bottomY);
      ctx.closePath();
      ctx.fill();

      // 钢轨顶面银亮反光带
      ctx.fillStyle = 'rgba(214, 229, 244, 0.78)';
      ctx.beginPath();
      ctx.moveTo(x0 - 0.3, horizonY);
      ctx.lineTo(x0 + 0.3, horizonY);
      ctx.lineTo(x1 + 1.8, bottomY);
      ctx.lineTo(x1 - 1.8, bottomY);
      ctx.closePath();
      ctx.fill();
    }

    // 远端铁轨灭点处的柔和空气透视薄雾（仅柔化铁轨尽头，不横切两侧稻田）
    const mist = ctx.createRadialGradient(vanishX, horizonY + 8, 4, vanishX, horizonY + 8, 120);
    mist.addColorStop(0, 'rgba(222, 236, 246, 0.85)');
    mist.addColorStop(0.55, 'rgba(222, 236, 246, 0.28)');
    mist.addColorStop(1, 'rgba(222, 236, 246, 0)');
    ctx.fillStyle = mist;
    ctx.fillRect(vanishX - 130, horizonY, 260, 48);
    ctx.restore();

    // 2. 接触网高压输电线（双股承力索与接触线沿精确透视延伸至车窗顶框之外，绝不在空中半途截断）
    ctx.save();
    const wireEndZ = 2.2;
    const wireEndSc = projScale(wireEndZ);
    const wireEndY = projY(wireEndZ);
    for (const trackCenter of [-329, 329]) {
      const wireTopY0 = horizonY - 560 * minScale;
      const wireBotY0 = horizonY - 470 * minScale;
      const wireTopY1 = wireEndY - 560 * wireEndSc;
      const wireBotY1 = wireEndY - 470 * wireEndSc;
      ctx.strokeStyle = 'rgba(62, 78, 98, 0.44)';
      ctx.lineWidth = 1.45;
      ctx.beginPath();
      ctx.moveTo(vanishX + trackCenter * minScale, wireTopY0);
      ctx.lineTo(vanishX + trackCenter * wireEndSc, wireTopY1);
      ctx.moveTo(vanishX + trackCenter * minScale, wireBotY0);
      ctx.lineTo(vanishX + trackCenter * wireEndSc, wireBotY1);
      ctx.stroke();
    }

    // 3. 稳稳立于高架桥两侧混凝土护墙上的高速铁路接触网龙门架（绝不悬空插在稻田里）
    for (let g = 0; g < 5; g++) {
      const phase = (g / 5 + t * 0.85) % 1;
      const z = phase ** 2.6;
      const sc = projScale(z);
      const fade = smoothstep(0.02, 0.18, z);
      if (fade < 0.01) continue;

      const postX = 668 * sc; // 精确落在护墙顶面 (635..705) 中轴线上！
      const baseY = projY(z);
      const beamY = baseY - 560 * sc;
      const trussH = 34 * sc;
      const postW = Math.max(1.4, 9.5 * sc);

      ctx.strokeStyle = `rgba(68, 84, 102, ${(0.72 * fade).toFixed(3)})`;
      ctx.fillStyle = `rgba(82, 98, 118, ${(0.76 * fade).toFixed(3)})`;

      // 左右钢立柱（精准落座于混凝土护墙）
      ctx.fillRect(vanishX - postX - postW * 0.5, beamY - trussH * 0.4, postW, baseY - (beamY - trussH * 0.4));
      ctx.fillRect(vanishX + postX - postW * 0.5, beamY - trussH * 0.4, postW, baseY - (beamY - trussH * 0.4));

      // 顶部双弦杆桁架横梁与交叉斜腹杆
      ctx.lineWidth = Math.max(1.0, 3.6 * sc);
      ctx.beginPath();
      ctx.moveTo(vanishX - postX, beamY);
      ctx.lineTo(vanishX + postX, beamY);
      ctx.moveTo(vanishX - postX, beamY - trussH);
      ctx.lineTo(vanishX + postX, beamY - trussH);
      ctx.stroke();

      ctx.lineWidth = Math.max(0.7, 1.8 * sc);
      ctx.beginPath();
      const segs = 10;
      for (let k = 0; k < segs; k++) {
        const xA = lerp(vanishX - postX, vanishX + postX, k / segs);
        const xB = lerp(vanishX - postX, vanishX + postX, (k + 1) / segs);
        ctx.moveTo(xA, k % 2 === 0 ? beamY : beamY - trussH);
        ctx.lineTo(xB, k % 2 === 0 ? beamY - trussH : beamY);
      }
      // 悬吊绝缘子吊杆（连接横梁至左右双线接触网）
      for (const tc of [-329, 329]) {
        const dropX = vanishX + tc * sc;
        ctx.moveTo(dropX, beamY);
        ctx.lineTo(dropX, baseY - 470 * sc);
      }
      ctx.stroke();
    }
    ctx.restore();

    ctx.restore();
  }

  // 柔和盛夏启程暖光（克制通透，不遮盖窗内铁轨与远山风景）
  if (expandU > 0.02) {
    ctx.fillStyle = `rgba(255, 249, 229, ${(0.18 * Math.sin(Math.PI * expandU)).toFixed(4)})`;
    ctx.fillRect(x, y, w, h);
  }

  // 屏幕玻璃微弱斜向反光光泽
  if (expandU < 0.5) {
    ctx.save();
    ctx.globalAlpha = (1 - expandU / 0.5) * 0.14;
    const sheen = ctx.createLinearGradient(x, y, x + w, y + h * 0.45);
    sheen.addColorStop(0, 'rgba(255,255,255,0.65)');
    sheen.addColorStop(0.35, 'rgba(255,255,255,0)');
    sheen.addColorStop(1, 'rgba(255,255,255,0)');
    ctx.fillStyle = sheen;
    ctx.fillRect(x, y, w, h);
    ctx.restore();
  }

  ctx.restore();

  // 机身外框 -> 新干线双层铝合金圆角窗框平滑过渡描边
  ctx.save();
  ctx.strokeStyle = expandU < 0.5 ? '#262b35' : '#c2bbb0';
  ctx.lineWidth = lerp(13, 22, expandU);
  ctx.beginPath();
  ctx.roundRect(x, y, w, h, r);
  ctx.stroke();

  ctx.strokeStyle = expandU < 0.5 ? 'rgba(255, 234, 196, 0.42)' : '#f8f5ee';
  ctx.lineWidth = lerp(2.2, 6, expandU);
  ctx.beginPath();
  ctx.roundRect(x - 5 * expandU, y - 5 * expandU, w + 10 * expandU, h + 10 * expandU, r + 3);
  ctx.stroke();

  if (expandU < 0.42) {
    ctx.globalAlpha = 1 - expandU / 0.42;
    ctx.fillStyle = '#1b1f28';
    ctx.beginPath();
    ctx.roundRect(960 - 40, y + 18, 80, 7, 3.5);
    ctx.fill();
  } else {
    ctx.globalAlpha = smoothstep(0.42, 0.98, expandU);
    ctx.fillStyle = '#c8bfb0';
    ctx.beginPath();
    ctx.roundRect(x - 45, y + h + 8, w + 90, 26, 8);
    ctx.fill();
  }
  ctx.restore();


}
