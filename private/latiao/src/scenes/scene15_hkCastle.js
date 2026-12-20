/**
 * 【阶段 3 · 第三批精制 · 精修版】第 15 幕：香港秋日童话城堡 (`src/scenes/scene15_hkCastle.js`)
 * Bar 65–69 (8.0s, 2026.10)
 *
 * 视觉分镜与合规红线：
 * - Bar 65–66 (localBar 0..1.1)：璀璨迷人的【维多利亚港夜景】山海画卷（太平山夜脊半山星火与亮灯凌霄阁、
 *   精绘港岛标志性夜景天际线：香港会展中心飞鸟弧顶、中环广场金塔、中银大厦白色 X 型发光棱面与双天线、
 *   外露钢构悬吊大楼、怡和大厦圆形舷窗、中环海滨摩天轮、国际金融中心二期皇冠塔顶、中环中心霓虹光带，0 任何商业商标文字；
 *   海面铺开缤纷霓虹水波倒影，暖灯绿白渡轮与红帆古帆船悠然驶过）；两人牵手漫步尖沙咀暖灯海滨长廊，辣条手握五彩气球；
 * - Bar 66–68 (localBar 1.1..3.15)：低机位仰拍融合七座错落蓝顶尖塔与鎏金玫瑰拱门的**马卡龙粉蓝金梦幻童话城堡**
 *   + 碧蓝护城河倒影石桥 + 法式修剪花坛与维多利亚复古花灯（与东京夜场、北京暮色古堡彻底区分，严禁迪士尼商标或版权角色）；
 *   两人在花园喷泉广场欢笑欢呼，漫天彩色纸屑与白日彩烟礼花齐飞；
 * - Bar 68–69 (localBar 3.15..4.0)：在最灿烂明媚的笑颜中温柔渐暗收束至纯黑留白，
 *   为第 16 幕非线性时空反转留出静谧戏剧呼吸。
 */

import { TAU, lerp, smoothstep, smootherstep, createRng } from '../beat/timeline.js';
import { bakeAtelierLayer } from '../kit/atelier.js';
import { drawMacaronFairyCastle, drawVolumetricCloud } from '../kit/landmarks.js';

import { withCameraTransform } from '../main/camera.js';
import { drawCouple } from '../rig/couple.js';

