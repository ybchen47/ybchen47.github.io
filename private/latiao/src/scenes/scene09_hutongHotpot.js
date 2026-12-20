/**
 * 【全片画质精修 · 第 3 批】第 09 幕：园林胡同、铜锅涮肉与双奥夜色 (`src/scenes/scene09_hutongHotpot.js`)
 * Bar 36–41 (10.0s, 2026.03)
 *
 * 重点核查项与红线：
 * - Bar 36–38：颐和园万寿山石台高耸【佛香阁】与昆明湖【十七孔桥】 + 北海琼华岛【藏式白塔】
 *   + 什刹海【银锭桥】垂柳画舫、远景【钟鼓楼】与前景南锣鼓巷【垂花门四合院】青砖灰瓦胡同；
 * - Bar 38–40：温馨胡同雅座正中矗立热气腾腾的**黄铜炭火铜锅涮肉**（手切羊肉卷、鲜蔬、二八麻酱小料碗、咕嘟白雾，
 *   配合窗外京城暮色瓦檐、丝绸宫灯与墙面无字梅花挂轴），**严禁出现烤鸭、鸭王、紫光园、糖葫芦或任何老字号商标**；
 * - Bar 40–41：升腾白雾化作夜空云气，远方天际线亮起精细编织钢骨【鸟巢】与不规则梦幻冰蓝多面体泡泡【水立方】双奥夜景。
 */

import { leaves, wash, wood, townLights } from '../kit/illustration.js';
import { TAU, lerp, smoothstep, smootherstep, createRng } from '../beat/timeline.js';
import { bakeAtelierLayer } from '../kit/atelier.js';
import { drawCopperHotpotTable, drawVolumetricCloud } from '../kit/landmarks.js';

import { drawCharacter, drawCouple } from '../rig/couple.js';

