import {wash} from '../kit/illustration.js';
/**
 * 【阶段 2 艺术标杆 2】第 12 幕：巢湖红石咀日落初吻与南站送别 (`src/scenes/scene12_chaohuKiss.js`)
 * Bar 50–56 (12.0s, 2026.05)
 *
 * 技术与美术亮点：
 * 1. 静态厚涂油画与地貌离屏预烘焙（`initScene`）：
 *    - `impastoSky`：玫瑰紫 -> 绯红 -> 橘红 -> 琥珀熔金天幕，`p5.brush` 厚涂火烧云笔触与金边云层；
 *    - `redStonePromontory`：巢湖红石咀标志性倾斜层状赤红砂岩礁石岬角与映天潮汐水洼；
 *    - `southStationHall`：合肥南站暖金拱顶候车大厅、地面光柱倒影与检票闸机轮廓。
 * 2. 全片情感高潮调度：
 *    - Bar 50–51.8 远中景礁石岸线并肩赏橘子海碎金波光；
 *    - Bar 51.8–54.3 推入**半拍慢放呼吸感**中近景逆光特写：巨大落日化作圆形金光画框，
 *      180cm 十五（银框方形眼镜泛起暖金边光）微低头与 175cm 辣条（栗棕微卷长发透出琥珀轮廓光）缓缓靠近完成第一次接吻；
 *    - Bar 54.3–56 暖金光斑无缝叠化至显性标识的【合肥南站】检票口甜蜜挥别。
 */

import { TAU, clamp, lerp, smoothstep, smootherstep, createRng } from '../beat/timeline.js';
import { bakeAtelierLayer } from '../kit/atelier.js';
import { bake2DLayer } from '../kit/cache.js';
import { drawVolumetricCloud } from '../kit/landmarks.js';
import { drawFloatingStardust } from '../kit/particles.js';
import { drawTransitSignboard } from '../kit/typography.js';
import { withCameraTransform } from '../main/camera.js';
import { drawCharacter, drawCouple } from '../rig/couple.js';

