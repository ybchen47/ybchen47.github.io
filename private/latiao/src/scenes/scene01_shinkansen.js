/**
 * 【全片画质精修 · 第 1 批】第 01 幕：ひかり号新干线重逢与抵达东京 (`src/scenes/scene01_shinkansen.js`)
 * Bar 4–8 (8.0s, 2024.08)
 *
 * 分镜与显性交通节点（严格读取自 `subtitles.signage`）：
 * - Bar 4–5：【新大阪】高架站台钢结构天棚、接触网与安全门，象牙白双群青带流线新干线（点阵屏 `HIKARI / ひかり`）驶离，窗内辣条独自托腮远望；
 * - Bar 5–6：停靠【名古屋】站台（对向停靠列车、站台钢梁、贩卖机剪影与盲道砖），背着双肩包的十五走入车厢与惊喜挥手的辣条重逢落座；
 * - Bar 6–7：车窗化作流动剧场版画框——立体新海诚积云、东西阴阳面覆雪富士山、静冈层叠茶园与传统瓦顶农舍、东京都心大厦与精细红白东京铁塔依次掠过；
 * - Bar 7–8：抵达丸之内经典辰野式红砖白石双八角穹顶【東京】站与银杏晴空广场，两人并肩步入东京街头。
 */

import { TAU, clamp, lerp, smoothstep, smootherstep, createRng } from '../beat/timeline.js';
import { bakeAtelierLayer } from '../kit/atelier.js';
import { bake2DLayer } from '../kit/cache.js';
import { drawMountFuji, drawTokyoTower, drawVolumetricCloud } from '../kit/landmarks.js';
import { drawTransitSignboard } from '../kit/typography.js';
import { drawShinkansenWindowFrame } from '../main/camera.js';
import { drawCharacter, drawCouple } from '../rig/couple.js';

/** 绘制丸之内建筑群中一棵枝繁叶茂的夏日银杏/榉树树冠 */
function paintBoulevardTree(ctx, x, baseY, scale = 1, seed = 101) {
  const rng = createRng(seed);
  ctx.save();
  ctx.translate(x, baseY);
  ctx.scale(scale, scale);

  // 树干与主枝
  ctx.fillStyle = '#5e4638';
  ctx.beginPath();
  ctx.moveTo(-14, 0);
  ctx.quadraticCurveTo(-8, -90, -10, -175);
  ctx.lineTo(10, -175);
  ctx.quadraticCurveTo(8, -90, 14, 0);
  ctx.closePath();
  ctx.fill();
  ctx.strokeStyle = '#5e4638';
  ctx.lineWidth = 7;
  ctx.beginPath();
  ctx.moveTo(0, -140);
  ctx.lineTo(-42, -198);
  ctx.moveTo(0, -148);
  ctx.lineTo(44, -206);
  ctx.stroke();

  // 多层次受光树冠叶团（暗绿底 -> 翠绿中调 -> 日光嫩黄绿高光）
  const clusters = [
    [-55, -210, 56, '#396b45'], [52, -216, 58, '#386743'], [0, -255, 68, '#3f764b'],
    [-72, -182, 42, '#4a854e'], [70, -184, 44, '#447c4b'], [-28, -242, 54, '#5a9952'],
    [32, -236, 52, '#549250'], [0, -198, 56, '#4f8c4f'], [-46, -256, 38, '#7ab85a'],
    [14, -278, 42, '#86c25f'], [48, -252, 34, '#79b658'],
  ];
  for (const [cx, cy, r, col] of clusters) {
    ctx.fillStyle = col;
    ctx.beginPath();
    ctx.arc(cx, cy, r, 0, TAU);
    ctx.fill();
  }
  // 细碎夏日叶隙阳光点染
  ctx.fillStyle = 'rgba(218, 242, 144, 0.55)';
  for (let i = 0; i < 22; i++) {
    const lx = (rng() - 0.5) * 145;
    const ly = -295 + rng() * 115;
    ctx.beginPath();
    ctx.ellipse(lx, ly, 7 + rng() * 6, 4 + rng() * 3, rng() * Math.PI, 0, TAU);
    ctx.fill();
  }
  ctx.restore();
}

