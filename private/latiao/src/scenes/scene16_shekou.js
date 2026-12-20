/**
 * 【阶段 2 艺术标杆 3 · 精修版】第 16 幕：海上世界大阶梯与望海翼时空交错 (`src/scenes/scene16_shekou.js`)
 * Bar 69–80 (22.0s, 2022.07 / 2024.03 -> 2026.08)
 *
 * 技术与美术亮点：
 * 1. 纯函数驱动的 22 秒多平面 2.5D 一镜到底后拉升空穿窗长镜头 + 跨时空双重曝光：
 *    - Bar 69–70：非线性静谧黑屏呼吸字幕；
 *    - Bar 70–72 (`2022.07`)：帧文彦风格纯白现代几何悬挑展馆（石材板缝、玻璃幕墙竖梃与深邃挑檐投影）
 *      与临海 14 级纯白大阶梯，盛夏立体晴云与对岸山海，辣条独自从右拾级吹风；
 *    - Bar 72–74 (`2024.03`)：光线平滑转为初春暖金斜阳，2022 的辣条化作琥珀半透明双重曝光残影，
 *      十五从左侧走上同一级台阶完全重叠，点亮金色命运星芒与三层同心水波光晕涟漪；
 *    - Bar 74–76：4 层深度视差连续指数级后拉升空，掠过蛇口海岸、繁茂多羽棕榈栈道与深圳湾大桥远影，
 *      落地窗金属竖梃与玻璃微反光从画幅外向内收拢，“穿窗”退入望海翼高层房间；
 *    - Bar 76–78 (`2026.08`)：全景落地窗前两人逆光额头轻靠紧紧相拥，
 *      左侧静谧落地灯与右侧圆茶几上**两部手机屏幕朝下静静躺着**；
 *    - Bar 78–80：海天线逐行叙事字幕 -> 漫天金色星尘汇聚深圳湾夜空，勾勒终极生日祝福。
 */

import { TAU, clamp, easeOutCubic, lerp, smoothstep, smootherstep, createRng } from '../beat/timeline.js';
import { bakeAtelierLayer } from '../kit/atelier.js';
import { bake2DLayer } from '../kit/cache.js';
import { drawVolumetricCloud } from '../kit/landmarks.js';
import { drawFloatingStardust } from '../kit/particles.js';
import {
  drawBirthdayBlessingBlock,
  drawCenteredCaption,
} from '../kit/typography.js';
import { withCameraTransform } from '../main/camera.js';
import { drawCharacter, drawCouple } from '../rig/couple.js';

