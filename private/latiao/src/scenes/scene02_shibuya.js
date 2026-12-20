/**
 * 【全片画质精修 · 第 1 批】第 02 幕：涩谷霓虹与十字路口 (`src/scenes/scene02_shibuya.js`)
 * Bar 8–11 (6.0s, 2024.08)
 *
 * 视觉母题与合规亮点：
 * - 多景深都市峡谷（远景都市群、标志性曲面玻璃转角大厦、热气腾腾的暖光提灯小巷入口、右侧山手线风格高架铁道桥与滑过夜色的电车）；
 * - 绚丽多样的原创波普几何/日出波浪/黑胶音律/星象霓虹灯牌与立体金属支架（严格 0 商业品牌商标/文字）；
 * - 放射状交错全向斑马线 (Scramble Crossing)、雨后微湿柏油路面的垂直绚彩霓虹倒影、悬臂式绿灯行人信号龙门架；
 * - Bar 9–10 镜头环绕微倾，两人举起复古银黑微单相机自拍，浮现极简纯白取景框与柔和快门闪光。
 */

import { TAU, clamp, lerp, smoothstep, smootherstep, createRng } from '../beat/timeline.js';
import { bakeAtelierLayer } from '../kit/atelier.js';
import { drawFloatingStardust } from '../kit/particles.js';

import { withCameraTransform } from '../main/camera.js';
import { drawCouple } from '../rig/couple.js';

