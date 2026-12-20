/**
 * 【全片画质精修 · 第 2 批】第 05 幕：八広分别与一年流转 (`src/scenes/scene05_yahiro.js`)
 * Bar 19–23 (8.0s, 2024.08 -> 四季流转)
 *
 * 分镜与精修工艺：
 * - Bar 19–21：东京下町高架站台新海诚级暖调黄昏胶片（层叠夕阳卷云、远景暮霭中的精致晴空塔、
 *   渐次亮起暖灯的墨田下町町屋屋脊群、悬臂钢架接触网、玻璃候车风挡与木长椅、凸点黄盲道），
 *   显性立柱站牌标明【八広 / やひろ / YAHIRO】（100% 源自 `subtitles.signage`）；
 * - Bar 21–22（匹配剪辑 Match Cut）：不锈钢压纹红蓝双带通勤电车（含车顶受电弓、暖灯车厢与吊环剪影）
 *   从右向左高速横扫全屏，顺势拉出四联鎏金水彩屏风《四季风物图》（秋枫红叶、冬雪青松、春樱吹雪、夏荷竹韵）；
 * - Bar 21.5–23：中央翻页台历画框飞速翻动并浮现 `subtitles.captions.oneYearLater`（“一年后……”），
 *   飘舞夏叶拉开江南植物园浓荫。
 */

import { TAU, clamp, lerp, smoothstep, smootherstep, createRng } from '../beat/timeline.js';
import { bakeAtelierLayer } from '../kit/atelier.js';
import { drawSkytree, drawVolumetricCloud } from '../kit/landmarks.js';
import { drawCenteredCaption, drawTransitSignboard } from '../kit/typography.js';
import { drawCharacter } from '../rig/couple.js';

/** 绘制一片细腻五裂日本秋枫红叶 */
function drawMapleLeaf(ctx, x, y, size, rot, color) {
  ctx.save();
  ctx.translate(x, y);
  ctx.rotate(rot);
  ctx.fillStyle = color;
  ctx.beginPath();
  ctx.moveTo(0, size * 0.45);
  const lobes = [-1.15, -0.58, 0, 0.58, 1.15];
  for (let i = 0; i < lobes.length; i++) {
    const ang = lobes[i];
    const len = i === 2 ? size * 1.18 : (i === 1 || i === 3 ? size * 0.96 : size * 0.68);
    ctx.lineTo(Math.sin(ang) * len, -Math.cos(ang) * len);
    if (i < lobes.length - 1) {
      const midAng = (ang + lobes[i + 1]) * 0.5;
      ctx.lineTo(Math.sin(midAng) * size * 0.34, -Math.cos(midAng) * size * 0.34);
    }
  }
  ctx.closePath();
  ctx.fill();
  ctx.restore();
}

/** 绘制一朵五瓣春樱柔花 */
function drawSakuraFlower(ctx, x, y, r, rot, colOuter = '#ffe4ec', colInner = '#f29eb6') {
  ctx.save();
  ctx.translate(x, y);
  ctx.rotate(rot);
  ctx.fillStyle = colOuter;
  for (let p = 0; p < 5; p++) {
    const a = (p / 5) * TAU;
    ctx.beginPath();
    ctx.ellipse(Math.cos(a) * r * 0.62, Math.sin(a) * r * 0.62, r * 0.52, r * 0.36, a, 0, TAU);
    ctx.fill();
  }
  ctx.fillStyle = colInner;
  ctx.beginPath();
  ctx.arc(0, 0, r * 0.24, 0, TAU);
  ctx.fill();
  ctx.restore();
}