export function initScene() {
  // 1. 2022.07 盛夏晴朗深圳湾海天底卷 (1920x1080)
  const summerBay = bakeAtelierLayer({
    seed: 20220716,
    paper: {
      baseColor: '#66b3e8',
      tintColor: '#e4f4fc',
      mode: 'cinema',
      grainStrength: 0.56,
      vignette: 0.14,
    },
    under2D: (ctx) => {
      const sky = ctx.createLinearGradient(0, 0, 0, 540);
      sky.addColorStop(0.0, '#3a91d2');
      sky.addColorStop(0.58, '#8dc8ef');
      sky.addColorStop(0.88, '#cde9fa');
      sky.addColorStop(1.0, '#eaf7fe');
      ctx.fillStyle = sky;
      ctx.fillRect(0, 0, 1920, 540);
    },
    over2D: (ctx) => {
      // 盛夏深圳湾清澈丝绒立体大朵白云（取代生硬圆形）
      drawVolumetricCloud(ctx, 410, 192, 1.25, { top: '#ffffff', mid: '#f4fafe', shadow: '#c4ddf2', alpha: 0.94 });
      drawVolumetricCloud(ctx, 1465, 168, 1.32, { top: '#ffffff', mid: '#f4fafe', shadow: '#c4ddf2', alpha: 0.94 });
      drawVolumetricCloud(ctx, 975, 224, 0.84, { top: '#ffffff', mid: '#eef7fd', shadow: '#c7dff2', alpha: 0.78 });

      // 对岸元朗与流浮山连绵青蓝双层远山剪影
      ctx.fillStyle = 'rgba(104, 152, 186, 0.36)';
      ctx.beginPath();
      ctx.moveTo(0, 536);
      ctx.quadraticCurveTo(360, 464, 790, 514);
      ctx.quadraticCurveTo(1320, 456, 1780, 508);
      ctx.lineTo(1920, 496);
      ctx.lineTo(1920, 536);
      ctx.closePath();
      ctx.fill();

      ctx.fillStyle = 'rgba(84, 134, 168, 0.44)';
      ctx.beginPath();
      ctx.moveTo(0, 536);
      ctx.quadraticCurveTo(440, 494, 920, 524);
      ctx.quadraticCurveTo(1440, 488, 1920, 530);
      ctx.lineTo(1920, 536);
      ctx.closePath();
      ctx.fill();

      // 碧蓝清透的盛夏深圳湾海面与细碎日照银波
      const sea = ctx.createLinearGradient(0, 535, 0, 1080);
      sea.addColorStop(0.0, '#2e8cc2');
      sea.addColorStop(0.5, '#2472a4');
      sea.addColorStop(1.0, '#164d74');
      ctx.fillStyle = sea;
      ctx.fillRect(0, 535, 1920, 545);

      // 银色碎浪与两岸朦胧岛影，海面的笔触随距离逐渐缩短。
      const sRng = createRng(202207);
      for (const edge of [0,1920]) {
        ctx.save();
        ctx.translate(edge,535);
        ctx.scale(edge ? -1 : 1,1);
        for (let band=0;band<3;band++){
          ctx.fillStyle=['#80aac1','#719eb4','#4d8aa6'][band];
          ctx.globalAlpha=.45;
          ctx.beginPath();ctx.moveTo(0,0);
          for(let x=0;x<=520;x+=8){
            const h=(1-x/520)*(88-band*23+11*Math.sin(.043*x+band)+4*sRng());
            ctx.lineTo(x,-h);
          }
          ctx.fill();
        }
        for(let k=0;k<460;k++){
          const dep=sRng()**2;
          ctx.fillStyle=k%4?'#c0e5f5':'#fff4c8';
          ctx.globalAlpha=sRng()*.45;
          ctx.fillRect(sRng()*500,dep*320,3+dep*sRng()*38,1+dep*1.8);
        }
        ctx.restore();
      }
      for (let i = 0; i < 85; i++) {
        ctx.fillStyle = 'rgba(235, 250, 255, 0.32)';
        ctx.fillRect(sRng() * 1920, 546 + sRng() * 340, 22 + sRng() * 58, 2);
      }
    },
  });

  // 2. 2026.08 蓝调时刻（Blue Hour）深圳湾海天、暮空微星、对岸灯火与深圳湾大桥远影 (1920x1080)
  const blueHourBay = bakeAtelierLayer({
    seed: 20260816,
    paper: {
      baseColor: '#0a1428',
      tintColor: '#233f68',
      mode: 'cinema',
      grainStrength: 0.72,
      vignette: 0.28,
    },
    over2D: (ctx) => {
      const sky = ctx.createLinearGradient(0, 0, 0, 535);
      sky.addColorStop(0.0, '#060d1d');
      sky.addColorStop(0.42, '#112548');
      sky.addColorStop(0.76, '#2b4b76');
      sky.addColorStop(0.92, '#625e74');
      sky.addColorStop(1.0, '#a37568');
      ctx.fillStyle = sky;
      ctx.fillRect(0, 0, 1920, 535);

      // 蓝调深空悄然浮现的静谧初夜微星
      const starRng = createRng(20260888);
      for (let s = 0; s < 72; s++) {
        const sx = starRng() * 1920;
        const sy = 16 + starRng() * 270;
        const sr = 0.7 + starRng() * 1.4;
        ctx.fillStyle = s % 4 === 0 ? 'rgba(255, 240, 206, 0.65)' : 'rgba(214, 232, 255, 0.52)';
        ctx.beginPath();
        ctx.arc(sx, sy, sr, 0, TAU);
        ctx.fill();
      }

      // 山后薄暮余辉，用非常扁的色带勾出几缕晚霞。
      ctx.save();
      ctx.translate(435,506);ctx.scale(1,.29);
      const sunset = ctx.createRadialGradient(0,0,1,0,0,640);
      sunset.addColorStop(0,'rgba(255,156,110,.58)');
      sunset.addColorStop(1,'rgba(247,140,126,0)');
      ctx.fillStyle=sunset;ctx.fillRect(-640,-640,1280,1280);
      ctx.restore();
      for(let i=0;i<45;i++){
        const cx=starRng()*1920, cy=385+starRng()*123;
        ctx.fillStyle=i%2?'rgba(255,191,151,.09)':'rgba(45,43,86,.14)';
        ctx.beginPath();ctx.moveTo(cx-115,cy+1);
        ctx.quadraticCurveTo(cx-20,cy-4-starRng()*13,cx+120,cy-4);
        ctx.quadraticCurveTo(cx+2,cy+6,cx-115,cy+1);ctx.fill();
      }
      for(let x=0;x<1920;x+=8){
        const bh=22+11*Math.sin(x*.017)+Math.sin(x*.043)*7+starRng()*8;
        ctx.fillStyle='rgba(45,53,82,.62)';
        ctx.fillRect(x,535-bh,8,bh);
      }

      // 远景右侧微光起伏的深圳湾后海天际线剪影（柔和暖点，0 商业文字）
      ctx.fillStyle = 'rgba(15, 29, 54, 0.78)';
      const coastalSkyline = [
        [1560, 26, 56], [1592, 22, 82], [1622, 30, 108], [1660, 26, 72],
        [1695, 34, 92], [1740, 28, 66], [1778, 32, 78], [1820, 38, 54],
      ];
      for (const [bx, bw, bh] of coastalSkyline) {
        ctx.fillRect(bx, 534 - bh, bw, bh);
        ctx.fillStyle = 'rgba(255, 220, 148, 0.42)';
        for (let wy = 534 - bh + 8; wy < 528; wy += 12) {
          ctx.fillRect(bx + 5, wy, bw - 10, 2.2);
        }
        ctx.fillStyle = 'rgba(15, 29, 54, 0.78)';
      }

      // 远方【深圳湾大桥】标志性单柱斜塔斜拉桥优雅剪影、暖金桥灯与水面细碎倒影
      const bridgeY = 528;
      ctx.strokeStyle = 'rgba(182, 208, 238, 0.36)';
      ctx.lineWidth = 2.2;
      ctx.beginPath();
      ctx.moveTo(490, bridgeY + 1);
      ctx.quadraticCurveTo(1180, bridgeY - 7, 1890, bridgeY - 3);
      ctx.stroke();

      for (const tx of [1075, 1485]) {
        ctx.strokeStyle = 'rgba(214, 232, 252, 0.5)';
        ctx.lineWidth = 3.5;
        ctx.beginPath();
        ctx.moveTo(tx, bridgeY + 5);
        ctx.lineTo(tx - 12, bridgeY - 82);
        ctx.stroke();

        ctx.lineWidth = 1;
        ctx.strokeStyle = 'rgba(195, 220, 248, 0.28)';
        for (let c = 1; c <= 6; c++) {
          ctx.beginPath();
          ctx.moveTo(tx - 10, bridgeY - 76 + c * 7.2);
          ctx.lineTo(tx + c * 26, bridgeY - 3);
          ctx.moveTo(tx - 10, bridgeY - 76 + c * 7.2);
          ctx.lineTo(tx - c * 24, bridgeY - 3);
          ctx.stroke();
        }
      }

      // 对岸深蓝山影与绵延星点海岸灯火带
      ctx.fillStyle = '#0c1830';
      ctx.beginPath();
      ctx.moveTo(0, 536);
      ctx.quadraticCurveTo(360, 486, 790, 528);
      ctx.quadraticCurveTo(1380, 490, 1920, 536);
      ctx.closePath();
      ctx.fill();

      const rng = createRng(202608);
      for (let i = 0; i < 78; i++) {
        const lx = 60 + i * 23 + rng() * 10;
        const ly = 532 + (rng() - 0.5) * 4;
        ctx.fillStyle = i % 3 === 0 ? '#ffd58e' : '#a4ceff';
        ctx.globalAlpha = 0.38 + rng() * 0.52;
        ctx.fillRect(lx, ly, 2.6, 2.6);
      }
      ctx.globalAlpha = 1;

      // 蓝调时刻静谧深海与深圳湾大桥/对岸灯火柔和水面拖影
      const sea = ctx.createLinearGradient(0, 536, 0, 1080);
      sea.addColorStop(0.0, '#193258');
      sea.addColorStop(0.45, '#10213d');
      sea.addColorStop(1.0, '#070e1c');
      ctx.fillStyle = sea;
      ctx.fillRect(0, 536, 1920, 544);

      // 海湾沿岸灯光向下散成断续的金蓝色波纹，预烘焙以免闪烁。
      ctx.save();
      for(let index=0;index<85;index++){
        const x=45+index*22+rng()*14;
        const height=24+108*rng()**2;
        const hue=index%3===0?'#ffc186':index%3===1?'#9fd9ff':'#fff2cd';
        ctx.fillStyle=hue;
        ctx.globalAlpha=.7;
        ctx.fillRect(x,525-rng()*3,3+rng()*4,2);
        for(let j=0;j<22;j++){
          const d=j/22;
          ctx.globalAlpha=.07+.46*rng()*(1-d);
          const w=(3+rng()*14)*(1+d);
          ctx.fillRect(x-w*.5+(rng()-.5)*d*48,537+d*height,w,.9+rng()*1.8);
        }
      }
      ctx.restore();
      for (let r = 0; r < 34; r++) {
        const rx = 180 + rng() * 1580;
        const ry = 544 + rng() * 140;
        ctx.fillStyle = r % 2 === 0 ? 'rgba(255, 214, 146, 0.22)' : 'rgba(156, 198, 248, 0.16)';
        ctx.fillRect(rx, ry, 14 + rng() * 34, 2);
      }
    },
  });

  // 3. 望海翼高层房间全景落地窗、柔褶亚麻纱帘、左侧静谧暖落地灯与右侧圆茶几（含朝下双手机）前景静态层 (1920x1080)
  const hiltonRoomOverlay = bake2DLayer(1920, 1080, (ctx) => {
    const marginX = 96;
    const topY = 44;
    const floorY = 936;
    const winW = 1920 - marginX * 2;
    const winH = floorY - topY;

    // 室内顶部隐藏暖灯暗槽与两侧厚重织物墙面暗影
    ctx.fillStyle = '#0c1018';
    ctx.fillRect(0, 0, 1920, topY);
    ctx.fillRect(0, topY, marginX, winH);
    ctx.fillRect(1920 - marginX, topY, marginX, winH);

    // 两侧轻盈亚麻纱帘垂褶层次（多道柔褶立体高光）
    for (const side of [0, 1]) {
      const baseX = side === 0 ? marginX : 1920 - marginX - 66;
      const curtainGrad = ctx.createLinearGradient(baseX, 0, baseX + 66, 0);
      curtainGrad.addColorStop(side === 0 ? 0 : 1, 'rgba(16, 22, 34, 0.94)');
      curtainGrad.addColorStop(side === 0 ? 0.55 : 0.45, 'rgba(24, 34, 52, 0.48)');
      curtainGrad.addColorStop(side === 0 ? 1 : 0, 'rgba(30, 42, 62, 0.08)');
      ctx.fillStyle = curtainGrad;
      ctx.fillRect(baseX, topY, 66, winH);

      ctx.strokeStyle = 'rgba(148, 178, 218, 0.12)';
      ctx.lineWidth = 2;
      for (const offset of [16, 36]) {
        const fx = side === 0 ? baseX + offset : baseX + 66 - offset;
        ctx.beginPath();
        ctx.moveTo(fx, topY);
        ctx.lineTo(fx, floorY);
        ctx.stroke();
      }
    }

    // 室内深胡桃木地板与微弱海天月色漫反射
    const floorGrad = ctx.createLinearGradient(0, floorY, 0, 1080);
    floorGrad.addColorStop(0, '#1e191b');
    floorGrad.addColorStop(0.55, '#131013');
    floorGrad.addColorStop(1, '#09080b');
    ctx.fillStyle = floorGrad;
    ctx.fillRect(0, floorY, 1920, 1080 - floorY);

    // 落地窗极窄深钛灰铝合金外框与黄金分割双竖梃
    ctx.strokeStyle = '#1a2230';
    ctx.lineWidth = 13;
    ctx.strokeRect(marginX, topY, winW, winH);

    ctx.lineWidth = 7.5;
    for (const frac of [0.17, 0.83]) {
      const mx = marginX + winW * frac;
      ctx.beginPath();
      ctx.moveTo(mx, topY);
      ctx.lineTo(mx, floorY);
      ctx.stroke();

      // 窗梃侧面微弱海天蓝反光高光线
      ctx.strokeStyle = 'rgba(156, 192, 235, 0.24)';
      ctx.lineWidth = 1.2;
      ctx.beginPath();
      ctx.moveTo(mx + 4, topY);
      ctx.lineTo(mx + 4, floorY);
      ctx.stroke();
      ctx.strokeStyle = '#1a2230';
      ctx.lineWidth = 7.5;
    }

    // 玻璃斜向清透微反光带
    const glassSheen = ctx.createLinearGradient(marginX, topY, marginX + winW * 0.7, floorY);
    glassSheen.addColorStop(0, 'rgba(255, 244, 224, 0.08)');
    glassSheen.addColorStop(0.32, 'rgba(255, 244, 224, 0)');
    glassSheen.addColorStop(0.68, 'rgba(176, 212, 255, 0.06)');
    glassSheen.addColorStop(1, 'rgba(176, 212, 255, 0)');
    ctx.fillStyle = glassSheen;
    ctx.fillRect(marginX + 6, topY + 6, winW - 12, winH - 12);

    // 左侧静谧高端酒店暖光落地灯剪影（克制温柔平衡右侧茶几，不抢主视觉）
    const flX = 248;
    const flY = 768;
    const flGlow = ctx.createRadialGradient(flX, flY, 10, flX, flY, 215);
    flGlow.addColorStop(0, 'rgba(255, 210, 142, 0.34)');
    flGlow.addColorStop(0.55, 'rgba(245, 178, 98, 0.12)');
    flGlow.addColorStop(1, 'rgba(245, 178, 98, 0)');
    ctx.fillStyle = flGlow;
    ctx.beginPath();
    ctx.arc(flX, flY, 215, 0, TAU);
    ctx.fill();

    ctx.fillStyle = '#1a1719';
    ctx.fillRect(flX - 3, flY + 24, 6, 260);
    ctx.beginPath();
    ctx.ellipse(flX, 1046, 42, 10, 0, 0, TAU);
    ctx.fill();
    const flShade = ctx.createLinearGradient(flX, flY - 26, flX, flY + 28);
    flShade.addColorStop(0, '#46372d');
    flShade.addColorStop(0.65, '#8a694c');
    flShade.addColorStop(1, '#d9ab72');
    ctx.fillStyle = flShade;
    ctx.beginPath();
    ctx.moveTo(flX - 24, flY - 26);
    ctx.lineTo(flX + 24, flY - 26);
    ctx.lineTo(flX + 34, flY + 28);
    ctx.lineTo(flX - 34, flY + 28);
    ctx.closePath();
    ctx.fill();

    // 右下窗边胡桃木圆茶几与**两部屏幕朝下静置的智能手机**
    const tx = 1555;
    const ty = 918;
    ctx.fillStyle = '#161315';
    ctx.fillRect(tx - 12, ty + 16, 24, 146);
    ctx.fillStyle = '#252024';
    ctx.beginPath();
    ctx.ellipse(tx, ty, 158, 32, 0, 0, TAU);
    ctx.fill();
    ctx.strokeStyle = 'rgba(255, 216, 168, 0.24)';
    ctx.lineWidth = 1.6;
    ctx.stroke();

    // 两部手机屏幕完全朝下平放（背面朝上可见极小圆形镜头环微光，桌面绝无屏幕亮光）
    const phones = [
      { x: tx - 44, y: ty - 4, rot: -0.16, col: '#2c333f' },
      { x: tx + 32, y: ty + 3, rot: 0.21, col: '#3b3538' },
    ];
    for (const ph of phones) {
      ctx.save();
      ctx.translate(ph.x, ph.y);
      ctx.rotate(ph.rot);
      ctx.fillStyle = 'rgba(0, 0, 0, 0.55)';
      ctx.beginPath();
      ctx.roundRect(-27, -7, 54, 15, 4);
      ctx.fill();

      ctx.fillStyle = ph.col;
      ctx.strokeStyle = 'rgba(218, 226, 242, 0.44)';
      ctx.lineWidth = 1.2;
      ctx.beginPath();
      ctx.roundRect(-26, -9, 52, 14, 3.6);
      ctx.fill();
      ctx.stroke();

      ctx.strokeStyle = 'rgba(235, 240, 250, 0.56)';
      ctx.lineWidth = 1;
      ctx.beginPath();
      ctx.arc(-17, -4, 2.1, 0, TAU);
      ctx.arc(-11.5, -4, 2.1, 0, TAU);
      ctx.stroke();
      ctx.restore();
    }
  });

  return {
    summerBay,
    blueHourBay,
    hiltonRoomOverlay,
  };
}