export function initScene() {
  const shibuyaNight = bakeAtelierLayer({
    seed: 20240802,
    paper: {
      baseColor: '#0e1326',
      tintColor: '#251c3d',
      mode: 'cinema',
      grainStrength: 0.72,
      vignette: 0.28,
    },
    under2D: (ctx) => {
      // 富有都市光晕层次的涩谷夏夜天空（上深靛紫 -> 下霓虹散射玫瑰紫青）
      const sky = ctx.createLinearGradient(0, 0, 0, 720);
      sky.addColorStop(0.0, '#0c1228');
      sky.addColorStop(0.5, '#191c3a');
      sky.addColorStop(0.82, '#2d244b');
      sky.addColorStop(1.0, '#3e2d52');
      ctx.fillStyle = sky;
      ctx.fillRect(0, 0, 1920, 740);
    },
    over2D: (ctx) => {
      const rng = createRng(8022024);

      // 1. 远景深处高低错落的东京都心剪影塔楼与红色航标灯
      const farTowers = [
        [240, 110, 480], [670, 95, 515], [785, 130, 565], [935, 105, 520],
        [1060, 115, 545], [1195, 92, 470], [1540, 120, 495],
      ];
      for (const [fx, fw, fh] of farTowers) {
        const fy = 718 - fh;
        ctx.fillStyle = '#151b34';
        ctx.fillRect(fx, fy, fw, fh);
        // 远景散落暖白/淡青办公格子窗灯
        for (let wy = fy + 16; wy < 680; wy += 18) {
          for (let wx = fx + 10; wx < fx + fw - 14; wx += 18) {
            if (rng() > 0.56) {
              ctx.fillStyle = rng() > 0.35 ? 'rgba(255, 224, 168, 0.22)' : 'rgba(138, 214, 255, 0.2)';
              ctx.fillRect(wx, wy, 10, 6);
            }
          }
        }
        // 楼顶红色航空警示灯
        ctx.fillStyle = '#ff4b4b';
        ctx.shadowColor = '#ff3838';
        ctx.shadowBlur = 10;
        ctx.beginPath();
        ctx.arc(fx + fw * 0.5, fy - 4, 2.6, 0, TAU);
        ctx.fill();
        ctx.shadowBlur = 0;
      }

      // 2. 标志性中景涩谷大楼群（含玻璃幕墙、建筑退台、外挂钢架与二楼暖光咖啡厅长窗）
      const drawCommercialTower = (x, y, w, h, mainCol, sideCol) => {
        ctx.fillStyle = mainCol;
        ctx.fillRect(x, y, w, h);
        ctx.fillStyle = sideCol;
        ctx.fillRect(x + w * 0.78, y, w * 0.22, h);

        // 楼顶设备间与钢结构广告框架
        ctx.fillStyle = '#12172a';
        ctx.fillRect(x + 18, y - 24, w * 0.52, 24);
        ctx.strokeStyle = 'rgba(116, 134, 172, 0.32)';
        ctx.lineWidth = 2;
        ctx.strokeRect(x + 14, y - 48, w - 28, 48);

        // 精细横向玻璃带与竖向铝合金窗框
        for (let wy = y + 22; wy < y + h - 85; wy += 24) {
          ctx.fillStyle = 'rgba(168, 206, 255, 0.09)';
          ctx.fillRect(x + 10, wy, w - 20, 10);
          if (wy % 48 === 0) {
            ctx.fillStyle = 'rgba(255, 216, 152, 0.14)';
            ctx.fillRect(x + 16, wy + 2, w * 0.42, 6);
          }
        }
        // 夜班办公室、内廊灯箱与玻璃分缝，光线从楼内透出。
        const office=createRng(580+x);
        for(let v=y+22;v<y+h-85;v+=24){
          for(let u=x+11;u<x+w-26;u+=19){
            ctx.fillStyle=office()>.7?'rgba(253,215,142,.49)':
              office()>.4?'rgba(140,197,251,.22)':'rgba(4,16,32,.4)';
            ctx.fillRect(u,v,15,8);
          }
        }
        // 底层明亮温暖的商业临街玻璃橱窗（带室内暖黄晕光与微小人影）
        const shopY = y + h - 78;
        const shopGlow = ctx.createLinearGradient(x, shopY, x, shopY + 64);
        shopGlow.addColorStop(0, 'rgba(255, 224, 156, 0.62)');
        shopGlow.addColorStop(1, 'rgba(255, 168, 104, 0.26)');
        ctx.fillStyle = shopGlow;
        ctx.fillRect(x + 12, shopY, w - 24, 58);
        ctx.strokeStyle = '#1e253d';
        ctx.lineWidth = 3;
        for (let sx = x + 46; sx < x + w - 20; sx += 44) {
          ctx.beginPath();
          ctx.moveTo(sx, shopY);
          ctx.lineTo(sx, shopY + 58);
          ctx.stroke();
          ctx.fillStyle='#ffe3a5';
          ctx.fillRect(sx-22,shopY+6,13,4);
          ctx.fillStyle='#393044';
          ctx.fillRect(sx-34,shopY+47,32,10);
          const px=sx-30+office()*18;
          ctx.beginPath();ctx.arc(px,shopY+34,4,0,TAU);
          ctx.ellipse(px,shopY+45,6,8,0,0,TAU);ctx.fill();
        }
      };

      drawCommercialTower(18, 62, 290, 654, '#182038', '#11172b');
      drawCommercialTower(1265, 48, 326, 668, '#1a223c', '#12182d');
      drawCommercialTower(1614, 86, 290, 630, '#171e35', '#101526');

      // 中左标志性【圆柱弧面玻璃转角商业大楼】（灵感源自涩谷十字路口经典地标，0 商业文字）
      const cx = 528;
      const cyTop = 36;
      const cw = 336;
      const ch = 680;
      const cylGrad = ctx.createLinearGradient(cx - cw / 2, 0, cx + cw / 2, 0);
      cylGrad.addColorStop(0.0, '#19223b');
      cylGrad.addColorStop(0.32, '#2d3a5c');
      cylGrad.addColorStop(0.55, '#3b4a70');
      cylGrad.addColorStop(0.84, '#1e2845');
      cylGrad.addColorStop(1.0, '#13192e');
      ctx.fillStyle = cylGrad;
      ctx.beginPath();
      ctx.roundRect(cx - cw / 2, cyTop, cw, ch, [38, 38, 0, 0]);
      ctx.fill();

      // 圆柱塔冠光环与顶部细针
      ctx.fillStyle = '#25314f';
      ctx.beginPath();
      ctx.ellipse(cx, cyTop + 6, cw * 0.42, 16, 0, 0, TAU);
      ctx.fill();
      ctx.strokeStyle = '#80e4ff';
      ctx.lineWidth = 3;
      ctx.beginPath();
      ctx.moveTo(cx, cyTop - 6);
      ctx.lineTo(cx, cyTop - 32);
      ctx.stroke();

      // 弧面水平银色玻璃条带与二层标志性落地观景咖啡厅长窗
      for (let ry = cyTop + 26; ry < 640; ry += 28) {
        ctx.strokeStyle = 'rgba(182, 218, 255, 0.2)';
        ctx.lineWidth = 4;
        ctx.beginPath();
        ctx.moveTo(cx - cw / 2 + 8, ry);
        ctx.quadraticCurveTo(cx, ry + 14, cx + cw / 2 - 8, ry);
        ctx.stroke();
      }
      // 二层弧形暖黄观景咖啡厅亮窗（透过玻璃可见细微窗格与剪影）
      ctx.fillStyle = 'rgba(255, 224, 152, 0.76)';
      ctx.beginPath();
      ctx.moveTo(cx - cw / 2 + 12, 578);
      ctx.quadraticCurveTo(cx, 594, cx + cw / 2 - 12, 578);
      ctx.lineTo(cx + cw / 2 - 12, 628);
      ctx.quadraticCurveTo(cx, 644, cx - cw / 2 + 12, 628);
      ctx.closePath();
      ctx.fill();
      ctx.strokeStyle = '#242d46';
      ctx.lineWidth = 3;
      for (let mx = cx - 120; mx <= cx + 120; mx += 40) {
        ctx.beginPath();
        ctx.moveTo(mx, 582);
        ctx.lineTo(mx, 638);
        ctx.stroke();
      }

      // 中右温馨暖灯日式商业街巷口（挂着几串暖橙红无字小提灯，增加浓厚东京街头气息）
      ctx.fillStyle = '#121628';
      ctx.fillRect(968, 225, 272, 492);
      const alleyGlow = ctx.createRadialGradient(1105, 620, 20, 1105, 600, 195);
      alleyGlow.addColorStop(0, 'rgba(255, 168, 92, 0.42)');
      alleyGlow.addColorStop(1, 'rgba(255, 118, 72, 0)');
      ctx.fillStyle = alleyGlow;
      ctx.fillRect(968, 400, 272, 316);
      // 巷口两排微暖红橙灯笼串
      for (const sideX of [996, 1212]) {
        for (let l = 0; l < 6; l++) {
          const ly = 450 + l * 36;
          ctx.fillStyle = l % 2 === 0 ? '#ff7248' : '#ffd27a';
          ctx.shadowColor = '#ff7842';
          ctx.shadowBlur = 12;
          ctx.beginPath();
          ctx.ellipse(sideX, ly, 8, 12, 0, 0, TAU);
          ctx.fill();
        }
        ctx.shadowBlur = 0;
      }

      // 3. 绚丽多彩的无字原创波普几何 LED 巨屏与霓虹灯箱（含金属框、钢架与缤纷艺术构图，0 商标文字）
      const neonPanels = [
        { x: 54, y: 128, w: 204, h: 268, c1: '#ff4b8b', c2: '#ff9d5c', motif: 'sunburst' },
        { x: 378, y: 102, w: 300, h: 196, c1: '#2de2ff', c2: '#6b62ff', motif: 'waves' },
        { x: 396, y: 334, w: 264, h: 210, c1: '#ffc247', c2: '#ff5c72', motif: 'vinyl_eq' },
        { x: 998, y: 245, w: 212, h: 162, c1: '#956bff', c2: '#42e8ff', motif: 'constellation' },
        { x: 1296, y: 112, w: 256, h: 298, c1: '#ff5d52', c2: '#ffd452', motif: 'sunburst' },
        { x: 1646, y: 162, w: 212, h: 235, c1: '#3cf2b5', c2: '#339eff', motif: 'vinyl_eq' },
      ];

      for (const p of neonPanels) {
        ctx.save();
        // 建筑立面上的彩色霓虹溢光
        const spill = ctx.createRadialGradient(p.x + p.w / 2, p.y + p.h / 2, 16, p.x + p.w / 2, p.y + p.h / 2, Math.max(p.w, p.h) * 0.95);
        spill.addColorStop(0, p.c1);
        spill.addColorStop(1, 'rgba(0,0,0,0)');
        ctx.globalAlpha = 0.24;
        ctx.fillStyle = spill;
        ctx.fillRect(p.x - 100, p.y - 100, p.w + 200, p.h + 200);
        ctx.globalAlpha = 1;

        // 深色外框边框
        ctx.fillStyle = '#0e1322';
        ctx.beginPath();
        ctx.roundRect(p.x - 5, p.y - 5, p.w + 10, p.h + 10, 12);
        ctx.fill();

        // 发光主渐变幕面
        const g = ctx.createLinearGradient(p.x, p.y, p.x + p.w, p.y + p.h);
        g.addColorStop(0, p.c1);
        g.addColorStop(1, p.c2);
        ctx.shadowColor = p.c1;
        ctx.shadowBlur = 24;
        ctx.fillStyle = g;
        ctx.globalAlpha = 0.92;
        ctx.beginPath();
        ctx.roundRect(p.x, p.y, p.w, p.h, 9);
        ctx.fill();
        ctx.shadowBlur = 0;

        // 屏内丰富多彩的抽象波普艺术图案（零文字商标）
        ctx.save();
        ctx.beginPath();
        ctx.roundRect(p.x, p.y, p.w, p.h, 9);
        ctx.clip();

        if (p.motif === 'sunburst') {
          // 浮世绘几何红日与放射光带
          ctx.fillStyle = 'rgba(255, 250, 224, 0.85)';
          ctx.beginPath();
          ctx.arc(p.x + p.w * 0.56, p.y + p.h * 0.36, p.w * 0.26, 0, TAU);
          ctx.fill();
          ctx.strokeStyle = 'rgba(255, 255, 255, 0.32)';
          ctx.lineWidth = 4;
          for (let a = 0; a < 10; a++) {
            const ang = (a / 10) * TAU;
            ctx.beginPath();
            ctx.moveTo(p.x + p.w * 0.56, p.y + p.h * 0.36);
            ctx.lineTo(p.x + p.w * 0.56 + Math.cos(ang) * p.w, p.y + p.h * 0.36 + Math.sin(ang) * p.h);
            ctx.stroke();
          }
          // 底部几何山浪色块
          ctx.fillStyle = 'rgba(34, 24, 66, 0.38)';
          ctx.beginPath();
          ctx.moveTo(p.x, p.y + p.h);
          ctx.quadraticCurveTo(p.x + p.w * 0.4, p.y + p.h * 0.62, p.x + p.w, p.y + p.h * 0.78);
          ctx.lineTo(p.x + p.w, p.y + p.h);
          ctx.closePath();
          ctx.fill();
        } else if (p.motif === 'vinyl_eq') {
          // 黑胶唱片圆环 + 音乐均衡器律动柱
          ctx.strokeStyle = 'rgba(255, 255, 255, 0.45)';
          ctx.lineWidth = 6;
          ctx.beginPath();
          ctx.arc(p.x + p.w * 0.32, p.y + p.h * 0.38, p.w * 0.22, 0, TAU);
          ctx.stroke();
          ctx.fillStyle = 'rgba(255, 255, 255, 0.75)';
          ctx.beginPath();
          ctx.arc(p.x + p.w * 0.32, p.y + p.h * 0.38, p.w * 0.06, 0, TAU);
          ctx.fill();
          ctx.fillStyle = 'rgba(255, 255, 255, 0.42)';
          for (let k = 0; k < 8; k++) {
            const bh = (0.24 + ((k * 37 + 13) % 62) / 100) * (p.h - 46);
            ctx.fillRect(p.x + 18 + k * ((p.w - 30) / 8), p.y + p.h - 18 - bh, 12, bh);
          }
        } else if (p.motif === 'constellation') {
          // 梦幻星轨与几何星芒
          ctx.strokeStyle = 'rgba(255, 255, 255, 0.42)';
          ctx.lineWidth = 2.4;
          ctx.beginPath();
          ctx.ellipse(p.x + p.w * 0.5, p.y + p.h * 0.5, p.w * 0.42, p.h * 0.26, -0.32, 0, TAU);
          ctx.stroke();
          const pts = [[0.24, 0.35], [0.52, 0.28], [0.76, 0.48], [0.42, 0.72], [0.68, 0.76]];
          ctx.beginPath();
          pts.forEach(([ux, uy], idx) => (idx === 0 ? ctx.moveTo(p.x + p.w * ux, p.y + p.h * uy) : ctx.lineTo(p.x + p.w * ux, p.y + p.h * uy)));
          ctx.stroke();
          ctx.fillStyle = '#ffffff';
          for (const [ux, uy] of pts) {
            ctx.beginPath();
            ctx.arc(p.x + p.w * ux, p.y + p.h * uy, 4.5, 0, TAU);
            ctx.fill();
          }
        } else {
          // 流光波浪与柔光圆环
          ctx.strokeStyle = 'rgba(255, 255, 255, 0.52)';
          ctx.lineWidth = 5;
          for (let r = 0; r < 4; r++) {
            ctx.beginPath();
            ctx.moveTo(p.x + 10, p.y + 38 + r * 42);
            ctx.bezierCurveTo(p.x + p.w * 0.35, p.y + 6 + r * 42, p.x + p.w * 0.65, p.y + 72 + r * 42, p.x + p.w - 10, p.y + 34 + r * 42);
            ctx.stroke();
          }
        }

        // LED 屏幕细腻横向扫描线质感
        ctx.fillStyle = 'rgba(15, 18, 34, 0.14)';
        for (let sl = p.y; sl < p.y + p.h; sl += 6) {
          ctx.fillRect(p.x, sl, p.w, 1.5);
        }
        ctx.restore();
        ctx.restore();
      }

      // 两侧楼体侧挂的缤纷竖条霓虹灯柱（丰富东京繁华夜街层次）
      const verticalStrips = [
        [314, 165, 18, 220, '#ff64a6'], [314, 410, 16, 145, '#52e4ff'],
        [706, 210, 16, 195, '#ffca52'], [1240, 185, 18, 240, '#5effc8'],
        [1594, 220, 16, 200, '#ff7b54'],
      ];
      for (const [vx, vy, vw, vh, col] of verticalStrips) {
        ctx.save();
        ctx.shadowColor = col;
        ctx.shadowBlur = 16;
        ctx.fillStyle = col;
        ctx.beginPath();
        ctx.roundRect(vx, vy, vw, vh, 5);
        ctx.fill();
        ctx.fillStyle = 'rgba(255,255,255,0.55)';
        ctx.fillRect(vx + vw * 0.35, vy + 10, vw * 0.3, vh - 20);
        ctx.restore();
      }

      // 4. 中远景右侧高架都市铁道桥轮廓（供 renderAt 滑过发光电车）
      ctx.fillStyle = '#182034';
      ctx.fillRect(685, 515, 295, 28);
      ctx.fillStyle = '#252f4a';
      ctx.fillRect(685, 536, 295, 12);
      ctx.fillStyle = '#121828';
      for (const px of [710, 815, 920]) {
        ctx.fillRect(px, 548, 22, 170);
      }

      // 5. 涩谷全向十字路口雨后微湿柏油地面与立体垂直霓虹倒影
      const roadGrad = ctx.createLinearGradient(0, 715, 0, 1080);
      roadGrad.addColorStop(0.0, '#1c2135');
      roadGrad.addColorStop(0.42, '#141828');
      roadGrad.addColorStop(1.0, '#0d101c');
      ctx.fillStyle = roadGrad;
      ctx.fillRect(0, 715, 1920, 365);

      // 湿润沥青路面上的柔和羽化霓虹倒影柱（用径向椭圆晕光取代生硬矩形框，并叠加水波高光）
      const reflColumns = [
        [165, 195, '#ff4b8b'], [525, 275, '#2de2ff'], [565, 195, '#ffc247'],
        [1105, 210, '#ff9852'], [1425, 240, '#ff5d52'], [1750, 195, '#3cf2b5'],
      ];
      for (const [rx, rw, rCol] of reflColumns) {
        ctx.save();
        ctx.translate(rx, 860);
        ctx.scale(1, 1.55);
        const rg = ctx.createRadialGradient(0, -40, 8, 0, 0, rw * 0.72);
        rg.addColorStop(0, rCol);
        rg.addColorStop(0.55, rCol);
        rg.addColorStop(1, 'rgba(0,0,0,0)');
        ctx.globalAlpha = 0.22;
        ctx.fillStyle = rg;
        ctx.beginPath();
        ctx.arc(0, 0, rw * 0.72, 0, TAU);
        ctx.fill();
        ctx.restore();

        // 细腻湿沥青水平微光纹路
        ctx.save();
        ctx.fillStyle = rCol;
        for (let sy = 724; sy < 1035; sy += 13) {
          const u = (sy - 724) / 311;
          const sw = rw * (0.35 + ((sy * 17) % 38) / 100) * (1 - u * 0.45);
          ctx.globalAlpha = (1 - u) * 0.24;
          ctx.fillRect(rx - sw / 2, sy, sw, 2.5);
        }
        ctx.restore();
      }

      // 远处招牌在湿石面分散成短小的波光。
      const wet=createRng(5509);
      for(const [cx,c] of [[151,'#ff6b92'],[508,'#85deec'],[1037,'#bd9dfc'],[1476,'#fbb576'],[1769,'#85deec']]){
        ctx.fillStyle=c;
        for(let i=0;i<140;i++){
          const v=wet();
          ctx.globalAlpha=.22*(1-v);
          ctx.fillRect(cx+(wet()-.5)*(160+90*v),724+v*324,3+33*wet(),1+wet()*2);
        }
      }
      ctx.globalAlpha=1;
      // 标志性全向交错斑马线 (Scramble Crossing)：真实宽幅斜向斑马线走廊（每条白杠垂直于人行通道）
      const drawDiagonalZebra = (x0, y0, x1, y1, count, barW, barH, alpha) => {
        const ang = Math.atan2(y1 - y0, x1 - x0);
        ctx.save();
        ctx.fillStyle = `rgba(235, 241, 250, ${alpha})`;
        for (let i = 0; i < count; i++) {
          const u = i / (count - 1);
          const px = lerp(x0, x1, u);
          const py = lerp(y0, y1, u);
          const sc = lerp(0.62, 1.12, u);
          ctx.save();
          ctx.translate(px, py);
          ctx.rotate(ang);
          ctx.fillRect(-barH * sc * 0.5, -barW * sc * 0.5, barH * sc, barW * sc);
          ctx.restore();
        }
        ctx.restore();
      };
      // 两条对角穿越十字路口的全向斑马线走廊
      drawDiagonalZebra(385, 738, 1340, 895, 13, 56, 18, 0.34);
      drawDiagonalZebra(1535, 738, 580, 895, 13, 56, 18, 0.34);

      // 前景宽阔主横向斑马线（带微弱路面磨损透视感）
      ctx.fillStyle = 'rgba(242, 246, 252, 0.84)';
      for (let i = 0; i < 12; i++) {
        ctx.beginPath();
        ctx.moveTo(155 + i * 140, 916);
        ctx.lineTo(240 + i * 140, 916);
        ctx.lineTo(258 + i * 142, 956);
        ctx.lineTo(162 + i * 142, 956);
        ctx.closePath();
        ctx.fill();
      }

      // 左右两侧悬臂式日式金属交通信号灯柱与街灯杆
      for (const side of [-1, 1]) {
        const px = side < 0 ? 292 : 1628;
        ctx.fillStyle = '#252c3f';
        ctx.fillRect(px - 7, 468, 14, 275);
        ctx.fillRect(side < 0 ? px : px - 140, 492, 140, 10);
        // 高位车辆信号灯箱
        const vx = side < 0 ? px + 76 : px - 122;
        ctx.fillStyle = '#191f2e';
        ctx.beginPath();
        ctx.roundRect(vx, 482, 58, 24, 6);
        ctx.fill();
        ctx.fillStyle = '#ff5c52';
        ctx.beginPath();
        ctx.arc(vx + 14, 494, 5, 0, TAU);
        ctx.fill();
        ctx.fillStyle = 'rgba(255, 200, 90, 0.35)';
        ctx.beginPath();
        ctx.arc(vx + 29, 494, 5, 0, TAU);
        ctx.fill();
        ctx.fillStyle = '#4ef5a8';
        ctx.beginPath();
        ctx.arc(vx + 44, 494, 5, 0, TAU);
        ctx.fill();
      }
    },
  });

  return { shibuyaNight };
}

