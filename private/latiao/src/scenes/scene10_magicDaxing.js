/**
 * 【全片画质精修 · 第 3 批】第 10 幕：北京奇幻魔法乐园与大兴机场送机 (`src/scenes/scene10_magicDaxing.js`)
 * Bar 41–45 (8.0s, 2026.03)
 *
 * 合规红线与画面精细度：
 * - Bar 41–43：绚丽暮色奇幻魔法乐园——新月星夜流云、巨型双钢桁架大回环过山车（含动态疾驰发光列车）、
 *   峻峭岩石峭壁上多层石砌【复古哥特尖顶魔法城堡】（带发光哥特玫瑰花窗、悬臂小箭塔、飞扶壁、石砌拱桥与城堡脚下童话小屋群），
 *   两人身着原创简约学院披风（0 任何版权徽章/商标，0 798/影院元素）挥动魔杖迸发螺旋金色星火与庆典彩带；
 * - Bar 43–45：星火光流幻化为标志性【大兴机场】凤凰展翅放射状蜂巢流金穹顶、白色雕塑 C 型巨柱采光井、
 *   二层玻璃出发连廊与镜面水磨石大厅倒影，显性灯箱标明【大兴机场 / DEPARTURES】，十五温暖挥手送机。
 */

import { wash } from '../kit/illustration.js';
import { TAU, lerp, smoothstep, smootherstep, createRng } from '../beat/timeline.js';
import { bake2DLayer } from '../kit/cache.js';
import { bakeAtelierLayer } from '../kit/atelier.js';
import { drawVolumetricCloud } from '../kit/landmarks.js';
import { drawFloatingStardust } from '../kit/particles.js';
import { drawTransitSignboard } from '../kit/typography.js';
import { drawCharacter, drawCouple } from '../rig/couple.js';