/**
 * 绘制海上世界文化艺术中心实景 3/4 斜侧建筑群（参考真景俯斜视角：左翼长条白石体块与屋顶绿草坪、
 * 自左上斜倾至右下广场的 15 级斜侧纯白大阶梯、右侧面海大挑檐发光玻璃展厅、弧形海滨步道与草坪地灯，
 * 以及前景左侧标志性【红框几何雕塑 + 镜面不锈钢立牌 + 黑白鹅卵石槽】）
 */
function drawSeaWorldMonolithSign(ctx, { warm2024, blueHour2026, sub }) {
  // 紧贴左翼斜墙前方广场边缘，沿 3/4 斜侧步道走向摆放（完全复刻实景红框雕塑 + 镜面不锈钢立牌神韵）
  ctx.save();
  ctx.translate(182, 768);
  // 轻微向右下方倾斜的透视斜切，精准贴合左侧立面与海滨步道走向
  ctx.transform(1, 0.145, 0, 1, 0, 0);

  const night = blueHour2026;
  const hedgeDark = night > 0.5 ? '#152924' : '#355c3c';
  const hedgeMid = night > 0.5 ? '#1f3b32' : '#4d7a4a';
  const hedgeHi = night > 0.5 ? '#2d4e42' : '#719b5c';

  // 1. 立牌后方精致修剪的常绿灌木绿篱带（托出银镜金属质感）
  for (let i = 0; i < 16; i++) {
    const hx = 12 + i * 34;
    const hr = 24 + Math.sin(i * 1.9) * 5;
    ctx.fillStyle = i % 3 === 0 ? hedgeDark : i % 2 === 0 ? hedgeMid : hedgeHi;
    ctx.beginPath();
    ctx.ellipse(hx, -28 + (i % 2) * 3, hr * 1.15, hr * 0.85, 0, 0, TAU);
    ctx.fill();
  }

  // 2. 底座黑白双色鹅卵石饰槽（先铺深炭灰边槽，再密布白/黑细砾卵石）
  ctx.fillStyle = night > 0.5 ? '#1a2433' : '#4a525c';
  ctx.fillRect(-10, 96, 540, 20);
  const pebRng = createRng(1602);
  for (let p = 0; p < 128; p++) {
    const px = -4 + p * 4.18 + (pebRng() - 0.5) * 2.5;
    const py = 100 + pebRng() * 12;
    const isWhite = py < 107 ? (pebRng() > 0.25) : (pebRng() > 0.72);
    ctx.fillStyle = isWhite
      ? (night > 0.5 ? '#9fb2c8' : '#f2f0ea')
      : (night > 0.5 ? '#111824' : '#2d333b');
    ctx.beginPath();
    ctx.ellipse(px, py, 3.2 + pebRng() * 1.6, 2.0 + pebRng() * 0.9, pebRng(), 0, TAU);
    ctx.fill();
  }

  // 3. 左侧标志性朱红立体几何网格雕塑立柱（深厚红漆侧壁 + 镂空 X 交叉棱格）
  const redSide = night > 0.5 ? '#5e1a24' : '#8e1f22';
  const redFace = night > 0.5 ? '#872430' : '#c63232';
  const redHi = night > 0.5 ? '#a83340' : '#df4b46';
  // 右侧立体厚度边
  ctx.fillStyle = redSide;
  ctx.fillRect(54, -22, 18, 122);
  // 顶部受光面
  ctx.fillStyle = redHi;
  ctx.beginPath();
  ctx.moveTo(0, -24);
  ctx.lineTo(14, -30);
  ctx.lineTo(72, -30);
  ctx.lineTo(56, -24);
  ctx.closePath();
  ctx.fill();
  // 正面暗红深腔与两层朱红立体几何交叉棱架
  ctx.fillStyle = night > 0.5 ? '#351018' : '#581216';
  ctx.fillRect(0, -24, 56, 124);
  ctx.strokeStyle = redFace;
  ctx.lineWidth = 6.5;
  ctx.strokeRect(3, -21, 50, 118);
  ctx.lineWidth = 4.2;
  ctx.beginPath();
  // 中横梁与上下两格经典钻石交叉网格
  ctx.moveTo(3, 38);
  ctx.lineTo(53, 38);
  for (const [y0, y1] of [[-21, 38], [38, 97]]) {
    const ym = (y0 + y1) * 0.5;
    ctx.moveTo(3, y0);
    ctx.lineTo(53, y1);
    ctx.moveTo(53, y0);
    ctx.lineTo(3, y1);
    ctx.moveTo(28, y0);
    ctx.lineTo(53, ym);
    ctx.lineTo(28, y1);
    ctx.lineTo(3, ym);
    ctx.closePath();
  }
  ctx.stroke();

  // 4. 主体镜面不锈钢长条立牌（天空/树影/广场水平倒影渐变 + 金属斜向高光 + 立体字）
  const sx = 86;
  const sy = -10;
  const sw = 434;
  const sh = 108;

  // 镜面背板微弱投影
  ctx.fillStyle = 'rgba(14, 20, 30, 0.34)';
  ctx.fillRect(sx + 6, sy + 6, sw, sh);

  // 镜面不锈钢反射渐变（上反射天光，中映深绿树影，下映浅灰广场砖面）
  const steelGrad = ctx.createLinearGradient(sx, sy, sx, sy + sh);
  if (night > 0.5) {
    steelGrad.addColorStop(0.0, '#5a7394');
    steelGrad.addColorStop(0.36, '#364a66');
    steelGrad.addColorStop(0.42, '#1f2d3e');
    steelGrad.addColorStop(0.68, '#2d3f54');
    steelGrad.addColorStop(1.0, '#4d6078');
  } else if (warm2024 > 0.5) {
    steelGrad.addColorStop(0.0, '#e8e4da');
    steelGrad.addColorStop(0.38, '#b6b0a2');
    steelGrad.addColorStop(0.45, '#59584d');
    steelGrad.addColorStop(0.68, '#8a8576');
    steelGrad.addColorStop(1.0, '#cfc7b8');
  } else {
    steelGrad.addColorStop(0.0, '#e2ebf2');
    steelGrad.addColorStop(0.38, '#b3c0ca');
    steelGrad.addColorStop(0.45, '#4b5954');
    steelGrad.addColorStop(0.68, '#7a8784');
    steelGrad.addColorStop(1.0, '#c8cfd4');
  }
  ctx.fillStyle = steelGrad;
  ctx.fillRect(sx, sy, sw, sh);

  // 镜面斜向银白拉丝高光反射条纹
  ctx.save();
  ctx.beginPath();
  ctx.rect(sx, sy, sw, sh);
  ctx.clip();
  ctx.fillStyle = 'rgba(255, 255, 255, 0.22)';
  for (const [rx, rw] of [[sx + 38, 36], [sx + 162, 54], [sx + 298, 28], [sx + 372, 42]]) {
    ctx.beginPath();
    ctx.moveTo(rx, sy);
    ctx.lineTo(rx + rw, sy);
    ctx.lineTo(rx + rw - 46, sy + sh);
    ctx.lineTo(rx - 46, sy + sh);
    ctx.closePath();
    ctx.fill();
  }
  // 镜面竖向拼缝微线（真实三块大型不锈钢板拼接）
  ctx.strokeStyle = 'rgba(255, 255, 255, 0.28)';
  ctx.lineWidth = 1;
  for (const divX of [sx + 148, sx + 294]) {
    ctx.beginPath();
    ctx.moveTo(divX, sy);
    ctx.lineTo(divX, sy + sh);
    ctx.stroke();
  }
  ctx.restore();

  // 镜面不锈钢高亮倒角外框
  ctx.strokeStyle = night > 0.5 ? 'rgba(182, 208, 240, 0.6)' : 'rgba(255, 255, 255, 0.78)';
  ctx.lineWidth = 2;
  ctx.strokeRect(sx, sy, sw, sh);
  // 顶部与右侧不锈钢厚度亮边
  ctx.fillStyle = night > 0.5 ? '#8ca6c6' : '#eef2f5';
  ctx.fillRect(sx + sw, sy, 6, sh);

  // 蓝调夜景底部暖金洗墙灯柔光
  if (night > 0.35) {
    const upGlow = ctx.createLinearGradient(sx, sy + sh, sx, sy + 20);
    upGlow.addColorStop(0, `rgba(255, 214, 138, ${night * 0.36})`);
    upGlow.addColorStop(1, 'rgba(255, 214, 138, 0)');
    ctx.fillStyle = upGlow;
    ctx.fillRect(sx, sy + 20, sw, sh - 20);
  }

  // 立牌立体白色中英文馆名（100% 读取自 subtitles.js，零硬编码）
  const cnText = sub?.signage?.seaWorldCenter || '';
  const enText = sub?.signage?.seaWorldCenterEn || '';
  ctx.save();
  ctx.shadowColor = 'rgba(12, 18, 26, 0.62)';
  ctx.shadowBlur = 4;
  ctx.shadowOffsetX = 1.5;
  ctx.shadowOffsetY = 2;
  ctx.fillStyle = '#ffffff';
  ctx.textAlign = 'left';
  ctx.textBaseline = 'middle';
  ctx.font = `700 22px ${FONTS.serifSC}`;
  ctx.fillText(cnText, sx + 22, sy + 44);
  ctx.font = `600 9.8px ${FONTS.mono}`;
  ctx.fillStyle = 'rgba(248, 251, 255, 0.92)';
  ctx.fillText(enText, sx + 22, sy + 72);
  ctx.restore();

  // 右侧原创极简建筑方圆米字几何徽纹（呼应实景照片右侧几何图形构图，0 第三方商业商标字）
  const emX = sx + sw - 92;
  const emY = sy + 18;
  const emS = 72;
  ctx.save();
  ctx.strokeStyle = 'rgba(255, 255, 255, 0.9)';
  ctx.lineWidth = 2.4;
  ctx.strokeRect(emX, emY, emS, emS);
  ctx.beginPath();
  ctx.arc(emX + emS * 0.5, emY + emS * 0.5, emS * 0.5, 0, TAU);
  ctx.moveTo(emX, emY);
  ctx.lineTo(emX + emS, emY + emS);
  ctx.moveTo(emX + emS, emY);
  ctx.lineTo(emX, emY + emS);
  ctx.moveTo(emX + emS * 0.5, emY);
  ctx.lineTo(emX + emS * 0.5, emY + emS);
  ctx.moveTo(emX, emY + emS * 0.5);
  ctx.lineTo(emX + emS, emY + emS * 0.5);
  ctx.stroke();
  ctx.restore();

  ctx.restore();
}