export function initScene() {
  // 1. 【新大阪】高架站台钢结构天棚与远景大阪天际线（离屏预烘焙）
  const shinOsakaBg = bakeAtelierLayer({
    seed: 20240800,
    paper: {
      baseColor: '#5697d8',
      tintColor: '#edf5fc',
      mode: 'watercolor',
      grainStrength: 0.62,
      vignette: 0.14,
    },
    under2D: (ctx) => {
      const sky = ctx.createLinearGradient(0, 0, 0, 720);
      sky.addColorStop(0.0, '#367bc4');
      sky.addColorStop(0.58, '#87c0ee');
      sky.addColorStop(1.0, '#eef7fd');
      ctx.fillStyle = sky;
      ctx.fillRect(0, 0, 1920, 740);
    },
    over2D: (ctx) => {
      // 远空立体白云
      drawVolumetricCloud(ctx, 1490, 290, 0.92, { alpha: 0.94 });
      drawVolumetricCloud(ctx, 560, 325, 0.68, { alpha: 0.85 });

      // 站台高架外远景淡青蓝大阪都市高楼群剪影
      const skyline = [
        [60, 110, 195], [185, 84, 155], [290, 130, 235], [440, 96, 175],
        [720, 120, 220], [860, 88, 165], [1080, 140, 250], [1250, 95, 185],
        [1560, 135, 240], [1720, 125, 205],
      ];
      for (const [bx, bw, bh] of skyline) {
        const g = ctx.createLinearGradient(0, 620 - bh, 0, 620);
        g.addColorStop(0, '#96b4d2');
        g.addColorStop(1, '#c5d8ea');
        ctx.fillStyle = g;
        ctx.fillRect(bx, 620 - bh, bw, bh);
        ctx.fillStyle = 'rgba(240, 248, 255, 0.42)';
        for (let wy = 632 - bh; wy < 605; wy += 18) {
          ctx.fillRect(bx + 10, wy, bw - 20, 5);
        }
      }

      // 高架混凝土隔音护墙
      ctx.fillStyle = '#bcc4cc';
      ctx.fillRect(0, 608, 1920, 108);
      ctx.fillStyle = '#9aa4b0';
      ctx.fillRect(0, 608, 1920, 8);

      // 顶部现代化新干线大跨度斜桁架遮雨棚、采光天窗与荧光灯槽
      const roofGrad = ctx.createLinearGradient(0, 0, 0, 162);
      roofGrad.addColorStop(0, '#2e3946');
      roofGrad.addColorStop(0.65, '#465464');
      roofGrad.addColorStop(1, '#617080');
      ctx.fillStyle = roofGrad;
      ctx.fillRect(0, 0, 1920, 144);

      // 采光天窗透光条与暖白站台灯带
      for (let i = 0; i < 6; i++) {
        const sx = 80 + i * 320;
        ctx.fillStyle = 'rgba(218, 238, 255, 0.36)';
        ctx.fillRect(sx, 22, 220, 34);
        ctx.fillStyle = 'rgba(255, 248, 228, 0.85)';
        ctx.fillRect(sx + 35, 118, 150, 7);
      }
      // 钢结构交叉屋顶桁架
      ctx.strokeStyle = '#333e4c';
      ctx.lineWidth = 3.5;
      for (let x = 0; x < 1920; x += 96) {
        ctx.beginPath();
        ctx.moveTo(x, 68);
        ctx.lineTo(x + 48, 142);
        ctx.lineTo(x + 96, 68);
        ctx.stroke();
      }
      ctx.fillStyle = '#36414f';
      ctx.fillRect(0, 140, 1920, 14);

      // 高空架空接触网与绝缘子横线
      ctx.strokeStyle = 'rgba(62, 74, 88, 0.55)';
      ctx.lineWidth = 2;
      ctx.beginPath();
      ctx.moveTo(0, 292);
      ctx.lineTo(1920, 292);
      ctx.moveTo(0, 308);
      ctx.lineTo(1920, 308);
      ctx.stroke();
      for (let w = 80; w < 1920; w += 180) {
        ctx.beginPath();
        ctx.moveTo(w, 292);
        ctx.lineTo(w, 308);
        ctx.stroke();
      }
    },
  });

  // 2. 【名古屋】站台窗外景致（对向列车、自动贩卖机剪影、长椅与钢柱，预烘焙供 Bar 5–6 窗内使用）
  const nagoyaWindowBg = bake2DLayer(1520, 740, (ctx) => {
    const sky = ctx.createLinearGradient(0, 0, 0, 560);
    sky.addColorStop(0, '#4d91d4');
    sky.addColorStop(0.68, '#b9dcf5');
    sky.addColorStop(1, '#edf5fb');
    ctx.fillStyle = sky;
    ctx.fillRect(0, 0, 1520, 740);

    // 站台上方大跨度钢结构雨棚与采光格
    ctx.fillStyle = '#475361';
    ctx.fillRect(0, 0, 1520, 102);
    ctx.strokeStyle = '#313c48';
    ctx.lineWidth = 3;
    for (let x = 0; x < 1520; x += 84) {
      ctx.beginPath();
      ctx.moveTo(x, 12);
      ctx.lineTo(x + 42, 96);
      ctx.lineTo(x + 84, 12);
      ctx.stroke();
    }
    for (let l = 110; l < 1460; l += 290) {
      ctx.fillStyle = 'rgba(255, 250, 232, 0.9)';
      ctx.fillRect(l, 88, 128, 7);
    }

    // 对向站台停靠的新干线白蓝车厢剪影（营造繁忙交通枢纽真实感）
    ctx.fillStyle = '#edf1f5';
    ctx.fillRect(0, 395, 1520, 125);
    ctx.fillStyle = '#1b4f9c';
    ctx.fillRect(0, 466, 1520, 14);
    ctx.fillRect(0, 486, 1520, 6);
    ctx.fillStyle = '#425b78';
    for (let wx = 40; wx < 1480; wx += 116) {
      ctx.beginPath();
      ctx.roundRect(wx, 415, 74, 38, 9);
      ctx.fill();
    }

    // 本侧名古屋站台地面、盲道黄砖块、立柱与候车长椅/无标自动贩卖机
    const floorGrad = ctx.createLinearGradient(0, 520, 0, 740);
    floorGrad.addColorStop(0, '#d8d2c6');
    floorGrad.addColorStop(1, '#bfb7a8');
    ctx.fillStyle = floorGrad;
    ctx.fillRect(0, 520, 1520, 220);

    // 站台拼接地砖透视线
    ctx.strokeStyle = 'rgba(130, 122, 110, 0.25)';
    ctx.lineWidth = 1.5;
    for (let tx = 0; tx < 1520; tx += 95) {
      ctx.beginPath();
      ctx.moveTo(tx, 520);
      ctx.lineTo(tx - 40, 740);
      ctx.stroke();
    }
    // 醒目黄色凸点盲道带
    ctx.fillStyle = '#e4ba44';
    ctx.fillRect(0, 560, 1520, 14);
    ctx.fillStyle = 'rgba(176, 132, 26, 0.45)';
    for (let dx = 12; dx < 1510; dx += 18) {
      ctx.fillRect(dx, 563, 7, 8);
    }

    // 站台双根金属包裹结构柱（带暗青装饰条）
    for (const px of [240, 1210]) {
      const colGrad = ctx.createLinearGradient(px, 0, px + 56, 0);
      colGrad.addColorStop(0, '#8d96a1');
      colGrad.addColorStop(0.45, '#d5dce3');
      colGrad.addColorStop(1, '#717b87');
      ctx.fillStyle = colGrad;
      ctx.fillRect(px, 98, 56, 445);
      ctx.fillStyle = '#1b4f9c';
      ctx.fillRect(px, 305, 56, 14);
    }

    // 左侧日式站台候车长椅与色彩丰富的无品牌自动饮品贩卖机（0 商标文字）
    ctx.fillStyle = '#536273';
    ctx.beginPath();
    ctx.roundRect(350, 472, 175, 16, 4);
    ctx.fill();
    ctx.fillStyle = '#384350';
    ctx.fillRect(368, 488, 8, 42);
    ctx.fillRect(496, 488, 8, 42);

    ctx.fillStyle = '#e8ecf0';
    ctx.beginPath();
    ctx.roundRect(1025, 355, 108, 175, 6);
    ctx.fill();
    ctx.fillStyle = '#2c3d52';
    ctx.fillRect(1035, 368, 88, 84);
    // 柔和彩色饮品罐色块排布（完全无任何文字或品牌商标）
    const canCols = ['#52b7e8', '#f2994a', '#70c276', '#f26b7a', '#f7d154', '#a48ee6'];
    for (let row = 0; row < 3; row++) {
      for (let col = 0; col < 5; col++) {
        ctx.fillStyle = canCols[(row * 5 + col) % canCols.length];
        ctx.fillRect(1042 + col * 15, 376 + row * 25, 10, 16);
      }
    }
    ctx.fillStyle = '#36414f';
    ctx.fillRect(1038, 478, 82, 34);
  });

  // 3. 窗外流动的 2680px 剧场版日本八月盛夏晴空积云、富士山、静冈茶园农舍与东京铁塔长卷
  const windowPanorama = bakeAtelierLayer({
    width: 2680,
    height: 760,
    seed: 20240801,
    paper: {
      baseColor: '#4c90d4',
      tintColor: '#edf6fc',
      mode: 'watercolor',
      grainStrength: 0.68,
      vignette: 0.1,
    },
    under2D: (ctx, w, h) => {
      const sky = ctx.createLinearGradient(0, 0, 0, h * 0.8);
      sky.addColorStop(0.0, '#276dc0');
      sky.addColorStop(0.45, '#5ca2e4');
      sky.addColorStop(0.82, '#b8ddf7');
      sky.addColorStop(1.0, '#f3f9fe');
      ctx.fillStyle = sky;
      ctx.fillRect(0, 0, w, h);
    },
    over2D: (ctx, w, h) => {
      const groundY = 582;

      // 新海诚式高耸立体盛夏入道云团（单路径双色厚涂，绝无半透明重叠圆环）
      drawVolumetricCloud(ctx, 410, 265, 1.18, { alpha: 0.96 });
      drawVolumetricCloud(ctx, 1485, 250, 1.12, { alpha: 0.95 });
      drawVolumetricCloud(ctx, 1930, 235, 0.96, { alpha: 0.92 });
      drawVolumetricCloud(ctx, 2460, 260, 0.88, { alpha: 0.9 });

      // 河谷上空零散的高层薄云，从蓝天过渡到远山。
      const valley = createRng(10254);
      for (let n = 0; n < 85; n++) {
        const x = valley()*w, y = 30 + valley()*440, length = 28 + valley()*210;
        ctx.fillStyle='rgba(249,249,247,.075)';
        ctx.beginPath();
        ctx.moveTo(x,y);
        ctx.quadraticCurveTo(x+length*.5,y-5-valley()*5,x+length,y-6);
        ctx.quadraticCurveTo(x+length*.3,y+3,x,y);
        ctx.fill();
      }
      // 多层山麓，山体之间保留浅色的空气层。
      function ridge(base, height, color, phase, depth) {
        const face = ctx.createLinearGradient(0,base-height,0,base+depth);
        face.addColorStop(0,color); face.addColorStop(1,'#bed7d9');
        ctx.fillStyle=face;
        ctx.beginPath(); ctx.moveTo(0,base+depth);
        for(let x=0; x<=w+8; x+=7){
          const wave = Math.sin(x*.013+phase)*.38+Math.sin(x*.027+phase)*.15+Math.cos(x*.007+phase)*.4;
          ctx.lineTo(x,base-height*wave-valley()*6);
        }
        ctx.lineTo(w,base+depth); ctx.fill();
      }
      ridge(432,72,'#8eb3d9',0,115);
      // 东海道新干线绝美视角：立体阴阳面 + 宝永山肩脊 + 云带覆雪富士山
      drawMountFuji(ctx, 975, groundY + 18, 960, 375);

      // 山脊上自然的融雪纹理、云带与散射光。
      for(let i=0;i<64;i++){
        const u=valley()*2-1, y=242+valley()*58;
        const x=975+u*(42+(y-232)*.54);
        ctx.fillStyle=u>0?'rgba(101,147,188,.16)':'rgba(150,197,224,.17)';
        ctx.beginPath(); ctx.moveTo(x,y);
        ctx.lineTo(x+7,y+15);ctx.lineTo(x+u*(21+valley()*34),y+50+valley()*28);
        ctx.fill();
      }
      for(const [cx,cy,rx] of [[690,402,182],[1205,462,216],[979,418,83]]){
        for(let j=0;j<48;j++){
          const u=valley()*2-1;
          ctx.fillStyle='rgba(241,249,255,.14)';
          ctx.beginPath(); ctx.ellipse(cx+rx*u,cy+8*valley(),12+valley()*40,2+(1-u*u)*valley()*15,0,0,TAU);ctx.fill();
        }
      }
      ridge(505,66,'#67979e',4.1,90);
      for(let x=0;x<1790;x+=8+valley()*20){
        const base=562+13*Math.sin(x*.018), bw=10+21*valley(), bh=12+valley()*35;
        ctx.fillStyle=valley()>.5?'#c6cfc4':'#a9bdba';
        ctx.fillRect(x,base-bh,bw,bh);
        ctx.fillStyle='#798e92';ctx.fillRect(x-2,base-bh,bw+4,3);
        for(let j=4;j<bw-4;j+=8)ctx.fillRect(x+j,base-bh+7,4,5);
      }
      // 富士山前爱鹰山脉远青黛山脊（增强三层空间透视）
      const foothillGrad = ctx.createLinearGradient(0, 485, 0, groundY + 10);
      foothillGrad.addColorStop(0, '#5a817e');
      foothillGrad.addColorStop(1, '#759c86');
      ctx.fillStyle = foothillGrad;
      ctx.beginPath();
      ctx.moveTo(0, groundY);
      ctx.quadraticCurveTo(280, 500, 620, 542);
      ctx.quadraticCurveTo(960, 560, 1340, 512);
      ctx.quadraticCurveTo(1560, 516, 1780, 568);
      ctx.lineTo(1780, h);
      ctx.lineTo(0, h);
      ctx.closePath();
      ctx.fill();

      // 静冈层叠翡翠茶园丘陵（多色等高线茶垄弧纹 + 防风松林 + 传统日式瓦顶民居）
      const teaHillGrad = ctx.createLinearGradient(0, 520, 0, h);
      teaHillGrad.addColorStop(0, '#6ba65c');
      teaHillGrad.addColorStop(0.55, '#558e4d');
      teaHillGrad.addColorStop(1, '#3d6f3d');
      ctx.fillStyle = teaHillGrad;
      ctx.beginPath();
      ctx.moveTo(0, groundY - 12);
      ctx.quadraticCurveTo(440, groundY - 46, 980, groundY - 4);
      ctx.quadraticCurveTo(1420, groundY - 36, 1765, groundY + 10);
      ctx.lineTo(1765, h);
      ctx.lineTo(0, h);
      ctx.closePath();
      ctx.fill();

      // 细腻茶垄绿色波浪等高线
      ctx.strokeStyle = 'rgba(156, 208, 114, 0.48)';
      ctx.lineWidth = 4.5;
      for (let r = 0; r < 6; r++) {
        const ry = groundY - 16 + r * 16;
        ctx.beginPath();
        ctx.moveTo(0, ry);
        ctx.quadraticCurveTo(440, ry - 26 + r * 3, 980, ry + 8);
        ctx.quadraticCurveTo(1380, ry - 18, 1720, ry + 14);
        ctx.stroke();
      }

      for(let i=0;i<485;i++){
        const x=valley()*1745, y=537+19*Math.sin(x*.007)+valley()*25;
        const r=3+valley()*11;
        ctx.fillStyle=['#4a7d67','#427561','#648e66','#82a269'][i%4];
        ctx.beginPath();ctx.ellipse(x,y,r,r*(1+valley()*.97),0,0,TAU);ctx.fill();
      }

      // 散落于静冈茶园山脚的传统日式瓦顶白墙农舍与庭院柏树
      const farmHouses = [
        [285, 578, 1.0], [362, 586, 0.85], [645, 588, 0.95], [1265, 576, 1.05], [1345, 585, 0.88],
      ];
      for (const [hx, hy, sc] of farmHouses) {
        ctx.save();
        ctx.translate(hx, hy);
        ctx.scale(sc, sc);
        // 洁白灰泥外墙与木格拉窗
        ctx.fillStyle = '#f5f0e4';
        ctx.fillRect(-24, -22, 48, 22);
        ctx.fillStyle = '#5c4b3f';
        ctx.fillRect(-15, -16, 10, 9);
        ctx.fillRect(5, -16, 10, 9);
        // 青灰歇山瓦屋顶
        ctx.fillStyle = '#404c5c';
        ctx.beginPath();
        ctx.moveTo(-32, -20);
        ctx.lineTo(-18, -36);
        ctx.lineTo(18, -36);
        ctx.lineTo(32, -20);
        ctx.closePath();
        ctx.fill();
        ctx.strokeStyle = '#9aa6b4';
        ctx.lineWidth = 1.5;
        ctx.beginPath();
        ctx.moveTo(-18, -36);
        ctx.lineTo(18, -36);
        ctx.stroke();
        // 屋旁小树丛
        ctx.fillStyle = '#33623a';
        ctx.beginPath();
        ctx.arc(32, -10, 12, 0, TAU);
        ctx.arc(42, -6, 9, 0, TAU);
        ctx.fill();
        ctx.restore();
      }

      // 近郊逐渐增高的楼房，避免城市与田野在接缝处突然分断。
      for(let x=1510;x<2680;x+=24+valley()*15){
        const bh=20+valley()*(34+clamp((x-1510)/240)*128);
        ctx.fillStyle=valley()>.65?'#c9d4d8':'#a3b8c7';
        ctx.fillRect(x,592-bh,40,bh);
        ctx.fillStyle='#8398a6';
        for(let y=600-bh;y<580;y+=15)ctx.fillRect(x+5,y,31,6);
      }
      // 后段：层叠大气透视东京都心摩天楼群 + 精细红白东京铁塔
      // 远景淡雾高楼
      const farCity = [
        [1760, 76, 190], [1850, 92, 245], [1960, 84, 210], [2065, 78, 175],
        [2245, 96, 260], [2355, 88, 230], [2460, 110, 275], [2580, 90, 200],
      ];
      for (const [bx, bw, bh] of farCity) {
        ctx.fillStyle = '#9db7d2';
        ctx.fillRect(bx, groundY - bh + 22, bw, bh);
      }

      // 中景精细玻璃幕墙与立体受光摩天楼群
      const midCity = [
        { x: 1785, w: 92, h: 215, c1: '#7e99b5', c2: '#5d7794', spire: false },
        { x: 1892, w: 112, h: 278, c1: '#8ba7c4', c2: '#627e9c', spire: true },
        { x: 2016, w: 84, h: 192, c1: '#8c9eb0', c2: '#647689', spire: false },
        { x: 2258, w: 122, h: 295, c1: '#82a0bf', c2: '#5a7899', spire: true },
        { x: 2394, w: 102, h: 242, c1: '#94aac0', c2: '#6c8299', spire: false },
        { x: 2510, w: 118, h: 205, c1: '#7d97b2', c2: '#5b7490', spire: false },
      ];
      for (const b of midCity) {
        const by = groundY - b.h + 24;
        // 左侧受光幕墙 + 右侧背光立体面
        ctx.fillStyle = b.c1;
        ctx.fillRect(b.x, by, b.w * 0.72, b.h);
        ctx.fillStyle = b.c2;
        ctx.fillRect(b.x + b.w * 0.72, by, b.w * 0.28, b.h);
        // 楼顶退台设备层
        ctx.fillStyle = b.c2;
        ctx.fillRect(b.x + b.w * 0.16, by - 14, b.w * 0.54, 14);
        if (b.spire) {
          ctx.strokeStyle = '#d6e3f0';
          ctx.lineWidth = 2;
          ctx.beginPath();
          ctx.moveTo(b.x + b.w * 0.42, by - 14);
          ctx.lineTo(b.x + b.w * 0.42, by - 46);
          ctx.stroke();
        }
        // 晴空玻璃窗反光带
        ctx.fillStyle = 'rgba(232, 245, 255, 0.46)';
        for (let wy = by + 14; wy < groundY + 12; wy += 18) {
          ctx.fillRect(b.x + 8, wy, b.w * 0.58, 7);
        }
      }

      // 升级后的精细日间红白交叉桁架东京铁塔
      drawTokyoTower(ctx, 2155, groundY + 20, 365, false);

      // 东京都心高架桥与前景绿化护坡带
      ctx.fillStyle = '#aeb6be';
      ctx.fillRect(1750, groundY + 2, 930, 18);
      ctx.fillStyle = '#8b949e';
      for (let px = 1785; px < 2670; px += 92) {
        ctx.fillRect(px, groundY + 20, 16, 48);
      }

      const fgGrass = ctx.createLinearGradient(0, groundY + 14, 0, h);
      fgGrass.addColorStop(0, '#5a8d54');
      fgGrass.addColorStop(1, '#3a623b');
      ctx.fillStyle = fgGrass;
      ctx.fillRect(0, groundY + 18, w, h - groundY);
      // 弧形茶垄逐渐加宽，受光面与阴面错开，留出暖色田埂。
      for(let j=0;j<9;j++){
        const y=598+j*9+j*j*1.4;
        for(const [offset,col] of [[6,'#39674a'],[0,'#7fa644'],[-4,'#b6c95e']]){
          ctx.strokeStyle=col;ctx.lineWidth=offset<0?2+j*.32:5+j;
          ctx.beginPath();ctx.moveTo(0,y+offset);
          for(let x=0;x<w+12;x+=12)ctx.lineTo(x,y+offset+Math.sin(x*.007+j*.1)*(7+j*1.7));
          ctx.stroke();
        }
      }
      for(let j=0;j<1600;j++){
        const x=valley()*w,y=605+valley()*120;
        ctx.fillStyle=j%3?'rgba(245,237,141,.3)':'rgba(34,85,65,.36)';
        ctx.fillRect(x,y,1+valley()*7,1.8);
      }
    },
  });

  // 4. 丸之内经典辰野式红砖白石双八角穹顶【東京】站与银杏晴空广场 (1920x1080)
  const tokyoBrickStation = bakeAtelierLayer({
    seed: 20240819,
    paper: {
      baseColor: '#5c9de0',
      tintColor: '#f6efe4',
      mode: 'watercolor',
      grainStrength: 0.66,
      vignette: 0.14,
    },
    under2D: (ctx) => {
      const sky = ctx.createLinearGradient(0, 0, 0, 792);
      sky.addColorStop(0.0, '#3a80c9');
      sky.addColorStop(0.45, '#8ac3f0');
      sky.addColorStop(0.82, '#e2f1fc');
      sky.addColorStop(1.0, '#eff6fa');
      ctx.fillStyle = sky;
      ctx.fillRect(0, 0, 1920, 795);
    },
    over2D: (ctx) => {
      // 1. 晴朗夏日白云与背景中隐约衬托古今对话的丸之内淡蓝玻璃摩天楼群
      drawVolumetricCloud(ctx, 430, 155, 0.78, { alpha: 0.92 });
      drawVolumetricCloud(ctx, 1480, 145, 0.85, { alpha: 0.94 });

      const marunouchiBg = [
        [20, 145, 310], [450, 165, 330], [1310, 175, 350], [1740, 155, 315],
      ];
      for (const [bx, bw, bh] of marunouchiBg) {
        const bgGrad = ctx.createLinearGradient(0, 390 - bh, 0, 790);
        bgGrad.addColorStop(0, 'rgba(148, 184, 218, 0.55)');
        bgGrad.addColorStop(1, 'rgba(202, 224, 242, 0.32)');
        ctx.fillStyle = bgGrad;
        ctx.fillRect(bx, 390 - bh, bw, bh + 400);
        ctx.fillStyle = 'rgba(244, 250, 255, 0.38)';
        for (let wy = 402 - bh; wy < 765; wy += 18) {
          ctx.fillRect(bx + 12, wy, bw - 24, 6);
        }
      }

      // 2. 两翼标志性八角形石板铜肋大穹顶（北口 & 南口）
      const paintOctagonalDome = (cx) => {
        ctx.save();
        // 八角形青灰石板折线穹顶（左明右暗多面体受光）
        const domeFacets = [
          { pts: [[-155, 332], [-96, 188], [-38, 188], [-62, 332]], col: '#5a6b7d' },
          { pts: [[-62, 332], [-38, 188], [38, 188], [62, 332]], col: '#475768' },
          { pts: [[62, 332], [38, 188], [96, 188], [155, 332]], col: '#34414f' },
        ];
        for (const f of domeFacets) {
          ctx.fillStyle = f.col;
          ctx.beginPath();
          f.pts.forEach(([px, py], i) => (i === 0 ? ctx.moveTo(cx + px, py) : ctx.lineTo(cx + px, py)));
          ctx.closePath();
          ctx.fill();
        }
        // 铜绿脊肋与白色顶部铁艺花饰栏杆
        ctx.strokeStyle = '#89b4a8';
        ctx.lineWidth = 3.2;
        for (const [bx, tx] of [[-155, -96], [-62, -38], [62, 38], [155, 96]]) {
          ctx.beginPath();
          ctx.moveTo(cx + bx, 332);
          ctx.lineTo(cx + tx, 188);
          ctx.stroke();
        }
        ctx.fillStyle = '#e6e0d2';
        ctx.fillRect(cx - 102, 180, 204, 10);
        // 穹顶冠刹尖顶
        ctx.fillStyle = '#476862';
        ctx.beginPath();
        ctx.moveTo(cx - 48, 180);
        ctx.lineTo(cx, 134);
        ctx.lineTo(cx + 48, 180);
        ctx.closePath();
        ctx.fill();
        ctx.strokeStyle = '#d8b464';
        ctx.lineWidth = 3;
        ctx.beginPath();
        ctx.moveTo(cx, 134);
        ctx.lineTo(cx, 114);
        ctx.stroke();

        // 穹顶斜面上古典白色花岗岩牛眼圆形老虎窗（Dormer Windows）
        for (const dx of [-95, 0, 95]) {
          ctx.fillStyle = '#efe9dc';
          ctx.beginPath();
          ctx.arc(cx + dx, 272, 18, 0, TAU);
          ctx.fill();
          ctx.fillStyle = '#2d3b4a';
          ctx.beginPath();
          ctx.arc(cx + dx, 272, 12, 0, TAU);
          ctx.fill();
          ctx.strokeStyle = '#f5f0e6';
          ctx.lineWidth = 1.6;
          ctx.beginPath();
          ctx.moveTo(cx + dx - 11, 272);
          ctx.lineTo(cx + dx + 11, 272);
          ctx.moveTo(cx + dx, 261);
          ctx.lineTo(cx + dx, 283);
          ctx.stroke();
        }

        // 穹顶下方白色古典石柱栏板檐口
        ctx.fillStyle = '#f2ece0';
        ctx.fillRect(cx - 166, 326, 332, 14);
        for (let b = -152; b <= 152; b += 16) {
          ctx.fillStyle = '#dcd4c5';
          ctx.fillRect(cx + b - 3, 312, 6, 14);
        }
        ctx.fillStyle = '#f2ece0';
        ctx.fillRect(cx - 160, 308, 320, 5);
        ctx.restore();
      };
      paintOctagonalDome(280);
      paintOctagonalDome(1640);

      // 3. 中央皇室专用口经典折线曼萨德青灰坡顶与白石脊饰
      ctx.fillStyle = '#3f4f60';
      ctx.beginPath();
      ctx.moveTo(675, 328);
      ctx.lineTo(755, 162);
      ctx.lineTo(1165, 162);
      ctx.lineTo(1245, 328);
      ctx.closePath();
      ctx.fill();
      // 坡顶高光左侧斜坡与石板瓦线
      ctx.fillStyle = '#526578';
      ctx.beginPath();
      ctx.moveTo(675, 328);
      ctx.lineTo(755, 162);
      ctx.lineTo(845, 162);
      ctx.lineTo(790, 328);
      ctx.closePath();
      ctx.fill();
      ctx.fillStyle = '#89b4a8';
      ctx.fillRect(752, 155, 416, 8);
      // 两侧红砖阁楼连廊坡顶
      ctx.fillStyle = '#475869';
      ctx.fillRect(442, 282, 240, 54);
      ctx.fillRect(1238, 282, 240, 54);
      // 坡顶小老虎窗
      for (const lx of [505, 562, 620, 1300, 1358, 1415]) {
        ctx.fillStyle = '#eee8db';
        ctx.fillRect(lx - 11, 294, 22, 28);
        ctx.fillStyle = '#2d3b4a';
        ctx.fillRect(lx - 7, 300, 14, 18);
      }

      // 4. 主建筑赤红砖立面（带细密横砖缝纹理、微暖受光渐变与白花岗岩古典柱式）
      const brickGrad = ctx.createLinearGradient(0, 330, 0, 792);
      brickGrad.addColorStop(0.0, '#b54c38');
      brickGrad.addColorStop(0.5, '#a13e2d');
      brickGrad.addColorStop(1.0, '#883224');
      ctx.fillStyle = brickGrad;
      ctx.fillRect(88, 332, 1744, 460);

      // 细微红砖砌体水平线与色调起伏（彻底告别色块简笔画感）
      ctx.fillStyle = 'rgba(72, 20, 14, 0.14)';
      for (let by = 342; by < 788; by += 10) {
        ctx.fillRect(88, by, 1744, 1.5);
      }

      // 中央主入口与两翼突出塔楼立体投影
      ctx.fillStyle = 'rgba(54, 18, 14, 0.18)';
      ctx.fillRect(434, 332, 16, 460);
      ctx.fillRect(1470, 332, 16, 460);
      ctx.fillRect(674, 332, 16, 460);
      ctx.fillRect(1232, 332, 16, 460);

      // 标志性“辰野式”白色花岗岩水平腰线、齿状挑檐与转角隅石 (Quoins)
      ctx.fillStyle = '#f2ece0';
      for (const [sy, sh] of [[332, 14], [462, 12], [608, 14], [776, 18]]) {
        ctx.fillRect(84, sy, 1752, sh);
        ctx.fillStyle = 'rgba(116, 102, 88, 0.35)';
        ctx.fillRect(84, sy + sh, 1752, 3);
        ctx.fillStyle = '#f2ece0';
      }
      // 檐口精致齿饰 (Dentils)
      for (let dx = 94; dx < 1825; dx += 18) {
        ctx.fillRect(dx, 346, 9, 6);
      }

      // 关键转角处的交替白石隅石砌块
      for (const qx of [88, 422, 686, 1218, 1482, 1816]) {
        for (let qy = 352; qy < 772; qy += 28) {
          ctx.fillStyle = '#efe9dc';
          ctx.fillRect(qx - 8, qy, 16, 14);
        }
      }

      // 中央主入口宏伟古典三角形花岗岩山花门廊 (Pediment)
      ctx.fillStyle = '#f2ece0';
      ctx.beginPath();
      ctx.moveTo(745, 344);
      ctx.lineTo(960, 266);
      ctx.lineTo(1175, 344);
      ctx.closePath();
      ctx.fill();
      ctx.fillStyle = '#a44130';
      ctx.beginPath();
      ctx.moveTo(785, 334);
      ctx.lineTo(960, 280);
      ctx.lineTo(1135, 334);
      ctx.closePath();
      ctx.fill();
      // 山花内古典浮雕圆徽饰（纯装饰花环，无文字）
      ctx.strokeStyle = '#efe7d6';
      ctx.lineWidth = 3.5;
      ctx.beginPath();
      ctx.arc(960, 314, 15, 0, TAU);
      ctx.stroke();

      // 三层精致古典木框多格玻璃窗与底层半圆石砌大拱廊
      const colPositions = [180, 280, 380, 515, 610, 760, 860, 960, 1060, 1160, 1310, 1405, 1540, 1640, 1740];
      for (const wx of colPositions) {
        const isCenter = Math.abs(wx - 960) < 160;
        // 3层矩形带白石过梁窗
        ctx.fillStyle = '#efe9dc';
        ctx.fillRect(wx - 24, 368, 48, 8);
        ctx.fillStyle = '#334c66';
        ctx.fillRect(wx - 20, 376, 40, 68);
        // 窗格十字白棂与晴空反光
        ctx.fillStyle = 'rgba(186, 222, 248, 0.32)';
        ctx.fillRect(wx - 18, 378, 16, 30);
        ctx.strokeStyle = '#f2ece0';
        ctx.lineWidth = 2;
        ctx.strokeRect(wx - 20, 376, 40, 68);
        ctx.beginPath();
        ctx.moveTo(wx, 376);
        ctx.lineTo(wx, 444);
        ctx.moveTo(wx - 20, 410);
        ctx.lineTo(wx + 20, 410);
        ctx.stroke();

        // 2层经典半圆拱窗 + 白色拱心石 (Keystone) + 暖黄室内微光
        ctx.fillStyle = '#2d4156';
        ctx.beginPath();
        ctx.roundRect(wx - 23, 492, 46, 98, [23, 23, 0, 0]);
        ctx.fill();
        const winGlow = ctx.createLinearGradient(wx, 492, wx, 590);
        winGlow.addColorStop(0, 'rgba(155, 202, 238, 0.36)');
        winGlow.addColorStop(1, 'rgba(255, 214, 146, 0.42)');
        ctx.fillStyle = winGlow;
        ctx.beginPath();
        ctx.roundRect(wx - 19, 496, 38, 90, [19, 19, 0, 0]);
        ctx.fill();
        ctx.strokeStyle = '#f2ece0';
        ctx.lineWidth = 2.6;
        ctx.beginPath();
        ctx.roundRect(wx - 23, 492, 46, 98, [23, 23, 0, 0]);
        ctx.stroke();
        // 拱心白石
        ctx.fillStyle = '#f6f1e6';
        ctx.fillRect(wx - 6, 486, 12, 12);
        // 细白窗棂
        ctx.lineWidth = 1.6;
        ctx.beginPath();
        ctx.moveTo(wx, 494);
        ctx.lineTo(wx, 590);
        ctx.moveTo(wx - 21, 538);
        ctx.lineTo(wx + 21, 538);
        ctx.stroke();

        // 底层高大拱券入口（带室内暖灯柔光与悬挂复古宫灯）
        const archW = isCenter ? 62 : 52;
        ctx.fillStyle = '#232b36';
        ctx.beginPath();
        ctx.roundRect(wx - archW / 2, 646, archW, 146, [archW / 2, archW / 2, 0, 0]);
        ctx.fill();
        const innerWarm = ctx.createRadialGradient(wx, 718, 4, wx, 725, 55);
        innerWarm.addColorStop(0, 'rgba(255, 218, 148, 0.52)');
        innerWarm.addColorStop(1, 'rgba(35, 43, 54, 0)');
        ctx.fillStyle = innerWarm;
        ctx.beginPath();
        ctx.roundRect(wx - archW / 2, 646, archW, 146, [archW / 2, archW / 2, 0, 0]);
        ctx.fill();
        ctx.strokeStyle = '#efe9dc';
        ctx.lineWidth = 4;
        ctx.beginPath();
        ctx.roundRect(wx - archW / 2, 646, archW, 146, [archW / 2, archW / 2, 0, 0]);
        ctx.stroke();
        // 拱券吊挂暖色小圆灯
        ctx.fillStyle = '#ffe29e';
        ctx.beginPath();
        ctx.arc(wx, 678, 5, 0, TAU);
        ctx.fill();
      }

      // 5. 丸之内站前宽阔阳光花岗岩拼花广场
      const plaza = ctx.createLinearGradient(0, 790, 0, 1080);
      plaza.addColorStop(0.0, '#e9e1d4');
      plaza.addColorStop(0.55, '#d8cfc0');
      plaza.addColorStop(1.0, '#c2b8a8');
      ctx.fillStyle = plaza;
      ctx.fillRect(0, 790, 1920, 290);

      // 广场放射状石材拼花线条与阴影层次
      ctx.strokeStyle = 'rgba(138, 126, 110, 0.28)';
      ctx.lineWidth = 2;
      for (let i = -8; i <= 8; i++) {
        ctx.beginPath();
        ctx.moveTo(960 + i * 110, 790);
        ctx.lineTo(960 + i * 195, 1080);
        ctx.stroke();
      }
      for (const py of [828, 876, 938, 1012]) {
        ctx.beginPath();
        ctx.moveTo(0, py);
        ctx.lineTo(1920, py);
        ctx.stroke();
      }

      // 低矮花岗岩车止石柱列
      for (let bx = 260; bx <= 1660; bx += 140) {
        if (Math.abs(bx - 960) < 200) continue;
        ctx.fillStyle = '#bfb6a7';
        ctx.beginPath();
        ctx.roundRect(bx - 7, 774, 14, 34, [5, 5, 1, 1]);
        ctx.fill();
        ctx.fillStyle = '#e8e2d7';
        ctx.fillRect(bx - 5, 776, 4, 28);
      }

      // 6. 广场两侧葱郁夏日银杏/榉树行道树与柔和树荫光斑
      ctx.fillStyle = 'rgba(72, 86, 68, 0.16)';
      ctx.beginPath();
      ctx.ellipse(140, 848, 155, 28, 0, 0, TAU);
      ctx.ellipse(1780, 848, 155, 28, 0, 0, TAU);
      ctx.fill();
      paintBoulevardTree(ctx, 118, 842, 1.18, 191);
      paintBoulevardTree(ctx, 275, 818, 0.85, 192);
      paintBoulevardTree(ctx, 1802, 842, 1.18, 193);
      paintBoulevardTree(ctx, 1645, 818, 0.85, 194);

      // 丸之内标志性深青铜双球复古欧式路灯
      for (const lx of [395, 1525]) {
        ctx.fillStyle = '#2d373d';
        ctx.fillRect(lx - 5, 650, 10, 178);
        ctx.beginPath();
        ctx.roundRect(lx - 13, 810, 26, 22, 4);
        ctx.fill();
        ctx.strokeStyle = '#2d373d';
        ctx.lineWidth = 4;
        ctx.beginPath();
        ctx.moveTo(lx, 670);
        ctx.quadraticCurveTo(lx - 22, 658, lx - 28, 638);
        ctx.moveTo(lx, 670);
        ctx.quadraticCurveTo(lx + 22, 658, lx + 28, 638);
        ctx.stroke();
        for (const gx of [lx - 28, lx + 28]) {
          ctx.fillStyle = '#fff9eb';
          ctx.strokeStyle = '#4c5860';
          ctx.lineWidth = 1.6;
          ctx.beginPath();
          ctx.arc(gx, 632, 11, 0, TAU);
          ctx.fill();
          ctx.stroke();
        }
      }

      // 午后温暖斜照阳光光晕（自左上角轻柔倾泻）
      const sunWash = ctx.createRadialGradient(180, 90, 20, 420, 310, 920);
      sunWash.addColorStop(0, 'rgba(255, 246, 214, 0.22)');
      sunWash.addColorStop(1, 'rgba(255, 246, 214, 0)');
      ctx.fillStyle = sunWash;
      ctx.fillRect(0, 0, 1920, 1080);
    },
  });

  // 5. 新干线车厢精致蓝灰绒面座椅靠背与窗台咖啡杯静态前景（绘制于 y = 740，窗台面对应局部 y = 132）
  const cabinSeats = bake2DLayer(1920, 340, (ctx) => {
    // 稳稳摆放在新干线铝质窗台横沿 (全局 y ≈ 874) 上的外带拿铁杯（0 商标）与两张绿色车票角
    ctx.save();
    ctx.translate(458, 114);
    ctx.fillStyle = 'rgba(65, 58, 50, 0.24)';
    ctx.beginPath();
    ctx.ellipse(0, 27, 23, 6, 0, 0, TAU);
    ctx.fill();
    // 车票小卡片斜靠在杯旁
    ctx.fillStyle = '#dcead8';
    ctx.strokeStyle = '#6f9c76';
    ctx.lineWidth = 1.2;
    ctx.beginPath();
    ctx.roundRect(22, 16, 36, 14, 2);
    ctx.fill();
    ctx.stroke();

    const cupGrad = ctx.createLinearGradient(-15, 0, 15, 0);
    cupGrad.addColorStop(0, '#c29268');
    cupGrad.addColorStop(0.5, '#e8c49e');
    cupGrad.addColorStop(1, '#9f6e48');
    ctx.fillStyle = cupGrad;
    ctx.beginPath();
    ctx.moveTo(-16, -24);
    ctx.lineTo(16, -24);
    ctx.lineTo(12, 26);
    ctx.lineTo(-12, 26);
    ctx.closePath();
    ctx.fill();
    ctx.fillStyle = '#f8f5ef';
    ctx.beginPath();
    ctx.roundRect(-19, -32, 38, 10, 4);
    ctx.fill();
    ctx.strokeStyle = '#6b8c7c';
    ctx.lineWidth = 3;
    ctx.beginPath();
    ctx.moveTo(4, -32);
    ctx.lineTo(11, -54);
    ctx.stroke();
    ctx.restore();

    // 精致车厢双人绒面座椅靠背（立体缝线、米白防污头枕巾与弧形侧翼）
    for (const sx of [955, 1185]) {
      const seatGrad = ctx.createLinearGradient(sx - 88, 36, sx + 88, 36);
      seatGrad.addColorStop(0.0, '#2e4460');
      seatGrad.addColorStop(0.28, '#446082');
      seatGrad.addColorStop(0.72, '#3c5676');
      seatGrad.addColorStop(1.0, '#293c54');
      ctx.fillStyle = seatGrad;
      ctx.beginPath();
      ctx.roundRect(sx - 88, 38, 176, 302, [32, 32, 0, 0]);
      ctx.fill();
      ctx.strokeStyle = 'rgba(24, 36, 52, 0.45)';
      ctx.lineWidth = 2;
      ctx.stroke();

      // 绒面竖向压纹缝线
      ctx.strokeStyle = 'rgba(218, 232, 248, 0.14)';
      ctx.lineWidth = 1.6;
      for (const ox of [-46, 0, 46]) {
        ctx.beginPath();
        ctx.moveTo(sx + ox, 116);
        ctx.lineTo(sx + ox, 320);
        ctx.stroke();
      }

      // 洁白细致折边头枕巾
      ctx.fillStyle = '#f8f7f3';
      ctx.beginPath();
      ctx.roundRect(sx - 68, 44, 136, 74, 14);
      ctx.fill();
      ctx.strokeStyle = 'rgba(182, 178, 168, 0.55)';
      ctx.lineWidth = 1.5;
      ctx.stroke();
    }
  });

  return {
    shinOsakaBg,
    nagoyaWindowBg,
    windowPanorama,
    // 平铺前景与车窗后景独立移动，避免每帧重画叶片。
    trackside: bake2DLayer(1024,106,g=>{
      const rng=createRng(1916);
      for(let i=0;i<420;i++){
        const x=rng()*1024, y=71+18*Math.sin(x*TAU/1024)+rng()*32;
        const r=4+rng()*16;
        g.fillStyle=['#355f4e','#62934a','#548046','#779e50'][i%4];
        for(const dx of [-1024,0,1024]){
          g.beginPath();g.ellipse(x+dx,y,r*1.35,r,0,0,TAU);g.fill();
        }
      }
    }),
    tokyoBrickStation,
    cabinSeats,
  };
}