export function initScene() {
  // 1. 绚丽暮色奇幻魔法乐园：钢桁过山车 + 峭壁哥特玫瑰花窗石堡 + 暖灯童话村落与复古石板广场 (1920x1080)
  const magicParkBg = bakeAtelierLayer({
    seed: 20260310,
    paper: {
      baseColor: '#1d2552',
      tintColor: '#e07a52',
      mode: 'watercolor',
      grainStrength: 0.72,
      vignette: 0.22,
    },
    under2D: (ctx) => {
      const sky = ctx.createLinearGradient(0, 0, 0, 775);
      sky.addColorStop(0.0, '#141c44');
      sky.addColorStop(0.42, '#4d356b');
      sky.addColorStop(0.78, '#d46c50');
      sky.addColorStop(1.0, '#f8bf7a');
      ctx.fillStyle = sky;
      ctx.fillRect(0, 0, 1920, 780);
    },
    over2D: (ctx) => {
      const rng = createRng(41432026);

      // 1. 暮夜初星、银色弯月与柔焦霞光彩云
      for (let s = 0; s < 58; s++) {
        ctx.fillStyle = `rgba(255, 248, 224, ${0.25 + rng() * 0.55})`;
        ctx.beginPath();
        ctx.arc(rng() * 1920, rng() * 360, 1 + rng() * 1.6, 0, TAU);
        ctx.fill();
      }
      // 左上角清亮弯月
      ctx.fillStyle = '#fff5d1';
      ctx.shadowColor = '#ffe59e';
      ctx.shadowBlur = 18;
      ctx.beginPath();
      ctx.arc(215, 138, 28, 0, TAU);
      ctx.fill();
      ctx.shadowBlur = 0;
      ctx.fillStyle = '#24234f';
      ctx.beginPath();
      ctx.arc(227, 130, 26, 0, TAU);
      ctx.fill();

      drawVolumetricCloud(ctx, 420, 285, 0.92, {
        topColor: '#ffdcb4',
        midColor: '#cf746a',
        shadowColor: '#4c3464',
        alpha: 0.76,
      });
      drawVolumetricCloud(ctx, 1525, 260, 0.98, {
        topColor: '#ffdfb8',
        midColor: '#cb6f68',
        shadowColor: '#46315e',
        alpha: 0.74,
      });

      // 2. 后景热血动感【双钢轨桁架大回环过山车】剪影（真实双平行轨 + 横枕 + 斜支撑柱）
      const drawCoasterTrack = (lw, col, offsetY = 0) => {
        ctx.strokeStyle = col;
        ctx.lineWidth = lw;
        ctx.beginPath();
        ctx.moveTo(-110, 920 + offsetY);
        ctx.bezierCurveTo(220, 185 + offsetY, 510, 185 + offsetY, 675, 650 + offsetY);
        ctx.bezierCurveTo(860, 445 + offsetY, 1465, 275 + offsetY, 1920, 710 + offsetY);
        ctx.stroke();
      };
      ctx.fillStyle='#352b46';
      for(const x of [95,675])ctx.fillRect(x, x===95?555:648,9,350);
      drawCoasterTrack(5.5, 'rgba(38, 30, 62, 0.86)', 0);
      drawCoasterTrack(3.2, 'rgba(130, 96, 138, 0.55)', 10);

      // 标志性 360° 巨型大回环双层钢环
      ctx.strokeStyle = 'rgba(36, 28, 58, 0.88)';
      ctx.lineWidth = 6.5;
      ctx.beginPath();
      ctx.arc(365, 456, 132, 0, TAU);
      ctx.stroke();
      ctx.strokeStyle = 'rgba(255, 196, 138, 0.42)';
      ctx.lineWidth = 2;
      ctx.beginPath();
      ctx.arc(365, 456, 122, 0, TAU);
      ctx.stroke();

      // 过山车钢铁支撑立柱与斜撑
      ctx.strokeStyle = 'rgba(34, 26, 54, 0.72)';
      ctx.lineWidth = 3.5;
      for (const [sx, topY] of [[158, 435], [365, 588], [545, 468], [1425, 412], [1645, 488]]) {
        ctx.beginPath();
        ctx.moveTo(sx, 770);
        ctx.lineTo(sx, topY);
        ctx.moveTo(sx - 18, 770);
        ctx.lineTo(sx, topY + 70);
        ctx.stroke();
      }

      // 3. 峭壁山岩底座、宏伟石拱高架桥与【精致哥特尖顶魔法古堡】（受光冷暖刻面 + 城垛 + 玫瑰花窗，0 版权徽标）
      // 立体峻峭黑岩山崖（左受暮光暗紫褐 + 右深靛岩影）
      ctx.fillStyle = '#332844';
      ctx.beginPath();
      ctx.moveTo(575, 778);
      ctx.lineTo(665, 622);
      ctx.lineTo(745, 558);
      ctx.lineTo(1205, 558);
      ctx.lineTo(1295, 635);
      ctx.lineTo(1385, 778);
      ctx.closePath();
      ctx.fill();
      ctx.fillStyle = '#201930';
      ctx.beginPath();
      ctx.moveTo(985, 558);
      ctx.lineTo(1205, 558);
      ctx.lineTo(1295, 635);
      ctx.lineTo(1385, 778);
      ctx.lineTo(1060, 778);
      ctx.closePath();
      ctx.fill();

      // 城堡山岩下方气势恢宏的【三跨石砌高架拱桥】与桥头火炬暖光
      ctx.fillStyle = '#4c3e58';
      ctx.fillRect(595, 695, 295, 82);
      for (const ax of [645, 735, 825]) {
        ctx.fillStyle = '#1d172b';
        ctx.beginPath();
        ctx.roundRect(ax - 24, 718, 48, 59, [24, 24, 0, 0]);
        ctx.fill();
      }
      for (const tx of [618, 690, 780, 868]) {
        const tg = ctx.createRadialGradient(tx, 686, 1, tx, 686, 18);
        tg.addColorStop(0, '#fff7cc');
        tg.addColorStop(0.45, 'rgba(255, 182, 86, 0.72)');
        tg.addColorStop(1, 'rgba(255, 148, 58, 0)');
        ctx.fillStyle = tg;
        ctx.beginPath();
        ctx.arc(tx, 686, 18, 0, TAU);
        ctx.fill();
      }

      // 城堡主体石砌礼堂与高低错落的哥特圆塔/方塔群
      const drawGothicTower = (x, baseY, w, h, spireH, hasRose = false, hasTurrets = false) => {
        const topY = baseY - h;
        // 立体暖灰砂岩受光塔身（左受晚霞微暖 + 右背光靛紫）
        const tg = ctx.createLinearGradient(x - w / 2, topY, x + w / 2, topY);
        tg.addColorStop(0.0, '#6a566e');
        tg.addColorStop(0.45, '#4b3d5c');
        tg.addColorStop(1.0, '#2a223d');
        ctx.fillStyle = tg;
        ctx.fillRect(x - w / 2, topY, w, h + 18);

        // 细微石块水平砌缝线
        ctx.strokeStyle = 'rgba(24, 18, 38, 0.35)';
        ctx.lineWidth = 1.2;
        for (let sy = topY + 22; sy < baseY; sy += 22) {
          ctx.beginPath();
          ctx.moveTo(x - w / 2, sy);
          ctx.lineTo(x + w / 2, sy);
          ctx.stroke();
        }

        // 顶部城垛齿饰 (Battlements)
        ctx.fillStyle = '#5c4b68';
        for (let b = -w / 2; b < w / 2; b += 14) {
          ctx.fillRect(x + b, topY - 8, 8, 9);
        }

        // 悬挑哥特小角楼 (Corbelled Turrets)
        if (hasTurrets) {
          for (const sgn of [-1, 1]) {
            const tx = x + sgn * (w * 0.52);
            ctx.fillStyle = '#473957';
            ctx.fillRect(tx - 11, topY + 14, 22, 58);
            ctx.fillStyle = '#252647';
            ctx.beginPath();
            ctx.moveTo(tx - 15, topY + 14);
            ctx.lineTo(tx, topY - 28);
            ctx.lineTo(tx + 15, topY + 14);
            ctx.closePath();
            ctx.fill();
            ctx.fillStyle = '#ffe18c';
            ctx.fillRect(tx - 3, topY + 28, 6, 14);
          }
        }

        // 青石板深蓝锥形尖顶与鎏金风标塔尖
        const sg = ctx.createLinearGradient(x - w * 0.5, topY, x + w * 0.5, topY);
        sg.addColorStop(0.0, '#3a466e');
        sg.addColorStop(0.55, '#252c4d');
        sg.addColorStop(1.0, '#171b33');
        ctx.fillStyle = sg;
        ctx.beginPath();
        ctx.moveTo(x - w * 0.62, topY - 4);
        ctx.lineTo(x, topY - spireH);
        ctx.lineTo(x + w * 0.62, topY - 4);
        ctx.closePath();
        ctx.fill();
        ctx.strokeStyle = '#f2cc6e';
        ctx.lineWidth = 2.4;
        ctx.beginPath();
        ctx.moveTo(x, topY - spireH);
        ctx.lineTo(x, topY - spireH - 22);
        ctx.stroke();

        // 标志性发光【哥特玫瑰花窗】与暖烛尖拱长窗
        if (hasRose) {
          const ry = topY + 62;
          const rg = ctx.createRadialGradient(x, ry, 2, x, ry, 24);
          rg.addColorStop(0, '#fff6d2');
          rg.addColorStop(0.65, '#ffbe62');
          rg.addColorStop(1, '#d46a4a');
          ctx.fillStyle = rg;
          ctx.beginPath();
          ctx.arc(x, ry, 22, 0, TAU);
          ctx.fill();
          ctx.strokeStyle = '#332844';
          ctx.lineWidth = 2.2;
          ctx.stroke();
          for (let sp = 0; sp < 8; sp++) {
            const a = (sp / 8) * TAU;
            ctx.beginPath();
            ctx.moveTo(x, ry);
            ctx.lineTo(x + Math.cos(a) * 22, ry + Math.sin(a) * 22);
            ctx.stroke();
          }
        }

        // 温暖烛光哥特尖拱长窗列
        const winStartY = hasRose ? topY + 114 : topY + 42;
        for (let wy = winStartY; wy < baseY - 38; wy += 62) {
          const cols = w > 95 ? [-22, 0, 22] : [-13, 13];
          for (const ox of cols) {
            ctx.fillStyle = '#ffdf8c';
            ctx.beginPath();
            ctx.roundRect(x + ox - 6.5, wy, 13, 30, [6.5, 6.5, 1, 1]);
            ctx.fill();
            ctx.strokeStyle = '#2d233d';
            ctx.lineWidth = 1.4;
            ctx.stroke();
          }
        }
      };

      drawGothicTower(742, 622, 68, 225, 108, false, false);
      drawGothicTower(1208, 622, 66, 215, 104, false, false);
      drawGothicTower(848, 622, 92, 305, 142, false, true);
      drawGothicTower(1118, 622, 86, 275, 128, false, false);
      drawGothicTower(982, 622, 134, 368, 178, true, true);

      // 城堡山脚下错落温馨的【欧式尖顶童话石屋村落】（暖黄窗灯与烟囱，纯原创零商标）
      const cottages = [
        [102, 695, 118, 78, '#534054'], [228, 708, 96, 65, '#624856'],
        [1465, 702, 112, 72, '#584458'], [1585, 686, 126, 88, '#4c3c52'], [1720, 706, 104, 68, '#604958'],
      ];
      for (const [vx, vy, vw, vh, col] of cottages) {
        ctx.fillStyle = col;
        ctx.fillRect(vx, vy, vw, vh);
        ctx.fillStyle = '#2a223a';
        ctx.beginPath();
        ctx.moveTo(vx - 10, vy + 2);
        ctx.lineTo(vx + vw * 0.5, vy - 46);
        ctx.lineTo(vx + vw + 10, vy + 2);
        ctx.closePath();
        ctx.fill();
        // 温暖发亮的小屋窗格
        ctx.fillStyle = '#ffe08e';
        for (let wx = vx + 18; wx < vx + vw - 22; wx += 34) {
          ctx.fillRect(wx, vy + 22, 16, 22);
        }
      }

      // 4. 魔法石板主题广场与两侧复古铸铁暖光街灯
      const plaza = ctx.createLinearGradient(0, 768, 0, 1080);
      plaza.addColorStop(0.0, '#3a2d4c');
      plaza.addColorStop(0.5, '#282038');
      plaza.addColorStop(1.0, '#181324');
      ctx.fillStyle = plaza;
      ctx.fillRect(0, 768, 1920, 312);

      ctx.strokeStyle = 'rgba(218, 186, 164, 0.12)';
      ctx.lineWidth = 1.6;
      for (let py = 794; py < 1080; py += 28) {
        ctx.beginPath();
        ctx.moveTo(0, py);
        ctx.lineTo(1920, py);
        ctx.stroke();
      }
      for (let i = -8; i <= 8; i++) {
        ctx.beginPath();
        ctx.moveTo(960 + i * 105, 768);
        ctx.lineTo(960 + i * 175, 1080);
        ctx.stroke();
      }

      const stoneRand=createRng(297);
      for(let i=0;i<1840;i++){
        ctx.fillStyle=i%2?'rgba(239,194,165,.105)':'rgba(138,128,152,.08)';
        ctx.fillRect(stoneRand()*1920,768+stoneRand()*312,stoneRand()*19,1.3);
      }
      for(const lx of [195,1725]){
        wash(ctx,lx,819,156,75,'#ffb85a',.38);
        wash(ctx,lx,939,56,196,'#ffdfa5',.16);
      }
      for (const lx of [195, 1725]) {
        ctx.fillStyle = '#181424';
        ctx.fillRect(lx - 5, 610, 10, 188);
        const lg = ctx.createRadialGradient(lx, 598, 2, lx, 598, 66);
        lg.addColorStop(0, '#fff9df');
        lg.addColorStop(0.35, 'rgba(255, 206, 122, 0.72)');
        lg.addColorStop(1, 'rgba(255, 174, 82, 0)');
        ctx.fillStyle = lg;
        ctx.beginPath();
        ctx.arc(lx, 598, 66, 0, TAU);
        ctx.fill();
        ctx.fillStyle = '#fff5cf';
        ctx.beginPath();
        ctx.arc(lx, 598, 11, 0, TAU);
        ctx.fill();
      }
    },
  });

  // 2. 北京【大兴机场】凤凰展翅放射状蜂巢流金曲面采光穹顶与雕塑 C 型巨柱大厅 (1920x1080)
  const daxingPhoenixHall = bakeAtelierLayer({
    seed: 20260311,
    paper: {
      baseColor: '#f8ebd6',
      tintColor: '#e4ceb4',
      mode: 'cinema',
      grainStrength: 0.54,
      vignette: 0.16,
    },
    over2D: (ctx) => {
      // 1. 流光香槟金与象牙白交织的自由曲面巨型凤凰屋盖
      const domeGlow = ctx.createRadialGradient(960, 78, 35, 960, 235, 1120);
      domeGlow.addColorStop(0.0, '#ffffff');
      domeGlow.addColorStop(0.24, '#fef0d2');
      domeGlow.addColorStop(0.56, '#e2ba8c');
      domeGlow.addColorStop(0.86, '#b88558');
      domeGlow.addColorStop(1.0, '#8d5f3e');
      ctx.fillStyle = domeGlow;
      ctx.fillRect(0, 0, 1920, 785);

      // 2. 标志性【中央六瓣凤凰星芒天窗】与放射状六大指廊采光带
      ctx.save();
      // 六条璀璨日光采光流线长廊自中央六角天窗向四周舒展
      const rayAngles = [-0.28, -0.82, -2.32, -2.86, 0.34, 2.80];
      for (const ang of rayAngles) {
        ctx.strokeStyle = 'rgba(255, 252, 244, 0.72)';
        ctx.lineWidth = 22;
        ctx.beginPath();
        ctx.moveTo(960, 88);
        ctx.lineTo(960 + Math.cos(ang) * 1100, 88 + Math.sin(ang) * 520);
        ctx.stroke();
      }

      // 中央六边形星芒采光天窗（内含精致空间三角网格）
      ctx.fillStyle = 'rgba(255, 254, 248, 0.94)';
      ctx.strokeStyle = '#d4a36e';
      ctx.lineWidth = 5;
      ctx.beginPath();
      for (let h = 0; h < 6; h++) {
        const ang = (h / 6) * TAU;
        const hx = 960 + Math.cos(ang) * 245;
        const hy = 92 + Math.sin(ang) * 76;
        if (h === 0) ctx.moveTo(hx, hy);
        else ctx.lineTo(hx, hy);
      }
      ctx.closePath();
      ctx.fill();
      ctx.stroke();

      // 天窗内部六芒星白色钢肋
      ctx.strokeStyle = 'rgba(206, 162, 114, 0.52)';
      ctx.lineWidth = 2.2;
      for (let h = 0; h < 6; h++) {
        const ang = (h / 6) * TAU;
        ctx.beginPath();
        ctx.moveTo(960, 92);
        ctx.lineTo(960 + Math.cos(ang) * 245, 92 + Math.sin(ang) * 76);
        ctx.stroke();
      }
      ctx.restore();

      // 3. 标志性大兴机场【白色自由曲面 C 型雕塑巨柱】（含流畅立体受光曲面与顶部漏斗采光口）
      for (const sgn of [-1, 1]) {
        const colGrad = ctx.createLinearGradient(960 + sgn * 240, 100, 960 + sgn * 720, 785);
        colGrad.addColorStop(0.0, '#fffdf9');
        colGrad.addColorStop(0.38, '#f4e8d8');
        colGrad.addColorStop(0.76, '#d9bfa0');
        colGrad.addColorStop(1.0, '#b5926e');
        ctx.fillStyle = colGrad;
        ctx.beginPath();
        ctx.moveTo(960 + sgn * 185, 88);
        ctx.bezierCurveTo(960 + sgn * 485, 195, 960 + sgn * 568, 480, 960 + sgn * 492, 785);
        ctx.lineTo(960 + sgn * 650, 785);
        ctx.bezierCurveTo(960 + sgn * 688, 460, 960 + sgn * 740, 200, 960 + sgn * 960, 115);
        ctx.lineTo(960 + sgn * 960, 0);
        ctx.lineTo(960 + sgn * 185, 0);
        ctx.closePath();
        ctx.fill();

        // C 型柱内侧优美柔白流线高光边
        ctx.strokeStyle = 'rgba(255, 255, 255, 0.78)';
        ctx.lineWidth = 4;
        ctx.beginPath();
        ctx.moveTo(960 + sgn * 185, 88);
        ctx.bezierCurveTo(960 + sgn * 485, 195, 960 + sgn * 568, 480, 960 + sgn * 492, 785);
        ctx.stroke();
      }

      // 4. 穹顶精细香槟金三角形蜂巢空间网架肋线
      ctx.strokeStyle = 'rgba(255, 252, 246, 0.56)';
      ctx.lineWidth = 3.2;
      for (let rib = -7; rib <= 7; rib++) {
        ctx.beginPath();
        ctx.moveTo(960 + rib * 34, 90);
        ctx.bezierCurveTo(960 + rib * 98, 265, 960 + rib * 150, 485, 960 + rib * 212, 785);
        ctx.stroke();
      }
      ctx.strokeStyle = 'rgba(176, 122, 74, 0.30)';
      ctx.lineWidth = 2.4;
      for (let ring = 1; ring <= 5; ring++) {
        const ry = 104 + ring * 116;
        ctx.beginPath();
        ctx.moveTo(0, ry + 54);
        ctx.quadraticCurveTo(960, ry - 48, 1920, ry + 54);
        ctx.stroke();
      }

      // 5. 远景透明玻璃幕墙外清朗北京蓝天、二层曲线白色出发连廊与安检门框群
      ctx.fillStyle = 'rgba(196, 224, 246, 0.45)';
      ctx.fillRect(540, 520, 840, 265);
      ctx.save();
      const terminal=ctx.createLinearGradient(0,520,0,785);
      terminal.addColorStop(0,'#8fbbd0');terminal.addColorStop(.48,'#e2eded');
      terminal.addColorStop(1,'#90a0ab');
      ctx.fillStyle=terminal;ctx.fillRect(540,520,840,265);
      const towerRand=createRng(882);
      for(let x=550;x<1370;x+=42){
        const h=18+towerRand()*62;
        ctx.fillStyle='#b6cad0';ctx.fillRect(x,627-h,39,h);
        ctx.fillStyle='#eff4ef';ctx.fillRect(x+3,631-h,32,4);
      }
      for(let x=540;x<=1380;x+=70){
        ctx.fillStyle='#eeeae1';ctx.fillRect(x,520,5,265);
        ctx.fillStyle='#728797';ctx.fillRect(x+5,520,2,265);
        ctx.fillStyle='rgba(255,255,255,.3)';
        ctx.beginPath();ctx.moveTo(x+46,520);ctx.lineTo(x+67,520);
        ctx.lineTo(x+21,641);ctx.lineTo(x,641);ctx.fill();
      }
      for(let y=520;y<786;y+=44){
        ctx.fillStyle='#adacaa';ctx.fillRect(540,y,840,2);
      }
      wash(ctx,791,577,330,180,'#fff5ce',.58);
      ctx.restore();
      // 二层流线型洁白悬挑夹层与无框玻璃栏板
      ctx.fillStyle = '#f5efe6';
      ctx.fillRect(0, 650, 1920, 22);
      ctx.fillStyle = 'rgba(255, 252, 246, 0.46)';
      ctx.fillRect(0, 594, 1920, 56);
      ctx.strokeStyle = 'rgba(154, 134, 114, 0.45)';
      ctx.lineWidth = 2.6;
      ctx.beginPath();
      ctx.moveTo(0, 594);
      ctx.lineTo(1920, 594);
      ctx.stroke();

      // 安检出发口整齐简约玻璃闸道与微蓝/琥珀引导灯柱（0 商业商标）
      for (let g = 0; g < 6; g++) {
        const gx = 615 + g * 138;
        ctx.fillStyle = '#ebe4d8';
        ctx.beginPath();
        ctx.roundRect(gx - 18, 692, 36, 94, 6);
        ctx.fill();
        ctx.fillStyle = '#4aa8e0';
        ctx.fillRect(gx - 12, 706, 24, 6);
      }

      // 6. 镜面水磨石大厅地板、透视缝线与温暖穹顶倒影光柱
      const floor = ctx.createLinearGradient(0, 785, 0, 1080);
      floor.addColorStop(0.0, '#f0e8dd');
      floor.addColorStop(0.55, '#dfd4c5');
      floor.addColorStop(1.0, '#c8bba9');
      ctx.fillStyle = floor;
      ctx.fillRect(0, 785, 1920, 295);

      const floorGlow = ctx.createRadialGradient(960, 800, 35, 960, 910, 620);
      floorGlow.addColorStop(0, 'rgba(255, 244, 214, 0.62)');
      floorGlow.addColorStop(1, 'rgba(255, 232, 188, 0)');
      ctx.fillStyle = floorGlow;
      ctx.fillRect(220, 785, 1480, 295);

      ctx.strokeStyle = 'rgba(148, 134, 118, 0.22)';
      ctx.lineWidth = 1.6;
      for (let fx = -7; fx <= 7; fx++) {
        ctx.beginPath();
        ctx.moveTo(960 + fx * 110, 785);
        ctx.lineTo(960 + fx * 210, 1080);
        ctx.stroke();
      }
      ctx.save();ctx.beginPath();ctx.rect(0,785,1920,295);ctx.clip();
      for (const y of [803,831,874,936,1028]){
        ctx.fillStyle='rgba(147,123,98,.19)';ctx.fillRect(0,y,1920,2);
        ctx.fillStyle='rgba(255,253,244,.58)';ctx.fillRect(0,y+2,1920,2);
      }
      for(let x=540;x<1380;x+=70){
        ctx.fillStyle='rgba(255,249,226,.31)';
        ctx.beginPath();ctx.moveTo(x,785);ctx.lineTo(x+61,785);
        ctx.lineTo(x+95+(x-960)*.86,1080);ctx.lineTo(x+(x-960)*.86,1080);ctx.fill();
      }
      for(let x=615;x<=1310;x+=138){
        wash(ctx,x,787,43,114,'#899dae',.38);
      }
      wash(ctx,450,785,240,102,'#996d4e',.28);
      wash(ctx,1490,785,240,102,'#996d4e',.28);
      ctx.restore();
      wash(ctx,957,129,566,300,'#fffbe7',.49);
    },
  });

  return {
    spark: bake2DLayer(40,40,g=>{
      const halo=g.createRadialGradient(20,20,0,20,20,20);
      halo.addColorStop(0,'#fff7c3');
      halo.addColorStop(.19,'#ffda73');
      halo.addColorStop(.35,'rgba(255,189,67,.48)');
      halo.addColorStop(1,'rgba(255,164,43,0)');
      g.fillStyle=halo;g.fillRect(0,0,40,40);
    }),
    magicParkBg,
    daxingPhoenixHall,
  };
}