export function initScene() {
  // 1. 电影级厚涂橘子海晚霞天幕 (1920x660)
  const impastoSky = bakeAtelierLayer({
    width: 1920,
    height: 660,
    seed: 20260512,
    paper: {
      baseColor: '#3a1d42',
      tintColor: '#f5893e',
      mode: 'cinema',
      grainStrength: 0.85,
      vignette: 0.24,
    },
    brushComposite: 'multiply',
    under2D: (ctx, w, h) => {
      const sky = ctx.createLinearGradient(0, 0, 0, h);
      sky.addColorStop(0.0, '#2c1738');
      sky.addColorStop(0.26, '#6e2849');
      sky.addColorStop(0.54, '#cc4b3e');
      sky.addColorStop(0.78, '#f4873e');
      sky.addColorStop(1.0, '#ffd87a');
      ctx.fillStyle = sky;
      ctx.fillRect(0, 0, w, h);
    },
    drawBrush: (b) => {
      // p5.brush 厚涂火烧云底层柔晕（严格先 fill 再 fillBleed）
      b.noStroke();
      b.fill('#c9454b', 62);
      b.fillBleed(0.46);
      b.fillTexture(0.52, 0.32);
      b.polygon([[0, 165], [460, 130], [980, 195], [1480, 145], [1920, 185], [1920, 265], [0, 255]]);
      b.fill('#f0793b', 58);
      b.fillBleed(0.44);
      b.polygon([[0, 305], [390, 265], [880, 325], [1390, 275], [1920, 315], [1920, 415], [0, 405]]);
    },
    over2D: (ctx) => {
      // 瑰丽油画火烧云立体积云（紫红背光 + 熔金橘红底边）
      drawVolumetricCloud(ctx, 315, 225, 1.05, {
        topColor: '#ffd494',
        midColor: '#e56f4c',
        shadowColor: '#5c2648',
        rimColor: 'rgba(255, 232, 164, 0.78)',
        alpha: 0.78,
      });
      drawVolumetricCloud(ctx, 1605, 212, 1.12, {
        topColor: '#ffd494',
        midColor: '#e0684a',
        shadowColor: '#542446',
        rimColor: 'rgba(255, 232, 164, 0.76)',
        alpha: 0.76,
      });

      // 低处沿湖山脊和云影，雾化远岸与晚霞的交界。
      for(let l=0;l<3;l++){
        const ridge=createRng(913+l);
        ctx.beginPath();ctx.moveTo(0,606);
        for(let i=0;i<=1920;i+=5){
          const d=Math.abs(i-960)/960;
          const height=d*(88-l*21+Math.sin(i*.012+l*2)*21+Math.sin(i*.036+l)*7+ridge()*6);
          ctx.lineTo(i,581-height);
        }
        ctx.lineTo(1920,606);ctx.fillStyle=['#ad3e4959','#83304e61','#5127449a'][l];ctx.fill();
      }
      // 羽化柔和的熔金暮云霞带（径向羽化彻底消去生硬椭圆边线，呈现纯粹油画晚霞质感）
      const rng = createRng(5254);
      for (let c = 0; c < 14; c++) {
        const cx = rng() * 1920;
        const cy = 240 + rng() * 265;
        const cw = 210 + rng() * 340;
        const ch = 22 + rng() * 24;
        ctx.save();
        ctx.translate(cx, cy);
        ctx.scale(1, ch / (cw * 0.5));
        const g = ctx.createRadialGradient(0, 0, cw * 0.05, 0, 0, cw * 0.5);
        g.addColorStop(0.0, 'rgba(255, 224, 146, 0.34)');
        g.addColorStop(0.55, 'rgba(255, 178, 98, 0.16)');
        g.addColorStop(1.0, 'rgba(255, 154, 82, 0)');
        ctx.fillStyle = g;
        ctx.beginPath();
        ctx.arc(0, 0, cw * 0.5, 0, TAU);
        ctx.fill();
        ctx.restore();
      }
    },
  });

  // 2. 巢湖红石咀标志性倾斜层状赤红砂岩礁石岬角 (1920x360)
  const redStonePromontory = bake2DLayer(1920, 360, (ctx) => {
    // 远伸入湖的深褐赤红岩基座
    ctx.fillStyle = '#381216';
    ctx.beginPath();
    ctx.moveTo(0, 360);
    ctx.lineTo(0, 108);
    ctx.lineTo(290, 86);
    ctx.lineTo(640, 72);
    ctx.lineTo(1060, 76);
    ctx.lineTo(1410, 104);
    ctx.lineTo(1710, 148);
    ctx.lineTo(1920, 172);
    ctx.lineTo(1920, 360);
    ctx.closePath();
    ctx.fill();

    // 层状沉积赤红砂岩倾斜岩层与夕阳金红受光棱边
    const slabs = [
      [[40, 140], [420, 92], [790, 82], [720, 138], '#6e2321', '#cf5c3e'],
      [[490, 155], [880, 78], [1295, 84], [1190, 158], '#7d2925', '#e67449'],
      [[180, 235], [760, 146], [1390, 154], [1560, 245], '#581a1b', '#ba4935'],
      [[0, 285], [640, 215], [1460, 226], [1920, 310], '#451417', '#9c392b'],
    ];

    for (const [ p0, p1, p2, p3, bodyCol, rimCol ] of slabs) {
      ctx.fillStyle = bodyCol;
      ctx.beginPath();
      ctx.moveTo(p0[0], p0[1]);
      ctx.lineTo(p1[0], p1[1]);
      ctx.lineTo(p2[0], p2[1]);
      ctx.lineTo(p3[0], p3[1]);
      ctx.closePath();
      ctx.fill();

      // 岩层顶面逆光暖橘金高光脊线
      ctx.strokeStyle = rimCol;
      ctx.lineWidth = 3.2;
      ctx.beginPath();
      ctx.moveTo(p0[0], p0[1]);
      ctx.lineTo(p1[0], p1[1]);
      ctx.lineTo(p2[0], p2[1]);
      ctx.stroke();
    }

    // 礁石凹陷处映出橘子海晚霞的潮汐小水洼与湿石反光
    for (const [px, py, rx, ry] of [[455, 178, 64, 11], [1185, 196, 82, 13], [810, 242, 95, 14]]) {
      const poolGrad = ctx.createLinearGradient(px - rx, py, px + rx, py);
      poolGrad.addColorStop(0, '#c8553d');
      poolGrad.addColorStop(0.5, '#ffd485');
      poolGrad.addColorStop(1, '#9e382c');
      ctx.fillStyle = poolGrad;
      ctx.beginPath();
      ctx.ellipse(px, py, rx, ry, -0.04, 0, TAU);
      ctx.fill();
    }

    // 巢湖赤岩礁石岸边迎风舒展的逆光金边芦苇丛剪影（左右自然框景）
    for (const [baseX, dir] of [[85, 1], [1835, -1]]) {
      for (let r = 0; r < 9; r++) {
        const rx = baseX + dir * (r * 22);
        const h = 115 + (r % 4) * 38;
        ctx.strokeStyle = '#3c1418';
        ctx.lineWidth = 2.6;
        ctx.beginPath();
        ctx.moveTo(rx, 290);
        ctx.quadraticCurveTo(rx + dir * 18, 290 - h * 0.6, rx + dir * 32, 290 - h);
        ctx.stroke();
        // 金色逆光芦苇花穗
        ctx.fillStyle = 'rgba(255, 198, 116, 0.72)';
        ctx.beginPath();
        ctx.ellipse(rx + dir * 34, 290 - h, 14, 5, dir * (-0.55), 0, TAU);
        ctx.fill();
      }
    }
  });

  // 3. 【合肥南站】徽派暖木格栅流线大拱顶、夕阳玻璃幕墙、远景高铁列车与检票闸机大厅 (1920x1080)
  const southStationHall = bakeAtelierLayer({
    seed: 20260555,
    paper: {
      baseColor: '#f6dfbe',
      tintColor: '#e5d6c5',
      mode: 'cinema',
      grainStrength: 0.56,
      vignette: 0.18,
    },
    over2D: (ctx) => {
      // 1. 远景落地玻璃幕墙外染上橘金晚霞的晴空与站台待发流线高铁剪影
      const outSky = ctx.createLinearGradient(0, 390, 0, 750);
      outSky.addColorStop(0.0, '#f4ba7c');
      outSky.addColorStop(0.65, '#ffe4b4');
      outSky.addColorStop(1.0, '#f2e8d6');
      ctx.fillStyle = outSky;
      ctx.fillRect(0, 390, 1920, 360);

      const city=createRng(1726);
      for(let i=0;i<89;i++){
        const x=city()*1920,h=city()*121+52;
        ctx.fillStyle=i%3?'#875c6636':'#ab675435';ctx.fillRect(x,716-h,18+city()*47,h);
      }
      wash(ctx,612,534,535,337,'#fff2bd',.72);
      ctx.fillStyle='#fff4c9';ctx.beginPath();ctx.arc(616,549,39,0,TAU);ctx.fill();
      ctx.fillStyle='#8358445e';ctx.fillRect(0,679,1920,6);ctx.fillRect(0,704,1920,31);
      // 窗外停靠的洁白流线高铁车身微影（呼应即将离站的甜蜜不舍）
      ctx.fillStyle = 'rgba(248, 250, 252, 0.85)';
      ctx.beginPath();
      ctx.moveTo(1180, 688);
      ctx.lineTo(1880, 688);
      ctx.lineTo(1880, 616);
      ctx.lineTo(1285, 616);
      ctx.quadraticCurveTo(1205, 628, 1180, 688);
      ctx.closePath();
      ctx.fill();
      ctx.fillStyle = '#cf9e46';
      ctx.fillRect(1210, 660, 670, 7);

      ctx.fillStyle='#585775';
      for(let i=0;i<11;i++){
        ctx.beginPath();ctx.roundRect(1320+i*51,631,37,16,5);ctx.fill();
      }
      ctx.fill(new Path2D('M1216 645 Q1243 618 1288 624 L1274 645 Z'));
      // 高大落地幕墙玻璃格栅竖梃
      ctx.strokeStyle = 'rgba(130, 112, 94, 0.34)';
      ctx.lineWidth = 4;
      for (let mx = 120; mx < 1860; mx += 160) {
        ctx.beginPath();
        ctx.moveTo(mx, 395);
        ctx.lineTo(mx, 752);
        ctx.stroke();
      }

      // 2. 合肥南站标志性大跨度拱梁与徽派暖木格栅采光天窗屋盖（拱梁严格裁切在屋盖弧面内）
      const traceVault = () => {
        ctx.beginPath();
        ctx.moveTo(0, 0);
        ctx.lineTo(1920, 0);
        ctx.lineTo(1920, 415);
        ctx.quadraticCurveTo(960, 320, 0, 415);
        ctx.closePath();
      };
      const roofGrad = ctx.createLinearGradient(0, 0, 0, 425);
      roofGrad.addColorStop(0.0, '#a68c74');
      roofGrad.addColorStop(0.55, '#d6bf9f');
      roofGrad.addColorStop(1.0, '#f5e2c6');
      traceVault();
      ctx.fillStyle = roofGrad;
      ctx.fill();

      ctx.save();
      traceVault();
      ctx.clip();
      for (let b = -6; b <= 6; b++) {
        ctx.strokeStyle = 'rgba(255, 250, 236, 0.72)';
        ctx.lineWidth = 10;
        ctx.beginPath();
        ctx.moveTo(960 + b * 95, 0);
        ctx.quadraticCurveTo(960 + b * 165, 200, 960 + b * 235, 425);
        ctx.stroke();

        ctx.strokeStyle = 'rgba(118, 96, 76, 0.35)';
        ctx.lineWidth = 2.5;
        ctx.stroke();
      }
      ctx.strokeStyle = 'rgba(142, 108, 78, 0.25)';
      ctx.lineWidth = 2.2;
      for (let ry = 76; ry < 365; ry += 54) {
        ctx.beginPath();
        ctx.moveTo(0, ry + 26);
        ctx.quadraticCurveTo(960, ry - 24, 1920, ry + 26);
        ctx.stroke();
      }
      ctx.restore();
      // 屋檐利落香槟收边线条
      ctx.strokeStyle = '#c6ad90';
      ctx.lineWidth = 4;
      ctx.beginPath();
      ctx.moveTo(0, 415);
      ctx.quadraticCurveTo(960, 320, 1920, 415);
      ctx.stroke();

      // 3. 整齐现代高铁自动检票闸机列（带柔和翡翠通行绿灯提示，0 商业广告）
      for (let g = 0; g < 9; g++) {
        const gx = 375 + g * 146;
        ctx.fillStyle = '#4e5866';
        ctx.beginPath();
        ctx.roundRect(gx - 15, 652, 30, 100, 6);
        ctx.fill();
        ctx.fillStyle = '#c8d2dc';
        ctx.fillRect(gx - 12, 658, 24, 14);
        ctx.fillStyle = '#4ee09c';
        ctx.fillRect(gx - 8, 680, 16, 6);
      }

      // 4. 镜面抛光浅米花岗岩候车厅地面、透视砖缝与温暖夕阳长光柱倒影
      const floorGrad = ctx.createLinearGradient(0, 750, 0, 1080);
      floorGrad.addColorStop(0.0, '#e6dac8');
      floorGrad.addColorStop(0.55, '#d5c7b2');
      floorGrad.addColorStop(1.0, '#bfa98e');
      ctx.fillStyle = floorGrad;
      ctx.fillRect(0, 750, 1920, 330);

      for(let i=0;i<13;i++){
        const x=120+i*160;
        ctx.fillStyle='#76514b23';ctx.beginPath();ctx.moveTo(x,750);ctx.lineTo(x+7,750);
        ctx.lineTo(x+15+(x-616)*.58,1080);ctx.lineTo(x+(x-616)*.58,1080);ctx.fill();
      }
      const floorGlow = ctx.createRadialGradient(960, 768, 40, 960, 885, 620);
      floorGlow.addColorStop(0, 'rgba(255, 232, 182, 0.62)');
      floorGlow.addColorStop(1, 'rgba(255, 214, 156, 0)');
      ctx.fillStyle = floorGlow;
      ctx.fillRect(220, 750, 1480, 330);

      ctx.strokeStyle = 'rgba(130, 114, 96, 0.22)';
      ctx.lineWidth = 1.6;
      for (let fx = -7; fx <= 7; fx++) {
        ctx.beginPath();
        ctx.moveTo(960 + fx * 115, 750);
        ctx.lineTo(960 + fx * 215, 1080);
        ctx.stroke();
      }
    },
  });

  return {
    impastoSky,
    redStonePromontory,
    southStationHall,
  };
}