export function initScene() {
  // 1. 东京下町八広高架站台暖调黄昏电影胶片底卷 (1920x1080)
  const yahiroSunsetBg = bakeAtelierLayer({
    seed: 20240805,
    paper: {
      baseColor: '#d46840',
      tintColor: '#fce0a6',
      mode: 'cinema',
      grainStrength: 0.68,
      vignette: 0.24,
    },
    under2D: (ctx) => {
      const sky = ctx.createLinearGradient(0, 0, 0, 745);
      sky.addColorStop(0.0, '#4f355c');
      sky.addColorStop(0.28, '#a44a52');
      sky.addColorStop(0.58, '#e37e4c');
      sky.addColorStop(0.84, '#f8b96a');
      sky.addColorStop(1.0, '#ffe8b6');
      ctx.fillStyle = sky;
      ctx.fillRect(0, 0, 1920, 750);
    },
    over2D: (ctx) => {
      // 1. 新海诚式火烧云层叠晚霞积云（杏金受光顶 + 玫瑰紫背光底）
      drawVolumetricCloud(ctx, 290, 265, 0.92, {
        topColor: '#ffe9ba',
        midColor: '#f5a874',
        shadowColor: '#8d4c68',
        rimColor: 'rgba(255, 246, 212, 0.9)',
        alpha: 0.88,
      });
      drawVolumetricCloud(ctx, 1340, 235, 1.05, {
        topColor: '#ffe6b8',
        midColor: '#ee9a6c',
        shadowColor: '#7a4566',
        rimColor: 'rgba(255, 242, 206, 0.86)',
        alpha: 0.85,
      });
      drawVolumetricCloud(ctx, 840, 345, 0.66, {
        topColor: '#fff0c8',
        midColor: '#f4b078',
        shadowColor: '#a65e68',
        alpha: 0.72,
      });

      // 2. 低垂落日与剧场版柔光日晕
      const sunX = 365;
      const sunY = 472;
      const sunGlow = ctx.createRadialGradient(sunX, sunY, 18, sunX, sunY, 340);
      sunGlow.addColorStop(0.0, '#fffef0');
      sunGlow.addColorStop(0.18, 'rgba(255, 238, 178, 0.92)');
      sunGlow.addColorStop(0.52, 'rgba(248, 152, 82, 0.34)');
      sunGlow.addColorStop(1.0, 'rgba(244, 132, 68, 0)');
      ctx.fillStyle = sunGlow;
      ctx.beginPath();
      ctx.arc(sunX, sunY, 340, 0, TAU);
      ctx.fill();

      // 下町夏末远霞，细碎逆光云缘让落日附近的色层更丰富。
      const dusk=createRng(839);
      for(let i=0;i<115;i++){
        const x=dusk()*1920,y=124+dusk()*448, length=32+dusk()*307;
        ctx.fillStyle=i%3?'rgba(255,213,153,.14)':'rgba(149,61,72,.13)';
        ctx.beginPath();ctx.moveTo(x,y);
        ctx.quadraticCurveTo(x+length*.3,y-dusk()*18,x+length,y-5);
        ctx.quadraticCurveTo(x+length*.25,y+6,x,y);ctx.fill();
      }
      for(let x=0;x<1920;x+=32){
        ctx.fillStyle='rgba(139,84,91,.45)';
        const y=465+dusk()*94 + 92*Math.exp(-((x-sunX)**2)/26000);
        ctx.fillRect(x,y,28+dusk()*38,216);
        ctx.fillStyle='rgba(254,197,129,.32)';
        for(let s=0;s<7;s++)ctx.fillRect(x+dusk()*25,y+6+dusk()*52,4,3);
      }
      // 3. 远方暮霭中隐约矗立的墨田区高精度【东京晴空塔】（八広站真实地理视野呼应！）
      ctx.save();
      ctx.globalAlpha = 0.52;
      drawSkytree(ctx, 1565, 680, 375, false);
      ctx.restore();

      // 4. 远中两层东京下町町屋屋脊群（切妻瓦顶、阳台栏杆、烟囱与渐次亮起的温暖万家灯火）
      const roofRng = createRng(8055);
      // 远层淡暮紫轮廓
      ctx.fillStyle = '#7c484a';
      for (let i = 0; i < 28; i++) {
        const bx = i * 72 - 15;
        const bw = 54 + roofRng() * 38;
        const bh = 68 + roofRng() * 88;
        ctx.fillRect(bx, 684 - bh, bw, bh + 35);
      }
      // 近层墨田下町温暖剪影町屋与亮窗
      for (let i = 0; i < 34; i++) {
        const bx = i * 58 - 10;
        const bw = 44 + roofRng() * 32;
        const bh = 42 + roofRng() * 82;
        const topY = 684 - bh;
        ctx.fillStyle = i % 3 === 0 ? '#4d2a2d' : '#5e3435';
        ctx.fillRect(bx, topY, bw, bh + 42);
        // 传统切妻尖顶屋檐
        if (i % 2 === 0) {
          ctx.beginPath();
          ctx.moveTo(bx - 5, topY);
          ctx.lineTo(bx + bw * 0.5, topY - (14 + roofRng() * 18));
          ctx.lineTo(bx + bw + 5, topY);
          ctx.closePath();
          ctx.fill();
        } else {
          // 屋顶水塔与护栏轮廓
          ctx.fillRect(bx + 6, topY - 8, bw - 12, 8);
        }
        // 黄昏刚刚点亮的温馨居家暖窗
        if (i % 2 === 0 && bh > 52) {
          ctx.fillStyle = 'rgba(255, 224, 152, 0.72)';
          ctx.fillRect(bx + 10, topY + 14, 10, 12);
          if (bw > 56) ctx.fillRect(bx + 28, topY + 14, 10, 12);
        }
      }

      // 5. 横贯夕阳的铁道架空接触网钢门架、瓷瓶绝缘子与优美悬垂电线
      ctx.strokeStyle = 'rgba(64, 36, 34, 0.58)';
      ctx.lineWidth = 2.2;
      for (const wireY of [205, 238, 272]) {
        ctx.beginPath();
        ctx.moveTo(0, wireY);
        ctx.quadraticCurveTo(960, wireY + 34, 1920, wireY - 8);
        ctx.stroke();
      }
      for (const poleX of [158, 1748]) {
        // 镂空桁架接触网立柱
        ctx.fillStyle = '#3f2625';
        ctx.fillRect(poleX, 106, 16, 635);
        ctx.fillRect(poleX - 42, 198, 102, 9);
        ctx.strokeStyle = '#3f2625';
        ctx.lineWidth = 3;
        ctx.beginPath();
        ctx.moveTo(poleX + 16, 260);
        ctx.lineTo(poleX + 54, 206);
        ctx.moveTo(poleX, 260);
        ctx.lineTo(poleX - 36, 206);
        ctx.stroke();
      }

      // 6. 站台上方深褐钢桁架雨棚、暖白长条站台灯与左侧候车玻璃风挡/木长椅
      const canopyGrad = ctx.createLinearGradient(0, 0, 0, 114);
      canopyGrad.addColorStop(0, '#2a1c1d');
      canopyGrad.addColorStop(1, '#48302e');
      ctx.fillStyle = canopyGrad;
      ctx.fillRect(0, 0, 1920, 106);
      ctx.strokeStyle = '#241718';
      ctx.lineWidth = 3;
      for (let x = 0; x < 1920; x += 96) {
        ctx.beginPath();
        ctx.moveTo(x, 38);
        ctx.lineTo(x + 48, 102);
        ctx.lineTo(x + 96, 38);
        ctx.stroke();
      }
      for (const lx of [360, 960, 1560]) {
        const lg = ctx.createRadialGradient(lx, 104, 10, lx, 112, 145);
        lg.addColorStop(0, 'rgba(255, 246, 214, 0.72)');
        lg.addColorStop(1, 'rgba(255, 224, 158, 0)');
        ctx.fillStyle = lg;
        ctx.beginPath();
        ctx.arc(lx, 112, 145, 0, TAU);
        ctx.fill();
        ctx.fillStyle = '#fff8e2';
        ctx.fillRect(lx - 82, 98, 164, 8);
      }

      // 右侧远景站台复古木质候车长椅与防风玻璃挡板
      ctx.fillStyle = 'rgba(255, 226, 178, 0.16)';
      ctx.strokeStyle = '#5c3c36';
      ctx.lineWidth = 4;
      ctx.fillRect(1425, 588, 250, 148);
      ctx.strokeRect(1425, 588, 250, 148);
      ctx.fillStyle = '#6c4234';
      ctx.fillRect(1455, 692, 190, 16);
      ctx.fillStyle = '#3d2522';
      ctx.fillRect(1472, 708, 10, 32);
      ctx.fillRect(1618, 708, 10, 32);

      // 高架站台铁艺安全护栏、地坪拼缝与明黄凹凸盲道警示带
      ctx.strokeStyle = '#4f312e';
      ctx.lineWidth = 4.5;
      ctx.beginPath();
      ctx.moveTo(0, 678);
      ctx.lineTo(1920, 678);
      ctx.moveTo(0, 708);
      ctx.lineTo(1920, 708);
      ctx.stroke();
      for (let p = 0; p < 36; p++) {
        ctx.fillStyle = '#4f312e';
        ctx.fillRect(p * 56, 678, 5, 60);
      }

      const platGrad = ctx.createLinearGradient(0, 735, 0, 1080);
      platGrad.addColorStop(0.0, '#6a4b41');
      platGrad.addColorStop(0.4, '#4c3531');
      platGrad.addColorStop(1.0, '#2c1e1e');
      ctx.fillStyle = platGrad;
      ctx.fillRect(0, 735, 1920, 345);

      // 夕阳余晖洒在站台地砖上的金色暖反光
      const floorSun = ctx.createRadialGradient(390, 765, 24, 520, 860, 640);
      floorSun.addColorStop(0, 'rgba(255, 206, 134, 0.34)');
      floorSun.addColorStop(1, 'rgba(255, 180, 102, 0)');
      ctx.fillStyle = floorSun;
      ctx.fillRect(0, 735, 1280, 345);

      ctx.strokeStyle = 'rgba(32, 20, 20, 0.25)';
      ctx.lineWidth = 1.6;
      for (let tx = 40; tx < 1920; tx += 115) {
        ctx.beginPath();
        ctx.moveTo(tx, 735);
        ctx.lineTo(tx - 52, 1080);
        ctx.stroke();
      }

      for(let y=780;y<1080;y+=68){
        ctx.fillStyle='rgba(28,20,33,.23)';ctx.fillRect(0,y,1920,2);
        ctx.fillStyle='rgba(255,220,155,.15)';ctx.fillRect(0,y+2,1920,1);
      }
      // 站台白漆前沿与细密黄色凸点盲道带
      ctx.fillStyle = '#ebd2ae';
      ctx.fillRect(0, 735, 1920, 14);
      ctx.fillStyle = '#eab844';
      ctx.fillRect(0, 810, 1920, 15);
      ctx.fillStyle = 'rgba(164, 118, 22, 0.48)';
      for (let dx = 12; dx < 1920; dx += 20) {
        ctx.fillRect(dx, 813, 8, 9);
      }
    },
  });

  // 2. 四联鎏金水彩绘本屏风《四季风物长卷》（秋枫、冬雪青松、春樱吹雪、夏荷翠竹，离屏一次预烘焙）
  const seasonsCollage = bakeAtelierLayer({
    seed: 20250505,
    paper: {
      baseColor: '#f8f3e9',
      tintColor: '#e9e4d7',
      mode: 'watercolor',
      grainStrength: 0.85,
      vignette: 0.16,
    },
    drawBrush: (b) => {
      b.noStroke();
      // 四联柔和水彩底色湿画晕染（先设 fill 再设 fillBleed）
      b.fill('#e3905a', 82);
      b.fillBleed(0.4);
      b.fillTexture(0.48, 0.3);
      b.rect(58, 92, 424, 896);
      b.fill('#92b8dc', 80);
      b.fillBleed(0.4);
      b.rect(518, 92, 424, 896);
      b.fill('#f5bacb', 82);
      b.fillBleed(0.4);
      b.rect(978, 92, 424, 896);
      b.fill('#7ec088', 88);
      b.fillBleed(0.4);
      b.rect(1438, 92, 424, 896);
    },
    over2D: (ctx) => {
      const panels = [
        { x: 58, top: '#f7d8b5', bot: '#d97648' },
        { x: 518, top: '#dcebf7', bot: '#7fa8cf' },
        { x: 978, top: '#fdebf0', bot: '#eba4ba' },
        { x: 1438, top: '#e2f4df', bot: '#68a670' },
      ];

      // 绘制每一幅季节画屏内部精细山水与植物风物
      panels.forEach((p, idx) => {
        ctx.save();
        ctx.beginPath();
        ctx.roundRect(p.x, 92, 424, 896, 10);
        ctx.clip();

        // 柔和天际层次渐变
        const g = ctx.createLinearGradient(p.x, 92, p.x, 988);
        g.addColorStop(0.0, p.top);
        g.addColorStop(0.65, 'rgba(255, 252, 245, 0.14)');
        g.addColorStop(1.0, p.bot);
        ctx.fillStyle = g;
        ctx.fillRect(p.x, 92, 424, 896);

        if (idx === 0) {
          // 【秋 · 枫红银杏古刹远山】
          ctx.fillStyle = 'rgba(156, 68, 42, 0.36)';
          ctx.beginPath();
          ctx.moveTo(p.x, 820);
          ctx.quadraticCurveTo(p.x + 170, 680, p.x + 424, 775);
          ctx.lineTo(p.x + 424, 988);
          ctx.lineTo(p.x, 988);
          ctx.closePath();
          ctx.fill();
          // 远山暖红小宝塔剪影
          ctx.fillStyle = 'rgba(138, 46, 30, 0.65)';
          for (let t = 0; t < 3; t++) {
            const ty = 716 - t * 18;
            const tw = 38 - t * 6;
            ctx.fillRect(p.x + 306 - tw * 0.32, ty, tw * 0.64, 14);
            ctx.beginPath();
            ctx.moveTo(p.x + 306 - tw * 0.65, ty + 2);
            ctx.lineTo(p.x + 306, ty - 8);
            ctx.lineTo(p.x + 306 + tw * 0.65, ty + 2);
            ctx.closePath();
            ctx.fill();
          }
          // 苍劲枫枝与满树缤纷五裂红枫叶 + 金黄银杏叶
          ctx.strokeStyle = '#5c3224';
          ctx.lineWidth = 6.5;
          ctx.beginPath();
          ctx.moveTo(p.x - 10, 290);
          ctx.quadraticCurveTo(p.x + 150, 275, p.x + 318, 205);
          ctx.moveTo(p.x + 115, 276);
          ctx.quadraticCurveTo(p.x + 210, 320, p.x + 295, 345);
          ctx.stroke();
          const leafCoords = [
            [82, 265, 24, -0.4, '#c83e2b'], [142, 232, 28, 0.2, '#e25c36'], [212, 246, 25, -0.2, '#f0a63a'],
            [274, 210, 26, 0.4, '#c43628'], [326, 198, 22, -0.3, '#e87c38'], [178, 305, 24, 0.5, '#d6482e'],
            [248, 326, 26, -0.5, '#f2b844'], [304, 342, 20, 0.3, '#c83e2b'], [104, 314, 20, 0.1, '#ea8c3c'],
          ];
          for (const [lx, ly, sz, rot, col] of leafCoords) {
            drawMapleLeaf(ctx, p.x + lx, ly, sz, rot, col);
          }
        } else if (idx === 1) {
          // 【冬 · 瑞雪青松暖灯山舍】
          // 皑皑白雪山丘
          ctx.fillStyle = 'rgba(246, 250, 255, 0.85)';
          ctx.beginPath();
          ctx.moveTo(p.x, 815);
          ctx.quadraticCurveTo(p.x + 210, 725, p.x + 424, 805);
          ctx.lineTo(p.x + 424, 988);
          ctx.lineTo(p.x, 988);
          ctx.closePath();
          ctx.fill();
          // 雪丘上亮着暖橙窗灯的冬日小木屋
          ctx.fillStyle = '#485b73';
          ctx.fillRect(p.x + 148, 742, 68, 42);
          ctx.fillStyle = '#ffffff';
          ctx.beginPath();
          ctx.moveTo(p.x + 136, 744);
          ctx.lineTo(p.x + 182, 712);
          ctx.lineTo(p.x + 228, 744);
          ctx.closePath();
          ctx.fill();
          ctx.fillStyle = '#ffe08a';
          ctx.fillRect(p.x + 164, 756, 14, 14);
          ctx.fillRect(p.x + 188, 756, 14, 14);

          // 远方淡蓝雪岭轮廓 + 右上伸出的苍劲写意雪松针簇
          ctx.fillStyle = 'rgba(148, 178, 212, 0.38)';
          ctx.beginPath();
          ctx.moveTo(p.x, 790);
          ctx.lineTo(p.x + 125, 650);
          ctx.lineTo(p.x + 265, 735);
          ctx.lineTo(p.x + 365, 668);
          ctx.lineTo(p.x + 424, 760);
          ctx.lineTo(p.x + 424, 830);
          ctx.lineTo(p.x, 830);
          ctx.closePath();
          ctx.fill();

          ctx.strokeStyle = '#384b5e';
          ctx.lineWidth = 6.5;
          ctx.lineCap = 'round';
          ctx.beginPath();
          ctx.moveTo(p.x + 434, 298);
          ctx.quadraticCurveTo(p.x + 285, 272, p.x + 110, 216);
          ctx.moveTo(p.x + 315, 278);
          ctx.quadraticCurveTo(p.x + 245, 316, p.x + 178, 326);
          ctx.stroke();

          // 精致松针扇叶簇 + 柔和积雪轻覆枝头（自然写意，绝非扁椭圆饼）
          const pineClusters = [[352, 268, 1.05], [262, 248, 1.15], [168, 224, 0.96], [225, 314, 0.9]];
          for (const [cx, cy, sc] of pineClusters) {
            ctx.strokeStyle = '#2d5752';
            ctx.lineWidth = 2.6;
            for (let n = -5; n <= 5; n++) {
              const a = -Math.PI * 0.5 + n * 0.24;
              ctx.beginPath();
              ctx.moveTo(p.x + cx, cy + 8);
              ctx.lineTo(p.x + cx + Math.cos(a) * 38 * sc, cy + 8 + Math.sin(a) * 28 * sc);
              ctx.stroke();
            }
            // 柔软蓬松积雪顶层（多小圆叠合出自然雪堆弧线）
            ctx.fillStyle = '#fcfdff';
            for (const [ox, oy, r] of [[-18, -6, 13], [0, -11, 16], [19, -5, 12]]) {
              ctx.beginPath();
              ctx.arc(p.x + cx + ox * sc, cy + oy * sc, r * sc, 0, TAU);
              ctx.fill();
            }
          }
          // 空中晶莹雪花点点
          ctx.fillStyle = 'rgba(255, 255, 255, 0.86)';
          for (let s = 0; s < 18; s++) {
            ctx.beginPath();
            ctx.arc(p.x + 42 + ((s * 67) % 350), 160 + ((s * 83) % 520), 2.5 + (s % 3), 0, TAU);
            ctx.fill();
          }
        } else if (idx === 2) {
          // 【春 · 烂漫樱吹雪与春水石桥】
          ctx.fillStyle = 'rgba(232, 166, 188, 0.34)';
          ctx.beginPath();
          ctx.moveTo(p.x, 810);
          ctx.quadraticCurveTo(p.x + 212, 745, p.x + 424, 800);
          ctx.lineTo(p.x + 424, 988);
          ctx.lineTo(p.x, 988);
          ctx.closePath();
          ctx.fill();

          // 优雅蜿蜒的樱花老枝与繁茂五瓣樱花簇
          ctx.strokeStyle = '#633c42';
          ctx.lineWidth = 6.5;
          ctx.beginPath();
          ctx.moveTo(p.x - 10, 245);
          ctx.quadraticCurveTo(p.x + 175, 286, p.x + 355, 198);
          ctx.moveTo(p.x + 125, 265);
          ctx.quadraticCurveTo(p.x + 205, 326, p.x + 286, 338);
          ctx.stroke();

          const blossoms = [
            [68, 248, 22], [116, 232, 26], [164, 268, 24], [218, 242, 28],
            [274, 224, 25], [326, 206, 22], [182, 310, 22], [238, 326, 25], [286, 336, 19],
          ];
          blossoms.forEach(([bx, by, br], k) => {
            drawSakuraFlower(ctx, p.x + bx, by, br, k * 0.5, k % 2 === 0 ? '#fff2f6' : '#ffd2e0', '#e882a2');
          });
        } else {
          // 【夏 · 江南翠竹与晴荷清露】
          // 下方碧玉荷塘与撑开的夏荷粉花
          ctx.fillStyle = 'rgba(92, 152, 128, 0.42)';
          ctx.fillRect(p.x, 765, 424, 225);
          for (const [lx, ly, lr] of [[112, 835, 52], [238, 868, 62], [336, 822, 46]]) {
            ctx.fillStyle = '#488a58';
            ctx.beginPath();
            ctx.ellipse(p.x + lx, ly, lr, lr * 0.42, 0, 0.2, TAU - 0.15);
            ctx.lineTo(p.x + lx, ly);
            ctx.closePath();
            ctx.fill();
          }
          // 一朵含露夏荷粉莲
          ctx.fillStyle = '#fff0f4';
          ctx.beginPath();
          ctx.ellipse(p.x + 225, 816, 16, 24, -0.35, 0, TAU);
          ctx.ellipse(p.x + 250, 816, 16, 24, 0.35, 0, TAU);
          ctx.fill();
          ctx.fillStyle = '#f29eb4';
          ctx.beginPath();
          ctx.ellipse(p.x + 238, 812, 14, 26, 0, 0, TAU);
          ctx.fill();

          // 挺拔青翠江南修竹与层叠竹叶
          for (const [bx, lean] of [[292, -14], [346, 8], [386, -6]]) {
            ctx.strokeStyle = '#3b744a';
            ctx.lineWidth = 8;
            ctx.beginPath();
            ctx.moveTo(p.x + bx, 790);
            ctx.lineTo(p.x + bx + lean, 125);
            ctx.stroke();
            // 竹节白环
            ctx.strokeStyle = '#cde6c4';
            ctx.lineWidth = 2;
            for (let n = 1; n <= 5; n++) {
              const u = n / 6;
              const nx = p.x + bx + lean * u;
              const ny = lerp(790, 125, u);
              ctx.beginPath();
              ctx.moveTo(nx - 5, ny);
              ctx.lineTo(nx + 5, ny);
              ctx.stroke();
            }
          }
          // 舒展翠竹尖叶簇（错落自然散开于三竿修竹之侧）
          const sprays = [
            [284, 210, -1], [278, 325, -1], [344, 188, 1], [348, 286, -1], [384, 248, -1], [386, 368, -1],
          ];
          for (const [sx, sy, dir] of sprays) {
            for (let lf = 0; lf < 4; lf++) {
              const ang = (dir < 0 ? Math.PI : 0) + (lf - 1.5) * 0.34 * dir + 0.3 * dir;
              ctx.save();
              ctx.translate(p.x + sx, sy);
              ctx.rotate(ang);
              ctx.fillStyle = lf % 2 === 0 ? '#3f8250' : '#589c62';
              ctx.beginPath();
              ctx.moveTo(0, 0);
              ctx.quadraticCurveTo(22, -7, 46, 0);
              ctx.quadraticCurveTo(22, 7, 0, 0);
              ctx.closePath();
              ctx.fill();
              ctx.restore();
            }
          }
        }

        ctx.restore();

        // 典雅双线描金屏风画框
        ctx.strokeStyle = 'rgba(176, 142, 86, 0.62)';
        ctx.lineWidth = 3;
        ctx.beginPath();
        ctx.roundRect(p.x, 92, 424, 896, 10);
        ctx.stroke();
        ctx.strokeStyle = 'rgba(116, 96, 72, 0.25)';
        ctx.lineWidth = 1.2;
        ctx.beginPath();
        ctx.roundRect(p.x + 8, 100, 408, 880, 6);
        ctx.stroke();
      });
    },
  });

  return {
    yahiroSunsetBg,
    seasonsCollage,
  };
}