/** 挥动魔杖迸发的螺旋金色星火轨迹与欢庆彩带 */
function drawWandMagicRibbons(ctx, t, spark, alpha = 1) {
  if (alpha <= 0.01) return;
  ctx.save();
  ctx.globalAlpha = alpha;
  ctx.globalCompositeOperation = 'screen';

  const dust=createRng(312);
  ctx.globalCompositeOperation='source-over';
  for(const dir of [-1,1])for(let i=0;i<155;i++){
    const u=(i/155+t*.36)%1;
    const x=960+dir*(52+300*u+45*Math.sin(7*u-t*2)*u)+(dust()-.5)*u*38;
    const y=575-355*u+Math.sin(i*27)*u*21;
    ctx.globalAlpha=alpha*(1-u*u)*(.5+dust()*.5);
    const radius=7+dust()*13;
    ctx.drawImage(spark,x-radius,y-radius,2*radius,2*radius);
  }
  ctx.shadowBlur=0;ctx.globalAlpha=alpha;

  // 飘舞缤纷庆典彩带碎纸
  const rng = createRng(4143);
  const colors = ['#ffd86b', '#ff8aa4', '#7ce0ff', '#fff4cc', '#b8f2a6'];
  for (let i = 0; i < 42; i++) {
    const px = 380 + rng() * 1160 + Math.sin(t * 2.5 + i) * 35;
    const py = 165 + ((rng() * 540 + t * 85) % 540);
    ctx.fillStyle = colors[i % colors.length];
    ctx.save();
    ctx.translate(px, py);
    ctx.rotate(t * 3 + i);
    ctx.fillRect(-5.5, -2.5, 11, 5);
    ctx.restore();
  }
  ctx.restore();
}