/** 浩渺巢湖橘子海碎金波光与拍岸暖浪 */
function drawChaohuGoldenWaves(ctx, sunY, t) {
  const horizonY = 582;
  const shoreY = 825;

  const waterGrad = ctx.createLinearGradient(0, horizonY, 0, shoreY + 40);
  waterGrad.addColorStop(0.0, '#ffba66');
  waterGrad.addColorStop(0.28, '#eb7742');
  waterGrad.addColorStop(0.66, '#a83c3b');
  waterGrad.addColorStop(1.0, '#461a27');
  ctx.fillStyle = waterGrad;
  ctx.fillRect(0, horizonY, 1920, shoreY - horizonY + 50);

  // 太阳主倒影熔金光柱与数百枚细碎金色鳞波
  const rng = createRng(5056);
  ctx.save();
  ctx.globalCompositeOperation = 'source-over';
  for (let row = 0; row < 46; row++) {
    const v = row / 46;
    const wy = horizonY + 5 + (v ** 1.35) * (shoreY - horizonY - 12);
    const coneW = 78 + v * 360;
    const waveShift = Math.sin(t * 2.2 + row * 0.65) * (10 + v * 22);

    ctx.fillStyle = `rgba(255, 226, 148, ${(1 - v * 0.58) * 0.64})`;
    ctx.beginPath();
    ctx.roundRect(960 - coneW * 0.34 + waveShift, wy, coneW * 0.68, 2.4 + v * 3.8, 2);
    ctx.fill();

    // 两侧散落的碎金星点波光
    for (let sp = 0; sp < 3; sp++) {
      const sx = 960 + (rng() - 0.5) * (520 + v * 1180) + Math.sin(t * 1.7 + row + sp) * 14;
      const twinkle = 0.3 + 0.7 * Math.max(0, Math.sin(t * 3.8 + row * 1.3 + sp * 2.1));
      ctx.fillStyle = `rgba(255, 238, 178, ${twinkle * 0.58})`;
      ctx.beginPath();
      ctx.ellipse(sx, wy + (rng() - 0.5) * 4, 6 + v * 14, 1.4 + v * 1.6, 0, 0, TAU);
      ctx.fill();
    }
  }
  ctx.restore();

  // 轻拍赤红礁石岸边的琥珀金泡沫浪线
  const surfSwell = Math.sin(t * 1.45) * 5;
  ctx.strokeStyle = 'rgba(255, 214, 152, 0.52)';
  ctx.lineWidth = 2.6;
  ctx.beginPath();
  ctx.moveTo(0, 818 + surfSwell);
  ctx.quadraticCurveTo(480, 792 - surfSwell, 960, 804 + surfSwell);
  ctx.quadraticCurveTo(1440, 818 - surfSwell, 1920, 862 + surfSwell);
  ctx.stroke();
}