/** 相机自拍瞬间浮现的极简纯白四边 L 型取景框角标与对焦框（呼应画中画视窗母题，无任何文字） */
function drawCameraViewfinderFrame(ctx, alpha, flash) {
  if (alpha <= 0.01) return;
  ctx.save();
  ctx.globalAlpha = alpha;
  const fx = 415;
  const fy = 180;
  const fw = 1090;
  const fh = 700;
  const arm = 48;

  ctx.strokeStyle = 'rgba(255, 250, 240, 0.88)';
  ctx.lineWidth = 3.2;
  const corners = [
    [fx, fy, 1, 1],
    [fx + fw, fy, -1, 1],
    [fx, fy + fh, 1, -1],
    [fx + fw, fy + fh, -1, -1],
  ];
  for (const [cx, cy, sx, sy] of corners) {
    ctx.beginPath();
    ctx.moveTo(cx, cy + sy * arm);
    ctx.lineTo(cx, cy);
    ctx.lineTo(cx + sx * arm, cy);
    ctx.stroke();
  }

  // 三分构图微弱辅线与中心金色对焦小方框
  ctx.strokeStyle = 'rgba(255, 250, 240, 0.16)';
  ctx.lineWidth = 1;
  ctx.beginPath();
  ctx.moveTo(fx + fw / 3, fy + 24);
  ctx.lineTo(fx + fw / 3, fy + fh - 24);
  ctx.moveTo(fx + (fw * 2) / 3, fy + 24);
  ctx.lineTo(fx + (fw * 2) / 3, fy + fh - 24);
  ctx.stroke();

  ctx.lineWidth = 1.8;
  ctx.strokeStyle='rgba(255,225,178,.38)';
  ctx.beginPath();ctx.roundRect(932,508,56,44,12);ctx.stroke();
  if (flash > 0.01) {
    // 使用柔和局部滤色星芒快门闪光，保持涩谷深邃夜色反差不被奶白雾蒙灰
    ctx.save();
    ctx.globalCompositeOperation = 'screen';
    const fg = ctx.createRadialGradient(1020, 620, 18, 960, 540, 880);
    fg.addColorStop(0.0, `rgba(255, 250, 234, ${flash * 0.52})`);
    fg.addColorStop(0.35, `rgba(255, 234, 198, ${flash * 0.22})`);
    fg.addColorStop(1.0, 'rgba(255, 224, 180, 0)');
    ctx.fillStyle = fg;
    ctx.fillRect(0, 0, 1920, 1080);
    ctx.restore();
  }
  ctx.restore();
}