export function renderAt(ctx, clock, layers, sub) {
  const { localBar, spanBars, t } = clock;
  const airportMix = Number(localBar>=2.2);

  if (airportMix < 0.995) {
    ctx.drawImage(layers.magicParkBg, 0, 0);

    // 过山车大回环上动态疾驰的发光暖灯列车尾迹！
    ctx.save();
    ctx.globalAlpha = 1 - airportMix;
    const loopAng = (t * 2.4) % TAU;
    for (let car = 0; car < 4; car++) {
      const a = loopAng - car * 0.16;
      const cx = 365 + Math.cos(a) * 132;
      const cy = 456 + Math.sin(a) * 132;
      ctx.fillStyle = car === 0 ? '#fff6cc' : '#ffba66';
      ctx.beginPath();
      ctx.arc(cx, cy, car === 0 ? 7.5 : 5.5, 0, TAU);
      ctx.fill();
    }
    ctx.restore();

    drawWandMagicRibbons(ctx, t, layers.spark, 1 - airportMix);
    drawFloatingStardust(ctx, t * 1.9, {
      x: 420,
      y: 190,
      w: 1080,
      h: 580,
      count: 102,
      palette: ['#fff6d2', '#ffd475', '#ffa86b', '#a8e2ff'],
      alpha: (1 - airportMix) * 0.94,
      seed: 1010,
    });

    drawCouple(ctx, {
      x: 960,
      y: 942,
      scale: 1.08,
      spacing: 112,
      season: 'wizard_spring',
      interaction: 'cheer_together',
      latiaoProp: 'wand',
      shiwuProp: 'wand',
      wind: 0.44,
      alpha: 1 - airportMix,
      t,
    });
  }

  if (airportMix > 0.005) {
    ctx.save();
    ctx.globalAlpha = airportMix;
    ctx.drawImage(layers.daxingPhoenixHall, 0, 0);

    drawTransitSignboard(ctx, {
      variant: 'airport-board',
      x: 960,
      y: 215,
      scale: 1.24,
      primaryText: sub.signage.daxingAirport,
      subText: sub.signage.daxingAirportEn,
    });

    const departU = smootherstep(2.25, 3.85, localBar);
    const girlX = lerp(1075, 1265, departU);
    drawCharacter(ctx, 'shiwu', {
      x: 785,
      y: 936,
      scale: 1.08,
      season: 'early_spring',
      action: 'wave',
      facing: 1,
      wind: 0.14,
      t,
    });
    drawCharacter(ctx, 'latiao', {
      x: girlX,
      prop: 'travel_case',
      y: 936,
      scale: 1.08,
      season: 'early_spring',
      action: 'wave',
      facing: -1,
      wind: 0.16,
      t,
      phaseOffset: 0.65,
    });

    // Bar 44.4–45：巨型凤凰穹顶幕墙折射明媚初夏暖阳，无缝切入五月合肥
    const summerFlash = smoothstep(3.42, 3.98, localBar);
    if (summerFlash > 0.01) {
      const sunGlare = ctx.createRadialGradient(960, 260, 40, 960, 460, 1280);
      sunGlare.addColorStop(0, `rgba(255, 252, 232, ${summerFlash * 0.72})`);
      sunGlare.addColorStop(1, `rgba(255, 232, 182, ${summerFlash * 0.35})`);
      ctx.fillStyle = sunGlare;
      ctx.fillRect(0, 0, 1920, 1080);
    }
    ctx.restore();
  }

  }
