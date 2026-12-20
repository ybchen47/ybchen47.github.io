/**
 * 【全片画质精修】第 03 幕：隅田川花火大会 · 桥上漫步双塔同框 (`src/scenes/scene03_sumida.js`)
 * Bar 11–15 (8.0s, 2024.08)
 *
 * 重点核查地标与视觉呈现：
 * - **双塔同框**：左侧暖橙红 12 层红白交叉钢骨桁架【东京铁塔】
 *   + 右侧冷白淡青 18 层菱形晶格【东京晴空塔】，0 浮空文字标签；
 * - **隅田川跨河大桥漫步构图**：前景为离屏预烘焙的经典朱红钢拱跨河大桥人行步道、透空铸铁栏杆与复古暖光桥灯，
 *   透过镂空栏杆可清晰望见粼粼隅田川水波、游弋的障子暖窗【屋形船】与上游远景桥影；
 * - **边走边看花火**：十五与辣条并肩沿着桥面人行步道从左向右悠然漫步，微微抬头仰望双塔之间接连绽放的和风花火，
 *   衣摆与发丝随江风轻扬，被烟花暖辉温柔照亮；Bar 14–15 落英在河面汇聚为发光星海航道驶向海湾乐园。
 */

import { TAU, WIDTH, HEIGHT, lerp, smoothstep, createRng } from '../beat/timeline.js';
import { bakeAtelierLayer } from '../kit/atelier.js';
import { bake2DLayer } from '../kit/cache.js';
import { drawSkytree, drawTokyoTower } from '../kit/landmarks.js';
import { drawFireworkBurst, drawFloatingStardust } from '../kit/particles.js';
import { drawCouple } from '../rig/couple.js';

const RIVER_Y = 668;
const DECK_CURB_Y = 858;
const RAIL_TOP_Y = 758;
const TOWER_LEFT_X = 468;
const SKYTREE_RIGHT_X = 1445;

