/**
 * 【阶段 3 · 第三批重点核查幕 · 精修版】第 13 幕：台风天里的苏州落地窗 (`src/scenes/scene13_suzhouTyphoon.js`)
 * Bar 56–61 (10.0s, 2026.07)
 *
 * 视觉母题与核心构图：
 * - 全片视窗演进的关键大画框：**高空酒店巨幅全景落地窗**；
 * - 室内绘本暖黄胡桃木格栅墙、柔褶亚麻垂帘、温馨床头灯火 + 柔软居家服 (`cozy_indoor`) 裹被依偎、手捧热饮马克杯的安全治愈感
 *   vs 窗外青灰宣纸水墨狂风暴雨与剧烈摇曳树冠的极致冷暖对比；
 * - Bar 57–60：落地窗化作流动水墨画卷，窗外台风烟雨中缓缓流动呈现苏州三大标志性地标：
 *   **虎丘云岩寺七层八角微倾古塔与青翠虎丘山崖、平江路马头墙粉墙黛瓦红灯笼石拱桥水巷、金鸡湖畔东方之门摩天巨拱与园区天际线**（纯造型，0 浮空标签）；
 * - Bar 60–61：台风渐歇，乌云裂开一束明媚金色阳光铺满整面落地窗，窗框向外推开步入晴朗澳门。
 */

import { TAU, lerp, smoothstep, smootherstep, createRng } from '../beat/timeline.js';
import { bakeAtelierLayer } from '../kit/atelier.js';
import { bake2DLayer } from '../kit/cache.js';


import { withCameraTransform } from '../main/camera.js';
import { drawCharacter } from '../rig/couple.js';