/** 根据 3/4 斜侧大阶梯台阶序号（0=底端广场 .. 14=顶部屋顶花园）返回精确斜向踏面顶点与中点 */
function getObliqueStepMetrics(i, stepsCount = 15) {
  const frac = i / (stepsCount - 1);
  // 阶梯主轴从右下广场 (864, 886) 斜向攀升至左上屋顶花园 (516, 574)
  const flX = lerp(864, 516, frac);
  const flY = lerp(886, 574, frac);
  // 每一级踏面沿右上纵深方向伸展（与面海悬挑玻璃展厅立面平行，完美还原实景 3/4 斜侧建筑几何）
  const spanX = lerp(296, 224, frac);
  const spanY = lerp(-62, -46, frac);
  return {
    flX,
    flY,
    brX: flX + spanX,
    brY: flY + spanY,
    midX: flX + spanX * 0.5,
    midY: flY + spanY * 0.5,
  };
}

function drawSeaWorldArchitectureWorld(ctx, { warm2024, blueHour2026, pullbackU, sub }) {
  const night = blueHour2026;
  // 1. 蛇口海上世界滨海花岗岩半岛基座广场（完整承托整座建筑、斜侧大阶梯、绿地与红框镜面立牌，彻底杜绝建筑底部透海悬空）
  const promoCol = night > 0.5
    ? '#1a2a42'
    : warm2024 > 0.5
      ? '#dfd3c1'
      : '#e3e8ee';
  const plazaShade = night > 0.5
    ? '#132034'
    : warm2024 > 0.5
      ? '#cfc1ac'
      : '#cfd7e0';
  const seawallEdge = night > 0.5 ? '#2b405e' : '#a7b6c4';

  // 半岛滨海完整硬质广场陆地（后方紧贴深圳湾海平岸线 y≈712，前方沿实景弧形海堤曲线收边）
  const tracePeninsula = () => {
    ctx.beginPath();
    ctx.moveTo(-1800, 778);
    ctx.lineTo(135, 712);
    ctx.lineTo(1560, 686);
    ctx.quadraticCurveTo(1890, 708, 2120, 768);
    ctx.lineTo(3800, 792);
    ctx.lineTo(3800, 1480);
    ctx.lineTo(-1800, 1480);
    ctx.closePath();
  };
  const plazaGrad = ctx.createLinearGradient(0, 690, 0, 1180);
  plazaGrad.addColorStop(0.0, plazaShade);
  plazaGrad.addColorStop(0.32, promoCol);
  plazaGrad.addColorStop(1.0, night > 0.5 ? '#0f1a2c' : '#d6dde4');
  tracePeninsula();
  ctx.fillStyle = plazaGrad;
  ctx.fill();

  // 后方海堤岸线收边（干净分隔远方深圳湾碧海与文化艺术中心滨海广场）
  ctx.strokeStyle = seawallEdge;
  ctx.lineWidth = 4;
  ctx.beginPath();
  ctx.moveTo(-1800, 778);
  ctx.lineTo(135, 712);
  ctx.lineTo(1560, 686);
  ctx.quadraticCurveTo(1890, 708, 2120, 768);
  ctx.lineTo(3800, 792);
  ctx.stroke();

  // 裁切在广场陆地内绘制 3/4 斜侧花岗岩石板铺装分缝与建筑落地柔影
  ctx.save();
  tracePeninsula();
  ctx.clip();
  ctx.strokeStyle = night > 0.5 ? 'rgba(130, 162, 198, 0.14)' : 'rgba(84, 96, 112, 0.16)';
  ctx.lineWidth = 1.4;
  for (let gx = -900; gx <= 2600; gx += 120) {
    ctx.beginPath();
    ctx.moveTo(gx, 680);
    ctx.lineTo(gx + 340, 1380);
    ctx.stroke();
  }
  for (let gy = 720; gy <= 1220; gy += 46) {
    ctx.beginPath();
    ctx.moveTo(-1400, gy + 115);
    ctx.lineTo(3200, gy - 115);
    ctx.stroke();
  }

  // 广场前沿精致曲线滨海步道分界线（实景图 1 中紧邻大阶梯出口的弧形海滨漫步带）
  ctx.strokeStyle = night > 0.5 ? 'rgba(155, 185, 224, 0.25)' : 'rgba(128, 142, 158, 0.35)';
  ctx.lineWidth = 3;
  ctx.beginPath();
  ctx.moveTo(-1800, 945);
  ctx.lineTo(380, 916);
  ctx.quadraticCurveTo(960, 946, 1540, 886);
  ctx.lineTo(3800, 825);
  ctx.stroke();

  // 建筑底座投在石材广场上的柔和接地投影
  ctx.fillStyle = night > 0.5 ? 'rgba(6, 12, 24, 0.44)' : 'rgba(42, 56, 72, 0.18)';
  ctx.beginPath();
  ctx.moveTo(152, 716);
  ctx.lineTo(526, 796);
  ctx.lineTo(870, 916);
  ctx.lineTo(1205, 854);
  ctx.lineTo(1520, 766);
  ctx.lineTo(1510, 745);
  ctx.lineTo(152, 704);
  ctx.closePath();
  ctx.fill();
  ctx.restore();

  // 广场右侧倾斜绿意海滨坡地草坪（严密贴合在广场陆地上，呼应实景图 1 右下大草坪与景观地灯列）
  ctx.fillStyle = night > 0.5 ? '#1c3839' : warm2024 > 0.5 ? '#6e9664' : '#649e68';
  ctx.beginPath();
  ctx.moveTo(1185, 868);
  ctx.lineTo(1510, 762);
  ctx.lineTo(1895, 768);
  ctx.lineTo(1995, 845);
  ctx.lineTo(1365, 912);
  ctx.closePath();
  ctx.fill();
  // 草坪石材路缘边线
  ctx.strokeStyle = night > 0.5 ? 'rgba(148, 178, 212, 0.28)' : 'rgba(255, 255, 255, 0.55)';
  ctx.lineWidth = 2.2;
  ctx.stroke();

  // 蓝调时刻沿蛇口海岸广场弧线与草坪边缘亮起的精致点状暖金景观地灯串（还原实景图 1 夜景氛围）
  if (night > 0.25) {
    ctx.save();
    for (let d = 0; d < 18; d++) {
      const u = d / 17;
      const lx = lerp(890, 1820, u);
      const ly = lerp(924, 846, u) - Math.sin(u * Math.PI) * 14;
      const pinGlow = ctx.createRadialGradient(lx, ly, 1, lx, ly, 18);
      pinGlow.addColorStop(0, `rgba(255, 236, 174, ${night * 0.95})`);
      pinGlow.addColorStop(0.5, `rgba(255, 196, 102, ${night * 0.42})`);
      pinGlow.addColorStop(1, 'rgba(255, 180, 84, 0)');
      ctx.fillStyle = pinGlow;
      ctx.beginPath();
      ctx.arc(lx, ly, 18, 0, TAU);
      ctx.fill();
    }
    ctx.restore();
  }

  // 升空后拉时浮现的两侧亚热带海岸椰林与暖黄步道灯（严格避让中央斜侧建筑与大阶梯）
  if (pullbackU > 0.04) {
    for (let k = -4; k <= 8; k++) {
      if (k >= 0 && k <= 4) continue;
      const px = k < 0 ? 150 + k * 340 : 480 + k * 340;
      const py = k < 0 ? 928 : 856;
      ctx.strokeStyle = night > 0.5 ? '#0d1828' : '#354b44';
      ctx.lineCap = 'round';
      ctx.lineWidth = 11.5;
      ctx.beginPath();
      ctx.moveTo(px, py);
      ctx.quadraticCurveTo(px + 20, py - 95, px + 8, py - 178);
      ctx.stroke();

      ctx.lineWidth = 4.4;
      for (const ang of [-1.75, -1.32, -0.88, -0.42, 0.42, 0.88, 1.32, 1.75]) {
        const reach = 70 + Math.abs(Math.sin(ang * 2)) * 16;
        ctx.beginPath();
        ctx.moveTo(px + 8, py - 178);
        ctx.quadraticCurveTo(
          px + 8 + Math.sin(ang) * reach * 0.58,
          py - 192 - Math.cos(ang) * 12,
          px + 8 + Math.sin(ang) * reach,
          py - 154 + Math.abs(ang) * 8
        );
        ctx.stroke();
      }

      if (night > 0.35) {
        ctx.fillStyle = '#131e30';
        ctx.fillRect(px + 122, py - 52, 6, 44);
        ctx.fillStyle = '#facf88';
        ctx.fillRect(px + 118, py - 60, 14, 14);
        const lampGlow = ctx.createRadialGradient(px + 125, py - 52, 3, px + 125, py - 52, 74);
        lampGlow.addColorStop(0, `rgba(255, 214, 134, ${night * 0.86})`);
        lampGlow.addColorStop(1, 'rgba(255, 192, 98, 0)');
        ctx.fillStyle = lampGlow;
        ctx.beginPath();
        ctx.arc(px + 125, py - 52, 74, 0, TAU);
        ctx.fill();
      }
    }
  }

  // 现代主义纯白石材色调解算（盛夏炽白 / 初春暖米金 / 蓝调清冷月灰白）
  const whiteSun = night > 0.5 ? '#a2b7d1' : warm2024 > 0.5 ? '#fcf2df' : '#ffffff';
  const whiteMid = night > 0.5 ? '#7c93b0' : warm2024 > 0.5 ? '#ebe0cd' : '#eef2f6';
  const whiteShade = night > 0.5 ? '#4c6382' : warm2024 > 0.5 ? '#d6c6ae' : '#d2dce6';
  const roofGrass = night > 0.5 ? '#2c4f44' : warm2024 > 0.5 ? '#7ea85a' : '#73b358';
  const jointStroke = night > 0.5 ? 'rgba(30, 46, 70, 0.25)' : 'rgba(138, 152, 168, 0.32)';

  // === 2. 左后方退进的长条白色主展馆体块、屋顶绿色草坪露台与折面白色采光屋顶 ===
  // 屋顶绿植露台（连接左翼主馆与右侧悬挑展厅，标志性实景建筑特征）
  ctx.fillStyle = roofGrass;
  ctx.beginPath();
  ctx.moveTo(220, 488);
  ctx.lineTo(840, 424);
  ctx.lineTo(1140, 474);
  ctx.lineTo(548, 566);
  ctx.closePath();
  ctx.fill();

  // 左后屋顶洁白几何折面屋顶小展馆（呼应图 1 左上方折面屋顶）
  ctx.fillStyle = whiteSun;
  ctx.beginPath();
  ctx.moveTo(240, 482);
  ctx.lineTo(440, 426);
  ctx.lineTo(665, 456);
  ctx.lineTo(510, 514);
  ctx.closePath();
  ctx.fill();
  ctx.fillStyle = whiteShade;
  ctx.beginPath();
  ctx.moveTo(240, 482);
  ctx.lineTo(510, 514);
  ctx.lineTo(510, 558);
  ctx.lineTo(240, 520);
  ctx.closePath();
  ctx.fill();

  // 左翼正面斜侧延伸的白石长墙（与前景红框镜面立牌同一透视走向！）
  ctx.fillStyle = whiteMid;
  ctx.beginPath();
  ctx.moveTo(155, 502);
  ctx.lineTo(524, 574);
  ctx.lineTo(524, 796);
  ctx.lineTo(155, 718);
  ctx.closePath();
  ctx.fill();
  // 左翼白石立面现代竖缝格栅与阴影凹槽
  ctx.strokeStyle = jointStroke;
  ctx.lineWidth = 1.2;
  for (let s = 1; s < 10; s++) {
    const u = s / 10;
    const x = lerp(155, 524, u);
    ctx.beginPath();
    ctx.moveTo(x, lerp(502, 574, u));
    ctx.lineTo(x, lerp(718, 796, u));
    ctx.stroke();
  }
  ctx.fillStyle = night > 0.5 ? '#263954' : '#7b8fa3';
  ctx.beginPath();
  ctx.moveTo(245, 565);
  ctx.lineTo(392, 594);
  ctx.lineTo(392, 668);
  ctx.lineTo(245, 639);
  ctx.closePath();
  ctx.fill();

  // === 3. 右侧标志性【面海悬挑玻璃展厅】与底层通透门厅（图 1 视觉重心） ===
  // 底层退进阴影门厅与柔和暖光中庭
  ctx.fillStyle = night > 0.5 ? '#243a58' : '#4a6278';
  ctx.beginPath();
  ctx.moveTo(1062, 608);
  ctx.lineTo(1485, 540);
  ctx.lineTo(1485, 760);
  ctx.lineTo(1062, 826);
  ctx.closePath();
  ctx.fill();
  // 底层门厅玻璃通廊暖黄灯光（夜景中格外温暖迷人）
  const lobbyWarm = ctx.createLinearGradient(1070, 620, 1465, 760);
  lobbyWarm.addColorStop(0, night > 0.4 ? `rgba(255, 224, 152, ${night * 0.72})` : 'rgba(255, 238, 198, 0.28)');
  lobbyWarm.addColorStop(1, night > 0.4 ? `rgba(242, 184, 98, ${night * 0.36})` : 'rgba(186, 212, 232, 0.16)');
  ctx.fillStyle = lobbyWarm;
  ctx.beginPath();
  ctx.moveTo(1090, 628);
  ctx.lineTo(1460, 568);
  ctx.lineTo(1460, 756);
  ctx.lineTo(1090, 814);
  ctx.closePath();
  ctx.fill();
  // 底层大厅入口细柱列
  ctx.strokeStyle = whiteMid;
  ctx.lineWidth = 3;
  for (let c = 1; c <= 5; c++) {
    const u = c / 6;
    const cx = lerp(1090, 1460, u);
    ctx.beginPath();
    ctx.moveTo(cx, lerp(628, 568, u));
    ctx.lineTo(cx, lerp(814, 756, u));
    ctx.stroke();
  }

  // 右侧悬挑展厅左侧面（面向阶梯一侧的洁白立体斜墙）
  ctx.fillStyle = whiteShade;
  ctx.beginPath();
  ctx.moveTo(855, 456);
  ctx.lineTo(1054, 488);
  ctx.lineTo(1054, 646);
  ctx.lineTo(855, 610);
  ctx.closePath();
  ctx.fill();

  // 右侧悬挑展厅标志性折面倾斜屋顶（图 1 纯白斜坡几何屋顶）
  ctx.fillStyle = whiteSun;
  ctx.beginPath();
  ctx.moveTo(855, 456);
  ctx.lineTo(1322, 382);
  ctx.lineTo(1572, 424);
  ctx.lineTo(1054, 488);
  ctx.closePath();
  ctx.fill();

  // 右侧悬挑巨幅面海玻璃展厅主立面框架（白色框架 + 超大落地发光展厅玻璃幕墙）
  ctx.fillStyle = whiteMid;
  ctx.beginPath();
  ctx.moveTo(1054, 488);
  ctx.lineTo(1572, 424);
  ctx.lineTo(1572, 608);
  ctx.lineTo(1054, 672);
  ctx.closePath();
  ctx.fill();

  // 展厅内部超大通透观海玻璃窗（蓝调时刻亮起温暖通透的白色美术馆灯火，完美复刻图 1！）
  const traceCantileverGlass = () => {
    ctx.beginPath();
    ctx.moveTo(1078, 504);
    ctx.lineTo(1550, 446);
    ctx.lineTo(1550, 588);
    ctx.lineTo(1078, 646);
    ctx.closePath();
  };
  traceCantileverGlass();
  const galGrad = ctx.createLinearGradient(1078, 460, 1550, 620);
  if (night > 0.35) {
    galGrad.addColorStop(0.0, `rgba(255, 246, 218, ${0.42 + night * 0.5})`);
    galGrad.addColorStop(0.55, `rgba(242, 224, 186, ${0.34 + night * 0.44})`);
    galGrad.addColorStop(1.0, `rgba(188, 206, 228, ${0.32 + night * 0.3})`);
  } else {
    galGrad.addColorStop(0.0, '#5a7890');
    galGrad.addColorStop(0.55, '#86a6bc');
    galGrad.addColorStop(1.0, '#445e74');
  }
  ctx.fillStyle = galGrad;
  ctx.fill();

  // 展厅玻璃白色结构竖梃、中横梁与斜向天光反光
  ctx.save();
  traceCantileverGlass();
  ctx.clip();
  ctx.strokeStyle = whiteSun;
  ctx.lineWidth = 4.2;
  for (let m = 1; m <= 6; m++) {
    const u = m / 7;
    const mx = lerp(1078, 1550, u);
    ctx.beginPath();
    ctx.moveTo(mx, lerp(504, 446, u));
    ctx.lineTo(mx, lerp(646, 588, u));
    ctx.stroke();
  }
  ctx.lineWidth = 3.2;
  ctx.beginPath();
  ctx.moveTo(1078, 575);
  ctx.lineTo(1550, 517);
  ctx.stroke();
  // 玻璃轻盈斜反光
  ctx.fillStyle = 'rgba(255, 255, 255, 0.16)';
  ctx.beginPath();
  ctx.moveTo(1165, 480);
  ctx.lineTo(1265, 468);
  ctx.lineTo(1205, 645);
  ctx.lineTo(1105, 657);
  ctx.closePath();
  ctx.fill();
  ctx.restore();

  // 悬挑展厅下方深邃投影（营造真实轻盈悬浮感）
  ctx.fillStyle = 'rgba(18, 28, 44, 0.28)';
  ctx.beginPath();
  ctx.moveTo(1054, 672);
  ctx.lineTo(1572, 608);
  ctx.lineTo(1532, 636);
  ctx.lineTo(1062, 695);
  ctx.closePath();
  ctx.fill();

  // === 4. 核心主角：3/4 斜侧自左上屋顶花园直下右下广场的【15 级纯白大阶梯】 ===
  // 4A. 阶梯左侧标志性斜切纯白混凝土三角侧翼大墙（直接呼应图 1 & 图 2 的白色斜坡立面）
  ctx.fillStyle = whiteMid;
  ctx.beginPath();
  ctx.moveTo(516, 574);
  ctx.lineTo(864, 886);
  ctx.lineTo(864, 912);
  ctx.lineTo(516, 796);
  ctx.closePath();
  ctx.fill();
  ctx.strokeStyle = jointStroke;
  ctx.lineWidth = 1.2;
  for (let s = 1; s < 8; s++) {
    const u = s / 8;
    const x = lerp(516, 864, u);
    ctx.beginPath();
    ctx.moveTo(x, lerp(574, 886, u));
    ctx.lineTo(x, lerp(796, 912, u));
    ctx.stroke();
  }

  // 4B. 阶梯右侧阶梯状翠绿花池与修剪小灌木树冠（图 1 阶梯旁的层次感绿化）
  for (let p = 0; p < 5; p++) {
    const frac = 0.15 + p * 0.18;
    const m = getObliqueStepMetrics(frac * 14);
    const px = m.brX + 18;
    const py = m.brY + 14;
    ctx.fillStyle = whiteShade;
    ctx.beginPath();
    ctx.moveTo(px - 22, py - 12);
    ctx.lineTo(px + 34, py - 24);
    ctx.lineTo(px + 34, py + 18);
    ctx.lineTo(px - 22, py + 28);
    ctx.closePath();
    ctx.fill();
    ctx.fillStyle = night > 0.5 ? '#203c36' : '#4f8a58';
    for (let b = -1; b <= 1; b++) {
      ctx.beginPath();
      ctx.ellipse(px + 6 + b * 14, py - 18 - b * 4, 15, 11, 0, 0, TAU);
      ctx.fill();
    }
  }

  // 4C. 逐级绘制 15 级 3/4 斜侧纯白几何大阶梯（每级含亮踏面、垂直踢面、石材分缝与微投影）
  const stepsCount = 15;
  for (let i = stepsCount - 1; i >= 0; i--) {
    const m = getObliqueStepMetrics(i, stepsCount);
    const treadDepthX = 24;
    const treadDepthY = 14;
    const riserH = 22;

    // 阶梯水平踏面（斜向平行四边形）
    ctx.fillStyle = whiteSun;
    ctx.beginPath();
    ctx.moveTo(m.flX - treadDepthX, m.flY - treadDepthY);
    ctx.lineTo(m.brX - treadDepthX, m.brY - treadDepthY);
    ctx.lineTo(m.brX, m.brY);
    ctx.lineTo(m.flX, m.flY);
    ctx.closePath();
    ctx.fill();

    // 阶梯垂直踢面（微暗立体阴影）
    ctx.fillStyle = whiteShade;
    ctx.beginPath();
    ctx.moveTo(m.flX, m.flY);
    ctx.lineTo(m.brX, m.brY);
    ctx.lineTo(m.brX, m.brY + riserH);
    ctx.lineTo(m.flX, m.flY + riserH);
    ctx.closePath();
    ctx.fill();

    // 踏面前沿极细阴影线与石板分缝
    ctx.strokeStyle = jointStroke;
    ctx.lineWidth = 1.1;
    ctx.beginPath();
    ctx.moveTo(m.flX, m.flY);
    ctx.lineTo(m.brX, m.brY);
    ctx.stroke();
    for (let j = 1; j < 6; j++) {
      const jf = j / 6;
      const jx = lerp(m.flX, m.brX, jf);
      const jy = lerp(m.flY, m.brY, jf);
      ctx.beginPath();
      ctx.moveTo(jx, jy);
      ctx.lineTo(jx, jy + riserH);
      ctx.stroke();
    }
  }

  // 阶梯左右两侧极简拉丝不锈钢与透明玻璃斜向扶手栏杆
  const topStep = getObliqueStepMetrics(14, stepsCount);
  const botStep = getObliqueStepMetrics(0, stepsCount);
  ctx.strokeStyle = night > 0.5 ? 'rgba(195, 218, 245, 0.58)' : 'rgba(128, 144, 160, 0.65)';
  ctx.lineWidth = 2.4;
  for (const [x0, y0, x1, y1] of [
    [topStep.flX, topStep.flY - 26, botStep.flX, botStep.flY - 26],
    [topStep.brX, topStep.brY - 26, botStep.brX, botStep.brY - 26],
  ]) {
    ctx.beginPath();
    ctx.moveTo(x0, y0);
    ctx.lineTo(x1, y1);
    ctx.stroke();
    for (let p = 0; p <= 5; p++) {
      const pf = p / 5;
      const rx = lerp(x0, x1, pf);
      const ry = lerp(y0, y1, pf);
      ctx.beginPath();
      ctx.moveTo(rx, ry);
      ctx.lineTo(rx, ry + 26);
      ctx.stroke();
    }
  }
}