export function initScene() {
  // 1. 璀璨【维多利亚港夜景】、太平山半山星火与凌霄阁、精绘港岛标志性摩天楼群与尖沙咀暖灯海滨长廊 (1920x1080)
  const victoriaHarbourBg = bakeAtelierLayer({
    seed: 20261015,
    paper: {
      baseColor: '#070e22',
      tintColor: '#1a284c',
      mode: 'xuan',
      grainStrength: 0.56,
      vignette: 0.24,
    },
    under2D: (ctx) => {
      // 深靛宝蓝维港夜空 -> 港岛中环海平线暖紫霓虹夜霭渐变
      const sky = ctx.createLinearGradient(0, 0, 0, 562);
      sky.addColorStop(0.0, '#040917');
      sky.addColorStop(0.42, '#0c1836');
      sky.addColorStop(0.78, '#1b2c56');
      sky.addColorStop(1.0, '#303b66');
      ctx.fillStyle = sky;
      ctx.fillRect(0, 0, 1920, 562);

      // 维港夜空散落清澈微星与柔和都市夜云
      const starRng = createRng(20261018);
      for (let s = 0; s < 72; s++) {
        const sx = starRng() * 1920;
        const sy = starRng() * 290;
        ctx.fillStyle = `rgba(235, 244, 255, ${0.18 + starRng() * 0.45})`;
        ctx.beginPath();
        ctx.arc(sx, sy, 0.8 + starRng() * 1.4, 0, TAU);
        ctx.fill();
      }
      for (const [cx, cy, rx, ry] of [[340, 138, 280, 62], [990, 118, 340, 68], [1580, 152, 270, 58]]) {
        ctx.save();
        ctx.translate(cx, cy);
        ctx.scale(1, ry / rx);
        const cl = ctx.createRadialGradient(0, 0, 12, 0, 0, rx);
        cl.addColorStop(0, 'rgba(66, 92, 148, 0.24)');
        cl.addColorStop(1, 'rgba(20, 32, 64, 0)');
        ctx.fillStyle = cl;
        ctx.beginPath();
        ctx.arc(0, 0, rx, 0, TAU);
        ctx.fill();
        ctx.restore();
      }

      // 港岛中环都市夜空微弱光晕与柔和“幻彩咏香江”建筑天际光束
      const cityGlow = ctx.createRadialGradient(940, 535, 40, 940, 535, 780);
      cityGlow.addColorStop(0, 'rgba(92, 168, 245, 0.24)');
      cityGlow.addColorStop(0.55, 'rgba(225, 136, 178, 0.12)');
      cityGlow.addColorStop(1, 'rgba(20, 32, 64, 0)');
      ctx.fillStyle = cityGlow;
      ctx.fillRect(0, 0, 1920, 562);

      for (const [bx, ang, col] of [
        [688, -0.22, 'rgba(136, 224, 255, 0.14)'],
        [1174, 0.16, 'rgba(182, 236, 255, 0.16)'],
        [1389, 0.28, 'rgba(246, 156, 226, 0.12)'],
        [460, -0.3, 'rgba(255, 214, 132, 0.12)'],
      ]) {
        ctx.save();
        ctx.translate(bx, 310);
        ctx.rotate(ang);
        const beam = ctx.createLinearGradient(0, 0, 0, -340);
        beam.addColorStop(0, col);
        beam.addColorStop(1, 'rgba(255, 255, 255, 0)');
        ctx.fillStyle = beam;
        ctx.beginPath();
        ctx.moveTo(-10, 0);
        ctx.lineTo(10, 0);
        ctx.lineTo(44, -340);
        ctx.lineTo(-44, -340);
        ctx.closePath();
        ctx.fill();
        ctx.restore();
      }

      // 太平山深黛夜色层叠山脊与半山万家灯火
      ctx.fillStyle = '#111d36';
      ctx.beginPath();
      ctx.moveTo(0, 562);
      ctx.quadraticCurveTo(350, 316, 760, 358);
      ctx.quadraticCurveTo(1180, 282, 1610, 386);
      ctx.quadraticCurveTo(1790, 428, 1920, 408);
      ctx.lineTo(1920, 562);
      ctx.closePath();
      ctx.fill();

      ctx.fillStyle = '#0c1529';
      ctx.beginPath();
      ctx.moveTo(0, 562);
      ctx.quadraticCurveTo(460, 405, 920, 442);
      ctx.quadraticCurveTo(1380, 392, 1920, 472);
      ctx.lineTo(1920, 562);
      ctx.closePath();
      ctx.fill();

      // 半山豪宅与山道点点暖金星火
      const hillRng = createRng(20261019);
      for (let h = 0; h < 115; h++) {
        const hx = 140 + hillRng() * 1640;
        const hy = 355 + hillRng() * 145;
        ctx.fillStyle = h % 3 === 0 ? 'rgba(255, 224, 152, 0.58)' : 'rgba(255, 200, 122, 0.36)';
        ctx.fillRect(hx, hy, 2.4 + hillRng() * 2.2, 2.0);
      }

      // 太平山顶经典碗形亮灯【凌霄阁】观景台（置于怡和大厦与 IFC 之间山脊制高点，完整无遮挡）
      const peakX = 1026;
      const peakGlow = ctx.createRadialGradient(peakX, 305, 4, peakX, 305, 52);
      peakGlow.addColorStop(0, 'rgba(255, 232, 168, 0.55)');
      peakGlow.addColorStop(1, 'rgba(255, 210, 128, 0)');
      ctx.fillStyle = peakGlow;
      ctx.beginPath();
      ctx.arc(peakX, 305, 52, 0, TAU);
      ctx.fill();
      ctx.fillStyle = '#1e2c44';
      ctx.fillRect(peakX - 27, 305, 54, 18);
      ctx.fillStyle = '#ffe59a';
      ctx.fillRect(peakX - 23, 309, 46, 5);
      ctx.fillStyle = '#d6e4f2';
      ctx.beginPath();
      ctx.moveTo(peakX - 40, 297);
      ctx.quadraticCurveTo(peakX, 312, peakX + 40, 297);
      ctx.lineTo(peakX + 32, 307);
      ctx.lineTo(peakX - 32, 307);
      ctx.closePath();
      ctx.fill();
    },
    over2D: (ctx) => {
      const skylineY = 562;
      const city = createRng(7528);

      // 1. 远层高密度港岛背景摩天楼群（点亮万家暖黄/冰蓝/珊瑚窗格，烘托前景七大标志性建筑）
      for (let x = -10; x < 1930; x += 26) {
        const h = (82 + city() * 145) * (0.62 + 0.38 * Math.sin((x / 1920) * Math.PI));
        const bw = 24 + (city() * 16);
        ctx.fillStyle = city() > 0.5 ? '#101c36' : '#152442';
        ctx.fillRect(x, skylineY - h, bw, h);
        for (let wy = skylineY - h + 7; wy < skylineY - 10; wy += 9) {
          for (let wx = x + 3; wx < x + bw - 5; wx += 6) {
            const p = city();
            if (p > 0.56) {
              ctx.fillStyle = p > 0.85
                ? 'rgba(138, 224, 255, 0.45)'
                : 'rgba(255, 222, 152, 0.42)';
              ctx.fillRect(wx, wy, 3.6, 4.2);
            }
          }
        }
      }

      // 通用高层细密发光窗点辅助函数
      const fillLitGrid = (bx, topY, bw, bh, palette, density = 0.52) => {
        for (let wy = topY + 10; wy < topY + bh - 10; wy += 11) {
          for (let wx = bx + 6; wx < bx + bw - 8; wx += 9) {
            if (city() > 1 - density) {
              ctx.fillStyle = palette[Math.floor(city() * palette.length)];
              ctx.fillRect(wx, wy, 5, 5.2);
            }
          }
        }
      };

      // 2. 两侧辅楼剪影（铜锣湾左侧 + 上环右侧，构成饱满天际线曲线）
      const sideTowers = [
        { x: 24, w: 62, h: 174, rim: '#6cb8e8' },
        { x: 525, w: 64, h: 218, rim: '#ffd988' },
        { x: 1246, w: 66, h: 226, rim: '#88d8ff' },
        { x: 1468, w: 72, h: 242, rim: '#9ad6ff' },
        { x: 1564, w: 66, h: 196, rim: '#ffd28a' },
        { x: 1656, w: 78, h: 168, rim: '#7ec8f4' },
        { x: 1762, w: 64, h: 144, rim: '#f8a8c6' },
        { x: 1846, w: 58, h: 126, rim: '#92d4ff' },
      ];
      for (const st of sideTowers) {
        const tg = ctx.createLinearGradient(st.x, skylineY - st.h, st.x + st.w, skylineY);
        tg.addColorStop(0, '#182b4d');
        tg.addColorStop(1, '#0e1930');
        ctx.fillStyle = tg;
        ctx.fillRect(st.x, skylineY - st.h, st.w, st.h);
        ctx.fillStyle = st.rim;
        ctx.fillRect(st.x, skylineY - st.h, st.w, 3);
        fillLitGrid(st.x, skylineY - st.h, st.w, st.h, ['rgba(255,226,158,0.52)', 'rgba(154,226,255,0.44)', 'rgba(255,248,225,0.62)'], 0.56);
      }

      // === 【核心标志建筑 1】中环广场（Central Plaza · x=420, 标志性暖金三棱柱与璀璨金色尖顶） ===
      {
        const bx = 420, bw = 72, bh = 310, topY = skylineY - bh;
        const g = ctx.createLinearGradient(bx, topY, bx + bw, topY);
        g.addColorStop(0.0, '#3a3444');
        g.addColorStop(0.45, '#594b4a');
        g.addColorStop(1.0, '#232032');
        ctx.fillStyle = g;
        ctx.fillRect(bx, topY, bw, bh);
        // 标志性暖金色玻璃幕墙窗带
        fillLitGrid(bx, topY, bw, bh, ['rgba(255, 218, 128, 0.72)', 'rgba(255, 242, 186, 0.58)', 'rgba(246, 178, 92, 0.52)'], 0.72);
        // 四条金色发光竖向棱边
        ctx.fillStyle = 'rgba(255, 224, 146, 0.85)';
        ctx.fillRect(bx, topY, 2.5, bh);
        ctx.fillRect(bx + bw - 2.5, topY, 2.5, bh);
        ctx.fillRect(bx + bw * 0.5 - 1, topY, 2, bh);
        // 标志性阶梯金字塔发光塔冠（暖金 + 粉紫霓虹灯环）与细长发光尖针
        ctx.fillStyle = '#3b3346';
        ctx.beginPath();
        ctx.moveTo(bx + 6, topY);
        ctx.lineTo(bx + bw * 0.5, topY - 46);
        ctx.lineTo(bx + bw - 6, topY);
        ctx.closePath();
        ctx.fill();
        for (const [dy, wFrac, col] of [[6, 0.82, '#ffe188'], [16, 0.62, '#ff9ac6'], [26, 0.42, '#9ce8ff'], [36, 0.22, '#fff5cc']]) {
          const hw = bw * 0.5 * wFrac;
          ctx.fillStyle = col;
          ctx.fillRect(bx + bw * 0.5 - hw, topY - dy, hw * 2, 3.2);
        }
        ctx.strokeStyle = '#fff5cf';
        ctx.lineWidth = 2.4;
        ctx.beginPath();
        ctx.moveTo(bx + bw * 0.5, topY - 46);
        ctx.lineTo(bx + bw * 0.5, topY - 96);
        ctx.stroke();
      }

      // === 【核心标志建筑 2】中银大厦（Bank of China Tower · x=640, 贝聿铭经典四段斜切三角棱面与发光白色 X 型钢架） ===
      {
        const bx = 636, bw = 96, bh = 342, topY = skylineY - bh;
        // 主体深邃蓝青玻璃幕墙（四段阶梯斜切造型）
        const bocGrad = ctx.createLinearGradient(bx, topY, bx + bw, skylineY);
        bocGrad.addColorStop(0.0, '#183a5c');
        bocGrad.addColorStop(0.55, '#122c4a');
        bocGrad.addColorStop(1.0, '#0a1c34');
        ctx.fillStyle = bocGrad;
        ctx.beginPath();
        ctx.moveTo(bx, skylineY);
        ctx.lineTo(bx, topY + 115);
        ctx.lineTo(bx + bw * 0.5, topY + 62);
        ctx.lineTo(bx + bw * 0.5, topY + 34);
        ctx.lineTo(bx + bw, topY - 22);
        ctx.lineTo(bx + bw, skylineY);
        ctx.closePath();
        ctx.fill();

        // 内部微亮青蓝办公窗点
        ctx.save();
        ctx.clip();
        fillLitGrid(bx, topY - 20, bw, bh + 20, ['rgba(164, 232, 255, 0.34)', 'rgba(232, 248, 255, 0.44)'], 0.42);
        ctx.restore();

        // 标志性璀璨发光白色 X 型立体交叉钢构棱线（加柔和外发光，维港夜景一眼可辨！）
        ctx.save();
        ctx.shadowColor = '#7ee2ff';
        ctx.shadowBlur = 12;
        ctx.strokeStyle = '#eefaff';
        ctx.lineWidth = 3.2;
        ctx.lineJoin = 'round';
        // 外框与中脊竖线
        ctx.beginPath();
        ctx.moveTo(bx, skylineY);
        ctx.lineTo(bx, topY + 115);
        ctx.lineTo(bx + bw * 0.5, topY + 62);
        ctx.lineTo(bx + bw * 0.5, topY + 34);
        ctx.lineTo(bx + bw, topY - 22);
        ctx.lineTo(bx + bw, skylineY);
        ctx.moveTo(bx + bw * 0.5, skylineY);
        ctx.lineTo(bx + bw * 0.5, topY + 34);
        // 三层标志性大交叉 X 发光三角钢架
        const tiers = [
          [topY + 115, topY + 215],
          [topY + 215, topY + 315],
        ];
        for (const [y0, y1] of tiers) {
          ctx.moveTo(bx, y0);
          ctx.lineTo(bx + bw, y1);
          ctx.moveTo(bx + bw, y0);
          ctx.lineTo(bx, y1);
          ctx.moveTo(bx, y0);
          ctx.lineTo(bx + bw, y0);
        }
        // 右半高段斜切交叉棱线
        ctx.moveTo(bx + bw * 0.5, topY + 34);
        ctx.lineTo(bx + bw, topY + 115);
        ctx.moveTo(bx + bw, topY - 22);
        ctx.lineTo(bx + bw * 0.5, topY + 115);
        ctx.stroke();

        // 标志性双针发光白色天线
        ctx.lineWidth = 2.4;
        ctx.beginPath();
        ctx.moveTo(bx + bw * 0.72, topY - 6);
        ctx.lineTo(bx + bw * 0.72, topY - 82);
        ctx.moveTo(bx + bw * 0.9, topY - 16);
        ctx.lineTo(bx + bw * 0.9, topY - 94);
        ctx.stroke();
        ctx.restore();
      }

      // === 【核心标志建筑 3】中环外露钢构悬吊大楼（HSBC 建筑结构意象 · x=764, 0 银行文字商标） ===
      {
        const bx = 762, bw = 88, bh = 212, topY = skylineY - bh;
        ctx.fillStyle = '#14233b';
        ctx.fillRect(bx, topY, bw, bh);
        // 阶梯错落高顶与通透暖白玻璃中庭窗格
        ctx.fillStyle = '#1b3152';
        ctx.fillRect(bx + 10, topY - 18, bw - 20, 18);
        fillLitGrid(bx + 4, topY, bw - 8, bh, ['rgba(255, 242, 206, 0.72)', 'rgba(182, 232, 255, 0.62)'], 0.75);
        // 外露钢结构双竖柱 + 5 层强辨识度斜撑悬吊钢桁架
        ctx.strokeStyle = '#9ec0db';
        ctx.lineWidth = 3.2;
        for (const ox of [14, 44, 74]) {
          ctx.beginPath();
          ctx.moveTo(bx + ox, topY - 14);
          ctx.lineTo(bx + ox, skylineY);
          ctx.stroke();
        }
        ctx.strokeStyle = '#d4ebff';
        ctx.lineWidth = 2.6;
        for (let k = 0; k < 4; k++) {
          const ty = topY + 26 + k * 46;
          ctx.beginPath();
          ctx.moveTo(bx + 2, ty);
          ctx.lineTo(bx + bw - 2, ty);
          ctx.moveTo(bx + 14, ty);
          ctx.lineTo(bx + 44, ty - 14);
          ctx.lineTo(bx + 74, ty);
          ctx.stroke();
        }
      }

      // === 【核心标志建筑 4】怡和大厦（Jardine House · x=880, 维港辨识度极高的“千只发光圆形舷窗”白塔） ===
      {
        const bx = 878, bw = 76, bh = 228, topY = skylineY - bh;
        const jGrad = ctx.createLinearGradient(bx, topY, bx + bw, topY);
        jGrad.addColorStop(0, '#3a4a62');
        jGrad.addColorStop(0.55, '#526580');
        jGrad.addColorStop(1, '#26344a');
        ctx.fillStyle = jGrad;
        ctx.fillRect(bx, topY, bw, bh);
        ctx.fillStyle = 'rgba(230, 242, 255, 0.6)';
        ctx.fillRect(bx, topY, bw, 3.5);
        // 标志性整齐矩阵排列的暖金/暖白圆形舷窗（一眼认出中环怡和大厦！）
        for (let row = 0; row < 15; row++) {
          const cy = topY + 14 + row * 14;
          for (let col = 0; col < 5; col++) {
            const cx = bx + 11 + col * 13.5;
            const lit = city() > 0.22;
            ctx.fillStyle = lit
              ? (city() > 0.35 ? 'rgba(255, 232, 166, 0.88)' : 'rgba(214, 242, 255, 0.84)')
              : 'rgba(22, 34, 52, 0.72)';
            ctx.beginPath();
            ctx.arc(cx, cy, 4.1, 0, TAU);
            ctx.fill();
          }
        }
      }

      // === 【核心标志建筑 5】国际金融中心二期（Two IFC · x=1122, 维港最高皇冠塔顶摩天巨塔） ===
      {
        const bx = 1122, bw = 92, bh = 394, topY = skylineY - bh;
        const ifcGrad = ctx.createLinearGradient(bx, topY, bx + bw, skylineY);
        ifcGrad.addColorStop(0.0, '#2a4d78');
        ifcGrad.addColorStop(0.5, '#1c3759');
        ifcGrad.addColorStop(1.0, '#10213a');
        ctx.fillStyle = ifcGrad;
        // 微微收分的两段阶梯塔身轮廓
        ctx.beginPath();
        ctx.moveTo(bx, skylineY);
        ctx.lineTo(bx + 4, topY + 42);
        ctx.lineTo(bx + 10, topY + 42);
        ctx.lineTo(bx + 12, topY);
        ctx.lineTo(bx + bw - 12, topY);
        ctx.lineTo(bx + bw - 10, topY + 42);
        ctx.lineTo(bx + bw - 4, topY + 42);
        ctx.lineTo(bx + bw, skylineY);
        ctx.closePath();
        ctx.fill();

        fillLitGrid(bx + 8, topY + 14, bw - 16, bh - 20, ['rgba(204, 242, 255, 0.64)', 'rgba(255, 244, 210, 0.56)', 'rgba(136, 212, 255, 0.5)'], 0.68);

        // 标志性纵向通天冰蓝白发光筋条与世界闻名的“竖齿皇冠塔冠”
        ctx.save();
        ctx.shadowColor = '#8ce2ff';
        ctx.shadowBlur = 14;
        ctx.fillStyle = '#e6f8ff';
        for (const frac of [0.16, 0.33, 0.5, 0.67, 0.84]) {
          const rx = bx + bw * frac;
          ctx.fillRect(rx - 1.3, topY + 8, 2.6, bh - 12);
        }
        // 塔顶标志性发光竖齿皇冠
        for (let p = 0; p < 6; p++) {
          const px = bx + 15 + p * 12;
          const ph = p === 2 || p === 3 ? 28 : 20;
          ctx.fillStyle = '#f2fbff';
          ctx.fillRect(px, topY - ph, 4.5, ph + 6);
        }
        ctx.fillStyle = '#a8e8ff';
        ctx.fillRect(bx + 10, topY - 4, bw - 20, 6);
        ctx.restore();
      }

      // === 【核心标志建筑 6】中环中心（The Center · x=1346, 阶梯收分七彩霓虹灯带高塔） ===
      {
        const bx = 1346, bw = 74, bh = 312, topY = skylineY - bh;
        ctx.fillStyle = '#152544';
        ctx.fillRect(bx, topY + 34, bw, bh - 34);
        ctx.fillStyle = '#1b3056';
        ctx.fillRect(bx + 10, topY, bw - 20, 36);
        fillLitGrid(bx + 4, topY + 36, bw - 8, bh - 42, ['rgba(176, 232, 255, 0.54)', 'rgba(255, 224, 168, 0.48)'], 0.58);

        // 标志性彩色水平霓虹光带（品红 / 冰青 / 紫罗兰 / 暖金交替闪耀）
        ctx.save();
        ctx.shadowBlur = 10;
        const bands = [
          [topY + 6, 10, '#ff6ec7'],
          [topY + 20, 10, '#62ecff'],
          [topY + 38, 2, '#c88cff'],
          [topY + 56, 2, '#ffd86e'],
          [topY + 76, 2, '#62ecff'],
          [topY + 98, 2, '#ff7ec4'],
        ];
        for (const [by, inset, col] of bands) {
          ctx.shadowColor = col;
          ctx.fillStyle = col;
          ctx.fillRect(bx + inset, by, bw - inset * 2, 4.2);
        }
        // 顶部发光尖塔天线
        ctx.strokeStyle = '#92f0ff';
        ctx.shadowColor = '#62ecff';
        ctx.lineWidth = 2.6;
        ctx.beginPath();
        ctx.moveTo(bx + bw * 0.5, topY);
        ctx.lineTo(bx + bw * 0.5, topY - 68);
        ctx.stroke();
        ctx.restore();
      }

      // === 【核心标志建筑 7】香港会展中心新翼（HKCEC · 湾仔海滨左前 x=98..388, 经典飞鸟展翅三层银蓝弧顶） ===
      {
        const cx0 = 96;
        // 临海玻璃通透明亮底层展馆主体
        const hallGrad = ctx.createLinearGradient(cx0, 488, cx0, skylineY);
        hallGrad.addColorStop(0, '#446894');
        hallGrad.addColorStop(0.5, '#f2d394');
        hallGrad.addColorStop(1, '#2a4162');
        ctx.fillStyle = hallGrad;
        ctx.fillRect(cx0 + 18, 492, 258, 70);
        // 细密发光落地玻璃幕墙竖梃
        ctx.strokeStyle = 'rgba(22, 36, 58, 0.55)';
        ctx.lineWidth = 2;
        for (let vx = cx0 + 28; vx < cx0 + 272; vx += 14) {
          ctx.beginPath();
          ctx.moveTo(vx, 494);
          ctx.lineTo(vx, skylineY);
          ctx.stroke();
        }
        // 三层错落展翅银蓝发光飞鸟弧形大屋顶（从后到前层层舒展）
        const wings = [
          { x1: cx0 + 12, x2: cx0 + 286, yBase: 492, archH: 52, col1: '#bce2ff', col2: '#6394c4' },
          { x1: cx0 + 36, x2: cx0 + 266, yBase: 512, archH: 40, col1: '#d8f0ff', col2: '#78aad6' },
          { x1: cx0 + 62, x2: cx0 + 244, yBase: 530, archH: 28, col1: '#eef8ff', col2: '#8cbce2' },
        ];
        for (const w of wings) {
          const wg = ctx.createLinearGradient(w.x1, w.yBase - w.archH, w.x1, w.yBase);
          wg.addColorStop(0, w.col1);
          wg.addColorStop(1, w.col2);
          ctx.fillStyle = wg;
          ctx.beginPath();
          ctx.moveTo(w.x1, w.yBase);
          ctx.quadraticCurveTo((w.x1 + w.x2) * 0.5, w.yBase - w.archH, w.x2, w.yBase);
          ctx.quadraticCurveTo((w.x1 + w.x2) * 0.5, w.yBase - w.archH * 0.58, w.x1, w.yBase);
          ctx.closePath();
          ctx.fill();
          ctx.strokeStyle = 'rgba(255, 252, 240, 0.72)';
          ctx.lineWidth = 1.6;
          ctx.stroke();
        }
      }

      // === 【核心标志建筑 8】中环海滨摩天轮（Hong Kong Observation Wheel · x=1032, cy=496, r=58） ===
      {
        const wx = 1032, wy = 496, wr = 56;
        ctx.save();
        // 摩天轮柔美暖金外晕
        const wg = ctx.createRadialGradient(wx, wy, 12, wx, wy, 82);
        wg.addColorStop(0, 'rgba(255, 232, 168, 0.28)');
        wg.addColorStop(1, 'rgba(255, 200, 120, 0)');
        ctx.fillStyle = wg;
        ctx.beginPath();
        ctx.arc(wx, wy, 82, 0, TAU);
        ctx.fill();

        // 人字钢支架底座
        ctx.strokeStyle = '#d4e2f0';
        ctx.lineWidth = 3.2;
        ctx.beginPath();
        ctx.moveTo(wx - 26, skylineY);
        ctx.lineTo(wx, wy);
        ctx.lineTo(wx + 26, skylineY);
        ctx.stroke();

        // 双层发光轮圈与 16 根纤细轮辐 + 暖亮观光车厢
        ctx.shadowColor = '#ffd98a';
        ctx.shadowBlur = 8;
        ctx.strokeStyle = '#fff5d8';
        ctx.lineWidth = 2.6;
        ctx.beginPath();
        ctx.arc(wx, wy, wr, 0, TAU);
        ctx.stroke();
        ctx.lineWidth = 1.2;
        ctx.strokeStyle = 'rgba(255, 240, 200, 0.65)';
        ctx.beginPath();
        ctx.arc(wx, wy, wr * 0.72, 0, TAU);
        ctx.stroke();
        for (let k = 0; k < 16; k++) {
          const a = (k / 16) * TAU;
          ctx.beginPath();
          ctx.moveTo(wx, wy);
          ctx.lineTo(wx + Math.cos(a) * wr, wy + Math.sin(a) * wr);
          ctx.stroke();
          ctx.fillStyle = k % 2 === 0 ? '#ffe79e' : '#aef0ff';
          ctx.beginPath();
          ctx.arc(wx + Math.cos(a) * (wr + 3.5), wy + Math.sin(a) * (wr + 3.5), 2.5, 0, TAU);
          ctx.fill();
        }
        ctx.restore();
      }

      // 沿港岛海岸线连续亮起的码头栈道暖金灯光带
      ctx.fillStyle = 'rgba(255, 224, 148, 0.76)';
      ctx.fillRect(0, skylineY - 3, 1920, 3);

      // 3. 璀璨【维多利亚港】午夜宝石蓝海面与每一座标志性大厦对应的彩色水波倒影柱
      const seaGrad = ctx.createLinearGradient(0, skylineY, 0, 804);
      seaGrad.addColorStop(0.0, '#09152e');
      seaGrad.addColorStop(0.45, '#0c1d3d');
      seaGrad.addColorStop(1.0, '#071124');
      ctx.fillStyle = seaGrad;
      ctx.fillRect(0, skylineY, 1920, 244);

      const paintReflCol = (cx, width, depth, c1, c2) => {
        for (let r = 0; r < 26; r++) {
          const u = r / 26;
          const ry = skylineY + 6 + u * depth;
          const rw = width * (0.72 + u * 0.55) + ((r * 17) % 14);
          ctx.fillStyle = r % 3 === 0 ? c2 : c1;
          ctx.globalAlpha = 0.42 * (1 - u * 0.8);
          ctx.beginPath();
          ctx.roundRect(cx - rw * 0.5 + Math.sin(r * 1.5 + cx) * 5, ry, rw, 3.4, 1.7);
          ctx.fill();
        }
        ctx.globalAlpha = 1;
      };
      paintReflCol(242, 165, 165, '#88d4ff', '#ffe29c'); // 会展中心
      paintReflCol(456, 72, 196, '#ffc868', '#ff9ec8');  // 中环广场
      paintReflCol(684, 92, 215, '#9cecff', '#ffffff');  // 中银大厦
      paintReflCol(806, 76, 155, '#ffe09a', '#8ad8ff');  // 钢构悬吊楼
      paintReflCol(916, 68, 165, '#ffe5a4', '#d8ecff');  // 怡和大厦
      paintReflCol(1032, 76, 150, '#ffd87e', '#fff6d6'); // 摩天轮
      paintReflCol(1168, 96, 224, '#8ae2ff', '#ffffff'); // Two IFC
      paintReflCol(1383, 78, 198, '#ff78cc', '#68ebff'); // 中环中心
      paintReflCol(1560, 120, 145, '#ffd488', '#8ad6ff');// 右侧楼群

      // 远处经典港式朱红帆船夜景剪影（带船舷暖金小灯与水面波纹反光）
      ctx.save();
      ctx.translate(415, 646);
      const junkRef = ctx.createRadialGradient(0, 12, 4, 0, 14, 48);
      junkRef.addColorStop(0, 'rgba(255, 146, 86, 0.42)');
      junkRef.addColorStop(1, 'rgba(255, 110, 68, 0)');
      ctx.fillStyle = junkRef;
      ctx.beginPath();
      ctx.ellipse(0, 14, 48, 9, 0, 0, TAU);
      ctx.fill();
      ctx.fillStyle = '#2d1a18';
      ctx.beginPath();
      ctx.moveTo(-36, 8);
      ctx.lineTo(36, 8);
      ctx.lineTo(44, -4);
      ctx.lineTo(-42, -4);
      ctx.closePath();
      ctx.fill();
      ctx.fillStyle = '#b8362a';
      ctx.beginPath();
      ctx.moveTo(-22, -4);
      ctx.lineTo(-14, -46);
      ctx.lineTo(20, -40);
      ctx.lineTo(12, -4);
      ctx.closePath();
      ctx.fill();
      ctx.fillStyle = '#ffe28e';
      for (let lx = -24; lx <= 24; lx += 12) {
        ctx.beginPath();
        ctx.arc(lx, -1, 1.8, 0, TAU);
        ctx.fill();
      }
      ctx.restore();

      // 4. 尖沙咀夜色海滨花岗岩长廊、深靛铁艺护栏与暖光复古圆球海滨街灯
      const promGrad = ctx.createLinearGradient(0, 800, 0, 1080);
      promGrad.addColorStop(0.0, '#44465e');
      promGrad.addColorStop(0.28, '#32364d');
      promGrad.addColorStop(1.0, '#1b1f32');
      ctx.fillStyle = promGrad;
      ctx.fillRect(0, 800, 1920, 280);

      // 透视花岗岩地砖缝线
      ctx.strokeStyle = 'rgba(18, 22, 38, 0.36)';
      ctx.lineWidth = 1.6;
      for (let py = 842; py < 1080; py += 42) {
        ctx.beginPath();
        ctx.moveTo(0, py);
        ctx.lineTo(1920, py);
        ctx.stroke();
      }
      for (let i = -9; i <= 9; i++) {
        ctx.beginPath();
        ctx.moveTo(960 + i * 115, 801);
        ctx.lineTo(960 + i * 203, 1080);
        ctx.stroke();
      }

      // 维港海滨蓝铁栏杆（带城市霓虹暖银顶边高光）
      ctx.fillStyle = '#1f2c42';
      ctx.fillRect(0, 788, 1920, 10);
      ctx.fillStyle = 'rgba(198, 226, 255, 0.38)';
      ctx.fillRect(0, 788, 1920, 2.2);
      ctx.fillStyle = '#1b273b';
      ctx.fillRect(0, 826, 1920, 7);
      for (let r = 0; r < 32; r++) {
        const rx = 28 + r * 62;
        ctx.fillRect(rx, 788, 5, 44);
        ctx.beginPath();
        ctx.arc(rx + 2.5, 809, 6, 0, TAU);
        ctx.strokeStyle = '#293a56';
        ctx.lineWidth = 2;
        ctx.stroke();
      }

      // 两座尖沙咀海滨暖金圆球路灯（洒下柔润温暖光池）
      for (const lx of [165, 1755]) {
        ctx.fillStyle = '#192436';
        ctx.fillRect(lx - 5, 650, 10, 178);
        ctx.fillRect(lx - 14, 780, 28, 48);

        const halo = ctx.createRadialGradient(lx, 640, 6, lx, 640, 106);
        halo.addColorStop(0, 'rgba(255, 250, 224, 0.96)');
        halo.addColorStop(0.28, 'rgba(255, 214, 134, 0.62)');
        halo.addColorStop(0.65, 'rgba(255, 178, 96, 0.16)');
        halo.addColorStop(1, 'rgba(255, 160, 80, 0)');
        ctx.fillStyle = halo;
        ctx.beginPath();
        ctx.arc(lx, 640, 106, 0, TAU);
        ctx.fill();

        ctx.fillStyle = '#fff9e6';
        ctx.beginPath();
        ctx.arc(lx, 640, 15, 0, TAU);
        ctx.fill();

        ctx.save();
        ctx.translate(lx, 932);
        ctx.scale(1, 0.34);
        const pool = ctx.createRadialGradient(0, 0, 10, 0, 0, 310);
        pool.addColorStop(0, 'rgba(255, 216, 146, 0.24)');
        pool.addColorStop(0.5, 'rgba(255, 192, 118, 0.08)');
        pool.addColorStop(1, 'rgba(255, 180, 104, 0)');
        ctx.fillStyle = pool;
        ctx.beginPath();
        ctx.arc(0, 0, 310, 0, TAU);
        ctx.fill();
        ctx.restore();
      }
    },
  });

  // 2. 晴空马卡龙粉蓝金七尖塔梦幻童话城堡、碧蓝护城河石桥与繁花花园广场 (1920x1080, 0 版权商标)
  const macaronCastleBg = bakeAtelierLayer({
    seed: 20261016,
    paper: {
      baseColor: '#d9effe',
      tintColor: '#fcebf0',
      mode: 'watercolor',
      grainStrength: 0.74,
      vignette: 0.13,
    },
    under2D: (ctx) => {
      // 柔和晴朗马卡龙蓝粉渐变白日晴空
      const sky = ctx.createLinearGradient(0, 0, 0, 740);
      sky.addColorStop(0.0, '#5aa9e6');
      sky.addColorStop(0.45, '#addbf8');
      sky.addColorStop(0.8, '#fae0eb');
      sky.addColorStop(1.0, '#fff4e4');
      ctx.fillStyle = sky;
      ctx.fillRect(0, 0, 1920, 740);
    },
    drawBrush: (b) => {
      // p5.brush 城堡花园远景柔和青翠水彩草坡底衬
      b.noStroke();
      b.fill('#73ba7c', 74);
      b.fillBleed(0.38);
      b.circle(135, 760, 118);
      b.circle(1785, 760, 118);
    },
    over2D: (ctx) => {
      // 1. 晴空柔和立体马卡龙奶油白云
      drawVolumetricCloud(ctx, 290, 168, 1.14, { top: '#ffffff', mid: '#fff7fa', shadow: '#d6e3f5', alpha: 0.94 });
      drawVolumetricCloud(ctx, 1600, 158, 1.22, { top: '#ffffff', mid: '#fff7fa', shadow: '#d6e3f5', alpha: 0.94 });
      drawVolumetricCloud(ctx, 645, 242, 0.72, { top: '#ffffff', mid: '#fff4f8', shadow: '#dde3f2', alpha: 0.78 });
      drawVolumetricCloud(ctx, 1285, 232, 0.68, { top: '#ffffff', mid: '#fff5f9', shadow: '#dae3f3', alpha: 0.76 });

      // 2. 香港迪士尼标志性背景：大屿山层叠青翠群峰与秋日晴空山岚
      const farPeak = ctx.createLinearGradient(0, 410, 0, 745);
      farPeak.addColorStop(0.0, '#8fb8ca');
      farPeak.addColorStop(0.55, '#7db4a6');
      farPeak.addColorStop(1.0, '#96cba9');
      ctx.fillStyle = farPeak;
      ctx.beginPath();
      ctx.moveTo(0, 742);
      ctx.quadraticCurveTo(160, 455, 390, 488);
      ctx.quadraticCurveTo(580, 512, 740, 578);
      ctx.quadraticCurveTo(960, 595, 1180, 560);
      ctx.quadraticCurveTo(1410, 468, 1640, 452);
      ctx.quadraticCurveTo(1800, 444, 1920, 505);
      ctx.lineTo(1920, 742);
      ctx.closePath();
      ctx.fill();

      const nearPeak = ctx.createLinearGradient(0, 510, 0, 746);
      nearPeak.addColorStop(0.0, '#6aa987');
      nearPeak.addColorStop(1.0, '#5a996e');
      ctx.fillStyle = nearPeak;
      ctx.beginPath();
      ctx.moveTo(0, 745);
      ctx.quadraticCurveTo(220, 535, 485, 592);
      ctx.quadraticCurveTo(720, 648, 960, 650);
      ctx.quadraticCurveTo(1240, 640, 1485, 575);
      ctx.quadraticCurveTo(1720, 520, 1920, 588);
      ctx.lineTo(1920, 745);
      ctx.closePath();
      ctx.fill();

      // 山谷与城堡底座背后温柔散射的香槟日晕
      const halo = ctx.createRadialGradient(960, 465, 54, 960, 465, 590);
      halo.addColorStop(0, 'rgba(255, 252, 232, 0.78)');
      halo.addColorStop(0.56, 'rgba(255, 224, 236, 0.28)');
      halo.addColorStop(1, 'rgba(255, 224, 236, 0)');
      ctx.fillStyle = halo;
      ctx.beginPath();
      ctx.arc(960, 465, 590, 0, TAU);
      ctx.fill();

      // 3. 左侧奇幻乐园远中景游乐设施：【梦幻热气球旋转飞椅】 + 【皇家旋转木马亭】（纯原创童话造型，0 商标）
      // 3a. 梦幻热气球旋转飞椅 (x=336, y=732)
      {
        const sx = 336, sy = 732;
        // 彩金螺旋中心柱与球顶
        ctx.fillStyle = '#f8e6b4';
        ctx.fillRect(sx - 9, sy - 168, 18, 168);
        ctx.fillStyle = '#e5a858';
        ctx.beginPath();
        ctx.arc(sx, sy - 174, 15, 0, TAU);
        ctx.fill();
        ctx.fillStyle = '#88ccf4';
        ctx.beginPath();
        ctx.moveTo(sx - 26, sy - 156);
        ctx.lineTo(sx, sy - 196);
        ctx.lineTo(sx + 26, sy - 156);
        ctx.closePath();
        ctx.fill();
        // 放射金色悬臂与马卡龙条纹飞行吊篮
        const arms = [
          [-72, -138, '#ff9cb8'], [-44, -112, '#84cef7'],
          [46, -114, '#ffe17d'], [74, -136, '#c8a8f8'],
        ];
        for (const [dx, dy, col] of arms) {
          ctx.strokeStyle = '#e6bd64';
          ctx.lineWidth = 2.2;
          ctx.beginPath();
          ctx.moveTo(sx, sy - 162);
          ctx.lineTo(sx + dx, sy + dy);
          ctx.stroke();
          // 吊篮小气球与座舱
          ctx.fillStyle = col;
          ctx.beginPath();
          ctx.ellipse(sx + dx, sy + dy - 10, 12, 14, 0, 0, TAU);
          ctx.fill();
          ctx.fillStyle = '#fff5e4';
          ctx.fillRect(sx + dx - 7, sy + dy + 4, 14, 8);
        }
      }

      // 3b. 皇家旋转木马亭 (x=504, y=742)
      {
        const cx = 504, cy = 742;
        // 底座阶梯与暖黄灯光内景
        ctx.fillStyle = '#fff4e8';
        ctx.fillRect(cx - 88, cy - 18, 176, 18);
        ctx.fillStyle = 'rgba(255, 228, 166, 0.56)';
        ctx.fillRect(cx - 78, cy - 86, 156, 68);
        // 细金立柱与马卡龙小木马剪影
        const horses = [
          [-56, -42, '#fff7f0'], [-28, -50, '#ffd4e0'],
          [0, -40, '#d6ecff'], [28, -52, '#fff0c2'], [56, -44, '#e5d4ff'],
        ];
        for (const [hx, hy, hcol] of horses) {
          ctx.strokeStyle = '#e8c166';
          ctx.lineWidth = 2;
          ctx.beginPath();
          ctx.moveTo(cx + hx, cy - 88);
          ctx.lineTo(cx + hx, cy - 18);
          ctx.stroke();
          ctx.fillStyle = hcol;
          ctx.beginPath();
          ctx.ellipse(cx + hx, cy + hy, 10, 6, -0.1, 0, TAU);
          ctx.fill();
          ctx.beginPath();
          ctx.arc(cx + hx + 8, cy + hy - 7, 4.2, 0, TAU);
          ctx.fill();
        }
        // 粉白金条纹尖顶帐篷屋顶
        const stripes = 8;
        for (let s = 0; s < stripes; s++) {
          const x0 = cx - 96 + (s / stripes) * 192;
          const x1 = cx - 96 + ((s + 1) / stripes) * 192;
          ctx.fillStyle = s % 2 === 0 ? '#f69ab6' : '#fff8f0';
          ctx.beginPath();
          ctx.moveTo(cx, cy - 166);
          ctx.lineTo(x0, cy - 88);
          ctx.lineTo(x1, cy - 88);
          ctx.closePath();
          ctx.fill();
        }
        // 鎏金波浪檐帘与暖灯珠
        ctx.fillStyle = '#f2cb6c';
        ctx.fillRect(cx - 96, cy - 92, 192, 9);
        for (let lx = cx - 88; lx <= cx + 88; lx += 16) {
          ctx.fillStyle = '#fffce0';
          ctx.beginPath();
          ctx.arc(lx, cy - 87.5, 2.6, 0, TAU);
          ctx.fill();
        }
        // 顶冠金尖与飘扬蓝旗
        ctx.fillStyle = '#f0c65c';
        ctx.beginPath();
        ctx.arc(cx, cy - 170, 6.5, 0, TAU);
        ctx.fill();
        ctx.strokeStyle = '#e5b84c';
        ctx.lineWidth = 2.4;
        ctx.beginPath();
        ctx.moveTo(cx, cy - 174);
        ctx.lineTo(cx, cy - 198);
        ctx.stroke();
        ctx.fillStyle = '#7ec8f4';
        ctx.beginPath();
        ctx.moveTo(cx, cy - 196);
        ctx.lineTo(cx + 22, cy - 190);
        ctx.lineTo(cx, cy - 183);
        ctx.closePath();
        ctx.fill();
      }

      // 4. 右侧【明日世界】标志性流线银白太空穹顶 + 星轨飞船塔（纯原创科幻造型，0 商标）
      {
        // 4a. 银白棱纹太空山穹顶 (x=1458, y=742)
        const dx = 1458, dy = 742;
        const domeGrad = ctx.createLinearGradient(dx - 115, dy - 125, dx + 115, dy);
        domeGrad.addColorStop(0.0, '#ffffff');
        domeGrad.addColorStop(0.45, '#dff0fb');
        domeGrad.addColorStop(0.85, '#9ec4e0');
        domeGrad.addColorStop(1.0, '#789fc2');
        ctx.fillStyle = domeGrad;
        ctx.beginPath();
        ctx.moveTo(dx - 120, dy);
        ctx.quadraticCurveTo(dx - 112, dy - 118, dx, dy - 134);
        ctx.quadraticCurveTo(dx + 112, dy - 118, dx + 120, dy);
        ctx.closePath();
        ctx.fill();
        // 标志性斜向科幻飞翼棱筋
        ctx.strokeStyle = 'rgba(126, 174, 214, 0.65)';
        ctx.lineWidth = 2.2;
        for (let r = -4; r <= 4; r++) {
          ctx.beginPath();
          ctx.moveTo(dx, dy - 134);
          ctx.quadraticCurveTo(dx + r * 28, dy - 74, dx + r * 28, dy);
          ctx.stroke();
        }
        // 穹顶底圈青蓝科幻光带
        ctx.fillStyle = '#72d4f8';
        ctx.fillRect(dx - 116, dy - 14, 232, 5);

        // 4b. 星轨飞船旋转塔 (x=1330, y=742)
        const ox = 1330, oy = 742;
        ctx.fillStyle = '#d4e8f8';
        ctx.beginPath();
        ctx.moveTo(ox - 24, oy);
        ctx.lineTo(ox - 10, oy - 166);
        ctx.lineTo(ox + 10, oy - 166);
        ctx.lineTo(ox + 24, oy);
        ctx.closePath();
        ctx.fill();
        // 旋转星球光环与飞船剪影
        ctx.strokeStyle = '#6ec8f5';
        ctx.lineWidth = 3;
        ctx.beginPath();
        ctx.ellipse(ox, oy - 142, 48, 13, -0.18, 0, TAU);
        ctx.stroke();
        ctx.fillStyle = '#ffd978';
        ctx.beginPath();
        ctx.arc(ox, oy - 178, 11, 0, TAU);
        ctx.fill();
        for (const [rx, ry] of [[-46, -136], [44, -148], [16, -131]]) {
          ctx.fillStyle = '#fff5d8';
          ctx.beginPath();
          ctx.ellipse(ox + rx, oy + ry, 9, 4.5, -0.18, 0, TAU);
          ctx.fill();
        }
      }

      // 5. 护城河沿岸花园树冠与法式修剪树篱
      const garden = createRng(65411);
      for (let x = 0; x < 1920; x += 10) {
        const height = 38 + 44 * Math.sin(x * 0.012) ** 2 + garden() * 20;
        ctx.fillStyle = 'rgba(104, 172, 126, 0.44)';
        ctx.beginPath();
        ctx.ellipse(x, 742, 22, height, 0, 0, TAU);
        ctx.fill();
        ctx.fillStyle = x % 4 ? '#7dbb7c' : '#6ca468';
        ctx.beginPath();
        ctx.ellipse(x, 744, 16, 18 + garden() * 22, 0, 0, TAU);
        ctx.fill();
      }
      for (const [tx, ty, r] of [
        [395, 706, 46], [614, 714, 42], [1302, 714, 40], [1542, 702, 48],
      ]) {
        const tg = ctx.createRadialGradient(tx - 12, ty - 14, 5, tx, ty, r);
        tg.addColorStop(0, '#9bd896');
        tg.addColorStop(1, '#559961');
        ctx.fillStyle = tg;
        ctx.beginPath();
        ctx.arc(tx, ty, r, 0, TAU);
        ctx.fill();
      }

      // 6. 环园复古铁路石拱高架桥基（供右侧动态蒸汽小火车缓缓驶过）
      ctx.fillStyle = '#e8dfd2';
      ctx.fillRect(1180, 722, 470, 22);
      ctx.fillStyle = '#cbbca8';
      for (let rx = 1196; rx < 1630; rx += 38) {
        ctx.beginPath();
        ctx.arc(rx, 744, 12, Math.PI, 0);
        ctx.fill();
      }
      ctx.fillStyle = '#b98952';
      ctx.fillRect(1180, 720, 470, 3.5);

      // 7. 主角建筑：博物馆级七尖塔马卡龙粉蓝金梦幻童话城堡（完整保留主塔鎏金塔尖与飘扬粉旗，0 商标 / 0 鼠耳）
      drawMacaronFairyCastle(ctx, 960, 746, 1.24);

      // 8. 城堡前清澈梦幻【碧蓝护城河】与柔和水波倒影
      const moatGrad = ctx.createLinearGradient(0, 742, 0, 796);
      moatGrad.addColorStop(0, '#6bb8e2');
      moatGrad.addColorStop(1, '#9ad4f2');
      ctx.fillStyle = moatGrad;
      ctx.fillRect(0, 742, 1920, 54);
      for (let r = 0; r < 6; r++) {
        const ry = 749 + r * 7.5;
        ctx.fillStyle = r % 2 === 0 ? 'rgba(255, 238, 244, 0.34)' : 'rgba(170, 214, 248, 0.32)';
        ctx.fillRect(745 + r * 12, ry, 430 - r * 24, 3.2);
      }
      ctx.strokeStyle = 'rgba(255, 255, 255, 0.52)';
      ctx.lineWidth = 1.8;
      for (let m = 0; m < 10; m++) {
        ctx.beginPath();
        ctx.moveTo(420 + m * 110, 756 + (m % 3) * 10);
        ctx.lineTo(485 + m * 110, 756 + (m % 3) * 10);
        ctx.stroke();
      }

      // 跨越护城河通往城堡玫瑰大门的奶油白石栏拱桥（含雕花金球桥柱）
      ctx.fillStyle = '#fff5ec';
      ctx.beginPath();
      ctx.moveTo(816, 796);
      ctx.lineTo(862, 740);
      ctx.lineTo(1058, 740);
      ctx.lineTo(1104, 796);
      ctx.closePath();
      ctx.fill();
      ctx.strokeStyle = '#ebd082';
      ctx.lineWidth = 4.2;
      ctx.beginPath();
      ctx.moveTo(816, 794);
      ctx.lineTo(862, 740);
      ctx.moveTo(1104, 794);
      ctx.lineTo(1058, 740);
      ctx.stroke();
      for (const [bx, by] of [[816, 790], [1104, 790], [862, 738], [1058, 738]]) {
        ctx.fillStyle = '#fff8ef';
        ctx.fillRect(bx - 6, by - 14, 12, 18);
        ctx.fillStyle = '#f2cc6a';
        ctx.beginPath();
        ctx.arc(bx, by - 17, 5.5, 0, TAU);
        ctx.fill();
      }

      // 9. 左右前景夹道：【美国小镇大街】马卡龙维多利亚复古姜饼屋建筑群（糖果条纹遮阳篷/尖顶阁楼/暖光橱窗，0 商业招牌字）
      const drawMainStreetFacade = (x, w, topY, baseY, wallCol, roofCol, awningA, awningB, turretSide) => {
        // 建筑墙体
        const wg = ctx.createLinearGradient(x, topY, x + w, topY);
        wg.addColorStop(0, wallCol);
        wg.addColorStop(1, '#fff8f0');
        ctx.fillStyle = wg;
        ctx.fillRect(x, topY, w, baseY - topY);
        ctx.strokeStyle = 'rgba(255, 255, 255, 0.85)';
        ctx.lineWidth = 3;
        ctx.strokeRect(x + 2, topY + 2, w - 4, baseY - topY - 4);

        // 维多利亚斜坡屋顶与复古小尖顶阁楼
        ctx.fillStyle = roofCol;
        ctx.beginPath();
        ctx.moveTo(x - 8, topY + 4);
        ctx.lineTo(x + 16, topY - 42);
        ctx.lineTo(x + w - 16, topY - 42);
        ctx.lineTo(x + w + 8, topY + 4);
        ctx.closePath();
        ctx.fill();
        // 阁楼童话尖塔
        const tx = turretSide === 'right' ? x + w - 34 : x + 34;
        ctx.fillStyle = '#fffaf4';
        ctx.fillRect(tx - 24, topY - 82, 48, 48);
        ctx.fillStyle = roofCol;
        ctx.beginPath();
        ctx.moveTo(tx - 30, topY - 80);
        ctx.lineTo(tx, topY - 142);
        ctx.lineTo(tx + 30, topY - 80);
        ctx.closePath();
        ctx.fill();
        ctx.fillStyle = '#f2cb6a';
        ctx.beginPath();
        ctx.arc(tx, topY - 145, 5, 0, TAU);
        ctx.fill();
        // 阁楼圆拱窗
        ctx.fillStyle = '#5c7c9c';
        ctx.beginPath();
        ctx.roundRect(tx - 10, topY - 70, 20, 28, [10, 10, 0, 0]);
        ctx.fill();

        // 白色蕾丝雕花檐口
        ctx.fillStyle = '#ffffff';
        ctx.fillRect(x - 6, topY + 2, w + 12, 10);
        for (let sx = x; sx < x + w; sx += 16) {
          ctx.beginPath();
          ctx.arc(sx + 8, topY + 12, 6, 0, Math.PI);
          ctx.fill();
        }

        // 二层精致拱形玻璃窗与花台
        const winCount = Math.max(2, Math.floor(w / 82));
        const cellW = (w - 28) / winCount;
        for (let c = 0; c < winCount; c++) {
          const wx = x + 14 + c * cellW + (cellW - 44) * 0.5;
          const wy = topY + 46;
          ctx.fillStyle = '#ffffff';
          ctx.beginPath();
          ctx.roundRect(wx - 5, wy - 5, 54, 78, [26, 26, 2, 2]);
          ctx.fill();
          ctx.fillStyle = '#6893b8';
          ctx.beginPath();
          ctx.roundRect(wx, wy, 44, 68, [22, 22, 0, 0]);
          ctx.fill();
          ctx.strokeStyle = '#ffffff';
          ctx.lineWidth = 2;
          ctx.beginPath();
          ctx.moveTo(wx + 22, wy);
          ctx.lineTo(wx + 22, wy + 68);
          ctx.moveTo(wx, wy + 34);
          ctx.lineTo(wx + 44, wy + 34);
          ctx.stroke();
        }

        // 糖果条纹遮阳篷 (Candy-Striped Victorian Awning)
        const awningY = baseY - 148;
        const stripeCount = Math.max(6, Math.floor(w / 22));
        const sw = w / stripeCount;
        for (let s = 0; s < stripeCount; s++) {
          ctx.fillStyle = s % 2 === 0 ? awningA : awningB;
          ctx.beginPath();
          ctx.moveTo(x + s * sw, awningY);
          ctx.lineTo(x + (s + 1) * sw, awningY);
          ctx.lineTo(x + (s + 1) * sw + 4, awningY + 34);
          ctx.lineTo(x + s * sw - 4, awningY + 34);
          ctx.closePath();
          ctx.fill();
          ctx.beginPath();
          ctx.arc(x + s * sw + sw * 0.5, awningY + 34, sw * 0.52, 0, Math.PI);
          ctx.fill();
        }

        // 一层温暖明亮的童话橱窗（无商标字）
        for (let c = 0; c < winCount; c++) {
          const wx = x + 14 + c * cellW + (cellW - 56) * 0.5;
          const wy = awningY + 44;
          const glowWin = ctx.createLinearGradient(wx, wy, wx, baseY - 12);
          glowWin.addColorStop(0, '#fff4cf');
          glowWin.addColorStop(1, '#ffd496');
          ctx.fillStyle = glowWin;
          ctx.beginPath();
          ctx.roundRect(wx, wy, 56, baseY - wy - 12, [14, 14, 0, 0]);
          ctx.fill();
          ctx.strokeStyle = '#ffffff';
          ctx.lineWidth = 3.5;
          ctx.stroke();
        }
      };

      // 左侧美国小镇大街复古商店立面（蜜桃奶油黄 + 粉白条纹篷）
      drawMainStreetFacade(0, 236, 404, 796, '#fce2c4', '#72a8d8', '#f58ca8', '#ffffff', 'right');
      // 右侧美国小镇大街复古商店立面（薄荷奶油绿 + 蓝白条纹篷）
      drawMainStreetFacade(1684, 236, 396, 796, '#d6f0e4', '#e88ca8', '#7ac4f2', '#ffffff', 'left');

      // 10. 梦想花园迎宾大道粉白暖石广场（含中央放射星芒马赛克地砖）
      const plaza = ctx.createLinearGradient(0, 792, 0, 1080);
      plaza.addColorStop(0, '#fbf1e7');
      plaza.addColorStop(1, '#e7d7c9');
      ctx.fillStyle = plaza;
      ctx.fillRect(0, 792, 1920, 288);

      // 广场地砖优雅同心星芒花纹
      ctx.strokeStyle = 'rgba(202, 174, 158, 0.38)';
      ctx.lineWidth = 2.2;
      ctx.beginPath();
      ctx.ellipse(960, 916, 385, 86, 0, 0, TAU);
      ctx.stroke();
      ctx.beginPath();
      ctx.ellipse(960, 916, 265, 58, 0, 0, TAU);
      ctx.stroke();
      for (let sp = 0; sp < 12; sp++) {
        const a = (sp / 12) * TAU;
        ctx.beginPath();
        ctx.moveTo(960 + Math.cos(a) * 265, 916 + Math.sin(a) * 58);
        ctx.lineTo(960 + Math.cos(a) * 385, 916 + Math.sin(a) * 86);
        ctx.stroke();
      }

      // 11. 广场两侧经典【欧式双层大理石喷泉池】
      for (const fx of [665, 1255]) {
        // 喷泉水池底座与碧蓝水盘
        ctx.fillStyle = '#fff5ec';
        ctx.beginPath();
        ctx.ellipse(fx, 818, 66, 17, 0, 0, TAU);
        ctx.fill();
        ctx.strokeStyle = '#e5cfba';
        ctx.lineWidth = 3;
        ctx.stroke();
        ctx.fillStyle = '#7cc8ed';
        ctx.beginPath();
        ctx.ellipse(fx, 815, 56, 12, 0, 0, TAU);
        ctx.fill();
        // 喷泉中央白石柱与上层水盘
        ctx.fillStyle = '#fff7f0';
        ctx.fillRect(fx - 7, 774, 14, 40);
        ctx.beginPath();
        ctx.ellipse(fx, 782, 28, 8, 0, 0, TAU);
        ctx.fill();
        ctx.stroke();
        // 轻盈飞溅水花弧线
        ctx.strokeStyle = 'rgba(230, 248, 255, 0.85)';
        ctx.lineWidth = 2.2;
        for (const sgn of [-1, 1]) {
          ctx.beginPath();
          ctx.moveTo(fx, 768);
          ctx.quadraticCurveTo(fx + sgn * 22, 744, fx + sgn * 36, 812);
          ctx.stroke();
          ctx.beginPath();
          ctx.moveTo(fx, 770);
          ctx.quadraticCurveTo(fx + sgn * 12, 756, fx + sgn * 18, 782);
          ctx.stroke();
        }
      }

      // 12. 两侧修剪花坛、石砌花边、缤纷马卡龙花丛、维多利亚白金花灯柱与游园庆典彩旗串
      for (const [fx, sgn] of [[0, 1], [1920, -1]]) {
        ctx.fillStyle = '#6db675';
        ctx.beginPath();
        ctx.moveTo(fx, 792);
        ctx.lineTo(fx + sgn * 500, 792);
        ctx.quadraticCurveTo(fx + sgn * 365, 902, fx + sgn * 220, 1080);
        ctx.lineTo(fx, 1080);
        ctx.closePath();
        ctx.fill();

        // 白色石砌弧形花坛护边
        ctx.strokeStyle = '#fff6ed';
        ctx.lineWidth = 8;
        ctx.beginPath();
        ctx.moveTo(fx + sgn * 500, 792);
        ctx.quadraticCurveTo(fx + sgn * 365, 902, fx + sgn * 220, 1080);
        ctx.stroke();

        const fCols = ['#fff4f7', '#f79cb6', '#ffe384', '#9ad4fa', '#d8b4f8'];
        const fRng = createRng(6701 + (sgn > 0 ? 1 : 2));
        for (let k = 0; k < 38; k++) {
          const fy = 804 + fRng() * 260;
          const maxSpan = lerp(445, 192, (fy - 792) / 288);
          const fpx = fx + sgn * (22 + fRng() * maxSpan);
          ctx.fillStyle = '#4c935f';
          ctx.beginPath(); ctx.ellipse(fpx - 7, fy + 7, 12, 4, 0.52, 0, TAU); ctx.fill();
          ctx.beginPath(); ctx.ellipse(fpx + 9, fy + 6, 10, 5, -0.4, 0, TAU); ctx.fill();
          ctx.fillStyle = fCols[k % fCols.length];
          for (let p = 0; p < 5; p++) {
            const a = p * TAU / 5;
            ctx.beginPath(); ctx.ellipse(fpx + Math.cos(a) * 6, fy + Math.sin(a) * 6, 6, 4, a, 0, TAU); ctx.fill();
          }
          ctx.fillStyle = '#ffe59d'; ctx.beginPath(); ctx.arc(fpx, fy, 3.6, 0, TAU); ctx.fill();
        }

        // 典雅维多利亚白金铸铁花园路灯（带悬吊粉色花篮）
        const lx = fx + sgn * 412;
        ctx.fillStyle = '#faf5ef';
        ctx.fillRect(lx - 4, 610, 8, 206);
        ctx.fillStyle = '#ebd082';
        ctx.fillRect(lx - 10, 800, 20, 16);
        ctx.strokeStyle = '#ebd082';
        ctx.lineWidth = 3;
        ctx.beginPath();
        ctx.arc(lx + sgn * 18, 636, 18, Math.PI, 0);
        ctx.stroke();
        ctx.fillStyle = '#fff9df';
        ctx.beginPath();
        ctx.roundRect(lx - 13, 578, 26, 34, 8);
        ctx.fill();
        ctx.strokeStyle = '#ebd082';
        ctx.lineWidth = 2.4;
        ctx.stroke();
        // 悬吊粉色鲜花篮
        ctx.fillStyle = '#f59ab4';
        ctx.beginPath();
        ctx.arc(lx + sgn * 32, 650, 10, 0, TAU);
        ctx.fill();
        ctx.fillStyle = '#ffe598';
        ctx.beginPath();
        ctx.arc(lx + sgn * 30, 646, 4, 0, TAU);
        ctx.fill();

        // 从美国小镇大街飞檐轻盈牵至花灯柱的马卡龙游园庆典三角彩旗串
        const bx0 = fx + sgn * 228;
        const by0 = 515;
        const bx1 = lx;
        const by1 = 602;
        ctx.strokeStyle = 'rgba(246, 212, 130, 0.85)';
        ctx.lineWidth = 2;
        ctx.beginPath();
        ctx.moveTo(bx0, by0);
        ctx.quadraticCurveTo((bx0 + bx1) * 0.5, Math.max(by0, by1) + 28, bx1, by1);
        ctx.stroke();
        const flagCols = ['#ff9cb6', '#84cef7', '#ffe27d', '#c6a8f8', '#9be2b4'];
        for (let f = 1; f <= 7; f++) {
          const u = f / 8;
          const qx = (1 - u) * (1 - u) * bx0 + 2 * (1 - u) * u * ((bx0 + bx1) * 0.5) + u * u * bx1;
          const qy = (1 - u) * (1 - u) * by0 + 2 * (1 - u) * u * (Math.max(by0, by1) + 28) + u * u * by1;
          ctx.fillStyle = flagCols[f % flagCols.length];
          ctx.beginPath();
          ctx.moveTo(qx - 7, qy);
          ctx.lineTo(qx + 7, qy + 2);
          ctx.lineTo(qx, qy + 18);
          ctx.closePath();
          ctx.fill();
        }
      }
    },
  });

  return {
    victoriaHarbourBg,
    macaronCastleBg,
  };
}

