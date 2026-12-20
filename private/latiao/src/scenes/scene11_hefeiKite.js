import {solveCharacterPose} from '../rig/pose.js';
import {springMeadow, leaves, wash, wood} from '../kit/illustration.js';
/**
 * 【全片画质精修 · 第 3 批】第 11 幕：奔赴合肥与骆岗放风筝 (`src/scenes/scene11_hefeiKite.js`)
 * Bar 45–50 (10.0s, 2026.05)
 *
 * 视觉精修与合规红线：
 * - Bar 45–47：【合肥站】双翼舒展现代钢构屋盖、柱廊侧翼、反光玻璃出站厅、初夏粉红月季花坛与香樟绿荫广场；
 * - Bar 47–48.2：【天鹅湖】清澈波光倒映政务区斜顶玻璃双子塔、流线大剧院与退台玻璃商业综合体（万象城/in77 建筑意象，0 商标文字，0 图书馆），
 *   湖面游弋双只优雅白天鹅，前景木质亲水栈道与蓝紫鸢尾花丛；
 * - Bar 48.2–50：【骆岗公园】新海诚式初夏立体积云晴空、多层翡翠起伏草坡、远方零星彩色纸鸢、
 *   近景盛开的小雏菊/金凤花草坪与迎风高飞的精致马卡龙菱形纸鸢，无缝染上橘金夕阳直通巢湖红石咀。
 */

import { TAU, lerp, smoothstep, smootherstep, createRng } from '../beat/timeline.js';
import { bakeAtelierLayer } from '../kit/atelier.js';
import { drawVolumetricCloud } from '../kit/landmarks.js';
import { drawFloatingStardust } from '../kit/particles.js';
import { drawTransitSignboard } from '../kit/typography.js';
import { withCameraTransform } from '../main/camera.js';
import { drawCharacter, drawCouple } from '../rig/couple.js';

/** 绘制一棵繁茂初夏香樟行道树 */
function paintCamphorTree(ctx, x, baseY, scale = 1) {
  ctx.save();
  ctx.translate(x, baseY);
  ctx.scale(scale, scale);
  ctx.fillStyle = '#604a3b';
  ctx.fillRect(-10, -135, 20, 135);
  const clusters = [
    [-46, -155, 48, '#3f7c4c'], [44, -160, 48, '#3c7749'], [0, -195, 58, '#4a8e52'],
    [-28, -182, 42, '#62a85c'], [26, -180, 40, '#5a9e58'], [0, -212, 36, '#84c268'],
  ];
  for (const [cx, cy, r, col] of clusters) {
    leaves(ctx,cx,cy,r,['#315c4e',col,'#719948','#abc96d'],Math.round(x+cx+cy),1);
  }
  ctx.restore();
}