/**
 * 电影级中近景逆光初吻特写绘制器（Bar 52–54 全片情感峰值）
 * 在巨大夕阳光轮中清晰呈现：
 * - 180cm 十五微低头侧颜、蓬松碎发金边与**银灰金属方形眼镜框受光高光**；
 * - 175cm 辣条微仰首侧颜、轻盈八字刘海与**及胸深栗棕微卷波浪长发琥珀透光**；
 * - 两人从对视缓缓靠近至双唇轻触定格。
 */
function drawFirstKissCloseup(ctx, { approachU, kissBloom, slowT }) {
  // approachU: 0 = 面对面深情凝视（相距 32px），1 = 缓缓靠近双唇轻触完成初吻
  const gap = (1 - approachU) * 32;

  ctx.save();
  // 背景柔焦晚霞光晕深化景深，凸显前景双人逆光轮廓
  const bokehBg = ctx.createRadialGradient(960, 485, 90, 960, 520, 920);
  bokehBg.addColorStop(0, 'rgba(255, 246, 204, 0.48)');
  bokehBg.addColorStop(0.38, 'rgba(248, 146, 72, 0.25)');
  bokehBg.addColorStop(1, 'rgba(32, 14, 28, 0.56)');
  ctx.fillStyle = bokehBg;
  ctx.fillRect(0, 0, 1920, 1080);

  // 环抱两人头肩的巨大夕阳圆形画框光轮（呼应“穿过每一扇窗/画框”母题）
  const haloR = 258 + kissBloom * 18;
  const sunRing = ctx.createRadialGradient(960, 465, 24, 960, 465, haloR * 1.45);
  sunRing.addColorStop(0, '#fffdf0');
  sunRing.addColorStop(0.52, 'rgba(255, 220, 134, 0.94)');
  sunRing.addColorStop(0.76, 'rgba(255, 148, 72, 0.45)');
  sunRing.addColorStop(1, 'rgba(255, 120, 58, 0)');
  ctx.fillStyle = sunRing;
  ctx.beginPath();
  ctx.arc(960, 465, haloR * 1.45, 0, TAU);
  ctx.fill();

  // 使用全片统一的原版 svg.html 绘本人物建模以 2.48 倍中近景尺度渲染逆光初吻侧颜剪影
  drawCharacter(ctx, 'shiwu', {
    x: 960 - 104 - gap,
    y: 1285,
    scale: 2.48,
    season: 'early_summer',
    style: 'sunset_impasto',
    action: 'kiss',
    facing: 1,
    wind: 0.34,
    t: slowT,
  });

  drawCharacter(ctx, 'latiao', {
    x: 960 + 103 + gap,
    y: 1285,
    scale: 2.48,
    season: 'early_summer',
    style: 'sunset_impasto',
    action: 'kiss',
    facing: -1,
    wind: 0.42,
    t: slowT,
    phaseOffset: 0.75,
  });

  // 初吻双唇轻触瞬间的温暖金色呼吸光斑与电影变形宽银幕柔和眩光（Anamorphic Flare）
  if (kissBloom > 0.01) {
    ctx.save();
    ctx.globalCompositeOperation = 'screen';
    const flare = ctx.createRadialGradient(960, 486, 2, 960, 486, 185);
    flare.addColorStop(0, `rgba(255, 252, 232, ${0.72 * kissBloom})`);
    flare.addColorStop(0.42, `rgba(255, 204, 118, ${0.38 * kissBloom})`);
    flare.addColorStop(1, 'rgba(255, 166, 82, 0)');
    ctx.fillStyle = flare;
    ctx.beginPath();
    ctx.arc(960, 486, 185, 0, TAU);
    ctx.fill();

    // 极细柔和水平金色电影光束
    const hStreak = ctx.createLinearGradient(420, 486, 1500, 486);
    hStreak.addColorStop(0, 'rgba(255, 210, 130, 0)');
    hStreak.addColorStop(0.5, `rgba(255, 240, 196, ${0.34 * kissBloom})`);
    hStreak.addColorStop(1, 'rgba(255, 210, 130, 0)');
    ctx.fillStyle = hStreak;
    ctx.fillRect(420, 481, 1080, 10);
    ctx.restore();
  }

  ctx.restore();
}