/** 绘制辣条精致圆形水彩头像徽章（用于漂浮对话气泡左侧，一眼认出是辣条对十五发来邀约） */
function drawLatiaoAvatarBadge(ctx, cx, cy, r) {
  ctx.save();
  // 柔和投影
  ctx.fillStyle = 'rgba(42, 30, 22, 0.22)';
  ctx.beginPath();
  ctx.arc(cx + 3, cy + 6, r + 2, 0, TAU);
  ctx.fill();

  // 奶白底圆与内裁剪
  ctx.save();
  ctx.beginPath();
  ctx.arc(cx, cy, r, 0, TAU);
  ctx.clip();

  const bg = ctx.createRadialGradient(cx - r * 0.2, cy - r * 0.3, 4, cx, cy, r);
  bg.addColorStop(0, '#fff7ed');
  bg.addColorStop(1, '#f4dfc8');
  ctx.fillStyle = bg;
  ctx.fillRect(cx - r, cy - r, r * 2, r * 2);

  // 深栗棕色自然微卷长发后层
  ctx.fillStyle = '#533529';
  ctx.beginPath();
  ctx.ellipse(cx, cy + 4, r * 0.64, r * 0.72, 0, 0, TAU);
  ctx.fill();
  ctx.beginPath();
  ctx.ellipse(cx - r * 0.36, cy + r * 0.36, r * 0.26, r * 0.42, 0.16, 0, TAU);
  ctx.ellipse(cx + r * 0.36, cy + r * 0.36, r * 0.26, r * 0.42, -0.16, 0, TAU);
  ctx.fill();

  // 肩颈与复古黑裙领口
  ctx.fillStyle = '#fde6d6';
  ctx.fillRect(cx - 7, cy + r * 0.36, 14, r * 0.24);
  ctx.fillStyle = '#2c2930';
  ctx.beginPath();
  ctx.ellipse(cx, cy + r * 0.88, r * 0.56, r * 0.42, 0, 0, TAU);
  ctx.fill();
  ctx.fillStyle = '#fde6d6';
  ctx.beginPath();
  ctx.ellipse(cx, cy + r * 0.58, r * 0.18, r * 0.12, 0, 0, Math.PI);
  ctx.fill();

  // 清透鹅蛋脸
  ctx.fillStyle = '#ffeae0';
  ctx.beginPath();
  ctx.ellipse(cx, cy + 1, r * 0.42, r * 0.48, 0, 0, TAU);
  ctx.fill();

  // 轻盈八字刘海与柔和偏分前发
  ctx.fillStyle = '#5e3c2e';
  ctx.beginPath();
  ctx.arc(cx, cy - r * 0.08, r * 0.45, Math.PI * 1.02, Math.PI * 1.98);
  ctx.quadraticCurveTo(cx + r * 0.14, cy - r * 0.16, cx + r * 0.02, cy - r * 0.24);
  ctx.quadraticCurveTo(cx - r * 0.14, cy - r * 0.14, cx - r * 0.44, cy - r * 0.05);
  ctx.closePath();
  ctx.fill();

  // 眉眼微弯、腮红与明媚浅笑
  ctx.strokeStyle = '#3f2820';
  ctx.lineWidth = 2.2;
  ctx.lineCap = 'round';
  for (const sgn of [-1, 1]) {
    ctx.beginPath();
    ctx.arc(cx + sgn * r * 0.16, cy + r * 0.05, r * 0.075, Math.PI * 1.15, Math.PI * 1.85);
    ctx.stroke();
  }
  ctx.fillStyle = 'rgba(242, 142, 148, 0.36)';
  ctx.beginPath();
  ctx.ellipse(cx - r * 0.22, cy + r * 0.14, r * 0.08, r * 0.045, 0, 0, TAU);
  ctx.ellipse(cx + r * 0.22, cy + r * 0.14, r * 0.08, r * 0.045, 0, 0, TAU);
  ctx.fill();
  ctx.strokeStyle = '#c86868';
  ctx.lineWidth = 2;
  ctx.beginPath();
  ctx.arc(cx, cy + r * 0.16, r * 0.11, Math.PI * 0.16, Math.PI * 0.84);
  ctx.stroke();
  ctx.restore();

  // 暖金双环外框
  ctx.strokeStyle = '#fcf8f0';
  ctx.lineWidth = 4.2;
  ctx.beginPath();
  ctx.arc(cx, cy, r, 0, TAU);
  ctx.stroke();
  ctx.strokeStyle = '#d8a46c';
  ctx.lineWidth = 2.2;
  ctx.beginPath();
  ctx.arc(cx, cy, r + 2.5, 0, TAU);
  ctx.stroke();
  ctx.restore();
}