export function initScene() {
  // 1. 【合肥站】初夏晴朗现代双翼站房、玻璃幕墙、月季花坛与香樟广场 (1920x1080)
  const hefeiStationBg = bakeAtelierLayer({
    seed: 20260511,
    paper: {
      baseColor: '#d5ebfa',
      tintColor: '#f5efe2',
      mode: 'watercolor',
      grainStrength: 0.66,
      vignette: 0.14,
    },
    under2D: (ctx) => {
      const sky = ctx.createLinearGradient(0, 0, 0, 755);
      sky.addColorStop(0.0, '#4d96d9');
      sky.addColorStop(0.55, '#a8d5f2');
      sky.addColorStop(1.0, '#edf5f8');
      ctx.fillStyle = sky;
      ctx.fillRect(0, 0, 1920, 755);
    },
    over2D: (ctx) => {
      // 柔和立体初夏白云
      drawVolumetricCloud(ctx, 355, 162, 0.86, { alpha: 0.94 });
      drawVolumetricCloud(ctx, 1555, 148, 0.92, { alpha: 0.94 });

      // 合肥站标志性舒展双翼金属屋盖与屋檐底部钢桁吊顶
      const roofGrad = ctx.createLinearGradient(0, 224, 0, 355);
      roofGrad.addColorStop(0.0, '#f5f8fb');
      roofGrad.addColorStop(0.55, '#d5dfe8');
      roofGrad.addColorStop(1.0, '#aebac6');
      ctx.fillStyle = roofGrad;
      ctx.beginPath();
      ctx.moveTo(118, 294);
      ctx.quadraticCurveTo(960, 218, 1802, 294);
      ctx.lineTo(1768, 360);
      ctx.quadraticCurveTo(960, 296, 152, 360);
      ctx.closePath();
      ctx.fill();
      ctx.strokeStyle = '#8b9ba9';
      ctx.lineWidth = 3;
      ctx.stroke();

      // 站房暖灰干挂花岗岩双翼柱廊立面
      const wallGrad = ctx.createLinearGradient(0, 340, 0, 752);
      wallGrad.addColorStop(0, '#efeae0');
      wallGrad.addColorStop(1, '#d8d2c6');
      ctx.fillStyle = wallGrad;
      ctx.fillRect(205, 342, 1510, 410);
      // 两侧节奏感竖向花岗岩石材百叶柱廊
      for (const sideX of [225, 1575]) {
        for (let k = 0; k < 5; k++) {
          ctx.fillStyle = '#c8c1b4';
          ctx.fillRect(sideX + k * 24, 380, 12, 370);
          ctx.fillStyle = '#4e6984';
          ctx.fillRect(sideX + k * 24 + 12, 380, 12, 370);
        }
      }

      // 中央高大通透晴空反光玻璃幕墙出站厅
      const glassGrad = ctx.createLinearGradient(0, 385, 0, 750);
      glassGrad.addColorStop(0.0, '#46749e');
      glassGrad.addColorStop(0.5, '#7cb0d8');
      glassGrad.addColorStop(1.0, '#cce4f4');
      ctx.fillStyle = glassGrad;
      ctx.fillRect(365, 405, 1190, 345);

      const airport=createRng(441);
      for(let i=0;i<62;i++){
        const h=airport()*88+34;
        ctx.fillStyle='#35577946';ctx.fillRect(365+airport()*1130,750-h,17+airport()*39,h);
      }
      for(let i=0;i<16;i++){
        ctx.fillStyle='#ffe5ad96';ctx.fillRect(386+74*i,581,39,3.4);
        ctx.fillStyle='#38547377';ctx.fillRect(386+74*i,667,52,82);
        ctx.fillStyle='#dae2ed8f';ctx.fillRect(410+74*i,667,2,82);
      }
      wash(ctx,440,460,590,275,'#fffbcd',.34);
      // 玻璃幕墙斜向晴空光泽与钢构网格竖梃
      ctx.fillStyle = 'rgba(255, 255, 255, 0.2)';
      ctx.beginPath();
      ctx.moveTo(460, 405);
      ctx.lineTo(660, 405);
      ctx.lineTo(520, 750);
      ctx.lineTo(365, 750);
      ctx.closePath();
      ctx.fill();

      ctx.strokeStyle = 'rgba(244, 250, 255, 0.56)';
      ctx.lineWidth = 3.5;
      for (let m = 0; m <= 10; m++) {
        const mx = 365 + m * 119;
        ctx.beginPath();
        ctx.moveTo(mx, 405);
        ctx.lineTo(mx, 750);
        ctx.stroke();
      }
      for (const gy of [495, 588, 675]) {
        ctx.lineWidth = gy === 588 ? 8 : 2;
        ctx.beginPath();
        ctx.moveTo(355, gy);
        ctx.lineTo(1565, gy);
        ctx.stroke();
      }
      // 玻璃出站大门洞暗影
      for (const dx of [780, 960, 1140]) {
        ctx.fillStyle = 'rgba(34, 52, 72, 0.58)';
        ctx.fillRect(dx - 46, 622, 92, 128);
      }

      // 站前两侧初夏葱郁香樟行道树与缤纷粉红月季花坛
      paintCamphorTree(ctx, 110, 760, 1.18);
      paintCamphorTree(ctx, 1810, 760, 1.18);

      for (const fx of [245, 1675]) {
        ctx.fillStyle = '#d4cbbd';
        ctx.beginPath();
        ctx.roundRect(fx - 110, 726, 220, 36, 8);
        ctx.fill();
        ctx.fillStyle = '#4c8c52';
        ctx.beginPath();
        ctx.ellipse(fx, 726, 98, 18, 0, Math.PI, 0);
        ctx.fill();
        // 盛放粉红/珊瑚红五月月季花朵
        for (let f = -4; f <= 4; f++) {
          ctx.fillStyle = f % 2 === 0 ? '#f06884' : '#ff9eb2';
          ctx.beginPath();
          ctx.arc(fx + f * 18, 718 + Math.abs(f % 2) * 5, 6.5, 0, TAU);
          ctx.fill();
        }
      }

      // 温暖初夏浅花岗岩站前广场地坪与透视石板纹
      const plaza = ctx.createLinearGradient(0, 750, 0, 1080);
      plaza.addColorStop(0, '#eee8dd');
      plaza.addColorStop(1, '#d2cabd');
      ctx.fillStyle = plaza;
      ctx.fillRect(0, 750, 1920, 330);

      ctx.strokeStyle = 'rgba(136, 128, 114, 0.24)';
      ctx.lineWidth = 1.6;
      for (let i = -8; i <= 8; i++) {
        ctx.beginPath();
        ctx.moveTo(960 + i * 110, 750);
        ctx.lineTo(960 + i * 210, 1080);
        ctx.stroke();
      }
      for (const py of [802, 868, 948, 1038]) {
        ctx.beginPath();
        ctx.moveTo(0, py);
        ctx.lineTo(1920, py);
        ctx.stroke();
      }
    },
  });

  // 2. 合肥【天鹅湖】清澈波光、政务区斜顶双子塔与退台玻璃现代天际线（0 商标文字，0 图书馆）
  const swanLakeBg = bakeAtelierLayer({
    seed: 20260512,
    paper: {
      baseColor: '#d0e9f8',
      tintColor: '#eef5ea',
      mode: 'watercolor',
      grainStrength: 0.72,
      vignette: 0.14,
    },
    under2D: (ctx) => {
      const sky = ctx.createLinearGradient(0, 0, 0, 565);
      sky.addColorStop(0.0, '#4692d8');
      sky.addColorStop(0.55, '#9ed2f2');
      sky.addColorStop(1.0, '#ecf6f2');
      ctx.fillStyle = sky;
      ctx.fillRect(0, 0, 1920, 565);
    },
    over2D: (ctx) => {
      // 立体初夏柔云
      drawVolumetricCloud(ctx, 315, 152, 0.85, { alpha: 0.94 });
      drawVolumetricCloud(ctx, 1245, 134, 0.76, { alpha: 0.92 });
      drawVolumetricCloud(ctx, 1740, 188, 0.72, { alpha: 0.88 });

      const horizonY = 552;
      // 远景天鹅湖对岸现代都市天际线（政务区斜顶双子塔 + 流线型大剧院波浪屋顶 + 阶梯玻璃商业综合体纯造型，0 商标）
      const towers = [
        { x: 185, w: 72, h: 175, c1: '#86a9c6', c2: '#6385a6' },
        { x: 280, w: 88, h: 235, c1: '#789cb9', c2: '#587b9c' },
        { x: 392, w: 145, h: 112, c1: '#95b4cc', c2: '#7191ad', terraced: true }, // 阶梯绿意商业裙房
        { x: 565, w: 78, h: 262, c1: '#6e93b3', c2: '#4d7194' },
        // 标志性政务区双斜顶玻璃双子塔（天鹅湖最高辨识度地标，0 商业文字）
        { x: 845, w: 86, h: 332, c1: '#5685b2', c2: '#39628c', slant: 24 },
        { x: 960, w: 86, h: 332, c1: '#6493bf', c2: '#426d96', slant: -24 },
        // 湖畔现代流线商业与文体综合体（万象城 / in77 阶梯玻璃幕墙意象，0 商标）
        { x: 1105, w: 178, h: 144, c1: '#88abc6', c2: '#6486a4', terraced: true },
        { x: 1315, w: 84, h: 274, c1: '#6c92b4', c2: '#4c7092' },
        { x: 1428, w: 96, h: 215, c1: '#7ea2bf', c2: '#5c809e' },
        { x: 1560, w: 124, h: 148, c1: '#92b2ca', c2: '#6e8fa8' },
      ];

      // 顺便在天鹅湖水面画出天际线的清透倒影
      const drawSkylineBuildings = (mirror = false) => {
        ctx.save();
        if (mirror) {
          ctx.translate(0, horizonY * 1.52 + 6);
          ctx.scale(1, -0.52);
          ctx.globalAlpha = 0.3;
        }
        for (const tw of towers) {
          const topL = horizonY - tw.h + (tw.slant > 0 ? tw.slant : 0);
          const topR = horizonY - tw.h + (tw.slant < 0 ? -tw.slant : 0);
          // 左侧受光面
          ctx.fillStyle = tw.c1;
          ctx.beginPath();
          ctx.moveTo(tw.x, horizonY);
          ctx.lineTo(tw.x, topL);
          ctx.lineTo(tw.x + tw.w * 0.72, lerp(topL, topR, 0.72));
          ctx.lineTo(tw.x + tw.w * 0.72, horizonY);
          ctx.closePath();
          ctx.fill();
          // 右侧立体暗面
          ctx.fillStyle = tw.c2;
          ctx.beginPath();
          ctx.moveTo(tw.x + tw.w * 0.72, horizonY);
          ctx.lineTo(tw.x + tw.w * 0.72, lerp(topL, topR, 0.72));
          ctx.lineTo(tw.x + tw.w, topR);
          ctx.lineTo(tw.x + tw.w, horizonY);
          ctx.closePath();
          ctx.fill();

          if (!mirror) {
            // 细密晴空玻璃幕墙横竖网格反光
            ctx.strokeStyle = 'rgba(232, 248, 255, 0.36)';
            ctx.lineWidth = 1.6;
            for (let wx = tw.x + 12; wx < tw.x + tw.w - 8; wx += 14) {
              ctx.beginPath();
              ctx.moveTo(wx, horizonY - tw.h + 24);
              ctx.lineTo(wx, horizonY - 8);
              ctx.stroke();
            }
            if (tw.terraced) {
              ctx.fillStyle = 'rgba(244, 250, 255, 0.55)';
              for (let ty = horizonY - tw.h + 28; ty < horizonY - 12; ty += 26) {
                ctx.fillRect(tw.x + 8, ty, tw.w - 16, 7);
              }
            }
          }
        }
        ctx.restore();
      };

      const district=createRng(6923);
      for(let i=0;i<100;i++){
        const x=district()*1920,h=district()*139+32;
        ctx.fillStyle=i%2?'#7998b264':'#9cb5c886';ctx.fillRect(x,horizonY-h,10+district()*42,h);
      }
      drawSkylineBuildings(false);
      for(const tower of towers){
        for(let x=tower.x+4;x<tower.x+tower.w-4;x+=9){
          for(let y=horizonY-16;y>horizonY-tower.h+29;y-=13){
            ctx.fillStyle=district()>.43?'#fff9db64':'#30477744';ctx.fillRect(x,y,6,8);
          }
        }
      }
      wash(ctx,552,474,480,160,'#e5f5ff',.43);

      // 对岸葱郁滨湖公园绿带
      for(let i=0;i<76;i++){
        leaves(ctx,i*26,horizonY-7,16+district()*31,['#39615c','#527d61','#7ca166','#aac477'],i*71);
      }
      // 碧蓝清澈天鹅湖湖面 + 天际线倒影 + 碎银波光
      const waterGrad = ctx.createLinearGradient(0, horizonY, 0, 804);
      waterGrad.addColorStop(0.0, '#62aed9');
      waterGrad.addColorStop(0.55, '#8acae6');
      waterGrad.addColorStop(1.0, '#bee2ee');
      ctx.fillStyle = waterGrad;
      ctx.fillRect(0, horizonY, 1920, 252);

      drawSkylineBuildings(true);

      for(let i=0;i<380;i++){
        ctx.fillStyle=i%3?'#ccf2ff63':'#30749a2a';
        ctx.fillRect(district()*1920,552+district()*196,6+district()*56,1+district()*3);
      }
      const rng = createRng(4748);
      ctx.fillStyle = 'rgba(255, 255, 252, 0.48)';
      for (let r = 0; r < 56; r++) {
        const rx = rng() * 1920;
        const ry = horizonY + 12 + rng() * 225;
        ctx.fillRect(rx, ry, 24 + rng() * 64, 2.5);
      }

      // 亲水木栈道栏杆、蓝紫初夏鸢尾花丛与阳光木板步道
      ctx.fillStyle = '#e8dcc4';
      ctx.fillRect(0, 788, 1920, 22);
      ctx.strokeStyle = '#7e6a54';
      ctx.lineWidth = 3.5;
      ctx.beginPath();
      ctx.moveTo(0, 756);
      ctx.lineTo(1920, 756);
      ctx.stroke();
      for (let p = 32; p < 1920; p += 96) {
        ctx.fillStyle = '#7e6a54';
        ctx.fillRect(p - 3, 756, 6, 36);
      }

      const deckGrad = ctx.createLinearGradient(0, 810, 0, 1080);
      deckGrad.addColorStop(0, '#decba9');
      deckGrad.addColorStop(1, '#c0aa86');
      ctx.fillStyle = deckGrad;
      ctx.fillRect(0, 810, 1920, 270);
      ctx.strokeStyle = 'rgba(130, 108, 82, 0.25)';
      ctx.lineWidth = 1.6;
      wood(ctx,0,810,1920,270);
      for (let dy = 842; dy < 1080; dy += 32) {
        ctx.beginPath();
        ctx.moveTo(0, dy);
        ctx.lineTo(1920, dy);
        ctx.stroke();
      }
    },
  });

  // 3. 【骆岗公园】新海诚晴空积云、层叠翡翠山坡、远景小风筝与野花大草坪 (1920x1080, 0 图书馆)
  const luogangLawnBg = bakeAtelierLayer({
    seed: 20260513,
    paper: {
      baseColor: '#d4edfc',
      tintColor: '#eef8e4',
      mode: 'watercolor',
      grainStrength: 0.78,
      vignette: 0.12,
    },
    under2D: (ctx) => {
      const sky = ctx.createLinearGradient(0, 0, 0, 680);
      sky.addColorStop(0.0, '#3689d6');
      sky.addColorStop(0.5, '#84c5f2');
      sky.addColorStop(0.86, '#d6effc');
      sky.addColorStop(1.0, '#eff8f2');
      ctx.fillStyle = sky;
      ctx.fillRect(0, 0, 1920, 680);
    },
    over2D: (ctx) => {
      // 壮丽新海诚初夏立体大白云
      drawVolumetricCloud(ctx, 355, 198, 1.15, { alpha: 0.96 });
      drawVolumetricCloud(ctx, 1125, 148, 0.88, { alpha: 0.94 });
      drawVolumetricCloud(ctx, 1650, 224, 1.06, { alpha: 0.95 });

      // 远景青翠丘陵林带与地平线远游小风筝剪影（营造周末公园生机！）
      ctx.fillStyle = '#7db57a';
      ctx.beginPath();
      ctx.moveTo(0, 675);
      ctx.quadraticCurveTo(380, 588, 790, 648);
      ctx.quadraticCurveTo(1320, 578, 1920, 650);
      ctx.lineTo(1920, 740);
      ctx.lineTo(0, 740);
      ctx.closePath();
      ctx.fill();

      // 两枚点缀于远空的小小彩色远景风筝（衬托骆岗大草坪开阔感）
      for (const [kx, ky, col] of [[560, 325, '#ff98a8'], [1695, 345, '#ffd866']]) {
        ctx.fillStyle = col;
        ctx.beginPath();
        ctx.moveTo(kx, ky - 14);
        ctx.lineTo(kx + 10, ky);
        ctx.lineTo(kx, ky + 16);
        ctx.lineTo(kx - 10, ky);
        ctx.closePath();
        ctx.fill();
        ctx.strokeStyle = 'rgba(255, 255, 255, 0.55)';
        ctx.lineWidth = 1;
        ctx.beginPath();
        ctx.moveTo(kx, ky + 16);
        ctx.quadraticCurveTo(kx - 18, ky + 48, kx - 32, ky + 62);
        ctx.stroke();
      }

      // 中景与近景层次丰富的阳光翡翠大草坡（含蜿蜒洁白公园慢跑小径）
      const lawn = ctx.createLinearGradient(0, 645, 0, 1080);
      lawn.addColorStop(0.0, '#8dd06f');
      lawn.addColorStop(0.45, '#6cb85b');
      lawn.addColorStop(1.0, '#4c9248');
      ctx.fillStyle = lawn;
      ctx.beginPath();
      ctx.moveTo(0, 692);
      ctx.quadraticCurveTo(490, 628, 960, 670);
      ctx.quadraticCurveTo(1450, 712, 1920, 646);
      ctx.lineTo(1920, 1080);
      ctx.lineTo(0, 1080);
      ctx.closePath();
      ctx.fill();

      // 远草坡一条柔和S形浅米色公园彩色慢道
      ctx.strokeStyle = 'rgba(244, 236, 218, 0.65)';
      ctx.lineWidth = 16;
      ctx.beginPath();
      ctx.moveTo(0, 745);
      ctx.bezierCurveTo(460, 700, 1180, 795, 1920, 715);
      ctx.stroke();

      // 阳光暖绿斜坡光带与缤纷初夏野花草坪（白雏菊、金凤花、淡蓝紫二月兰、纤细风吹草叶）
      const sunBand = ctx.createLinearGradient(0, 760, 1920, 960);
      sunBand.addColorStop(0, 'rgba(218, 248, 138, 0.28)');
      sunBand.addColorStop(0.5, 'rgba(182, 232, 118, 0.16)');
      sunBand.addColorStop(1, 'rgba(222, 248, 146, 0.24)');
      ctx.fillStyle = sunBand;
      ctx.fillRect(0, 740, 1920, 340);

      const rng = createRng(4849);
      const flowerCols = ['#fffdf2', '#ffe26a', '#ffacc2', '#b4d2ff'];
      for (let f = 0; f < 95; f++) {
        const fx = rng() * 1920;
        const fy = 710 + rng() * 355;
        // 草丛小竖笔
        ctx.strokeStyle = 'rgba(54, 116, 52, 0.45)';
        ctx.lineWidth = 1.6;
        ctx.beginPath();
        ctx.moveTo(fx, fy + 8);
        ctx.lineTo(fx - 3, fy - 4);
        ctx.moveTo(fx + 2, fy + 8);
        ctx.lineTo(fx + 6, fy - 5);
        ctx.stroke();

        // 五彩初夏小野花朵
        const col = flowerCols[f % flowerCols.length];
        const r = 3.2 + rng() * 3.0;
        ctx.fillStyle = col;
        ctx.beginPath();
        ctx.arc(fx, fy, r, 0, TAU);
        ctx.fill();
        if (f % 3 === 0) {
          ctx.fillStyle = '#f5b836';
          ctx.beginPath();
          ctx.arc(fx, fy, r * 0.42, 0, TAU);
          ctx.fill();
        }
      }
      springMeadow(ctx);
    },
  });

  return {
    hefeiStationBg,
    swanLakeBg,
    luogangLawnBg,
  };
}

