/**
 * 【全片画质精修 · 第 2 批】第 08 幕：首都机场接机与帝都中轴线 (`src/scenes/scene08_centralAxis.js`)
 * Bar 31–36 (10.0s, 2026.03)
 *
 * 视觉风格与地名纪律：
 * - 故宫宫廷重彩与金石套色绘本质感（朱砂红、明黄琉璃、汉白玉、和玺青绿、初春桃花粉）；
 * - Bar 31–32：【首都机场】T3 标志性红金龙鳞穹顶、白色空间网架采光天窗、二层玻璃连廊与窗外客机尾翼剪影（0 航司商标）；
 * - Bar 32–34：苍翠景山松林与三重金顶【万春亭】、居中宏伟重檐庑殿【太和殿】三台汉白玉须弥座、
 *   两侧标志性十字歇山【故宫角楼】、金色门钉朱红宫门、双侧苍劲初春桃花枝取景；
 * - Bar 34–35：预烘焙晚霞彩云下的博物馆级【天坛祈年殿】、明代古柏群与汉白玉丹陛桥大道；
 * - Bar 35–36：橘粉晚霞重檐金顶【天安门城楼】（八盏大红宫灯、金水桥与华表、降旗剪影）+
 *   【国家大剧院】“水上明珠”银钛金属经纬肋条穹顶与暖金透明玻璃幕帘镜面水影。
 * - 严禁给故宫/天坛/天安门/国家大剧院贴浮空地名标签，100% 纯建筑造型呈现。
 */

import { wash } from '../kit/illustration.js';
import { TAU, lerp, smoothstep, smootherstep, createRng } from '../beat/timeline.js';
import { bakeAtelierLayer } from '../kit/atelier.js';
import { drawTempleOfHeaven, drawVolumetricCloud } from '../kit/landmarks.js';
import { drawTransitSignboard } from '../kit/typography.js';
import { drawCharacter, drawCouple } from '../rig/couple.js';

/** 绘制一株苍劲多层次的北京皇家园林明代古柏树 (Ancient Imperial Cypress) */
function stoneFloor(ctx, y, glazed = false) {
  const rand = createRng(171+y);
  ctx.save();ctx.beginPath();ctx.rect(0,y,1920,1080-y);ctx.clip();
  for(let i=0;i<3400;i++) {
    const d=rand(), x=rand()*1920, sy=y+d*(1080-y);
    ctx.fillStyle=i%3?'rgba(113,83,67,.07)':'rgba(255,248,229,.25)';
    ctx.fillRect(x,sy,(2+rand()*14)*(.6+d),.6+rand()*1.5);
  }
  if (y!==788) {
    for (const depth of [.10,.23,.42,.68,.98]){
      const sy=y+depth*(1080-y);
      ctx.fillStyle='rgba(78,58,51,.17)';ctx.fillRect(0,sy,1920,1.8);
      ctx.fillStyle='rgba(255,249,217,.42)';ctx.fillRect(0,sy+2,1920,2);
    }
  }
  if(glazed){
    for (let x=25;x<1990;x+=234){
      ctx.fillStyle='rgba(255,249,217,.35)';
      ctx.beginPath();ctx.moveTo(x+12,y);ctx.lineTo(x+207,y);
      ctx.lineTo(x-296,1080);ctx.lineTo(x-536,1080);ctx.fill();
      wash(ctx,x,y,50,271,'#788b99',.38);
    }
    wash(ctx,1420,800,750,234,'#fff2c0',.45);
  }else{
    ctx.fillStyle='rgba(91,68,67,.14)';
    ctx.beginPath();ctx.moveTo(0,y);ctx.lineTo(1920,y);
    ctx.lineTo(1920,y+26);ctx.lineTo(300,y+56);ctx.lineTo(0,y+86);ctx.fill();
    wash(ctx,1190,995,790,320,'#ffe4a2',.26);
  }
  ctx.restore();
}

function drawAncientCypress(ctx, x, baseY, scale = 1, seed = 88) {
  ctx.save();
  ctx.translate(x, baseY);
  ctx.scale(scale, scale);

  // 苍劲微曲灰褐树干与侧枝
  ctx.strokeStyle = '#38302c';
  ctx.lineWidth = 14;
  ctx.lineCap = 'round';
  ctx.beginPath();
  ctx.moveTo(0, 0);
  ctx.quadraticCurveTo(-8, -62, 2, -135);
  ctx.stroke();
  ctx.lineWidth = 7;
  ctx.beginPath();
  ctx.moveTo(-2, -78);
  ctx.lineTo(-48, -118);
  ctx.moveTo(2, -96);
  ctx.lineTo(46, -134);
  ctx.stroke();

  // 层叠错落苍松柏叶云团（墨绿底影 + 黛青中调 + 暮金受光边缘）
  const pads = [
    [-46, -124, 48, 22, '#223632'], [44, -138, 46, 21, '#243a35'],
    [0, -162, 58, 28, '#28423b'], [-26, -148, 42, 20, '#315246'],
    [28, -116, 40, 18, '#2b473e'], [0, -184, 38, 19, '#395d4d'],
  ];
  for (const [px, py, rx, ry, col] of pads) {
    ctx.fillStyle = col;
    ctx.beginPath();
    ctx.ellipse(px, py, rx, ry, 0, 0, TAU);
    ctx.fill();
  }
  ctx.restore();
}