/** 绘制流线型 N700S 风格东海道新干线列车外观与窗内靠窗的辣条 */
function drawShinkansenPlatformDeparture(ctx, localBar, layers, sub, t) {
  ctx.drawImage(layers.shinOsakaBg, 0, 0);

  // 随镜头轻微平移的站台钢柱与经典悬吊圆形时钟
  for (const px of [240, 920, 1580]) {
    const colX = px - localBar * 175;
    const colGrad = ctx.createLinearGradient(colX, 0, colX + 32, 0);
    colGrad.addColorStop(0, '#5a6673');
    colGrad.addColorStop(0.5, '#9ea8b3');
    colGrad.addColorStop(1, '#4c5764');
    ctx.fillStyle = colGrad;
    ctx.fillRect(colX, 150, 32, 566);
    ctx.fillStyle = '#1b4f9c';
    ctx.fillRect(colX, 340, 32, 12);
  }

  // 悬吊简约白面站台时钟（增加日式车站烟火气）
  const clockX = 1190 - localBar * 175;
  ctx.strokeStyle = '#3b4652';
  ctx.lineWidth = 3;
  ctx.beginPath();
  ctx.moveTo(clockX, 150);
  ctx.lineTo(clockX, 206);
  ctx.stroke();
  ctx.fillStyle = '#f7f6f2';
  ctx.strokeStyle = '#3e4a58';
  ctx.lineWidth = 4;
  ctx.beginPath();
  ctx.arc(clockX, 232, 26, 0, TAU);
  ctx.fill();
  ctx.stroke();
  ctx.strokeStyle = '#252d36';
  ctx.lineWidth = 2.4;
  ctx.beginPath();
  ctx.moveTo(clockX, 232);
  ctx.lineTo(clockX - 10, 222);
  ctx.moveTo(clockX, 232);
  ctx.lineTo(clockX + 14, 232);
  ctx.stroke();

  // 【显性交通节点】新大阪站名牌
  drawTransitSignboard(ctx, {
    variant: 'jr-platform',
    x: 520 - localBar * 210,
    y: 235,
    scale: 1.18,
    primaryText: sub.signage.shinOsaka,
    subText: sub.signage.shinOsakaRomaji,
  });

  const trainX = lerp(220, 860, smootherstep(0, 1, localBar));
  ctx.save();
  ctx.translate(trainX, 515);

  // 列车底部轨道阴影与防风裙板
  ctx.fillStyle = 'rgba(24, 34, 48, 0.36)';
  ctx.fillRect(-1080, 190, 1980, 24);

  // 象牙白修长空气动力学鸭嘴流线车体（带上下弧面立体金属反光渐变）
  const traceHull = () => {
    ctx.beginPath();
    ctx.moveTo(-1080, 196);
    ctx.lineTo(685, 196);
    ctx.quadraticCurveTo(968, 190, 1028, 136);
    ctx.bezierCurveTo(924, 52, 712, -26, 480, -36);
    ctx.lineTo(-1080, -36);
    ctx.closePath();
  };

  traceHull();
  const hullGrad = ctx.createLinearGradient(0, -36, 0, 196);
  hullGrad.addColorStop(0.0, '#ffffff');
  hullGrad.addColorStop(0.18, '#fafaf8');
  hullGrad.addColorStop(0.68, '#ebeef2');
  hullGrad.addColorStop(0.86, '#cfd7e0');
  hullGrad.addColorStop(1.0, '#9ba6b3');
  ctx.fillStyle = hullGrad;
  ctx.fill();

  // 裁切在车身内绘制精致线条：双群青腰带、车体接缝、转向架盖板与流线前灯
  ctx.save();
  traceHull();
  ctx.clip();

  // 经典东海道群青双色流线腰带（在鸭嘴尖端收束上扬）
  ctx.fillStyle = '#154b9c';
  ctx.fillRect(-1080, 112, 2110, 22);
  ctx.fillRect(-1080, 141, 2110, 10);

  // 底部灰色空气动力学转向架整流裙板与检修线条
  ctx.fillStyle = '#5e6b78';
  ctx.fillRect(-1080, 168, 2110, 32);
  ctx.strokeStyle = 'rgba(130, 144, 158, 0.55)';
  ctx.lineWidth = 2;
  for (let cx = -960; cx < 720; cx += 280) {
    ctx.beginPath();
    ctx.moveTo(cx, -36);
    ctx.lineTo(cx, 196);
    ctx.stroke();
  }

  // 车体顶部冷色天光高光带
  ctx.fillStyle = 'rgba(255, 255, 255, 0.72)';
  ctx.fillRect(-1080, -26, 1620, 12);

  // 暖白流线 LED 前照头灯
  ctx.fillStyle = '#fff9d6';
  ctx.shadowColor = '#ffe48a';
  ctx.shadowBlur = 14;
  ctx.beginPath();
  ctx.ellipse(902, 106, 22, 8, 0.25, 0, TAU);
  ctx.fill();
  ctx.shadowBlur = 0;

  ctx.restore();

  traceHull();
  ctx.strokeStyle = '#aeb8c4';
  ctx.lineWidth = 2.2;
  ctx.stroke();

  // 驾驶室深蓝弧面风挡与晴空高光反射
  ctx.fillStyle = '#25394f';
  ctx.beginPath();
  ctx.moveTo(524, -22);
  ctx.quadraticCurveTo(688, -10, 764, 38);
  ctx.lineTo(540, 44);
  ctx.closePath();
  ctx.fill();
  ctx.fillStyle = 'rgba(176, 216, 248, 0.34)';
  ctx.beginPath();
  ctx.moveTo(548, -14);
  ctx.quadraticCurveTo(640, -6, 692, 18);
  ctx.lineTo(576, 20);
  ctx.closePath();
  ctx.fill();

  // 客舱圆角车窗列（含柔和玻璃天光反光、暖色内厢座椅，以及第 6 扇窗内清晰托腮远望的辣条！）
  for (let i = 0; i < 7; i++) {
    const wx = -920 + i * 192;
    const wy = 14;
    const ww = 136;
    const wh = 76;

    ctx.save();
    ctx.beginPath();
    ctx.roundRect(wx, wy, ww, wh, 16);
    ctx.clip();
    const winGrad = ctx.createLinearGradient(wx, wy, wx, wy + wh);
    winGrad.addColorStop(0, '#36506b');
    winGrad.addColorStop(0.55, '#4b6b8a');
    winGrad.addColorStop(1, '#6886a3');
    ctx.fillStyle = winGrad;
    ctx.fillRect(wx, wy, ww, wh);

    // 车厢内部柔和座椅剪影
    ctx.fillStyle = 'rgba(30, 45, 64, 0.42)';
    ctx.beginPath();
    ctx.roundRect(wx + 14, wy + 34, 36, 46, 8);
    ctx.roundRect(wx + 88, wy + 34, 36, 46, 8);
    ctx.fill();

    if (i === 5) {
      // 车厢暖光背景突出第 6 扇车窗内独自远望的辣条
      const seatWarm = ctx.createRadialGradient(wx + ww * 0.54, wy + wh * 0.5, 6, wx + ww * 0.54, wy + wh * 0.5, 72);
      seatWarm.addColorStop(0, 'rgba(255, 244, 224, 0.42)');
      seatWarm.addColorStop(1, 'rgba(64, 92, 122, 0)');
      ctx.fillStyle = seatWarm;
      ctx.fillRect(wx, wy, ww, wh);

      drawCharacter(ctx, 'latiao', {
        x: wx + ww * 0.54,
        y: wy + wh + 101,
        scale: 0.62,
        season: 'midsummer',
        action: 'sit_window',
        facing: 1,
        wind: 0.05,
        t,
      });
    }

    // 窗面斜向晴空玻璃高光
    ctx.fillStyle = 'rgba(232, 246, 255, 0.16)';
    ctx.beginPath();
    ctx.moveTo(wx + 12, wy);
    ctx.lineTo(wx + 48, wy);
    ctx.lineTo(wx + 24, wy + wh);
    ctx.lineTo(wx - 12, wy + wh);
    ctx.closePath();
    ctx.fill();
    ctx.restore();

    ctx.strokeStyle = '#9aa6b4';
    ctx.lineWidth = 3.2;
    ctx.beginPath();
    ctx.roundRect(wx, wy, ww, wh, 16);
    ctx.stroke();
  }

  // 【显性列车标识】车身侧面点阵屏：HIKARI / ひかり
  drawTransitSignboard(ctx, {
    variant: 'shinkansen-led',
    x: 395,
    y: 52,
    scale: 0.88,
    primaryText: sub.signage.shinkansenRomaji,
    kanaText: sub.signage.shinkansenKana,
  });

  ctx.restore();

  // 前景精致站台地面、半高玻璃金属安全屏蔽门与黄色凸点盲道砖
  const platGrad = ctx.createLinearGradient(0, 710, 0, 1080);
  platGrad.addColorStop(0, '#d8d2c7');
  platGrad.addColorStop(1, '#bfb8aa');
  ctx.fillStyle = platGrad;
  ctx.fillRect(0, 710, 1920, 370);

  // 站台石砖透视接缝
  ctx.strokeStyle = 'rgba(136, 128, 116, 0.25)';
  ctx.lineWidth = 1.5;
  for (let px = -120; px < 2040; px += 120) {
    ctx.beginPath();
    ctx.moveTo(px - localBar * 120, 710);
    ctx.lineTo(px - 75 - localBar * 120, 1080);
    ctx.stroke();
  }

  // 现代新干线半高式安全门护栏（银灰不锈钢立柱 + 淡蓝玻璃栏板，0 商业标识）
  ctx.fillStyle = 'rgba(182, 206, 224, 0.24)';
  ctx.fillRect(0, 650, 1920, 62);
  ctx.fillStyle = '#aeb6c0';
  ctx.fillRect(0, 646, 1920, 8);
  for (let gx = 40; gx < 1920; gx += 220) {
    const postX = gx - localBar * 165;
    ctx.fillStyle = '#8b95a1';
    ctx.fillRect(postX, 646, 16, 68);
  }

  // 黄色凸点安全盲道线
  ctx.fillStyle = '#e5b842';
  ctx.fillRect(0, 744, 1920, 15);
  ctx.fillStyle = 'rgba(176, 130, 24, 0.45)';
  for (let dx = 10; dx < 1920; dx += 20) {
    ctx.fillRect(dx, 747, 8, 9);
  }
}

