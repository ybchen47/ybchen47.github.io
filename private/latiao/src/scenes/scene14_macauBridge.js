/**
 * 【阶段 3 · 第三批重点核查幕 · 精修版】第 14 幕：澳门金光与港珠澳大桥 (`src/scenes/scene14_macauBridge.js`)
 * Bar 61–65 (8.0s, 2026.09)
 *
 * 重点核查项与红线：
 * - Bar 61–62 (localBar 0..1.05)：博物馆级五层巴洛克花岗岩雕刻**大三巴牌坊**（十对壁柱、巴洛克卷涡、
 *   圆拱雕塑壁龛与大石阶）+ 南欧彩绘葡式骑楼老街（百叶木窗、铁艺花台与盛放三角梅）纵深尽头魔幻拔地而起
 *   钻石棱面**新葡京金色盛放莲花高塔**（古今同框，0 商业/赌场商标）；
 * - Bar 62–63 (localBar 1.05..2.2)：华丽十二星座藻井金顶大理石穹顶大厅，金色天光倾泻，璀璨**黄金树**
 *   从地面中央缓缓升起舒展繁茂金叶，漫天旋转金箔粒子映亮两人仰望侧脸；
 * - Bar 63–65 (localBar 2.2..4.0)：金箔化作伶仃洋海面碎金，宽幅跨海公路桥面贯通海天，
 *   香槟金原创跨海穿梭巴士载着十五与辣条沿着【港珠澳大桥】“中国结”主塔与“中华白海豚”斜拉桥塔驶向远方香港。
 */

import { TAU, lerp, smoothstep, smootherstep, createRng } from '../beat/timeline.js';
import { bakeAtelierLayer } from '../kit/atelier.js';
import { drawGoldenTree, drawVolumetricCloud } from '../kit/landmarks.js';

import { drawCharacter, drawCouple } from '../rig/couple.js';

