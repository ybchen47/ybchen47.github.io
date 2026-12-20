/**
 * 【全片画质精修 · 第 1 批】第 04 幕：东京迪士尼海洋奇幻夜 (`src/scenes/scene04_disneysea.js`)
 * Bar 15–19 (8.0s, 2024.08)
 *
 * 美术风格与版权合规红线：
 * - 温暖梦幻的地中海海港童话绘本风：
 *   1. 对岸立体岩脊雕刻感【奇幻火山】与岩壁要塞石拱、熔岩暖红山口与徐徐升腾的火山暖雾；
 *   2. 左侧南欧托斯卡纳/威尼斯彩色港口小镇（赤陶/赭黄/玫瑰粉建筑立面、红筒瓦坡顶、带花槽的锻铁小阳台、
 *      条纹露天咖啡遮阳篷、高耸威尼斯钟楼铜绿尖顶、白色拱形石桥与桥灯）；
 *   3. 右侧精细【复古双红烟囱远洋蒸汽大船】（三层奶油甲板与细栏杆、白色救生艇、金色船首卷草饰、两根拉满暖灯绳的桅杆）；
 *   4. 前景扇形石板广场、文艺复兴雕花石栏杆、繁花陶瓮花盆、复古双球港灯与头顶横跨的暖黄节日串灯拱顶；
 * - 两人佩戴**原创金色星月丝带发箍**（严禁米奇三圆耳剪影或任何商业商标/版权角色）欢笑跳跃。
 */

import { TAU, lerp, smoothstep, createRng } from '../beat/timeline.js';
import { bakeAtelierLayer } from '../kit/atelier.js';
import { drawFireworkBurst, drawFloatingStardust } from '../kit/particles.js';

import { drawCouple } from '../rig/couple.js';

const HARBOR_WATER_Y = 676;