/** 经典维港祖母绿白双层渡轮精绘剪影（含木质护舷、上层栏杆、救生圈、暖窗与浪花尾迹，0 商标字） */
function drawHarbourFerry(ctx, x, y) {
  ctx.save();
  ctx.translate(x, y);
  // 船底暖金灯光在水面的柔和波纹倒影
  const ferryRef = ctx.createRadialGradient(0, 22, 8, 0, 22, 118);
  ferryRef.addColorStop(0, 'rgba(255, 214, 126, 0.42)');
  ferryRef.addColorStop(0.55, 'rgba(130, 220, 200, 0.16)');
  ferryRef.addColorStop(1, 'rgba(130, 220, 200, 0)');
  ctx.fillStyle = ferryRef;
  ctx.beginPath();
  ctx.ellipse(0, 22, 118, 16, 0, 0, TAU);
  ctx.fill();

  // 船尾与船首柔和星光泡沫尾迹
  ctx.fillStyle = 'rgba(198, 228, 255, 0.32)';
  ctx.beginPath();
  ctx.ellipse(-122, 18, 92, 9, 0, 0, TAU);
  ctx.fill();
  ctx.beginPath();
  ctx.ellipse(98, 17, 26, 5, 0, 0, TAU);
  ctx.fill();

  // 祖母绿主船体（带暗绿水线与奶油白饰线）
  ctx.fillStyle = '#134a38';
  ctx.beginPath();
  ctx.moveTo(-90, 18);
  ctx.lineTo(96, 18);
  ctx.lineTo(112, -6);
  ctx.lineTo(-102, -6);
  ctx.closePath();
  ctx.fill();
  ctx.fillStyle = '#e8e4d8';
  ctx.fillRect(-98, -2, 206, 3.5);

  // 奶油白上层双层客舱与通明亮起的暖黄客舱方窗
  ctx.fillStyle = '#d8dce2';
  ctx.fillRect(-86, -40, 172, 34);
  for (let w = 0; w < 8; w++) {
    ctx.fillStyle = w % 4 === 2 ? '#ffe59c' : '#ffd276';
    ctx.fillRect(-76 + w * 19.5, -32, 13, 15);
  }
  // 船舷红白救生圈点缀
  for (const bx of [-58, 56]) {
    ctx.strokeStyle = '#e35c42';
    ctx.lineWidth = 3;
    ctx.beginPath();
    ctx.arc(bx, -11, 5, 0, TAU);
    ctx.stroke();
  }

  // 祖母绿顶棚、驾驶室与古典黄绿双色小烟囱
  ctx.fillStyle = '#227256';
  ctx.fillRect(-90, -47, 180, 7.5);
  ctx.fillStyle = '#faf5ec';
  ctx.fillRect(-68, -56, 26, 10);
  ctx.fillRect(42, -56, 26, 10);
  ctx.fillStyle = '#ecc566';
  ctx.fillRect(-10, -70, 20, 24);
  ctx.fillStyle = '#1f6c53';
  ctx.fillRect(-10, -70, 20, 6.5);
  ctx.restore();
}