/** 绘制一座精细的重檐黄琉璃宫殿屋顶（含瓦垄纹理、正脊吻兽、和玺青绿斗拱彩画与朱红明柱） */
function drawImperialHall(ctx, cx, baseY, width, bodyH, roofH, {
  doubleEave = false,
  withPlatform = false,
} = {}) {
  ctx.save();
  ctx.translate(cx, baseY);

  // 可选三台汉白玉须弥座高台基（太和殿专属）
  if (withPlatform) {
    for (let t = 0; t < 3; t++) {
      const pw = width * (1.06 - t * 0.08);
      const py = -12 - t * 13;
      ctx.fillStyle = t % 2 === 0 ? '#f6f1e6' : '#e7dfd0';
      ctx.fillRect(-pw / 2, py, pw, 13);
      ctx.fillStyle = '#fdfaf2';
      for (let p = -10; p <= 10; p++) {
        ctx.fillRect((p / 10) * (pw * 0.48) - 1.5, py - 5, 3, 6);
      }
    }
    // 中央丹陛白玉御路
    ctx.fillStyle = '#ede5d6';
    ctx.fillRect(-26, -39, 52, 39);
    ctx.translate(0, -39);
  }

  // 朱红殿身与明柱隔扇窗
  const bw = width * 0.78;
  ctx.fillStyle = '#92251e';
  ctx.fillRect(-bw / 2, -bodyH, bw, bodyH);
  // 金红菱花隔扇门窗带
  ctx.fillStyle = 'rgba(242, 198, 108, 0.36)';
  ctx.fillRect(-bw * 0.36, -bodyH + 14, bw * 0.72, bodyH - 18);
  // 朱红明柱
  const colCount = 7;
  for (let c = 0; c <= colCount; c++) {
    const px = -bw / 2 + (bw / colCount) * c;
    ctx.fillStyle = '#5e1412';
    ctx.fillRect(px - 3, -bodyH + 10, 6, bodyH - 10);
    ctx.fillStyle = '#ba3428';
    ctx.fillRect(px - 1.5, -bodyH + 10, 2.5, bodyH - 10);
  }

  // 青绿鎏金和玺彩画斗拱额枋
  ctx.fillStyle = '#1c4f4b';
  ctx.fillRect(-bw / 2 - 4, -bodyH, bw + 8, 12);
  ctx.fillStyle = '#2d7569';
  ctx.fillRect(-bw / 2 - 3, -bodyH + 2, bw + 6, 5);
  ctx.fillStyle = '#efc458';
  ctx.fillRect(-bw / 2 - 4, -bodyH + 10, bw + 8, 3);
  for (let d = -bw / 2 + 4; d < bw / 2 - 4; d += 12) {
    ctx.fillRect(d, -bodyH + 3, 5, 4);
  }

  // 檐下深浅绿额枋、菱花彩画与朱漆隔扇
  if (bodyH > 26) {
    ctx.save();
    const step = bw/colCount;
    for(let c=0;c<colCount;c++){
      const lx=-bw/2+c*step;
      ctx.fillStyle='#173e45';ctx.fillRect(lx+4,-bodyH+7,step-8,8);
      ctx.fillStyle='#57938b';ctx.fillRect(lx+6,-bodyH+9,step-12,4);
      ctx.strokeStyle='#f7cc75';ctx.lineWidth=1;
      for (let d=0;d<3;d++){
        const center=lx+(d+1)*step/4;
        ctx.beginPath();ctx.moveTo(center-5,-bodyH+11);ctx.lineTo(center,-bodyH+8);
        ctx.lineTo(center+5,-bodyH+11);ctx.lineTo(center,-bodyH+14);
        ctx.closePath();ctx.stroke();
      }
      if(step>28){
        ctx.fillStyle='#522225';ctx.fillRect(lx+6,-bodyH+16,step-12,bodyH-21);
        for(let col=0;col<5;col++) {
          for(let row=0;row<3;row++){
            const h=(bodyH-22)/4;
            ctx.fillStyle=col%2?'#c88b54':'#b56739';
            ctx.fillRect(lx+7+(step-13)*col/5, -bodyH+17+row*h, (step-13)/5-1.5,h-1);
          }
        }
      }
    }
    const shade=ctx.createLinearGradient(0,-bodyH,0,0);
    shade.addColorStop(0,'rgba(37,24,49,.52)');shade.addColorStop(1,'rgba(68,19,19,.02)');
    ctx.fillStyle=shade;ctx.fillRect(-bw/2,-bodyH,bw,bodyH);
    ctx.restore();
  }
  // 绘制庑殿顶琉璃金瓦坡面（含瓦垄与正脊吻兽）
  const drawRoofTier = (ry, rw, rh) => {
    const ridgeW = rw * 0.36;
    const trace = () => {
      ctx.beginPath();
      ctx.moveTo(-rw * 0.52, ry + 3);
      ctx.quadraticCurveTo(-rw * 0.32, ry - rh * 0.35, -ridgeW * 0.5, ry - rh);
      ctx.lineTo(ridgeW * 0.5, ry - rh);
      ctx.quadraticCurveTo(rw * 0.32, ry - rh * 0.35, rw * 0.52, ry + 3);
      ctx.quadraticCurveTo(0, ry + 8, -rw * 0.52, ry + 3);
      ctx.closePath();
    };
    trace();
    const rg = ctx.createLinearGradient(-rw * 0.4, ry - rh, rw * 0.4, ry + 6);
    rg.addColorStop(0.0, '#fce078');
    rg.addColorStop(0.45, '#f2bf46');
    rg.addColorStop(0.85, '#d18f22');
    rg.addColorStop(1.0, '#ad6e16');
    ctx.fillStyle = rg;
    ctx.fill();

    // 琉璃瓦垄细线
    ctx.save();
    trace();
    ctx.clip();
    ctx.strokeStyle = 'rgba(138, 82, 16, 0.36)';
    ctx.lineWidth = 1.25;
    for (let k = -16; k <= 16; k++) {
      const f = k / 16;
      ctx.beginPath();
      ctx.moveTo(f * ridgeW * 0.5, ry - rh);
      ctx.quadraticCurveTo(f * rw * 0.28, ry - rh * 0.38, f * rw * 0.54, ry + 8);
      ctx.stroke();
    }
    ctx.restore();

    trace();
    ctx.strokeStyle = '#8b5412';
    ctx.lineWidth = 2;
    ctx.stroke();

    // 琉璃檐口的滴水瓦当与斜脊小兽
    ctx.save();
    const tiles=Math.ceil(rw/7);
    for(let j=1;j<tiles;j++){
      const f=j/tiles, x=rw*1.04*(f-.5), y=ry+3+10*f*(1-f);
      ctx.fillStyle='#a85617';ctx.beginPath();ctx.arc(x,y,2.25,0,TAU);ctx.fill();
      ctx.fillStyle='#ffdc72';ctx.beginPath();ctx.arc(x-.55,y-.7,1.6,0,TAU);ctx.fill();
    }
    for(const sign of [-1,1]){
      for(let j=0;j<4;j++){
        const u=.69+j*.07;
        const x=sign*(ridgeW*.5*(1-u)**2+.64*rw*u*(1-u)+rw*.52*u*u);
        const y=ry-rh*(1-u)**2-.7*rh*u*(1-u)+3*u*u;
        ctx.fillStyle='#a56524';ctx.beginPath();ctx.ellipse(x,y-1.4,2.3,4,-sign*.4,0,TAU);ctx.fill();
        ctx.fillStyle='#ffe08b';ctx.beginPath();ctx.arc(x+sign*1.8,y-5,1.75,0,TAU);ctx.fill();
      }
    }
    ctx.restore();
    // 正脊明黄脊饰与两端翘起鸱吻脊兽
    ctx.strokeStyle = '#fff3b8';
    ctx.lineWidth = 3.2;
    ctx.beginPath();
    ctx.moveTo(-ridgeW * 0.5, ry - rh);
    ctx.lineTo(ridgeW * 0.5, ry - rh);
    ctx.stroke();
    ctx.fillStyle = '#fae078';
    ctx.fillRect(-ridgeW * 0.5 - 3, ry - rh - 10, 6, 11);
    ctx.fillRect(ridgeW * 0.5 - 3, ry - rh - 10, 6, 11);
  };

  if (doubleEave) {
    // 下檐 + 夹层朱壁青斗拱 + 上层宏伟大庑殿顶
    drawRoofTier(-bodyH + 2, width, roofH * 0.56);
    ctx.fillStyle = '#8e221b';
    ctx.fillRect(-bw * 0.36, -bodyH - roofH * 0.54, bw * 0.72, 18);
    ctx.fillStyle = '#245e56';
    ctx.fillRect(-bw * 0.37, -bodyH - roofH * 0.54, bw * 0.74, 7);
    drawRoofTier(-bodyH - roofH * 0.52, width * 0.84, roofH * 0.72);
  } else {
    drawRoofTier(-bodyH + 2, width, roofH);
  }

  ctx.restore();
}