export function initScene() {
  const harborStorybookBg = bakeAtelierLayer({
    seed: 20240804,
    paper: {
      baseColor: '#152040',
      tintColor: '#3a2b4c',
      mode: 'watercolor',
      grainStrength: 0.72,
      vignette: 0.24,
    },
    under2D: (ctx) => {
      // 温暖梦幻童话蓝紫夜空渐变（平滑柔焦紫金星云，无生硬笔触圆边）
      const sky = ctx.createLinearGradient(0, 0, 0, HARBOR_WATER_Y);
      sky.addColorStop(0.0, '#121c3e');
      sky.addColorStop(0.45, '#252654');
      sky.addColorStop(0.82, '#44325c');
      sky.addColorStop(1.0, '#62425e');
      ctx.fillStyle = sky;
      ctx.fillRect(0, 0, 1920, HARBOR_WATER_Y + 8);

      for (const [nx, ny, nr, col] of [
        [460, 210, 380, 'rgba(116, 92, 196, 0.22)'],
        [1390, 230, 410, 'rgba(168, 92, 152, 0.20)'],
      ]) {
        const neb = ctx.createRadialGradient(nx, ny, 12, nx, ny, nr);
        neb.addColorStop(0, col);
        neb.addColorStop(1, 'rgba(0,0,0,0)');
        ctx.fillStyle = neb;
        ctx.beginPath();
        ctx.arc(nx, ny, nr, 0, TAU);
        ctx.fill();
      }
    },
    over2D: (ctx) => {
      const rng = createRng(15192024);

      // 细碎童话星光点染夜空
      for (let s = 0; s < 65; s++) {
        ctx.fillStyle = `rgba(255, 246, 224, ${0.25 + rng() * 0.55})`;
        ctx.beginPath();
        ctx.arc(rng() * 1920, rng() * 380, 1 + rng() * 1.6, 0, TAU);
        ctx.fill();
      }

      // 1. 海湾对岸立体雕刻感【奇幻火山】与海滨文艺复兴石砌要塞拱廊
      // 火山口向夜空漫射的温暖熔岩琥珀辉光
      const craterHalo = ctx.createRadialGradient(885, 232, 12, 885, 232, 295);
      craterHalo.addColorStop(0.0, 'rgba(255, 194, 108, 0.78)');
      craterHalo.addColorStop(0.36, 'rgba(248, 124, 68, 0.38)');
      craterHalo.addColorStop(0.72, 'rgba(186, 74, 88, 0.14)');
      craterHalo.addColorStop(1.0, 'rgba(186, 74, 88, 0)');
      ctx.fillStyle = craterHalo;
      ctx.beginPath();
      ctx.arc(885, 232, 295, 0, TAU);
      ctx.fill();

      // 火山主山体轮廓（含主峰、侧峰与海边峭壁）
      const traceVolcano = () => {
        ctx.beginPath();
        ctx.moveTo(415, HARBOR_WATER_Y);
        ctx.lineTo(548, 520);
        ctx.lineTo(665, 376);
        ctx.lineTo(792, 244);
        ctx.lineTo(862, 272);
        ctx.lineTo(938, 228);
        ctx.lineTo(1038, 355);
        ctx.lineTo(1148, 435);
        ctx.lineTo(1320, HARBOR_WATER_Y);
        ctx.closePath();
      };
      traceVolcano();
      const volGrad = ctx.createLinearGradient(875, 228, 875, HARBOR_WATER_Y);
      volGrad.addColorStop(0.0, '#78464c');
      volGrad.addColorStop(0.38, '#4a334a');
      volGrad.addColorStop(0.78, '#2d2842');
      volGrad.addColorStop(1.0, '#1e2036');
      ctx.fillStyle = volGrad;
      ctx.fill();

      // 火山内部立体嶙峋岩壁刻面、暗影峡谷与熔岩暖光受光棱脊（彻底摆脱扁平几何感！）
      ctx.save();
      traceVolcano();
      ctx.clip();
      // 右侧深影悬崖主面
      ctx.fillStyle = 'rgba(20, 18, 40, 0.58)';
      ctx.beginPath();
      ctx.moveTo(938, 228);
      ctx.lineTo(892, 365);
      ctx.lineTo(942, 470);
      ctx.lineTo(918, 560);
      ctx.lineTo(1035, HARBOR_WATER_Y);
      ctx.lineTo(1340, HARBOR_WATER_Y);
      ctx.lineTo(1340, 220);
      ctx.closePath();
      ctx.fill();

      // 左侧受熔岩微光照亮的二级层叠岩脊刻面
      ctx.fillStyle = 'rgba(136, 74, 78, 0.34)';
      ctx.beginPath();
      ctx.moveTo(792, 244);
      ctx.lineTo(742, 385);
      ctx.lineTo(640, 488);
      ctx.lineTo(545, 610);
      ctx.lineTo(660, 610);
      ctx.lineTo(785, 440);
      ctx.lineTo(855, 285);
      ctx.closePath();
      ctx.fill();

      // 火山中部阴翳裂谷岩面
      ctx.fillStyle = 'rgba(28, 22, 44, 0.45)';
      ctx.beginPath();
      ctx.moveTo(862, 272);
      ctx.lineTo(820, 430);
      ctx.lineTo(875, 590);
      ctx.lineTo(765, 590);
      ctx.lineTo(798, 425);
      ctx.closePath();
      ctx.fill();

      // 火山口受熔岩映红的炽热岩脊边线
      ctx.strokeStyle = 'rgba(255, 174, 102, 0.68)';
      ctx.lineWidth = 4;
      ctx.beginPath();
      ctx.moveTo(792, 244);
      ctx.lineTo(862, 272);
      ctx.lineTo(938, 228);
      ctx.stroke();
      ctx.strokeStyle = 'rgba(255, 146, 94, 0.34)';
      ctx.lineWidth = 2.2;
      for (const [x0, y0, x1, y1] of [[792, 244, 675, 505], [862, 272, 825, 535], [938, 228, 912, 495], [1038, 355, 1110, 560]]) {
        ctx.beginPath();
        ctx.moveTo(x0, y0);
        ctx.lineTo(x1, y1);
        ctx.stroke();
      }
      ctx.restore();

      // 山脚海滨依崖矗立的深翠地中海丝柏林剪影（为火山脚增加自然生机）
      for (const [cx, h] of [[575, 54], [602, 72], [634, 48], [658, 64], [1124, 62], [1152, 78], [1178, 52]]) {
        ctx.fillStyle = '#1e353b';
        ctx.beginPath();
        ctx.moveTo(cx - 11, HARBOR_WATER_Y);
        ctx.quadraticCurveTo(cx - 8, HARBOR_WATER_Y - h * 0.72, cx, HARBOR_WATER_Y - h);
        ctx.quadraticCurveTo(cx + 8, HARBOR_WATER_Y - h * 0.72, cx + 11, HARBOR_WATER_Y);
        ctx.closePath();
        ctx.fill();
      }

      // 火山脚下依山而建的地中海文艺复兴暖灯石砌要塞城墙、水闸拱门与灯塔堡垒
      ctx.fillStyle = '#4c3844';
      ctx.fillRect(675, HARBOR_WATER_Y - 82, 435, 82);
      // 城墙垛口与石块层次
      for (let m = 678; m < 1105; m += 24) {
        ctx.fillStyle = '#5c4552';
        ctx.fillRect(m, HARBOR_WATER_Y - 92, 14, 12);
      }
      // 中央要塞大石拱门洞与暖橙灯火
      ctx.fillStyle = '#1b1829';
      ctx.beginPath();
      ctx.roundRect(848, HARBOR_WATER_Y - 58, 66, 58, [33, 33, 0, 0]);
      ctx.fill();
      ctx.strokeStyle = '#9a7866';
      ctx.lineWidth = 4;
      ctx.stroke();
      // 要塞墙上点点温暖壁灯
      for (const fx of [720, 775, 820, 945, 995, 1055]) {
        ctx.fillStyle = '#ffd98a';
        ctx.beginPath();
        ctx.arc(fx, HARBOR_WATER_Y - 46, 4.2, 0, TAU);
        ctx.fill();
      }

      // 2. 左侧绚丽南欧地中海港口小镇（威尼斯红砖钟楼 + 多彩托斯卡纳别墅 + 拱廊咖啡篷 + 石拱桥）
      // (a) 威尼斯圣马可风格高耸红砖钟楼 (Campanile)
      const campX = 162;
      const campGrad = ctx.createLinearGradient(campX - 40, 0, campX + 40, 0);
      campGrad.addColorStop(0, '#965046');
      campGrad.addColorStop(0.55, '#7c3f3a');
      campGrad.addColorStop(1, '#542a2c');
      ctx.fillStyle = campGrad;
      ctx.fillRect(campX - 38, 250, 76, 426);
      // 钟楼竖向石砌凹槽线
      ctx.strokeStyle = 'rgba(42, 18, 20, 0.35)';
      ctx.lineWidth = 2;
      for (const ox of [-20, 0, 20]) {
        ctx.beginPath();
        ctx.moveTo(campX + ox, 316);
        ctx.lineTo(campX + ox, 520);
        ctx.stroke();
      }
      // 白色大理石亮灯钟室拱廊 (Belfry)
      ctx.fillStyle = '#e8dac4';
      ctx.fillRect(campX - 42, 248, 84, 68);
      ctx.fillStyle = '#ffdf92';
      for (const bx of [-22, 0, 22]) {
        ctx.beginPath();
        ctx.roundRect(campX + bx - 7, 260, 14, 44, [7, 7, 0, 0]);
        ctx.fill();
      }
      // 复古发光圆钟面
      ctx.fillStyle = '#fff3cf';
      ctx.strokeStyle = '#c89b52';
      ctx.lineWidth = 2.5;
      ctx.beginPath();
      ctx.arc(campX, 348, 16, 0, TAU);
      ctx.fill();
      ctx.stroke();
      ctx.strokeStyle = '#3c2a24';
      ctx.lineWidth = 2;
      ctx.beginPath();
      ctx.moveTo(campX, 348);
      ctx.lineTo(campX, 338);
      ctx.moveTo(campX, 348);
      ctx.lineTo(campX + 8, 352);
      ctx.stroke();
      // 钟楼铜绿尖锥屋顶与鎏金风标
      const spireGrad = ctx.createLinearGradient(campX - 44, 162, campX + 44, 248);
      spireGrad.addColorStop(0, '#5a9486');
      spireGrad.addColorStop(1, '#315654');
      ctx.fillStyle = spireGrad;
      ctx.beginPath();
      ctx.moveTo(campX - 46, 248);
      ctx.lineTo(campX, 160);
      ctx.lineTo(campX + 46, 248);
      ctx.closePath();
      ctx.fill();
      ctx.strokeStyle = '#f2cc6e';
      ctx.lineWidth = 3;
      ctx.beginPath();
      ctx.moveTo(campX, 160);
      ctx.lineTo(campX, 134);
      ctx.stroke();

      // (b) 错落缤纷的地中海托斯卡纳/威尼斯彩色港湾建筑群
      const villas = [
        { x: 18, y: 422, w: 122, h: 254, wall: '#a2584c', roof: '#853830', accent: '#e8d4b8' },
        { x: 202, y: 392, w: 178, h: 284, wall: '#c28b52', roof: '#944134', accent: '#f2e4cc' },
        { x: 378, y: 438, w: 196, h: 238, wall: '#9a5b66', roof: '#7c3734', accent: '#eedac8' },
      ];
      for (const v of villas) {
        // 建筑受光渐变外墙
        const wg = ctx.createLinearGradient(v.x, v.y, v.x + v.w, v.y);
        wg.addColorStop(0, v.wall);
        wg.addColorStop(0.76, v.wall);
        wg.addColorStop(1, '#3d2834');
        ctx.fillStyle = wg;
        ctx.fillRect(v.x, v.y, v.w, v.h);

        // 水平白色大理石檐线与红筒瓦斜坡顶
        ctx.fillStyle = v.accent;
        ctx.fillRect(v.x - 4, v.y, v.w + 8, 7);
        ctx.fillStyle = v.roof;
        ctx.beginPath();
        ctx.moveTo(v.x - 10, v.y);
        ctx.lineTo(v.x + v.w * 0.5, v.y - 38);
        ctx.lineTo(v.x + v.w + 10, v.y);
        ctx.closePath();
        ctx.fill();
        // 屋顶筒瓦肋线
        ctx.strokeStyle = 'rgba(46, 18, 18, 0.34)';
        ctx.lineWidth = 1.6;
        for (let rx = v.x + 12; rx < v.x + v.w; rx += 16) {
          ctx.beginPath();
          ctx.moveTo(rx, v.y);
          ctx.lineTo(v.x + v.w * 0.5, v.y - 36);
          ctx.stroke();
        }

        // 温暖发亮的欧式圆拱窗、绿色百叶窗扉与带花箱的铁艺小阳台
        for (let wx = v.x + 22; wx < v.x + v.w - 28; wx += 44) {
          for (const wy of [v.y + 34, v.y + 102]) {
            // 两侧百叶窗扉
            ctx.fillStyle = '#345856';
            ctx.fillRect(wx - 6, wy + 8, 6, 32);
            ctx.fillRect(wx + 24, wy + 8, 6, 32);
            // 暖金圆拱玻璃窗与十字窗棂
            ctx.fillStyle = '#ffe196';
            ctx.beginPath();
            ctx.roundRect(wx, wy, 24, 40, [12, 12, 2, 2]);
            ctx.fill();
            ctx.strokeStyle = '#7c5842';
            ctx.lineWidth = 1.4;
            ctx.beginPath();
            ctx.moveTo(wx + 12, wy);
            ctx.lineTo(wx + 12, wy + 40);
            ctx.moveTo(wx, wy + 20);
            ctx.lineTo(wx + 24, wy + 20);
            ctx.stroke();
            // 迷你铸铁阳台栏杆与红粉天竺葵小花点缀
            ctx.strokeStyle = '#241c24';
            ctx.lineWidth = 1.6;
            ctx.strokeRect(wx - 4, wy + 34, 32, 10);
            ctx.fillStyle = '#e8687a';
            ctx.beginPath();
            ctx.arc(wx + 4, wy + 35, 3, 0, TAU);
            ctx.arc(wx + 12, wy + 34, 3.2, 0, TAU);
            ctx.arc(wx + 20, wy + 35, 3, 0, TAU);
            ctx.fill();
          }
        }

        // 底层石砌拱廊、暖光临海咖啡馆与红白条纹遮阳篷
        for (let ax = v.x + 14; ax < v.x + v.w - 32; ax += 48) {
          ctx.fillStyle = '#241a26';
          ctx.beginPath();
          ctx.roundRect(ax, HARBOR_WATER_Y - 68, 34, 68, [17, 17, 0, 0]);
          ctx.fill();
          ctx.fillStyle = 'rgba(255, 212, 134, 0.52)';
          ctx.beginPath();
          ctx.roundRect(ax + 5, HARBOR_WATER_Y - 56, 24, 48, [12, 12, 0, 0]);
          ctx.fill();
          // 条纹遮阳篷
          for (let st = 0; st < 4; st++) {
            ctx.fillStyle = st % 2 === 0 ? '#a8363a' : '#f4e8d4';
            ctx.fillRect(ax - 2 + st * 9.5, HARBOR_WATER_Y - 70, 9.5, 11);
          }
        }
      }

      // (c) 连接小镇与海港的典雅白色威尼斯石拱桥 (Ponte)
      ctx.fillStyle = '#d4c4ae';
      ctx.beginPath();
      ctx.moveTo(548, HARBOR_WATER_Y);
      ctx.quadraticCurveTo(615, HARBOR_WATER_Y - 58, 682, HARBOR_WATER_Y);
      ctx.lineTo(662, HARBOR_WATER_Y);
      ctx.quadraticCurveTo(615, HARBOR_WATER_Y - 34, 568, HARBOR_WATER_Y);
      ctx.closePath();
      ctx.fill();
      // 桥顶两枚温暖桥灯
      for (const bx of [584, 646]) {
        ctx.fillStyle = '#ffe5a3';
        ctx.beginPath();
        ctx.arc(bx, HARBOR_WATER_Y - 34, 4.5, 0, TAU);
        ctx.fill();
      }

      // 3. 右侧博物馆级精细【复古远洋双烟囱蒸汽大船】（三层奶油甲板、细栏杆、救生艇、拉灯双桅杆）
      ctx.save();
      ctx.translate(1510, HARBOR_WATER_Y);

      // 流线深蓝黑铆接船壳与朱红吃水线
      const hullGrad = ctx.createLinearGradient(0, -76, 0, 0);
      hullGrad.addColorStop(0, '#253148');
      hullGrad.addColorStop(0.75, '#151c2d');
      hullGrad.addColorStop(1, '#0d1220');
      ctx.fillStyle = hullGrad;
      ctx.beginPath();
      ctx.moveTo(-305, 0);
      ctx.lineTo(315, 0);
      ctx.lineTo(380, -82);
      ctx.quadraticCurveTo(335, -74, 290, -74);
      ctx.lineTo(-332, -74);
      ctx.closePath();
      ctx.fill();

      // 朱红水线与金色装饰船身腰带
      ctx.fillStyle = '#a83830';
      ctx.fillRect(-305, -14, 622, 14);
      ctx.fillStyle = '#e5be68';
      ctx.fillRect(-322, -66, 678, 3.5);

      // 船体一排发光铜边圆舷窗
      for (let p = -10; p <= 10; p++) {
        ctx.fillStyle = '#ffe69e';
        ctx.beginPath();
        ctx.arc(p * 26, -42, 4.5, 0, TAU);
        ctx.fill();
      }

      // 三层奶油白豪华客舱甲板、暖光木质游步廊与细密栏杆
      const decks = [
        { x: -245, y: -120, w: 490, h: 46, wins: 13 },
        { x: -195, y: -158, w: 390, h: 38, wins: 10 },
        { x: -135, y: -188, w: 265, h: 30, wins: 7 },
      ];
      for (const d of decks) {
        ctx.fillStyle = '#f2e8d6';
        ctx.fillRect(d.x, d.y, d.w, d.h);
        // 暖光客舱方窗与甲板游廊柔光
        ctx.fillStyle = '#ffdf8c';
        const step = (d.w - 36) / d.wins;
        for (let i = 0; i < d.wins; i++) {
          ctx.fillRect(d.x + 18 + i * step, d.y + 11, step * 0.56, d.h * 0.44);
        }
        // 顶缘木质扶手栏杆
        ctx.fillStyle = '#9c6842';
        ctx.fillRect(d.x - 4, d.y - 3, d.w + 8, 4);
      }

      // 甲板两侧整齐悬吊的白色救生艇列
      for (let lb = -165; lb <= 155; lb += 64) {
        ctx.fillStyle = '#faf6ee';
        ctx.strokeStyle = '#9e8c7a';
        ctx.lineWidth = 1.2;
        ctx.beginPath();
        ctx.ellipse(lb, -124, 18, 6.5, 0, 0, TAU);
        ctx.fill();
        ctx.stroke();
      }

      // 标志性双座微微后倾的朱红黑顶鎏金箍大烟囱
      for (const fx of [-62, 42]) {
        ctx.save();
        ctx.translate(fx, -188);
        ctx.rotate(-0.08);
        const fGrad = ctx.createLinearGradient(-22, 0, 22, 0);
        fGrad.addColorStop(0, '#962e26');
        fGrad.addColorStop(0.45, '#d4483c');
        fGrad.addColorStop(1, '#7c241f');
        ctx.fillStyle = fGrad;
        ctx.fillRect(-22, -88, 44, 88);
        ctx.fillStyle = '#1b202c';
        ctx.fillRect(-22, -108, 44, 22);
        ctx.fillStyle = '#f2cc6e';
        ctx.fillRect(-22, -86, 44, 5);
        ctx.restore();
      }

      // 船首与船尾双桅杆 + 满船闪烁暖金节庆灯绳
      ctx.strokeStyle = '#d4c6b2';
      ctx.lineWidth = 3.5;
      ctx.beginPath();
      ctx.moveTo(-215, -120);
      ctx.lineTo(-228, -285);
      ctx.moveTo(195, -120);
      ctx.lineTo(208, -280);
      ctx.stroke();

      ctx.strokeStyle = 'rgba(255, 228, 152, 0.55)';
      ctx.lineWidth = 1.4;
      ctx.beginPath();
      ctx.moveTo(-328, -74);
      ctx.lineTo(-228, -282);
      ctx.lineTo(208, -278);
      ctx.lineTo(372, -82);
      ctx.stroke();
      // 灯绳上的金色小灯泡
      const rigPts = [
        [-305, -120], [-280, -172], [-254, -226], [-160, -280], [-85, -280],
        [-10, -279], [65, -279], [140, -278], [248, -225], [292, -172], [336, -122],
      ];
      for (const [rx, ry] of rigPts) {
        ctx.fillStyle = '#fff3c4';
        ctx.beginPath();
        ctx.arc(rx, ry, 2.8, 0, TAU);
        ctx.fill();
      }
      ctx.restore();

      // 4. 地中海海湾静谧镜面水面与多彩灯火长波纹倒影
      const lagoon = ctx.createLinearGradient(0, HARBOR_WATER_Y, 0, 825);
      lagoon.addColorStop(0.0, '#182648');
      lagoon.addColorStop(0.55, '#111b36');
      lagoon.addColorStop(1.0, '#0a1124');
      ctx.fillStyle = lagoon;
      ctx.fillRect(0, HARBOR_WATER_Y, 1920, 154);

      // 小镇与蒸汽船映射在水面的暖金红橙流光条纹
      for (let r = 0; r < 68; r++) {
        const rx = 40 + rng() * 1840;
        const ry = HARBOR_WATER_Y + 6 + rng() * 134;
        const rw = 16 + rng() * 52;
        ctx.fillStyle = r % 4 === 0
          ? 'rgba(255, 148, 96, 0.34)'
          : r % 3 === 0
            ? 'rgba(134, 214, 255, 0.22)'
            : 'rgba(255, 224, 148, 0.30)';
        ctx.fillRect(rx, ry, rw, 2.6);
      }

      // 5. 前景南欧扇形拼花石板海港广场、雕花石栏杆、繁花陶瓮花盆与双侧古典铸铁双球路灯
      const piazza = ctx.createLinearGradient(0, 822, 0, 1080);
      piazza.addColorStop(0.0, '#463a4c');
      piazza.addColorStop(0.45, '#342b3c');
      piazza.addColorStop(1.0, '#211b28');
      ctx.fillStyle = piazza;
      ctx.fillRect(0, 822, 1920, 258);

      // 欧式经典石板砖透视铺装线与柔和暖黄灯影反射
      ctx.strokeStyle = 'rgba(224, 198, 178, 0.12)';
      ctx.lineWidth = 1.6;
      for (let py = 842; py < 1080; py += 26) {
        ctx.beginPath();
        ctx.moveTo(0, py);
        ctx.lineTo(1920, py);
        ctx.stroke();
      }
      for (let i = -9; i <= 9; i++) {
        ctx.beginPath();
        ctx.moveTo(960 + i * 98, 822);
        ctx.lineTo(960 + i * 165, 1080);
        ctx.stroke();
      }

      // 灯笼光沿湿石砖的缝隙伸向镜头。
      for(const x of [92,580,1336,1820]){
        ctx.save();ctx.translate(x,912);ctx.scale(.58,1.5);
        const sheen=ctx.createRadialGradient(0,0,0,0,0,182);
        sheen.addColorStop(0,'rgba(252,155,92,.27)');
        sheen.addColorStop(1,'rgba(252,155,92,0)');
        ctx.fillStyle=sheen;ctx.fillRect(-184,-59,368,206);ctx.restore();
      }
      // 文艺复兴雕花石栏杆（带宝瓶状石栏柱与宽厚压顶石）
      ctx.fillStyle = '#5c4e62';
      ctx.fillRect(0, 816, 1920, 14);
      ctx.fillStyle = '#6f5f74';
      ctx.fillRect(0, 774, 1920, 9);
      for (let b = 0; b < 36; b++) {
        const bx = 24 + b * 54;
        ctx.fillStyle = '#584a5e';
        ctx.fillRect(bx - 5, 783, 10, 34);
        ctx.beginPath();
        ctx.ellipse(bx, 800, 8, 10, 0, 0, TAU);
        ctx.fill();
      }

      // 栏杆石墩与繁花垂蔓的大理石花盆 (Mediterranean Urns)
      for (const ux of [215, 620, 1300, 1705]) {
        ctx.fillStyle = '#68596e';
        ctx.fillRect(ux - 22, 766, 44, 62);
        ctx.fillStyle = '#8b6f72';
        ctx.beginPath();
        ctx.moveTo(ux - 18, 766);
        ctx.lineTo(ux - 24, 738);
        ctx.lineTo(ux + 24, 738);
        ctx.lineTo(ux + 18, 766);
        ctx.closePath();
        ctx.fill();
        // 盎然绿叶与暖粉/金黄小花团簇
        ctx.fillStyle = '#386b4d';
        for (const [ox, oy, r] of [[-16, 734, 12], [0, 728, 15], [16, 734, 12], [-20, 744, 9], [20, 744, 9]]) {
          ctx.beginPath();
          ctx.arc(ux + ox, oy, r, 0, TAU);
          ctx.fill();
        }
        for (const [ox, oy, col] of [[-12, 730, '#ff8aa8'], [0, 722, '#ffe082'], [11, 728, '#ff98b4'], [-4, 736, '#ffd27a']]) {
          ctx.fillStyle = col;
          ctx.beginPath();
          ctx.arc(ux + ox, oy, 4.5, 0, TAU);
          ctx.fill();
        }
      }

      // 广场左右两盏华美复古威尼斯双球铸铁路灯
      for (const lx of [102, 1818]) {
        ctx.fillStyle = '#1b1824';
        ctx.fillRect(lx - 6, 560, 12, 278);
        ctx.strokeStyle = '#1b1824';
        ctx.lineWidth = 4.5;
        ctx.beginPath();
        ctx.moveTo(lx, 595);
        ctx.quadraticCurveTo(lx - 26, 580, lx - 34, 558);
        ctx.moveTo(lx, 595);
        ctx.quadraticCurveTo(lx + 26, 580, lx + 34, 558);
        ctx.stroke();
        for (const gx of [lx - 34, lx + 34]) {
          const glow = ctx.createRadialGradient(gx, 548, 2, gx, 548, 56);
          glow.addColorStop(0, '#fffbe6');
          glow.addColorStop(0.35, 'rgba(255, 214, 134, 0.72)');
          glow.addColorStop(1, 'rgba(255, 180, 88, 0)');
          ctx.fillStyle = glow;
          ctx.beginPath();
          ctx.arc(gx, 548, 56, 0, TAU);
          ctx.fill();
          ctx.fillStyle = '#fff9df';
          ctx.beginPath();
          ctx.arc(gx, 548, 10, 0, TAU);
          ctx.fill();
        }
      }
    },
  });

  return { harborStorybookBg };
}