export function initScene() {
  // 1. 京味青绿山水：颐和园佛香阁/十七孔桥、北海白塔、钟鼓楼、什刹海银锭桥与四合院胡同 (1920x1080)
  const gardenHutongBg = bakeAtelierLayer({
    seed: 20260309,
    paper: {
      baseColor: '#e6f0e5',
      tintColor: '#d1dfd2',
      mode: 'watercolor',
      grainStrength: 0.78,
      vignette: 0.16,
    },
    under2D: (ctx) => {
      const sky = ctx.createLinearGradient(0, 0, 0, 580);
      sky.addColorStop(0.0, '#6aa6d4');
      sky.addColorStop(0.55, '#c2e0ea');
      sky.addColorStop(1.0, '#eef4e8');
      ctx.fillStyle = sky;
      ctx.fillRect(0, 0, 1920, 585);

      // 万寿山（左）与琼华岛（右）实心青绿山水基底（稳稳托住佛香阁与北海白塔，杜绝悬浮感！）
      const hillGrad = ctx.createLinearGradient(0, 365, 0, 580);
      hillGrad.addColorStop(0, '#6a9880');
      hillGrad.addColorStop(1, '#4c7968');
      ctx.fillStyle = hillGrad;
      ctx.beginPath();
      ctx.moveTo(0, 580);
      ctx.quadraticCurveTo(185, 435, 385, 396);
      ctx.quadraticCurveTo(585, 442, 745, 575);
      ctx.lineTo(1165, 575);
      ctx.quadraticCurveTo(1335, 435, 1488, 412);
      ctx.quadraticCurveTo(1680, 445, 1920, 565);
      ctx.lineTo(1920, 585);
      ctx.lineTo(0, 585);
      ctx.closePath();
      ctx.fill();
    },
    drawBrush: (b) => {
      // p5.brush 京味青绿山水：万寿山与琼华岛苍翠林峦（先 fill 再 fillBleed）
      b.noStroke();
      b.fill('#7aa58c', 88);
      b.fillBleed(0.42);
      b.fillTexture(0.42, 0.28);
      b.polygon([
        [0, 580], [180, 420], [385, 365], [640, 488], [960, 520],
        [1260, 462], [1488, 382], [1740, 442], [1920, 560], [1920, 610], [0, 610],
      ]);
      b.fill('#568572', 78);
      b.fillBleed(0.36);
      b.polygon([
        [110, 585], [385, 405], [625, 540], [1280, 535], [1488, 418], [1770, 585],
      ]);
    },
    over2D: (ctx) => {
      // 初春柔云点缀
      drawVolumetricCloud(ctx, 290, 155, 0.68, { alpha: 0.86 });
      drawVolumetricCloud(ctx, 1620, 148, 0.72, { alpha: 0.86 });

      // === 左侧远景：颐和园万寿山石砌高台【佛香阁】+ 排云殿廊 + 昆明湖【十七孔桥】剪影 ===
      const fx = 385;
      const fy = 406;
      // 21 米宏伟花岗岩收分高石台基座与双侧登山斜廊
      const plinthGrad = ctx.createLinearGradient(fx - 52, fy - 24, fx + 52, fy + 48);
      plinthGrad.addColorStop(0, '#9a8e7c');
      plinthGrad.addColorStop(1, '#685e52');
      ctx.fillStyle = plinthGrad;
      ctx.beginPath();
      ctx.moveTo(fx - 54, fy + 44);
      ctx.lineTo(fx - 38, fy - 24);
      ctx.lineTo(fx + 38, fy - 24);
      ctx.lineTo(fx + 54, fy + 44);
      ctx.closePath();
      ctx.fill();
      ctx.fillStyle = '#ece4d4';
      ctx.fillRect(fx - 40, fy - 27, 80, 4);

      // 八面三层四重檐金顶【佛香阁】
      for (let lv = 0; lv < 4; lv++) {
        const w = 96 - lv * 14;
        const y = fy - 27 - lv * 21;
        ctx.fillStyle = '#9e2e26';
        ctx.fillRect(fx - w * 0.36, y - 16, w * 0.72, 16);
        ctx.fillStyle = '#255a54';
        ctx.fillRect(fx - w * 0.37, y - 16, w * 0.74, 4.5);
        // 琉璃黄瓦挑角飞檐
        const rg = ctx.createLinearGradient(fx - w * 0.5, y - 28, fx + w * 0.5, y - 12);
        rg.addColorStop(0, '#fae078');
        rg.addColorStop(1, '#c88820');
        ctx.fillStyle = rg;
        ctx.beginPath();
        ctx.moveTo(fx - w * 0.66, y - 13);
        ctx.quadraticCurveTo(fx - w * 0.25, y - 18, fx, y - 28);
        ctx.quadraticCurveTo(fx + w * 0.25, y - 18, fx + w * 0.66, y - 13);
        ctx.closePath();
        ctx.fill();
        ctx.strokeStyle = '#8b5414';
        ctx.lineWidth = 1.2;
        ctx.stroke();
      }
      ctx.fillStyle = '#fce078';
      ctx.beginPath();
      ctx.arc(fx, fy - 122, 4, 0, TAU);
      ctx.fill();

      // 昆明湖畔远景多拱长桥【十七孔桥】优雅拱列剪影
      ctx.fillStyle = '#ded6c8';
      ctx.beginPath();
      ctx.moveTo(96, 566);
      ctx.quadraticCurveTo(285, 536, 474, 566);
      ctx.lineTo(474, 574);
      ctx.lineTo(96, 574);
      ctx.closePath();
      ctx.fill();
      ctx.fillStyle = '#79a8a8';
      for (let a = 0; a < 9; a++) {
        const ax = 124 + a * 40;
        const ar = 11 - Math.abs(a - 4) * 1.1;
        ctx.beginPath();
        ctx.arc(ax, 574, ar, Math.PI, 0);
        ctx.fill();
      }

      // === 右侧远景：北海公园琼华岛经典【藏式喇嘛白塔】（须弥座 + 覆钵白塔肚 + 十三天相轮 + 鎏金华盖宝顶） ===
      const bx = 1488;
      const by = 434;
      // 琼华岛山腰小佛殿红墙黄顶底座
      ctx.fillStyle = '#8d2a24';
      ctx.fillRect(bx - 52, by - 8, 104, 24);
      ctx.fillStyle = '#e5b84b';
      ctx.fillRect(bx - 58, by - 12, 116, 6);
      // 洁白三阶须弥座
      ctx.fillStyle = '#f8f5ec';
      ctx.fillRect(bx - 40, by - 26, 80, 15);
      ctx.fillRect(bx - 30, by - 36, 60, 11);
      // 标志性饱满覆钵式圆弧白塔身（左受光暖白 -> 右青灰立体影）
      const bGrad = ctx.createLinearGradient(bx - 34, by - 90, bx + 34, by - 36);
      bGrad.addColorStop(0.0, '#ffffff');
      bGrad.addColorStop(0.65, '#f2ede2');
      bGrad.addColorStop(1.0, '#c8c5be');
      ctx.fillStyle = bGrad;
      ctx.beginPath();
      ctx.moveTo(bx - 28, by - 36);
      ctx.bezierCurveTo(bx - 42, by - 58, bx - 36, by - 94, bx - 16, by - 102);
      ctx.lineTo(bx + 16, by - 102);
      ctx.bezierCurveTo(bx + 36, by - 94, bx + 42, by - 58, bx + 28, by - 36);
      ctx.closePath();
      ctx.fill();
      // 塔肚正中眼光门红金佛龛小饰
      ctx.fillStyle = '#b43b30';
      ctx.beginPath();
      ctx.roundRect(bx - 6, by - 76, 12, 16, [6, 6, 1, 1]);
      ctx.fill();
      // 十三天塔脖阶梯环与宽阔鎏金双层铜伞华盖 + 火焰宝顶
      ctx.fillStyle = '#e8c15c';
      for (let r = 0; r < 6; r++) {
        const rw = 26 - r * 3.4;
        ctx.fillRect(bx - rw / 2, by - 106 - r * 6, rw, 4.5);
      }
      ctx.fillStyle = '#f6d068';
      ctx.beginPath();
      ctx.ellipse(bx, by - 144, 22, 5.5, 0, 0, TAU);
      ctx.fill();
      ctx.beginPath();
      ctx.moveTo(bx - 5, by - 146);
      ctx.lineTo(bx, by - 166);
      ctx.lineTo(bx + 5, by - 146);
      ctx.closePath();
      ctx.fill();

      // === 中央远处：经典重檐【北京鼓楼】（朱红城台三券门 + 双层灰瓦绿剪边歇山顶） ===
      const gx = 960;
      const gy = 562;
      ctx.fillStyle = '#8e2b24';
      ctx.fillRect(gx - 88, gy - 58, 176, 58);
      ctx.fillStyle = '#471514';
      for (const ox of [-44, 0, 44]) {
        ctx.beginPath();
        ctx.roundRect(gx + ox - 11, gy - 32, 22, 32, [11, 11, 0, 0]);
        ctx.fill();
      }
      // 重檐绿剪边灰瓦大屋顶
      for (const [ry, rw, rh] of [[gy - 56, 206, 24], [gy - 76, 168, 30]]) {
        ctx.fillStyle = '#434d56';
        ctx.beginPath();
        ctx.moveTo(gx - rw / 2, ry);
        ctx.lineTo(gx - rw * 0.34, ry - rh);
        ctx.lineTo(gx + rw * 0.34, ry - rh);
        ctx.lineTo(gx + rw / 2, ry);
        ctx.closePath();
        ctx.fill();
        ctx.strokeStyle = '#3c8566';
        ctx.lineWidth = 2.5;
        ctx.beginPath();
        ctx.moveTo(gx - rw / 2, ry);
        ctx.lineTo(gx + rw / 2, ry);
        ctx.stroke();
      }

      // === 中景：什刹海春水碧波、精雕汉白玉【银锭桥】、摇曳垂柳与彩绘小游船 ===
      const lakeGrad = ctx.createLinearGradient(0, 566, 0, 725);
      lakeGrad.addColorStop(0.0, '#7eb4b6');
      lakeGrad.addColorStop(0.6, '#96c7c4');
      lakeGrad.addColorStop(1.0, '#b5d9d4');
      ctx.fillStyle = lakeGrad;
      ctx.fillRect(0, 566, 1920, 158);

      // 银锭桥优雅汉白玉石拱与望柱栏杆 + 水中圆洞倒影
      ctx.fillStyle = '#ede6d8';
      ctx.beginPath();
      ctx.moveTo(790, 656);
      ctx.quadraticCurveTo(960, 580, 1130, 656);
      ctx.lineTo(1130, 672);
      ctx.lineTo(1018, 672);
      ctx.arc(960, 672, 58, 0, Math.PI, true);
      ctx.lineTo(790, 672);
      ctx.closePath();
      ctx.fill();
      ctx.strokeStyle = '#b4aa9a';
      ctx.lineWidth = 2;
      ctx.stroke();
      // 桥栏小望柱
      for (let bp = -5; bp <= 5; bp++) {
        const px = 960 + bp * 28;
        const py = 616 + (bp * bp) * 1.45;
        ctx.fillStyle = '#f8f4eb';
        ctx.fillRect(px - 2.5, py - 12, 5, 13);
      }
      ctx.strokeStyle = 'rgba(62, 92, 96, 0.34)';
      ctx.lineWidth = 2.4;
      ctx.beginPath();
      ctx.arc(960, 676, 54, 0, Math.PI);
      ctx.stroke();

      // 湖畔青绿垂柳柔丝与轻盈柳叶簇
      for (const [wx, wy] of [[595, 456], [648, 466], [1268, 464], [1315, 458]]) {
        ctx.strokeStyle = '#5a4334';
        ctx.lineWidth = 7;
        ctx.beginPath();
        ctx.moveTo(wx, 578);
        ctx.quadraticCurveTo(wx - 8, 520, wx + 4, wy + 18);
        ctx.stroke();
        ctx.fillStyle = 'rgba(84, 138, 86, 0.52)';
        ctx.beginPath();
        ctx.ellipse(wx + 4, wy + 16, 48, 28, 0, 0, TAU);
        ctx.fill();
        ctx.strokeStyle = 'rgba(72, 126, 76, 0.56)';
        ctx.lineWidth = 1.8;
        for (let k = -3; k <= 3; k++) {
          ctx.beginPath();
          ctx.moveTo(wx + k * 12, wy + 24);
          ctx.quadraticCurveTo(wx + k * 14 + 8, wy + 82, wx + k * 12 - 4, wy + 135 + Math.abs(k) * 8);
          ctx.stroke();
        }
      }

      // === 左右前景：南锣鼓巷青砖灰瓦老北京四合院（精雕垂花门楼、抱鼓石、红灯笼、院墙绿槐与复古单车） ===
      for (const [wx, ww, isLeft] of [[0, 585, true], [1335, 585, false]]) {
        // 温润古旧京砖青灰院墙
        const wallGrad = ctx.createLinearGradient(0, 528, 0, 816);
        wallGrad.addColorStop(0, '#7c828a');
        wallGrad.addColorStop(1, '#5e646c');
        ctx.fillStyle = wallGrad;
        ctx.fillRect(wx, 528, ww, 288);

        // 真实错缝青砖砌筑纹理
        ctx.strokeStyle = 'rgba(42, 46, 52, 0.24)';
        ctx.lineWidth = 1.4;
        for (let r = 548; r < 812; r += 20) {
          ctx.beginPath();
          ctx.moveTo(wx, r);
          ctx.lineTo(wx + ww, r);
          ctx.stroke();
        }

        const brickRand=createRng(isLeft?441:443);
        ctx.save();ctx.beginPath();ctx.rect(wx,528,ww,288);ctx.clip();
        for(let i=0;i<15;i++){
          for(let x=wx-(i%2)*30;x<wx+ww;x+=60){
            ctx.fillStyle=brickRand()>.5?'rgba(234,218,184,.11)':'rgba(37,41,65,.09)';
            ctx.fillRect(x+1,529+20*i,58,18);
            ctx.fillStyle='rgba(47,45,47,.29)';ctx.fillRect(x,529+20*i,1.6,20);
          }
        }
        const shadow=ctx.createLinearGradient(0,528,0,641);
        shadow.addColorStop(0,'rgba(22,24,38,.48)');shadow.addColorStop(1,'transparent');
        ctx.fillStyle=shadow;ctx.fillRect(wx,528,ww,115);ctx.restore();
        // 重叠筒瓦飞檐屋顶与精美瓦当滴水
        ctx.fillStyle = '#3b4149';
        ctx.beginPath();
        ctx.moveTo(wx - 18, 534);
        ctx.lineTo(wx + ww + 18, 534);
        ctx.lineTo(wx + ww + 4, 484);
        ctx.lineTo(wx - 4, 484);
        ctx.closePath();
        ctx.fill();
        ctx.strokeStyle = '#606872';
        ctx.lineWidth = 1.8;
        for (let t = wx; t < wx + ww; t += 24) {
          ctx.beginPath();
          ctx.moveTo(t, 486);
          ctx.lineTo(t, 534);
          ctx.stroke();
          ctx.fillStyle = '#525962';
          ctx.beginPath();
          ctx.arc(t + 12, 534, 8, 0, Math.PI);
          ctx.fill();
        }

        // 院墙内探出枝头的北京老胡同春槐绿冠
        ctx.fillStyle = '#4e8452';
        ctx.beginPath();
        ctx.arc(isLeft ? 105 : 1815, 452, 68, 0, TAU);
        ctx.arc(isLeft ? 175 : 1745, 468, 54, 0, TAU);
        ctx.fill();
        ctx.fillStyle = '#72ab64';
        ctx.beginPath();
        ctx.arc(isLeft ? 128 : 1792, 434, 42, 0, TAU);
        ctx.fill();
        const herbs=['#354d46','#507452','#7e9e5e','#adb96d','#ced187'];
        leaves(ctx,isLeft?113:1807,442,117,herbs,isLeft?87:46,.64);
        leaves(ctx,isLeft?221:1699,481,80,herbs,isLeft?32:21,.57);
      }

      // 左侧四合院华美【朱红广亮大门】（青绿彩绘门楣、门簪四枚、铜环铺首、石鼓门墩、一对红绸灯笼）
      const doorCx = 286;
      // 门楼起脊小瓦顶与彩绘门楣
      ctx.fillStyle = '#2d333b';
      ctx.beginPath();
      ctx.moveTo(doorCx - 108, 594);
      ctx.lineTo(doorCx - 86, 560);
      ctx.lineTo(doorCx + 86, 560);
      ctx.lineTo(doorCx + 108, 594);
      ctx.closePath();
      ctx.fill();
      ctx.fillStyle = '#245850';
      ctx.fillRect(doorCx - 86, 594, 172, 18);
      // 四枚鎏金木门簪
      ctx.fillStyle = '#e8ba58';
      for (const zx of [-56, -20, 20, 56]) {
        ctx.fillRect(doorCx + zx - 5, 598, 10, 10);
      }
      // 朱红双扇对开木门与青石门槛
      ctx.fillStyle = '#92261e';
      ctx.fillRect(doorCx - 74, 612, 148, 204);
      ctx.fillStyle = '#5e1412';
      ctx.fillRect(doorCx - 2, 612, 4, 204);
      ctx.fillStyle = '#b4aca0';
      ctx.fillRect(doorCx - 84, 804, 168, 14);
      // 门环兽面铺首与汉白玉抱鼓石门墩
      ctx.fillStyle = '#f2c862';
      for (const rx of [-14, 14]) {
        ctx.beginPath();
        ctx.arc(doorCx + rx, 718, 7, 0, TAU);
        ctx.fill();
      }
      for (const sx of [-92, 92]) {
        ctx.fillStyle = '#d4cdc0';
        ctx.fillRect(doorCx + sx - 14, 788, 28, 28);
        ctx.beginPath();
        ctx.arc(doorCx + sx, 782, 15, 0, TAU);
        ctx.fill();
      }
      // 门口高挂一对喜庆大红宫灯
      for (const lx of [doorCx - 98, doorCx + 98]) {
        const lg = ctx.createRadialGradient(lx, 634, 2, lx, 634, 38);
        lg.addColorStop(0, 'rgba(255, 198, 118, 0.55)');
        lg.addColorStop(1, 'rgba(255, 110, 68, 0)');
        ctx.fillStyle = lg;
        ctx.beginPath();
        ctx.arc(lx, 634, 38, 0, TAU);
        ctx.fill();
        ctx.fillStyle = '#e03e2d';
        ctx.beginPath();
        ctx.ellipse(lx, 634, 16, 21, 0, 0, TAU);
        ctx.fill();
        ctx.fillStyle = '#f2c15a';
        ctx.fillRect(lx - 8, 612, 16, 4);
        ctx.fillRect(lx - 7, 653, 14, 4);
        ctx.strokeStyle = '#e89642';
        ctx.lineWidth = 2.2;
        ctx.beginPath();
        ctx.moveTo(lx, 657);
        ctx.lineTo(lx, 676);
        ctx.stroke();
      }

      // 右侧胡同墙根停放的一辆复古墨绿自行车与朱漆花窗（增添浓厚老北京烟火生活气息）
      ctx.fillStyle = '#8b2922';
      ctx.fillRect(1485, 612, 145, 98);
      ctx.fillStyle = '#f0e8d8';
      ctx.fillRect(1498, 624, 119, 74);
      ctx.strokeStyle = '#8b2922';
      ctx.lineWidth = 3;
      ctx.strokeRect(1498, 624, 119, 74);
      ctx.beginPath();
      ctx.moveTo(1557, 624);
      ctx.lineTo(1557, 698);
      ctx.moveTo(1498, 661);
      ctx.lineTo(1617, 661);
      ctx.stroke();

      // 墙根复古二八单车剪影（含车座、高弯车把与前后挡泥板）
      ctx.save();
      ctx.translate(1690, 814);
      ctx.strokeStyle = '#24463a';
      ctx.lineWidth = 3.2;
      for (const wx of [-36, 36]) {
        ctx.beginPath();
        ctx.arc(wx, -26, 24, 0, TAU);
        ctx.stroke();
      }
      ctx.beginPath();
      ctx.moveTo(-36, -26);
      ctx.lineTo(-4, -56);
      ctx.lineTo(28, -56);
      ctx.lineTo(36, -26);
      ctx.moveTo(-4, -56);
      ctx.lineTo(-2, -26);
      ctx.lineTo(-36, -26);
      ctx.lineTo(28, -56);
      // 车座立管与高弯车把
      ctx.moveTo(-4, -56);
      ctx.lineTo(-8, -68);
      ctx.moveTo(-17, -68);
      ctx.lineTo(2, -68);
      ctx.moveTo(28, -56);
      ctx.lineTo(24, -74);
      ctx.quadraticCurveTo(18, -76, 12, -71);
      ctx.stroke();
      ctx.restore();

      // 前景胡同温暖灰石板漫步巷道
      const laneGrad = ctx.createLinearGradient(0, 815, 0, 1080);
      laneGrad.addColorStop(0, '#d8d2c6');
      laneGrad.addColorStop(1, '#bcb5a6');
      ctx.fillStyle = laneGrad;
      ctx.fillRect(0, 815, 1920, 265);
      ctx.strokeStyle = 'rgba(116, 110, 100, 0.24)';
      ctx.lineWidth = 1.6;
      for (let i = -8; i <= 8; i++) {
        ctx.beginPath();
        ctx.moveTo(960 + i * 110, 815);
        ctx.lineTo(960 + i * 190, 1080);
        ctx.stroke();
      }
    },
  });

  // 2. 温馨胡同铜锅涮肉雅座室内暖灯雕花窗景（无字梅花竖轴 + 窗外京城飞檐暮色，严格 0 商业商标）
  const hotpotRoomBg = bakeAtelierLayer({
    seed: 20260392,
    paper: {
      baseColor: '#4c2b1c',
      tintColor: '#22130c',
      mode: 'cinema',
      grainStrength: 0.68,
      vignette: 0.34,
    },
    over2D: (ctx) => {
      // 柔和暖橘宫灯环照
      const glow = ctx.createRadialGradient(960, 440, 80, 960, 520, 900);
      glow.addColorStop(0, 'rgba(255, 202, 124, 0.40)');
      glow.addColorStop(0.55, 'rgba(186, 94, 46, 0.18)');
      glow.addColorStop(1, 'rgba(24, 14, 10, 0)');
      ctx.fillStyle = glow;
      ctx.fillRect(0, 0, 1920, 1080);

      // 左右暖米色白灰墙面上的无字写意红梅水墨立轴画（纯绘本装饰，零文字）
      for (const sx of [165, 1755]) {
        ctx.fillStyle = '#efe5d2';
        ctx.fillRect(sx - 68, 175, 136, 305);
        ctx.strokeStyle = '#9c7852';
        ctx.lineWidth = 4;
        ctx.strokeRect(sx - 68, 175, 136, 305);
        ctx.fillStyle = '#4a2b1a';
        ctx.fillRect(sx - 78, 168, 156, 10);
        ctx.fillRect(sx - 78, 478, 156, 10);
        // 卷轴内写意红梅折枝
        ctx.strokeStyle = '#53382c';
        ctx.lineWidth = 4;
        ctx.beginPath();
        ctx.moveTo(sx - 44, 420);
        ctx.quadraticCurveTo(sx - 8, 325, sx + 38, 245);
        ctx.moveTo(sx - 12, 345);
        ctx.quadraticCurveTo(sx + 24, 340, sx + 48, 312);
        ctx.stroke();
        for (const [mx, my] of [[-18, 365], [2, 322], [24, 272], [38, 246], [28, 326], [46, 310]]) {
          ctx.fillStyle = '#c84238';
          ctx.beginPath();
          ctx.arc(sx + mx, my, 7.5, 0, TAU);
          ctx.fill();
        }
      }

      // 后景古典胡同朱木格大花窗（窗外透出北京暮色星夜、邻院翘角灰瓦飞檐与挂起的小红灯笼）
      const wx = 390;
      const wy = 104;
      const ww = 1140;
      const wh = 444;
      const duskWin = ctx.createLinearGradient(0, wy, 0, wy + wh);
      duskWin.addColorStop(0.0, '#16233d');
      duskWin.addColorStop(0.62, '#283d60');
      duskWin.addColorStop(1.0, '#5a4a5c');
      ctx.fillStyle = duskWin;
      ctx.fillRect(wx, wy, ww, wh);

      townLights(ctx,wx,wy+59,ww,334,584);
      wash(ctx,wx+240,wy+82,89,77,'#ffe6b0',.32);
      // 窗外暮空微星与新月
      ctx.fillStyle = '#fff5cf';
      ctx.beginPath();
      ctx.arc(wx + 240, wy + 82, 16, 0, TAU);
      ctx.fill();
      ctx.fillStyle = '#1b2c4c';
      ctx.beginPath();
      ctx.arc(wx + 248, wy + 78, 15, 0, TAU);
      ctx.fill();

      // 窗外邻院飞檐瓦顶剪影与庭院暖灯笼
      ctx.fillStyle = '#161e30';
      ctx.beginPath();
      ctx.moveTo(wx, wy + wh);
      ctx.lineTo(wx, wy + 292);
      ctx.quadraticCurveTo(wx + 240, wy + 248, wx + 465, wy + 312);
      ctx.lineTo(wx + 755, wy + 312);
      ctx.quadraticCurveTo(wx + 950, wy + 246, wx + ww, wy + 288);
      ctx.lineTo(wx + ww, wy + wh);
      ctx.closePath();
      ctx.fill();
      for (const clx of [wx + 420, wx + 805]) {
        ctx.fillStyle = '#ff6a42';
        ctx.beginPath();
        ctx.ellipse(clx, wy + 332, 8, 11, 0, 0, TAU);
        ctx.fill();
      }

      for(const x of [462,650,861,1054,1234,1415]){
        ctx.fillStyle='#714030';ctx.fillRect(x,461,76,38);
        for(let j=0;j<6;j++){
          ctx.fillStyle=j%3?'#ecaa66':'#ffc985';
          ctx.fillRect(x+4+j*12,465,8,21);
        }
        ctx.fillStyle='#2c1e26';ctx.fillRect(x-6,457,88,7);
        wash(ctx,x+40,479,67,48,'#ff9958',.29);
      }
      // 精致红木海棠套方窗棂框架
      ctx.strokeStyle = '#6c3720';
      ctx.lineWidth = 12;
      ctx.strokeRect(wx, wy, ww, wh);
      ctx.lineWidth = 4;
      for (let c = 1; c < 6; c++) {
        ctx.beginPath();
        ctx.moveTo(wx + (ww / 6) * c, wy);
        ctx.lineTo(wx + (ww / 6) * c, wy + wh);
        ctx.stroke();
      }
      for (let r = 1; r < 3; r++) {
        ctx.beginPath();
        ctx.moveTo(wx, wy + (wh / 3) * r);
        ctx.lineTo(wx + ww, wy + (wh / 3) * r);
        ctx.stroke();
      }
      // 窗顶一行精致回纹花牙
      ctx.strokeStyle = '#84462a';
      ctx.lineWidth = 3;
      for (let c = 0; c < 6; c++) {
        const bx = wx + c * (ww / 6);
        ctx.strokeRect(bx + 12, wy + 12, ww / 6 - 24, 24);
      }

      // 窗檐下悬垂的一对华美暖红丝绸宫灯（带鎏金顶底帽与丝穗流苏）
      for (const lx of [570, 1350]) {
        ctx.strokeStyle = '#4a2616';
        ctx.lineWidth = 3;
        ctx.beginPath();
        ctx.moveTo(lx, wy);
        ctx.lineTo(lx, 148);
        ctx.stroke();
        const lanGlow = ctx.createRadialGradient(lx, 186, 10, lx, 186, 105);
        lanGlow.addColorStop(0, 'rgba(255, 204, 108, 0.58)');
        lanGlow.addColorStop(1, 'rgba(255, 140, 56, 0)');
        ctx.fillStyle = lanGlow;
        ctx.beginPath();
        ctx.arc(lx, 186, 105, 0, TAU);
        ctx.fill();

        ctx.fillStyle = '#e56834';
        ctx.beginPath();
        ctx.ellipse(lx, 186, 31, 39, 0, 0, TAU);
        ctx.fill();
        ctx.fillStyle = '#ffd57e';
        ctx.beginPath();
        ctx.ellipse(lx, 186, 16, 28, 0, 0, TAU);
        ctx.fill();
        ctx.fillStyle = '#6c3822';
        ctx.fillRect(lx - 15, 145, 30, 7);
        ctx.fillRect(lx - 13, 222, 26, 6);
        ctx.strokeStyle = '#e89c46';
        ctx.lineWidth = 2.6;
        ctx.beginPath();
        ctx.moveTo(lx, 228);
        ctx.lineTo(lx, 262);
        ctx.stroke();
        ctx.strokeStyle='rgba(125,43,26,.49)';ctx.lineWidth=1.5;
        for (let j=-2;j<=2;j++){
          ctx.beginPath();ctx.moveTo(lx+j*4,152);ctx.quadraticCurveTo(lx+j*21,186,lx+j*4,223);ctx.stroke();
          ctx.strokeStyle='#dc934d';ctx.beginPath();ctx.moveTo(lx,246);ctx.lineTo(lx+j*2,267-Math.abs(j));ctx.stroke();
          ctx.strokeStyle='rgba(125,43,26,.49)';
        }
        wash(ctx,lx,186,230,190,'#ffb258',.21);
      }

      // 室内深胡桃木围墙护墙板腰线
      ctx.fillStyle = '#381e14';
      ctx.fillRect(0, 620, 1920, 460);
      ctx.fillStyle = '#5c3422';
      ctx.fillRect(0, 616, 1920, 10);
      wood(ctx,0,623,1920,457,93);
      for(let x=8;x<1920;x+=132){
        ctx.strokeStyle='#6e3925';ctx.lineWidth=3;ctx.strokeRect(x,644,116,349);
        ctx.strokeStyle='#4b271b';ctx.lineWidth=2;ctx.strokeRect(x+8,652,100,333);
      }
      wash(ctx,960,786,840,534,'#ffb452',.44);
      wash(ctx,960,725,318,190,'#ffe09c',.31);
    },
  });

  // 3. 精细编织马鞍形【鸟巢】+ 有机不规则冰蓝多面体泡沫【水立方】+ 龙形水系双奥夜景 (1920x1080)
  const olympicNightBg = bakeAtelierLayer({
    seed: 20260395,
    paper: {
      baseColor: '#091228',
      tintColor: '#192a4c',
      mode: 'cinema',
      grainStrength: 0.64,
      vignette: 0.26,
    },
    under2D: (ctx) => {
      const sky = ctx.createLinearGradient(0, 0, 0, 725);
      sky.addColorStop(0.0, '#070d20');
      sky.addColorStop(0.55, '#111e3c');
      sky.addColorStop(1.0, '#1e2c52');
      ctx.fillStyle = sky;
      ctx.fillRect(0, 0, 1920, 730);
    },
    over2D: (ctx) => {
      const groundY = 724;
      const rng = createRng(20082026);

      // 繁星夜空与远处北京奥林匹克公园优雅五环塔形观光塔微影（纯几何灯柱轮廓）
      for (let s = 0; s < 65; s++) {
        ctx.fillStyle = `rgba(235, 246, 255, ${0.22 + rng() * 0.5})`;
        ctx.beginPath();
        ctx.arc(rng() * 1920, rng() * 440, 1 + rng() * 1.4, 0, TAU);
        ctx.fill();
      }
      // 远景中轴玲珑塔式观光柱剪影
      ctx.strokeStyle = 'rgba(130, 174, 224, 0.35)';
      ctx.lineWidth = 4;
      ctx.beginPath();
      ctx.moveTo(1025, groundY);
      ctx.lineTo(1025, 420);
      ctx.stroke();
      for (const [ox, oy] of [[0, 412], [-18, 434], [18, 438], [-12, 462], [14, 466]]) {
        ctx.fillStyle = 'rgba(218, 240, 255, 0.65)';
        ctx.beginPath();
        ctx.ellipse(1025 + ox, oy, 11, 3.5, 0, 0, TAU);
        ctx.fill();
      }

      // === 左侧：真实马鞍形曲线【国家体育场 · 鸟巢】（炽热暖红碗内透光 + 深铁灰自由交错编织钢网桁架） ===
      ctx.save();
      const nestCx = 580;
      const nestGlow = ctx.createRadialGradient(nestCx, 620, 45, nestCx, 620, 420);
      nestGlow.addColorStop(0.0, 'rgba(255, 92, 54, 0.48)');
      nestGlow.addColorStop(0.5, 'rgba(255, 72, 44, 0.16)');
      nestGlow.addColorStop(1.0, 'rgba(255, 72, 44, 0)');
      ctx.fillStyle = nestGlow;
      ctx.beginPath();
      ctx.arc(nestCx, 620, 420, 0, TAU);
      ctx.fill();

      // 马鞍形标志轮廓：两翼微微扬起、正中优雅下凹
      const traceNest = () => {
        ctx.beginPath();
        ctx.moveTo(195, groundY);
        ctx.bezierCurveTo(212, 565, 295, 502, 420, 518);
        ctx.quadraticCurveTo(nestCx, 548, 740, 518);
        ctx.bezierCurveTo(865, 502, 948, 565, 965, groundY);
        ctx.closePath();
      };

      // 内胆通红暖金发光体育场内碗
      traceNest();
      const bowlGrad = ctx.createLinearGradient(nestCx, 508, nestCx, groundY);
      bowlGrad.addColorStop(0.0, '#ff8d4a');
      bowlGrad.addColorStop(0.45, '#db3728');
      bowlGrad.addColorStop(0.85, '#921d1a');
      bowlGrad.addColorStop(1.0, '#5a1214');
      ctx.fillStyle = bowlGrad;
      ctx.fill();

      // 鸟巢标志性自由交错不规则钢骨编织外网（双层：深铁灰主桁 + 暖金受光钢肋）
      ctx.save();
      traceNest();
      ctx.clip();
      // 主斜向与反斜向交错暗灰钢骨
      const drawWeave = (stroke, lw, phase) => {
        ctx.strokeStyle = stroke;
        ctx.lineWidth = lw;
        for (let i = -3; i < 18; i++) {
          const x0 = 180 + i * 48 + phase;
          ctx.beginPath();
          ctx.moveTo(x0, groundY + 12);
          ctx.quadraticCurveTo(x0 + 68, 610, x0 + 162, 495);
          ctx.stroke();

          const x1 = 980 - i * 48 - phase;
          ctx.beginPath();
          ctx.moveTo(x1, groundY + 12);
          ctx.quadraticCurveTo(x1 - 74, 615, x1 - 154, 495);
          ctx.stroke();
        }
        // 横向曲线环箍钢梁
        for (const ry of [558, 608, 658]) {
          ctx.beginPath();
          ctx.moveTo(195, ry);
          ctx.quadraticCurveTo(nestCx, ry + 26, 965, ry);
          ctx.stroke();
        }
      };
      drawWeave('rgba(36, 22, 28, 0.78)', 5.2, 0);
      drawWeave('rgba(255, 206, 152, 0.56)', 1.8, 12);
      ctx.restore();

      // 马鞍顶缘银红亮边
      traceNest();
      ctx.strokeStyle = 'rgba(255, 186, 142, 0.65)';
      ctx.lineWidth = 2.6;
      ctx.stroke();
      ctx.restore();

      // === 右侧：真实不规则有机 ETFE 气泡多面体膜结构【国家游泳中心 · 水立方】 ===
      ctx.save();
      const cx0 = 1110;
      const cy0 = 556;
      const cw = 605;
      const ch = groundY - cy0;
      const cubeGlow = ctx.createRadialGradient(cx0 + cw / 2, cy0 + ch / 2, 35, cx0 + cw / 2, cy0 + ch / 2, 385);
      cubeGlow.addColorStop(0.0, 'rgba(66, 212, 255, 0.48)');
      cubeGlow.addColorStop(0.55, 'rgba(38, 154, 245, 0.16)');
      cubeGlow.addColorStop(1.0, 'rgba(38, 154, 245, 0)');
      ctx.fillStyle = cubeGlow;
      ctx.beginPath();
      ctx.arc(cx0 + cw / 2, cy0 + ch / 2, 385, 0, TAU);
      ctx.fill();

      // 主晶蓝底框
      ctx.fillStyle = '#0f4c85';
      ctx.fillRect(cx0, cy0, cw, ch);

      // 使用抖动六边形/多边形 Voronoi 拟态细胞网格绘制真实不规则水立方气泡垫！
      ctx.save();
      ctx.beginPath();
      ctx.rect(cx0, cy0, cw, ch);
      ctx.clip();

      const cols = 12;
      const rows = 4;
      const dx = cw / cols;
      const dy = ch / rows;
      // 预先生成轻微扰动的网格顶点构建有机不规则多面体气泡
      const pts = [];
      for (let r = 0; r <= rows; r++) {
        pts[r] = [];
        for (let c = 0; c <= cols; c++) {
          const jx = (c === 0 || c === cols) ? 0 : (rng() - 0.5) * dx * 0.48;
          const jy = (r === 0 || r === rows) ? 0 : (rng() - 0.5) * dy * 0.44;
          pts[r][c] = [cx0 + c * dx + jx, cy0 + r * dy + jy];
        }
      }

      const bubblePalette = ['#8cf0ff', '#48c8ff', '#2898e8', '#1a72c4', '#6ee0ff', '#32b2f5'];
      for (let r = 0; r < rows; r++) {
        for (let c = 0; c < cols; c++) {
          const p0 = pts[r][c];
          const p1 = pts[r][c + 1];
          const p2 = pts[r + 1][c + 1];
          const p3 = pts[r + 1][c];
          const midX = (p0[0] + p1[0] + p2[0] + p3[0]) * 0.25;
          const midY = (p0[1] + p1[1] + p2[1] + p3[1]) * 0.25;

          const cellGrad = ctx.createRadialGradient(midX - 6, midY - 6, 3, midX, midY, dx * 0.72);
          const col = bubblePalette[(r * 7 + c * 3) % bubblePalette.length];
          cellGrad.addColorStop(0.0, '#d8fbff');
          cellGrad.addColorStop(0.45, col);
          cellGrad.addColorStop(1.0, '#104e8a');
          ctx.fillStyle = cellGrad;
          ctx.beginPath();
          ctx.moveTo(p0[0], p0[1]);
          ctx.lineTo(p1[0], p1[1]);
          ctx.lineTo(p2[0], p2[1]);
          ctx.lineTo(p3[0], p3[1]);
          ctx.closePath();
          ctx.fill();

          // 发光乳白 ETFE 充气膜钢骨架接缝
          ctx.strokeStyle = 'rgba(218, 248, 255, 0.78)';
          ctx.lineWidth = 2.2;
          ctx.stroke();
        }
      }
      ctx.restore();
      ctx.restore();

      // === 奥运景观大道柱灯与龙形水系红蓝璀璨镜面波纹倒影 ===
      for (let lx = 80; lx < 1860; lx += 135) {
        ctx.fillStyle = 'rgba(240, 248, 255, 0.72)';
        ctx.fillRect(lx - 2, groundY - 42, 4, 42);
        const lg = ctx.createRadialGradient(lx, groundY - 44, 1, lx, groundY - 44, 16);
        lg.addColorStop(0, '#ffffff');
        lg.addColorStop(1, 'rgba(200, 232, 255, 0)');
        ctx.fillStyle = lg;
        ctx.beginPath();
        ctx.arc(lx, groundY - 44, 16, 0, TAU);
        ctx.fill();
      }

      const canal = ctx.createLinearGradient(0, groundY, 0, 1080);
      canal.addColorStop(0.0, '#101d38');
      canal.addColorStop(0.55, '#0b1428');
      canal.addColorStop(1.0, '#060a16');
      ctx.fillStyle = canal;
      ctx.fillRect(0, groundY, 1920, 356);

      for (let r = 0; r < 26; r++) {
        const u = r / 26;
        const y = groundY + 10 + u * 270;
        const jitter = Math.sin(r * 1.9) * 18;
        ctx.fillStyle = r % 3 === 0
          ? `rgba(255, 196, 134, ${0.28 * (1 - u)})`
          : `rgba(255, 92, 62, ${0.34 * (1 - u)})`;
        ctx.fillRect(260 + jitter + u * 60, y, 640 - u * 120, 4.2);

        ctx.fillStyle = r % 3 === 0
          ? `rgba(208, 248, 255, ${0.30 * (1 - u)})`
          : `rgba(72, 212, 255, ${0.36 * (1 - u)})`;
        ctx.fillRect(1125 - jitter + u * 30, y, 575 - u * 80, 4.2);
      }
    },
  });

  return {
    gardenHutongBg,
    hotpotRoomBg,
    olympicNightBg,
  };
}