export function initScene() {
  // 1. 窗外台风天幕水墨苏州三景宽幅长卷 (2600x840, 一次性 p5.brush 预烘焙，机位固定)
  const suzhouStormScroll = bakeAtelierLayer({
    width: 2600,
    height: 840,
    seed: 20260713,
    paper: {
      baseColor: '#485b68',
      tintColor: '#25333d',
      mode: 'xuan',
      grainStrength: 0.92,
      vignette: 0.24,
    },
    under2D: (ctx, w, h) => {
      const sky = ctx.createLinearGradient(0, 0, 0, h);
      sky.addColorStop(0.0, '#18242e');
      sky.addColorStop(0.38, '#2d3f4d');
      sky.addColorStop(0.68, '#536a78');
      sky.addColorStop(0.8, '#6b808c');
      sky.addColorStop(1.0, '#23333d');
      ctx.fillStyle = sky;
      ctx.fillRect(0, 0, w, h);

      // 翻涌压城的青灰台风厚云团（柔边径向叠加，层次分明）
      const cloudDefs = [
        [240, 120, 320, 110, 'rgba(22, 33, 42, 0.72)'],
        [780, 145, 380, 125, 'rgba(26, 39, 49, 0.68)'],
        [1340, 110, 410, 130, 'rgba(20, 30, 38, 0.74)'],
        [1960, 140, 390, 120, 'rgba(24, 36, 46, 0.7)'],
        [2440, 115, 340, 110, 'rgba(22, 33, 42, 0.72)'],
        [520, 235, 310, 82, 'rgba(92, 116, 128, 0.26)'],
        [1620, 225, 340, 86, 'rgba(98, 122, 134, 0.24)'],
      ];
      for (const [cx, cy, rx, ry, col] of cloudDefs) {
        ctx.save();
        ctx.translate(cx, cy);
        ctx.scale(1, ry / rx);
        const cg = ctx.createRadialGradient(0, 0, rx * 0.12, 0, 0, rx);
        cg.addColorStop(0, col);
        cg.addColorStop(1, 'rgba(30, 44, 54, 0)');
        ctx.fillStyle = cg;
        ctx.beginPath();
        ctx.arc(0, 0, rx, 0, TAU);
        ctx.fill();
        ctx.restore();
      }

      // 远山黛色连绵实心轮廓（确保虎丘山林与姑苏远山沉稳接地，绝不漂浮）
      const farHill = ctx.createLinearGradient(0, 415, 0, 625);
      farHill.addColorStop(0, '#364a56');
      farHill.addColorStop(1, '#263742');
      ctx.fillStyle = farHill;
      ctx.beginPath();
      ctx.moveTo(0, 625);
      ctx.quadraticCurveTo(220, 465, 450, 510);
      ctx.quadraticCurveTo(645, 422, 830, 520);
      ctx.quadraticCurveTo(1140, 488, 1490, 522);
      ctx.quadraticCurveTo(1920, 478, 2320, 515);
      ctx.lineTo(2600, 495);
      ctx.lineTo(2600, 625);
      ctx.closePath();
      ctx.fill();

      // 虎丘近景苍翠山丘实心山体（精准托住云岩寺斜塔塔基）
      const tigerHill = ctx.createLinearGradient(420, 495, 860, 625);
      tigerHill.addColorStop(0, '#2a3d42');
      tigerHill.addColorStop(1, '#1d2b30');
      ctx.fillStyle = tigerHill;
      ctx.beginPath();
      ctx.moveTo(355, 620);
      ctx.quadraticCurveTo(495, 520, 642, 512);
      ctx.quadraticCurveTo(790, 518, 920, 620);
      ctx.closePath();
      ctx.fill();
    },
    drawBrush: (b) => {
      // p5.brush 宣纸台风墨云湿画与江南山岚水汽晕染
      b.noStroke();
      b.fill('#18242c', 88);
      b.fillBleed(0.56);
      b.fillTexture(0.5, 0.35);
      b.polygon([[0, 235], [440, 118], [940, 212], [1500, 98], [2080, 198], [2600, 132], [2600, 0], [0, 0]]);

      b.fill('#283b44', 82);
      b.fillBleed(0.48);
      b.polygon([
        [0, 615], [340, 465], [655, 455], [1080, 496], [1560, 516], [2060, 482], [2600, 580], [2600, 650], [0, 650],
      ]);
    },
    over2D: (ctx, w, h) => {
      const waterY = 612;

      // 雨中远岸街巷，分两层淡墨沉入水雾。
      const street=createRng(48161);
      for(let x=0;x<w;x+=22){
        const h=35+street()*120;
        ctx.fillStyle='rgba(68,89,107,.41)';
        ctx.fillRect(x,waterY-h,22,h);
        ctx.fillStyle='rgba(250,210,139,.35)';
        for(let y=waterY-h+10;y<waterY;y+=13)if(street()>.75)ctx.fillRect(x+4,y,8,3);
      }
      // 苍茫烟雨横向水汽薄纱
      const mist = ctx.createLinearGradient(0, 455, 0, 615);
      mist.addColorStop(0, 'rgba(138, 162, 174, 0)');
      mist.addColorStop(0.55, 'rgba(138, 162, 174, 0.22)');
      mist.addColorStop(1, 'rgba(104, 128, 142, 0.08)');
      ctx.fillStyle = mist;
      ctx.fillRect(0, 455, w, 160);

      // === 左景：虎丘云岩寺七层八角微倾古塔与青松古刹石墙 ===
      ctx.save();
      // 山腰古寺红褐石砌台墙与古松树冠剪影
      ctx.fillStyle = 'rgba(38, 52, 58, 0.92)';
      ctx.beginPath();
      ctx.moveTo(528, 560);
      ctx.lineTo(754, 560);
      ctx.lineTo(776, 614);
      ctx.lineTo(504, 614);
      ctx.closePath();
      ctx.fill();
      // 山坡墨松苍翠团簇
      for (const [px, py, rx, ry] of [
        [485, 578, 42, 22], [534, 558, 36, 20], [748, 562, 38, 22], [798, 582, 44, 24], [575, 586, 30, 16],
      ]) {
        ctx.fillStyle = 'rgba(22, 36, 38, 0.9)';
        ctx.beginPath();
        ctx.ellipse(px, py, rx, ry, 0, 0, TAU);
        ctx.fill();
      }

      // 虎丘七层八角古砖塔（标志性 3.2° 优雅倾斜 + 八角砖砌明暗棱面 + 券门佛龛 + 叠涩飞檐 + 铁刹）
      ctx.translate(642, 552);
      ctx.rotate(0.056);

      // 须弥石座
      const baseGrad = ctx.createLinearGradient(-46, 0, 46, 0);
      baseGrad.addColorStop(0, '#5a6a70');
      baseGrad.addColorStop(0.45, '#3b4950');
      baseGrad.addColorStop(1, '#1c262c');
      ctx.fillStyle = baseGrad;
      ctx.fillRect(-45, -18, 90, 26);

      for (let tier = 0; tier < 7; tier++) {
        const tw = 74 - tier * 6.4;
        const th = 36 - tier * 1.4;
        const ty = -18 - tier * 39;

        // 八角三可见面立体砖塔身（左迎雨微亮灰青 / 中正深青砖 / 右背光墨影）
        ctx.fillStyle = '#53656e';
        ctx.fillRect(-tw * 0.42, ty - th, tw * 0.24, th);
        ctx.fillStyle = '#36464f';
        ctx.fillRect(-tw * 0.18, ty - th, tw * 0.36, th);
        ctx.fillStyle = '#202d35';
        ctx.fillRect(tw * 0.18, ty - th, tw * 0.24, th);

        // 各层砖塔中央标志性弧形券门与隐约暖黄塔灯微光
        ctx.fillStyle = tier < 4 ? 'rgba(235, 198, 128, 0.36)' : 'rgba(18, 26, 32, 0.85)';
        ctx.beginPath();
        ctx.roundRect(-tw * 0.085, ty - th * 0.66, tw * 0.17, th * 0.56, [tw * 0.09, tw * 0.09, 0, 0]);
        ctx.fill();
        // 左右侧面小盲窗暗龛
        ctx.fillStyle = 'rgba(18, 26, 32, 0.72)';
        ctx.fillRect(-tw * 0.33, ty - th * 0.58, tw * 0.09, th * 0.42);
        ctx.fillRect(tw * 0.24, ty - th * 0.58, tw * 0.09, th * 0.42);

        // 叠涩砖雕斗拱层与起翘飞檐
        ctx.fillStyle = '#1b262d';
        ctx.beginPath();
        ctx.moveTo(-tw * 0.68, ty - th + 2);
        ctx.quadraticCurveTo(-tw * 0.34, ty - th - 5, 0, ty - th - 11);
        ctx.quadraticCurveTo(tw * 0.34, ty - th - 5, tw * 0.68, ty - th + 2);
        ctx.lineTo(tw * 0.52, ty - th + 7);
        ctx.lineTo(-tw * 0.52, ty - th + 7);
        ctx.closePath();
        ctx.fill();

        // 檐口受雨天微光细线
        ctx.strokeStyle = 'rgba(168, 196, 208, 0.38)';
        ctx.lineWidth = 1.1;
        ctx.beginPath();
        ctx.moveTo(-tw * 0.64, ty - th + 1);
        ctx.quadraticCurveTo(0, ty - th - 10, tw * 0.64, ty - th + 1);
        ctx.stroke();
      }
      // 塔顶覆钵与铁刹尖顶
      ctx.fillStyle = '#1b262d';
      ctx.beginPath();
      ctx.moveTo(-18, -296);
      ctx.lineTo(0, -314);
      ctx.lineTo(18, -296);
      ctx.closePath();
      ctx.fill();
      ctx.fillRect(-2.5, -342, 5, 32);
      ctx.beginPath();
      ctx.arc(0, -332, 4.5, 0, TAU);
      ctx.fill();
      ctx.restore();

      // === 中景：平江路马头墙粉墙黛瓦、临水暖灯红灯笼、石拱桥与乌篷船水巷 ===
      ctx.save();
      const houses = [
        { x: 938, w: 138, h: 126, lantern: true, balcony: false },
        { x: 1076, w: 162, h: 152, lantern: true, balcony: true },
        { x: 1238, w: 148, h: 118, lantern: false, balcony: true },
        { x: 1386, w: 168, h: 144, lantern: true, balcony: true },
        { x: 1554, w: 122, h: 108, lantern: true, balcony: false },
      ];

      // 临水驳岸条石基础
      ctx.fillStyle = '#2d3b43';
      ctx.fillRect(928, waterY - 16, 756, 18);
      ctx.strokeStyle = 'rgba(148, 170, 182, 0.25)';
      ctx.lineWidth = 1.2;
      for (let sx = 936; sx < 1676; sx += 36) {
        ctx.beginPath();
        ctx.moveTo(sx, waterY - 16);
        ctx.lineTo(sx, waterY);
        ctx.stroke();
      }

      for (let i = 0; i < houses.length; i++) {
        const hs = houses[i];
        const topY = waterY - 14 - hs.h;

        // 标志性阶梯式【马头墙】山墙侧影
        ctx.fillStyle = 'rgba(202, 212, 214, 0.72)';
        ctx.fillRect(hs.x - 5, topY - 18, 12, hs.h + 18);
        ctx.fillStyle = '#1b262e';
        ctx.fillRect(hs.x - 9, topY - 22, 20, 6);
        ctx.fillRect(hs.x - 7, topY - 6, 16, 5);

        // 湿润江南粉白灰墙（带上方黛瓦檐影与潮湿水渍渐变）
        const wallGrad = ctx.createLinearGradient(hs.x, topY, hs.x, waterY - 14);
        wallGrad.addColorStop(0, 'rgba(168, 182, 188, 0.74)');
        wallGrad.addColorStop(0.28, 'rgba(216, 224, 226, 0.82)');
        wallGrad.addColorStop(1, 'rgba(154, 168, 174, 0.78)');
        ctx.fillStyle = wallGrad;
        ctx.fillRect(hs.x + 4, topY, hs.w - 8, hs.h);

        // 深褐色木构立柱与飞檐黛瓦重脊
        ctx.fillStyle = 'rgba(38, 32, 30, 0.82)';
        ctx.fillRect(hs.x + 8, topY + 6, 5, hs.h - 6);
        ctx.fillRect(hs.x + hs.w - 13, topY + 6, 5, hs.h - 6);

        ctx.fillStyle = '#1b2730';
        ctx.beginPath();
        ctx.moveTo(hs.x - 14, topY + 10);
        ctx.quadraticCurveTo(hs.x + hs.w * 0.5, topY - 36, hs.x + hs.w + 14, topY + 10);
        ctx.lineTo(hs.x + hs.w + 4, topY + 14);
        ctx.quadraticCurveTo(hs.x + hs.w * 0.5, topY - 18, hs.x - 4, topY + 14);
        ctx.closePath();
        ctx.fill();
        // 脊瓦亮边
        ctx.strokeStyle = 'rgba(162, 186, 198, 0.36)';
        ctx.lineWidth = 1.4;
        ctx.beginPath();
        ctx.moveTo(hs.x - 12, topY + 8);
        ctx.quadraticCurveTo(hs.x + hs.w * 0.5, topY - 34, hs.x + hs.w + 12, topY + 8);
        ctx.stroke();

        // 温暖透光的雕花木格窗与木廊美人靠
        const winCount = hs.w > 150 ? 3 : 2;
        for (let k = 0; k < winCount; k++) {
          const wx = hs.x + 24 + k * ((hs.w - 48) / winCount);
          const wy = topY + 34;
          const wg = ctx.createRadialGradient(wx + 11, wy + 15, 2, wx + 11, wy + 15, 24);
          wg.addColorStop(0, 'rgba(255, 224, 146, 0.92)');
          wg.addColorStop(0.65, 'rgba(232, 166, 78, 0.72)');
          wg.addColorStop(1, 'rgba(182, 114, 46, 0.28)');
          ctx.fillStyle = wg;
          ctx.fillRect(wx, wy, 22, 30);
          ctx.strokeStyle = '#3c2b22';
          ctx.lineWidth = 1.5;
          ctx.strokeRect(wx, wy, 22, 30);
          ctx.beginPath();
          ctx.moveTo(wx + 11, wy);
          ctx.lineTo(wx + 11, wy + 30);
          ctx.moveTo(wx, wy + 15);
          ctx.lineTo(wx + 22, wy + 15);
          ctx.stroke();
        }

        if (hs.balcony) {
          ctx.fillStyle = '#332824';
          ctx.fillRect(hs.x + 10, topY + 74, hs.w - 20, 6);
          ctx.fillRect(hs.x + 10, topY + 90, hs.w - 20, 4);
          for (let bx = hs.x + 18; bx < hs.x + hs.w - 16; bx += 14) {
            ctx.fillRect(bx, topY + 74, 3, 18);
          }
        }

        // 檐下摇曳的姑苏暖红丝绸灯笼（含雨雾红晕 + 水面朱红倒影）
        if (hs.lantern) {
          const lx = hs.x + hs.w - 22;
          const ly = topY + 26;
          const lHalo = ctx.createRadialGradient(lx, ly, 2, lx, ly, 32);
          lHalo.addColorStop(0, 'rgba(255, 118, 72, 0.72)');
          lHalo.addColorStop(0.55, 'rgba(235, 86, 54, 0.24)');
          lHalo.addColorStop(1, 'rgba(235, 86, 54, 0)');
          ctx.fillStyle = lHalo;
          ctx.beginPath();
          ctx.arc(lx, ly, 32, 0, TAU);
          ctx.fill();

          ctx.fillStyle = '#d94432';
          ctx.beginPath();
          ctx.ellipse(lx, ly, 7, 10, 0, 0, TAU);
          ctx.fill();
          ctx.fillStyle = '#ffd288';
          ctx.fillRect(lx - 4, ly - 11, 8, 2.5);
          ctx.fillRect(lx - 4, ly + 8.5, 8, 2.5);
        }
      }

      // 停泊在平江河畔的江南黑篷乌篷小船
      for (const [bx, by] of [[1018, waterY + 4], [1488, waterY + 6]]) {
        ctx.fillStyle = '#1b262e';
        ctx.beginPath();
        ctx.moveTo(bx - 42, by - 4);
        ctx.quadraticCurveTo(bx, by + 12, bx + 44, by - 4);
        ctx.lineTo(bx + 32, by + 5);
        ctx.lineTo(bx - 32, by + 5);
        ctx.closePath();
        ctx.fill();
        ctx.fillStyle = '#2c3a42';
        ctx.beginPath();
        ctx.arc(bx, by - 2, 18, Math.PI, 0);
        ctx.fill();
      }

      // 精致条石块砌【平江石拱桥】（含拱券石缝、石栏杆与桥顶望柱）
      const brX = 1288;
      ctx.fillStyle = '#3b4c56';
      ctx.beginPath();
      ctx.moveTo(brX - 104, waterY + 2);
      ctx.quadraticCurveTo(brX, waterY - 72, brX + 104, waterY + 2);
      ctx.lineTo(brX + 46, waterY + 2);
      ctx.arc(brX, waterY + 2, 46, 0, Math.PI, true);
      ctx.closePath();
      ctx.fill();
      // 拱桥石栏杆与放射状拱券石块线
      ctx.strokeStyle = 'rgba(196, 212, 218, 0.44)';
      ctx.lineWidth = 2.2;
      ctx.beginPath();
      ctx.moveTo(brX - 96, waterY - 4);
      ctx.quadraticCurveTo(brX, waterY - 74, brX + 96, waterY - 4);
      ctx.stroke();
      ctx.lineWidth = 1.4;
      for (let a = 0; a <= 8; a++) {
        const ang = Math.PI + (a / 8) * Math.PI;
        ctx.beginPath();
        ctx.moveTo(brX + Math.cos(ang) * 46, waterY + 2 + Math.sin(ang) * 46);
        ctx.lineTo(brX + Math.cos(ang) * 58, waterY + 2 + Math.sin(ang) * 58);
        ctx.stroke();
      }
      ctx.restore();

      // === 右景：金鸡湖畔立体幕墙【东方之门】、园区摩天楼群与雾中金鸡湖摩天轮 ===
      ctx.save();
      const gx = 1930;
      const gy = waterY;

      // 远景薄雾中的金鸡湖摩天轮优雅轮廓（纯建筑剪影）
      const fwX = 2315;
      const fwY = gy - 118;
      ctx.strokeStyle = 'rgba(138, 168, 184, 0.36)';
      ctx.lineWidth = 2.4;
      ctx.beginPath();
      ctx.arc(fwX, fwY, 76, 0, TAU);
      ctx.stroke();
      ctx.lineWidth = 1.2;
      for (let sp = 0; sp < 16; sp++) {
        const ang = (sp / 16) * TAU;
        ctx.beginPath();
        ctx.moveTo(fwX, fwY);
        ctx.lineTo(fwX + Math.cos(ang) * 76, fwY + Math.sin(ang) * 76);
        ctx.stroke();
      }
      ctx.lineWidth = 3.2;
      ctx.beginPath();
      ctx.moveTo(fwX - 38, gy);
      ctx.lineTo(fwX, fwY);
      ctx.lineTo(fwX + 38, gy);
      ctx.stroke();

      // 苏州园区环湖摩天写字楼天际线（含微亮窗灯）
      const sipTowers = [
        [1695, 52, 165], [1758, 56, 220], [2088, 68, 248], [2170, 58, 192], [2238, 50, 152], [2408, 64, 178],
      ];
      for (const [bx, bw, bh] of sipTowers) {
        const bg = ctx.createLinearGradient(bx, gy - bh, bx + bw, gy - bh);
        bg.addColorStop(0, 'rgba(66, 88, 102, 0.78)');
        bg.addColorStop(1, 'rgba(30, 44, 54, 0.86)');
        ctx.fillStyle = bg;
        ctx.fillRect(bx, gy - bh, bw, bh);
        ctx.fillStyle = 'rgba(255, 224, 156, 0.32)';
        for (let wy = gy - bh + 18; wy < gy - 18; wy += 16) {
          for (let wx = bx + 8; wx < bx + bw - 10; wx += 14) {
            if (((wx + wy) % 3) !== 0) ctx.fillRect(wx, wy, 7, 5);
          }
        }
      }

      // 东方之门主体路径（标志性底部宽展、优雅收腰、中央高耸凯旋巨拱造型）
      const traceGate = () => {
        ctx.beginPath();
        ctx.moveTo(gx - 126, gy);
        ctx.quadraticCurveTo(gx - 110, gy - 208, gx - 88, gy - 372);
        ctx.quadraticCurveTo(gx, gy - 400, gx + 88, gy - 372);
        ctx.quadraticCurveTo(gx + 110, gy - 208, gx + 126, gy);
        ctx.lineTo(gx + 48, gy);
        ctx.lineTo(gx + 43, gy - 216);
        ctx.arc(gx, gy - 216, 43, 0, Math.PI, true);
        ctx.lineTo(gx - 48, gy);
        ctx.closePath();
      };

      // 立体冷银蓝玻璃幕墙渐变
      const gateGrad = ctx.createLinearGradient(gx - 126, gy - 380, gx + 126, gy);
      gateGrad.addColorStop(0.0, '#7192a6');
      gateGrad.addColorStop(0.28, '#90b0c2');
      gateGrad.addColorStop(0.55, '#4b687a');
      gateGrad.addColorStop(1.0, '#22333f');
      traceGate();
      ctx.fillStyle = gateGrad;
      ctx.fill();

      // 严格裁切在东方之门外轮廓内绘制玻璃幕墙楼层线、斜向棱格与温暖室内连廊灯光（绝不溢边）
      ctx.save();
      traceGate();
      ctx.clip();

      // 空中连廊顶部暖金室内灯光带
      const skyBridgeGlow = ctx.createLinearGradient(gx - 90, gy - 365, gx + 90, gy - 275);
      skyBridgeGlow.addColorStop(0, 'rgba(255, 224, 152, 0.24)');
      skyBridgeGlow.addColorStop(0.5, 'rgba(255, 232, 168, 0.44)');
      skyBridgeGlow.addColorStop(1, 'rgba(255, 206, 128, 0.14)');
      ctx.fillStyle = skyBridgeGlow;
      ctx.fillRect(gx - 96, gy - 350, 192, 74);

      // 细密水平幕墙楼层横线与微微透光玻璃灯窗
      ctx.strokeStyle = 'rgba(218, 240, 250, 0.28)';
      ctx.lineWidth = 1.4;
      for (let ly = gy - 382; ly < gy; ly += 14) {
        ctx.beginPath();
        ctx.moveTo(gx - 130, ly);
        ctx.lineTo(gx + 130, ly);
        ctx.stroke();
      }
      // 垂直玻璃筋与拱券内侧金属反光高光
      ctx.strokeStyle = 'rgba(225, 244, 255, 0.22)';
      ctx.lineWidth = 1.2;
      for (let vx = gx - 108; vx <= gx + 108; vx += 18) {
        ctx.beginPath();
        ctx.moveTo(vx, gy - 398);
        ctx.lineTo(vx, gy);
        ctx.stroke();
      }
      // 随机亮起的暖色写字楼室内窗格
      const gRng = createRng(1309);
      for (let i = 0; i < 64; i++) {
        const wx = gx - 106 + gRng() * 204;
        const wy = gy - 360 + gRng() * 340;
        ctx.fillStyle = i % 3 === 0 ? 'rgba(255, 228, 162, 0.56)' : 'rgba(202, 236, 252, 0.36)';
        ctx.fillRect(wx, wy, 10, 5);
      }
      ctx.restore();

      // 东方之门门拱高光边缘描线
      traceGate();
      ctx.strokeStyle = 'rgba(196, 224, 238, 0.48)';
      ctx.lineWidth = 1.8;
      ctx.stroke();
      ctx.restore();

      // === 金鸡湖与平江水巷烟雨波涛及灯火倒影 ===
      const lake = ctx.createLinearGradient(0, waterY, 0, h);
      lake.addColorStop(0.0, '#334856');
      lake.addColorStop(0.45, '#253744');
      lake.addColorStop(1.0, '#16222b');
      ctx.fillStyle = lake;
      ctx.fillRect(0, waterY, w, h - waterY);

      // 临水灯火经湿空气晕染，沿街和水面投下短促光痕。
      for(let x=44;x<w;x+=45){
        const y=waterY-12-street()*9, r=28+street()*36;
        const lamp=ctx.createRadialGradient(x,y,0,x,y,r);
        lamp.addColorStop(0,'rgba(255,208,134,.58)');
        lamp.addColorStop(.32,'rgba(250,164,84,.21)');
        lamp.addColorStop(1,'rgba(244,170,97,0)');
        ctx.fillStyle=lamp;ctx.fillRect(x-r,y-r,2*r,2*r);
        ctx.fillStyle='#f6dca8';ctx.fillRect(x-3,y-1,6,2.5);
        ctx.fillStyle='rgba(249,197,131,.28)';
        for(let j=0;j<11;j++)ctx.fillRect(x-8+street()*10,waterY+3+j*6,5+street()*9,2);
      }
      // 东方之门与平江红灯笼在雨雾水面拉长的碎光倒影
      for (const [rx, rw, col] of [
        [1054, 18, 'rgba(255, 118, 72, 0.26)'],
        [1216, 22, 'rgba(255, 134, 80, 0.28)'],
        [1532, 20, 'rgba(255, 118, 72, 0.26)'],
        [1850, 44, 'rgba(176, 212, 232, 0.18)'],
        [2008, 44, 'rgba(176, 212, 232, 0.16)'],
        [1930, 56, 'rgba(255, 224, 152, 0.16)'],
      ]) {
        for (let s = 0; s < 14; s++) {
          const sy = waterY + 10 + s * 11;
          const sway = Math.sin(s * 1.4 + rx) * 8;
          ctx.fillStyle = col;
          ctx.fillRect(rx - rw * 0.5 + sway, sy, rw * (1 - s * 0.03), 3.5);
        }
      }

      // 错落柔和的江南雨夜水波碎纹（自然水波层次，告别贯通直线）
      const wRng = createRng(13579);
      for (let r = 0; r < 95; r++) {
        const wy = waterY + 12 + wRng() * (h - waterY - 22);
        const wx = 60 + wRng() * (w - 180);
        const wl = 34 + wRng() * 96;
        ctx.strokeStyle = r % 3 === 0 ? 'rgba(196, 220, 232, 0.24)' : 'rgba(148, 178, 194, 0.16)';
        ctx.lineWidth = 1.4 + wRng() * 1.1;
        ctx.beginPath();
        ctx.moveTo(wx, wy);
        ctx.quadraticCurveTo(wx + wl * 0.5, wy + (wRng() - 0.5) * 3.5, wx + wl, wy);
        ctx.stroke();
      }
    },
  });

  // 2. 高空酒店室内极暖暗调胡桃木格栅墙、巨幅全景落地窗铝框、柔褶亚麻垂帘与床头暖灯层 (1920x1080)
  const hotelWindowFrame = bake2DLayer(1920, 1080, (ctx) => {
    const wx = 130;
    const wy = 66;
    const ww = 1660;
    const wh = 750;

    // 室内四周深胡桃木饰面墙底色
    ctx.fillStyle = '#281c17';
    ctx.fillRect(0, 0, 1920, 1080);

    // 细密高定酒店竖向胡桃木格栅饰条
    for (let x = 0; x < 1920; x += 22) {
      ctx.fillStyle = x % 44 === 0 ? 'rgba(66, 46, 36, 0.52)' : 'rgba(28, 19, 15, 0.45)';
      ctx.fillRect(x, 0, 10, 1080);
    }

    // 天花板隐藏式暖琥珀灯槽柔光
    const coveGlow = ctx.createLinearGradient(0, 0, 0, wy);
    coveGlow.addColorStop(0, '#3a271d');
    coveGlow.addColorStop(0.75, '#4c3426');
    coveGlow.addColorStop(1, '#755034');
    ctx.fillStyle = coveGlow;
    ctx.fillRect(wx - 20, 0, ww + 40, wy);

    // 挖空巨幅全景落地窗玻璃透视区
    ctx.save();
    ctx.globalCompositeOperation = 'destination-out';
    ctx.fillRect(wx, wy, ww, wh);
    ctx.restore();

    // 落地窗细腻深钛铜铝合金立梃分隔与内框倒角高光
    ctx.strokeStyle = '#38302e';
    ctx.lineWidth = 14;
    ctx.strokeRect(wx, wy, ww, wh);
    ctx.strokeStyle = 'rgba(218, 186, 152, 0.22)';
    ctx.lineWidth = 2;
    ctx.strokeRect(wx + 7, wy + 7, ww - 14, wh - 14);
    ctx.strokeStyle = '#38302e';
    ctx.lineWidth = 8;
    for (const mx of [wx + ww * 0.33, wx + ww * 0.67]) {
      ctx.beginPath();
      ctx.moveTo(mx, wy);
      ctx.lineTo(mx, wy + wh);
      ctx.stroke();
    }

    // 左右两侧丰盈垂坠的香槟米金亚麻褶皱窗帘（多道自然布褶光影）
    for (const [cx, sgn] of [[0, 1], [1920, -1]]) {
      const curtGrad = ctx.createLinearGradient(cx, 0, cx + sgn * 195, 0);
      curtGrad.addColorStop(0, '#4f3a2d');
      curtGrad.addColorStop(0.35, '#8a6b52');
      curtGrad.addColorStop(0.68, '#6c513e');
      curtGrad.addColorStop(0.88, '#9e7d60');
      curtGrad.addColorStop(1, '#684e3c');
      ctx.fillStyle = curtGrad;
      ctx.beginPath();
      ctx.moveTo(cx, 0);
      ctx.lineTo(cx + sgn * 178, 0);
      ctx.quadraticCurveTo(cx + sgn * 148, 420, cx + sgn * 194, 920);
      ctx.lineTo(cx, 920);
      ctx.closePath();
      ctx.fill();

      // 纵向丝滑窗帘褶皱暗线
      ctx.strokeStyle = 'rgba(42, 28, 20, 0.38)';
      ctx.lineWidth = 4;
      for (const frac of [0.25, 0.52, 0.78]) {
        ctx.beginPath();
        ctx.moveTo(cx + sgn * 172 * frac, 0);
        ctx.quadraticCurveTo(cx + sgn * 148 * frac, 440, cx + sgn * 188 * frac, 920);
        ctx.stroke();
      }
    }

    // 落地窗下方温暖原木窗台、窗台倒角反光与室内暗木地板底影
    ctx.fillStyle = '#402c22';
    ctx.fillRect(0, wy + wh, 1920, 265);
    const sillGrad = ctx.createLinearGradient(0, wy + wh - 5, 0, wy + wh + 14);
    sillGrad.addColorStop(0, '#85644c');
    sillGrad.addColorStop(1, '#583f2f');
    ctx.fillStyle = sillGrad;
    ctx.fillRect(wx - 22, wy + wh - 5, ww + 44, 18);

    // 右侧窗台点缀：一只清雅青瓷小花瓶与精装诗集（增添酒店静谧生活质感）
    ctx.fillStyle = '#8aa8a2';
    ctx.beginPath();
    ctx.ellipse(1642, wy + wh - 24, 16, 22, 0, 0, TAU);
    ctx.fill();
    ctx.fillRect(1635, wy + wh - 52, 14, 16);
    ctx.fillStyle = '#c8b498';
    ctx.fillRect(1568, wy + wh - 15, 52, 10);
    ctx.fillStyle = '#8b4e3e';
    ctx.fillRect(1572, wy + wh - 24, 44, 9);

    // 左侧床头复古暖黄褶皱亚麻台灯（强冷暖对比核心光源）
    const lampX = 295;
    const lampY = 735;
    const lampGlow = ctx.createRadialGradient(lampX, lampY, 15, lampX, lampY, 390);
    lampGlow.addColorStop(0, 'rgba(255, 214, 136, 0.78)');
    lampGlow.addColorStop(0.45, 'rgba(255, 178, 92, 0.3)');
    lampGlow.addColorStop(1, 'rgba(255, 160, 72, 0)');
    ctx.fillStyle = lampGlow;
    ctx.beginPath();
    ctx.arc(lampX, lampY, 390, 0, TAU);
    ctx.fill();

    // 精致黄铜木质灯柱与暖光百褶灯罩
    ctx.fillStyle = '#9c7848';
    ctx.fillRect(lampX - 6, lampY + 42, 12, 72);
    ctx.fillStyle = '#6f4f38';
    ctx.beginPath();
    ctx.roundRect(lampX - 38, lampY + 110, 76, 12, 4);
    ctx.fill();
    ctx.fillStyle = '#d4aa62';
    ctx.beginPath();
    ctx.arc(lampX, lampY - 40, 6, 0, TAU);
    ctx.fill();

    const shadeGrad = ctx.createLinearGradient(lampX, lampY - 35, lampX, lampY + 46);
    shadeGrad.addColorStop(0, '#fff0c6');
    shadeGrad.addColorStop(0.55, '#ffd48c');
    shadeGrad.addColorStop(1, '#efa956');
    ctx.fillStyle = shadeGrad;
    ctx.beginPath();
    ctx.moveTo(lampX - 42, lampY - 34);
    ctx.lineTo(lampX + 42, lampY - 34);
    ctx.lineTo(lampX + 58, lampY + 46);
    ctx.lineTo(lampX - 58, lampY + 46);
    ctx.closePath();
    ctx.fill();
    // 亚麻灯罩细密竖向褶痕
    ctx.strokeStyle = 'rgba(186, 118, 52, 0.28)';
    ctx.lineWidth = 1.4;
    for (let p = -3; p <= 3; p++) {
      ctx.beginPath();
      ctx.moveTo(lampX + p * 11, lampY - 34);
      ctx.lineTo(lampX + p * 15, lampY + 46);
      ctx.stroke();
    }
  });

  return {
    suzhouStormScroll,
    hotelWindowFrame,
  };
}