/** 绘制从气泡角轻盈起飞的手绘金边纸飞机与虚线航迹（引向杭州盛夏） */
function drawPaperAirplaneFlight(ctx, startX, startY, u, alpha) {
  if (u <= 0.01 || alpha <= 0.01) return;
  ctx.save();
  ctx.globalAlpha = alpha;

  const p0x = startX;
  const p0y = startY;
  const cpx = startX + 165;
  const cpy = startY - 40;
  const p1x = startX + 340;
  const p1y = startY - 195;

  // 渐显虚线航迹
  const steps = Math.max(2, Math.floor(u * 26));
  ctx.strokeStyle = 'rgba(255, 246, 218, 0.86)';
  ctx.lineWidth = 2.4;
  ctx.setLineDash([7, 8]);
  ctx.beginPath();
  for (let i = 0; i <= steps; i++) {
    const k = (i / 26);
    const qx = (1 - k) * (1 - k) * p0x + 2 * (1 - k) * k * cpx + k * k * p1x;
    const qy = (1 - k) * (1 - k) * p0y + 2 * (1 - k) * k * cpy + k * k * p1y;
    if (i === 0) ctx.moveTo(qx, qy);
    else ctx.lineTo(qx, qy);
  }
  ctx.stroke();
  ctx.setLineDash([]);

  // 纸飞机当前位置与切线航向
  const curX = (1 - u) * (1 - u) * p0x + 2 * (1 - u) * u * cpx + u * u * p1x;
  const curY = (1 - u) * (1 - u) * p0y + 2 * (1 - u) * u * cpy + u * u * p1y;
  const dx = 2 * (1 - u) * (cpx - p0x) + 2 * u * (p1x - cpx);
  const dy = 2 * (1 - u) * (cpy - p0y) + 2 * u * (p1y - cpy);
  const ang = Math.atan2(dy, dx);

  ctx.translate(curX, curY);
  ctx.rotate(ang);
  ctx.fillStyle = '#fffaf0';
  ctx.strokeStyle = '#c8924e';
  ctx.lineWidth = 1.8;
  ctx.beginPath();
  ctx.moveTo(22, 0);
  ctx.lineTo(-16, -13);
  ctx.lineTo(-9, 0);
  ctx.lineTo(-16, 13);
  ctx.closePath();
  ctx.fill();
  ctx.stroke();
  ctx.beginPath();
  ctx.moveTo(22, 0);
  ctx.lineTo(-9, 0);
  ctx.stroke();
  ctx.restore();
}