/** 火山口与蒸汽大船烟囱徐徐升起的柔光暖雾（动态生命力） */
function drawHarborSteamPlumes(ctx, t) {
  ctx.save();
  // 火山口温暖绯红蒸汽团
  for (let i = 0; i < 6; i++) {
    const u = ((t * 0.22 + i / 6) % 1);
    const px = 885 + Math.sin(u * 4 + i) * 28 + u * 35;
    const py = 232 - u * 135;
    const r = 24 + u * 54;
    const g = ctx.createRadialGradient(px, py, 2, px, py, r);
    g.addColorStop(0, `rgba(255, 198, 148, ${(1 - u) * 0.26})`);
    g.addColorStop(1, 'rgba(255, 148, 108, 0)');
    ctx.fillStyle = g;
    ctx.beginPath();
    ctx.arc(px, py, r, 0, TAU);
    ctx.fill();
  }
  // 远洋蒸汽大船双烟囱缕缕白烟
  for (const fx of [1448, 1552]) {
    for (let j = 0; j < 4; j++) {
      const u = ((t * 0.34 + j / 4) % 1);
      const sx = fx + u * 48 + Math.sin(t + j) * 6;
      const sy = HARBOR_WATER_Y - 298 - u * 64;
      const sr = 10 + u * 22;
      ctx.fillStyle = `rgba(236, 240, 250, ${(1 - u) * 0.16})`;
      ctx.beginPath();
      ctx.arc(sx, sy, sr, 0, TAU);
      ctx.fill();
    }
  }
  ctx.restore();
}

