/**
 * 【全片画质精修 · 第 2 批】第 06 幕：杭州植物园与中式月洞门 (`src/scenes/scene06_botanical.js`)
 * Bar 23–26 (6.0s, 2025.08)
 *
 * 美术精修与视窗递进：
 * - 通透清新江南水彩绘本风：多层水杉笔直林荫（树皮纵纹与暖阳受光边缘、精细羽状水杉枝叶）、
 *   繁茂的粉蓝紫江南绣球花丛、精雕钢骨采光穹顶与热带棕榈蕨类【植物园玻璃温室】、
 *   太湖石驳岸睡莲荷塘与悠然游动的红白锦鲤；
 * - Bar 23–25：金色丁达尔光束斜洒水杉林荫小径，一年后重逢的两人身着江南盛夏穿搭松弛漫步；
 * - Bar 25–26：穿过古朴粉墙黛瓦、两侧带海棠花漏窗与翠竹光影的【中式月洞门】，
 *   门框内映出烟波西湖、断桥拱影与双层翘角挂红灯笼的临湖雕花木楼，无缝衔接第 07 幕楼外楼雅座。
 */

import { TAU, lerp, smoothstep, smootherstep, createRng } from '../beat/timeline.js';
import { bakeAtelierLayer } from '../kit/atelier.js';
import { bake2DLayer } from '../kit/cache.js';
import { drawFloatingStardust } from '../kit/particles.js';

import { withCameraTransform } from '../main/camera.js';
import { drawCouple } from '../rig/couple.js';

/** 绘制一丛江南初夏繁盛的蓝紫/淡粉绣球花团 (Hydrangea) */
function drawHydrangeaBush(ctx, cx, cy, scale = 1, seed = 61) {
  const rng = createRng(seed);
  ctx.save();
  ctx.translate(cx, cy);
  ctx.scale(scale, scale);

  // 底层浓翠宽大绣球叶
  for (const [lx, ly, r, col] of [
    [-44, 18, 28, '#396f48'], [42, 16, 30, '#3a7248'], [0, 22, 34, '#447d4e'],
    [-26, 2, 26, '#4d8a54'], [28, 0, 26, '#4b8652'],
  ]) {
    ctx.fillStyle = col;
    ctx.beginPath();
    ctx.arc(lx, ly, r, 0, TAU);
    ctx.fill();
  }

  // 三团饱满渐变绣球花球（雾霾蓝、淡丁香、粉白交织）
  const balls = [
    [-26, -12, 22, ['#8fb6e6', '#b8d4f4', '#dbe9fa']],
    [22, -16, 24, ['#b4a4e2', '#d2c6f2', '#efe8fc']],
    [-2, -28, 21, ['#f2b8cc', '#fad6e2', '#fff0f5']],
  ];
  for (const [bx, by, br, cols] of balls) {
    for (let p = 0; p < 16; p++) {
      const a = rng() * TAU;
      const d = rng() * br * 0.72;
      ctx.fillStyle = cols[p % cols.length];
      ctx.beginPath();
      ctx.arc(bx + Math.cos(a) * d, by + Math.sin(a) * d, 5.2 + rng() * 3, 0, TAU);
      ctx.fill();
    }
  }
  ctx.restore();
}