/** 窗外在台风中剧烈摇曳的深墨色近景江南香樟与垂柳羽叶枝条剪影 */
function drawStormSwayingTrees(ctx, t, stormPower) {
  ctx.save();
  for (const [bx, h, phase, dir] of [[195, 295, 0, 1], [1735, 325, 1.4, -1]]) {
    const bend = (32 + Math.sin(t * 7.8 + phase) * 22 + Math.cos(t * 11.6 + phase) * 10) * stormPower;
    ctx.strokeStyle = 'rgba(18, 28, 34, 0.76)';
    ctx.lineCap = 'round';
    ctx.lineWidth = 9.5;
    ctx.beginPath();
    ctx.moveTo(bx, 825);
    ctx.quadraticCurveTo(bx + bend * 0.45, 825 - h * 0.5, bx + bend, 825 - h);
    ctx.stroke();

    // 自然分叉树枝与随风横扫的细长垂柳/香樟羽叶丝
    for (let b = 0; b < 4; b++) {
      const sy = 825 - h * (0.46 + b * 0.16);
      const sx = bx + bend * (0.44 + b * 0.16);
      const ex = sx + dir * (48 + b * 14) + bend * 0.65;
      const ey = sy - 38 + b * 10;
      ctx.lineWidth = 4.2 - b * 0.55;
      ctx.beginPath();
      ctx.moveTo(sx, sy);
      ctx.quadraticCurveTo(lerp(sx, ex, 0.5), sy - 22, ex, ey);
      ctx.stroke();

      // 迎风翻飞的细长羽状叶片群（告别僵硬椭圆）
      ctx.strokeStyle = 'rgba(20, 32, 38, 0.58)';
      ctx.lineWidth = 2.2;
      for (let lf = -2; lf <= 2; lf++) {
        const lx = lerp(sx, ex, 0.55 + (lf + 2) * 0.11);
        const ly = lerp(sy, ey, 0.55 + (lf + 2) * 0.11);
        const whip = (24 + Math.abs(lf) * 6) * (0.4 + 0.6 * stormPower);
        ctx.beginPath();
        ctx.moveTo(lx, ly);
        ctx.quadraticCurveTo(lx + whip * 0.6, ly + 8, lx + whip * 1.2, ly + 18 + lf * 3);
        ctx.stroke();
      }
      ctx.strokeStyle = 'rgba(18, 28, 34, 0.76)';
    }
  }
  ctx.restore();
}