/** 绘制故宫标志性九梁十八柱【角楼】精巧多层十字歇山飞檐轮廓 */
function drawCornerWatchtower(ctx, cx, baseY, scale = 1) {
  ctx.save();
  ctx.translate(cx, baseY);
  ctx.scale(scale, scale);

  // 白石城台底座与朱红楼阁身
  ctx.fillStyle = '#8a231d';
  ctx.fillRect(-52, -34, 104, 34);
  ctx.fillStyle = '#ece6d8';
  ctx.fillRect(-56, -38, 112, 6);

  // 三重灵动错落金琉璃飞檐与中央攒尖宝顶
  const tiers = [
    { y: -38, w: 122, h: 24 },
    { y: -62, w: 94, h: 24 },
    { y: -84, w: 62, h: 28 },
  ];
  for (const t of tiers) {
    ctx.fillStyle = '#92261e';
    ctx.fillRect(-t.w * 0.32, t.y - 14, t.w * 0.64, 16);
    ctx.fillStyle = '#245d55';
    ctx.fillRect(-t.w * 0.33, t.y - 14, t.w * 0.66, 5);

    const g = ctx.createLinearGradient(0, t.y - t.h, 0, t.y);
    g.addColorStop(0, '#fae078');
    g.addColorStop(1, '#c9881e');
    ctx.fillStyle = g;
    ctx.beginPath();
    ctx.moveTo(-t.w * 0.56, t.y - 6);
    ctx.quadraticCurveTo(-t.w * 0.22, t.y - 14, 0, t.y - t.h - 10);
    ctx.quadraticCurveTo(t.w * 0.22, t.y - 14, t.w * 0.56, t.y - 6);
    ctx.closePath();
    ctx.fill();
    ctx.strokeStyle = '#8a5212';
    ctx.lineWidth = 1.6;
    ctx.stroke();
  }
  ctx.fillStyle = '#fff0a6';
  ctx.beginPath();
  ctx.arc(0, -124, 4.5, 0, TAU);
  ctx.fill();
  ctx.restore();
}