export function renderAt(ctx, clock, layers, sub) {
  const { localBar, spanBars, t } = clock;

  if (localBar < 1.0) {
    // Bar 4–5：流线新干线驶离【新大阪】，辣条独自在窗边托腮远望
    drawShinkansenPlatformDeparture(ctx, localBar, layers, sub, t);
  } else if (localBar < 3.04) {
    // Bar 5–7：车厢内新干线宽幅圆角车窗主视窗（与开场末帧 1480x720 窗框严丝合缝）
    const subBar = localBar - 1.0;

    drawShinkansenWindowFrame(ctx, {}, (g, box) => {
      if (subBar < 0.98) {
        // Bar 5–6：停靠【名古屋】精细站台实景
        g.drawImage(layers.nagoyaWindowBg, box.x - 20, box.y - 10);

        drawTransitSignboard(g, {
          variant: 'jr-platform',
          x: 960,
          y: 325,
          scale: 1.3,
          primaryText: sub.signage.nagoya,
          subText: sub.signage.nagoyaRomaji,
        });
      } else {
        // Bar 6–7：列车疾驰，窗外富士山积云茶园长卷平滑横移切换至东京都心与红白东京铁塔
        const travelU = clamp((subBar - 0.98) / 1.04, 0, 1);
        const scrollX = lerp(0, -1080, smootherstep(0, 1, travelU));
        g.drawImage(layers.windowPanorama, box.x + scrollX, box.y - 10);

        const nearShift = (travelU*1850) % 1024;
        for(let k=0;k<3;k++)g.drawImage(layers.trackside,box.x+k*1024-Math.floor(nearShift),box.y+box.h-106);
        // 窗外横贯的弧垂高速铁路接触网电线
        g.strokeStyle = 'rgba(48, 62, 78, 0.34)';
        g.lineWidth = 1.6;
        g.beginPath();
        g.moveTo(box.x, box.y + 115);
        g.quadraticCurveTo(box.x + box.w * 0.5, box.y + 148, box.x + box.w, box.y + 115);
        g.moveTo(box.x, box.y + 136);
        g.lineTo(box.x + box.w, box.y + 136);
        g.stroke();

        // 高速飞掠的新干线接触网电线杆剪影（制造极强疾驰速度感）
        const poleX = box.x + box.w + 80 - ((travelU * 2940 + 1500) % 2130);
        g.fillStyle = 'rgba(54, 68, 84, 0.44)';
        g.fillRect(poleX, box.y, 18, box.h);
        g.fillRect(poleX - 38, box.y + 106, 94, 8);
      }

      // 车窗右上微弱斜向日光玻璃反光与半拉遮阳帘拉手细节
      g.fillStyle = 'rgba(255, 255, 255, 0.1)';
      g.beginPath();
      g.moveTo(box.x + 120, box.y);
      g.lineTo(box.x + 260, box.y);
      g.lineTo(box.x + 60, box.y + box.h);
      g.lineTo(box.x - 80, box.y + box.h);
      g.closePath();
      g.fill();
    });

    // 车厢内精致双人绒面座椅靠背与窗台咖啡杯
    ctx.drawImage(layers.cabinSeats, 0, 740);

    if (subBar < 0.98) {
      // 十五背着简约藏青双肩包沿过道走来，与惊喜挥手的辣条四目相对并落座
      const walkU = smootherstep(0.04, 0.84, subBar);
      const boyX = lerp(410, 955, walkU);

      if (walkU < 0.88) {
        ctx.fillStyle = '#27364a';
        ctx.beginPath();
        ctx.roundRect(boyX - 46, 755, 34, 82, 12);
        ctx.fill();
      }

      drawCharacter(ctx, 'latiao', {
        x: 1185,
        y: 1155,
        scale: 1.38,
        season: 'midsummer',
        action: 'sit_window',
        facing: -1,
        wind: 0.08,
        t,
      });
      drawCharacter(ctx, 'shiwu', {
        x: boyX,
        y: walkU < 0.88 ? 1165 : 1155,
        scale: 1.38,
        season: 'midsummer',
        action: walkU < 0.88 ? 'walk' : 'sit_window',
        facing: 1,
        wind: 0.08,
        t,
      });
    } else {
      // 两人并肩坐在车窗前与窗外富士山开心合影
      drawCouple(ctx, {
        x: 1070,
        y: 1155,
        scale: 1.38,
        spacing: 162,
        season: 'midsummer',
        interaction: 'sit_together',
        wind: 0.08,
        t,
      });
    }

    for(const x of [853,1069,1285]){
      ctx.fillStyle='#48627e';ctx.beginPath();ctx.roundRect(x-20,993,40,72,15);ctx.fill();
    }
    // 前排座椅靠背下沿遮幅
    ctx.fillStyle = '#28394e';
    ctx.fillRect(0, 1028, 1920, 52);
  } else {
    // Bar 7–8：抵达古典辰野式红砖双穹顶【東京】站与银杏阳光广场
    ctx.drawImage(layers.tokyoBrickStation, 0, 0);

    drawTransitSignboard(ctx, {
      variant: 'jr-platform',
      x: 960,
      y: 238,
      scale: 1.06,
      primaryText: sub.signage.tokyo,
      subText: sub.signage.tokyoRomaji,
    });

    const walkOutU = (localBar - 3.04) / 0.96;
    drawCouple(ctx, {
      x: lerp(805, 1115, walkOutU),
      y: 948,
      scale: 1.08,
      spacing: 78,
      season: 'midsummer',
      interaction: 'walk_together',
      wind: 0.35,
      t,
    });
  }


}