/** 天鹅湖面悠然游弋的一对优雅白天鹅 */
function drawSwanLakeSwans(ctx, t) {
  const swans = [
    { x: 460 + Math.sin(t * 0.45) * 38, y: 672, dir: 1 },
    { x: 1410 - Math.sin(t * 0.38) * 32, y: 654, dir: -1 },
  ];
  ctx.save();
  for (const s of swans) {
    ctx.save();
    ctx.translate(s.x, s.y);
    ctx.scale(s.dir, 1);
    // 水波涟漪
    ctx.strokeStyle = 'rgba(255, 255, 255, 0.45)';
    ctx.lineWidth = 1.5;
    ctx.beginPath();
    ctx.ellipse(0, 6, 26, 4.5, 0, 0, TAU);
    ctx.stroke();
    // 优雅洁白羽翼与 S 形长颈
    ctx.fillStyle = '#ffffff';
    ctx.beginPath();
    ctx.ellipse(0, 0, 18, 9, 0, 0, TAU);
    ctx.fill();
    ctx.strokeStyle = '#ffffff';
    ctx.lineWidth = 4.2;
    ctx.lineCap = 'round';
    ctx.beginPath();
    ctx.moveTo(11, -3);
    ctx.bezierCurveTo(20, -14, 14, -26, 21, -24);
    ctx.stroke();
    ctx.fillStyle = '#f08e36';
    ctx.beginPath();
    ctx.moveTo(22, -25);
    ctx.lineTo(28, -23);
    ctx.lineTo(22, -21);
    ctx.closePath();
    ctx.fill();
    ctx.restore();
  }
  ctx.restore();
}