export function renderAt(ctx, clock, layers, sub) {
  const { localBar, spanBars, t } = clock;

  // 半拍慢放时间曲线：进入 Bar 51.8 后粒子与发丝流速平缓降至 0.42 倍，营造屏息浪漫余韵
  const slowT = localBar < 1.8 ? t : t-(clock.localT-1.8*clock.localT/localBar)*.58;

  // 合肥南站转场混合度 (Bar 54.15 -> 54.65 暖光叠化)
  const stationMix = Number(localBar>=4.28);

  if (stationMix < 0.995) {
    const closeupMix = Number(localBar>=1.81);
    const wideZoom = lerp(1.0, 1.14, clamp(localBar / 2.0, 0, 1));

    // 中远景红石咀橘子海全景层
    withCameraTransform(ctx, { zoom: wideZoom, anchorX: 960, anchorY: 660 }, (g) => {
      g.drawImage(layers.impastoSky, 0, 0);

      const sunY = lerp(498, 548, clamp(localBar / 4.2, 0, 1));
      const sunOrb = g.createRadialGradient(960, sunY, 16, 960, sunY, 240);
      sunOrb.addColorStop(0, '#fffef2');
      sunOrb.addColorStop(0.34, 'rgba(255, 222, 138, 0.95)');
      sunOrb.addColorStop(0.7, 'rgba(255, 146, 68, 0.42)');
      sunOrb.addColorStop(1, 'rgba(255, 118, 54, 0)');
      g.fillStyle = sunOrb;
      g.beginPath();
      g.arc(960, sunY, 240, 0, TAU);
      g.fill();

      drawChaohuGoldenWaves(g, sunY, slowT);
      g.drawImage(layers.redStonePromontory, 0, 720);

      if (closeupMix < 0.98) {
        g.save();
        g.globalAlpha = 1 - closeupMix;
        drawCouple(g, {
          x: 960,
          y: 846,
          scale: 1.16,
          spacing: lerp(84, 52, smoothstep(0.4, 1.7, localBar)),
          season: 'early_summer',
          style: 'sunset_impasto',
          interaction: 'stand_together',
          wind: 0.52,
          t: slowT,
        });
        g.restore();
      }
    });

    // Bar 51.8–54.3：切入中近景逆光初吻特写
    if (closeupMix > 0.01) {
      ctx.save();
      ctx.globalAlpha = closeupMix;
      const approachU = smootherstep(1.95, 2.98, localBar);
      const kissBloom = smoothstep(2.92, 3.25, localBar);
      drawFirstKissCloseup(ctx, { approachU, kissBloom, slowT });
      ctx.restore();
    }

    // 漫天细碎金色晚霞光尘环绕
    drawFloatingStardust(ctx, slowT, {
      count: 96,
      palette: ['#fff4cc', '#ffd17a', '#ffa963'],
      driftY: -16,
      sizeRange: [1.8, 5.2],
      alpha: 0.54 - 0.26 * closeupMix,
      seed: 5254,
    });
  }

  // Bar 54.2–56：夕阳余晖化作【合肥南站】温暖候车厅灯光，检票口前甜蜜笃定挥别
  if (stationMix > 0.005) {
    ctx.save();
    ctx.globalAlpha = stationMix;
    ctx.drawImage(layers.southStationHall, 0, 0);

    drawTransitSignboard(ctx, {
      variant: 'crh-station',
      x: 960,
      y: 235,
      scale: 1.28,
      primaryText: sub.signage.hefeiSouthStation,
      subText: sub.signage.hefeiSouthStationEn,
    });

    const departDrift = smoothstep(4.55, 5.9, localBar);
    drawCharacter(ctx, 'shiwu', {
      x: 815,
      y: 930,
      scale: 1.1,
      season: 'early_summer',
      action: 'wave',
      facing: 1,
      wind: 0.12,
      t,
    });

    const girlX = lerp(1075, 1175, departDrift);
    drawCharacter(ctx, 'latiao', {
      x: girlX,
      prop: 'travel_case',
      y: 930,
      scale: 1.1,
      season: 'early_summer',
      action: 'wave',
      facing: -1,
      wind: 0.14,
      t,
      phaseOffset: 0.6,
    });

    ctx.restore();
  }

  const flash=1-smoothstep(0,.12,Math.min(Math.abs(localBar-1.81),Math.abs(localBar-4.28)));
  if(flash>0){
    wash(ctx,960,493,1590,1230,'#fff9dc',flash);
    ctx.fillStyle='rgba(255,216,157,'+flash*.56+')';ctx.fillRect(0,0,1920,1080);
  }


}