export function initScene() {
  // 1. 首都机场 T3 标志性红金流线巨型龙鳞拱顶与阳光玻璃到达大厅 (1920x1080)
  const capitalAirportHall = bakeAtelierLayer({
    seed: 20260308,
    paper: {
      baseColor: '#d5e4f1',
      tintColor: '#f3eee4',
      mode: 'cinema',
      grainStrength: 0.52,
      vignette: 0.14,
    },
    under2D: (ctx) => {
      // 幕墙外清朗初春北京蓝天
      const sky = ctx.createLinearGradient(0, 140, 0, 765);
      sky.addColorStop(0.0, '#6ba8df');
      sky.addColorStop(0.65, '#c7e3f7');
      sky.addColorStop(1.0, '#eef5fa');
      ctx.fillStyle = sky;
      ctx.fillRect(0, 140, 1920, 625);
    },
    over2D: (ctx) => {
      // 窗外远景春云、停机坪剪影与一架简约无标洁白客机尾翼轮廓
      drawVolumetricCloud(ctx, 340, 390, 0.72, { alpha: 0.9 });
      drawVolumetricCloud(ctx, 1590, 365, 0.78, { alpha: 0.9 });

      // 舷窗之外，冷灰色远山、机库和塔台逐层压低。
      const horizonRand=createRng(3020);
      ctx.save();
      for(let k=0;k<2;k++){
        ctx.fillStyle=k?'#b8cbd4':'#cbdde2';ctx.beginPath();ctx.moveTo(0,700);
        for(let x=-40;x<=2010;x+=60){
          ctx.lineTo(x,565+23*k+Math.sin(x*.009+k)*17-28*horizonRand());
        }
        ctx.lineTo(1920,700);ctx.fill();
      }
      ctx.fillStyle='#a8b8c3';ctx.fillRect(0,635,1920,130);
      for(let x=-20;x<1920;x+=124){
        const ht=18+horizonRand()*29;
        ctx.fillStyle='#dee3e6';ctx.fillRect(x,635-ht,120,ht);
        ctx.fillStyle='#7f9cb4';ctx.fillRect(x+4,640-ht,112,7);
        ctx.fillStyle='#ffedc1';ctx.fillRect(x,695,78,2);
      }
      ctx.fillStyle='#e8ecec';ctx.fillRect(335,482,23,149);
      ctx.fillStyle='#859aac';ctx.fillRect(350,482,8,149);
      ctx.fillStyle='#637e94';ctx.beginPath();ctx.moveTo(312,460);ctx.lineTo(380,460);
      ctx.lineTo(369,486);ctx.lineTo(323,486);ctx.fill();
      ctx.fillStyle='#f5f3eb';ctx.fillRect(306,454,80,7);ctx.fillRect(319,483,54,5);
      ctx.fillStyle='#627a91';ctx.fillRect(344,411,3,43);ctx.fillRect(355,432,3,22);
      ctx.restore();

      // 远景停机坪客机剪影（纯粹流线造型，0 航司徽标文字）
      ctx.save();
      ctx.translate(1545, 650);
      ctx.fillStyle = '#e8edf2';
      ctx.beginPath();
      ctx.moveTo(-210, 0);
      ctx.quadraticCurveTo(-120, -22, 130, -18);
      ctx.lineTo(185, -72);
      ctx.lineTo(222, -72);
      ctx.lineTo(195, -14);
      ctx.lineTo(210, 6);
      ctx.lineTo(-210, 12);
      ctx.closePath();
      ctx.fill();
      ctx.fillStyle = '#c8483c';
      ctx.beginPath();
      ctx.moveTo(165, -45);
      ctx.lineTo(185, -72);
      ctx.lineTo(222, -72);
      ctx.lineTo(205, -45);
      ctx.closePath();
      ctx.fill();
      ctx.restore();

      ctx.fillStyle='#708eaa';
      for(let i=0;i<23;i++)ctx.fillRect(1415+i*10,643,4,4);
      ctx.fillStyle='rgba(255,255,255,.15)';
      for(let x=0;x<2000;x+=445){
        ctx.beginPath();ctx.moveTo(x,298);ctx.lineTo(x+125,298);
        ctx.lineTo(x-70,765);ctx.lineTo(x-190,765);ctx.fill();
      }
      // 落地玻璃幕墙空间钢柱与横向幕墙肋条
      ctx.strokeStyle = 'rgba(92, 114, 138, 0.42)';
      ctx.lineWidth = 3;
      for (const gy of [360, 490, 620]) {
        ctx.beginPath();
        ctx.moveTo(0, gy);
        ctx.lineTo(1920, gy);
        ctx.stroke();
      }
      for (let i = 0; i < 9; i++) {
        const topX = 110 + i * 218;
        const botX = 25 + i * 234;
        const colGrad = ctx.createLinearGradient(topX - 10, 0, topX + 10, 0);
        colGrad.addColorStop(0, '#78889a');
        colGrad.addColorStop(0.5, '#d4dde6');
        colGrad.addColorStop(1, '#5d6c7d');
        ctx.strokeStyle = colGrad;
        ctx.lineWidth = 14;
        ctx.beginPath();
        ctx.moveTo(topX, 175);
        ctx.lineTo(botX, 765);
        ctx.stroke();
      }

      // 二层玻璃观景连廊与暖灰墙板
      ctx.fillStyle = '#d6d2c8';
      ctx.fillRect(0, 672, 1920, 22);
      ctx.fillStyle = 'rgba(182, 212, 232, 0.34)';
      ctx.fillRect(0, 616, 1920, 56);
      ctx.strokeStyle = '#8b96a2';
      ctx.lineWidth = 3;
      ctx.beginPath();
      ctx.moveTo(0, 616);
      ctx.lineTo(1920, 616);
      ctx.stroke();

      // 标志性首都机场 T3 暖红 -> 明金流线巨型龙鳞拱顶吊顶（极具辨识度，零文字商标）
      const roof = ctx.createLinearGradient(0, 0, 0, 295);
      roof.addColorStop(0.0, '#962922');
      roof.addColorStop(0.38, '#c84a32');
      roof.addColorStop(0.72, '#e4964c');
      roof.addColorStop(1.0, '#f7dd9e');
      ctx.fillStyle = roof;
      ctx.beginPath();
      ctx.moveTo(0, 0);
      ctx.lineTo(1920, 0);
      ctx.lineTo(1920, 265);
      ctx.quadraticCurveTo(960, 148, 0, 265);
      ctx.closePath();
      ctx.fill();

      // 标志性辐射状白色空间钢管网架与菱形采光天窗
      ctx.strokeStyle = 'rgba(255, 250, 240, 0.65)';
      ctx.lineWidth = 3.2;
      for (let i = -6; i <= 6; i++) {
        ctx.beginPath();
        ctx.moveTo(960 + i * 78, 0);
        ctx.lineTo(960 + i * 185, 268);
        ctx.stroke();
      }
      ctx.fillStyle = 'rgba(255, 252, 238, 0.72)';
      for (let i = 0; i < 12; i++) {
        const tx = 65 + i * 158;
        ctx.beginPath();
        ctx.moveTo(tx, 52);
        ctx.lineTo(tx + 96, 52);
        ctx.lineTo(tx + 48, 128);
        ctx.closePath();
        ctx.fill();
      }

      // 透过天窗斜洒入到达大厅的温暖初春阳光束
      for (const sx of [320, 960, 1520]) {
        const ray = ctx.createLinearGradient(sx, 160, sx + 120, 920);
        ray.addColorStop(0, 'rgba(255, 250, 224, 0.24)');
        ray.addColorStop(1, 'rgba(255, 250, 224, 0)');
        ctx.fillStyle = ray;
        ctx.beginPath();
        ctx.moveTo(sx - 60, 160);
        ctx.lineTo(sx + 60, 160);
        ctx.lineTo(sx + 210, 960);
        ctx.lineTo(sx + 20, 960);
        ctx.closePath();
        ctx.fill();
      }

      // 镜面抛光浅米花岗岩到达大厅地面与通透石材拼缝
      const floorGrad = ctx.createLinearGradient(0, 765, 0, 1080);
      floorGrad.addColorStop(0.0, '#eae4d8');
      floorGrad.addColorStop(0.55, '#dcd5c7');
      floorGrad.addColorStop(1.0, '#c6beb0');
      ctx.fillStyle = floorGrad;
      ctx.fillRect(0, 765, 1920, 315);
      ctx.strokeStyle = 'rgba(138, 130, 118, 0.26)';
      ctx.lineWidth = 1.6;
      for (let fx = -6; fx <= 6; fx++) {
        ctx.beginPath();
        ctx.moveTo(960 + fx * 120, 765);
        ctx.lineTo(960 + fx * 220, 1080);
        ctx.stroke();
      }
      stoneFloor(ctx,765,true);
      wash(ctx,1550,350,670,530,'#fff6da',.52);
    },
  });

  // 2. 故宫宫廷重彩版画：景山万春亭 + 太和殿三台须弥座 + 两侧角楼 + 金钉朱门 (1920x1080)
  const forbiddenCityPrint = bakeAtelierLayer({
    seed: 20260382,
    paper: {
      baseColor: '#cbe0f2',
      tintColor: '#f3e1c0',
      mode: 'xuan',
      grainStrength: 0.78,
      vignette: 0.18,
    },
    under2D: (ctx) => {
      const sky = ctx.createLinearGradient(0, 0, 0, 625);
      sky.addColorStop(0.0, '#4d87c2');
      sky.addColorStop(0.5, '#a8cbe4');
      sky.addColorStop(0.85, '#e8ddc6');
      sky.addColorStop(1.0, '#f2dfc0');
      ctx.fillStyle = sky;
      ctx.fillRect(0, 0, 1920, 625);

      // 景山苍翠主峰与两翼副峰实心底座（稳稳托起万春亭，杜绝镂空伪影）
      const hillGrad = ctx.createLinearGradient(0, 240, 0, 465);
      hillGrad.addColorStop(0, '#5a7e67');
      hillGrad.addColorStop(1, '#395546');
      ctx.fillStyle = hillGrad;
      ctx.beginPath();
      ctx.moveTo(260, 465);
      ctx.quadraticCurveTo(460, 365, 650, 345);
      ctx.quadraticCurveTo(810, 286, 960, 266);
      ctx.quadraticCurveTo(1110, 286, 1270, 345);
      ctx.quadraticCurveTo(1460, 365, 1660, 465);
      ctx.closePath();
      ctx.fill();
    },
    drawBrush: (b) => {
      // p5.brush 矿彩苍松水彩覆盖景山坡麓
      b.noStroke();
      b.fill('#486b54', 78);
      b.fillBleed(0.3);
      b.fillTexture(0.45, 0.28);
      for (const [cx, cy, r] of [[520, 396, 68], [690, 355, 74], [830, 326, 72], [960, 312, 72], [1090, 326, 72], [1230, 355, 74], [1400, 396, 68]]) {
        b.circle(cx, cy, r);
      }
    },
    over2D: (ctx) => {
      // 晴空祥云点缀
      drawVolumetricCloud(ctx, 320, 148, 0.72, { alpha: 0.88 });
      drawVolumetricCloud(ctx, 1595, 142, 0.78, { alpha: 0.88 });

      // 1. 景山主峰之巅三重檐鎏金攒尖【万春亭】与上山石阶暗示
      const vx = 960;
      const vy = 278;
      ctx.fillStyle = '#efe7d8';
      ctx.fillRect(vx - 58, vy - 11, 116, 13);
      ctx.fillStyle = '#8b241e';
      ctx.fillRect(vx - 42, vy - 36, 84, 25);
      ctx.fillStyle = '#245c54';
      ctx.fillRect(vx - 44, vy - 36, 88, 6);
      for (let t = 0; t < 3; t++) {
        const w = 112 - t * 26;
        const y = vy - 34 - t * 19;
        ctx.fillStyle = t === 2 ? '#f6cc56' : '#dfa430';
        ctx.beginPath();
        ctx.moveTo(vx - w * 0.58, y);
        ctx.quadraticCurveTo(vx - w * 0.22, y - 9, vx, y - 24);
        ctx.quadraticCurveTo(vx + w * 0.22, y - 9, vx + w * 0.58, y);
        ctx.closePath();
        ctx.fill();
        ctx.strokeStyle = '#8f5914';
        ctx.lineWidth = 1.6;
        ctx.stroke();
      }
      ctx.fillStyle = '#fff0a4';
      ctx.beginPath();
      ctx.arc(vx, vy - 98, 5, 0, TAU);
      ctx.fill();

      // 2. 紫禁城宏阔深红院落连绵殿宇海（院墙高度严格压低在后殿飞檐以下 y=476，让所有重檐金顶与两侧角楼在蓝天下舒展起翘！）
      const courtGrad = ctx.createLinearGradient(0, 476, 0, 625);
      courtGrad.addColorStop(0, '#78221e');
      courtGrad.addColorStop(1, '#581917');
      ctx.fillStyle = courtGrad;
      ctx.fillRect(0, 476, 1920, 150);

      // 后排东西六宫连绵黄琉璃殿群（屋顶优雅跃入初春晴空）
      for (const rx of [320, 620, 1300, 1600]) {
        drawImperialHall(ctx, rx, 482, 280, 44, 52, { doubleEave: false });
      }
      // 中排左右配殿（体仁阁 / 弘义阁意向）
      drawImperialHall(ctx, 430, 566, 390, 56, 64, { doubleEave: false });
      drawImperialHall(ctx, 1490, 566, 390, 56, 64, { doubleEave: false });

      // 两侧极具北京故宫辨识度的多层飞檐【故宫角楼】（高挑翘角剪影干净映于蓝天！）
      drawCornerWatchtower(ctx, 142, 564, 1.24);
      drawCornerWatchtower(ctx, 1778, 564, 1.24);

      // 中轴线绝对视觉核心：三台汉白玉须弥座 + 重檐庑殿金顶【太和殿】
      drawImperialHall(ctx, 960, 616, 680, 64, 114, { doubleEave: true, withPlatform: true });

      // 3. 前景厚重朱砂红宫墙、琉璃瓦墙檐、三联【金色门钉朱红皇城宫门】与汉白玉栏杆金砖广场
      const wallGrad = ctx.createLinearGradient(0, 622, 0, 810);
      wallGrad.addColorStop(0, '#a02b22');
      wallGrad.addColorStop(1, '#7d1e19');
      ctx.fillStyle = wallGrad;
      ctx.fillRect(0, 622, 1920, 188);
      // 明黄琉璃压顶墙檐与檐影
      ctx.fillStyle = '#efc04a';
      ctx.fillRect(0, 608, 1920, 16);
      ctx.fillStyle = '#8b5714';
      ctx.fillRect(0, 624, 1920, 5);

      // 午门三券门洞意向：中轴主门 + 左右侧门（让精致金色门钉与朱红宫门在人物行走时始终清晰可见！）
      for (const [gx, gw, gh] of [[440, 118, 138], [960, 148, 152], [1480, 118, 138]]) {
        ctx.fillStyle = '#5e1412';
        ctx.beginPath();
        ctx.roundRect(gx - gw / 2, 802 - gh, gw, gh, [gw * 0.45, gw * 0.45, 0, 0]);
        ctx.fill();
        const dw = gw * 0.36;
        ctx.fillStyle = '#8d201c';
        ctx.fillRect(gx - dw - 3, 802 - gh + 26, dw, gh - 26);
        ctx.fillRect(gx + 3, 802 - gh + 26, dw, gh - 26);
        // 皇家鎏金门钉与兽面铺首金环
        ctx.fillStyle = '#f5cb62';
        for (const doorLeft of [gx - dw + 4, gx + 9]) {
          for (let row = 0; row < 5; row++) {
            for (let col = 0; col < 4; col++) {
              ctx.beginPath();
              ctx.arc(doorLeft + col * ((dw - 14) / 3), 802 - gh + 44 + row * 19, 2.1, 0, TAU);
              ctx.fill();
            }
          }
        }
        ctx.strokeStyle = '#f7d574';
        ctx.lineWidth = 2;
        ctx.beginPath();
        ctx.arc(gx - 12, 742, 5, 0, TAU);
        ctx.arc(gx + 12, 742, 5, 0, TAU);
        ctx.stroke();
      }

      // 汉白玉云龙望柱栏杆与御路金砖广场
      ctx.fillStyle = '#f6f1e6';
      ctx.fillRect(0, 794, 1920, 38);
      ctx.strokeStyle = 'rgba(156, 142, 122, 0.36)';
      ctx.lineWidth = 1.6;
      ctx.strokeRect(0, 794, 1920, 38);
      for (let p = 0; p < 24; p++) {
        ctx.fillStyle = '#fbf7ee';
        ctx.fillRect(28 + p * 82, 770, 14, 28);
        ctx.beginPath();
        ctx.arc(35 + p * 82, 769, 6.5, 0, TAU);
        ctx.fill();
      }

      const square = ctx.createLinearGradient(0, 832, 0, 1080);
      square.addColorStop(0, '#dfd7c8');
      square.addColorStop(1, '#c5bca9');
      ctx.fillStyle = square;
      ctx.fillRect(0, 832, 1920, 248);
      ctx.strokeStyle = 'rgba(132, 120, 104, 0.28)';
      ctx.lineWidth = 1.6;
      for (let s = -8; s <= 8; s++) {
        ctx.beginPath();
        ctx.moveTo(960 + s * 105, 832);
        ctx.lineTo(960 + s * 185, 1080);
        ctx.stroke();
      }
      stoneFloor(ctx,832);
    },
  });

  // 3. 晚霞古柏【天坛祈年殿】与汉白玉丹陛桥大道预烘焙静态底卷 (1920x1080)
  const templeOfHeavenBg = bakeAtelierLayer({
    seed: 20260384,
    paper: {
      baseColor: '#2d4678',
      tintColor: '#e48258',
      mode: 'watercolor',
      grainStrength: 0.68,
      vignette: 0.2,
    },
    under2D: (ctx) => {
      const sky = ctx.createLinearGradient(0, 0, 0, 800);
      sky.addColorStop(0.0, '#233b6e');
      sky.addColorStop(0.36, '#5c4b78');
      sky.addColorStop(0.68, '#d47452');
      sky.addColorStop(0.92, '#f8be7e');
      sky.addColorStop(1.0, '#ffe3a8');
      ctx.fillStyle = sky;
      ctx.fillRect(0, 0, 1920, 800);
    },
    over2D: (ctx) => {
      // 绚烂初春黄昏彩霞云卷
      drawVolumetricCloud(ctx, 360, 235, 0.96, {
        topColor: '#ffe7ba',
        midColor: '#f09c6e',
        shadowColor: '#6d4c78',
        alpha: 0.82,
      });
      drawVolumetricCloud(ctx, 1580, 205, 0.92, {
        topColor: '#ffe5b8',
        midColor: '#ea946a',
        shadowColor: '#5c4472',
        alpha: 0.78,
      });

      // 天坛皇家坛墙朱红低墙与绿琉璃墙顶
      ctx.fillStyle = '#7e2522';
      ctx.fillRect(0, 725, 1920, 68);
      ctx.fillStyle = '#2d665a';
      ctx.fillRect(0, 718, 1920, 10);

      // 两侧苍劲古朴的明代古柏树林（层次饱满，衬托天坛庄重静谧氛围）
      drawAncientCypress(ctx, 138, 792, 1.25, 841);
      drawAncientCypress(ctx, 315, 788, 1.05, 842);
      drawAncientCypress(ctx, 485, 786, 0.85, 843);
      drawAncientCypress(ctx, 1785, 792, 1.25, 844);
      drawAncientCypress(ctx, 1610, 788, 1.05, 845);
      drawAncientCypress(ctx, 1455, 786, 0.82, 846);

      // 博物馆级高精度【天坛祈年殿】主体居中微微偏右构图
      drawTempleOfHeaven(ctx, 1035, 792, 1.62);

      // 宽阔汉白玉丹陛大道与透视石板纹理
      const roadGrad = ctx.createLinearGradient(0, 786, 0, 1080);
      roadGrad.addColorStop(0.0, '#ede5d6');
      roadGrad.addColorStop(0.55, '#d8cebc');
      roadGrad.addColorStop(1.0, '#bdb2a0');
      ctx.fillStyle = roadGrad;
      ctx.fillRect(0, 788, 1920, 292);
      // 丹陛桥中央御道石板分格线
      ctx.strokeStyle = 'rgba(130, 118, 102, 0.32)';
      ctx.lineWidth = 2;
      for (let i = -7; i <= 7; i++) {
        ctx.beginPath();
        ctx.moveTo(1035 + i * 115, 788);
        ctx.lineTo(1035 + i * 210, 1080);
        ctx.stroke();
      }
      for (const ry of [832, 888, 956, 1032]) {
        ctx.beginPath();
        ctx.moveTo(0, ry);
        ctx.lineTo(1920, ry);
        ctx.stroke();
      }
      stoneFloor(ctx,788);
    },
  });

  // 4. 暮色【天安门城楼】华灯降旗 + 【国家大剧院】“水上明珠”银钛穹顶镜面水影 (1920x1080)
  const duskAxisBg = bakeAtelierLayer({
    seed: 20260385,
    paper: {
      baseColor: '#253663',
      tintColor: '#df7852',
      mode: 'cinema',
      grainStrength: 0.66,
      vignette: 0.24,
    },
    under2D: (ctx) => {
      const sky = ctx.createLinearGradient(0, 0, 0, 700);
      sky.addColorStop(0.0, '#19264c');
      sky.addColorStop(0.42, '#5a3d68');
      sky.addColorStop(0.76, '#d66b4c');
      sky.addColorStop(1.0, '#f8b976');
      ctx.fillStyle = sky;
      ctx.fillRect(0, 0, 1920, 700);
    },
    over2D: (ctx) => {
      // 晚霞柔云与微星
      drawVolumetricCloud(ctx, 960, 220, 0.92, {
        topColor: '#ffdcb2',
        midColor: '#d97a68',
        shadowColor: '#48355e',
        alpha: 0.65,
      });

      // === 左侧：庄严华灯初上的【天安门城楼】（重檐金顶 + 八盏大红宫灯 + 五券门洞 + 金水桥华表 + 广场旗杆） ===
      const cx = 545;
      const baseY = 696;
      // 巍峨朱红城台与五座透出暖光的半圆门洞
      const wallGrad = ctx.createLinearGradient(cx - 320, baseY - 128, cx + 320, baseY);
      wallGrad.addColorStop(0, '#782220');
      wallGrad.addColorStop(0.5, '#621c1c');
      wallGrad.addColorStop(1, '#471518');
      ctx.fillStyle = wallGrad;
      ctx.fillRect(cx - 320, baseY - 126, 640, 126);
      // 汉白玉城台顶栏杆带
      ctx.fillStyle = '#e5dccb';
      ctx.fillRect(cx - 324, baseY - 134, 648, 9);

      // 五座明亮暖金拱形门洞（正中主门更宽大）
      for (const [ox, mw, mh] of [[-175, 34, 56], [-92, 36, 60], [0, 46, 70], [92, 36, 60], [175, 34, 56]]) {
        const g = ctx.createRadialGradient(cx + ox, baseY - mh * 0.45, 4, cx + ox, baseY - mh * 0.45, mh * 0.9);
        g.addColorStop(0, '#fff2c2');
        g.addColorStop(0.65, '#f2aa5a');
        g.addColorStop(1, '#9e4c2e');
        ctx.fillStyle = g;
        ctx.beginPath();
        ctx.roundRect(cx + ox - mw / 2, baseY - mh, mw, mh, [mw / 2, mw / 2, 0, 0]);
        ctx.fill();
      }

      // 城楼主体朱柱廊与双层华丽琉璃金瓦重檐歇山顶（复用高精度宫殿工艺）
      drawImperialHall(ctx, cx, baseY - 132, 540, 54, 92, { doubleEave: true, withPlatform: false });

      // 城楼廊下标志性八盏大红宫灯（带柔光暖晕与金穗）
      for (let l = -3.5; l <= 3.5; l += 1) {
        const lx = cx + l * 58;
        const ly = baseY - 166;
        const lg = ctx.createRadialGradient(lx, ly, 2, lx, ly, 24);
        lg.addColorStop(0, '#ffe69e');
        lg.addColorStop(0.4, 'rgba(255, 86, 52, 0.85)');
        lg.addColorStop(1, 'rgba(255, 72, 42, 0)');
        ctx.fillStyle = lg;
        ctx.beginPath();
        ctx.arc(lx, ly, 24, 0, TAU);
        ctx.fill();
        ctx.fillStyle = '#ff4632';
        ctx.beginPath();
        ctx.ellipse(lx, ly, 7.5, 9.5, 0, 0, TAU);
        ctx.fill();
      }

      // 城台前标志性汉白玉【华表】双柱与金水桥拱弧
      for (const hx of [cx - 210, cx + 210]) {
        ctx.fillStyle = '#ede5d5';
        ctx.fillRect(hx - 5, baseY - 108, 10, 108);
        ctx.fillRect(hx - 16, baseY - 94, 32, 4); // 华表云板
        ctx.fillRect(hx - 11, baseY - 10, 22, 10); // 莲座
        ctx.beginPath();
        ctx.arc(hx, baseY - 112, 5.5, 0, TAU);
        ctx.fill();
      }

      // 广场高耸不锈钢旗杆与暮色降旗红旗剪影
      const poleX = cx + 382;
      ctx.strokeStyle = '#f4dec0';
      ctx.lineWidth = 3.5;
      ctx.beginPath();
      ctx.moveTo(poleX, baseY);
      ctx.lineTo(poleX, baseY - 305);
      ctx.stroke();
      ctx.fillStyle = '#d93a2f';
      ctx.beginPath();
      ctx.moveTo(poleX + 2, baseY - 228);
      ctx.quadraticCurveTo(poleX + 26, baseY - 234, poleX + 46, baseY - 222);
      ctx.lineTo(poleX + 44, baseY - 196);
      ctx.quadraticCurveTo(poleX + 22, baseY - 204, poleX + 2, baseY - 198);
      ctx.closePath();
      ctx.fill();

      // === 下半幅：暮色沉静镜面湖水 + 右侧【国家大剧院“水上明珠”】精细银钛壳与暖金玻璃幕帘 ===
      const lakeGrad = ctx.createLinearGradient(0, 696, 0, 1080);
      lakeGrad.addColorStop(0.0, '#2a2a4a');
      lakeGrad.addColorStop(0.55, '#191d36');
      lakeGrad.addColorStop(1.0, '#101426');
      ctx.fillStyle = lakeGrad;
      ctx.fillRect(0, 696, 1920, 384);

      const dx = 1415;
      const dy = 700;
      const rx = 282;
      const ry = 128;

      // 钛金属壳体主造型（带银蓝暮色与晚霞玫瑰香槟反光）
      const traceDome = (flip = 1, hScale = 1) => {
        ctx.beginPath();
        ctx.ellipse(dx, dy + (flip < 0 ? 6 : 0), rx, ry * hScale, 0, flip > 0 ? Math.PI : 0, flip > 0 ? 0 : Math.PI);
        ctx.closePath();
      };
      const domeGrad = ctx.createLinearGradient(dx - rx, dy - ry, dx + rx, dy);
      domeGrad.addColorStop(0.0, '#6a84ab');
      domeGrad.addColorStop(0.32, '#c8c4d4');
      domeGrad.addColorStop(0.5, '#fff0d6');
      domeGrad.addColorStop(0.76, '#909cba');
      domeGrad.addColorStop(1.0, '#3e5274');

      // 绘制实景银钛明珠壳体与细腻经纬钛板分格肋线
      traceDome(1, 1);
      ctx.fillStyle = domeGrad;
      ctx.fill();

      ctx.save();
      traceDome(1, 1);
      ctx.clip();
      // 经线结构肋骨
      ctx.strokeStyle = 'rgba(42, 54, 82, 0.28)';
      ctx.lineWidth = 1.6;
      for (let m = -5; m <= 5; m++) {
        ctx.beginPath();
        ctx.ellipse(dx, dy, Math.abs(m) * 48 + 20, ry, 0, Math.PI, 0);
        ctx.stroke();
      }
      // 标志性中央“拉开的幕布”透明玻璃幕墙（透出温暖歌剧院金色多层级大厅灯光！）
      const curtainGrad = ctx.createLinearGradient(dx, dy - ry, dx, dy);
      curtainGrad.addColorStop(0.0, 'rgba(255, 232, 168, 0.85)');
      curtainGrad.addColorStop(0.65, 'rgba(255, 196, 114, 0.88)');
      curtainGrad.addColorStop(1.0, 'rgba(222, 134, 68, 0.92)');
      ctx.fillStyle = curtainGrad;
      ctx.beginPath();
      ctx.ellipse(dx, dy, 84, ry - 4, 0, Math.PI, 0);
      ctx.closePath();
      ctx.fill();
      // 玻璃幕帘内部隐约可见的歌剧院楼层廊桥剪影与水平细肋
      ctx.strokeStyle = 'rgba(132, 74, 38, 0.45)';
      ctx.lineWidth = 2;
      for (const fy of [dy - 30, dy - 60, dy - 90]) {
        ctx.beginPath();
        ctx.moveTo(dx - 80, fy);
        ctx.lineTo(dx + 80, fy);
        ctx.stroke();
      }
      ctx.restore();

      // 湖面清晰对称的“水下明珠”倒影 + 横向细碎水波纹
      ctx.save();
      ctx.globalAlpha = 0.48;
      traceDome(-1, 0.88);
      ctx.fillStyle = domeGrad;
      ctx.fill();
      ctx.fillStyle = 'rgba(255, 206, 128, 0.65)';
      ctx.beginPath();
      ctx.ellipse(dx, dy + 6, 82, ry * 0.84, 0, 0, Math.PI);
      ctx.closePath();
      ctx.fill();
      // 横向水波暗纹切割倒影增加真实水面感
      ctx.globalAlpha = 0.35;
      ctx.fillStyle = '#181c34';
      for (let wy = dy + 14; wy < dy + 115; wy += 9) {
        ctx.fillRect(dx - rx, wy, rx * 2, 2.5);
      }
      ctx.restore();

      // 左侧天安门城楼五座暖光门洞与大红宫灯在护城河湖面上的摇曳金红波纹倒影（与右侧大剧院水影左右辉映）
      for (const [ox, rw] of [[-175, 28], [-92, 30], [0, 38], [92, 30], [175, 28]]) {
        for (let r = 0; r < 14; r++) {
          const u = r / 14;
          ctx.fillStyle = r % 3 === 0
            ? `rgba(255, 112, 72, ${(1 - u) * 0.075})`
            : `rgba(255, 212, 132, ${(1 - u) * 0.095})`;
          const w = rw * (1 + u * 0.45);
          ctx.fillRect(cx + ox - w / 2 + Math.sin(r * 1.6) * 4, baseY + 12 + r * 11, w, 3.2);
        }
      }

      // 前景湖岸石板步道与低矮暖光栏杆
      ctx.fillStyle = '#1f2338';
      ctx.fillRect(0, 865, 1920, 215);
      ctx.fillStyle = '#363d5c';
      ctx.fillRect(0, 863, 1920, 8);
      ctx.strokeStyle='#383953';ctx.lineWidth=2;
      for(let i=-8;i<=8;i++){
        ctx.beginPath();ctx.moveTo(960+i*125,871);ctx.lineTo(960+i*245,1080);ctx.stroke();
      }
      for(const y of [900,960,1048])ctx.fillRect(0,y,1920,2);
    },
  });

  return {
    capitalAirportHall,
    forbiddenCityPrint,
    templeOfHeavenBg,
    duskAxisBg,
  };
}