export function initScene() {
  // 1. 澳门南欧彩绘水彩：大三巴牌坊石雕立面 + 葡式老街纵深尽头新葡京金色莲花高塔 (1920x1080)
  const macauStreetBg = bakeAtelierLayer({
    seed: 20260914,
    paper: {
      baseColor: '#d9ecfb',
      tintColor: '#f8ecd4',
      mode: 'watercolor',
      grainStrength: 0.82,
      vignette: 0.16,
    },
    under2D: (ctx) => {
      const sky = ctx.createLinearGradient(0, 0, 0, 795);
      sky.addColorStop(0.0, '#3e89cf');
      sky.addColorStop(0.48, '#8cc8ef');
      sky.addColorStop(0.78, '#dfeef8');
      sky.addColorStop(1.0, '#fae8ca');
      ctx.fillStyle = sky;
      ctx.fillRect(0, 0, 1920, 795);
    },
    drawBrush: (b) => {
      b.noStroke();
      b.fill('#f0c878', 54);
      b.fillBleed(0.45);
      b.circle(960, 460, 280);
    },
    over2D: (ctx) => {
      const rngStreet = createRng(20260914);

      // 晴空柔和立体南国流云与斜射暖阳天光
      const sunGlow = ctx.createRadialGradient(340, 120, 20, 340, 140, 560);
      sunGlow.addColorStop(0.0, 'rgba(255, 250, 224, 0.56)');
      sunGlow.addColorStop(0.45, 'rgba(255, 232, 178, 0.18)');
      sunGlow.addColorStop(1.0, 'rgba(255, 228, 172, 0)');
      ctx.fillStyle = sunGlow;
      ctx.fillRect(0, 0, 1100, 620);

      drawVolumetricCloud(ctx, 270, 126, 1.08, { top: '#ffffff', mid: '#f6f9fd', shadow: '#c9dcef', alpha: 0.94 });
      drawVolumetricCloud(ctx, 1540, 122, 1.16, { top: '#ffffff', mid: '#f4f8fc', shadow: '#c8dbef', alpha: 0.94 });
      drawVolumetricCloud(ctx, 735, 198, 0.72, { top: '#fffdf8', mid: '#f5f1e8', shadow: '#d2dae6', alpha: 0.78 });
      drawVolumetricCloud(ctx, 1225, 214, 0.64, { top: '#fffdf8', mid: '#f2f5fa', shadow: '#cfd9e8', alpha: 0.72 });

      // 远景澳门半岛苍翠山丘轮廓（大炮台/东望洋山绿意，消除地平线空洞）
      ctx.fillStyle = '#92b6b0';
      ctx.beginPath();
      ctx.moveTo(460, 790);
      ctx.quadraticCurveTo(640, 650, 815, 704);
      ctx.quadraticCurveTo(960, 676, 1125, 692);
      ctx.quadraticCurveTo(1285, 646, 1450, 790);
      ctx.closePath();
      ctx.fill();

      // === 正中远景拔地而起：新葡京钻石棱面【金色盛放莲花高塔】（纯建筑雕塑，0 商标文字） ===
      const lx = 960;
      const baseY = 748;
      ctx.save();

      // 背后金色晴空大气光晕
      const lotusHalo = ctx.createRadialGradient(lx, 340, 34, lx, 360, 370);
      lotusHalo.addColorStop(0, 'rgba(255, 246, 200, 0.54)');
      lotusHalo.addColorStop(0.55, 'rgba(255, 224, 146, 0.18)');
      lotusHalo.addColorStop(1, 'rgba(255, 224, 136, 0)');
      ctx.fillStyle = lotusHalo;
      ctx.beginPath();
      ctx.arc(lx, 360, 370, 0, TAU);
      ctx.fill();

      // 底座标志性万象球多面切割金色莲蛋基座（含深古铜暗部与斜向钻石网格幕墙）
      const traceEgg = () => {
        ctx.beginPath();
        ctx.ellipse(lx, baseY - 76, 142, 96, 0, 0, TAU);
      };
      const eggGrad = ctx.createRadialGradient(lx - 44, baseY - 106, 16, lx + 8, baseY - 72, 152);
      eggGrad.addColorStop(0.0, '#fffbe0');
      eggGrad.addColorStop(0.28, '#f5cc62');
      eggGrad.addColorStop(0.62, '#c88c28');
      eggGrad.addColorStop(0.88, '#875516');
      eggGrad.addColorStop(1.0, '#4f2f0b');
      traceEgg();
      ctx.fillStyle = eggGrad;
      ctx.fill();

      ctx.save();
      traceEgg();
      ctx.clip();
      // 左侧天光反射与右侧暖金折射棱面
      ctx.fillStyle = 'rgba(255, 252, 232, 0.22)';
      ctx.beginPath();
      ctx.ellipse(lx - 58, baseY - 94, 48, 72, -0.25, 0, TAU);
      ctx.fill();
      ctx.strokeStyle = 'rgba(72, 42, 12, 0.42)';
      ctx.lineWidth = 1.6;
      for (let d = -200; d <= 200; d += 22) {
        ctx.beginPath();
        ctx.moveTo(lx + d - 96, baseY - 178);
        ctx.lineTo(lx + d + 96, baseY + 32);
        ctx.moveTo(lx + d + 96, baseY - 178);
        ctx.lineTo(lx + d - 96, baseY + 32);
        ctx.stroke();
      }
      ctx.strokeStyle = 'rgba(255, 248, 214, 0.34)';
      ctx.lineWidth = 1;
      for (let d = -196; d <= 200; d += 22) {
        ctx.beginPath();
        ctx.moveTo(lx + d - 94, baseY - 178);
        ctx.lineTo(lx + d + 98, baseY + 32);
        ctx.stroke();
      }
      ctx.restore();
      traceEgg();
      ctx.strokeStyle = 'rgba(255, 238, 178, 0.55)';
      ctx.lineWidth = 1.6;
      ctx.stroke();

      // 多层精细钻石棱面金色莲瓣玻璃塔身（双面明暗折角 + 横向楼层分隔筋 + 天空反光条）
      const drawLotusPetal = (traceFn, ridgeFn, lightLeft = true) => {
        const pg = ctx.createLinearGradient(lx - 155, 100, lx + 155, baseY - 110);
        if (lightLeft) {
          pg.addColorStop(0.0, '#fff8d4');
          pg.addColorStop(0.32, '#f7ce5c');
          pg.addColorStop(0.68, '#c68822');
          pg.addColorStop(1.0, '#784a10');
        } else {
          pg.addColorStop(0.0, '#b57b1e');
          pg.addColorStop(0.38, '#f6cb5a');
          pg.addColorStop(0.68, '#ffeeb0');
          pg.addColorStop(1.0, '#804f12');
        }
        traceFn();
        ctx.fillStyle = pg;
        ctx.fill();

        ctx.save();
        traceFn();
        ctx.clip();
        // 玻璃幕墙细密横向楼层线与古铜暗槽
        for (let y = 104; y < baseY - 110; y += 14) {
          ctx.strokeStyle = y % 28 === 0 ? 'rgba(92, 54, 14, 0.34)' : 'rgba(255, 250, 224, 0.32)';
          ctx.lineWidth = y % 28 === 0 ? 1.4 : 1;
          ctx.beginPath();
          ctx.moveTo(lx - 190, y);
          ctx.lineTo(lx + 190, y);
          ctx.stroke();
        }
        // 斜向天空微蓝高光反射条（赋予真实金属玻璃幕墙质感）
        const skyGlint = ctx.createLinearGradient(lx - 140, 140, lx + 120, 480);
        skyGlint.addColorStop(0.0, 'rgba(210, 238, 255, 0)');
        skyGlint.addColorStop(0.45, 'rgba(224, 244, 255, 0.24)');
        skyGlint.addColorStop(0.55, 'rgba(255, 252, 230, 0.34)');
        skyGlint.addColorStop(1.0, 'rgba(210, 238, 255, 0)');
        ctx.fillStyle = skyGlint;
        ctx.fillRect(lx - 190, 90, 380, baseY - 190);
        ctx.restore();

        // 莲瓣中央折脊高光筋
        if (ridgeFn) {
          ctx.strokeStyle = 'rgba(255, 250, 222, 0.68)';
          ctx.lineWidth = 1.6;
          ridgeFn();
          ctx.stroke();
        }
        traceFn();
        ctx.strokeStyle = 'rgba(255, 246, 202, 0.78)';
        ctx.lineWidth = 1.6;
        ctx.stroke();
      };

      // 外层展翅金瓣 + 中层挺拔金瓣 + 内层护芯金瓣
      for (const sgn of [-1, 1]) {
        drawLotusPetal(
          () => {
            ctx.beginPath();
            ctx.moveTo(lx + sgn * 36, baseY - 126);
            ctx.quadraticCurveTo(lx + sgn * 188, 396, lx + sgn * 162, 204);
            ctx.quadraticCurveTo(lx + sgn * 72, 294, lx + sgn * 24, baseY - 126);
            ctx.closePath();
          },
          () => {
            ctx.beginPath();
            ctx.moveTo(lx + sgn * 30, baseY - 126);
            ctx.quadraticCurveTo(lx + sgn * 130, 355, lx + sgn * 162, 204);
          },
          sgn < 0
        );

        drawLotusPetal(
          () => {
            ctx.beginPath();
            ctx.moveTo(lx + sgn * 22, baseY - 138);
            ctx.quadraticCurveTo(lx + sgn * 122, 354, lx + sgn * 94, 136);
            ctx.quadraticCurveTo(lx + sgn * 34, 270, lx + sgn * 14, baseY - 138);
            ctx.closePath();
          },
          () => {
            ctx.beginPath();
            ctx.moveTo(lx + sgn * 18, baseY - 138);
            ctx.quadraticCurveTo(lx + sgn * 76, 310, lx + sgn * 94, 136);
          },
          sgn < 0
        );
      }

      // 中央高耸直指晴空的莲芯主塔身（左右双棱面明暗分明）
      drawLotusPetal(
        () => {
          ctx.beginPath();
          ctx.moveTo(lx - 42, baseY - 132);
          ctx.quadraticCurveTo(lx - 52, 314, lx, 96);
          ctx.quadraticCurveTo(lx + 52, 314, lx + 42, baseY - 132);
          ctx.closePath();
        },
        null,
        true
      );
      // 莲芯右侧微暗折射面
      ctx.save();
      ctx.beginPath();
      ctx.moveTo(lx, baseY - 132);
      ctx.lineTo(lx, 96);
      ctx.quadraticCurveTo(lx + 52, 314, lx + 42, baseY - 132);
      ctx.closePath();
      ctx.fillStyle = 'rgba(116, 70, 14, 0.24)';
      ctx.fill();
      ctx.restore();

      // 中央垂脊金亮筋与针尖塔顶双翼冠饰
      ctx.strokeStyle = '#fffbe4';
      ctx.lineWidth = 3;
      ctx.beginPath();
      ctx.moveTo(lx, baseY - 136);
      ctx.lineTo(lx, 48);
      ctx.stroke();
      ctx.strokeStyle = 'rgba(255, 246, 200, 0.78)';
      ctx.lineWidth = 1.6;
      for (const sgn of [-1, 1]) {
        ctx.beginPath();
        ctx.moveTo(lx + sgn * 12, 128);
        ctx.lineTo(lx + sgn * 4, 72);
        ctx.stroke();
      }
      ctx.restore();

      // === 中远景层叠澳门旧城街巷与红瓦洋楼群（让新葡京真正从密集老城天际线背后魔幻升起） ===
      const midTown = [
        { x: 696, y: 656, w: 66, h: 136, col: '#dfd3be', roof: '#b86852', wins: 3 },
        { x: 758, y: 678, w: 58, h: 114, col: '#e7cb9d', roof: '#c06b50', wins: 2 },
        { x: 812, y: 696, w: 64, h: 96, col: '#c6d6cd', roof: '#b4624c', wins: 3 },
        { x: 874, y: 716, w: 54, h: 76, col: '#e6c2b2', roof: '#b8654e', wins: 2 },
        { x: 928, y: 726, w: 64, h: 66, col: '#ded3c0', roof: '#ad604b', wins: 3 },
        { x: 990, y: 712, w: 58, h: 80, col: '#e7cf9e', roof: '#be6a50', wins: 2 },
        { x: 1046, y: 690, w: 62, h: 102, col: '#c3d5cb', roof: '#b5614b', wins: 3 },
        { x: 1104, y: 668, w: 64, h: 124, col: '#e5c1b0', roof: '#bc644e', wins: 3 },
        { x: 1160, y: 648, w: 56, h: 144, col: '#e7d5a8', roof: '#c2694f', wins: 2 },
      ];
      for (const mb of midTown) {
        ctx.fillStyle = mb.col;
        ctx.fillRect(mb.x, mb.y, mb.w, mb.h);
        // 建筑受光右侧阴影面
        ctx.fillStyle = 'rgba(74, 62, 56, 0.14)';
        ctx.fillRect(mb.x + mb.w * 0.72, mb.y, mb.w * 0.28, mb.h);
        // 红陶坡屋顶
        ctx.fillStyle = mb.roof;
        ctx.beginPath();
        ctx.moveTo(mb.x - 3, mb.y);
        ctx.lineTo(mb.x + 8, mb.y - 12);
        ctx.lineTo(mb.x + mb.w - 8, mb.y - 12);
        ctx.lineTo(mb.x + mb.w + 3, mb.y);
        ctx.closePath();
        ctx.fill();
        // 远景小窗格
        ctx.fillStyle = 'rgba(72, 78, 86, 0.42)';
        const stepW = (mb.w - 14) / mb.wins;
        for (let r = 0; r < 3; r++) {
          const wy = mb.y + 12 + r * 22;
          if (wy + 12 > 786) break;
          for (let c = 0; c < mb.wins; c++) {
            ctx.fillRect(mb.x + 8 + c * stepW, wy, stepW * 0.56, 13);
          }
        }
      }
      // 旧城街角层叠亚热带榕树绿荫
      const midTrees = [
        [744, 766, 28, '#4a7f5b'], [774, 772, 22, '#629a6f'],
        [846, 778, 19, '#538964'], [1072, 776, 22, '#4d825e'],
        [1112, 768, 28, '#5f966c'], [1158, 764, 30, '#477a57'],
      ];
      for (const [gx, gy, gr, gc] of midTrees) {
        ctx.fillStyle = gc;
        ctx.beginPath();
        ctx.arc(gx, gy, gr, 0, TAU);
        ctx.fill();
        ctx.fillStyle = 'rgba(255, 245, 200, 0.16)';
        ctx.beginPath();
        ctx.arc(gx - gr * 0.28, gy - gr * 0.28, gr * 0.56, 0, TAU);
        ctx.fill();
      }
      // 柔和空气透视薄雾（拉远新葡京与近景骑楼的空间纵深）
      const hazeGrad = ctx.createLinearGradient(0, 620, 0, 790);
      hazeGrad.addColorStop(0, 'rgba(248, 238, 220, 0)');
      hazeGrad.addColorStop(0.65, 'rgba(250, 236, 214, 0.24)');
      hazeGrad.addColorStop(1, 'rgba(246, 230, 204, 0.34)');
      ctx.fillStyle = hazeGrad;
      ctx.fillRect(540, 620, 840, 170);

      // === 左侧近中景：博物馆级五层巴洛克花岗岩雕刻【大三巴牌坊】、护城绿荫与大石阶 ===
      const px = 382;
      const py = 786;
      ctx.save();

      // 牌坊背后两侧大炮台石墙与茂密亚热带榕树绿荫
      ctx.fillStyle = '#9e927f';
      ctx.fillRect(px - 220, py - 148, 56, 148);
      ctx.fillRect(px + 168, py - 134, 54, 134);
      const banyanClusters = [
        [px - 196, py - 166, 38, '#3f734e'], [px - 164, py - 188, 34, '#568d61'],
        [px - 216, py - 132, 30, '#366544'], [px + 188, py - 156, 36, '#447953'],
        [px + 216, py - 126, 28, '#5d9568'], [px + 166, py - 182, 26, '#6da574'],
      ];
      for (const [tx, ty, tr, tc] of banyanClusters) {
        ctx.fillStyle = tc;
        ctx.beginPath();
        ctx.arc(tx, ty, tr, 0, TAU);
        ctx.fill();
        ctx.fillStyle = 'rgba(235, 248, 204, 0.16)';
        ctx.beginPath();
        ctx.arc(tx - tr * 0.25, ty - tr * 0.28, tr * 0.55, 0, TAU);
        ctx.fill();
      }

      // 花岗岩壁面温暖受光与风化渐层质感
      const stoneGrad = ctx.createLinearGradient(px - 188, py - 445, px + 188, py);
      stoneGrad.addColorStop(0.0, '#eae0ce');
      stoneGrad.addColorStop(0.45, '#d5c8b3');
      stoneGrad.addColorStop(0.82, '#baa992');
      stoneGrad.addColorStop(1.0, '#9c8c75');
      ctx.fillStyle = stoneGrad;
      ctx.strokeStyle = '#736552';
      ctx.lineWidth = 2;

      // 一二三层主体花岗岩石墙 + 右侧立体厚度面
      ctx.fillRect(px - 178, py - 248, 356, 248);
      ctx.strokeRect(px - 178, py - 248, 356, 248);
      ctx.fillStyle = '#8b7d68';
      ctx.fillRect(px + 178, py - 246, 10, 246);

      // 第四层中央内收巴洛克祭龛层
      ctx.fillStyle = stoneGrad;
      ctx.fillRect(px - 108, py - 340, 216, 92);
      ctx.strokeRect(px - 108, py - 340, 216, 92);

      // 第三至第四层两侧标志性巴洛克涡卷护耳 (Baroque Volutes) 与小方尖碑石球顶饰
      for (const sgn of [-1, 1]) {
        ctx.fillStyle = stoneGrad;
        ctx.beginPath();
        ctx.moveTo(px + sgn * 108, py - 336);
        ctx.bezierCurveTo(px + sgn * 148, py - 336, px + sgn * 148, py - 254, px + sgn * 176, py - 248);
        ctx.lineTo(px + sgn * 108, py - 248);
        ctx.closePath();
        ctx.fill();
        ctx.stroke();
        // 涡卷内阴刻螺旋浮雕线
        ctx.strokeStyle = 'rgba(104, 90, 72, 0.55)';
        ctx.lineWidth = 1.6;
        ctx.beginPath();
        ctx.arc(px + sgn * 128, py - 314, 11, 0, Math.PI * 1.5);
        ctx.stroke();
        ctx.beginPath();
        ctx.arc(px + sgn * 150, py - 266, 9, Math.PI * 0.5, TAU);
        ctx.stroke();

        // 顶部对称花岗岩小方尖碑与顶部石球
        ctx.strokeStyle = '#736552';
        ctx.lineWidth = 1.6;
        for (const [ox, oy, oh] of [[170, py - 248, 38], [108, py - 340, 32]]) {
          ctx.fillStyle = '#e4dac7';
          ctx.beginPath();
          ctx.moveTo(px + sgn * (ox - 6), oy);
          ctx.lineTo(px + sgn * ox, oy - oh);
          ctx.lineTo(px + sgn * (ox + 6), oy);
          ctx.closePath();
          ctx.fill();
          ctx.stroke();
          ctx.beginPath();
          ctx.arc(px + sgn * ox, oy - oh - 3.5, 3.8, 0, TAU);
          ctx.fill();
          ctx.stroke();
        }
      }

      // 第五层标志性巴洛克三角山花、内凹山墙浮雕太阳鸽徽与铸铁十字架
      ctx.fillStyle = stoneGrad;
      ctx.strokeStyle = '#736552';
      ctx.lineWidth = 2;
      ctx.beginPath();
      ctx.moveTo(px - 118, py - 340);
      ctx.lineTo(px, py - 432);
      ctx.lineTo(px + 118, py - 340);
      ctx.closePath();
      ctx.fill();
      ctx.stroke();
      // 内凹三角山花石框阴影
      ctx.fillStyle = 'rgba(92, 80, 64, 0.22)';
      ctx.beginPath();
      ctx.moveTo(px - 94, py - 348);
      ctx.lineTo(px, py - 418);
      ctx.lineTo(px + 94, py - 348);
      ctx.closePath();
      ctx.fill();
      // 山花内浮雕太阳放射光芒与圣鸽圆徽
      ctx.strokeStyle = 'rgba(246, 232, 198, 0.72)';
      ctx.lineWidth = 1.4;
      for (let ray = 0; ray < 12; ray++) {
        const ra = (ray / 12) * TAU;
        ctx.beginPath();
        ctx.moveTo(px + Math.cos(ra) * 14, py - 374 + Math.sin(ra) * 14);
        ctx.lineTo(px + Math.cos(ra) * 26, py - 374 + Math.sin(ra) * 26);
        ctx.stroke();
      }
      ctx.fillStyle = '#efe6d4';
      ctx.beginPath();
      ctx.arc(px, py - 374, 15, 0, TAU);
      ctx.fill();
      ctx.strokeStyle = '#82725c';
      ctx.lineWidth = 1.6;
      ctx.stroke();
      // 铁十字架顶饰
      ctx.strokeStyle = '#4e453b';
      ctx.lineWidth = 3.2;
      ctx.beginPath();
      ctx.moveTo(px, py - 432);
      ctx.lineTo(px, py - 466);
      ctx.moveTo(px - 12, py - 452);
      ctx.lineTo(px + 12, py - 452);
      ctx.stroke();

      // 细密花岗岩石块错缝灰线与风化色斑纹理
      ctx.strokeStyle = 'rgba(110, 96, 78, 0.26)';
      ctx.lineWidth = 1;
      for (let row = 0; row < 11; row++) {
        const sy = py - 242 + row * 22;
        ctx.beginPath();
        ctx.moveTo(px - 178, sy);
        ctx.lineTo(px + 178, sy);
        ctx.stroke();
        const stagger = (row % 2) * 18;
        for (let sx = px - 160 + stagger; sx < px + 174; sx += 36) {
          ctx.beginPath();
          ctx.moveTo(sx, sy);
          ctx.lineTo(sx, sy + 22);
          ctx.stroke();
        }
      }
      for (let w = 0; w < 26; w++) {
        const wx = px - 166 + rngStreet() * 332;
        const wy = py - 240 + rngStreet() * 224;
        ctx.fillStyle = w % 2 === 0 ? 'rgba(98, 86, 68, 0.12)' : 'rgba(255, 250, 236, 0.14)';
        ctx.fillRect(wx, wy, 14 + rngStreet() * 20, 8 + rngStreet() * 10);
      }

      // 十对成双古典凹槽科林斯壁柱（含雕刻柱头、柱身竖槽与右侧投影）
      const pilasterXs = [-166, -138, -68, -42, 42, 68, 138, 166];
      for (const ox of pilasterXs) {
        // 柱身右侧落地投影
        ctx.fillStyle = 'rgba(72, 62, 48, 0.22)';
        ctx.fillRect(px + ox + 6, py - 242, 5, 240);
        // 柱身受光石面
        ctx.fillStyle = '#ede4d4';
        ctx.fillRect(px + ox - 6, py - 242, 12, 240);
        ctx.fillStyle = '#a89982';
        ctx.fillRect(px + ox + 2, py - 242, 4, 240);
        // 柱身细竖凹槽
        ctx.strokeStyle = 'rgba(112, 98, 80, 0.35)';
        ctx.lineWidth = 0.9;
        ctx.beginPath();
        ctx.moveTo(px + ox - 2, py - 232);
        ctx.lineTo(px + ox - 2, py - 8);
        ctx.stroke();
        // 一层与二层科林斯雕花柱头
        for (const cy of [py - 122, py - 242]) {
          ctx.fillStyle = '#f2e9d8';
          ctx.fillRect(px + ox - 9, cy, 18, 9);
          ctx.strokeStyle = '#8b7b65';
          ctx.lineWidth = 1;
          ctx.strokeRect(px + ox - 9, cy, 18, 9);
        }
      }
      // 四层小壁柱与柱头
      for (const ox of [-92, -66, 66, 92]) {
        ctx.fillStyle = '#ede4d4';
        ctx.fillRect(px + ox - 5, py - 336, 10, 86);
        ctx.fillStyle = '#a6967f';
        ctx.fillRect(px + ox + 2, py - 336, 3, 86);
        ctx.fillStyle = '#f3ead9';
        ctx.fillRect(px + ox - 7, py - 336, 14, 7);
      }

      // 横向雕花突出石檐口（带齿饰块与深邃檐底投影阴影）
      for (const [ey, ew, eh] of [[py - 128, 376, 14], [py - 250, 382, 16], [py - 344, 238, 12]]) {
        ctx.fillStyle = 'rgba(66, 56, 44, 0.38)';
        ctx.fillRect(px - ew * 0.5 + 2, ey + eh, ew, 9);
        ctx.fillStyle = '#f0e7d6';
        ctx.fillRect(px - ew * 0.5, ey, ew, eh);
        ctx.fillStyle = '#d4c6b0';
        ctx.fillRect(px - ew * 0.5, ey + eh - 4, ew, 4);
        ctx.strokeStyle = '#82735f';
        ctx.lineWidth = 1.4;
        ctx.strokeRect(px - ew * 0.5, ey, ew, eh);
        // 细密檐口古典齿饰块
        ctx.fillStyle = 'rgba(116, 102, 84, 0.42)';
        for (let dx = px - ew * 0.5 + 6; dx < px + ew * 0.5 - 6; dx += 12) {
          ctx.fillRect(dx, ey + eh, 6, 4);
        }
      }

      // 底层三座深邃圆拱花岗岩门洞（含拱券浮雕线脚、拱心石与幽暗内景）
      for (const [ox, w, h] of [[-102, 46, 90], [0, 64, 112], [102, 46, 90]]) {
        const doorGrad = ctx.createLinearGradient(px + ox, py - h, px + ox, py);
        doorGrad.addColorStop(0, '#3a322a');
        doorGrad.addColorStop(1, '#5d5246');
        ctx.fillStyle = doorGrad;
        ctx.beginPath();
        ctx.roundRect(px + ox - w / 2, py - h, w, h, [w / 2, w / 2, 0, 0]);
        ctx.fill();
        ctx.strokeStyle = '#f2eadb';
        ctx.lineWidth = 3.2;
        ctx.stroke();
        // 拱顶拱心石浮雕
        ctx.fillStyle = '#f4ecdc';
        ctx.fillRect(px + ox - 5, py - h - 4, 10, 11);
      }
      // 二三四层精致圣像雕塑壁龛（带巴洛克三角/弧形门楣与青铜圣像剪影）
      const niches = [
        [-102, py - 216, 36, 60, true], [0, py - 224, 46, 70, false], [102, py - 216, 36, 60, true],
        [0, py - 320, 38, 58, false],
      ];
      for (const [ox, ny, nw, nh, triPed] of niches) {
        // 壁龛顶部小山花门楣
        ctx.fillStyle = '#efe6d5';
        ctx.strokeStyle = '#8b7b65';
        ctx.lineWidth = 1.2;
        ctx.beginPath();
        if (triPed) {
          ctx.moveTo(px + ox - nw * 0.65, ny - 2);
          ctx.lineTo(px + ox, ny - 15);
          ctx.lineTo(px + ox + nw * 0.65, ny - 2);
        } else {
          ctx.arc(px + ox, ny - 2, nw * 0.58, Math.PI, 0);
        }
        ctx.closePath();
        ctx.fill();
        ctx.stroke();

        ctx.fillStyle = '#5a5044';
        ctx.beginPath();
        ctx.roundRect(px + ox - nw / 2, ny, nw, nh, [nw / 2, nw / 2, 0, 0]);
        ctx.fill();
        ctx.strokeStyle = '#efe7d7';
        ctx.lineWidth = 2.4;
        ctx.stroke();
        // 龛内青铜雕像光影剪影与底座
        ctx.fillStyle = '#a48962';
        ctx.beginPath();
        ctx.arc(px + ox, ny + 21, 5.5, 0, TAU);
        ctx.fill();
        ctx.beginPath();
        ctx.moveTo(px + ox - 7, ny + nh - 4);
        ctx.lineTo(px + ox - 5, ny + 27);
        ctx.lineTo(px + ox + 5, ny + 27);
        ctx.lineTo(px + ox + 7, ny + nh - 4);
        ctx.closePath();
        ctx.fill();
      }

      // 牌坊正前方宽阔花岗岩大石阶与两侧斜坡石扶手（带踏面受光与立面阴影）
      for (let st = 0; st < 6; st++) {
        const sy = py + st * 8;
        const sw = 372 + st * 26;
        ctx.fillStyle = '#e8dfd0';
        ctx.fillRect(px - sw / 2, sy, sw, 4.5);
        ctx.fillStyle = '#b4a794';
        ctx.fillRect(px - sw / 2, sy + 4.5, sw, 3.5);
      }
      ctx.restore();

      // === 两侧夹道形成魔幻纵深街谷的南欧彩绘葡式骑楼老街（筒瓦飞檐/山花窗套/半开百叶/铁艺雕花阳台/三角梅花瀑/复古壁灯，0 商业招牌） ===
      const leftBlocks = [
        { x: 0, w: 208, y: 368, h: 428, col: '#f5db94', shade: '#d4ab58', shutter: '#356d54', trim: '#fdf8ee', flower: true, lamp: true },
        { x: 560, w: 180, y: 486, h: 306, col: '#a3d3b8', shade: '#7aa98f', shutter: '#f8f2e4', trim: '#fcf8ef', flower: true, lamp: false },
      ];
      const rightBlocks = [
        { x: 1180, w: 202, y: 478, h: 314, col: '#f5c2b0', shade: '#d4947f', shutter: '#44687d', trim: '#fdf8ee', flower: true, lamp: false },
        { x: 1382, w: 262, y: 398, h: 394, col: '#f7dc94', shade: '#d6ac55', shutter: '#346b53', trim: '#fdf8ee', flower: true, lamp: true },
        { x: 1644, w: 276, y: 318, h: 474, col: '#a9d5bc', shade: '#7aa990', shutter: '#8b4638', trim: '#fcf8ef', flower: true, lamp: true },
      ];

      for (const b of [...leftBlocks, ...rightBlocks]) {
        // 建筑立面受光水彩渐层与柔和墙面肌理
        const wg = ctx.createLinearGradient(b.x, b.y, b.x + b.w, b.y);
        wg.addColorStop(0.0, b.col);
        wg.addColorStop(0.78, b.col);
        wg.addColorStop(1.0, b.shade);
        ctx.fillStyle = wg;
        ctx.fillRect(b.x, b.y, b.w, b.h);

        // 建筑四角古典白色石膏隅石 (Quoins)
        ctx.fillStyle = 'rgba(255, 252, 244, 0.72)';
        for (let qy = b.y + 18; qy < b.y + b.h - 24; qy += 22) {
          const qw = (Math.floor(qy / 22) % 2 === 0) ? 10 : 6;
          ctx.fillRect(b.x, qy, qw, 12);
          ctx.fillRect(b.x + b.w - qw, qy, qw, 12);
        }

        // 南欧斜坡红陶筒瓦屋顶、挑檐木椽与檐下斜投影
        const roofGrad = ctx.createLinearGradient(b.x, b.y - 36, b.x, b.y + 4);
        roofGrad.addColorStop(0, '#a64430');
        roofGrad.addColorStop(0.55, '#c95c41');
        roofGrad.addColorStop(1, '#923724');
        ctx.fillStyle = roofGrad;
        ctx.beginPath();
        ctx.moveTo(b.x - 8, b.y + 4);
        ctx.lineTo(b.x + 8, b.y - 30);
        ctx.lineTo(b.x + b.w - 8, b.y - 30);
        ctx.lineTo(b.x + b.w + 8, b.y + 4);
        ctx.closePath();
        ctx.fill();
        // 筒瓦瓦垄线与瓦当滴水圆口
        ctx.strokeStyle = 'rgba(104, 30, 18, 0.45)';
        ctx.lineWidth = 1.8;
        for (let tx = b.x + 2; tx < b.x + b.w + 4; tx += 13) {
          ctx.beginPath();
          ctx.moveTo(tx, b.y - 28);
          ctx.lineTo(tx, b.y + 4);
          ctx.stroke();
        }
        // 挑檐投影与白色巴洛克檐口线脚
        ctx.fillStyle = 'rgba(62, 48, 38, 0.28)';
        ctx.fillRect(b.x, b.y + 4, b.w, 12);
        ctx.fillStyle = b.trim;
        ctx.fillRect(b.x - 4, b.y + 3, b.w + 8, 7);

        // 白色石膏腰线与底层幽深南欧骑楼圆拱廊道（无任何商业文字）
        const beltY = b.y + b.h * 0.64;
        ctx.fillStyle = 'rgba(72, 58, 48, 0.22)';
        ctx.fillRect(b.x, beltY + 9, b.w, 6);
        ctx.fillStyle = b.trim;
        ctx.fillRect(b.x - 2, beltY, b.w + 4, 10);

        const archCols = Math.max(2, Math.floor(b.w / 78));
        const archCellW = (b.w - 30) / archCols;
        const archW = Math.min(54, archCellW - 12);
        const archH = Math.min(102, b.h * 0.29);
        for (let ac = 0; ac < archCols; ac++) {
          const ax = b.x + 15 + ac * archCellW + (archCellW - archW) * 0.5;
          const ay = b.y + b.h - archH;
          // 骑楼廊内柔和暖暗渐变
          const arcIn = ctx.createLinearGradient(ax, ay, ax, ay + archH);
          arcIn.addColorStop(0, 'rgba(46, 38, 36, 0.72)');
          arcIn.addColorStop(0.7, 'rgba(68, 54, 46, 0.56)');
          arcIn.addColorStop(1, 'rgba(98, 76, 56, 0.42)');
          ctx.fillStyle = arcIn;
          ctx.beginPath();
          ctx.roundRect(ax, ay, archW, archH, [archW * 0.5, archW * 0.5, 0, 0]);
          ctx.fill();
          // 廊内隐约暖灯玻璃门光晕
          ctx.fillStyle = 'rgba(255, 222, 152, 0.24)';
          ctx.fillRect(ax + archW * 0.24, ay + archH * 0.36, archW * 0.52, archH * 0.58);
          ctx.strokeStyle = b.trim;
          ctx.lineWidth = 3.2;
          ctx.beginPath();
          ctx.roundRect(ax, ay, archW, archH, [archW * 0.5, archW * 0.5, 0, 0]);
          ctx.stroke();
          // 拱心石
          ctx.fillStyle = b.trim;
          ctx.fillRect(ax + archW * 0.5 - 4, ay - 3, 8, 9);
        }

        // 二三层精致葡式彩漆百叶拱窗 + 山花门楣 + 铁艺雕花朱丽叶阳台
        const cols = Math.max(2, Math.floor(b.w / 72));
        const colW = (b.w - 36) / cols;
        for (let r = 0; r < 2; r++) {
          for (let c = 0; c < cols; c++) {
            const wx = b.x + 18 + c * colW + (colW - 36) * 0.5;
            const wy = b.y + 38 + r * 112;
            if (wy + 70 > beltY - 6) continue;

            // 白色巴洛克三角/弧形窗楣
            ctx.fillStyle = b.trim;
            ctx.beginPath();
            if (r === 0) {
              ctx.moveTo(wx - 9, wy - 7);
              ctx.lineTo(wx + 18, wy - 19);
              ctx.lineTo(wx + 45, wy - 7);
            } else {
              ctx.arc(wx + 18, wy - 5, 24, Math.PI, 0);
            }
            ctx.closePath();
            ctx.fill();

            // 白色石膏窗框与轻微凹槽投影
            ctx.fillStyle = 'rgba(66, 54, 46, 0.24)';
            ctx.beginPath();
            ctx.roundRect(wx - 3, wy - 4, 46, 70, [22, 22, 2, 2]);
            ctx.fill();
            ctx.fillStyle = b.trim;
            ctx.beginPath();
            ctx.roundRect(wx - 6, wy - 6, 48, 70, [24, 24, 2, 2]);
            ctx.fill();

            // 幽深窗洞与彩漆木百叶窗扇（部分自然敞开呈现蓝绿玻璃反光）
            const openShutter = (r === 0 && c === cols - 1);
            if (openShutter) {
              ctx.fillStyle = '#324656';
              ctx.beginPath();
              ctx.roundRect(wx, wy, 36, 60, [18, 18, 0, 0]);
              ctx.fill();
              // 玻璃窗格反光
              ctx.strokeStyle = 'rgba(255, 250, 238, 0.55)';
              ctx.lineWidth = 1.4;
              ctx.beginPath();
              ctx.moveTo(wx + 18, wy + 2);
              ctx.lineTo(wx + 18, wy + 58);
              ctx.moveTo(wx + 2, wy + 28);
              ctx.lineTo(wx + 34, wy + 28);
              ctx.stroke();
              // 两侧向外折叠的木百叶扇
              ctx.fillStyle = b.shutter;
              ctx.fillRect(wx - 12, wy + 10, 12, 48);
              ctx.fillRect(wx + 36, wy + 10, 12, 48);
            } else {
              ctx.fillStyle = b.shutter;
              ctx.beginPath();
              ctx.roundRect(wx, wy, 36, 60, [18, 18, 0, 0]);
              ctx.fill();
              // 中缝与横向百叶纹
              ctx.strokeStyle = 'rgba(24, 28, 30, 0.34)';
              ctx.lineWidth = 1.4;
              ctx.beginPath();
              ctx.moveTo(wx + 18, wy + 4);
              ctx.lineTo(wx + 18, wy + 58);
              ctx.stroke();
              ctx.strokeStyle = 'rgba(255, 255, 255, 0.28)';
              ctx.lineWidth = 1.1;
              for (let ly = wy + 12; ly < wy + 55; ly += 5.5) {
                ctx.beginPath();
                ctx.moveTo(wx + 3, ly);
                ctx.lineTo(wx + 33, ly);
                ctx.stroke();
              }
            }

            // 精致黑色铸铁卷草朱丽叶阳台护栏 + 白色挑板底座
            ctx.fillStyle = b.trim;
            ctx.fillRect(wx - 9, wy + 58, 54, 6);
            ctx.strokeStyle = '#2a2826';
            ctx.lineWidth = 1.8;
            ctx.strokeRect(wx - 7, wy + 39, 50, 20);
            for (let rx = wx - 1; rx <= wx + 37; rx += 7.5) {
              ctx.beginPath();
              ctx.moveTo(rx, wy + 39);
              ctx.lineTo(rx, wy + 59);
              ctx.stroke();
            }
            // 铁艺中央菱形花饰
            ctx.beginPath();
            ctx.arc(wx + 18, wy + 49, 5, 0, TAU);
            ctx.stroke();

            // 阳台倾泻盛放的立体三角梅花瀑（深绿枝叶 + 玫红/绯红/亮粉三层花簇）
            if (b.flower && ((r === 0 && c === 0) || (r === 1 && c === cols - 1))) {
              for (let fl = 0; fl < 16; fl++) {
                const fx = wx - 10 + (fl % 8) * 7.2 + Math.sin(fl * 2.1) * 3;
                const fy = wy + 47 + Math.floor(fl / 8) * 9 + Math.cos(fl * 1.6) * 5;
                ctx.fillStyle = fl % 3 === 0 ? '#2f6b41' : '#438452';
                ctx.beginPath();
                ctx.arc(fx, fy, 6.2, 0, TAU);
                ctx.fill();
              }
              for (let fl = 0; fl < 18; fl++) {
                const fx = wx - 8 + (fl % 9) * 6.4 + Math.cos(fl * 1.9) * 4;
                const fy = wy + 45 + Math.floor(fl / 9) * 10 + Math.sin(fl * 1.4) * 6;
                ctx.fillStyle = fl % 3 === 0 ? '#c82b62' : fl % 2 === 0 ? '#e84c82' : '#ff8cb5';
                ctx.beginPath();
                ctx.arc(fx, fy, 4.4 + (fl % 2) * 1.3, 0, TAU);
                ctx.fill();
              }
            }
          }
        }

        // 复古黑色铸铁澳门街角挂壁街灯（暖黄灯罩柔光）
        if (b.lamp) {
          const lxLamp = b.x < 960 ? b.x + b.w - 14 : b.x + 14;
          const lyLamp = beltY - 14;
          const dir = b.x < 960 ? 1 : -1;
          ctx.strokeStyle = '#2c2927';
          ctx.lineWidth = 2.4;
          ctx.beginPath();
          ctx.moveTo(lxLamp, lyLamp + 12);
          ctx.quadraticCurveTo(lxLamp + dir * 16, lyLamp + 8, lxLamp + dir * 24, lyLamp - 6);
          ctx.stroke();
          // 复古六角铁艺灯笼与暖光晕
          const lg = ctx.createRadialGradient(lxLamp + dir * 24, lyLamp - 12, 2, lxLamp + dir * 24, lyLamp - 12, 22);
          lg.addColorStop(0, 'rgba(255, 240, 186, 0.85)');
          lg.addColorStop(1, 'rgba(255, 224, 140, 0)');
          ctx.fillStyle = lg;
          ctx.beginPath();
          ctx.arc(lxLamp + dir * 24, lyLamp - 12, 22, 0, TAU);
          ctx.fill();
          ctx.fillStyle = '#fff1be';
          ctx.fillRect(lxLamp + dir * 24 - 5, lyLamp - 19, 10, 13);
          ctx.strokeStyle = '#2c2927';
          ctx.lineWidth = 1.6;
          ctx.strokeRect(lxLamp + dir * 24 - 5, lyLamp - 19, 10, 13);
        }
      }

      // === 澳门标志性高对比黑白波浪葡式碎石马赛克广场路面（Calçada Portuguesa） ===
      const paveGrad = ctx.createLinearGradient(0, 788, 0, 1080);
      paveGrad.addColorStop(0, '#f3ede1');
      paveGrad.addColorStop(0.55, '#e8dfd0');
      paveGrad.addColorStop(1, '#d7cbb8');
      ctx.fillStyle = paveGrad;
      ctx.fillRect(0, 788, 1920, 292);

      // 真实透视宽幅深玄武岩波浪条带（由远及近逐渐加宽、浪幅舒展）
      const waveBands = [
        { y: 798, thick: 6.5, amp: 5.5, freq: 0.026, phase: 0.2, alpha: 0.34 },
        { y: 822, thick: 9.0, amp: 7.5, freq: 0.023, phase: 1.0, alpha: 0.42 },
        { y: 856, thick: 12.5, amp: 10.5, freq: 0.020, phase: 1.8, alpha: 0.48 },
        { y: 902, thick: 16.5, amp: 14.0, freq: 0.0175, phase: 2.6, alpha: 0.52 },
        { y: 964, thick: 21.5, amp: 18.0, freq: 0.0155, phase: 3.4, alpha: 0.54 },
        { y: 1044, thick: 27.0, amp: 22.0, freq: 0.0135, phase: 4.2, alpha: 0.56 },
      ];
      for (const wb of waveBands) {
        ctx.save();
        ctx.fillStyle = `rgba(54, 60, 70, ${wb.alpha})`;
        ctx.beginPath();
        for (let x = 0; x <= 1920; x += 24) {
          const wy = wb.y + Math.sin(x * wb.freq + wb.phase) * wb.amp;
          if (x === 0) ctx.moveTo(x, wy - wb.thick * 0.5);
          else ctx.lineTo(x, wy - wb.thick * 0.5);
        }
        for (let x = 1920; x >= 0; x -= 24) {
          const wy = wb.y + Math.sin(x * wb.freq + wb.phase) * wb.amp;
          ctx.lineTo(x, wy + wb.thick * 0.5);
        }
        ctx.closePath();
        ctx.fill();
        // 波浪缘细微手铺碎石亮边
        ctx.strokeStyle = 'rgba(255, 250, 240, 0.36)';
        ctx.lineWidth = 1.4;
        ctx.stroke();
        ctx.restore();
      }

      // 细腻手铺手工石灰岩/玄武岩碎石粒质感
      const cobble = createRng(440);
      for (let i = 0; i < 9200; i++) {
        const x = cobble() * 1920;
        const d = cobble();
        ctx.fillStyle = i % 3 === 0 ? 'rgba(255, 252, 244, 0.42)' : 'rgba(98, 86, 72, 0.11)';
        ctx.fillRect(x, 789 + d * 290, 3 + 7 * d, 1.2 + d * 3.6);
      }
      // 两侧骑楼投射在碎石广场上的冷暖斜影（突出街谷阳光通道）
      for (const edge of [0, 1920]) {
        const dir = edge ? -1 : 1;
        const shGrad = ctx.createLinearGradient(edge, 788, edge + dir * 360, 1080);
        shGrad.addColorStop(0, 'rgba(54, 52, 78, 0.24)');
        shGrad.addColorStop(1, 'rgba(54, 52, 78, 0.04)');
        ctx.fillStyle = shGrad;
        ctx.beginPath();
        ctx.moveTo(edge, 788);
        ctx.lineTo(edge + dir * 340, 788);
        ctx.lineTo(edge + dir * 180, 1080);
        ctx.lineTo(edge, 1080);
        ctx.closePath();
        ctx.fill();
      }
    },
  });

  // 2. 十二星座意象古典金碧藻井大理石穹顶大厅（立体藻井方格/双层环形回廊/科林斯巨柱/罗盘嵌金大理石地面，0 商标字）
  const goldenHallBg = bakeAtelierLayer({
    seed: 20260915,
    paper: {
      baseColor: '#2a1812',
      tintColor: '#4e2c1a',
      mode: 'cinema',
      grainStrength: 0.68,
      vignette: 0.32,
    },
    over2D: (ctx) => {
      // 1. 华丽暖红金古典穹顶底色与穹心璀璨天窗
      const dome = ctx.createRadialGradient(960, 96, 36, 960, 265, 1020);
      dome.addColorStop(0.0, '#fffce6');
      dome.addColorStop(0.16, '#f6cf6e');
      dome.addColorStop(0.42, '#8b3920');
      dome.addColorStop(0.75, '#411b12');
      dome.addColorStop(1.0, '#1a0c09');
      ctx.fillStyle = dome;
      ctx.fillRect(0, 0, 1920, 822);

      // 2. 立体雕刻凹陷藻井格（三层同心穹顶弧带 × 12 瓣浮雕方格 + 内嵌鎏金玫瑰花饰）
      const ringRadii = [
        { rx0: 155, ry0: 44, rx1: 315, ry1: 90 },
        { rx0: 335, ry0: 96, rx1: 540, ry1: 156 },
        { rx0: 562, ry0: 162, rx1: 830, ry1: 242 },
      ];
      for (const band of ringRadii) {
        for (let i = 0; i < 12; i++) {
          const a0 = ((i + 0.08) / 12) * Math.PI;
          const a1 = ((i + 0.92) / 12) * Math.PI;
          const x00 = 960 + Math.cos(a0) * band.rx0;
          const y00 = 86 + Math.sin(a0) * band.ry0;
          const x01 = 960 + Math.cos(a1) * band.rx0;
          const y01 = 86 + Math.sin(a1) * band.ry0;
          const x11 = 960 + Math.cos(a1) * band.rx1;
          const y11 = 86 + Math.sin(a1) * band.ry1;
          const x10 = 960 + Math.cos(a0) * band.rx1;
          const y10 = 86 + Math.sin(a0) * band.ry1;

          // 凹陷深酒红藻井阴影框
          ctx.fillStyle = 'rgba(32, 10, 8, 0.36)';
          ctx.beginPath();
          ctx.moveTo(x00, y00);
          ctx.lineTo(x01, y01);
          ctx.lineTo(x11, y11);
          ctx.lineTo(x10, y10);
          ctx.closePath();
          ctx.fill();
          ctx.strokeStyle = 'rgba(248, 206, 112, 0.44)';
          ctx.lineWidth = 1.6;
          ctx.stroke();

          // 藻井中央立体鎏金花饰点缀
          const am = (a0 + a1) * 0.5;
          const rmx = (band.rx0 + band.rx1) * 0.5;
          const rmy = (band.ry0 + band.ry1) * 0.5;
          const cx = 960 + Math.cos(am) * rmx;
          const cy = 86 + Math.sin(am) * rmy;
          ctx.fillStyle = 'rgba(255, 224, 134, 0.42)';
          ctx.beginPath();
          ctx.ellipse(cx, cy, 8, 4.5, am - Math.PI * 0.5, 0, TAU);
          ctx.fill();
        }
      }

      // 穹顶十二道立体双线鎏金肋骨与同心雕花金环
      for (let i = 0; i <= 12; i++) {
        const ang = (i / 12) * Math.PI;
        ctx.strokeStyle = 'rgba(42, 16, 10, 0.48)';
        ctx.lineWidth = 9;
        ctx.beginPath();
        ctx.moveTo(960, 86);
        ctx.lineTo(960 + Math.cos(ang) * 980, 86 + Math.sin(ang) * 430);
        ctx.stroke();
        ctx.strokeStyle = 'rgba(255, 224, 134, 0.66)';
        ctx.lineWidth = 4.2;
        ctx.beginPath();
        ctx.moveTo(960, 86);
        ctx.lineTo(960 + Math.cos(ang) * 980, 86 + Math.sin(ang) * 430);
        ctx.stroke();
      }
      for (const [rx, ry, lw] of [[148, 42, 6], [326, 93, 5.5], [552, 159, 5], [848, 248, 6]]) {
        ctx.strokeStyle = 'rgba(54, 22, 12, 0.5)';
        ctx.lineWidth = lw + 4;
        ctx.beginPath();
        ctx.ellipse(960, 86, rx, ry, 0, 0, Math.PI);
        ctx.stroke();
        ctx.strokeStyle = 'rgba(255, 226, 140, 0.68)';
        ctx.lineWidth = lw;
        ctx.beginPath();
        ctx.ellipse(960, 86, rx, ry, 0, 0, Math.PI);
        ctx.stroke();
      }

      // 穹心鎏金彩绘天窗与倾泻而下的温暖圣光光束
      const oculus = ctx.createRadialGradient(960, 82, 8, 960, 86, 145);
      oculus.addColorStop(0, '#ffffff');
      oculus.addColorStop(0.45, '#fff3bf');
      oculus.addColorStop(1, 'rgba(245, 192, 86, 0.25)');
      ctx.fillStyle = oculus;
      ctx.beginPath();
      ctx.ellipse(960, 86, 142, 38, 0, 0, TAU);
      ctx.fill();

      // 十二星座鎏金太阳芒圆徽浮雕（纯抽象星芒圆徽，0 商业标志）
      for (let m = 0; m < 10; m++) {
        const ang = ((m + 1.5) / 12) * Math.PI;
        const mx = 960 + Math.cos(ang) * 440;
        const my = 86 + Math.sin(ang) * 126;
        ctx.save();
        // 太阳放射短芒
        ctx.strokeStyle = 'rgba(255, 228, 138, 0.56)';
        ctx.lineWidth = 1.4;
        for (let r = 0; r < 8; r++) {
          const ra = (r / 8) * TAU;
          ctx.beginPath();
          ctx.moveTo(mx + Math.cos(ra) * 18, my + Math.sin(ra) * 12);
          ctx.lineTo(mx + Math.cos(ra) * 26, my + Math.sin(ra) * 17);
          ctx.stroke();
        }
        ctx.fillStyle = 'rgba(92, 36, 18, 0.72)';
        ctx.strokeStyle = 'rgba(255, 232, 152, 0.82)';
        ctx.lineWidth = 2.2;
        ctx.beginPath();
        ctx.ellipse(mx, my, 19, 13, 0, 0, TAU);
        ctx.fill();
        ctx.stroke();
        // 徽内璀璨星芒
        ctx.strokeStyle = '#fff5cc';
        ctx.lineWidth = 1.6;
        ctx.beginPath();
        ctx.moveTo(mx - 9, my);
        ctx.lineTo(mx + 9, my);
        ctx.moveTo(mx, my - 7);
        ctx.lineTo(mx, my + 7);
        ctx.stroke();
        ctx.restore();
      }

      // 3. 环形双层古典拱券回廊背景墙（赋予穹顶大厅恢弘真实的三维建筑空间纵深）
      const wallGrad = ctx.createLinearGradient(0, 310, 0, 822);
      wallGrad.addColorStop(0.0, '#3a1a12');
      wallGrad.addColorStop(0.45, '#4d2518');
      wallGrad.addColorStop(1.0, '#2a130d');
      ctx.fillStyle = wallGrad;
      ctx.beginPath();
      ctx.moveTo(0, 348);
      ctx.quadraticCurveTo(960, 272, 1920, 348);
      ctx.lineTo(1920, 822);
      ctx.lineTo(0, 822);
      ctx.closePath();
      ctx.fill();

      // 二楼环形拱券柱廊与暖光水晶壁灯
      const upperCount = 11;
      for (let i = 0; i < upperCount; i++) {
        const u = (i + 0.5) / upperCount;
        const ax = u * 1920;
        const archTopY = (1 - u) * (1 - u) * 366 + 2 * (1 - u) * u * 298 + u * u * 366;
        const archBotY = (1 - u) * (1 - u) * 498 + 2 * (1 - u) * u * 438 + u * u * 498;
        const aw = 96;
        const ah = archBotY - archTopY;
        const alcoveGrad = ctx.createLinearGradient(ax, archTopY, ax, archBotY);
        alcoveGrad.addColorStop(0, 'rgba(28, 12, 8, 0.82)');
        alcoveGrad.addColorStop(0.6, 'rgba(138, 72, 32, 0.45)');
        alcoveGrad.addColorStop(1, 'rgba(255, 206, 118, 0.36)');
        ctx.fillStyle = alcoveGrad;
        ctx.beginPath();
        ctx.roundRect(ax - aw * 0.5, archTopY, aw, ah, [aw * 0.5, aw * 0.5, 0, 0]);
        ctx.fill();
        ctx.strokeStyle = 'rgba(232, 184, 88, 0.52)';
        ctx.lineWidth = 2.2;
        ctx.stroke();

        // 拱券间鎏金小壁灯柔光
        const sconeX = ax + (1920 / upperCount) * 0.5;
        if (sconeX < 1880) {
          const sy = archTopY + ah * 0.46;
          const sg = ctx.createRadialGradient(sconeX, sy, 2, sconeX, sy, 24);
          sg.addColorStop(0, 'rgba(255, 244, 198, 0.85)');
          sg.addColorStop(1, 'rgba(255, 204, 108, 0)');
          ctx.fillStyle = sg;
          ctx.beginPath();
          ctx.arc(sconeX, sy, 24, 0, TAU);
          ctx.fill();
        }
      }

      // 一楼底层宏伟深邃拱券门廊（为前景人物与黄金树提供沉稳华贵衬底）
      const lowerCount = 9;
      for (let i = 0; i < lowerCount; i++) {
        const u = (i + 0.5) / lowerCount;
        const ax = u * 1920;
        const topY = (1 - u) * (1 - u) * 562 + 2 * (1 - u) * u * 504 + u * u * 562;
        const aw = 128;
        const ah = 820 - topY;
        const lowAlcove = ctx.createLinearGradient(ax, topY, ax, 820);
        lowAlcove.addColorStop(0, 'rgba(24, 10, 8, 0.86)');
        lowAlcove.addColorStop(0.55, 'rgba(84, 38, 22, 0.54)');
        lowAlcove.addColorStop(1, 'rgba(164, 96, 44, 0.34)');
        ctx.fillStyle = lowAlcove;
        ctx.beginPath();
        ctx.roundRect(ax - aw * 0.5, topY, aw, ah, [aw * 0.5, aw * 0.5, 0, 0]);
        ctx.fill();
        ctx.strokeStyle = 'rgba(222, 174, 82, 0.44)';
        ctx.lineWidth = 2.4;
        ctx.stroke();
      }

      // 4. 优雅连续的环形二楼鎏金雕花回廊栏杆（立体挑檐投影 + 巴洛克花瓶柱栏杆）
      // 廊板厚重底部阴影
      ctx.strokeStyle = 'rgba(18, 7, 5, 0.65)';
      ctx.lineWidth = 34;
      ctx.beginPath();
      ctx.moveTo(0, 524);
      ctx.quadraticCurveTo(960, 466, 1920, 524);
      ctx.stroke();

      // 廊板暗红大理石托座
      ctx.strokeStyle = '#56291a';
      ctx.lineWidth = 26;
      ctx.beginPath();
      ctx.moveTo(0, 506);
      ctx.quadraticCurveTo(960, 448, 1920, 506);
      ctx.stroke();

      // 鎏金上下扶手线脚
      ctx.strokeStyle = '#f2c868';
      ctx.lineWidth = 5.5;
      ctx.beginPath();
      ctx.moveTo(0, 482);
      ctx.quadraticCurveTo(960, 424, 1920, 482);
      ctx.moveTo(0, 514);
      ctx.quadraticCurveTo(960, 456, 1920, 514);
      ctx.stroke();
      ctx.strokeStyle = '#9e6b24';
      ctx.lineWidth = 2;
      ctx.beginPath();
      ctx.moveTo(0, 520);
      ctx.quadraticCurveTo(960, 462, 1920, 520);
      ctx.stroke();

      // 古典花瓶形鎏金栏杆立柱 (Urn Balusters)
      for (let bx = 22; bx < 1920; bx += 36) {
        const u = bx / 1920;
        const curveY = (1 - u) * (1 - u) * 484 + 2 * (1 - u) * u * 426 + u * u * 484;
        ctx.fillStyle = '#dfb050';
        ctx.fillRect(bx - 2, curveY, 4, 28);
        ctx.fillStyle = '#fbe098';
        ctx.beginPath();
        ctx.ellipse(bx, curveY + 16, 4.5, 6.5, 0, 0, TAU);
        ctx.fill();
      }

      // 5. 四根宏伟科林斯鎏金凹槽大理石巨柱（含大理石纹理、卷涡毛茛叶柱头、檐部装饰与阶梯方座）
      for (const px of [165, 378, 1542, 1755]) {
        // 柱身背后柔暗环境投影
        ctx.fillStyle = 'rgba(16, 6, 4, 0.36)';
        ctx.fillRect(px - 36, 224, 78, 600);

        const colGrad = ctx.createLinearGradient(px - 34, 0, px + 34, 0);
        colGrad.addColorStop(0.0, '#462618');
        colGrad.addColorStop(0.24, '#ba8c52');
        colGrad.addColorStop(0.48, '#fde8b6');
        colGrad.addColorStop(0.68, '#d4a35c');
        colGrad.addColorStop(0.88, '#85582c');
        colGrad.addColorStop(1.0, '#2e170e');
        ctx.fillStyle = colGrad;
        ctx.fillRect(px - 32, 242, 64, 558);

        // 细腻竖向凹槽与受光高光线
        for (const ox of [-20, -10, 0, 10, 20]) {
          ctx.strokeStyle = 'rgba(58, 32, 18, 0.38)';
          ctx.lineWidth = 2.2;
          ctx.beginPath();
          ctx.moveTo(px + ox, 266);
          ctx.lineTo(px + ox, 786);
          ctx.stroke();
          ctx.strokeStyle = 'rgba(255, 244, 204, 0.24)';
          ctx.lineWidth = 1;
          ctx.beginPath();
          ctx.moveTo(px + ox - 1.5, 266);
          ctx.lineTo(px + ox - 1.5, 786);
          ctx.stroke();
        }

        // 雕刻鎏金科林斯柱头（层叠毛茛叶 + 两侧对称卷涡 + 顶冠压板）
        ctx.fillStyle = '#c89236';
        ctx.fillRect(px - 44, 224, 88, 14);
        ctx.fillStyle = '#fae094';
        ctx.fillRect(px - 46, 218, 92, 9);
        ctx.fillStyle = '#e8b654';
        ctx.beginPath();
        ctx.moveTo(px - 36, 264);
        ctx.lineTo(px - 42, 238);
        ctx.lineTo(px + 42, 238);
        ctx.lineTo(px + 36, 264);
        ctx.closePath();
        ctx.fill();
        // 柱头卷涡高光
        ctx.strokeStyle = '#fff3c4';
        ctx.lineWidth = 2;
        for (const sgn of [-1, 1]) {
          ctx.beginPath();
          ctx.arc(px + sgn * 34, 244, 7, 0, TAU);
          ctx.stroke();
        }
        ctx.fillStyle = '#f4cb6e';
        ctx.fillRect(px - 36, 262, 72, 7);

        // 阶梯式八角大理石与鎏金复合柱座
        ctx.fillStyle = '#d9a84e';
        ctx.fillRect(px - 38, 786, 76, 10);
        ctx.fillStyle = '#9a6b36';
        ctx.fillRect(px - 44, 796, 88, 14);
        ctx.fillStyle = '#5c3720';
        ctx.fillRect(px - 50, 810, 100, 14);
        ctx.strokeStyle = 'rgba(255, 224, 142, 0.55)';
        ctx.lineWidth = 1.5;
        ctx.strokeRect(px - 44, 796, 88, 14);
      }

      // 6. 从穹顶天窗倾泻向黄金树中央圆坛的柔和体积金光光柱
      const beamGrad = ctx.createLinearGradient(960, 86, 960, 860);
      beamGrad.addColorStop(0.0, 'rgba(255, 248, 210, 0.24)');
      beamGrad.addColorStop(0.45, 'rgba(255, 226, 140, 0.10)');
      beamGrad.addColorStop(1.0, 'rgba(255, 214, 120, 0.02)');
      ctx.fillStyle = beamGrad;
      ctx.beginPath();
      ctx.moveTo(835, 92);
      ctx.lineTo(1085, 92);
      ctx.lineTo(1320, 860);
      ctx.lineTo(600, 860);
      ctx.closePath();
      ctx.fill();

      // 7. 镜面抛光暗红金大理石圆坛地面、镶金古典罗盘纹马赛克与树冠柱身倒影光池
      const floor = ctx.createLinearGradient(0, 816, 0, 1080);
      floor.addColorStop(0, '#5a321e');
      floor.addColorStop(0.42, '#3a1f13');
      floor.addColorStop(1, '#1c0e09');
      ctx.fillStyle = floor;
      ctx.fillRect(0, 816, 1920, 264);

      // 地面镶嵌古典罗盘放射金线与三道同心镶金大理石环带
      ctx.save();
      ctx.strokeStyle = 'rgba(242, 198, 106, 0.34)';
      ctx.lineWidth = 2;
      for (let sp = 0; sp < 16; sp++) {
        const sa = (sp / 16) * TAU;
        ctx.beginPath();
        ctx.moveTo(960 + Math.cos(sa) * 290, 844 + Math.sin(sa) * 39);
        ctx.lineTo(960 + Math.cos(sa) * 760, 844 + Math.sin(sa) * 114);
        ctx.stroke();
      }
      ctx.restore();

      const floorReflect = ctx.createRadialGradient(960, 872, 24, 960, 872, 420);
      floorReflect.addColorStop(0, 'rgba(255, 234, 156, 0.46)');
      floorReflect.addColorStop(0.5, 'rgba(232, 168, 62, 0.18)');
      floorReflect.addColorStop(1, 'rgba(232, 168, 62, 0)');
      ctx.fillStyle = floorReflect;
      ctx.beginPath();
      ctx.ellipse(960, 872, 420, 88, 0, 0, TAU);
      ctx.fill();

      // 柱底在镜面大理石地板上的柔和金色倒影
      for (const px of [165, 378, 1542, 1755]) {
        const colRef = ctx.createLinearGradient(px, 824, px, 965);
        colRef.addColorStop(0, 'rgba(246, 206, 128, 0.22)');
        colRef.addColorStop(1, 'rgba(246, 206, 128, 0)');
        ctx.fillStyle = colRef;
        ctx.fillRect(px - 32, 824, 64, 140);
      }

      // 黄金树升起中央圆坛的三重镶金边缘环
      for (const [rx, ry, col, lw] of [
        [326, 44, '#f2c868', 5.5],
        [356, 49, 'rgba(255, 238, 176, 0.55)', 2.2],
        [478, 68, 'rgba(242, 198, 108, 0.48)', 3.2],
        [660, 96, 'rgba(222, 174, 88, 0.28)', 2],
      ]) {
        ctx.strokeStyle = col;
        ctx.lineWidth = lw;
        ctx.beginPath();
        ctx.ellipse(960, 844, rx, ry, 0, 0, TAU);
        ctx.stroke();
      }
    },
  });

  // 3. 伶仃洋晴朗海天全景底卷（立体晴空云 + 远方大屿山青翠岛链 + 翡翠宝石蓝大海）
  const lingdingSeaBg = bakeAtelierLayer({
    seed: 20260916,
    paper: {
      baseColor: '#75bdf0',
      tintColor: '#d9effa',
      mode: 'watercolor',
      grainStrength: 0.62,
      vignette: 0.12,
    },
    under2D: (ctx) => {
      const sky = ctx.createLinearGradient(0, 0, 0, 620);
      sky.addColorStop(0.0, '#2277c2');
      sky.addColorStop(0.5, '#68b9ef');
      sky.addColorStop(0.84, '#bde4fa');
      sky.addColorStop(1.0, '#e2f4fc');
      ctx.fillStyle = sky;
      ctx.fillRect(0, 0, 1920, 620);

      // 海天线上远方淡青苍翠的大屿山与珠江口岛屿剪影
      ctx.fillStyle = 'rgba(84, 138, 164, 0.42)';
      ctx.beginPath();
      ctx.moveTo(0, 622);
      ctx.quadraticCurveTo(220, 566, 480, 598);
      ctx.quadraticCurveTo(680, 616, 860, 622);
      ctx.lineTo(1180, 622);
      ctx.quadraticCurveTo(1480, 558, 1740, 588);
      ctx.lineTo(1920, 578);
      ctx.lineTo(1920, 622);
      ctx.closePath();
      ctx.fill();

      const sea = ctx.createLinearGradient(0, 620, 0, 1080);
      sea.addColorStop(0.0, '#1e7cb3');
      sea.addColorStop(0.45, '#176294');
      sea.addColorStop(1.0, '#0e3c64');
      ctx.fillStyle = sea;
      ctx.fillRect(0, 620, 1920, 460);
    },
    over2D: (ctx) => {
      // 丝绒般明媚立体伶仃洋海天晴云
      drawVolumetricCloud(ctx, 415, 192, 1.15, { top: '#ffffff', mid: '#f4f9fe', shadow: '#c5dcf0', alpha: 0.94 });
      drawVolumetricCloud(ctx, 1460, 168, 1.22, { top: '#ffffff', mid: '#f4f9fe', shadow: '#c5dcf0', alpha: 0.94 });
      drawVolumetricCloud(ctx, 940, 232, 0.8, { top: '#ffffff', mid: '#eef6fc', shadow: '#c8def0', alpha: 0.78 });

      // 阳光倾洒海面波光碎金
      const rng = createRng(6365);
      for (let layer=0;layer<3;layer++){
        ctx.fillStyle=['#91bfd2','#82adc1','#648fa9'][layer];
        ctx.beginPath();ctx.moveTo(0,620);
        for(let x=0;x<=1920;x+=8){
          const rise=64+34*Math.sin(x*.009+layer)+13*Math.cos(x*.023+layer)+rng()*6;
          ctx.lineTo(x,620-rise*(1-layer*.28)*(.2+.8*Math.abs(Math.cos(x*.002))));
        }
        ctx.lineTo(1920,620);ctx.fill();
      }
      const sparkle = ctx.createRadialGradient(1314,402,1,1314,402,470);
      sparkle.addColorStop(0,'rgba(255,247,204,.51)');
      sparkle.addColorStop(1,'rgba(255,239,181,0)');
      ctx.fillStyle=sparkle;ctx.fillRect(802,0,1010,900);
      for(let i=0;i<1800;i++){
        const d=rng()**2, x=rng()*1920;
        const bright=Math.abs(x-1314)<(rng()*241+d*80);
        ctx.fillStyle=bright?'rgba(255,247,204,.56)':i%3?'rgba(148,226,238,.27)':'rgba(11,94,125,.39)';
        ctx.fillRect(x,621+d*235,3+d*rng()*45,1+d*2);
      }
      for (let i = 0; i < 110; i++) {
        const sx = rng() * 1920;
        const sy = 632 + rng() * 260;
        ctx.fillStyle = i % 3 === 0 ? 'rgba(255, 236, 164, 0.48)' : 'rgba(224, 246, 255, 0.38)';
        ctx.fillRect(sx, sy, 26 + rng() * 72, 2.4);
      }

      // 右侧海天线上隐约浮现的香港大屿山与港岛远景摩天楼群轮廓（清晰指向“驶向香港”的目的地方向）
      ctx.save();
      ctx.fillStyle = 'rgba(72, 118, 152, 0.56)';
      const hkDistant = [
        [1625, 28], [1645, 42], [1666, 34], [1690, 56], [1718, 46],
        [1742, 64], [1770, 52], [1795, 76], [1822, 48], [1848, 58], [1874, 40], [1896, 30],
      ];
      for (const [hx, hh] of hkDistant) {
        ctx.fillRect(hx, 616 - hh, 18, hh + 6);
      }
      ctx.restore();
    },
  });

  return {
    macauStreetBg,
    goldenHallBg,
    lingdingSeaBg,
  };
}