/** 辣条手中飘扬的一束五彩马卡龙氦气球（纯椭圆气球，0 版权形状） */
function drawPastelBalloons(ctx, handX, handY, t) {
  const balloons = [
    { dx: -26, dy: -128, col: '#ff9cb4' },
    { dx: 18, dy: -144, col: '#84cef7' },
    { dx: -4, dy: -162, col: '#ffe17d' },
    { dx: 36, dy: -118, col: '#c6a8f5' },
  ];
  ctx.save();
  for (let i = 0; i < balloons.length; i++) {
    const b = balloons[i];
    const bx = handX + 114 + b.dx + Math.sin(t * 2.8 + i * 1.1) * 9;
    const by = handY - 160 + b.dy + Math.cos(t * 2.4 + i) * 6;
    ctx.strokeStyle = 'rgba(245, 238, 230, 0.85)';
    ctx.lineWidth = 1.8;
    ctx.beginPath();
    ctx.moveTo(handX, handY);
    ctx.quadraticCurveTo(lerp(handX, bx, 0.5) - 6, lerp(handY, by, 0.5), bx, by + 22);
    ctx.stroke();

    ctx.fillStyle = b.col;
    ctx.beginPath();
    ctx.ellipse(bx, by, 20, 24, 0, 0, TAU);
    ctx.fill();
    // 柔润气球反光高光点
    ctx.fillStyle = 'rgba(255, 255, 255, 0.56)';
    ctx.beginPath();
    ctx.ellipse(bx - 6, by - 8, 4.5, 8, -0.35, 0, TAU);
    ctx.fill();
  }
  ctx.restore();
}