export function renderAt(ctx, clock, layers, sub) {
  const { localBar, t } = clock;

  // 1. Bar 69–70 (localBar 0..1.0)：非线性过渡静谧黑屏呼吸 2 秒（克制上浮 + 底部细金线舒展）
  if (localBar < 1.0) {
    ctx.fillStyle = '#06080e';
    ctx.fillRect(0, 0, 1920, 1080);
    const inU = smoothstep(0.08, 0.42, localBar);
    const outU = smoothstep(0.74, 0.98, localBar);
    const capAlpha = inU * (1 - outU);
    drawCenteredCaption(ctx, sub.captions.shekouTransition, {
      y: 540,
      size: 35,
      alpha: capAlpha,
      offsetY: lerp(14, 0, easeOutCubic(inU)) - outU * 7,
      scale: lerp(0.986, 1.0, easeOutCubic(inU)),
      underline: easeOutCubic(smoothstep(0.18, 0.56, localBar)) * (1 - outU),
      underlineWidth: 150,
    });
    return;
  }

  // 时空与光线状态参数解算
  const warm2024 = smootherstep(2.85, 3.45, localBar);
  const pullbackU = smootherstep(5.0, 7.12, localBar);
  const blueHour2026 = smootherstep(4.85, 6.75, localBar);

  // 指数平滑缩放曲线保证 2.5D 一镜到底升空后拉视觉匀速自然（初始以 1.46x 宏伟近景构图，让主楼右侧自然微出画幅、凸显建筑体量与人物真实比例）
  const worldScale = Math.exp(lerp(Math.log(1.46), Math.log(0.245), pullbackU));
  const worldPanX = lerp(248, -335, pullbackU);
  const worldPanY = lerp(-138, 248, pullbackU);

  // 第 0 层：远景深圳湾海天背景（轻微高度视差且微幅放大消除顶部边缘空隙，从盛夏晴海 -> 初春暖阳 -> 2026 蓝调海湾平滑叠化）
  const skyShiftY = lerp(0, 32, pullbackU);
  ctx.save();
  ctx.translate(960, 540 + skyShiftY * 0.4);
  ctx.scale(1.032, 1.032);
  ctx.translate(-960, -540);
  ctx.drawImage(layers.blueHourBay, 0, 0);
  if (blueHour2026 < 0.995) {
    ctx.save();
    ctx.globalAlpha = 1 - blueHour2026;
    ctx.drawImage(layers.summerBay, 0, 0);
    if (warm2024 > 0.01) {
      // 2024.03 初春暖金斜阳滤色晕染
      const springWash = ctx.createLinearGradient(0, 0, 1920, 1080);
      springWash.addColorStop(0, `rgba(255, 198, 122, ${warm2024 * 0.32})`);
      springWash.addColorStop(1, `rgba(232, 152, 88, ${warm2024 * 0.22})`);
      ctx.fillStyle = springWash;
      ctx.fillRect(0, 0, 1920, 1080);
    }
    ctx.restore();
  }
  ctx.restore();

  // 海面微风细浪波纹
  ctx.save();
  ctx.strokeStyle = blueHour2026 > 0.5
    ? 'rgba(168, 206, 255, 0.16)'
    : 'rgba(255, 252, 240, 0.28)';
  ctx.lineWidth = 1.3;
  for (let w = 0; w < 18; w++) {
    const wy = 556 + w * 18;
    const wx = ((w * 217 + t * 18) % 1920);
    ctx.beginPath();
    ctx.moveTo(wx - 48, wy);
    ctx.lineTo(wx + 48, wy);
    ctx.stroke();
  }
  ctx.restore();

  // 第 1 层：2.5D 世界空间——3/4 斜侧海上世界文化艺术中心、镜面立牌与错位站立的双时空身影/命运微光
  withCameraTransform(
    ctx,
    { zoom: worldScale, panX: worldPanX, panY: worldPanY },
    (g) => {
      drawSeaWorldArchitectureWorld(g, { warm2024, blueHour2026, pullbackU, sub });

      // 两人错位站立在斜侧大阶梯相邻两级踏面上（第 9 级辣条 vs 第 4 级十五，水平错开 168px、纵向错开 106px，绝不重合）
      const latiaoStep = getObliqueStepMetrics(9, 15);
      const shiwuStep = getObliqueStepMetrics(4, 15);
      const latiaoX = latiaoStep.midX - 10;
      const latiaoY = latiaoStep.midY + 2;
      const shiwuX = shiwuStep.midX + 18;
      const shiwuY = shiwuStep.midY + 2;
      const bridgeMidX = (latiaoX + shiwuX) * 0.5;
      const bridgeMidY = (latiaoY + shiwuY) * 0.5 - 72;

      if (localBar < 3.0) {
        // Bar 70–72 (`2022.07`)：辣条独自从右下广场拾级而上，停在斜侧阶梯中上段（第 9 级）临海吹风
        const walkU = smootherstep(1.06, 2.32, localBar);
        const gx = lerp(1150, latiaoX, walkU);
        const gy = lerp(902, latiaoY, smoothstep(0.1, 0.94, walkU));
        drawCharacter(g, 'latiao', {
          x: gx,
          y: gy,
          scale: 0.48,
          season: 'late_summer_shekou',
          action: walkU < 0.96 ? 'walk' : 'stand',
          facing: walkU < 0.96 ? -1 : 1,
          wind: 0.56,
          t,
        });
      } else if (localBar < 5.38) {
        // Bar 72–74.38 (`2024.03`)：双重曝光！2022 的辣条化作琥珀色半透明光影残影停留在第 9 级台阶
        const figureAlpha = 1 - smoothstep(4.85, 5.35, localBar);

        g.save();
        g.globalCompositeOperation = 'screen';
        const aura = g.createRadialGradient(latiaoX, latiaoY - 82, 4, latiaoX, latiaoY - 82, 68);
        aura.addColorStop(0, `rgba(255, 224, 152, ${0.46 * figureAlpha})`);
        aura.addColorStop(1, 'rgba(255, 192, 98, 0)');
        g.fillStyle = aura;
        g.beginPath();
        g.arc(latiaoX, latiaoY - 82, 68, 0, TAU);
        g.fill();
        g.restore();

        drawCharacter(g, 'latiao', {
          x: latiaoX,
          y: latiaoY,
          scale: 0.48,
          season: 'late_summer_shekou',
          style: 'amber_ghost',
          action: 'stand',
          facing: 1,
          alpha: figureAlpha * 0.92,
          wind: 0.48,
          t,
        });

        // 2024.03 的十五独自从右下海滨广场走上斜侧阶梯，驻足在与辣条错开数级的第 4 级台阶上（清晰错位不重合）
        const boyWalkU = smootherstep(3.04, 4.28, localBar);
        const bx = lerp(1248, shiwuX, boyWalkU);
        const by = lerp(914, shiwuY, smoothstep(0.1, 0.94, boyWalkU));
        drawCharacter(g, 'shiwu', {
          x: bx,
          y: by,
          scale: 0.50,
          season: 'early_spring',
          backHair: 'long',
          action: boyWalkU < 0.97 ? 'walk' : 'stand',
          facing: -1,
          alpha: figureAlpha,
          wind: 0.42,
          t,
        });

        // 跨时空感应瞬间（localBar >= 4.22）：一道温润金色命运光弧与涟漪在两人错开的台阶之间轻轻相连
        if (localBar >= 4.22) {
          const pulseU = clamp((localBar - 4.22) / 1.12, 0, 1);
          const fadeOut = 1 - smoothstep(0.68, 1.0, pulseU);
          g.save();
          g.globalCompositeOperation = 'screen';
          g.globalAlpha = fadeOut;

          // 连接两人错位身影的柔和金色命运丝线弧光
          g.strokeStyle = 'rgba(255, 232, 158, 0.85)';
          g.lineWidth = 2.6;
          g.beginPath();
          g.moveTo(latiaoX + 8, latiaoY - 82);
          g.quadraticCurveTo(bridgeMidX, bridgeMidY - 38, shiwuX - 8, shiwuY - 86);
          g.stroke();

          for (let ring = 0; ring < 3; ring++) {
            const ru = clamp((pulseU - ring * 0.16) / 0.84, 0, 1);
            if (ru <= 0) continue;
            g.strokeStyle = `rgba(255, 232, 162, ${(1 - ru) * 0.8})`;
            g.lineWidth = 2.6 - ru * 1.4;
            g.beginPath();
            g.ellipse(bridgeMidX, bridgeMidY, 24 + ru * 195, (24 + ru * 195) * 0.42, -0.18, 0, TAU);
            g.stroke();
          }

          for (const [fx, fy, rad, intensity] of [[latiaoX, latiaoY - 82, 58, 0.72], [shiwuX, shiwuY - 86, 46, 0.46]]) {
            const core = g.createRadialGradient(fx, fy, 2, fx, fy, rad);
            core.addColorStop(0, `rgba(255, 253, 235, ${intensity})`);
            core.addColorStop(0.38, `rgba(255, 222, 136, ${intensity * 0.85})`);
            core.addColorStop(1, 'rgba(255, 186, 84, 0)');
            g.fillStyle = core;
            g.beginPath();
            g.arc(fx, fy, rad, 0, TAU);
            g.fill();
          }
          g.restore();
        }
      }

      // Bar 74.0–80 (`localBar >= 4.85`)：两道过去微光从两人各自错开的台阶位置亮起，在高空拉升与望海翼相拥时缓缓沿阶梯靠拢融为一点温暖灯火
      if (localBar >= 4.85) {
        const beaconAlpha = smoothstep(4.85, 5.22, localBar);
        const mergeU = smootherstep(6.25, 8.35, localBar);
        const points = [
          [lerp(latiaoX, bridgeMidX, mergeU), lerp(latiaoY - 76, bridgeMidY + 12, mergeU)],
          [lerp(shiwuX, bridgeMidX, mergeU), lerp(shiwuY - 76, bridgeMidY + 12, mergeU)],
        ];
        g.save();
        g.globalAlpha = beaconAlpha;
        for (const [lx, ly] of points) {
          const warmHalo = g.createRadialGradient(lx, ly, 4, lx, ly, 114);
          warmHalo.addColorStop(0.0, 'rgba(255, 250, 224, 0.96)');
          warmHalo.addColorStop(0.24, 'rgba(255, 198, 92, 0.86)');
          warmHalo.addColorStop(0.55, 'rgba(244, 152, 58, 0.36)');
          warmHalo.addColorStop(1.0, 'rgba(244, 148, 52, 0)');
          g.fillStyle = warmHalo;
          g.beginPath();
          g.arc(lx, ly, 114, 0, TAU);
          g.fill();

          g.save();
          g.globalCompositeOperation = 'screen';
          const screenCore = g.createRadialGradient(lx, ly, 2, lx, ly, 72);
          screenCore.addColorStop(0.0, '#fffef2');
          screenCore.addColorStop(0.45, 'rgba(255, 218, 126, 0.82)');
          screenCore.addColorStop(1.0, 'rgba(255, 178, 72, 0)');
          g.fillStyle = screenCore;
          g.beginPath();
          g.arc(lx, ly, 72, 0, TAU);
          g.fill();
          g.restore();

          g.strokeStyle = 'rgba(255, 248, 222, 0.88)';
          g.lineWidth = 2.6;
          g.beginPath();
          g.moveTo(lx - 24, ly);
          g.lineTo(lx + 24, ly);
          g.moveTo(lx, ly - 24);
          g.lineTo(lx, ly + 24);
          g.stroke();
        }
        g.restore();
      }
    }
  );

  // 第 2 层：2.5D “穿窗入室”过渡与望海翼高层房间落地窗前景 (Bar 74.8 -> 80)
  const windowEnterU = smootherstep(5.55, 7.12, localBar);
  if (windowEnterU > 0.005) {
    // 深圳湾夜空升起漫天金色星尘星河 (Bar 76.25 -> 80)
    const stardustAlpha = smoothstep(7.25, 9.0, localBar);
    if (stardustAlpha > 0.01) {
      drawFloatingStardust(ctx, t, {
        x: 105,
        y: 52,
        w: 1710,
        h: 730,
        count: 135,
        palette: ['#fff6dc', '#ffd88a', '#ffbe66'],
        driftY: -24,
        sizeRange: [1.5, 4.8],
        alpha: stardustAlpha * 0.96,
        seed: 202608,
      });
    }

    // 镜头向后退过玻璃瞬间的清透双层折射掠光
    const glassPassFlash = Math.sin(clamp((windowEnterU - 0.18) / 0.55, 0, 1) * Math.PI);
    if (glassPassFlash > 0.01) {
      const sheen = ctx.createLinearGradient(0, 0, 1920, 1080);
      sheen.addColorStop(0.35, 'rgba(200, 226, 255, 0)');
      sheen.addColorStop(0.5, `rgba(235, 245, 255, ${glassPassFlash * 0.22})`);
      sheen.addColorStop(0.65, 'rgba(200, 226, 255, 0)');
      ctx.fillStyle = sheen;
      ctx.fillRect(0, 0, 1920, 1080);
    }

    // 窗框从镜头外 2.35 倍放大向内平滑收拢定格为 1.0 全景落地窗
    const roomZoom = lerp(1.62, 1.0, smootherstep(5.55,6.53,localBar));
    withCameraTransform(ctx, { zoom: roomZoom, anchorX: 960, anchorY: 510 }, (g) => {
      g.save();
      g.globalAlpha = smoothstep(0.05, 0.55, windowEnterU);

      // 落地窗框、纱帘、木地板、左侧落地灯与右侧圆茶几（含两部屏幕朝下静置的手机）
      g.drawImage(layers.hiltonRoomOverlay, 0, 0);

      // 前景室内逆光剪影：十五与辣条在全景落地窗前额头轻靠、紧紧相拥
      drawCouple(g, {
        x: 960,
        y: 968,
        scale: 1.28,
        season: 'late_summer_shekou',
        style: 'sunset_impasto',
        interaction: 'window_embrace',
        t,
      });

      g.restore();
    });
  }

  // 第 3 层：海天线逐行温柔叙事字幕（恢复原版舒缓逐行节拍并拉足完整阅读时长 3.72s）-> 深圳湾夜空金色星尘终极生日祝福（3.03s）
  if (localBar > 7.34) {
    ctx.save();
    ctx.translate(960, 294);
    ctx.scale(1, 0.38);
    const wash = ctx.createRadialGradient(0, 0, 44, 0, 0, 740);
    wash.addColorStop(0, 'rgba(4,10,27,.77)');
    wash.addColorStop(1, 'rgba(4,10,27,0)');
    ctx.globalAlpha = smoothstep(7.34, 7.66, localBar);
    ctx.fillStyle = wash;
    ctx.fillRect(-750, -750, 1500, 1500);
    ctx.restore();
  }
  if (localBar >= 7.42 && localBar < 9.28) {
    const lines = sub.captions.shekouNarrativeLines || [];
    const outU = smoothstep(8.98, 9.28, localBar);
    lines.forEach((line, idx) => {
      const inU = smoothstep(7.42 + idx * 0.24, 7.82 + idx * 0.24, localBar);
      const a = inU * (1 - outU);
      drawCenteredCaption(ctx, line, {
        y: 238 + idx * 54,
        size: 33,
        alpha: a,
        offsetY: lerp(14, 0, easeOutCubic(inU)) - outU * 8,
        scale: lerp(0.99, 1.0, easeOutCubic(inU)),
      });
    });
  }

  if (localBar >= 9.48) {
    const enterProgress = clamp((localBar - 9.48) / 0.84, 0, 1);
    drawBirthdayBlessingBlock(ctx, {
      dateText: sub.captions.birthdayDate,
      headline: sub.getBirthdayHeadline(),
      promise: sub.captions.birthdayPromise,
      extraLoveNote: sub.captions.extraLoveNote,
      alpha: smoothstep(9.48, 9.66, localBar),
      enterProgress,
      centerY: 294,
    });
  }

  // 尾拍温柔渐暗黑屏，衔接片尾悉尼彩蛋磁带倒带
  const outroFade = smoothstep(10.72, 10.995, localBar);
  if (outroFade > 0.01) {
    ctx.fillStyle = `rgba(6, 8, 12, ${outroFade})`;
    ctx.fillRect(0, 0, 1920, 1080);
  }
}