/** 绘制近景宏伟【港珠澳大桥】中国结主塔、中华白海豚斜拉索桥塔与跨海高架公路桥面（后层） */
function drawHzmbBridgeRoadwayAndTowers(ctx, scrollX, t) {
  const ROAD_TOP_Y = 746;
  const ROAD_BOT_Y = 906;
  const deckMidY = ROAD_TOP_Y + 6;

  ctx.save();

  // 1. 远侧跨海高架桥塔群：青州航道桥“中国结”主塔 + 三座江海航道“中华白海豚”雕塑钢塔
  const towers = [
    { x: 640 + scrollX, type: 'knot', h: 525 },
    { x: 1380 + scrollX, type: 'dolphin', h: 428 },
    { x: 1740 + scrollX, type: 'dolphin', h: 440 },
    { x: 2100 + scrollX, type: 'dolphin', h: 422 },
  ];

  for (const tw of towers) {
    if (tw.x < -580 || tw.x > 2500) continue;
    const top = deckMidY - tw.h;

    // 璀璨银白竖琴形密集斜拉钢索（斜向锚定至桥面边缘）
    ctx.strokeStyle = 'rgba(244, 250, 255, 0.72)';
    ctx.lineWidth = 1.9;
    const cables = tw.type === 'knot' ? 12 : 9;
    for (let s = 1; s <= cables; s++) {
      const cy = top + (tw.type === 'knot' ? 112 : 76) + s * ((tw.h - 150) / cables);
      const span = (tw.type === 'knot' ? 42 : 28) * s + 52;
      ctx.beginPath();
      ctx.moveTo(tw.x, cy);
      ctx.lineTo(tw.x - span, deckMidY);
      ctx.moveTo(tw.x, cy);
      ctx.lineTo(tw.x + span, deckMidY);
      ctx.stroke();
    }

    if (tw.type === 'knot') {
      // === 青州航道桥立体 H 型【中国结主塔】 ===
      for (const sgn of [-1, 1]) {
        ctx.fillStyle = sgn < 0 ? '#f8fbff' : '#c9d7e5';
        ctx.beginPath();
        ctx.moveTo(tw.x + sgn * 48, ROAD_TOP_Y + 14);
        ctx.lineTo(tw.x + sgn * 28, top + 92);
        ctx.lineTo(tw.x + sgn * 12, top + 92);
        ctx.lineTo(tw.x + sgn * 28, ROAD_TOP_Y + 14);
        ctx.closePath();
        ctx.fill();
      }
      ctx.fillStyle = '#e5eef6';
      ctx.fillRect(tw.x - 36, top + 195, 72, 13);
      ctx.fillRect(tw.x - 42, top + 340, 84, 14);

      // 镂空双菱形【中国结】塔冠艺术雕塑
      ctx.strokeStyle = '#ffffff';
      ctx.lineWidth = 12;
      ctx.lineJoin = 'round';
      ctx.beginPath();
      ctx.moveTo(tw.x, top);
      ctx.lineTo(tw.x + 56, top + 74);
      ctx.lineTo(tw.x, top + 148);
      ctx.lineTo(tw.x - 56, top + 74);
      ctx.closePath();
      ctx.stroke();

      ctx.strokeStyle = '#b9cde0';
      ctx.lineWidth = 4.5;
      ctx.beginPath();
      ctx.moveTo(tw.x, top + 24);
      ctx.lineTo(tw.x + 34, top + 74);
      ctx.lineTo(tw.x, top + 124);
      ctx.lineTo(tw.x - 34, top + 74);
      ctx.closePath();
      ctx.stroke();
    } else {
      // === 江海航道桥【中华白海豚】跃水雕塑钢塔 ===
      const dGrad = ctx.createLinearGradient(tw.x - 40, top, tw.x + 40, ROAD_TOP_Y);
      dGrad.addColorStop(0, '#ffffff');
      dGrad.addColorStop(0.55, '#e8f1f8');
      dGrad.addColorStop(1, '#bdd0e2');
      ctx.fillStyle = dGrad;
      ctx.beginPath();
      ctx.moveTo(tw.x - 38, ROAD_TOP_Y + 12);
      ctx.quadraticCurveTo(tw.x - 42, top + 120, tw.x - 4, top);
      ctx.quadraticCurveTo(tw.x + 46, top + 98, tw.x + 38, ROAD_TOP_Y + 12);
      ctx.closePath();
      ctx.fill();

      // 海豚跃水标志性镂空弧形内窗
      ctx.fillStyle = '#6db9ec';
      ctx.beginPath();
      ctx.ellipse(tw.x + 2, top + 135, 14, 52, 0.08, 0, TAU);
      ctx.fill();
      ctx.strokeStyle = '#9bb4ca';
      ctx.lineWidth = 2.4;
      ctx.stroke();
    }
  }

  // 2. 远侧跨海大桥防撞护栏与高速掠过的流线型银白海湾路灯柱
  ctx.fillStyle = '#dce6f0';
  ctx.fillRect(0, ROAD_TOP_Y - 12, 1920, 14);
  ctx.fillStyle = '#9db0c4';
  ctx.fillRect(0, ROAD_TOP_Y - 14, 1920, 3);
  for (let i = 0; i < 12; i++) {
    const lx = ((i * 190 - t * 340) % 2280 + 2280) % 2280 - 180;
    ctx.strokeStyle = '#eaf2f9';
    ctx.lineWidth = 3.2;
    ctx.beginPath();
    ctx.moveTo(lx, ROAD_TOP_Y - 12);
    ctx.lineTo(lx, ROAD_TOP_Y - 96);
    ctx.quadraticCurveTo(lx, ROAD_TOP_Y - 114, lx + 24, ROAD_TOP_Y - 110);
    ctx.stroke();
    ctx.fillStyle = '#fff9df';
    ctx.fillRect(lx + 18, ROAD_TOP_Y - 113, 12, 4);
  }

  // 3. 港珠澳大桥双向宽阔跨海沥青公路桥面（高速掠过的虚线车道标线营造疾驰向香港的速度感）
  const roadGrad = ctx.createLinearGradient(0, ROAD_TOP_Y, 0, ROAD_BOT_Y);
  roadGrad.addColorStop(0.0, '#5a6678');
  roadGrad.addColorStop(0.22, '#475264');
  roadGrad.addColorStop(0.82, '#394354');
  roadGrad.addColorStop(1.0, '#2e3746');
  ctx.fillStyle = roadGrad;
  ctx.fillRect(0, ROAD_TOP_Y, 1920, ROAD_BOT_Y - ROAD_TOP_Y);

  // 远近双侧白色实线边线
  ctx.fillStyle = 'rgba(244, 248, 252, 0.72)';
  ctx.fillRect(0, ROAD_TOP_Y + 12, 1920, 3.5);
  ctx.fillRect(0, ROAD_BOT_Y - 16, 1920, 4);

  // 高速向后疾驰的白色虚线车道分隔线
  ctx.fillStyle = 'rgba(255, 252, 242, 0.85)';
  const dashPeriod = 156;
  const dashShift = (t * 620) % dashPeriod;
  for (let dx = -dashPeriod; dx < 1920 + dashPeriod; dx += dashPeriod) {
    ctx.fillRect(dx - dashShift, ROAD_TOP_Y + 76, 68, 5.5);
  }
  ctx.restore();
}