/** 飞速翻页的桌案古铜线圈台历画框 + 辣条漂浮水彩对话气泡邀约（无手机框，呼应开场又独具诗意） */
function drawSeasonsFlipCalendar(ctx, localBar, t, sub) {
  const calIn = smoothstep(2.02, 2.38, localBar);
  const calOut = 1 - smoothstep(3.66, 3.99, localBar);
  const alpha = calIn * calOut;

  // 四季代表性飘落风物（枫叶、雪晶、樱瓣、夏叶）
  const rng = createRng(202508);
  const leafPalette = ['#d84a2a', '#ffffff', '#fbd0de', '#64b26a'];
  ctx.save();
  for (let i = 0; i < 56; i++) {
    const quadrant = i % 4;
    const bx = 70 + quadrant * 460 + rng() * 390;
    const by = (rng() * 1080 + t * (95 + rng() * 85)) % 1080;
    const sway = Math.sin(t * 2.8 + i) * 28;
    ctx.save();
    ctx.translate(bx + sway, by);
    ctx.rotate(t * 1.4 + i);
    ctx.fillStyle = leafPalette[quadrant];
    ctx.globalAlpha = 0.84;
    if (quadrant === 1) {
      ctx.beginPath();
      ctx.arc(0, 0, 4.8, 0, TAU);
      ctx.fill();
    } else if (quadrant === 0) {
      drawMapleLeaf(ctx, 0, 0, 10, 0, leafPalette[0]);
    } else {
      ctx.beginPath();
      ctx.ellipse(0, 0, 9.5, 4.8, 0, 0, TAU);
      ctx.fill();
    }
    ctx.restore();
  }
  ctx.restore();

  if (alpha <= 0.01) return;

  // === 1. 上半居中：雅致古铜线圈翻页台历（翻转后定格于“一年后……”） ===
  ctx.save();
  ctx.globalAlpha = alpha;
  const cw = 460;
  const ch = 204;
  const cx = (1920 - cw) / 2;
  const cy = 248;

  ctx.fillStyle = 'rgba(42, 34, 28, 0.22)';
  ctx.beginPath();
  ctx.roundRect(cx + 8, cy + 12, cw, ch, 18);
  ctx.fill();

  ctx.fillStyle = '#fcf8f0';
  ctx.strokeStyle = 'rgba(136, 112, 84, 0.42)';
  ctx.lineWidth = 2.4;
  ctx.beginPath();
  ctx.roundRect(cx, cy, cw, ch, 16);
  ctx.fill();
  ctx.stroke();

  // 顶部圆角古铜装订横栏
  ctx.fillStyle = '#d4a66a';
  ctx.beginPath();
  ctx.roundRect(cx, cy, cw, 32, [16, 16, 0, 0]);
  ctx.fill();

  // 前半段快速翻页，在气泡出现后轻柔停稳，避免分散对邀约台词的注意力
  const flipDamp = 1 - smoothstep(2.55, 2.86, localBar);
  const flipPhase = (localBar * 4.2) % 1;
  const flipH = ch * 0.44 * Math.sin(flipPhase * Math.PI) * flipDamp;
  if (flipH > 4) {
    ctx.save();
    const pageGrad = ctx.createLinearGradient(cx, cy + 32 - flipH, cx, cy + 32);
    pageGrad.addColorStop(0, '#f3e9d6');
    pageGrad.addColorStop(1, '#fcf8f0');
    ctx.fillStyle = pageGrad;
    ctx.strokeStyle = 'rgba(136, 112, 84, 0.45)';
    ctx.lineWidth = 1.6;
    ctx.beginPath();
    ctx.moveTo(cx + 12, cy + 32);
    ctx.lineTo(cx + cw - 12, cy + 32);
    ctx.lineTo(cx + cw - 22, cy + 32 - flipH);
    ctx.lineTo(cx + 22, cy + 32 - flipH);
    ctx.closePath();
    ctx.fill();
    ctx.stroke();
    ctx.restore();
  }

  // 古铜装订双线圈环
  for (let ring = 0; ring < 8; ring++) {
    const rx = cx + 48 + ring * 52;
    ctx.strokeStyle = '#5c4736';
    ctx.lineWidth = 4;
    ctx.beginPath();
    ctx.arc(rx, cy + 6, 10, Math.PI * 0.85, Math.PI * 2.15);
    ctx.stroke();
  }

  drawCenteredCaption(ctx, sub.captions.oneYearLater, {
    x: 960,
    y: cy + 124,
    size: 42,
    color: '#382f28',
    alpha,
    shadow: false,
  });
  ctx.restore();

  // === 2. 下半居中：无手机框的漂浮水彩对话邀约（辣条头像 + 正在输入动效 -> 柔光对话气泡弹出） ===
  const chatIn = smootherstep(2.40, 2.66, localBar);
  const chatAlpha = chatIn * calOut;
  if (chatAlpha <= 0.01) return;

  const msgExpand = smootherstep(2.72, 2.94, localBar);
  const msgTextAlpha = smootherstep(2.82, 3.00, localBar) * calOut;
  const floatY = (1 - chatIn) * 26 + Math.sin(t * 2.2) * 3.5;

  ctx.save();
  ctx.globalAlpha = chatAlpha;

  // 背后柔和奶白柔焦底晕（提升漂浮对话气泡与四季水彩屏风的对比度）
  const rowCenterY = 626 + floatY;
  const glow = ctx.createRadialGradient(960, rowCenterY, 40, 960, rowCenterY, 480);
  glow.addColorStop(0.0, 'rgba(255, 250, 240, 0.56)');
  glow.addColorStop(0.62, 'rgba(255, 246, 232, 0.24)');
  glow.addColorStop(1.0, 'rgba(255, 246, 232, 0)');
  ctx.fillStyle = glow;
  ctx.beginPath();
  ctx.ellipse(960, rowCenterY, 480, 145, 0, 0, TAU);
  ctx.fill();

  // 气泡平滑展开宽度（从“正在输入”小胶囊 -> 完整邀约气泡）
  const bubbleW = lerp(152, 650, msgExpand);
  const bubbleH = lerp(82, 106, msgExpand);
  const avatarR = 46;
  const gap = 26;
  const totalW = avatarR * 2 + gap + bubbleW;
  const startX = 960 - totalW * 0.5;
  const avatarX = startX + avatarR;
  const avatarY = rowCenterY + 6;
  const bx = startX + avatarR * 2 + gap;
  const by = rowCenterY - bubbleH * 0.5 + 8;

  // 左侧辣条圆形水彩头像徽章
  drawLatiaoAvatarBadge(ctx, avatarX, avatarY, avatarR);

  // 气泡左上角清雅发信人昵称（暖深咖色配微透羊皮纸衬底，在雪色屏风上同样清透易读，100% 源自 subtitles.js）
  ctx.save();
  ctx.font = '600 22px "Noto Serif SC", "Songti SC", serif';
  ctx.textAlign = 'left';
  ctx.textBaseline = 'bottom';
  ctx.fillStyle = '#5c4432';
  ctx.shadowColor = 'rgba(255, 252, 246, 0.92)';
  ctx.shadowBlur = 8;
  ctx.fillText(sub.couple.girlfriendName, bx + 12, by - 10);
  ctx.restore();

  // 对话气泡柔和投影 + 奶白磨砂质感圆角卡 + 左侧指向辣条的对话尖尾
  ctx.save();
  ctx.shadowColor = 'rgba(46, 34, 24, 0.24)';
  ctx.shadowBlur = 24;
  ctx.shadowOffsetY = 10;
  ctx.fillStyle = 'rgba(255, 252, 246, 0.96)';
  ctx.beginPath();
  ctx.roundRect(bx, by, bubbleW, bubbleH, [24, 24, 24, 8]);
  ctx.fill();
  ctx.restore();

  // 左侧小对话尖尾
  ctx.fillStyle = 'rgba(255, 252, 246, 0.96)';
  ctx.beginPath();
  ctx.moveTo(bx + 2, by + bubbleH * 0.44);
  ctx.lineTo(bx - 16, by + bubbleH * 0.55);
  ctx.lineTo(bx + 2, by + bubbleH * 0.66);
  ctx.closePath();
  ctx.fill();

  // 气泡温暖香槟金描边
  ctx.strokeStyle = 'rgba(216, 168, 108, 0.68)';
  ctx.lineWidth = 2.4;
  ctx.beginPath();
  ctx.roundRect(bx, by, bubbleW, bubbleH, [24, 24, 24, 8]);
  ctx.stroke();

  // Phase A：短促灵动的“正在输入…”跳动三圆点（localBar 2.40..2.80）
  const dotsAlpha = (1 - smoothstep(2.70, 2.84, localBar)) * chatAlpha;
  if (dotsAlpha > 0.01) {
    ctx.save();
    ctx.globalAlpha = dotsAlpha;
    for (let d = 0; d < 3; d++) {
      const bounce = Math.sin(t * 9.5 - d * 1.1) * 5;
      ctx.fillStyle = '#c48d52';
      ctx.beginPath();
      ctx.arc(bx + bubbleW * 0.5 + (d - 1) * 24, by + bubbleH * 0.5 + bounce, 6.2, 0, TAU);
      ctx.fill();
    }
    ctx.restore();
  }

  // Phase B：清晰温暖的邀约对话文字（“你来杭州，我请你吃西湖醋鱼！”）
  if (msgTextAlpha > 0.01) {
    ctx.save();
    ctx.globalAlpha = msgTextAlpha;
    ctx.font = '600 36px "Noto Serif SC", "Songti SC", serif';
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.fillStyle = '#362a20';
    ctx.fillText(sub.captions.hangzhouInvite, bx + bubbleW * 0.5, by + bubbleH * 0.52);
    ctx.restore();

    // 气泡弹出瞬间右上角绽放手绘暖金星芒（细腻呼应序幕东京邀约的心动火花）
    const sparkU = smoothstep(2.84, 3.32, localBar);
    const sparkFade = 1 - smoothstep(3.38, 3.85, localBar);
    if (sparkU > 0.01 && sparkFade > 0.01) {
      ctx.save();
      ctx.globalAlpha = sparkU * sparkFade * calOut;
      const sx = bx + bubbleW + 8;
      const sy = by - 4;
      for (const [ox, oy, sr] of [[0, 0, 12], [24, -18, 7.5], [-16, -24, 6.5]]) {
        const px = sx + ox * sparkU;
        const py = sy + oy * sparkU;
        ctx.fillStyle = '#f4c45c';
        ctx.beginPath();
        ctx.moveTo(px, py - sr);
        ctx.quadraticCurveTo(px + sr * 0.18, py - sr * 0.18, px + sr, py);
        ctx.quadraticCurveTo(px + sr * 0.18, py + sr * 0.18, px, py + sr);
        ctx.quadraticCurveTo(px - sr * 0.18, py + sr * 0.18, px - sr, py);
        ctx.quadraticCurveTo(px - sr * 0.18, py - sr * 0.18, px, py - sr);
        ctx.closePath();
        ctx.fill();
      }
      ctx.restore();
    }

    // 气泡右端起飞的手绘金边纸飞机，顺着夏荷青绿屏风滑向杭州重逢
    const planeU = smootherstep(3.08, 3.96, localBar);
    drawPaperAirplaneFlight(ctx, bx + bubbleW + 6, by + bubbleH * 0.42, planeU, calOut);
  }

  ctx.restore();
}