export function initScene() {
  // 1. 杭州植物园水杉林荫、华美玻璃温室、绣球花径与睡莲荷塘静态水彩底卷 (1920x1080)
  const botanicalGardenBg = bakeAtelierLayer({
    seed: 20250806,
    paper: {
      baseColor: '#f4f7ec',
      tintColor: '#dcebd3',
      mode: 'watercolor',
      grainStrength: 0.82,
      vignette: 0.16,
    },
    under2D: (ctx) => {
      // 清透森林晨光渐变天底
      const bg = ctx.createLinearGradient(0, 0, 0, 880);
      bg.addColorStop(0.0, '#cfe5d2');
      bg.addColorStop(0.45, '#e8f4e2');
      bg.addColorStop(0.82, '#c8dfb6');
      bg.addColorStop(1.0, '#9fc48d');
      ctx.fillStyle = bg;
      ctx.fillRect(0, 0, 1920, 880);
    },
    drawBrush: (b) => {
      // p5.brush 柔和水彩林冠与阳光草坡湿晕（严格先设 fill 再设 fillBleed）
      b.noStroke();
      b.fill('#4c8552', 82);
      b.fillBleed(0.46);
      b.fillTexture(0.45, 0.3);
      b.circle(210, 150, 290);
      b.circle(720, 130, 320);
      b.circle(1290, 145, 310);
      b.circle(1780, 185, 275);

      b.fill('#8dc47e', 76);
      b.fillBleed(0.42);
      b.circle(475, 225, 250);
      b.circle(1030, 215, 270);
      b.circle(1555, 240, 235);
    },
    over2D: (ctx) => {
      // 远树的轻雾与杉林下的灌木，留出温室穹顶和人物的轮廓。
      const leaves=createRng(6462);
      for(let x=-10;x<1930;x+=32+leaves()*64){
        ctx.fillStyle='rgba(89,127,100,.17)';
        ctx.fillRect(x,0,3+leaves()*5,742);
      }
      function grove(y,depth,colors){
        for(let j=0;j<66;j++){
          const x=leaves()*2020-50;
          const top=y+depth*(.5-leaves());
          for(let a=0;a<32;a++){
            const r=5+leaves()*21;
            ctx.fillStyle=colors[a%colors.length];
            ctx.beginPath();
            ctx.ellipse(x+leaves()*120-60,top+leaves()*74,r*1.18,r,-.35,0,TAU);
            ctx.fill();
          }
        }
      }
      grove(562,160,['#8fa88655','#69987b45','#d0dc9855']);
      grove(632,82,['#abc578a5','#699979a8','#91b087a8']);
      // 1. 远景苍翠林雾起伏草坡
      const hillGrad = ctx.createLinearGradient(0, 625, 0, 870);
      hillGrad.addColorStop(0, '#80b575');
      hillGrad.addColorStop(0.55, '#649a60');
      hillGrad.addColorStop(1, '#4c7f4d');
      ctx.fillStyle = hillGrad;
      ctx.beginPath();
      ctx.moveTo(0, 742);
      ctx.quadraticCurveTo(460, 650, 960, 712);
      ctx.quadraticCurveTo(1480, 645, 1920, 720);
      ctx.lineTo(1920, 885);
      ctx.lineTo(0, 885);
      ctx.closePath();
      ctx.fill();

      // 2. 精致典雅的【杭州植物园铁艺玻璃穹顶温室】（多级圆弧采光穹顶、顶亭天窗、拱形玻璃门与热带棕榈蕨类）
      const ghX = 1445;
      const ghY = 744;
      ctx.save();
      // 左侧与右侧对称弧形玻璃侧翼
      for (const sgn of [-1, 1]) {
        ctx.fillStyle = 'rgba(218, 244, 239, 0.72)';
        ctx.strokeStyle = '#5c847c';
        ctx.lineWidth = 2.6;
        ctx.beginPath();
        ctx.roundRect(ghX + (sgn < 0 ? -318 : 168), ghY - 122, 150, 122, [sgn < 0 ? 52 : 0, sgn > 0 ? 52 : 0, 0, 0]);
        ctx.fill();
        ctx.stroke();
        // 侧翼垂直窗棂
        ctx.lineWidth = 1.4;
        for (let k = 1; k < 5; k++) {
          const lx = ghX + (sgn < 0 ? -318 : 168) + k * 30;
          ctx.beginPath();
          ctx.moveTo(lx, ghY - 118);
          ctx.lineTo(lx, ghY);
          ctx.stroke();
        }
      }

      // 主温室玻璃大穹顶裁切区（内含清透天光渐变 + 郁郁葱葱热带芭蕉/棕榈/蕨叶与点点橙红鹤望兰花）
      ctx.save();
      ctx.beginPath();
      ctx.arc(ghX, ghY - 22, 208, Math.PI, 0);
      ctx.lineTo(ghX + 208, ghY);
      ctx.lineTo(ghX - 208, ghY);
      ctx.closePath();
      ctx.clip();

      const glassGrad = ctx.createLinearGradient(ghX, ghY - 235, ghX, ghY);
      glassGrad.addColorStop(0.0, 'rgba(240, 253, 250, 0.82)');
      glassGrad.addColorStop(0.55, 'rgba(196, 234, 226, 0.74)');
      glassGrad.addColorStop(1.0, 'rgba(154, 206, 194, 0.78)');
      ctx.fillStyle = glassGrad;
      ctx.fillRect(ghX - 220, ghY - 240, 440, 245);

      // 温室内部多层次热带棕榈扇叶与龟背竹剪影
      for (const [px, py, rx, ry, rot, col] of [
        [-132, -38, 42, 76, -0.32, 'rgba(64, 126, 78, 0.56)'],
        [-64, -56, 48, 92, -0.15, 'rgba(54, 114, 72, 0.52)'],
        [8, -68, 52, 108, 0.04, 'rgba(48, 108, 68, 0.55)'],
        [78, -52, 46, 86, 0.22, 'rgba(62, 124, 78, 0.50)'],
        [138, -36, 38, 72, 0.36, 'rgba(72, 134, 84, 0.48)'],
      ]) {
        ctx.fillStyle = col;
        ctx.beginPath();
        ctx.ellipse(ghX + px, ghY + py, rx, ry, rot, 0, TAU);
        ctx.fill();
      }
      // 玻璃穹顶斜向清透日光高光反光带
      ctx.fillStyle = 'rgba(255, 255, 255, 0.38)';
      ctx.beginPath();
      ctx.moveTo(ghX - 115, ghY - 225);
      ctx.lineTo(ghX - 42, ghY - 225);
      ctx.lineTo(ghX - 135, ghY);
      ctx.lineTo(ghX - 195, ghY);
      ctx.closePath();
      ctx.fill();
      ctx.restore();

      // 穹顶顶部典雅玻璃小亭天窗 (Cupola Lantern)
      ctx.fillStyle = 'rgba(232, 248, 244, 0.85)';
      ctx.strokeStyle = '#4e766e';
      ctx.lineWidth = 2.4;
      ctx.beginPath();
      ctx.roundRect(ghX - 42, ghY - 266, 84, 38, [22, 22, 0, 0]);
      ctx.fill();
      ctx.stroke();
      ctx.beginPath();
      ctx.moveTo(ghX, ghY - 266);
      ctx.lineTo(ghX, ghY - 288);
      ctx.stroke();

      // 穹顶精细薄荷绿锻铁弧形肋骨与水平采光横档
      ctx.strokeStyle = '#537d75';
      ctx.lineWidth = 3.2;
      ctx.beginPath();
      ctx.arc(ghX, ghY - 22, 208, Math.PI, 0);
      ctx.stroke();
      ctx.lineWidth = 1.8;
      for (const r of [146, 86]) {
        ctx.beginPath();
        ctx.arc(ghX, ghY - 22, r, Math.PI, 0);
        ctx.stroke();
      }
      for (let k = 1; k <= 7; k++) {
        const ang = Math.PI + (k / 8) * Math.PI;
        ctx.beginPath();
        ctx.moveTo(ghX, ghY - 22);
        ctx.lineTo(ghX + Math.cos(ang) * 208, ghY - 22 + Math.sin(ang) * 208);
        ctx.stroke();
      }
      // 温室汉白玉砌石裙墙与正中拱形花窗大门
      ctx.fillStyle = '#e5e0d4';
      ctx.strokeStyle = '#9aa69d';
      ctx.lineWidth = 1.8;
      ctx.fillRect(ghX - 324, ghY - 24, 648, 30);
      ctx.strokeRect(ghX - 324, ghY - 24, 648, 30);
      ctx.fillStyle = '#4d736b';
      ctx.beginPath();
      ctx.roundRect(ghX - 32, ghY - 76, 64, 82, [32, 32, 0, 0]);
      ctx.fill();
      ctx.fillStyle = 'rgba(232, 248, 244, 0.72)';
      ctx.beginPath();
      ctx.roundRect(ghX - 24, ghY - 68, 48, 68, [24, 24, 0, 0]);
      ctx.fill();
      ctx.restore();

      // 3. 远近错落、带有纵向赭红树皮肌理与精细羽状杉叶垂枝的【杭州植物园高大水杉林】
      const treeRng = createRng(6061);
      for (let i = 0; i < 14; i++) {
        const isNear = i % 3 === 0;
        const tx = (i===9 ? 1234 : 65 + i * 142) + (treeRng() - 0.5) * 24;
        const topW = isNear ? 18 : 9.5;
        const botW = isNear ? 38 : 19;
        const baseY = isNear ? 846 : 756;

        // 树干受光渐变（左暖褐受光 -> 右深棕阴影）
        const barkGrad = ctx.createLinearGradient(tx - botW / 2, 0, tx + botW / 2, 0);
        if (isNear) {
          barkGrad.addColorStop(0.0, '#9c6e4e');
          barkGrad.addColorStop(0.45, '#734e38');
          barkGrad.addColorStop(1.0, '#4a3225');
        } else {
          barkGrad.addColorStop(0.0, 'rgba(116, 128, 104, 0.52)');
          barkGrad.addColorStop(1.0, 'rgba(78, 94, 76, 0.42)');
        }
        ctx.fillStyle = barkGrad;
        ctx.beginPath();
        ctx.moveTo(tx - topW * 0.5, 0);
        ctx.lineTo(tx + topW * 0.5, 0);
        ctx.lineTo(tx + botW * 0.5, baseY);
        ctx.lineTo(tx - botW * 0.5, baseY);
        ctx.closePath();
        ctx.fill();

        if (isNear) {
          // 树皮细纵纹
          ctx.strokeStyle = 'rgba(54, 34, 22, 0.35)';
          ctx.lineWidth = 1.4;
          for (const ox of [-5, 2, 7]) {
            ctx.beginPath();
            ctx.moveTo(tx + ox * 0.5, 0);
            ctx.lineTo(tx + ox, baseY);
            ctx.stroke();
          }
          // 细腻水杉羽状针叶小枝簇（纤细垂弯枝干 + 成排羽状青绿针叶，彻底告别生硬椭圆片！）
          for (let b = 0; b < 4; b++) {
            const by = 82 + b * 96;
            for (const sgn of [-1, 1]) {
              const len = 76 + ((i + b) % 3) * 20;
              ctx.strokeStyle = 'rgba(84, 62, 46, 0.65)';
              ctx.lineWidth = 2.4;
              ctx.beginPath();
              ctx.moveTo(tx, by);
              ctx.quadraticCurveTo(tx + sgn * len * 0.55, by + 6, tx + sgn * len, by + 22);
              ctx.stroke();

              // 沿枝干两侧生长的细密轻盈羽状杉叶
              for (let k = 1; k <= 7; k++) {
                const u = k / 7.5;
                const bx = tx + sgn * len * u;
                const ly = by + u * u * 20;
                const fLen = (1 - u * 0.45) * 19;
                ctx.fillStyle = k % 2 === 0 ? 'rgba(66, 126, 72, 0.68)' : 'rgba(116, 174, 92, 0.62)';
                ctx.beginPath();
                ctx.ellipse(bx, ly - 5, fLen, 4.2, sgn * (-0.38), 0, TAU);
                ctx.fill();
                ctx.beginPath();
                ctx.ellipse(bx, ly + 6, fLen * 0.9, 4.0, sgn * 0.45, 0, TAU);
                ctx.fill();
              }
            }
          }
        }
      }

      grove(20,195,['#39754990','#66934a90','#97b64f80']);
      // 4. 左侧清澈翡翠睡莲荷塘、太湖奇石驳岸、木质亲水栈道低栏与盛开粉白睡莲
      const pondGrad = ctx.createRadialGradient(445, 814, 35, 445, 814, 465);
      pondGrad.addColorStop(0.0, '#a6d4ce');
      pondGrad.addColorStop(0.55, '#72ada6');
      pondGrad.addColorStop(1.0, '#4f8682');
      ctx.fillStyle = pondGrad;
      ctx.beginPath();
      ctx.ellipse(455, 816, 465, 92, 0, 0, TAU);
      ctx.fill();

      // 池畔错落雅致的棱角青灰太湖石叠景（带水际苔藓与水中微影）
      const paintGardenRock = (rx, ry, sc) => {
        ctx.save();
        ctx.translate(rx, ry);
        ctx.scale(sc, sc);
        ctx.fillStyle = '#7b867f';
        ctx.beginPath();
        ctx.moveTo(-46, 18);
        ctx.lineTo(-38, -14);
        ctx.lineTo(-14, -34);
        ctx.lineTo(18, -26);
        ctx.lineTo(42, -6);
        ctx.lineTo(48, 18);
        ctx.closePath();
        ctx.fill();
        ctx.fillStyle = '#aeb7ae';
        ctx.beginPath();
        ctx.moveTo(-36, -12);
        ctx.lineTo(-14, -34);
        ctx.lineTo(14, -24);
        ctx.lineTo(-4, -2);
        ctx.closePath();
        ctx.fill();
        ctx.fillStyle = 'rgba(72, 116, 74, 0.48)';
        ctx.fillRect(-42, 11, 84, 7);
        ctx.restore();
      };
      paintGardenRock(112, 764, 1.05);
      paintGardenRock(842, 768, 0.85);

      // 层叠翡翠睡莲浮叶与多瓣盛放粉白金蕊睡莲
      const rng = createRng(2326);
      for (let l = 0; l < 22; l++) {
        const lx = 105 + rng() * 685;
        const ly = 768 + rng() * 88;
        const rx = 18 + rng() * 19;
        ctx.fillStyle = l % 3 === 0 ? '#4d8258' : l % 2 === 0 ? '#629c68' : '#7cb478';
        ctx.beginPath();
        ctx.ellipse(lx, ly, rx, rx * 0.36, 0, 0.25, TAU - 0.15);
        ctx.lineTo(lx, ly);
        ctx.closePath();
        ctx.fill();

        if (l % 4 === 0) {
          ctx.fillStyle = '#fff5f7';
          for (const [ox, ang] of [[-7, 0.4], [7, -0.4], [-4, 0.18], [4, -0.18]]) {
            ctx.beginPath();
            ctx.ellipse(lx + ox, ly - 5, 7.5, 4.5, ang, 0, TAU);
            ctx.fill();
          }
          ctx.fillStyle = '#f29cb2';
          ctx.beginPath();
          ctx.ellipse(lx, ly - 7, 5, 6.5, 0, 0, TAU);
          ctx.fill();
          ctx.fillStyle = '#f7d668';
          ctx.beginPath();
          ctx.arc(lx, ly - 6, 2.5, 0, TAU);
          ctx.fill();
        }
      }

      for(let j=0;j<820;j++){
        const x=leaves()*1920;
        const y=833+leaves()*37;
        ctx.fillStyle=['#5c954c','#83a557','#b1c861','#427e55'][j%4];
        ctx.beginPath();ctx.ellipse(x,y,3+leaves()*6,9+leaves()*19,leaves()*2-1,0,TAU);ctx.fill();
      }
      for(const [x,scale] of [[26,.75],[208,.75],[355,.46],[1080,.65],[1190,.48],[1640,.86],[1860,.8]]){
        drawHydrangeaBush(ctx,x,859,scale,x+61);
      }
      // 5. 园林路畔盛开的淡蓝/丁香紫/粉白绣球花丛（大幅提升江南植物园丰富色彩！）
      drawHydrangeaBush(ctx, 138, 858, 1.08, 601);
      drawHydrangeaBush(ctx, 975, 846, 0.92, 602);
      drawHydrangeaBush(ctx, 1785, 854, 1.12, 603);

      // 6. 暖白青石板园林漫步小径（精细石块错缝铺装与树荫光斑）
      const pathGrad = ctx.createLinearGradient(0, 862, 0, 1080);
      pathGrad.addColorStop(0.0, '#e8e4d7');
      pathGrad.addColorStop(0.55, '#d6d0c1');
      pathGrad.addColorStop(1.0, '#bdb7a6');
      ctx.fillStyle = pathGrad;
      ctx.fillRect(0, 865, 1920, 215);

      ctx.strokeStyle = 'rgba(124, 120, 108, 0.28)';
      ctx.lineWidth = 1.6;
      for (const py of [912, 968, 1028]) {
        ctx.beginPath();
        ctx.moveTo(0, py);
        ctx.lineTo(1920, py);
        ctx.stroke();
      }
      for (let s = 0; s < 16; s++) {
        ctx.beginPath();
        ctx.moveTo(135 * s, 865);
        ctx.lineTo(135 * s - 55, 1080);
        ctx.stroke();
      }
      for(let n=0;n<265;n++){
        const x=leaves()*1920,y=876+leaves()*204;
        ctx.fillStyle='rgba(255,255,206,.33)';
        ctx.beginPath();ctx.ellipse(x,y,4+leaves()*24,1+leaves()*6,-.23,0,TAU);ctx.fill();
      }
    },
  });

  // 2. 精雕江南粉墙黛瓦【中式月洞门】前景镂空图层（含海棠花漏窗、水墨竹影与青砖拱券）
  const moonGateOverlay = bake2DLayer(1920, 1080, (ctx) => {
    const cx = 960;
    const cy = 548;
    const radius = 385;

    // 江南温润粉白石灰墙底色与细腻水渍肌理
    const wallGrad = ctx.createLinearGradient(0, 0, 0, 1080);
    wallGrad.addColorStop(0, '#f1ece1');
    wallGrad.addColorStop(1, '#dfd8ca');
    ctx.fillStyle = wallGrad;
    ctx.fillRect(0, 0, 1920, 1080);

    // 墙脚青砖与檐下阴影。
    const eaves=ctx.createLinearGradient(0,63,0,204);
    eaves.addColorStop(0,'rgba(60,52,38,.26)');
    eaves.addColorStop(1,'rgba(102,87,59,0)');
    ctx.fillStyle=eaves;ctx.fillRect(0,63,1920,142);
    const masonry=createRng(1585);
    for(let row=0;row<5;row++)for(let x=-88;x<1920;x+=88){
      ctx.fillStyle=masonry()>.5?'#767a77':'#7d817e';
      ctx.fillRect(x+row%2*44,955+row*29,86,27);
    }
    for(let n=0;n<7100;n++){
      ctx.fillStyle=n%2?'rgba(97,82,62,.076)':'rgba(255,252,239,.34)';
      ctx.fillRect(masonry()*1920,60+masonry()*898,1+masonry()*5,1.8);
    }
    // 墙面雅致青翠水墨修竹与疏影（左右自然呼应）
    for (const [bx, lean] of [[155, 16], [208, -10], [1710, -18], [1765, 12]]) {
      ctx.strokeStyle = 'rgba(84, 114, 92, 0.34)';
      ctx.lineWidth = 6;
      ctx.beginPath();
      ctx.moveTo(bx, 1080);
      ctx.quadraticCurveTo(bx + lean, 600, bx - lean * 0.5, 120);
      ctx.stroke();
      ctx.fillStyle = 'rgba(72, 108, 82, 0.36)';
      for (let k = 0; k < 5; k++) {
        const ly = 240 + k * 115;
        ctx.beginPath();
        ctx.ellipse(bx + (k % 2 === 0 ? 28 : -28), ly, 26, 6.5, k % 2 === 0 ? 0.35 : -0.35, 0, TAU);
        ctx.fill();
      }
    }

    // 墙体左右两侧经典江南【海棠冰裂纹花漏窗】(Lattice Leak Windows)
    for (const lx of [285, 1635]) {
      const ly = 490;
      const lr = 96;
      ctx.fillStyle = 'rgba(138, 166, 148, 0.22)';
      ctx.strokeStyle = '#5a6166';
      ctx.lineWidth = 8;
      ctx.beginPath();
      ctx.arc(lx, ly, lr, 0, TAU);
      ctx.fill();
      ctx.stroke();
      // 海棠花心对称雕砖棂格
      ctx.lineWidth = 3.2;
      ctx.strokeStyle = '#6c7378';
      ctx.strokeRect(lx - 46, ly - 46, 92, 92);
      ctx.beginPath();
      ctx.arc(lx, ly, 32, 0, TAU);
      ctx.moveTo(lx - lr, ly);
      ctx.lineTo(lx + lr, ly);
      ctx.moveTo(lx, ly - lr);
      ctx.lineTo(lx, ly + lr);
      ctx.stroke();
    }

    // 顶部古典江南黛青小青瓦起伏墙头与滴水瓦当
    ctx.fillStyle = '#323a40';
    ctx.fillRect(0, 0, 1920, 68);
    ctx.fillStyle = '#4a535b';
    for (let t = 0; t < 48; t++) {
      ctx.beginPath();
      ctx.arc(20 + t * 40, 68, 17, 0, Math.PI);
      ctx.fill();
    }
    ctx.fillStyle = '#252b30';
    ctx.fillRect(0, 56, 1920, 6);

    // 中央圆形月洞门透明视窗挖空
    ctx.save();
    ctx.globalCompositeOperation = 'destination-out';
    ctx.beginPath();
    ctx.arc(cx, cy, radius, 0, TAU);
    ctx.fill();
    ctx.restore();

    // 精致青砖楔形拱券双环门框（逐块砌砖线细节）
    ctx.strokeStyle = '#4f575d';
    ctx.lineWidth = 28;
    ctx.beginPath();
    ctx.arc(cx, cy, radius + 12, 0, TAU);
    ctx.stroke();

    ctx.strokeStyle = 'rgba(218, 214, 204, 0.42)';
    ctx.lineWidth = 1.6;
    for (let b = 0; b < 44; b++) {
      const a = (b / 44) * TAU;
      ctx.beginPath();
      ctx.moveTo(cx + Math.cos(a) * (radius - 1), cy + Math.sin(a) * (radius - 1));
      ctx.lineTo(cx + Math.cos(a) * (radius + 26), cy + Math.sin(a) * (radius + 26));
      ctx.stroke();
    }

    ctx.strokeStyle = '#9aa1a6';
    ctx.lineWidth = 3;
    ctx.beginPath();
    ctx.arc(cx, cy, radius + 1, 0, TAU);
    ctx.stroke();
  });

  // 3. 月洞门内预先透见的西湖烟波、拱桥远影与临湖双层雕花木楼（无缝衔接第 07 幕楼外楼）
  const westLakePeek = bakeAtelierLayer({
    seed: 20250867,
    paper: {
      baseColor: '#efe7d6',
      tintColor: '#d7ded9',
      mode: 'xuan',
      grainStrength: 0.82,
      vignette: 0.16,
    },
    drawBrush: (b) => {
      b.noStroke();
      b.fill('#7c9091', 84);
      b.fillBleed(0.46);
      b.fillTexture(0.42, 0.28);
      b.polygon([[480, 575], [690, 415], [960, 480], [1220, 398], [1480, 575]]);
    },
    over2D: (ctx) => {
      const waterGrad = ctx.createLinearGradient(0, 560, 0, 940);
      waterGrad.addColorStop(0, 'rgba(164, 188, 184, 0.6)');
      waterGrad.addColorStop(1, 'rgba(202, 214, 208, 0.35)');
      ctx.fillStyle = waterGrad;
      ctx.fillRect(460, 560, 1000, 380);

      // 远岸民居与临水倒影。
      const shore=createRng(1997);
      for(let x=565;x<1340;x+=34){
        const y=512+shore()*26;
        ctx.fillStyle='#f1eee2';ctx.fillRect(x,y,38,560-y);
        ctx.fillStyle='#768385';ctx.fillRect(x+7,y+10,8,10);
        ctx.beginPath();ctx.moveTo(x-4,y);ctx.lineTo(x+12,y-10);ctx.lineTo(x+26,y-10);ctx.lineTo(x+43,y);ctx.fill();
      }
      for(let i=0;i<230;i++){
        const x=555+shore()*816;
        const y=571+shore()*242;
        ctx.fillStyle=i%2?'rgba(247,242,228,.7)':'rgba(98,127,125,.18)';
        ctx.fillRect(x,y,6+shore()*60,1.3+shore());
      }
      // 远处单拱石桥柔影
      ctx.fillStyle = 'rgba(72, 86, 86, 0.45)';
      ctx.fillRect(620, 558, 340, 10);
      ctx.beginPath();
      ctx.arc(790, 568, 38, Math.PI, 0);
      ctx.strokeStyle = 'rgba(66, 80, 82, 0.56)';
      ctx.lineWidth = 6;
      ctx.stroke();

      // 临湖精致双层翘角雕花木楼（楼外楼意向：重檐黛瓦、暖黄海棠格窗与双盏暖红宫灯）
      const px = 1068;
      const py = 468;
      ctx.fillStyle = '#523424';
      ctx.fillRect(px + 18, py + 24, 236, 120);
      // 底层与二层暖黄通明雕花窗
      ctx.fillStyle = '#fbd084';
      ctx.fillRect(px + 42, py + 38, 188, 36);
      ctx.fillRect(px + 42, py + 92, 188, 38);
      ctx.strokeStyle = '#6c4026';
      ctx.lineWidth = 2.6;
      for (let g = 1; g < 5; g++) {
        const gx = px + 42 + g * 37.6;
        ctx.beginPath();
        ctx.moveTo(gx, py + 38);
        ctx.lineTo(gx, py + 130);
        ctx.stroke();
      }
      // 重檐飞翘歇山黛瓦屋顶
      for (const [ry, rw] of [[py + 86, 268], [py + 28, 286]]) {
        ctx.fillStyle = '#2d3133';
        ctx.beginPath();
        ctx.moveTo(px + 136 - rw / 2, ry);
        ctx.quadraticCurveTo(px + 136, ry - 44, px + 136 + rw / 2, ry);
        ctx.closePath();
        ctx.fill();
      }
      // 檐角两盏暖红小宫灯
      for (const lx of [px + 34, px + 238]) {
        ctx.fillStyle = '#df4c36';
        ctx.beginPath();
        ctx.ellipse(lx, py + 96, 6, 8, 0, 0, TAU);
        ctx.fill();
      }

      ctx.fillStyle='#736154';
      for(let x=px+24;x<px+254;x+=32)ctx.fillRect(x,py+144,5,27);
      ctx.fillRect(px+4,py+144,264,7);
      ctx.fillStyle='#b4b7a8';ctx.fillRect(500,822,920,114);
      ctx.fillStyle='#797f74';ctx.fillRect(500,822,920,9);
      for(let x=570;x<1360;x+=95)ctx.fillRect(x,829,2,112);
      for(let x=540;x<1300;x+=12) {
        ctx.fillStyle=shore()>.5?'#779873':'#8ea578';
        ctx.beginPath();ctx.ellipse(x,820,8+shore()*10,14+shore()*25,shore()-.5,0,TAU);ctx.fill();
      }
      // 月洞门上沿垂落的江南翠柳细丝与柳叶
      ctx.strokeStyle = 'rgba(78, 110, 82, 0.56)';
      ctx.lineWidth = 2;
      for (let w = 0; w < 7; w++) {
        const wx = 695 + w * 46 + shore()*28;
        const endY = 284 + shore()*168;
        ctx.beginPath();
        ctx.moveTo(wx, 170);
        ctx.quadraticCurveTo(wx + 14, 270, wx - 6, endY);
        ctx.stroke();
        ctx.fillStyle='rgba(80,117,74,.54)';
        for(let j=0;j<15;j++){
          const u=j/15, side=j%2?-1:1;
          const lx=wx+28*(1-u)*u-6*u*u;
          const ly=170*(1-u)**2+540*u*(1-u)+endY*u*u;
          ctx.beginPath();ctx.ellipse(lx+side*5,ly+10,2+shore(),9+shore()*9,-side*(.18+shore()*.38),0,TAU);ctx.fill();
        }
      }
    },
  });

  return {
    botanicalGardenBg,
    moonGateOverlay,
    westLakePeek,
  };
}