export function renderAt(ctx, clock, layers, sub) {
  const { localBar, spanBars, t } = clock;

  // Bar 63–64 (localBar 3.95..5.0)：台风渐歇，乌云裂开一束金阳铺满落地窗并向外推开步入晴朗澳门
  const sunBreak = smootherstep(3.85, 4.92, localBar);
  const stormPower = 1 - sunBreak * 0.85;
  const windowZoom = lerp(1, 1.04, smootherstep(0, 5, localBar));
  // 窗外水墨苏州三景流动长卷：虎丘微倾古塔 -> 平江路粉墙黛瓦石拱桥 -> 东方之门与金鸡湖摩天轮
  const scrollSrcW = 1580;
  const scrollX = lerp(0, 2600 - scrollSrcW, smootherstep(0.18, 4.38, localBar));

  withCameraTransform(ctx, { zoom: windowZoom, anchorX: 960, anchorY: 460 }, (g) => {
    // 1. 窗外流畅滚动的水墨苏州三景长卷（1:1 舒展比例，随台风烟雨缓缓掠过落地窗）
    g.drawImage(layers.suzhouStormScroll, scrollX, 0, scrollSrcW, 840, 110, 45, 1700, 870);
    g.save();
    g.beginPath();
    g.rect(110, 45, 1700, 870);
    g.clip();
    const scrollScale = 1700 / scrollSrcW;
    for (let i = 0; i < 56; i++) {
      const worldX = 320 + ((i * 137) % 2100);
      const sx = 110 + (worldX - scrollX) * scrollScale;
      if (sx < 110 || sx > 1810) continue;
      g.fillStyle = `rgba(255,222,151,${0.22 + 0.17 * Math.sin(t * 1.3 + i)})`;
      g.fillRect(sx, 487 + (i * 41) % 120, 3.2, 2.2);
    }
    g.restore();

    // 窗外在狂风中剧烈起伏的树冠剪影
    drawStormSwayingTrees(g, t, stormPower);

    g.save();
    g.beginPath();
    for(const [l,r] of [[138,672],[684,1236],[1248,1782]])g.rect(l,75,r-l,730);
    g.clip();
    g.strokeStyle='rgba(193,219,238,'+stormPower*.28+')';g.lineWidth=1.25;
    g.beginPath();
    for(let i=0;i<360;i++){
      const y=(t*(710+i%9*42)+i*317)%910;
      const x=(i*173.17+1900-y*.31)%1900;
      g.moveTo(x,y);g.lineTo(x-8,y+26);
    }
    g.stroke();

    // Bar 60–61：乌云裂开缝隙，明媚金色破晓阳光斜洒窗面
    if (sunBreak > 0.01) {
      const rays = g.createRadialGradient(1180, 180, 40, 1080, 420, 1180);
      rays.addColorStop(0.0, `rgba(255, 250, 218, ${sunBreak * 0.88})`);
      rays.addColorStop(0.42, `rgba(255, 216, 134, ${sunBreak * 0.52})`);
      rays.addColorStop(1.0, `rgba(255, 196, 118, ${sunBreak * 0.14})`);
      g.fillStyle = rays;
      g.fillRect(120, 60, 1680, 770);
    }

    // 落地窗玻璃上清晰蜿蜒流淌的台风雨痕与凝结水珠
    for(let i=0;i<139;i++){
      const y=75+(i*123.7+t*(4+i%11))%736;
      const x=140+(i*173.1)%1630+1.6*Math.sin(i+y*.1);
      g.fillStyle='rgba(222,239,255,'+(.12+.18*stormPower)+')';
      g.beginPath();g.ellipse(x,y,1+i%3*.33,2+i%4*.55,.12,0,TAU);g.fill();
    }
    g.restore();

    // 2. 高空酒店暖木巨幅全景落地窗框、垂坠窗帘与床头暖灯
    g.drawImage(layers.hotelWindowFrame, 0, 0);

    // 3. 前景高定酒店竖条软包床头、柔软羽绒枕与裹被并肩依偎望向窗外的两人
    const hbGrad = g.createLinearGradient(455, 765, 1465, 765);
    hbGrad.addColorStop(0, '#4f372b');
    hbGrad.addColorStop(0.5, '#684b3b');
    hbGrad.addColorStop(1, '#4c3428');
    g.fillStyle = hbGrad;
    g.beginPath();
    g.roundRect(455, 765, 1010, 320, [34, 34, 0, 0]);
    g.fill();
    g.strokeStyle = 'rgba(42, 26, 19, 0.34)';
    g.lineWidth = 2;
    for (let cx = 535; cx < 1410; cx += 88) {
      g.beginPath();
      g.moveTo(cx, 774);
      g.lineTo(cx, 910);
      g.stroke();
    }

    // 温暖双人羽绒大靠枕
    for (const [px, rot] of [[765, -0.06], [1155, 0.06]]) {
      const pGrad = g.createRadialGradient(px - 20, 804, 15, px, 822, 132);
      pGrad.addColorStop(0, '#fbf3e6');
      pGrad.addColorStop(1, '#dccab2');
      g.fillStyle = pGrad;
      g.beginPath();
      g.ellipse(px, 818, 128, 48, rot, 0, TAU);
      g.fill();
    }

    // 身穿柔软居家服 (`cozy_indoor`) 的十五与辣条并肩靠坐床头、手捧暖饮马克杯安然赏雨
    g.save();
    g.beginPath();
    g.rect(420, 480, 1080, 425);
    g.clip();
    drawCharacter(g, 'shiwu', {
      x: 878,
      y: 1022,
      scale: 1.18,
      season: 'cozy_indoor',
      action: 'cozy_bed',
      facing: 1,
      prop: 'warm_mug',
      wind: 0.05,
      t,
    });
    drawCharacter(g, 'latiao', {
      x: 1042,
      y: 1022,
      scale: 1.18,
      season: 'cozy_indoor',
      action: 'cozy_bed',
      facing: -1,
      prop: 'warm_mug',
      wind: 0.05,
      t,
      phaseOffset: 0.85,
    });
    g.restore();

    // 蓬松温暖的奶白羽绒厚被盖过双人膝前（极致安心治愈的避风港氛围）
    const quiltGrad = g.createLinearGradient(0, 865, 0, 1080);
    quiltGrad.addColorStop(0, '#fcf5ea');
    quiltGrad.addColorStop(0.52, '#ecdcc6');
    quiltGrad.addColorStop(1, '#c8b296');
    g.fillStyle = quiltGrad;
    g.beginPath();
    g.moveTo(415, 1080);
    g.quadraticCurveTo(465, 885, 760, 882);
    g.quadraticCurveTo(960, 862, 1160, 882);
    g.quadraticCurveTo(1455, 885, 1505, 1080);
    g.closePath();
    g.fill();
    g.strokeStyle = 'rgba(176, 148, 118, 0.36)';
    g.lineWidth = 3;
    g.stroke();
    // 被面轻柔蓬松褶皱曲线
    g.strokeStyle = 'rgba(172, 144, 114, 0.25)';
    g.lineWidth = 2.4;
    g.beginPath();
    g.moveTo(570, 960);
    g.quadraticCurveTo(790, 916, 980, 956);
    g.moveTo(920, 938);
    g.quadraticCurveTo(1165, 912, 1345, 974);
    g.stroke();

    // 两杯热饮袅袅升起的小缕治愈热气
    for (const mx of [925, 995]) {
      for (let s = 0; s < 3; s++) {
        const u = (t * 0.45 + s / 3) % 1;
        g.strokeStyle = `rgba(255, 248, 234, ${(1 - u) * 0.5})`;
        g.lineWidth = 2.2;
        g.beginPath();
        g.moveTo(mx + Math.sin(u * 5 + s) * 6, 855 - u * 48);
        g.quadraticCurveTo(mx - 6, 835 - u * 48, mx + Math.cos(u * 5 + s) * 8, 815 - u * 48);
        g.stroke();
      }
    }

    // 室内整体柔暖琥珀灯火氛围罩（与窗外青灰风暴形成极致冷暖反差）
    const cozyWarmth = g.createRadialGradient(960, 920, 120, 960, 840, 860);
    cozyWarmth.addColorStop(0, 'rgba(255, 204, 128, 0.22)');
    cozyWarmth.addColorStop(1, 'rgba(255, 180, 92, 0)');
    g.fillStyle = cozyWarmth;
    g.fillRect(0, 520, 1920, 560);
  });

  // Bar 60.5–61：阳光推窗而出，柔和金白转场衔接晴朗澳门
  const macauFlash = smoothstep(4.48, 4.99, localBar);
  if (macauFlash > 0.01) {
    ctx.fillStyle = `rgba(255, 248, 224, ${macauFlash * 0.72})`;
    ctx.fillRect(0, 0, 1920, 1080);
  }


}