/** 从右向左疾驰横扫全屏的精细不锈钢压纹红蓝双带通勤电车（含车顶受电弓、拉环与暖灯车厢） */
function drawSweepingCommuterTrain(ctx, trainLeft) {
  const trainW = 1120;
  const trainY = 172;
  const trainH = 626;

  ctx.save();
  const bodyGrad = ctx.createLinearGradient(0, trainY, 0, trainY + trainH);
  bodyGrad.addColorStop(0.0, '#c0c9d4');
  bodyGrad.addColorStop(0.24, '#f8fafc');
  bodyGrad.addColorStop(0.5, '#dde4ec');
  bodyGrad.addColorStop(0.84, '#b0bac6');
  bodyGrad.addColorStop(1.0, '#7c8796');
  ctx.fillStyle = bodyGrad;
  ctx.beginPath();
  ctx.moveTo(trainLeft + 28, trainY);
  ctx.lineTo(trainLeft + trainW, trainY);
  ctx.lineTo(trainLeft + trainW, trainY + trainH);
  ctx.lineTo(trainLeft + 10, trainY + trainH);
  ctx.quadraticCurveTo(trainLeft - 18, trainY + trainH * 0.65, trainLeft + 28, trainY);
  ctx.closePath();
  ctx.fill();
  ctx.strokeStyle = '#55606e';
  ctx.lineWidth = 3;
  ctx.stroke();

  // 不锈钢车身细密水平压纹筋线
  ctx.strokeStyle = 'rgba(110, 122, 138, 0.25)';
  ctx.lineWidth = 1.5;
  for (let ry = trainY + 392; ry < trainY + trainH - 40; ry += 14) {
    ctx.beginPath();
    ctx.moveTo(trainLeft + 16, ry);
    ctx.lineTo(trainLeft + trainW, ry);
    ctx.stroke();
  }

  // 车顶空调设备箱
  ctx.fillStyle = '#a4aeb9';
  ctx.beginPath();
  ctx.roundRect(trainLeft + 520, trainY - 26, 260, 28, 8);
  ctx.fill();

  // 驾驶室斜角风挡、无字发光方向幕与暖白前照灯
  ctx.fillStyle = '#253142';
  ctx.beginPath();
  ctx.roundRect(trainLeft + 18, trainY + 72, 68, 186, 14);
  ctx.fill();
  ctx.fillStyle = '#ffaa3b';
  ctx.fillRect(trainLeft + 28, trainY + 86, 48, 18);
  ctx.fillStyle = '#fff6cc';
  ctx.shadowColor = '#ffe48f';
  ctx.shadowBlur = 20;
  ctx.beginPath();
  ctx.arc(trainLeft + 20, trainY + 455, 12, 0, TAU);
  ctx.fill();
  ctx.shadowBlur = 0;

  // 经典东京私铁深红 + 群青双色腰带（0 商标文字）
  ctx.fillStyle = '#c43e34';
  ctx.fillRect(trainLeft + 4, trainY + 322, trainW - 4, 28);
  ctx.fillStyle = '#1f4d94';
  ctx.fillRect(trainLeft + 4, trainY + 356, trainW - 4, 18);

  // 车顶菱形受电弓
  ctx.strokeStyle = '#343c46';
  ctx.lineWidth = 4.2;
  ctx.beginPath();
  ctx.moveTo(trainLeft + 260, trainY);
  ctx.lineTo(trainLeft + 305, trainY - 46);
  ctx.lineTo(trainLeft + 275, trainY - 82);
  ctx.lineTo(trainLeft + 345, trainY - 82);
  ctx.lineTo(trainLeft + 315, trainY - 46);
  ctx.lineTo(trainLeft + 360, trainY);
  ctx.stroke();

  // 暖黄灯光车窗与车厢内吊环剪影
  for (let w = 0; w < 4; w++) {
    const wx = trainLeft + 128 + w * 224;
    const winGrad = ctx.createLinearGradient(wx, trainY + 84, wx, trainY + 284);
    winGrad.addColorStop(0, 'rgba(255, 246, 212, 0.94)');
    winGrad.addColorStop(1, 'rgba(252, 198, 128, 0.88)');
    ctx.fillStyle = winGrad;
    ctx.beginPath();
    ctx.roundRect(wx, trainY + 84, 174, 198, 16);
    ctx.fill();
    // 窗内隐约可见一排日式通勤吊环剪影
    ctx.strokeStyle = 'rgba(130, 96, 62, 0.42)';
    ctx.lineWidth = 2;
    for (let h = 0; h < 4; h++) {
      const hx = wx + 28 + h * 38;
      ctx.beginPath();
      ctx.moveTo(hx, trainY + 84);
      ctx.lineTo(hx, trainY + 128);
      ctx.stroke();
      ctx.beginPath();
      ctx.arc(hx, trainY + 138, 8, 0, TAU);
      ctx.stroke();
    }
    ctx.strokeStyle = '#454e5a';
    ctx.lineWidth = 5;
    ctx.beginPath();
    ctx.roundRect(wx, trainY + 84, 174, 198, 16);
    ctx.stroke();
  }

  // 高速水平运动残影风痕
  ctx.strokeStyle = 'rgba(255, 244, 224, 0.56)';
  ctx.lineWidth = 3;
  for (let l = 0; l < 6; l++) {
    const ly = trainY + 60 + l * 96;
    ctx.beginPath();
    ctx.moveTo(trainLeft + trainW - 80, ly);
    ctx.lineTo(trainLeft + trainW + 195 + (l % 3) * 65, ly);
    ctx.stroke();
  }
  ctx.restore();
}