/** 睡莲荷塘清波下悠然巡游的两尾灵动红白锦鲤 (Koi Fish) */
function drawPondKoi(ctx, t) {
  const fishes = [
    { cx: 330, cy: 822, rx: 110, ry: 20, spd: 0.42, phase: 0.4, col: '#e65a3c' },
    { cx: 560, cy: 806, rx: 92, ry: 18, spd: -0.36, phase: 2.1, col: '#f29a44' },
  ];
  ctx.save();
  for (const f of fishes) {
    const a = t * f.spd + f.phase;
    const fx = f.cx + Math.cos(a) * f.rx;
    const fy = f.cy + Math.sin(a) * f.ry;
    const ang = Math.atan2(Math.cos(a) * f.ry * f.spd, -Math.sin(a) * f.rx * f.spd);

    ctx.save();
    ctx.translate(fx, fy);
    ctx.rotate(ang);
    ctx.globalAlpha = 0.72;
    // 锦鲤流线身体与摇摆尾鳍
    ctx.fillStyle = f.col;
    ctx.beginPath();
    ctx.ellipse(0, 0, 14, 4.5, 0, 0, TAU);
    ctx.fill();
    ctx.fillStyle = '#fff5ea';
    ctx.beginPath();
    ctx.ellipse(-2, 0, 5, 3.2, 0, 0, TAU);
    ctx.fill();
    const wag = Math.sin(t * 7.5 + f.phase) * 4;
    ctx.fillStyle = f.col;
    ctx.beginPath();
    ctx.moveTo(-12, 0);
    ctx.lineTo(-22, -5 + wag);
    ctx.lineTo(-22, 5 + wag);
    ctx.closePath();
    ctx.fill();
    ctx.restore();
  }
  ctx.restore();
}