/** 绘制高飞蓝天的多彩手工菱形纸鸢与随风起舞的长飘尾 */
function drawFlyingKite(ctx, handX, handY, kiteX, kiteY, t) {
  ctx.save();
  ctx.strokeStyle = 'rgba(255, 252, 240, 0.86)';
  ctx.lineWidth = 2.2;
  ctx.beginPath();
  ctx.moveTo(handX, handY);
  ctx.quadraticCurveTo(
    lerp(handX, kiteX, 0.45) - 24,
    lerp(handY, kiteY, 0.58) + 38,
    kiteX,
    kiteY + 18
  );
  ctx.stroke();

  // 纸鸢长飘尾丝带与五彩蝴蝶结
  ctx.strokeStyle = '#ff9872';
  ctx.lineWidth = 4.2;
  ctx.beginPath();
  for (let s = 0; s <= 18; s++) {
    const u = s / 18;
    const tx = kiteX - u * 175 - Math.sin(u * 6 - t * 6.5) * 24 * u;
    const ty = kiteY + 46 + u * 150 + Math.cos(u * 5 - t * 5.5) * 14 * u;
    if (s === 0) ctx.moveTo(tx, ty);
    else ctx.lineTo(tx, ty);
  }
  ctx.stroke();

  const bowCols = ['#ff7a92', '#ffe066', '#68d5ff', '#fff7e0', '#a6eb98'];
  for (let b = 1; b <= 5; b++) {
    const u = b * 0.19;
    const bx = kiteX - u * 175 - Math.sin(u * 6 - t * 6.5) * 24 * u;
    const by = kiteY + 46 + u * 150 + Math.cos(u * 5 - t * 5.5) * 14 * u;
    ctx.fillStyle = bowCols[b - 1];
    ctx.save();
    ctx.translate(bx, by);
    ctx.rotate(Math.sin(t * 5 + b) * 0.45);
    ctx.beginPath();
    ctx.moveTo(-13, -7);
    ctx.lineTo(0, 0);
    ctx.lineTo(-13, 7);
    ctx.closePath();
    ctx.fill();
    ctx.beginPath();
    ctx.moveTo(13, -7);
    ctx.lineTo(0, 0);
    ctx.lineTo(13, 7);
    ctx.closePath();
    ctx.fill();
    ctx.restore();
  }

  // 四色马卡龙精工菱形纸鸢主体（含金色镶边与竹骨十字交点）
  ctx.translate(kiteX, kiteY);
  ctx.rotate(0.24 + Math.sin(t * 3.2) * 0.08);

  const quads = [
    { pts: [[0, -60], [45, 0], [0, 0]], col: '#ff7d92' },
    { pts: [[0, -60], [-45, 0], [0, 0]], col: '#ffd966' },
    { pts: [[0, 66], [45, 0], [0, 0]], col: '#6ecdf7' },
    { pts: [[0, 66], [-45, 0], [0, 0]], col: '#fff8e6' },
  ];
  for (const q of quads) {
    ctx.fillStyle = q.col;
    ctx.beginPath();
    ctx.moveTo(q.pts[0][0], q.pts[0][1]);
    ctx.lineTo(q.pts[1][0], q.pts[1][1]);
    ctx.lineTo(q.pts[2][0], q.pts[2][1]);
    ctx.closePath();
    ctx.fill();
  }
  ctx.strokeStyle = '#5c4b42';
  ctx.lineWidth = 2.5;
  ctx.beginPath();
  ctx.moveTo(0, -60);
  ctx.lineTo(45, 0);
  ctx.lineTo(0, 66);
  ctx.lineTo(-45, 0);
  ctx.closePath();
  ctx.moveTo(0, -60);
  ctx.lineTo(0, 66);
  ctx.moveTo(-45, 0);
  ctx.lineTo(45, 0);
  ctx.stroke();
  // 中央金色纸鸢星扣
  ctx.fillStyle = '#ffe588';
  ctx.beginPath();
  ctx.arc(0, 0, 5.5, 0, TAU);
  ctx.fill();
  ctx.restore();
}