/** 顶部横跨画幅的暖黄港口节日串灯（构成温暖童话拱顶视窗） */
function drawHarborFestoonLights(ctx, t) {
  ctx.save();
  const strands = [
    { y0: 64, sag: 128, count: 16 },
    { y0: 104, sag: 168, count: 20 },
  ];

  for (const st of strands) {
    ctx.strokeStyle = 'rgba(255, 224, 168, 0.38)';
    ctx.lineWidth = 1.8;
    ctx.beginPath();
    ctx.moveTo(0, st.y0);
    ctx.quadraticCurveTo(480, st.y0 + st.sag, 960, st.y0 + 18);
    ctx.quadraticCurveTo(1440, st.y0 + st.sag, 1920, st.y0);
    ctx.stroke();

    for (let i = 0; i <= st.count; i++) {
      const u = i / st.count;
      const lx = u * 1920;
      const localU = u < 0.5 ? u * 2 : (u - 0.5) * 2;
      const curveY = 4 * localU * (1 - localU) * (st.sag * 0.52);
      const ly = st.y0 + curveY + (1 - Math.abs(u - 0.5) * 2) * 18;
      const pulse = 0.84 + 0.16 * Math.sin(t * 3.6 + i * 0.9);

      const g = ctx.createRadialGradient(lx, ly, 1, lx, ly, 20 * pulse);
      g.addColorStop(0, '#fffdf0');
      g.addColorStop(0.38, 'rgba(255, 214, 132, 0.88)');
      g.addColorStop(1, 'rgba(255, 182, 88, 0)');
      ctx.fillStyle = g;
      ctx.beginPath();
      ctx.arc(lx, ly, 20 * pulse, 0, TAU);
      ctx.fill();
    }
  }
  ctx.restore();
}