export function renderAt(ctx, clock, layers, sub) {
  const { localBar, spanBars, t } = clock;
  const gatePhase = smootherstep(1.82, 2.96, localBar);

  ctx.drawImage(layers.botanicalGardenBg, 0, 0);
  drawPondKoi(ctx, t);

  // 水杉林间斜洒的动态金色丁达尔晨光束
  ctx.save();
  for (let ray = 0; ray < 5; ray++) {
    const rx = 190 + ray * 325 + Math.sin(t * 0.6 + ray) * 18;
    const beam = ctx.createLinearGradient(rx, 0, rx + 290, 920);
    beam.addColorStop(0, 'rgba(255, 251, 214, 0.36)');
    beam.addColorStop(0.65, 'rgba(255, 248, 206, 0.13)');
    beam.addColorStop(1, 'rgba(255, 248, 206, 0)');
    ctx.fillStyle = beam;
    ctx.beginPath();
    ctx.moveTo(rx, 0);
    ctx.lineTo(rx + 125, 0);
    ctx.lineTo(rx + 445, 920);
    ctx.lineTo(rx + 225, 920);
    ctx.closePath();
    ctx.fill();
  }
  ctx.restore();

  // 林间漂浮的细碎阳光花粉微光
  drawFloatingStardust(ctx, t, {
    count: 48,
    palette: ['#fffbe0', '#e8f5c8', '#cfe8ff'],
    driftY: -12,
    alpha: 0.68,
    seed: 2326,
  });

  if (gatePhase > 0.35) {
    ctx.save();
    ctx.globalAlpha = smoothstep(0.35, 0.85, gatePhase);
    ctx.drawImage(layers.westLakePeek, 0, 0);
    ctx.restore();
  }

  // 一年后重逢、步伐更松弛默契的十五与辣条（江南盛夏轻盈穿搭）
  drawCouple(ctx, {
    x: lerp(655, 1035, localBar / spanBars),
    y: lerp(942, 892, gatePhase),
    scale: lerp(1.06, 0.94, gatePhase),
    spacing: 78,
    season: 'midsummer_hz',
    style: 'watercolor',
    interaction: 'walk_together',
    wind: 0.32,
    t,
  });

  // Bar 25–26：精雕粉墙黛瓦中式月洞门由画幅外平滑收拢框住西湖烟波
  if (gatePhase > 0.01) {
    const gateZoom = lerp(2.65, 1.02, smootherstep(0, 0.72, gatePhase));
    withCameraTransform(ctx, { zoom: gateZoom, anchorX: 960, anchorY: 548 }, (g) => {
      g.save();
      g.globalAlpha = smoothstep(0.01, 0.25, gatePhase);
      g.drawImage(layers.moonGateOverlay, 0, 0);
      g.restore();
    });
  }


}