export function initScene() {
  // 1. 远景与河面层（星夜天空、浅草/墨田天际线、双塔同框、上游远桥、隅田川镜面河水与静态倒影）
  const sumidaNightBg = bakeAtelierLayer({
    seed: 20240803,
    paper: {
      baseColor: '#070e22',
      tintColor: '#19264a',
      mode: 'xuan',
      grainStrength: 0.62,
      vignette: 0.28,
    },
    under2D: (ctx) => {
      // 深靛星夜 -> 地平线都市琥珀微紫夜霭渐变
      const sky = ctx.createLinearGradient(0, 0, 0, RIVER_Y);
      sky.addColorStop(0.0, '#060c1d');
      sky.addColorStop(0.45, '#0d1936');
      sky.addColorStop(0.82, '#1b284c');
      sky.addColorStop(1.0, '#2c2f54');
      ctx.fillStyle = sky;
      ctx.fillRect(0, 0, WIDTH, RIVER_Y);
    },
    over2D: (ctx) => {
      const rng = createRng(11152024);

      // 1. 夏夜微亮散星与柔和弥散夜云
      for (let s = 0; s < 82; s++) {
        const sx = rng() * WIDTH;
        const sy = rng() * 430;
        const sr = 0.9 + rng() * 1.6;
        ctx.fillStyle = `rgba(235, 245, 255, ${0.22 + rng() * 0.52})`;
        ctx.beginPath();
        ctx.arc(sx, sy, sr, 0, TAU);
        ctx.fill();
      }
      for (const [cx, cy, rx, ry] of [
        [290, 185, 280, 70], [950, 138, 340, 80], [1630, 200, 290, 72],
      ]) {
        ctx.save();
        ctx.translate(cx, cy);
        ctx.scale(1, ry / rx);
        const cl = ctx.createRadialGradient(0, 0, 10, 0, 0, rx);
        cl.addColorStop(0, 'rgba(54, 76, 126, 0.24)');
        cl.addColorStop(0.55, 'rgba(34, 50, 92, 0.1)');
        cl.addColorStop(1, 'rgba(18, 28, 56, 0)');
        ctx.fillStyle = cl;
        ctx.beginPath();
        ctx.arc(0, 0, rx, 0, TAU);
        ctx.fill();
        ctx.restore();
      }

      // 远景薄雾高楼轮廓
      const haze = createRng(331);
      for (let x = -30; x < 1930; x += 27) {
        const h = 95 + haze() * 155;
        ctx.fillStyle = haze() > 0.5 ? '#1a294b' : '#202f52';
        ctx.fillRect(x, RIVER_Y - h, 42, h);
        for (let y = RIVER_Y - h + 7; y < RIVER_Y - 70; y += 13) {
          ctx.fillStyle = haze() > 0.7 ? '#635461' : '#384765';
          ctx.fillRect(x + 4, y, 8 + 12 * haze(), 4);
        }
      }

      // 2. 隅田川对岸浅草/墨田层叠城市夜景天际线（近岸住宅亮窗群 + 高楼航标红灯）
      for (let i = 0; i < 38; i++) {
        const bx = i * 52 - 12;
        const bw = 42 + ((i * 19) % 34);
        const bh = 48 + ((i * 53) % 122);
        const by = RIVER_Y - bh;
        ctx.fillStyle = i % 3 === 0 ? '#0c152b' : '#111c37';
        ctx.fillRect(bx, by, bw, bh);

        for (let wy = by + 10; wy < RIVER_Y - 12; wy += 13) {
          for (let wx = bx + 6; wx < bx + bw - 8; wx += 11) {
            if (rng() > 0.54) {
              ctx.fillStyle = rng() > 0.25 ? 'rgba(255, 216, 146, 0.36)' : 'rgba(148, 216, 255, 0.28)';
              ctx.fillRect(wx, wy, 5.5, 4);
            }
          }
        }
        if (bh > 130) {
          ctx.fillStyle = '#ff4b4b';
          ctx.beginPath();
          ctx.arc(bx + bw * 0.5, by - 3, 2, 0, TAU);
          ctx.fill();
        }
      }

      // 3. 【核心核查双塔同框】东京铁塔（左·暖橙红）+ 东京晴空塔（右·冷白淡蓝），0 浮空标签
      drawTokyoTower(ctx, TOWER_LEFT_X, RIVER_Y, 348, true);
      drawSkytree(ctx, SKYTREE_RIGHT_X, RIVER_Y, 482, true);

      // 4. 远景上游跨河拱桥剪影与沿桥暖灯（与前景人物漫步的大桥形成远近双桥纵深层次）
      const farBridgeY = RIVER_Y - 3;
      const archCount = 4;
      const archSpan = 185;
      const bridgeStart = 590;
      for (let a = 0; a < archCount; a++) {
        const ax = bridgeStart + a * archSpan;
        const midX = ax + archSpan / 2;
        const r = archSpan * 0.5;
        ctx.strokeStyle = 'rgba(186, 62, 54, 0.78)';
        ctx.lineWidth = 3.8;
        ctx.beginPath();
        ctx.arc(midX, farBridgeY + 13, r, Math.PI * 1.12, Math.PI * 1.88);
        ctx.stroke();

        ctx.strokeStyle = 'rgba(218, 92, 78, 0.38)';
        ctx.lineWidth = 1.1;
        for (let k = -3; k <= 3; k++) {
          const sx = midX + k * 20;
          const dx = sx - midX;
          const topY = farBridgeY + 13 - Math.sqrt(Math.max(1, r * r - dx * dx));
          ctx.beginPath();
          ctx.moveTo(sx, topY);
          ctx.lineTo(sx, farBridgeY);
          ctx.stroke();
        }
      }
      ctx.fillStyle = '#1e192c';
      ctx.fillRect(0, farBridgeY - 4, WIDTH, 9);
      ctx.fillStyle = '#92322d';
      ctx.fillRect(bridgeStart - 16, farBridgeY - 6, archCount * archSpan + 32, 3);
      for (let p = 0; p <= archCount; p++) {
        ctx.fillStyle = '#151c2e';
        ctx.fillRect(bridgeStart + p * archSpan - 6, farBridgeY + 3, 12, 14);
      }
      for (let lx = 86; lx < 1860; lx += 82) {
        const lamp = ctx.createRadialGradient(lx, farBridgeY - 9, 1, lx, farBridgeY - 9, 13);
        lamp.addColorStop(0, '#fff7d6');
        lamp.addColorStop(0.45, 'rgba(255, 196, 112, 0.48)');
        lamp.addColorStop(1, 'rgba(255, 170, 80, 0)');
        ctx.fillStyle = lamp;
        ctx.beginPath();
        ctx.arc(lx, farBridgeY - 9, 13, 0, TAU);
        ctx.fill();
      }

      // 5. 隅田川宽阔墨靛镜面河水（延展至前景大桥桥面下方，透过镂空栏杆可见完整倒影）
      const waterGrad = ctx.createLinearGradient(0, RIVER_Y, 0, DECK_CURB_Y + 20);
      waterGrad.addColorStop(0.0, '#132245');
      waterGrad.addColorStop(0.5, '#0b1630');
      waterGrad.addColorStop(1.0, '#070e20');
      ctx.fillStyle = waterGrad;
      ctx.fillRect(0, RIVER_Y, WIDTH, HEIGHT - RIVER_Y);

      // 沿河桥灯细碎水平水波金光
      for (let lx = 86; lx < 1860; lx += 82) {
        for (let r = 0; r < 6; r++) {
          ctx.fillStyle = `rgba(255, 198, 118, ${0.24 - r * 0.032})`;
          ctx.fillRect(lx - 8 - r * 2, RIVER_Y + 6 + r * 7, 16 + r * 4, 2);
        }
      }

      // 双塔绚烂倒影波纹柱（左暖橙红 + 右冰蓝青）
      const paintTowerReflection = (cx, c1, c2, depth) => {
        for (let r = 0; r < 28; r++) {
          const u = r / 28;
          const ry = RIVER_Y + 6 + u * depth;
          const rw = 24 + u * 58 + ((r * 19) % 16);
          ctx.fillStyle = r % 3 === 0 ? c2 : c1;
          ctx.globalAlpha = 0.4 * (1 - u * 0.8);
          ctx.beginPath();
          ctx.roundRect(cx - rw / 2 + Math.sin(r * 1.4) * 4, ry, rw, 3.4, 1.7);
          ctx.fill();
        }
        ctx.globalAlpha = 1;
      };
      paintTowerReflection(TOWER_LEFT_X, '#ff7338', '#ffe0a0', 184);
      paintTowerReflection(SKYTREE_RIGHT_X, '#72d2ff', '#eaf8ff', 188);
    },
  });

  // 2. 离屏预烘焙前景【隅田川跨河大桥】透空结构与人行步道（栏杆间隙透明，让水波、屋形船与烟花倒影自然穿透）
  const bridgeForeground = bake2DLayer(WIDTH, HEIGHT, (ctx) => {
    // 2A. 左右两端经典东京隅田川朱红钢拱桁架（仅作边缘构图框景，中央 76% 视野全开无遮挡双塔与花火）
    const drawSideSteelArch = (side) => {
      ctx.save();
      if (side > 0) {
        ctx.translate(WIDTH, 0);
        ctx.scale(-1, 1);
      }

      // 主朱红钢拱肋（从左桥墩起拱斜掠向画面左上角）
      const archGrad = ctx.createLinearGradient(0, 860, 260, -20);
      archGrad.addColorStop(0, '#5a1d24');
      archGrad.addColorStop(0.45, '#9d3232');
      archGrad.addColorStop(1, '#c64b42');

      ctx.strokeStyle = archGrad;
      ctx.lineWidth = 26;
      ctx.lineCap = 'butt';
      ctx.beginPath();
      ctx.moveTo(-18, 862);
      ctx.quadraticCurveTo(85, 365, 252, -24);
      ctx.stroke();

      // 拱肋内侧暗红翼缘与金属高光棱线
      ctx.strokeStyle = '#36131c';
      ctx.lineWidth = 5;
      ctx.beginPath();
      ctx.moveTo(-4, 862);
      ctx.quadraticCurveTo(98, 368, 265, -24);
      ctx.stroke();

      ctx.strokeStyle = 'rgba(255, 186, 152, 0.34)';
      ctx.lineWidth = 2.4;
      ctx.beginPath();
      ctx.moveTo(-28, 862);
      ctx.quadraticCurveTo(74, 362, 241, -24);
      ctx.stroke();

      // 二级伴随钢肋与铆接斜撑桁架（真实东京钢铁拱桥结构质感）
      ctx.strokeStyle = '#6f2429';
      ctx.lineWidth = 10;
      ctx.beginPath();
      ctx.moveTo(42, 862);
      ctx.quadraticCurveTo(132, 415, 298, -24);
      ctx.stroke();

      ctx.strokeStyle = '#862b30';
      ctx.lineWidth = 4.2;
      const struts = [
        [24, 650, 78, 610],
        [48, 520, 108, 470],
        [82, 385, 146, 332],
        [124, 245, 192, 192],
        [174, 110, 242, 58],
      ];
      for (const [x1, y1, x2, y2] of struts) {
        ctx.beginPath();
        ctx.moveTo(x1, y1);
        ctx.lineTo(x2, y2);
        ctx.stroke();
        ctx.beginPath();
        ctx.moveTo(x1 + 2, y1 - 52);
        ctx.lineTo(x2 - 4, y2 + 46);
        ctx.stroke();
      }

      // 垂直钢拉索（将高空主拱锚定至桥面边缘梁）
      ctx.strokeStyle = '#53212c';
      ctx.lineWidth = 5.5;
      ctx.beginPath();
      ctx.moveTo(136, 285);
      ctx.lineTo(136, DECK_CURB_Y);
      ctx.stroke();
      ctx.strokeStyle = 'rgba(255, 196, 160, 0.28)';
      ctx.lineWidth = 1.6;
      ctx.beginPath();
      ctx.moveTo(133.5, 285);
      ctx.lineTo(133.5, DECK_CURB_Y);
      ctx.stroke();

      ctx.restore();
    };
    drawSideSteelArch(-1);
    drawSideSteelArch(1);

    // 2B. 透空铸铁栏杆与复古装饰檐带（y = 758..850，中间 90% 镂空可清晰透见河水与游船）
    // 细密竖向铁艺栏杆柱
    for (let bx = 18; bx < WIDTH; bx += 32) {
      ctx.fillStyle = '#1b2235';
      ctx.fillRect(bx - 2, RAIL_TOP_Y + 24, 4, DECK_CURB_Y - (RAIL_TOP_Y + 24));
      ctx.fillStyle = 'rgba(255, 210, 162, 0.2)';
      ctx.fillRect(bx - 2, RAIL_TOP_Y + 24, 1.2, DECK_CURB_Y - (RAIL_TOP_Y + 24));
    }

    // 上部镂空昭和几何圆环装饰带（y = 766..782）
    ctx.strokeStyle = '#252d44';
    ctx.lineWidth = 2.4;
    for (let cx = 34; cx < WIDTH; cx += 32) {
      ctx.beginPath();
      ctx.arc(cx, RAIL_TOP_Y + 15, 6.2, 0, TAU);
      ctx.stroke();
    }
    ctx.fillStyle = '#232a40';
    ctx.fillRect(0, RAIL_TOP_Y + 22, WIDTH, 4.5);

    // 朱红镶边宽扶手栏顶（受烟花与桥灯微微映亮的质感）
    const railGrad = ctx.createLinearGradient(0, RAIL_TOP_Y - 2, 0, RAIL_TOP_Y + 10);
    railGrad.addColorStop(0, '#c25249');
    railGrad.addColorStop(0.45, '#892d31');
    railGrad.addColorStop(1, '#261c2d');
    ctx.fillStyle = railGrad;
    ctx.fillRect(0, RAIL_TOP_Y - 2, WIDTH, 11);
    ctx.fillStyle = 'rgba(255, 224, 184, 0.34)';
    ctx.fillRect(0, RAIL_TOP_Y - 2, WIDTH, 2);

    // 栏杆底座花岗岩矮墩梁
    ctx.fillStyle = '#262d42';
    ctx.fillRect(0, DECK_CURB_Y - 16, WIDTH, 18);
    ctx.fillStyle = '#535773';
    ctx.fillRect(0, DECK_CURB_Y - 16, WIDTH, 3);

    // 2C. 四座桥面雕塑石墩（左右成对，中间 x = 560..1360 留出宽阔无遮挡观景跨度）
    const pierXs = [188, 558, 1362, 1732];
    for (const px of pierXs) {
      const isLampPier = px === 188 || px === 1732;
      const pw = isLampPier ? 42 : 30;
      const topY = isLampPier ? RAIL_TOP_Y - 14 : RAIL_TOP_Y - 8;
      const pg = ctx.createLinearGradient(px - pw / 2, topY, px + pw / 2, DECK_CURB_Y);
      pg.addColorStop(0, '#4d526b');
      pg.addColorStop(0.5, '#343950');
      pg.addColorStop(1, '#1c2033');
      ctx.fillStyle = pg;
      ctx.beginPath();
      ctx.roundRect(px - pw / 2, topY, pw, DECK_CURB_Y - topY + 4, 4);
      ctx.fill();
      ctx.strokeStyle = 'rgba(255, 218, 176, 0.22)';
      ctx.lineWidth = 1.5;
      ctx.strokeRect(px - pw / 2 + 1, topY + 1, pw - 2, DECK_CURB_Y - topY + 2);

      // 石墩顶盖装饰檐
      ctx.fillStyle = '#6c687e';
      ctx.fillRect(px - pw / 2 - 4, topY - 4, pw + 8, 6);

      // 左右外侧大石墩立起东京经典复古磨砂圆球桥灯
      if (isLampPier) {
        const lampY = 638;
        ctx.fillStyle = '#1b2234';
        ctx.fillRect(px - 6, lampY + 14, 12, topY - lampY - 14);
        ctx.fillStyle = '#333b52';
        ctx.fillRect(px - 10, topY - 18, 20, 14);
        ctx.fillRect(px - 12, lampY + 12, 24, 6);

        // 暖金圆球灯罩与柔和光晕
        const halo = ctx.createRadialGradient(px, lampY, 6, px, lampY, 108);
        halo.addColorStop(0, 'rgba(255, 250, 224, 0.96)');
        halo.addColorStop(0.24, 'rgba(255, 214, 134, 0.62)');
        halo.addColorStop(0.62, 'rgba(255, 174, 92, 0.18)');
        halo.addColorStop(1, 'rgba(255, 160, 80, 0)');
        ctx.fillStyle = halo;
        ctx.beginPath();
        ctx.arc(px, lampY, 108, 0, TAU);
        ctx.fill();

        ctx.fillStyle = '#fff9e6';
        ctx.beginPath();
        ctx.arc(px, lampY, 15, 0, TAU);
        ctx.fill();
        ctx.strokeStyle = 'rgba(130, 86, 52, 0.45)';
        ctx.lineWidth = 1.4;
        ctx.stroke();
      }
    }

    // 2D. 桥面宽阔人行石板步道（y = 858..1080，浅紫暖灰受光石砖，衬托双人漫步步伐与投影）
    const deckGrad = ctx.createLinearGradient(0, DECK_CURB_Y, 0, HEIGHT);
    deckGrad.addColorStop(0.0, '#6a627b');
    deckGrad.addColorStop(0.16, '#56506b');
    deckGrad.addColorStop(0.58, '#3f3d57');
    deckGrad.addColorStop(1.0, '#22253a');
    ctx.fillStyle = deckGrad;
    ctx.fillRect(0, DECK_CURB_Y, WIDTH, HEIGHT - DECK_CURB_Y);

    // 步道靠栏路缘石条与淡金微光边线
    ctx.fillStyle = '#8b7d8e';
    ctx.fillRect(0, DECK_CURB_Y, WIDTH, 6);
    ctx.fillStyle = 'rgba(255, 216, 168, 0.32)';
    ctx.fillRect(0, DECK_CURB_Y, WIDTH, 2);
    ctx.fillStyle = 'rgba(26, 24, 44, 0.44)';
    ctx.fillRect(0, DECK_CURB_Y + 6, WIDTH, 7);

    // 桥面花岗岩拼砖纵横透视接缝
    const rows = [882, 916, 958, 1012, 1072];
    for (let r = 0; r < rows.length; r++) {
      const y0 = r === 0 ? DECK_CURB_Y + 12 : rows[r - 1];
      const y1 = rows[r];
      ctx.fillStyle = 'rgba(22, 22, 42, 0.32)';
      ctx.fillRect(0, y1, WIDTH, 2.2);
      const step = 112 + r * 26;
      const offset = (r % 2) * (step * 0.5);
      for (let x = -step + offset; x < WIDTH + step; x += step) {
        const tilt = ((x - WIDTH * 0.5) / (WIDTH * 0.5)) * 18;
        ctx.strokeStyle = 'rgba(22, 22, 42, 0.28)';
        ctx.lineWidth = 2;
        ctx.beginPath();
        ctx.moveTo(x, y0);
        ctx.lineTo(x + tilt, y1);
        ctx.stroke();
      }
    }

    // 栏杆投射在桥面步道的柔和细影
    ctx.fillStyle = 'rgba(18, 20, 38, 0.22)';
    for (let bx = 18; bx < WIDTH; bx += 32) {
      ctx.fillRect(bx - 1, DECK_CURB_Y + 8, 3, 44);
    }

    // 两盏复古桥灯洒在人行道上的柔和光晕（大半径自然羽化）
    for (const lx of [188, 1732]) {
      ctx.save();
      ctx.translate(lx, 945);
      ctx.scale(1, 0.34);
      const pool = ctx.createRadialGradient(0, 0, 12, 0, 0, 330);
      pool.addColorStop(0, 'rgba(255, 218, 152, 0.22)');
      pool.addColorStop(0.45, 'rgba(255, 194, 120, 0.08)');
      pool.addColorStop(1, 'rgba(255, 180, 104, 0)');
      ctx.fillStyle = pool;
      ctx.beginPath();
      ctx.arc(0, 0, 330, 0, TAU);
      ctx.fill();
      ctx.restore();
    }
  });

  return { sumidaNightBg, bridgeForeground };
}