/** 环园复古红金蒸汽小火车（沿右侧石拱高架缓缓驶过，吐出绵软白汽，0 商业商标） */
function drawParkSteamTrain(ctx, castU, t) {
  ctx.save();
  // 裁剪在城堡右翼与右侧小镇大街之间，自然穿梭于高架之上
  ctx.beginPath();
  ctx.rect(1195, 650, 485, 80);
  ctx.clip();

  const tx = lerp(1615, 1290, smootherstep(0.0, 1.0, castU));
  const ty = 720;

  // 飘向后方的绵软白色水彩蒸汽云团
  for (let p = 0; p < 5; p++) {
    const phase = (t * 1.8 + p * 0.22) % 1;
    const px = tx + 10 + phase * 62;
    const py = ty - 28 - phase * 26 - Math.sin(phase * Math.PI) * 6;
    ctx.fillStyle = `rgba(255, 255, 255, ${(1 - phase) * 0.68})`;
    ctx.beginPath();
    ctx.arc(px, py, 5 + phase * 9, 0, TAU);
    ctx.fill();
  }

  // 两节马卡龙观光客车车厢（暖奶油蓝 + 淡樱花粉）
  const cars = [
    { ox: 64, col: '#84c8f0', roof: '#c84b54' },
    { ox: 122, col: '#f7a4be', roof: '#c84b54' },
  ];
  for (const c of cars) {
    ctx.fillStyle = c.col;
    ctx.fillRect(tx + c.ox, ty - 22, 50, 18);
    ctx.fillStyle = c.roof;
    ctx.fillRect(tx + c.ox - 2, ty - 26, 54, 5);
    ctx.fillStyle = '#fff5cf';
    for (let w = 0; w < 3; w++) {
      ctx.fillRect(tx + c.ox + 5 + w * 14, ty - 18, 10, 8);
    }
    ctx.fillStyle = '#3c3634';
    ctx.beginPath();
    ctx.arc(tx + c.ox + 12, ty - 2, 4, 0, TAU);
    ctx.arc(tx + c.ox + 38, ty - 2, 4, 0, TAU);
    ctx.fill();
  }

  // 复古红金蒸汽火车头（朝左驶向城堡）
  ctx.fillStyle = '#c83e48';
  ctx.fillRect(tx + 8, ty - 20, 48, 16);
  ctx.fillStyle = '#a8303a';
  ctx.fillRect(tx + 34, ty - 30, 22, 12);
  ctx.fillStyle = '#f4cb66';
  ctx.fillRect(tx + 32, ty - 33, 26, 4);
  // 铜色小烟囱与暖黄车灯
  ctx.fillStyle = '#3a3432';
  ctx.fillRect(tx + 12, ty - 32, 7, 13);
  ctx.fillStyle = '#f4cb66';
  ctx.fillRect(tx + 10, ty - 34, 11, 3.5);
  ctx.fillStyle = '#fff6b8';
  ctx.beginPath();
  ctx.arc(tx + 8, ty - 14, 3.2, 0, TAU);
  ctx.fill();
  // 蒸汽机车轮
  ctx.fillStyle = '#3a3432';
  for (const wx of [16, 28, 44]) {
    ctx.beginPath();
    ctx.arc(tx + wx, ty - 2, 4.4, 0, TAU);
    ctx.fill();
  }
  ctx.restore();
}