export function renderAt(ctx, clock, layers, sub) {
  const { localBar, spanBars, t } = clock;

  const wipeU = smootherstep(1.78, 2.62, localBar);
  const splitX = lerp(1920, -320, wipeU);

  // 右侧（电车掠过后展现的四季风物屏风长卷与翻页台历）
  if (wipeU > 0.001) {
    ctx.save();
    ctx.beginPath();
    ctx.rect(Math.max(0, splitX), 0, 1920, 1080);
    ctx.clip();
    ctx.drawImage(layers.seasonsCollage, 0, 0);
    drawSeasonsFlipCalendar(ctx, localBar, t, sub);
    ctx.restore();
  }

  // 左侧（八広黄昏高架站台挥别）
  if (splitX > -60) {
    ctx.save();
    ctx.beginPath();
    ctx.rect(0, 0, clamp(splitX + 160, 0, 1920), 1080);
    ctx.clip();
    ctx.drawImage(layers.yahiroSunsetBg, 0, 0);

    // 【显性交通节点】八広（やひろ / YAHIRO）下町私铁站牌
    drawTransitSignboard(ctx, {
      variant: 'private-rail',
      x: 960,
      y: 432,
      scale: 1.18,
      primaryText: sub.signage.yahiroKanji,
      kanaText: sub.signage.yahiroKana,
      subText: sub.signage.yahiroRomaji,
    });

    // 十五与辣条面对面站在晚霞站台上不舍微笑挥手道别
    drawCharacter(ctx, 'shiwu', {
      x: 695,
      y: 886,
      scale: 1.08,
      season: 'midsummer',
      action: 'wave',
      facing: 1,
      wind: 0.44,
      t,
    });
    drawCharacter(ctx, 'latiao', {
      x: 1225,
      y: 886,
      scale: 1.08,
      season: 'midsummer',
      action: 'wave',
      facing: -1,
      wind: 0.48,
      t,
      phaseOffset: 0.75,
    });
    ctx.restore();
  }

  // 横扫匹配剪辑电车前景
  if (wipeU > 0.005 && wipeU < 0.995) {
    drawSweepingCommuterTrain(ctx, splitX - 180);
  }

  // Bar 22.68–23：飘散夏叶与青绿光晕自然引入杭州植物园浓荫
  const greenWash = smoothstep(3.68, 3.99, localBar);
  if (greenWash > 0.01) {
    ctx.fillStyle = `rgba(176, 212, 168, ${greenWash * 0.42})`;
    ctx.fillRect(0, 0, 1920, 1080);
  }


}