/** 绘制香槟金色原创港珠澳跨海穿梭巴士（无商业商标，大面积全景车窗清晰呈现并肩坐着望向香港的十五与辣条） */
function drawHzmbShuttleBus(ctx, busX, wheelY, t) {
  const bounce = Math.sin(t * 14.5) * 1.3;
  ctx.save();
  ctx.translate(busX, wheelY + bounce);

  // 1. 巴士投在阳光沥青桥面上的扎实接地投影
  const shGrad = ctx.createRadialGradient(0, 4, 40, 0, 4, 385);
  shGrad.addColorStop(0, 'rgba(18, 24, 34, 0.62)');
  shGrad.addColorStop(0.76, 'rgba(18, 24, 34, 0.34)');
  shGrad.addColorStop(1, 'rgba(18, 24, 34, 0)');
  ctx.fillStyle = shGrad;
  ctx.beginPath();
  ctx.ellipse(0, 6, 385, 19, 0, 0, TAU);
  ctx.fill();

  // 2. 顶部流线型白色空调罩
  ctx.fillStyle = '#eff4f8';
  ctx.beginPath();
  ctx.roundRect(-142, -264, 244, 22, [12, 12, 2, 2]);
  ctx.fill();
  ctx.strokeStyle = '#9aa8b6';
  ctx.lineWidth = 1.6;
  ctx.stroke();

  // 3. 车身主体香槟金涂装（原创流线型高顶跨海巴士，车头朝右驶向香港，0 任何商标文字）
  const bodyGrad = ctx.createLinearGradient(0, -246, 0, -14);
  bodyGrad.addColorStop(0.0, '#fbf0cc');
  bodyGrad.addColorStop(0.32, '#ebc26c');
  bodyGrad.addColorStop(0.72, '#d59d42');
  bodyGrad.addColorStop(1.0, '#a67428');
  ctx.fillStyle = bodyGrad;
  ctx.beginPath();
  ctx.moveTo(-342, -220);
  ctx.quadraticCurveTo(-342, -246, -306, -246);
  ctx.lineTo(298, -246);
  ctx.quadraticCurveTo(334, -246, 346, -206);
  ctx.lineTo(356, -86);
  ctx.quadraticCurveTo(360, -20, 336, -14);
  ctx.lineTo(-328, -14);
  ctx.quadraticCurveTo(-346, -14, -346, -38);
  ctx.closePath();
  ctx.fill();
  ctx.strokeStyle = '#6c4d24';
  ctx.lineWidth = 2.2;
  ctx.stroke();

  // 车身下方珍珠白与海洋蓝动感速度腰线装饰（纯几何线条）
  ctx.fillStyle = '#faf7ee';
  ctx.fillRect(-344, -70, 694, 14);
  ctx.fillStyle = '#255a8a';
  ctx.fillRect(-344, -56, 694, 9);

  // 4. 右侧全景前挡风玻璃、暖亮日间行车灯与驾驶席剪影
  ctx.fillStyle = '#23384d';
  ctx.beginPath();
  ctx.moveTo(272, -226);
  ctx.lineTo(332, -222);
  ctx.lineTo(346, -98);
  ctx.lineTo(272, -98);
  ctx.closePath();
  ctx.fill();
  // 前挡风玻璃蓝天斜反光
  ctx.fillStyle = 'rgba(186, 224, 250, 0.34)';
  ctx.beginPath();
  ctx.moveTo(286, -224);
  ctx.lineTo(318, -222);
  ctx.lineTo(304, -98);
  ctx.lineTo(276, -98);
  ctx.closePath();
  ctx.fill();
  // 车头明亮暖白 LED 前大灯与微弱前照光晕
  const headGlow = ctx.createRadialGradient(352, -40, 2, 376, -40, 56);
  headGlow.addColorStop(0, 'rgba(255, 252, 224, 0.85)');
  headGlow.addColorStop(1, 'rgba(255, 245, 196, 0)');
  ctx.fillStyle = headGlow;
  ctx.beginPath();
  ctx.arc(376, -40, 56, 0, TAU);
  ctx.fill();
  ctx.fillStyle = '#fffbe0';
  ctx.beginPath();
  ctx.roundRect(334, -48, 22, 14, 5);
  ctx.fill();
  // 车尾红色示廓尾灯
  ctx.fillStyle = '#e04238';
  ctx.beginPath();
  ctx.roundRect(-346, -54, 10, 22, 3);
  ctx.fill();

  // 5. 超大通透观海侧车窗（清晰框住并肩坐着、面朝香港微笑的十五与辣条！）
  const winX = -312;
  const winY = -222;
  const winW = 568;
  const winH = 136;

  ctx.save();
  ctx.beginPath();
  ctx.roundRect(winX, winY, winW, winH, 16);
  ctx.clip();

  // 车厢内明亮暖米色顶棚 + 透过对侧车窗映出的清透晴海蓝天底色
  const cabSky = ctx.createLinearGradient(0, winY, 0, winY + winH);
  cabSky.addColorStop(0.0, '#d8e8f5');
  cabSky.addColorStop(0.55, '#eef5fb');
  cabSky.addColorStop(1.0, '#c6dae8');
  ctx.fillStyle = cabSky;
  ctx.fillRect(winX, winY, winW, winH);

  // 车厢顶部暖白灯槽与轻质行李架投影
  ctx.fillStyle = 'rgba(54, 68, 86, 0.25)';
  ctx.fillRect(winX, winY, winW, 18);

  // 前后排深海军蓝舒适巴士高背靠椅（与两人并肩座位自然衔接）
  for (const sx of [-248, -162, -48, 46, 152, 226]) {
    ctx.fillStyle = sx === -48 || sx === 46 ? '#2a4a70' : 'rgba(42, 66, 96, 0.58)';
    ctx.beginPath();
    ctx.roundRect(sx - 34, -148, 66, 78, [14, 14, 0, 0]);
    ctx.fill();
    ctx.fillStyle = 'rgba(248, 245, 236, 0.85)';
    ctx.beginPath();
    ctx.roundRect(sx - 24, -144, 46, 16, 6);
    ctx.fill();
  }

  // 坐在全景观海窗内并肩面朝香港微笑的十五与辣条（完整呈现面部、眼镜、长发与夏末着装！）
  drawCharacter(ctx, 'shiwu', {
    x: -44,
    y: 44,
    scale: 0.72,
    season: 'late_summer',
    action: 'sit_window',
    facing: 1,
    wind: 0.04,
    t,
  });
  drawCharacter(ctx, 'latiao', {
    x: 48,
    y: 44,
    scale: 0.72,
    season: 'late_summer',
    action: 'sit_window',
    facing: 1,
    wind: 0.05,
    t,
    phaseOffset: 0.7,
  });

  // 细雅的车窗分格立柱（刻意避开两人面部与肩膀，分布于左右两侧窗格）
  ctx.fillStyle = '#24303e';
  for (const mx of [-152, 136]) {
    ctx.fillRect(mx - 4, winY, 8, winH);
  }

  // 车窗玻璃清透斜向阳光掠光（保留 100% 人物清晰度）
  ctx.fillStyle = 'rgba(255, 255, 255, 0.16)';
  for (const gx of [-255, -88, 92, 195]) {
    ctx.beginPath();
    ctx.moveTo(gx, winY);
    ctx.lineTo(gx + 34, winY);
    ctx.lineTo(gx - 18, winY + winH);
    ctx.lineTo(gx - 52, winY + winH);
    ctx.closePath();
    ctx.fill();
  }
  ctx.restore();

  // 车窗深灰铝合金外密封框
  ctx.strokeStyle = '#283342';
  ctx.lineWidth = 5;
  ctx.beginPath();
  ctx.roundRect(winX, winY, winW, winH, 16);
  ctx.stroke();

  // 车体行李舱门细缝线
  ctx.strokeStyle = 'rgba(104, 72, 30, 0.42)';
  ctx.lineWidth = 1.6;
  for (const dx of [-135, -20, 95]) {
    ctx.beginPath();
    ctx.moveTo(dx, -44);
    ctx.lineTo(dx, -16);
    ctx.stroke();
  }

  // 6. 前后两只高速旋转的银灰铝合金巴士车轮
  for (const wx of [-206, 198]) {
    ctx.fillStyle = '#181e28';
    ctx.beginPath();
    ctx.arc(wx, -16, 44, Math.PI, 0);
    ctx.fill();

    ctx.save();
    ctx.translate(wx, -14);
    ctx.fillStyle = '#1f252e';
    ctx.beginPath();
    ctx.arc(0, 0, 35, 0, TAU);
    ctx.fill();
    ctx.strokeStyle = '#485260';
    ctx.lineWidth = 3;
    ctx.stroke();

    // 旋转铝合金轮毂辐条
    ctx.fillStyle = '#cfd8e2';
    ctx.beginPath();
    ctx.arc(0, 0, 20, 0, TAU);
    ctx.fill();
    ctx.strokeStyle = '#5c6878';
    ctx.lineWidth = 2.6;
    const rot = t * 18;
    for (let s = 0; s < 5; s++) {
      const a = rot + (s * TAU) / 5;
      ctx.beginPath();
      ctx.moveTo(0, 0);
      ctx.lineTo(Math.cos(a) * 18, Math.sin(a) * 18);
      ctx.stroke();
    }
    ctx.fillStyle = '#3a4656';
    ctx.beginPath();
    ctx.arc(0, 0, 5.5, 0, TAU);
    ctx.fill();
    ctx.restore();
  }

  ctx.restore();
}