/** 绘制精致日式【屋形船】（障子木格暖灯舱窗、歇山黑瓦船顶、摇曳红金提灯串、船首水纹与倒影） */
function drawYakatabuneBoats(ctx, t) {
  const boats = [
    { baseX: 295, y: RIVER_Y + 46, dir: 1, scale: 0.88 },
    { baseX: 830, y: RIVER_Y + 76, dir: -1, scale: 1.06 },
    { baseX: 1245, y: RIVER_Y + 42, dir: 1, scale: 0.82 },
  ];

  for (const b of boats) {
    const bx = b.baseX + t * 14 * b.dir;
    const by = b.y + Math.sin(t * 2.1 + b.baseX) * 1.8;
    ctx.save();
    ctx.translate(bx, by);
    ctx.scale(b.scale, b.scale);

    // 船底柔和金红灯光水面波纹倒影
    const refGrad = ctx.createRadialGradient(0, 12, 6, 0, 14, 66);
    refGrad.addColorStop(0, 'rgba(255, 162, 82, 0.36)');
    refGrad.addColorStop(0.6, 'rgba(255, 112, 64, 0.16)');
    refGrad.addColorStop(1, 'rgba(255, 112, 64, 0)');
    ctx.fillStyle = refGrad;
    ctx.beginPath();
    ctx.ellipse(0, 14, 66, 12, 0, 0, TAU);
    ctx.fill();

    // 船首破开河水的微白柔波
    ctx.strokeStyle = 'rgba(214, 232, 255, 0.28)';
    ctx.lineWidth = 1.6;
    ctx.beginPath();
    ctx.moveTo(b.dir > 0 ? 52 : -52, 2);
    ctx.quadraticCurveTo(0, 8, b.dir > 0 ? -68 : 68, 4);
    ctx.stroke();

    // 深杉木翘首船体
    ctx.fillStyle = '#241a1e';
    ctx.beginPath();
    ctx.moveTo(-64, 0);
    ctx.lineTo(62, 0);
    ctx.lineTo(76, -11);
    ctx.lineTo(-72, -9);
    ctx.closePath();
    ctx.fill();
    ctx.strokeStyle = '#5c4138';
    ctx.lineWidth = 1.4;
    ctx.stroke();

    // 温暖通明的日式障子拉门船舱
    ctx.fillStyle = '#ffd584';
    ctx.fillRect(-45, -24, 90, 15);
    ctx.strokeStyle = '#3b241d';
    ctx.lineWidth = 1.5;
    for (let sx = -36; sx <= 36; sx += 18) {
      ctx.beginPath();
      ctx.moveTo(sx, -24);
      ctx.lineTo(sx, -9);
      ctx.stroke();
    }

    // 传统和风歇山瓦船顶
    ctx.fillStyle = '#181a24';
    ctx.beginPath();
    ctx.moveTo(-54, -22);
    ctx.lineTo(54, -22);
    ctx.lineTo(42, -33);
    ctx.lineTo(-42, -33);
    ctx.closePath();
    ctx.fill();
    ctx.strokeStyle = '#6c5852';
    ctx.lineWidth = 1.2;
    ctx.beginPath();
    ctx.moveTo(-42, -33);
    ctx.lineTo(42, -33);
    ctx.stroke();

    // 檐下摇曳的红金和风小灯笼串
    for (let l = -4; l <= 4; l++) {
      const lx = l * 11.5;
      const ly = -20 + Math.abs(l) * 0.4;
      ctx.fillStyle = l % 2 === 0 ? '#ff643c' : '#ffe08a';
      ctx.beginPath();
      ctx.ellipse(lx, ly, 3.2, 4.2, 0, 0, TAU);
      ctx.fill();
    }
    ctx.restore();
  }
}