export function renderAt(ctx, clock, layers, sub) {
  const { localBar, spanBars, t } = clock;

  if (localBar < 2.0) {
    // Bar 36–38：颐和园佛香阁/十七孔桥、北海白塔与南锣鼓巷四合院胡同漫步
    ctx.drawImage(layers.gardenHutongBg, 0, 0);
    drawCouple(ctx, {
      x: lerp(615, 1215, localBar / 2.0),
      y: 942,
      scale: 1.06,
      spacing: 78,
      season: 'early_spring',
      style: 'watercolor',
      interaction: 'walk_together',
      wind: 0.36,
      t,
    });
  } else if (localBar < 4.0) {
    // Bar 38–40：温馨胡同餐桌——加大圆桌摆满黄铜炭火【铜锅涮肉】与果木片皮【北京烤鸭】
    ctx.drawImage(layers.hotpotRoomBg, 0, 0);

    // 餐桌两侧中式实木圆凳靠背（随加大圆桌舒展外扩）
    ctx.save();
    for (const [cx, sgn] of [[462, -1], [1458, 1]]) {
      ctx.fillStyle = '#532e1c';
      ctx.strokeStyle = '#7c4a2e';
      ctx.lineWidth = 3;
      ctx.beginPath();
      ctx.roundRect(cx + sgn * 18 - 14, 650, 28, 175, 8);
      ctx.fill();
      ctx.stroke();
    }
    ctx.restore();

    // 十五与辣条自然端坐加大老榆木圆桌两侧（裁切至桌面后沿，绝无裙摆穿桌底）
    ctx.save();
    ctx.beginPath();
    ctx.rect(0, 0, 1920, 856);
    ctx.clip();
    drawCharacter(ctx, 'shiwu', {
      x: 506,
      y: 952,
      scale: 1.22,
      season: 'early_spring',
      action: 'sit_window',
      facing: 1,
      wind: 0.06,
      t,
    });
    drawCharacter(ctx, 'latiao', {
      x: 1414,
      y: 952,
      scale: 1.22,
      season: 'early_spring',
      action: 'sit_window',
      facing: -1,
      wind: 0.06,
      t,
      phaseOffset: 0.85,
    });
    ctx.restore();

    // 加大老榆木圆桌：黄铜炭火铜锅涮肉 + 果木脆皮北京烤鸭大盘、荷叶薄饼小笼屉、甜面酱葱丝黄瓜条、手切羊肉卷与二八麻酱碗
    drawCopperHotpotTable(ctx, 960, 804, t, 1.46);

    // 两人手持细长木筷共享京味大餐（十五向沸腾铜锅举筷涮肉，辣条向油亮烤鸭大盘夹取脆皮鸭片）
    const dip = Math.sin(t * 2.8) * 7;
    ctx.save();
    ctx.strokeStyle = '#d9b478';
    ctx.lineWidth = 3.2;
    ctx.lineCap = 'round';
    ctx.beginPath();
    ctx.moveTo(568, 782 + dip * 0.35);
    ctx.lineTo(796, 792 + dip);
    ctx.moveTo(571, 790 + dip * 0.35);
    ctx.lineTo(792, 800 + dip);
    ctx.moveTo(1352, 786 - dip * 0.35);
    ctx.lineTo(1224, 846 - dip * 0.65);
    ctx.moveTo(1349, 794 - dip * 0.35);
    ctx.lineTo(1230, 853 - dip * 0.65);
    ctx.stroke();
    ctx.restore();

    // Bar 39.4–40：升腾的铜锅白雾弥漫向上，自然衔接到双奥夜空云气
    const steamBridge = smoothstep(3.42, 3.98, localBar);
    if (steamBridge > 0.01) {
      const fog = ctx.createRadialGradient(960, 560, 80, 960, 540, 1080);
      fog.addColorStop(0, `rgba(255, 250, 242, ${steamBridge * 0.72})`);
      fog.addColorStop(1, `rgba(218, 226, 238, ${steamBridge * 0.48})`);
      ctx.fillStyle = fog;
      ctx.fillRect(0, 0, 1920, 1080);
    }
  } else {
    // Bar 40–41：白雾散去显现精细马鞍鸟巢 + 有机气泡水立方双奥夜景与奇幻光门
    const nightU = localBar - 4.0;
    ctx.drawImage(layers.olympicNightBg, 0, 0);

    const px=680+nightU*182;
    ctx.fillStyle='#15172b';ctx.fillRect(0,946,1920,134);
    drawCouple(ctx,{x:px,y:963,scale:.52,season:'early_spring',style:'sunset_impasto',interaction:'walk_together',t});
    ctx.strokeStyle='#35263a';ctx.lineWidth=7;ctx.beginPath();ctx.moveTo(px-24,863);
    ctx.quadraticCurveTo(px,906,px+24,863);ctx.stroke();
    const fogClear = 1 - smoothstep(0.0, 0.45, nightU);
    if (fogClear > 0.01) {
      ctx.fillStyle = `rgba(245, 242, 236, ${fogClear * 0.65})`;
      ctx.fillRect(0, 0, 1920, 1080);
    }

    const portalU = smootherstep(0.52, 0.98, nightU);
    if (portalU > 0.01) {
      const portal = ctx.createRadialGradient(960, 540, 10, 960, 540, 520 * portalU);
      portal.addColorStop(0, `rgba(255, 245, 204, ${portalU * 0.82})`);
      portal.addColorStop(0.55, `rgba(255, 196, 112, ${portalU * 0.35})`);
      portal.addColorStop(1, 'rgba(255, 180, 96, 0)');
      ctx.fillStyle = portal;
      ctx.fillRect(0, 0, 1920, 1080);
    }
  }


}