/** 绘制前景桥面外缘低护栏、高架混凝土箱梁与矗立在伶仃洋海面上的跨海桥墩（前层） */
function drawHzmbForegroundViaduct(ctx, scrollX, t) {
  const ROAD_BOT_Y = 906;
  ctx.save();

  // 近侧简洁低矮防撞护栏与银白钢横杆（不遮挡巴士车窗与乘客，衬托桥梁立体纵深）
  ctx.fillStyle = '#d4dee8';
  ctx.fillRect(0, ROAD_BOT_Y - 6, 1920, 12);
  ctx.fillStyle = '#f4f8fc';
  ctx.fillRect(0, ROAD_BOT_Y - 8, 1920, 3);

  // 高架箱梁受光斜面与底部深蓝灰投影
  const beamGrad = ctx.createLinearGradient(0, ROAD_BOT_Y + 6, 0, 964);
  beamGrad.addColorStop(0, '#c6d2de');
  beamGrad.addColorStop(0.42, '#99abbe');
  beamGrad.addColorStop(1, '#5e748b');
  ctx.fillStyle = beamGrad;
  ctx.fillRect(0, ROAD_BOT_Y + 6, 1920, 58);

  // 桥下碧蓝伶仃洋海面与高速掠过的混凝土双柱桥墩
  const underSea = ctx.createLinearGradient(0, 964, 0, 1080);
  underSea.addColorStop(0, '#0f4c7a');
  underSea.addColorStop(1, '#0a3358');
  ctx.fillStyle = underSea;
  ctx.fillRect(0, 964, 1920, 116);

  const pierPeriod = 460;
  const pierShift = ((t * 420) % pierPeriod + pierPeriod) % pierPeriod;
  for (let px = -pierPeriod; px < 1920 + pierPeriod; px += pierPeriod) {
    const x = px - pierShift;
    ctx.fillStyle = '#8fa3b8';
    ctx.fillRect(x - 24, 962, 48, 118);
    ctx.fillStyle = '#5e738a';
    ctx.fillRect(x + 4, 962, 20, 118);
    // 桥墩底座海面碎白浪花
    ctx.fillStyle = 'rgba(224, 246, 255, 0.52)';
    ctx.beginPath();
    ctx.ellipse(x, 1068, 48, 7, 0, 0, TAU);
    ctx.fill();
  }

  // 桥下海面飞速掠过的明亮浪纹碎金
  for (let i = 0; i < 16; i++) {
    const wx = ((i * 155 - t * 380) % 2100 + 2100) % 2100 - 90;
    const wy = 980 + (i % 4) * 24;
    ctx.fillStyle = i % 2 === 0 ? 'rgba(255, 242, 196, 0.42)' : 'rgba(186, 232, 255, 0.34)';
    ctx.fillRect(wx, wy, 64, 2.8);
  }
  ctx.restore();
}