export function renderAt(ctx, clock, layers) {
  const { localBar, spanBars, t } = clock;
  ctx.drawImage(layers.sumidaNightBg, 0, 0);

  // 1. 隅田川动态水波反光（位于大桥栏杆后方，透过镂空栏杆自然可见）
  ctx.save();
  const ripple = createRng(33008);
  for (const [x, col] of [
    [190, '#ffc594'], [468, '#ff8a41'], [714, '#ff9677'],
    [863, '#ffcc77'], [1240, '#ffa56c'], [1445, '#91e3ff'], [1670, '#f2c780'],
  ]) {
    ctx.fillStyle = col;
    for (let i = 0; i < 56; i++) {
      const v = ripple();
      const y = RIVER_Y + 4 + 178 * v;
      const phase = t * 2.4 + v * 13 + i;
      const amp = 0.5 + 0.5 * Math.sin(phase);
      ctx.globalAlpha = (0.39 - 0.19 * v) * amp;
      ctx.fillRect(
        x + (ripple() - 0.5) * (78 + 102 * v) + 11 * Math.cos(phase),
        y,
        3 + ripple() * 28 + 13 * v,
        1.6 + 1.7 * v,
      );
    }
  }
  ctx.restore();

  drawYakatabuneBoats(ctx, t);

  // 2. Bar 12–14：强拍轰鸣，五朵大型和风芯入菊与垂柳金丝花火在双塔之间接连绽放
  const bursts = [
    { start: 0.78, cx: 955, cy: 222, r: 256, p: '#ffd982', s: '#ff5c78', core: '#fff7d4', willow: false, seed: 311 },
    { start: 1.32, cx: 725, cy: 282, r: 196, p: '#7ae8ff', s: '#ffe8a3', core: '#e6f9ff', willow: false, seed: 312 },
    { start: 1.88, cx: 1185, cy: 208, r: 232, p: '#ffaa54', s: '#ffe482', core: '#fff5d1', willow: true, seed: 313 },
    { start: 2.42, cx: 938, cy: 178, r: 278, p: '#ffe99e', s: '#ff6ca2', core: '#ffffff', willow: true, seed: 314 },
    { start: 2.95, cx: 1095, cy: 272, r: 178, p: '#98f2d4', s: '#ffd884', core: '#fff8e2', willow: false, seed: 315 },
  ];

  let skyFlash = 0;
  for (const fb of bursts) {
    const elapsed = (localBar - fb.start) * 2.0;
    drawFireworkBurst(ctx, elapsed, {
      cx: fb.cx,
      cy: fb.cy,
      radius: fb.r,
      rays: fb.willow ? 56 : 52,
      primary: fb.p,
      secondary: fb.s,
      coreColor: fb.core,
      willow: fb.willow,
      mirrorY: RIVER_Y,
      mirrorMaxY: DECK_CURB_Y - 4,
      seed: fb.seed,
    });
    if (elapsed > 0 && elapsed < 0.95) {
      skyFlash = Math.max(skyFlash, Math.sin((elapsed / 0.95) * Math.PI) * 0.24);
    }
  }

  // 烟花绽放瞬间照亮双塔轮廓、天空云影与水面金红微光
  if (skyFlash > 0.01) {
    ctx.save();
    ctx.globalCompositeOperation = 'screen';
    const flashGrad = ctx.createRadialGradient(955, 280, 40, 955, 400, 940);
    flashGrad.addColorStop(0, `rgba(255, 214, 142, ${skyFlash})`);
    flashGrad.addColorStop(1, 'rgba(255, 160, 96, 0)');
    ctx.fillStyle = flashGrad;
    ctx.fillRect(0, 0, WIDTH, HEIGHT);
    ctx.restore();
  }

  // 3. Bar 14–15：垂落花火星尘在隅田川水面汇聚成发光星海航道，驶向海湾奇幻港口
  const laneAlpha = smoothstep(2.75, 3.85, localBar);
  if (laneAlpha > 0.01) {
    drawFloatingStardust(ctx, t, {
      x: 320,
      y: RIVER_Y + 6,
      w: 1280,
      h: 174,
      count: 108,
      palette: ['#fff3cf', '#ffca6e', '#8ce0ff', '#ff9ec2'],
      driftY: 14,
      alpha: laneAlpha * 0.94,
      seed: 319,
    });
  }

  // 4. 叠绘离屏预烘焙的【隅田川跨河大桥】透空朱红钢拱、铁艺栏杆、暖光桥灯与石板人行步道
  ctx.drawImage(layers.bridgeForeground, 0, 0);

  // 烟花绽放时洒在朱红扶手与桥面人行石板上的动态金红暖反光
  if (skyFlash > 0.01) {
    ctx.save();
    ctx.globalCompositeOperation = 'screen';
    const railGlint = ctx.createLinearGradient(520, 0, 1400, 0);
    railGlint.addColorStop(0, 'rgba(255, 218, 156, 0)');
    railGlint.addColorStop(0.5, `rgba(255, 232, 182, ${(skyFlash * 1.45).toFixed(3)})`);
    railGlint.addColorStop(1, 'rgba(255, 218, 156, 0)');
    ctx.fillStyle = railGlint;
    ctx.fillRect(520, RAIL_TOP_Y - 2, 880, 4);

    const deckSheen = ctx.createRadialGradient(960, 930, 40, 960, 940, 620);
    deckSheen.addColorStop(0, `rgba(255, 206, 134, ${skyFlash * 0.72})`);
    deckSheen.addColorStop(1, 'rgba(255, 160, 96, 0)');
    ctx.fillStyle = deckSheen;
    ctx.fillRect(0, DECK_CURB_Y, WIDTH, HEIGHT - DECK_CURB_Y);
    ctx.restore();
  }

  // 5. 桥上并肩漫步仰望双塔花火的十五与辣条（边走边看 · 随步履平滑前行 + 烟花暖辉追踪）
  const walkU = Math.min(1, Math.max(0, localBar / Math.max(0.001, spanBars)));
  const coupleX = lerp(725, 1165, walkU);
  const walkY = 988;
  const lookUpAmt = 0.75 + 0.28 * smoothstep(0.55, 1.35, localBar);

  // 随两人步履移动的烟花暖金氛围柔光
  const glowIntensity = 0.2 + skyFlash * 0.55;
  const coupleGlow = ctx.createRadialGradient(coupleX, walkY - 170, 20, coupleX, walkY - 150, 250);
  coupleGlow.addColorStop(0, `rgba(255, 218, 152, ${glowIntensity.toFixed(3)})`);
  coupleGlow.addColorStop(1, 'rgba(255, 190, 112, 0)');
  ctx.fillStyle = coupleGlow;
  ctx.beginPath();
  ctx.arc(coupleX, walkY - 150, 250, 0, TAU);
  ctx.fill();

  drawCouple(ctx, {
    x: coupleX,
    y: walkY,
    scale: 1.04,
    spacing: 102,
    season: 'midsummer',
    interaction: 'walk_together',
    facing: 1,
    wind: 0.34,
    t,
    boyLeft: true,
    lookUp: lookUpAmt,
  });
}