/** 游园轻盈飘浮的七彩半透明梦幻泡泡 */
function drawParkBubbles(ctx, t, alpha = 1) {
  if (alpha <= 0.01) return;
  const rng = createRng(6699);
  ctx.save();
  ctx.globalAlpha = alpha;
  for (let i = 0; i < 24; i++) {
    const bx = 260 + rng() * 1400 + Math.sin(t * 1.4 + i * 1.7) * 24;
    const by = 920 - ((rng() * 640 + t * (48 + rng() * 34)) % 640);
    const br = 5 + rng() * 8;
    const bg = ctx.createRadialGradient(bx - br * 0.3, by - br * 0.3, 1, bx, by, br);
    bg.addColorStop(0, 'rgba(255, 255, 255, 0.72)');
    bg.addColorStop(0.6, i % 2 === 0 ? 'rgba(182, 232, 255, 0.22)' : 'rgba(255, 198, 228, 0.22)');
    bg.addColorStop(1, 'rgba(255, 255, 255, 0.45)');
    ctx.fillStyle = bg;
    ctx.beginPath();
    ctx.arc(bx, by, br, 0, TAU);
    ctx.fill();
  }
  ctx.restore();
}

/** 白日晴空马卡龙彩烟礼花与缤纷庆祝纸屑 */
function drawDaytimeCelebration(ctx, t, alpha = 1) {
  if (alpha <= 0.01) return;
  ctx.save();
  ctx.globalAlpha = alpha;

  // 城堡上方三簇绽放的粉蓝金晴空白日礼花星芒（含双层星尘光点）
  const bursts = [
    { cx: 525, cy: 225, col: '#ff8fae', sub: '#ffe696', phase: 0 },
    { cx: 1395, cy: 208, col: '#78cbf8', sub: '#ffb6cb', phase: 0.45 },
    { cx: 960, cy: 118, col: '#ffd65e', sub: '#92dafc', phase: 0.78 },
  ];
  for (const b of bursts) {
    const cycle = (t * 0.65 + b.phase) % 1;
    const r = 24 + cycle * 116;
    const a = (1 - cycle) * 0.9;
    ctx.strokeStyle = b.col;
    ctx.lineWidth = 2.8;
    ctx.globalAlpha = alpha * a;
    for (let k = 0; k < 16; k++) {
      const ang = (k / 16) * TAU;
      ctx.beginPath();
      ctx.moveTo(b.cx + Math.cos(ang) * (r * 0.44), b.cy + Math.sin(ang) * (r * 0.44));
      ctx.lineTo(b.cx + Math.cos(ang) * r, b.cy + Math.sin(ang) * r);
      ctx.stroke();
      ctx.fillStyle = b.sub;
      ctx.beginPath();
      ctx.arc(b.cx + Math.cos(ang) * (r * 1.06), b.cy + Math.sin(ang) * (r * 1.06), 2.6, 0, TAU);
      ctx.fill();
    }
  }

  // 漫天飞舞的轻盈彩色纸屑
  ctx.globalAlpha = alpha * 0.88;
  const rng = createRng(6668);
  const cols = ['#ff9ab4', '#7ed0f8', '#ffe078', '#b8f0c8', '#ffffff'];
  for (let i = 0; i < 68; i++) {
    const px = 220 + rng() * 1480 + Math.sin(t * 2.2 + i) * 32;
    const py = 120 + ((rng() * 760 + t * (85 + rng() * 65)) % 760);
    ctx.fillStyle = cols[i % cols.length];
    ctx.save();
    ctx.translate(px, py);
    ctx.rotate(t * 3.4 + i);
    ctx.fillRect(-5.5, -3, 11, 6);
    ctx.restore();
  }
  ctx.restore();
}