/** 海港开阔湖面华丽彩色音乐灯光喷泉群（严格落于中央开阔海湾区 640..1120，绝不穿透右侧蒸汽大船船体） */
function drawLagoonLightFountains(ctx, localBar, t) {
  const active = smoothstep(0.85, 1.32, localBar) * (1 - smoothstep(3.15, 3.68, localBar));
  if (active <= 0.01) return;

  ctx.save();
  ctx.globalCompositeOperation = 'screen';
  const colors = ['#74e4ff', '#ffd985', '#ff9ac8', '#8cf5da', '#ffd985'];
  for (let f = 0; f < 5; f++) {
    const fx = 690 + f * 102;
    const isCenter = f === 2;
    const h = ((isCenter ? 156 : 104) + Math.sin(t * 4.8 + f * 1.15) * 24) * active;
    const spread = (f - 2) * 16;

    // 主喷泉彩光水柱
    const grad = ctx.createLinearGradient(fx, HARBOR_WATER_Y + 14, fx + spread, HARBOR_WATER_Y - h);
    grad.addColorStop(0, colors[f]);
    grad.addColorStop(0.7, colors[f]);
    grad.addColorStop(1, 'rgba(255, 255, 255, 0)');
    ctx.strokeStyle = grad;
    ctx.lineWidth = isCenter ? 10 : 7.5;
    ctx.lineCap = 'round';
    ctx.beginPath();
    ctx.moveTo(fx, HARBOR_WATER_Y + 10);
    ctx.quadraticCurveTo(fx + spread * 0.45, HARBOR_WATER_Y - h * 0.62, fx + spread, HARBOR_WATER_Y - h);
    ctx.stroke();

    // 喷泉水面根部涟漪彩晕 + 顶端水花雾
    const baseGlow = ctx.createRadialGradient(fx, HARBOR_WATER_Y + 12, 2, fx, HARBOR_WATER_Y + 12, 32);
    baseGlow.addColorStop(0, colors[f]);
    baseGlow.addColorStop(1, 'rgba(255, 255, 255, 0)');
    ctx.fillStyle = baseGlow;
    ctx.beginPath();
    ctx.ellipse(fx, HARBOR_WATER_Y + 12, 32, 9, 0, 0, TAU);
    ctx.fill();

    const mist = ctx.createRadialGradient(fx + spread, HARBOR_WATER_Y - h * 0.88, 2, fx + spread, HARBOR_WATER_Y - h * 0.88, 30);
    mist.addColorStop(0, `rgba(255, 250, 236, ${0.42 * active})`);
    mist.addColorStop(1, 'rgba(255, 255, 255, 0)');
    ctx.fillStyle = mist;
    ctx.beginPath();
    ctx.arc(fx + spread, HARBOR_WATER_Y - h * 0.88, 30, 0, TAU);
    ctx.fill();
  }
  ctx.restore();
}