/** 景山双侧苍劲初春桃花枝取景框与随风轻舞的粉白桃花瓣 */
function drawSpringPeachBlossoms(ctx, t) {
  ctx.save();
  const drawBranchSet = (flip = 1) => {
    ctx.save();
    if (flip < 0) {
      ctx.translate(1920, 0);
      ctx.scale(-1, 1);
    }
    // 苍劲古铜色桃枝与细叉
    ctx.strokeStyle = '#4e3026';
    ctx.lineCap = 'round';
    ctx.lineWidth = 11;
    ctx.beginPath();
    ctx.moveTo(-20, 178);
    ctx.quadraticCurveTo(255, 212, 545, 114);
    ctx.stroke();
    ctx.lineWidth = 6.5;
    ctx.beginPath();
    ctx.moveTo(168, 186);
    ctx.quadraticCurveTo(315, 258, 435, 266);
    ctx.moveTo(310, 174);
    ctx.quadraticCurveTo(405, 112, 478, 72);
    ctx.stroke();

    // 嫩绿初春小桃叶
    ctx.fillStyle = '#6da45d';
    for (const [lx, ly, ang] of [[128, 174, -0.5], [268, 218, 0.4], [385, 148, -0.3], [452, 260, 0.5], [478, 86, -0.6]]) {
      ctx.beginPath();
      ctx.ellipse(lx, ly, 14, 5, ang, 0, TAU);
      ctx.fill();
    }

    // 盛放五瓣重彩粉白桃花簇
    const flowers = [
      [88, 176, 1.0], [156, 196, 1.15], [224, 182, 0.95], [288, 212, 1.1], [354, 176, 1.05],
      [418, 150, 0.95], [486, 130, 1.05], [538, 114, 0.85], [322, 246, 1.0], [398, 262, 1.12],
      [452, 82, 0.9],
    ];
    flowers.forEach(([fx, fy, sc], i) => {
      const sway = Math.sin(t * 2.2 + i + flip) * 3;
      ctx.fillStyle = i % 2 === 0 ? '#f9bdd0' : '#ffe8ef';
      for (let pet = 0; pet < 5; pet++) {
        const ang = (pet / 5) * TAU + i * 0.4;
        ctx.beginPath();
        ctx.arc(fx + sway + Math.cos(ang) * 7.2 * sc, fy + Math.sin(ang) * 7.2 * sc, 6.4 * sc, 0, TAU);
        ctx.fill();
      }
      ctx.fillStyle = '#e47996';
      ctx.beginPath();
      ctx.arc(fx + sway, fy, 3.4 * sc, 0, TAU);
      ctx.fill();
    });
    ctx.restore();
  };

  drawBranchSet(1);
  drawBranchSet(-1);

  // 随初春微风飘落的零星桃花瓣
  const rng = createRng(3136);
  for (let p = 0; p < 28; p++) {
    const px = ((rng() * 1920 + t * (65 + rng() * 45)) % 1920);
    const py = ((rng() * 820 + t * (48 + rng() * 35)) % 820);
    ctx.save();
    ctx.translate(px, py);
    ctx.rotate(t * 1.8 + p);
    ctx.fillStyle = 'rgba(255, 206, 222, 0.86)';
    ctx.beginPath();
    ctx.ellipse(0, 0, 7, 3.8, 0, 0, TAU);
    ctx.fill();
    ctx.restore();
  }
  ctx.restore();
}