export function renderAt(ctx, clock, layers, sub) {
  const { localBar, spanBars, t } = clock;

  // Bar 8–9 俯瞰拉低 -> Bar 9–10 环绕微倾自拍 -> Bar 10–11 切入隅田川夜色
  const orbitPhase = smoothstep(0.7, 2.2, localBar);
  const roll = Math.sin(localBar * 1.85) * 0.022 * orbitPhase;
  const zoom = lerp(1.015, 1.09, smootherstep(0.2, 2.1, localBar));

  withCameraTransform(ctx, { zoom, roll }, (g) => {
    g.drawImage(layers.shibuyaNight, 0, 0);

    // 远景高架铁道上滑过的东京通勤电车亮窗列（山手线风格青绿细带，0 商标）
    g.save();
    g.beginPath();
    g.rect(688, 480, 286, 56);
    g.clip();
    const trX = 660 + ((t * 110) % 420) - 90;
    g.fillStyle = '#cfd8e4';
    g.fillRect(trX, 496, 178, 26);
    g.fillStyle = '#7bd46c';
    g.fillRect(trX, 513, 178, 4);
    g.fillStyle = '#fff0b8';
    for (let tw = 0; tw < 7; tw++) {
      g.fillRect(trX + 8 + tw * 24, 500, 16, 10);
    }
    g.restore();

    // 街角清亮青翠行人通行绿灯与柔和脉动光晕
    const pulse = 0.88 + 0.12 * Math.sin(t * 5.2);
    for (const lx of [292, 1628]) {
      g.save();
      g.fillStyle = '#1b2132';
      g.beginPath();
      g.roundRect(lx - 14, 616, 28, 58, 6);
      g.fill();
      g.shadowColor = '#4ef5a8';
      g.shadowBlur = 22 * pulse;
      g.fillStyle = '#5cffb8';
      g.beginPath();
      g.arc(lx, 654, 8, 0, TAU);
      g.fill();
      g.restore();
    }

    // 交错穿行的都市多层景深人潮剪影（带各式服装色块与半透明糖果色/透明雨伞点缀）
    const coatCols = ['#20263a', '#2c253b', '#1e2c3d', '#342736', '#242d3c'];
    const umbCols = ['rgba(255, 162, 198, 0.56)', 'rgba(138, 224, 255, 0.52)', 'rgba(245, 248, 255, 0.45)', 'rgba(255, 218, 134, 0.52)'];
    for (let p = 0; p < 16; p++) {
      const dir = p % 2 === 0 ? 1 : -1;
      const speed = 72 + (p % 4) * 24;
      const px = ((p * 138 + t * speed * dir + 3840) % 1920);
      // 避开中心两位主角区域正前方，自然左右分流衬托主角
      if (Math.abs(px - 940) < 175 && p % 3 === 2) continue;
      const layer = p % 3;
      const py = 776 + layer * 30;
      const h = 84 + layer * 14;
      const sway = Math.sin(t * 6.5 + p * 1.4) * 2.4;

      g.save();
      g.fillStyle = coatCols[p % coatCols.length];
      g.globalAlpha = 0.62 + layer * 0.1;
      // 头部与微动身姿
      g.beginPath();
      g.arc(px, py - h - 10 + sway * 0.4, 9.5 + layer * 0.8, 0, TAU);
      g.fill();
      g.beginPath();
      g.roundRect(px - 13 - layer, py - h, 26 + layer * 2, h * 0.66, 10);
      g.fill();
      // 迈步双腿剪影
      g.strokeStyle = coatCols[p % coatCols.length];
      g.lineWidth = 6.5;
      g.lineCap = 'round';
      g.beginPath();
      g.moveTo(px - 4, py - h * 0.36);
      g.lineTo(px - 4 + sway * 3.2, py);
      g.moveTo(px + 4, py - h * 0.36);
      g.lineTo(px + 4 - sway * 3.2, py);
      g.stroke();

      // 每隔几位路人撑一把半透明透明伞/马卡龙伞，极具东京涩谷浪漫氛围
      if (p % 4 === 1) {
        g.fillStyle = umbCols[(p >> 2) % umbCols.length];
        g.beginPath();
        g.arc(px + 4 * dir, py - h - 14, 28 + layer * 3, Math.PI, 0);
        g.closePath();
        g.fill();
        g.strokeStyle = 'rgba(255, 255, 255, 0.45)';
        g.lineWidth = 1.4;
        g.stroke();
      }
      g.restore();
    }

    // 柔和飘浮的都市霓虹焦外微光粒
    drawFloatingStardust(g, t, {
      y: 120,
      h: 720,
      count: 42,
      palette: ['#72e8ff', '#ff86b8', '#ffe08a'],
      driftY: -10,
      alpha: 0.42,
      seed: 802,
    });

    // 辣条与十五在十字路口轻快并肩 -> Bar 9–10 停步举起复古银黑微单相机自拍定格笑容
    const isSelfie = localBar >= 1.05 && localBar < 2.25;
    const coupleX = lerp(740, 1110, clamp(localBar / 2.6, 0, 1));
    drawCouple(g, {
      x: coupleX,
      y: 948,
      scale: isSelfie ? 1.18 : 1.08,
      spacing: isSelfie ? 66 : 78,
      season: 'midsummer',
      interaction: isSelfie ? 'selfie_together' : 'walk_together',
      wind: 0.36,
      t,
    });

    // 自拍手中的精致复古银黑微单相机细节
    if (isSelfie) {
      g.save();
      g.translate(coupleX + 50, 675);
      g.rotate(-0.12);
      g.fillStyle = '#dde3ec';
      g.beginPath();
      g.roundRect(-18, -12, 36, 24, 4);
      g.fill();
      g.fillStyle = '#242934';
      g.fillRect(-18, -5, 36, 14);
      g.fillStyle = '#cfd6e0';
      g.fillRect(-10, -16, 12, 5);
      g.strokeStyle = '#eef3fa';
      g.lineWidth = 2.2;
      g.beginPath();
      g.arc(3, 1, 7, 0, TAU);
      g.stroke();
      g.fillStyle = '#5eb4e8';
      g.beginPath();
      g.arc(3, 1, 3.6, 0, TAU);
      g.fill();
      g.restore();
    }
  });

  // 相机取景视窗与柔和快门闪光
  const vfAlpha = smoothstep(1.05, 1.28, localBar) * (1 - smoothstep(2.05, 2.28, localBar));
  const shutterFlash = Math.exp(-(((localBar - 1.62) / 0.11) ** 2));
  drawCameraViewfinderFrame(ctx, vfAlpha, localBar > 1.45 && localBar < 1.9 ? shutterFlash : 0);

  // Bar 10.2–11：向隅田川深靛河畔夜色过渡
  const curtainU = smootherstep(2.22, 2.99, localBar);
  if (curtainU > 0.01) {
    ctx.fillStyle = `rgba(9, 17, 36, ${curtainU * 0.85})`;
    ctx.fillRect(0, 0, 1920, 1080);
  }


}