export function renderAt(ctx, clock, layers, sub) {
  const { localBar, spanBars, t } = clock;

  if (localBar < 1.1) {
    // Bar 65–66：璀璨维多利亚港夜景、暖灯绿白渡轮 + 手握五彩气球牵手漫步尖沙咀海滨长廊
    const u = localBar / 1.1;
    ctx.drawImage(layers.victoriaHarbourBg, 0, 0);

    // 维港海面动态闪烁的霓虹水波微光
    ctx.save();
    const rRng = createRng(65015);
    for (const [rx, col] of [
      [242, '#9ce0ff'], [456, '#ffd27a'], [684, '#b8f2ff'],
      [916, '#ffe4a0'], [1032, '#ffe088'], [1168, '#98e6ff'], [1383, '#ff8ad2'],
    ]) {
      ctx.fillStyle = col;
      for (let i = 0; i < 28; i++) {
        const v = rRng();
        const ry = 568 + v * 204;
        const phase = t * 2.5 + v * 12 + i;
        ctx.globalAlpha = (0.36 - 0.16 * v) * (0.5 + 0.5 * Math.sin(phase));
        ctx.fillRect(rx + (rRng() - 0.5) * (66 + 88 * v) + 9 * Math.cos(phase), ry, 6 + rRng() * 24, 2.0);
      }
    }
    ctx.restore();

    // 暖灯绿白渡轮缓缓驶过海面（与前景两人构图自然错位不遮挡）
    drawHarbourFerry(ctx, lerp(1120, 1480, u), 694);

    const cx = lerp(695, 1085, u);
    // 海滨夜色暖灯映照在两人身周的柔和暖金氛围光圈
    const walkGlow = ctx.createRadialGradient(cx, 800, 18, cx, 805, 225);
    walkGlow.addColorStop(0, 'rgba(255, 220, 158, 0.24)');
    walkGlow.addColorStop(1, 'rgba(255, 196, 122, 0)');
    ctx.fillStyle = walkGlow;
    ctx.beginPath();
    ctx.arc(cx, 805, 225, 0, TAU);
    ctx.fill();

    drawPastelBalloons(ctx, cx + 68, 792, t);
    drawCouple(ctx, {
      x: cx,
      y: 948,
      scale: 1.06,
      spacing: 78,
      season: 'late_summer_hk',
      style: 'illustration',
      interaction: 'walk_together',
      wind: 0.42,
      t,
    });

    // 柔和暖晨光过渡衔接入晴朗马卡龙童话城堡
    const toCastle = smoothstep(0.95, 1.1, localBar);
    if (toCastle > 0.01) {
      ctx.fillStyle = `rgba(255, 246, 228, ${toCastle * 0.72})`;
      ctx.fillRect(0, 0, 1920, 1080);
    }
  } else {
    // Bar 66–69：仰拍马卡龙粉蓝金童话城堡、花园欢笑起舞礼花 -> Bar 68–69 温柔渐暗收束至黑屏
    const castU = (localBar - 1.1) / 2.9;
    const zoom = lerp(1.0, 1.06, smootherstep(0, 0.72, castU));

    withCameraTransform(ctx, { zoom, anchorX: 960, anchorY: 520 }, (g) => {
      g.drawImage(layers.macaronCastleBg, 0, 0);
      drawParkSteamTrain(g, castU, t);
      drawDaytimeCelebration(g, t, 1);
      drawParkBubbles(g, t, 0.92);

      const cx = 960 + Math.sin(t * 1.4) * 26;
      drawPastelBalloons(g, cx + 92, 725, t);

      drawCouple(g, {
        x: cx,
        y: 952,
        scale: 1.08,
        spacing: 128, // 舒展间距确保双人欢呼举臂在中央自然交汇，绝不遮挡彼此面庞与眼镜
        season: 'late_summer_hk',
        style: 'watercolor',
        interaction: 'cheer_together',
        wind: 0.36,
        t,
      });
    });

    // Bar 68–69 (localBar 3.05..4.0)：在最灿烂的笑颜中温柔渐暗至纯黑，衔接终幕蛇口非线性时空回溯
    const fadeToBlack = smootherstep(3.05, 3.96, localBar);
    if (fadeToBlack > 0.005) {
      ctx.fillStyle = `rgba(9, 10, 14, ${fadeToBlack})`;
      ctx.fillRect(0, 0, 1920, 1080);
    }
  }


}