export function renderAt(ctx, clock, layers, sub) {
  const { localBar, spanBars, t } = clock;

  if (localBar < 1.1) {
    // Bar 31–32：【首都机场】T3 到达大厅接机入场
    ctx.drawImage(layers.capitalAirportHall, 0, 0);

    drawTransitSignboard(ctx, {
      variant: 'airport-board',
      x: 960,
      y: 235,
      scale: 1.24,
      primaryText: sub.signage.capitalAirport,
      subText: sub.signage.capitalAirportEn,
    });

    const meetU = smootherstep(0.06, 0.92, localBar);
    const boyX = lerp(670, 912, meetU);
    const girlX = lerp(1285, 1012, meetU);

    drawCharacter(ctx, 'shiwu', {
      x: boyX,
      y: 932,
      scale: 1.08,
      season: 'early_spring',
      action: meetU<.95?'walk':'stand',
      facing: 1,
      wind: 0.14,
      t,
    });
    drawCharacter(ctx, 'latiao', {
      x: girlX,
      prop: 'travel_case',
      y: 932,
      scale: 1.08,
      season: 'early_spring',
      action: meetU<.95?'walk':'stand',
      facing: -1,
      wind: 0.16,
      t,
      phaseOffset: 0.6,
    });

  } else if (localBar < 3.0) {
    // Bar 32–34：故宫朱红金钉宫门、太和殿、两侧角楼与景山万春亭双侧春桃取景
    ctx.drawImage(layers.forbiddenCityPrint, 0, 0);
    drawSpringPeachBlossoms(ctx, t);

    drawCouple(ctx, {
      x: lerp(710, 1185, (localBar - 1.1) / 1.9),
      y: 944,
      scale: 1.06,
      spacing: 78,
      season: 'early_spring',
      interaction: 'walk_together',
      wind: 0.42,
      t,
    });
  } else if (localBar < 4.05) {
    // Bar 34–35：平移至晚霞古柏下的博物馆级【天坛祈年殿】与汉白玉丹陛桥大道
    ctx.drawImage(layers.templeOfHeavenBg, 0, 0);

    drawCouple(ctx, {
      x: lerp(485, 685, (localBar - 3.0) / 1.05),
      y: 952,
      scale: 1.04,
      spacing: 78,
      season: 'early_spring',
      interaction: 'walk_together',
      wind: 0.36,
      t,
    });
  } else {
    // Bar 35–36：橘粉晚霞天安门城楼华灯降旗 + 国家大剧院“水上明珠”银钛穹顶对称倒影
    ctx.drawImage(layers.duskAxisBg, 0, 0);

    drawCouple(ctx, {
      x: 960,
      y: 920,
      scale: 0.98,
      spacing: 78,
      season: 'early_spring',
      interaction: 'stand_together',
      wind: 0.28,
      t,
    });
  }


}