export function renderAt(ctx, clock, layers, sub) {
  const { localBar, spanBars, t } = clock;

  if (localBar < 2.0) {
    // Bar 45–47：【合肥站】站前广场重逢接站
    ctx.drawImage(layers.hefeiStationBg, 0, 0);

    drawTransitSignboard(ctx, {
      variant: 'crh-station',
      x: 960,
      y: 256,
      scale: 1.24,
      primaryText: sub.signage.hefeiStation,
      subText: sub.signage.hefeiStationEn,
    });

    const meetU = smootherstep(0.08, 1.55, localBar);
    const boyX = lerp(640, 902, meetU);
    const girlX = lerp(1290, 1002, meetU);

    drawCharacter(ctx, 'shiwu', {
      x: boyX,
      y: 938,
      scale: 1.08,
      season: 'early_summer',
      action: meetU < 0.85 ? 'walk' : 'stand',
      facing: 1,
      wind: 0.25,
      t,
    });
    drawCharacter(ctx, 'latiao', {
      x: girlX,
      prop: 'travel_case',
      y: 938,
      scale: 1.08,
      season: 'early_summer',
      action: meetU < 0.85 ? 'walk' : 'stand',
      facing: -1,
      wind: 0.28,
      t,
      phaseOffset: 0.7,
    });

  } else if (localBar < 3.18) {
    // Bar 47–48.2：【天鹅湖】水岸与现代政务区都市天际线漫步（0 商标文字）
    const u = (localBar - 2.0) / 1.18;
    ctx.drawImage(layers.swanLakeBg, 0, 0);
    drawSwanLakeSwans(ctx, t);

    drawCouple(ctx, {
      x: lerp(640, 1140, u),
      y: 944,
      scale: 1.06,
      spacing: 78,
      season: 'early_summer',
      style: 'watercolor',
      interaction: 'walk_together',
      wind: 0.42,
      t,
    });
  } else {
    // Bar 48.2–50：【骆岗公园】野花阳光大草坪迎风奔跑放风筝 -> 染上橘金夕阳直通巢湖红石咀
    const kiteU = (localBar - 3.18) / 1.82;
    const sunsetU = smootherstep(0.58, 0.99, kiteU);
    const camZoom = lerp(1.0, 1.09, sunsetU);
    const camPanY = lerp(0, -48, sunsetU);

    withCameraTransform(ctx, { zoom: camZoom, panY: camPanY, anchorX: 960, anchorY: 420 }, (g) => {
      g.drawImage(layers.luogangLawnBg, 0, 0);

      const runX = lerp(520, 1020, smootherstep(0, 0.92, kiteU));
      const runY = 936;
      const kiteX = runX + 410 + Math.sin(t * 2.4) * 32;
      const kiteY = 235 - sunsetU * 42 + Math.cos(t * 2.9) * 18;

      drawFloatingStardust(g, t, {
        count: 52,
        palette: ['#fffbe0', '#ffe79c', '#ffffff'],
        driftY: -10,
        alpha: 0.68,
        seed: 4850,
      });

      const grip=solveCharacterPose('latiao',{action:'run_kite',t,wind:.85,facing:1,phaseOffset:1.15}).rightArm;
      drawFlyingKite(g,runX+(67+grip.ex)*1.05,runY+grip.ey*1.05,kiteX,kiteY,t);

      drawCouple(g, {
        x: runX,
        y: runY,
        scale: 1.05,
        spacing: 134,
        season: 'early_summer',
        style: 'watercolor',
        interaction: 'run_kite',
        facing: 1,
        wind: 0.85,
        t,
      });
    });

    if (sunsetU > 0.01) {
      const amber = ctx.createLinearGradient(0, 0, 0, 1080);
      amber.addColorStop(0.0, `rgba(244, 134, 68, ${sunsetU * 0.42})`);
      amber.addColorStop(0.55, `rgba(255, 186, 102, ${sunsetU * 0.48})`);
      amber.addColorStop(1.0, `rgba(218, 96, 56, ${sunsetU * 0.35})`);
      ctx.fillStyle = amber;
      ctx.fillRect(0, 0, 1920, 1080);
    }
  }


}