/** 黄金树大厅漫天旋转飘落的璀璨金箔光点 */
function drawFallingGoldFoil(ctx, t, alpha = 1) {
  if (alpha <= 0.01) return;
  const rng = createRng(6263);
  ctx.save();
  ctx.globalAlpha = alpha;
  for (let i = 0; i < 86; i++) {
    const x = 180 + rng() * 1560 + Math.sin(t * 2.1 + i) * 32;
    const y = ((rng() * 1080 + t * (92 + rng() * 78)) % 1080);
    const sz = 4 + rng() * 6;
    const flip = Math.cos(t * 5.2 + i * 1.3);
    ctx.save();
    ctx.translate(x, y);
    ctx.rotate(t * 1.6 + i);
    ctx.fillStyle = i % 3 === 0 ? '#fff7d4' : i % 2 === 0 ? '#ffd86b' : '#f2ae3d';
    ctx.fillRect(-sz * 0.5, -sz * 0.35 * flip, sz, Math.max(2, Math.abs(sz * 0.7 * flip)));
    ctx.restore();
  }
  ctx.restore();
}

export function renderAt(ctx, clock, layers, sub) {
  const { localBar, spanBars, t } = clock;

  if (localBar < 1.05) {
    // Bar 61–62：大三巴牌坊与葡式老街尽头的新葡京金色莲花塔魔幻古今同框
    ctx.drawImage(layers.macauStreetBg, 0, 0);

    drawCouple(ctx, {
      x: lerp(655, 935, localBar / 1.05),
      y: 948,
      scale: 1.05,
      spacing: 78,
      season: 'late_summer',
      style: 'watercolor',
      interaction: 'walk_together',
      wind: 0.34,
      t,
    });
  } else if (localBar < 2.2) {
    // Bar 62–63：华丽十二星座藻井穹顶大厅，璀璨【黄金树】从地面中央缓缓升起舒展与漫天金箔
    const treeU = (localBar - 1.05) / 1.15;
    const rise = smootherstep(0.05, 0.72, treeU);
    ctx.drawImage(layers.goldenHallBg, 0, 0);

    // 璀璨黄金树升起舒展金枝
    drawGoldenTree(ctx, 960, 828, rise, t);

    // 两人站在穹顶大理石前坪并肩仰望，周身被暖金圣光轻柔映亮
    drawCharacter(ctx, 'shiwu', {
      x: 595,
      y: 956,
      scale: 1.08,
      season: 'late_summer',
      action: 'stand',
      facing: 1,
      wind: 0.16,
      t,
    });
    drawCharacter(ctx, 'latiao', {
      x: 682,
      y: 956,
      scale: 1.08,
      season: 'late_summer',
      action: 'stand',
      facing: 1,
      wind: 0.18,
      t,
      phaseOffset: 0.65,
    });

    // 黄金树洒向双人侧脸的柔暖流金侧逆光晕
    const rimGold = ctx.createRadialGradient(665, 815, 20, 665, 825, 195);
    rimGold.addColorStop(0, `rgba(255, 224, 128, ${0.22 * rise})`);
    rimGold.addColorStop(1, 'rgba(255, 204, 92, 0)');
    ctx.fillStyle = rimGold;
    ctx.beginPath();
    ctx.arc(665, 825, 195, 0, TAU);
    ctx.fill();

    // 漫天飞舞旋转的璀璨金箔光点
    drawFallingGoldFoil(ctx, t, 0.94);

    // 尾声金箔化作金色辉光衔接伶仃洋海面碎金
    const goldTrans = smoothstep(0.82, 0.99, treeU);
    if (goldTrans > 0.01) {
      ctx.fillStyle = `rgba(255, 232, 162, ${goldTrans * 0.68})`;
      ctx.fillRect(0, 0, 1920, 1080);
    }
  } else {
    // Bar 63–65：香槟金色跨海巴士载着十五与辣条，沿着宏伟【港珠澳大桥】驶向远方香港！
    const bridgeU = (localBar - 2.2) / 1.8;
    ctx.drawImage(layers.lingdingSeaBg, 0, 0);

    // 远处缓行的伶仃洋集装箱货轮（低速视差，衬托跨海巴士的高速驰骋）
    ctx.save();
    ctx.translate(1065 - bridgeU * 95, 646);
    ctx.fillStyle = '#35566e';
    ctx.beginPath();
    ctx.moveTo(-71, -12);
    ctx.lineTo(77, -12);
    ctx.lineTo(62, 1);
    ctx.lineTo(-62, 1);
    ctx.fill();
    ctx.fillStyle = '#edf3ec';
    ctx.fillRect(-55, -31, 16, 20);
    ctx.fillRect(-58, -31, 22, 4);
    for (let k = 0; k < 5; k++) {
      ctx.fillStyle = ['#ac6354', '#8f9ca1', '#bf8b6a'][k % 3];
      ctx.fillRect(-32 + k * 19, -24 + (k % 2) * 4, 18, 12 - (k % 2) * 4);
    }
    ctx.restore();

    // 1. 宏伟港珠澳大桥中国结主塔、白海豚桥塔与疾驰向前的跨海公路桥面
    const scrollX = lerp(240, -680, bridgeU);
    drawHzmbBridgeRoadwayAndTowers(ctx, scrollX, t);

    // 2. 主角香槟金跨海巴士沿桥面从左向右平稳驰向香港，全景大窗内清晰可见并肩同坐的十五与辣条
    const busX = lerp(520, 1260, bridgeU);
    drawHzmbShuttleBus(ctx, busX, 886, t);

    // 3. 近侧桥梁护栏、混凝土箱梁与海中桥墩
    drawHzmbForegroundViaduct(ctx, scrollX, t);
  }


}