export function renderAt(ctx, clock, layers, sub) {
  const { localBar, spanBars, t } = clock;
  ctx.drawImage(layers.harborStorybookBg, 0, 0);

  ctx.save();
  const wakes=createRng(4651);
  for(const [cx,c] of [[115,'#ffca88'],[318,'#ff8965'],[480,'#ffc48b'],[1060,'#f0b9db'],[1390,'#ffca7f'],[1560,'#ffebb4'],[1725,'#ed8676']]){
    ctx.fillStyle=c;
    for(let i=0;i<56;i++){
      const u=wakes(), phi=t*2.1+u*16+2.51*i;
      ctx.globalAlpha=(.21+.18*Math.cos(phi))*(1-u*.55);
      ctx.fillRect(cx+14*Math.cos(phi)+(wakes()-.5)*180,681+89*u,6+wakes()*24,2.5);
    }
  }
  ctx.restore();
  drawHarborSteamPlumes(ctx, t);
  drawLagoonLightFountains(ctx, localBar, t);

  // Bar 16–18 火山与蒸汽船上方绽放璀璨梦幻童话烟火
  if (localBar >= 0.9) {
    drawFireworkBurst(ctx, (localBar - 0.9) * 1.85, {
      cx: 1215,
      cy: 215,
      radius: 196,
      rays: 52,
      primary: '#ffe696',
      secondary: '#ff9ec8',
      coreColor: '#fff9e4',
      willow: true,
      mirrorY: HARBOR_WATER_Y,
      mirrorMaxY: 816,
      seed: 411,
    });
    drawFireworkBurst(ctx, (localBar - 1.55) * 1.85, {
      cx: 605,
      cy: 242,
      radius: 175,
      rays: 48,
      primary: '#86e8ff',
      secondary: '#ffe29e',
      coreColor: '#ffffff',
      mirrorY: HARBOR_WATER_Y,
      mirrorMaxY: 816,
      seed: 412,
    });
  }

  // 漂浮于海港夜空中的童话星光粒子
  drawFloatingStardust(ctx, t, {
    count: 76,
    palette: ['#fff6d6', '#ffd28e', '#bceaff', '#ffc4dc'],
    alpha: 0.82,
    seed: 1519,
  });

  drawHarborFestoonLights(ctx, t);

  // 两人头戴原创小星月装饰发箍在港口石板广场漫步 -> 欢笑跳跃（拉宽间距确保举手不遮挡对方笑脸）
  const isCheering = localBar >= 1.05 && localBar < 3.12;
  drawCouple(ctx, {
    x: lerp(805, 1055, localBar / spanBars),
    y: 946,
    scale: 1.08,
    spacing: isCheering ? 104 : 82,
    season: 'midsummer',
    interaction: isCheering ? 'cheer_together' : 'walk_together',
    latiaoProp: 'cute_headband',
    shiwuProp: 'cute_headband',
    wind: 0.35,
    t,
  });

  // Bar 18–19：港口暖黄串灯虚化融解为八広黄昏站台的柔和暖橘光晕
  const sunsetMelt = smoothstep(3.12, 3.99, localBar);
  if (sunsetMelt > 0.01) {
    const duskWash = ctx.createRadialGradient(960, 420, 80, 960, 540, 1100);
    duskWash.addColorStop(0, `rgba(255, 214, 142, ${sunsetMelt * 0.65})`);
    duskWash.addColorStop(1, `rgba(232, 136, 78, ${sunsetMelt * 0.55})`);
    ctx.fillStyle = duskWash;
    ctx.fillRect(0, 0, 1920, 1080);
  }


}
