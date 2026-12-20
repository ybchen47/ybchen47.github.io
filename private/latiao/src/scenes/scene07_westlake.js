import {wash,wood,leaves} from '../kit/illustration.js';
/**
 * 【阶段 2 艺术标杆 1】第 07 幕：楼外楼醋鱼与雨雾西湖 (`src/scenes/scene07_westlake.js`)
 * Bar 26–31 (10.0s, 2025.08)
 *
 * 技术与美术亮点：
 * 1. 静态多层离屏预烘焙（`initScene` 一次性完成，逐帧 0 `p5.brush` 开销）：
 *    - `xuanPaper`：南宋古绢宣纸纤维底纹（GLSL 着色器）；
 *    - `farHills`：`p5.brush` 花青调墨三层湿画远山 + 炭笔山脊皴擦 + 夕照山五层雷峰塔 + 山脚云烟留白；
 *    - `midCauseway`：苏堤春晓、断桥单拱石桥与水中倒影、残荷水墨点染；
 *    - `carvedWindow`：江南楠木冰裂海棠格折窗、雕花挂落楣子与暖黄宫灯光晕；
 *    - `banquetTable`：工笔青花鱼盘红亮浇汁西湖醋鱼（牡丹花刀、姜丝葱白高光）与两盏龙井春茶。
 * 2. 纯函数 2.5D 越窗推进与三层水墨视差：
 *    - Bar 26–28 室内举筷相视而笑、茶鱼热气袅袅 -> Bar 28 骤雨突至、窗面凝珠、湖面雨圈涟漪
 *    -> Bar 28.4–30.2 镜头平滑越过醋鱼餐桌穿出木雕花窗 -> Bar 29.5–31 烟雨西湖水墨长卷全面铺开，
 *    柳梢与乌篷船随雨丝入画。
 */

import { TAU, lerp, smoothstep, smootherstep, createRng } from '../beat/timeline.js';
import { bakeAtelierLayer } from '../kit/atelier.js';
import { bake2DLayer } from '../kit/cache.js';
import { drawGlassRaindrops, drawRainStreaks } from '../kit/particles.js';

import { withCameraTransform } from '../main/camera.js';
import { drawCharacter, drawCouple } from '../rig/couple.js';

export function initScene() {
  // 1. 南宋古宣纸湿润底卷 (1920x1080)
  const xuanPaper = bakeAtelierLayer({
    seed: 20250807,
    paper: {
      baseColor: '#efe7d6',
      tintColor: '#d7ded9',
      mode: 'xuan',
      grainStrength: 0.95,
      vignette: 0.25,
    },
  });

  // 2. 远山如黛与夕照山雷峰塔视差层 (2240x660, 透明背景叠于宣纸之上)
  const farHills = bakeAtelierLayer({
    width: 2240,
    height: 660,
    seed: 20250871,
    paper: null,
    drawBrush: (b) => {
      b.noStroke();
      // 最远层淡花青水墨山影（北高峰至葛岭远意）
      b.fill('#91a4a5', 74);
      b.fillBleed(0.52);
      b.fillTexture(0.45, 0.3);
      b.polygon([
        [0, 520], [180, 340], [420, 265], [690, 360],
        [980, 240], [1290, 325], [1610, 215], [1920, 310], [2240, 490], [2240, 560], [0, 560],
      ]);

      // 中远层焦墨调青黛层峦
      b.fill('#637678', 92);
      b.fillBleed(0.44);
      b.polygon([
        [60, 545], [310, 390], [560, 330], [830, 430],
        [1140, 350], [1470, 285], [1760, 375], [2120, 545],
      ]);

      // 近处夕照山浓淡墨林麓
      b.fill('#455658', 105);
      b.fillBleed(0.36);
      b.polygon([
        [1160, 565], [1340, 425], [1545, 365], [1735, 430], [1960, 565],
      ]);

    },
    over2D: (ctx, w, h) => {
      // 山麓沿塔基铺开，三段山脊分别渗入薄雾。
      const noise=createRng(924);
      const ridge=(x,l)=>505-138*Math.exp(-(((x-1545)/243)**2))-77*Math.exp(-(((x-496)/310)**2))
        -(2-l)*43+16*Math.sin(x*.016+l)+6*Math.sin(x*.061+l);
      for(let l=0;l<3;l++){
        const mountain=ctx.createLinearGradient(0,240,0,553);
        mountain.addColorStop(0,['#73979872','#5e817d8a','#425e60aa'][l]);
        mountain.addColorStop(1,'#9cabaa00');
        ctx.fillStyle=mountain;ctx.beginPath();ctx.moveTo(0,570);
        for(let x=0;x<=2240;x+=5)ctx.lineTo(x,ridge(x,l)-noise()*9);
        ctx.lineTo(2240,570);ctx.fill();
        for(let i=0;i<1800;i++){
          const x=noise()*2240,y=ridge(x,l)+noise()**2*77;
          ctx.fillStyle=i%4?'#41645b1f':'#4b765b27';
          ctx.beginPath();ctx.ellipse(x,y,2+noise()*7,3+noise()*8,.28,0,TAU);ctx.fill();
        }
      }
      for(let i=0;i<18;i++)wash(ctx,noise()*2200,407+noise()*118,110+noise()*460,15+noise()*33,'#faf7e9',.69);
      // 夕照山巅五层八角飞檐【雷峰塔】精工墨彩剪影（铜金微光塔檐、每层隐约暖黄佛灯、莲花相轮塔刹，0 标签字）
      const px = 1545;
      const baseY = 382;
      ctx.save();
      // 须弥石台基座与拱券底门
      ctx.fillStyle = 'rgba(54, 64, 66, 0.86)';
      ctx.fillRect(px - 40, baseY - 16, 80, 18);
      ctx.fillStyle = 'rgba(218, 174, 102, 0.45)';
      ctx.beginPath();
      ctx.roundRect(px - 8, baseY - 13, 16, 15, [8, 8, 0, 0]);
      ctx.fill();

      for (let tier = 0; tier < 5; tier++) {
        const tw = 64 - tier * 8.2;
        const ty = baseY - 16 - tier * 22;
        // 塔身深黛青铜壁与平座回廊暖黄微光
        ctx.fillStyle = 'rgba(56, 66, 68, 0.86)';
        ctx.fillRect(px - tw * 0.36, ty - 15, tw * 0.72, 15);
        ctx.fillStyle = 'rgba(246, 204, 124, 0.48)';
        ctx.fillRect(px - tw * 0.16, ty - 11, tw * 0.32, 7);

        // 挑角深远八角飞檐（带古铜暖金脊线高光）
        ctx.fillStyle = 'rgba(46, 56, 60, 0.90)';
        ctx.beginPath();
        ctx.moveTo(px - tw * 0.72, ty - 13);
        ctx.quadraticCurveTo(px - tw * 0.32, ty - 16, px, ty - 24);
        ctx.quadraticCurveTo(px + tw * 0.32, ty - 16, px + tw * 0.72, ty - 13);
        ctx.quadraticCurveTo(px, ty - 10, px - tw * 0.72, ty - 13);
        ctx.closePath();
        ctx.fill();
        ctx.strokeStyle = 'rgba(186, 152, 98, 0.45)';
        ctx.lineWidth = 1.2;
        ctx.beginPath();
        ctx.moveTo(px - tw * 0.68, ty - 13);
        ctx.quadraticCurveTo(px, ty - 10, px + tw * 0.68, ty - 13);
        ctx.stroke();
      }
      // 莲花鎏金相轮塔刹
      ctx.strokeStyle = 'rgba(72, 76, 72, 0.88)';
      ctx.lineWidth = 2.6;
      ctx.beginPath();
      ctx.moveTo(px, baseY - 126);
      ctx.lineTo(px, baseY - 154);
      ctx.stroke();
      ctx.fillStyle = 'rgba(218, 178, 98, 0.75)';
      ctx.beginPath();
      ctx.arc(px, baseY - 144, 3.6, 0, TAU);
      ctx.fill();
      ctx.restore();

      // 南宋山水灵魂技法：山脚没入宣纸云烟留白（柔和擦除底部硬边）
      ctx.save();
      ctx.globalCompositeOperation = 'destination-out';
      const eraseGrad = ctx.createLinearGradient(0, 455, 0, h);
      eraseGrad.addColorStop(0, 'rgba(0, 0, 0, 0)');
      eraseGrad.addColorStop(0.65, 'rgba(0, 0, 0, 0.82)');
      eraseGrad.addColorStop(1, 'rgba(0, 0, 0, 1)');
      ctx.fillStyle = eraseGrad;
      ctx.fillRect(0, 455, w, h - 455);
      ctx.restore();
    },
  });

  // 3. 中景苏堤春晓、断桥拱影与水墨荷塘视差层 (2320x480)
  const midCauseway = bake2DLayer(2320, 480, (ctx) => {
    const bridgeX = 1040;
    const waterY = 235;

    // 远岸横亘苏堤淡墨长堤与小石桥倒影雾气
    ctx.fillStyle = 'rgba(72, 86, 86, 0.56)';
    ctx.beginPath();
    ctx.moveTo(120, waterY + 6);
    ctx.quadraticCurveTo(560, waterY - 8, bridgeX - 155, waterY - 4);
    ctx.lineTo(bridgeX - 95, waterY - 24);
    ctx.quadraticCurveTo(bridgeX, waterY - 46, bridgeX + 95, waterY - 24);
    ctx.lineTo(bridgeX + 155, waterY - 4);
    ctx.quadraticCurveTo(1620, waterY - 9, 2180, waterY + 8);
    ctx.lineTo(2180, waterY + 16);
    ctx.lineTo(120, waterY + 16);
    ctx.closePath();
    ctx.fill();

    // 断桥青石单拱券洞与水中半月虚影
    ctx.fillStyle = '#e5e3da';
    ctx.beginPath();
    ctx.arc(bridgeX, waterY + 15, 48, Math.PI, 0);
    ctx.closePath();
    ctx.fill();

    ctx.strokeStyle = 'rgba(58, 70, 72, 0.65)';
    ctx.lineWidth = 2.6;
    ctx.beginPath();
    ctx.arc(bridgeX, waterY + 15, 48, Math.PI, 0);
    ctx.stroke();

    // 水中拱洞虚影涟漪
    ctx.strokeStyle = 'rgba(78, 92, 94, 0.26)';
    ctx.lineWidth = 2;
    ctx.beginPath();
    ctx.arc(bridgeX, waterY + 18, 46, 0, Math.PI);
    ctx.stroke();

    // 桥头飞檐石柱御碑亭剪影（含暖红小宫灯点睛）
    const pavX = bridgeX + 152;
    ctx.fillStyle = 'rgba(54, 64, 66, 0.74)';
    ctx.fillRect(pavX - 24, waterY - 40, 4.5, 36);
    ctx.fillRect(pavX + 19.5, waterY - 40, 4.5, 36);
    ctx.fillRect(pavX - 8, waterY - 40, 3.5, 36);
    ctx.fillRect(pavX + 4.5, waterY - 40, 3.5, 36);
    // 重檐翘角亭顶
    ctx.beginPath();
    ctx.moveTo(pavX - 40, waterY - 38);
    ctx.quadraticCurveTo(pavX, waterY - 62, pavX + 40, waterY - 38);
    ctx.closePath();
    ctx.fill();
    ctx.beginPath();
    ctx.moveTo(pavX - 24, waterY - 52);
    ctx.quadraticCurveTo(pavX, waterY - 72, pavX + 24, waterY - 52);
    ctx.closePath();
    ctx.fill();
    // 亭檐下暖朱小红灯笼
    ctx.fillStyle = 'rgba(218, 92, 68, 0.85)';
    ctx.beginPath();
    ctx.ellipse(pavX, waterY - 33, 3.5, 5, 0, 0, TAU);
    ctx.fill();

    // 断桥石栏杆望柱细节
    ctx.strokeStyle = 'rgba(68, 82, 84, 0.56)';
    ctx.lineWidth = 1.8;
    ctx.beginPath();
    ctx.moveTo(bridgeX - 96, waterY - 28);
    ctx.quadraticCurveTo(bridgeX, waterY - 52, bridgeX + 96, waterY - 28);
    ctx.stroke();

    const ink=createRng(607);
    for(let i=0;i<570;i++){
      const x=ink()*2320,y=waterY+18+ink()**1.5*215;
      ctx.fillStyle=i%2?'#fef9ed72':'#4b76731a';ctx.fillRect(x,y,ink()*45+6,ink()*1.5+.6);
    }
    for(let i=-6;i<=6;i++){
      const u=bridgeX+i*15, v=waterY-40+i*i*.32;
      ctx.fillStyle='#374e50a3';ctx.fillRect(u,v,2,12);ctx.fillRect(u-1,v-2,4,3);
    }
    for(let i=0;i<60;i++){
      const u=ink()*2220;
      if(u>865&&u<1270)continue;
      leaves(ctx,u,waterY-3,7+ink()*25,['#667774','#899986','#a7b197'],i+520,.51);
    }
    // 苏堤沿岸苍劲柳树树干剪影
    for (const tx of [380, 560, 760, 1340, 1580, 1820]) {
      ctx.strokeStyle = 'rgba(62, 74, 72, 0.6)';
      ctx.lineWidth = 5.5;
      ctx.beginPath();
      ctx.moveTo(tx, waterY + 4);
      ctx.quadraticCurveTo(tx - 6, waterY - 36, tx + 4, waterY - 68);
      ctx.stroke();
      for(let i=0;i<52;i++){
        const side=(i%2?1:-1),x=tx+side*(14+ink()*53),y=waterY-72-ink()*49;
        ctx.lineWidth=i%5?1:1.7;ctx.strokeStyle=i%4?'#54704e70':'#66816e8a';
        ctx.beginPath();ctx.moveTo(tx,waterY-41-ink()*31);ctx.quadraticCurveTo(x,y-28,x+side*7,y+52+ink()*25);ctx.stroke();
        ctx.strokeStyle='#617c5060';ctx.lineWidth=3;
        ctx.beginPath();ctx.moveTo(x,y+9);ctx.quadraticCurveTo(x+2,y+18,x-1,y+46);ctx.stroke();
        ctx.fillStyle='#47696326';ctx.fillRect(x-20,waterY+ink()*67+18,15+ink()*30,1.8);
      }
      // 朦胧柳冠水墨团
      const crown = ctx.createRadialGradient(tx, waterY - 76, 6, tx, waterY - 76, 66);
      crown.addColorStop(0, 'rgba(82, 102, 92, 0.42)');
      crown.addColorStop(1, 'rgba(82, 102, 92, 0)');
      ctx.fillStyle = crown;
      ctx.beginPath();
      ctx.arc(tx, waterY - 76, 66, 0, TAU);
      ctx.fill();
    }

    // 近岸写意水墨荷叶与微粉荷苞点染
    const rng = createRng(7702);
    for (let i = 0; i < 24; i++) {
      const lx = 220 + rng() * 680 + (i > 14 ? 920 : 0);
      const ly = waterY + 58 + rng() * 145;
      const rx = 14 + rng() * 22;
      const ry = 5 + rng() * 7;
      ctx.fillStyle = i % 3 === 0 ? 'rgba(66, 84, 76, 0.48)' : 'rgba(88, 108, 96, 0.36)';
      ctx.beginPath();
      ctx.ellipse(lx, ly, rx, ry, (rng() - 0.5) * 0.25, 0, TAU);
      ctx.fill();
      // 精致粉红盛放西湖荷花（多瓣工笔点染）
      if (i % 5 === 0) {
        ctx.fillStyle = 'rgba(248, 224, 228, 0.85)';
        ctx.beginPath();
        ctx.ellipse(lx + 4, ly - 9, 4.2, 7.5, -0.35, 0, TAU);
        ctx.ellipse(lx + 12, ly - 9, 4.2, 7.5, 0.35, 0, TAU);
        ctx.fill();
        ctx.fillStyle = 'rgba(222, 132, 146, 0.78)';
        ctx.beginPath();
        ctx.ellipse(lx + 8, ly - 11, 4, 8, 0, 0, TAU);
        ctx.fill();
      }
    }
  });

  // 4. 楼外楼江南楠木冰裂海棠格折窗静态图层 (1920x1080)
  const carvedWindow = bake2DLayer(1920, 1080, (ctx) => {
    const winX = 148;
    const winY = 74;
    const winW = 1624;
    const winH = 748;

    // 室内四周深楠木护墙板与暖宫灯漫射暗角
    ctx.fillStyle = '#241610';
    ctx.fillRect(0, 0, 1920, winY);
    ctx.fillRect(0, winY + winH, 1920, 1080 - (winY + winH));
    ctx.fillRect(0, winY, winX, winH);
    ctx.fillRect(winX + winW, winY, 1920 - (winX + winW), winH);

    // 室内顶部两侧暖琥珀宫灯光晕
    for (const lx of [340, 1580]) {
      const lantern = ctx.createRadialGradient(lx, 95, 10, lx, 140, 390);
      lantern.addColorStop(0, 'rgba(255, 206, 128, 0.34)');
      lantern.addColorStop(1, 'rgba(255, 180, 92, 0)');
      ctx.fillStyle = lantern;
      ctx.fillRect(0, 0, 1920, 620);
    }

    // 楠木主窗框双线立体倒角
    ctx.strokeStyle = '#4f2f1e';
    ctx.lineWidth = 22;
    ctx.strokeRect(winX, winY, winW, winH);
    ctx.strokeStyle = '#8b5a3c';
    ctx.lineWidth = 3;
    ctx.strokeRect(winX + 9, winY + 9, winW - 18, winH - 18);

    // 左右向两侧推开的雕花折窗扇（海棠套方格心 + 半透蝉翼纱衬底）
    const leafW = 248;
    for (const sideX of [winX + 10, winX + winW - leafW - 10]) {
      ctx.fillStyle = 'rgba(246, 232, 204, 0.14)';
      ctx.fillRect(sideX, winY + 10, leafW, winH - 20);

      ctx.strokeStyle = '#5c3723';
      ctx.lineWidth = 10;
      ctx.strokeRect(sideX, winY + 10, leafW, winH - 20);
      // 中竖梃分双扇折页
      ctx.beginPath();
      ctx.moveTo(sideX + leafW / 2, winY + 10);
      ctx.lineTo(sideX + leafW / 2, winY + winH - 10);
      ctx.stroke();

      // 精细海棠格与步步锦横竖棂条
      ctx.strokeStyle = '#73472e';
      ctx.lineWidth = 4.2;
      for (const subLeafX of [sideX, sideX + leafW / 2]) {
        const sw = leafW / 2;
        for (let r = 1; r < 6; r++) {
          const ry = winY + 10 + ((winH - 20) / 6) * r;
          ctx.beginPath();
          ctx.moveTo(subLeafX, ry);
          ctx.lineTo(subLeafX + sw, ry);
          ctx.stroke();

          // 格心八角海棠花窗套方
          const cy = ry - (winH - 20) / 12;
          const cx = subLeafX + sw / 2;
          ctx.strokeRect(cx - 24, cy - 24, 48, 48);
          ctx.beginPath();
          ctx.arc(cx, cy, 15, 0, TAU);
          ctx.stroke();
        }
      }

      // 古铜窗插销与包角
      ctx.fillStyle = '#c89b54';
      ctx.fillRect(sideX + leafW / 2 - 4, winY + winH * 0.48, 8, 34);
    }

    // 顶部中式透雕挂落花牙楣子（形成绝佳中国画卷天头画框）
    const openLeft = winX + leafW + 10;
    const openW = winW - (leafW + 10) * 2;
    ctx.strokeStyle = '#633c26';
    ctx.lineWidth = 5;
    const bays = 10;
    const bayW = openW / bays;
    for (let i = 0; i < bays; i++) {
      const bx = openLeft + i * bayW;
      ctx.strokeRect(bx + 3, winY + 12, bayW - 6, 36);
      ctx.beginPath();
      ctx.moveTo(bx + 14, winY + 48);
      ctx.lineTo(bx + bayW / 2, winY + 62);
      ctx.lineTo(bx + bayW - 14, winY + 48);
      ctx.stroke();
    }
    // 左右垂花角牙与悬挂于开窗两翼的精雕六角丝绸流苏暖光宫灯
    for (const [cx, dir] of [[openLeft, 1], [openLeft + openW, -1]]) {
      ctx.strokeStyle = '#633c26';
      ctx.lineWidth = 6;
      ctx.beginPath();
      ctx.moveTo(cx, winY + 48);
      ctx.lineTo(cx + dir * 56, winY + 48);
      ctx.lineTo(cx + dir * 56, winY + 84);
      ctx.lineTo(cx, winY + 126);
      ctx.stroke();

      // 丝绸暖黄六角雕花宫灯与朱红流苏穗
      const lx = cx + dir * 92;
      const ly = winY + 108;
      const lg = ctx.createRadialGradient(lx, ly + 22, 6, lx, ly + 22, 92);
      lg.addColorStop(0, 'rgba(255, 224, 142, 0.62)');
      lg.addColorStop(1, 'rgba(255, 190, 96, 0)');
      ctx.fillStyle = lg;
      ctx.beginPath();
      ctx.arc(lx, ly + 22, 92, 0, TAU);
      ctx.fill();

      ctx.strokeStyle = '#6b3e24';
      ctx.lineWidth = 2.6;
      ctx.beginPath();
      ctx.moveTo(lx, winY + 48);
      ctx.lineTo(lx, ly - 10);
      ctx.stroke();

      // 宫灯木顶与暖透绢面灯身
      ctx.fillStyle = '#4e2b1a';
      ctx.beginPath();
      ctx.moveTo(lx - 26, ly);
      ctx.lineTo(lx, ly - 14);
      ctx.lineTo(lx + 26, ly);
      ctx.closePath();
      ctx.fill();
      const silk = ctx.createLinearGradient(lx - 20, ly, lx + 20, ly + 44);
      silk.addColorStop(0, '#ffeec2');
      silk.addColorStop(0.5, '#f9c770');
      silk.addColorStop(1, '#e69848');
      ctx.fillStyle = silk;
      ctx.beginPath();
      ctx.roundRect(lx - 20, ly, 40, 44, 6);
      ctx.fill();
      ctx.strokeStyle = '#633720';
      ctx.lineWidth = 2.2;
      ctx.strokeRect(lx - 20, ly, 40, 44);
      ctx.beginPath();
      ctx.moveTo(lx, ly);
      ctx.lineTo(lx, ly + 44);
      ctx.stroke();
      // 宫灯朱红流苏
      ctx.fillStyle = '#c43a2b';
      ctx.fillRect(lx - 3, ly + 46, 6, 26);
    }
  });

  // 5. 工笔临湖雅座红木餐桌、西湖醋鱼与龙井春茶图层 (1920x360)
  const banquetTable = bake2DLayer(1920, 360, (ctx) => {
    // 临窗红木餐桌与米白宋锦桌旗
    const tableGrad = ctx.createLinearGradient(0, 35, 0, 360);
    tableGrad.addColorStop(0, '#593423');
    tableGrad.addColorStop(0.25, '#422518');
    tableGrad.addColorStop(1, '#24130c');
    ctx.fillStyle = tableGrad;
    ctx.beginPath();
    ctx.roundRect(380, 48, 1160, 312, 16);
    ctx.fill();
    ctx.strokeStyle = '#7c4d35';
    ctx.lineWidth = 3;
    ctx.stroke();

    wood(ctx,383,52,1154,305);
    // 雅致米白桌旗
    ctx.fillStyle = '#efe6d5';
    ctx.fillRect(610, 52, 700, 308);
    ctx.strokeStyle = '#c4a678';
    ctx.lineWidth = 2;
    ctx.strokeRect(622, 52, 676, 308);

    // 青花缠枝白瓷椭圆大鱼盘
    const fx = 960;
    const fy = 148;
    ctx.fillStyle = 'rgba(20, 10, 6, 0.35)';
    ctx.beginPath();
    ctx.ellipse(fx, fy + 12, 204, 68, 0, 0, TAU);
    ctx.fill();

    ctx.fillStyle = '#faf8f2';
    ctx.beginPath();
    ctx.ellipse(fx, fy, 198, 64, 0, 0, TAU);
    ctx.fill();
    ctx.strokeStyle = '#3b5f87';
    ctx.lineWidth = 4.5;
    ctx.beginPath();
    ctx.ellipse(fx, fy, 184, 55, 0, 0, TAU);
    ctx.stroke();
    ctx.lineWidth = 1.5;
    ctx.beginPath();
    ctx.ellipse(fx, fy, 162, 45, 0, 0, TAU);
    ctx.stroke();

    ctx.fillStyle='#476988';
    for(let i=0;i<54;i++){
      const a=i/54*TAU;
      ctx.beginPath();ctx.ellipse(fx+173*Math.cos(a),fy+50*Math.sin(a),4,2.4,.3,0,TAU);ctx.fill();
    }
    // 红亮糖醋浓芡汁铺底
    const sauceGrad = ctx.createRadialGradient(fx - 15, fy - 6, 12, fx, fy, 152);
    sauceGrad.addColorStop(0, '#cf3d27');
    sauceGrad.addColorStop(0.68, '#962215');
    sauceGrad.addColorStop(1, '#6b150d');
    ctx.fillStyle = sauceGrad;
    ctx.beginPath();
    ctx.ellipse(fx, fy + 2, 148, 39, 0, 0, TAU);
    ctx.fill();

    // 整尾西湖醋鱼造型（鱼首微昂、鱼尾舒展、背部牡丹花刀斜纹与油亮琥珀高光）
    ctx.fillStyle = '#7d1b12';
    ctx.beginPath();
    ctx.moveTo(fx - 122, fy + 2);
    ctx.quadraticCurveTo(fx - 45, fy - 28, fx + 82, fy - 10);
    ctx.lineTo(fx + 132, fy - 24);
    ctx.lineTo(fx + 116, fy + 2);
    ctx.lineTo(fx + 134, fy + 24);
    ctx.lineTo(fx + 82, fy + 12);
    ctx.quadraticCurveTo(fx - 38, fy + 28, fx - 122, fy + 2);
    ctx.closePath();
    ctx.fill();

    // 鱼身花刀斜切纹理与红亮浇汁高光带
    ctx.strokeStyle = 'rgba(255, 196, 158, 0.62)';
    ctx.lineWidth = 2.4;
    for (let k = -3; k <= 3; k++) {
      ctx.beginPath();
      ctx.moveTo(fx + k * 22 - 8, fy - 14);
      ctx.quadraticCurveTo(fx + k * 22 + 4, fy, fx + k * 22 - 4, fy + 13);
      ctx.stroke();
    }
    // 顶部细嫩金黄姜丝与翠绿葱丝点缀
    const rng = createRng(2631);
    for (let g = 0; g < 18; g++) {
      const gx = fx - 68 + rng() * 136;
      const gy = fy - 10 + rng() * 20;
      ctx.strokeStyle = g % 3 === 0 ? '#84b868' : '#f7d47e';
      ctx.lineWidth = 1.8;
      ctx.beginPath();
      ctx.moveTo(gx, gy);
      ctx.lineTo(gx + (rng() - 0.5) * 24, gy + (rng() - 0.5) * 12);
      ctx.stroke();
    }

    // 左右两盏龙井青白瓷茶盏与乌木筷架
    for (const sgn of [-1, 1]) {
      const tx = fx + sgn * 255;
      const ty = 136;
      // 胡桃木杯托
      ctx.fillStyle = '#5a3624';
      ctx.beginPath();
      ctx.ellipse(tx, ty + 8, 38, 17, 0, 0, TAU);
      ctx.fill();
      // 青白瓷盏身
      ctx.fillStyle = '#f3f5ef';
      ctx.beginPath();
      ctx.ellipse(tx, ty, 30, 15, 0, 0, TAU);
      ctx.fill();
      // 明前龙井嫩绿茶汤与芽叶
      ctx.fillStyle = '#b9d18a';
      ctx.beginPath();
      ctx.ellipse(tx, ty, 23, 10.5, 0, 0, TAU);
      ctx.fill();
      ctx.strokeStyle = '#6c8f46';
      ctx.lineWidth = 1.6;
      ctx.beginPath();
      ctx.moveTo(tx - 7, ty - 1);
      ctx.lineTo(tx - 1, ty + 2);
      ctx.moveTo(tx + 3, ty - 2);
      ctx.lineTo(tx + 9, ty + 1);
      ctx.stroke();

      // 青瓷筷枕与乌木长筷
      const cx = fx + sgn * 230;
      const cy = 205;
      ctx.fillStyle = '#9dbeb2';
      ctx.beginPath();
      ctx.roundRect(cx - 12, cy - 3, 24, 8, 4);
      ctx.fill();
      ctx.strokeStyle = '#2a1c17';
      ctx.lineWidth = 3;
      ctx.beginPath();
      ctx.moveTo(cx - sgn * 48, cy - 8);
      ctx.lineTo(cx + sgn * 45, cy + 4);
      ctx.moveTo(cx - sgn * 48, cy - 1);
      ctx.lineTo(cx + sgn * 45, cy + 10);
      ctx.stroke();
    }

    // 桌右上雅致青花白瓷龙井茶壶（细节添彩，提升江南名宴质感）
    const px = fx + 356;
    const py = 122;
    ctx.fillStyle = 'rgba(20, 10, 6, 0.28)';
    ctx.beginPath();
    ctx.ellipse(px, py + 22, 34, 11, 0, 0, TAU);
    ctx.fill();
    ctx.strokeStyle = '#f2efe6';
    ctx.lineWidth = 6;
    ctx.beginPath();
    ctx.arc(px + 24, py, 14, -Math.PI * 0.45, Math.PI * 0.45);
    ctx.stroke();
    ctx.beginPath();
    ctx.moveTo(px - 24, py + 4);
    ctx.quadraticCurveTo(px - 42, py - 8, px - 46, py - 18);
    ctx.stroke();
    ctx.fillStyle = '#f7f5ee';
    ctx.beginPath();
    ctx.ellipse(px, py + 2, 28, 22, 0, 0, TAU);
    ctx.fill();
    ctx.strokeStyle = '#3b5f87';
    ctx.lineWidth = 2.4;
    ctx.beginPath();
    ctx.ellipse(px, py + 4, 24, 7, 0, 0.1, Math.PI - 0.1);
    ctx.stroke();
    ctx.fillStyle = '#3b5f87';
    ctx.beginPath();
    ctx.arc(px, py - 21, 5, 0, TAU);
    ctx.fill();
  });

  return {
    xuanPaper,
    farHills,
    midCauseway,
    carvedWindow,
    banquetTable,
  };
}

/** 绘制湖面烟雨涟漪圈与一叶江南乌篷孤舟 */
function drawLakeRipplesAndBoat(ctx, t, rainIntensity, panShift) {
  // 湖水远近横向淡墨水纹
  ctx.save();
  ctx.strokeStyle = 'rgba(84, 102, 102, 0.22)';
  ctx.lineWidth = 1.4;
  for (let i = 0; i < 14; i++) {
    const wy = 565 + i * 34;
    const wx = ((i * 173 + Math.sin(t * 0.8 + i) * 28 - panShift * 0.5) % 1920 + 1920) % 1920;
    ctx.beginPath();
    ctx.moveTo(wx - 95, wy);
    ctx.quadraticCurveTo(wx, wy - 3.5, wx + 95, wy);
    ctx.stroke();
  }

  // 乌篷小舟轻荡烟波（含船尾斗笠摇橹船夫剪影、船头暖黄小渔灯与水墨波影）
  const boatX = 630 + t * 14 - panShift * 0.55;
  const boatY = 675 + Math.sin(t * 1.9) * 2.5;
  ctx.save();
  ctx.translate(boatX-110,boatY+57);ctx.scale(1.48,1.48);
  ctx.rotate(.018*Math.sin(1.62*t));
  ctx.fillStyle = 'rgba(44, 52, 54, 0.82)';
  ctx.beginPath();
  ctx.moveTo(-54, 0);
  ctx.quadraticCurveTo(0, 12, 58, -3);
  ctx.quadraticCurveTo(20, 4, -54, 0);
  ctx.closePath();
  ctx.fill();
  // 乌篷拱顶竹篾质感
  ctx.beginPath();
  ctx.arc(-4, 0, 22, Math.PI, 0);
  ctx.fill();
  ctx.lineWidth=.85;ctx.strokeStyle='#ceaf83';
  for(let r=9;r<=20;r+=5){
    ctx.beginPath();ctx.ellipse(-4,0,r,20,0,Math.PI,TAU);ctx.stroke();
  }
  ctx.fillStyle='#354445';ctx.fillRect(31,-18,2,18);
  ctx.fillStyle='#f4b940';ctx.fillRect(32,-14,5,9);
  ctx.fillStyle='#344647';
  // 船尾披蓑戴笠的摇橹人剪影与长橹
  ctx.beginPath();
  ctx.moveTo(-42, -16);
  ctx.lineTo(-32, -23);
  ctx.lineTo(-22, -16);
  ctx.closePath();
  ctx.fill();
  ctx.fillRect(-35, -16, 6, 15);
  ctx.strokeStyle = 'rgba(48, 56, 58, 0.72)';
  ctx.lineWidth = 2;
  ctx.beginPath();
  ctx.moveTo(-34, -10);
  ctx.lineTo(-64, 10 + Math.sin(t * 2.4) * 3);
  ctx.stroke();
  // 船头暖黄点睛小灯火
  const bowLamp = ctx.createRadialGradient(34, -8, 1, 34, -8, 18);
  bowLamp.addColorStop(0, '#fff4cf');
  bowLamp.addColorStop(0.45, 'rgba(255, 198, 108, 0.65)');
  bowLamp.addColorStop(1, 'rgba(255, 180, 88, 0)');
  ctx.fillStyle = bowLamp;
  ctx.beginPath();
  ctx.arc(34, -8, 18, 0, TAU);
  ctx.fill();
  // 水中舟影
  ctx.globalAlpha = 0.24;
  ctx.fillStyle = 'rgba(48, 56, 58, 0.8)';
  ctx.beginPath();
  ctx.ellipse(0, 10, 44, 4.5, 0, 0, TAU);
  ctx.fill();
  ctx.restore();

  // 骤雨落湖扩开的圈圈水墨涟漪
  if (rainIntensity > 0.02) {
    const rng = createRng(202508);
    for (let r = 0; r < 26; r++) {
      const rx = rng() * 1920;
      const ry = 555 + rng() * 485;
      const cycle = (t * (0.75 + rng() * 0.55) + rng() * 3) % 1;
      const rad = 6 + cycle * 46;
      ctx.strokeStyle = `rgba(76, 94, 96, ${(1 - cycle) * 0.34 * rainIntensity})`;
      ctx.lineWidth = 1.2;
      ctx.beginPath();
      ctx.ellipse(rx, ry, rad, rad * 0.28, 0, 0, TAU);
      ctx.stroke();
    }
  }
  ctx.restore();
}

/** 近景苏堤垂柳随微风与骤雨柔拂的书法墨线柳丝（左右两侧疏密有致自然框景，不聚团像雨帘） */
function drawForegroundWeepingWillows(ctx, t, pushU, rainIntensity = 1) {
  const reveal = smoothstep(0.12, 0.82, pushU);
  if (reveal <= 0.01) return;

  ctx.save();
  ctx.globalAlpha = reveal * 0.78;
  const windForce = 12 + rainIntensity * 16;

  // 左侧主柳枝簇（自然弯曲弧度，疏落有致）+ 右侧轻柔陪衬柳梢
  const strands = [
    // 左侧 9 缕错落柳丝
    { x: 26, len: 340, phase: 0.2 },
    { x: 64, len: 410, phase: 0.9 },
    { x: 108, len: 290, phase: 1.5 },
    { x: 148, len: 365, phase: 2.1 },
    { x: 196, len: 255, phase: 2.8 },
    { x: 248, len: 310, phase: 3.4 },
    { x: 304, len: 225, phase: 4.1 },
    { x: 368, len: 185, phase: 4.9 },
    { x: 432, len: 145, phase: 5.5 },
    // 右侧 6 缕轻逸柳丝呼应，让水墨画幅左右气韵均衡
    { x: 1585, len: 165, phase: 0.6 },
    { x: 1655, len: 220, phase: 1.4 },
    { x: 1720, len: 295, phase: 2.3 },
    { x: 1785, len: 245, phase: 3.1 },
    { x: 1842, len: 350, phase: 3.9 },
    { x: 1894, len: 280, phase: 4.6 },
  ];

  for (let i = 0; i < strands.length; i++) {
    const { x, len, phase } = strands[i];
    const sway = Math.sin(t * 1.6 + phase) * windForce + windForce * 0.55;
    ctx.strokeStyle = i % 2 === 0 ? 'rgba(66, 88, 72, 0.62)' : 'rgba(88, 110, 92, 0.48)';
    ctx.lineWidth = 1.8;
    ctx.beginPath();
    ctx.moveTo(x, -8);
    ctx.bezierCurveTo(x - 14, len * 0.34, x + sway * 0.72, len * 0.68, x + sway, len);
    ctx.stroke();

    const leafCount = Math.max(5, Math.floor(len / 34));
    for (let j = 1; j <= leafCount; j++) {
      const u = j / (leafCount + 0.6);
      const v = 1 - u;
      const lx = x * v * v * v + 3 * (x - 14) * u * v * v + 3 * (x + sway * 0.72) * u * u * v + (x + sway) * u * u * u;
      const ly = -8 * v * v * v + 3 * (len * 0.34) * u * v * v + 3 * (len * 0.68) * u * u * v + len * u * u * u;
      const side = j % 2 === 0 ? 1 : -1;
      ctx.save();
      ctx.translate(lx, ly);
      ctx.rotate(side * 0.38 + sway * 0.008);
      ctx.fillStyle = j % 3 === 0 ? 'rgba(98, 122, 92, 0.74)' : 'rgba(64, 90, 74, 0.78)';
      ctx.beginPath();
      ctx.ellipse(0, 8, 2.8, 10.5, 0, 0, TAU);
      ctx.fill();
      ctx.restore();
    }
  }
  ctx.restore();
}

/** 鱼盘与龙井茶盏上升腾的袅袅水汽 */
function drawTableSteam(ctx, t, alpha) {
  if (alpha <= 0.01) return;
  ctx.save();
  ctx.globalAlpha = alpha;
  const origins = [
    [915, 862, 1.0],
    [960, 854, 1.2],
    [1005, 862, 0.9],
    [705, 848, 0.75],
    [1215, 848, 0.75],
  ];
  origins.forEach(([ox, oy, scale], idx) => {
    for (let k = 0; k < 3; k++) {
      const u = (t * 0.36 + idx * 0.21 + k * 0.33) % 1;
      const drift = Math.sin(u * 5.2 + idx) * 14 * scale;
      const sy = oy - u * 86 * scale;
      ctx.strokeStyle = `rgba(255, 248, 236, ${(1 - u) * 0.38})`;
      ctx.lineWidth = 2.6 * scale;
      ctx.beginPath();
      ctx.moveTo(ox + drift * 0.3, sy + 22);
      ctx.quadraticCurveTo(ox - drift, sy + 8, ox + drift, sy - 14);
      ctx.stroke();
    }
  });
  ctx.restore();
}

export function renderAt(ctx, clock, layers, sub) {
  const { localBar, spanBars, t } = clock;

  // 镜头推进曲线：Bar 26–28 稳定驻留室内雅座 -> Bar 28.2–30.1 平滑越过餐桌推入窗外水墨西湖
  const pushU = smootherstep(2.59, 3.88, localBar);
  const rainIntensity = smoothstep(1.82, 2.52, localBar);
  const panShift = pushU * 140 + (localBar - 2.5) * 18;

  // 第 0 层：古宣纸底纹
  ctx.drawImage(layers.xuanPaper, 0, 0);

  // 第 1 & 2 层：宋代水墨西湖多平面视差山水（远山雷峰塔 0.24x 视差，中景苏堤断桥 0.56x 视差）
  const lakeZoom = lerp(0.92, 1.08, pushU);
  withCameraTransform(ctx, { zoom: lakeZoom, anchorX: 960, anchorY: 455 }, (g) => {
    g.drawImage(layers.farHills, -140 - panShift * 0.24, 38);

    // 远山与中景之间的流动宣纸烟岚云气
    const mistDrift = Math.sin(t * 0.35) * 45;
    const mistGrad = g.createLinearGradient(0, 415, 0, 565);
    mistGrad.addColorStop(0, 'rgba(239, 233, 220, 0)');
    mistGrad.addColorStop(0.5, `rgba(239, 234, 224, ${0.58 + rainIntensity * 0.18})`);
    mistGrad.addColorStop(1, 'rgba(232, 236, 232, 0)');
    g.fillStyle = mistGrad;
    g.fillRect(-120 + mistDrift, 415, 2160, 150);

    g.drawImage(layers.midCauseway, -180 - panShift * 0.56, 365);
    drawLakeRipplesAndBoat(g, t, rainIntensity, panShift);
  });

  // 骤雨天色青黛墨韵笼罩与铺满全画幅的江南烟雨双层斜风细雨丝
  if (rainIntensity > 0.01) {
    ctx.fillStyle = `rgba(46, 62, 68, ${rainIntensity * 0.17})`;
    ctx.fillRect(0, 0, 1920, 1080);

    drawRainStreaks(ctx, t, {
      count: Math.round(240 * rainIntensity),
      angle: 0.16,
      speed: 1220,
      length: 58,
      color: `rgba(72, 90, 96, ${0.46 * rainIntensity})`,
      lineWidth: 1.55,
      seed: 2508,
    });
    drawRainStreaks(ctx, t, {
      count: Math.round(135 * rainIntensity),
      angle: 0.14,
      speed: 960,
      length: 40,
      color: `rgba(244, 248, 245, ${0.38 * rainIntensity})`,
      lineWidth: 1.15,
      seed: 2599,
    });
  }

  // 近景苏堤垂柳随越窗推进舒展入画
  drawForegroundWeepingWillows(ctx, t, pushU, rainIntensity);

  // 第 3 层：室内雕花木窗、窗面雨珠与西湖醋鱼雅座（随 2.5D 镜头放大越过并退向画面四周之外）
  if (pushU < 0.992) {
    const indoorZoom = lerp(1.0, 3.05, pushU);
    const indoorAlpha = 1 - smoothstep(0.32, 0.88, pushU);

    withCameraTransform(ctx, { zoom: indoorZoom, anchorX: 960, anchorY: 448 }, (g) => {
      g.save();
      g.globalAlpha = indoorAlpha;

      // 折窗两侧玻璃格扇上的滑落水珠
      if (rainIntensity > 0.04) {
        drawGlassRaindrops(g, t, {
          x: 158,
          y: 84,
          w: 250,
          h: 728,
          count: 26,
          tint: '165, 182, 188',
          seed: 711,
        });
        drawGlassRaindrops(g, t, {
          x: 1512,
          y: 84,
          w: 250,
          h: 728,
          count: 26,
          tint: '165, 182, 188',
          seed: 712,
        });
      }

      // 楠木冰裂雕花折窗
      g.drawImage(layers.carvedWindow, 0, 0);

      if(localBar<2.69){
      g.globalAlpha*=1-smoothstep(2.03,2.52,localBar);
      const teaBoy=drawCharacter(g, 'shiwu', {
        x: 775,
        y: 907,
        scale: 1.24,
        season: 'midsummer_hz',
        style: 'watercolor',
        action: 'tea',
        facing: 1,
        wind: 0.08,
        t,
      });
      const teaGirl=drawCharacter(g, 'latiao', {
        x: 1145,
        y: 907,
        scale: 1.24,
        season: 'midsummer_hz',
        style: 'watercolor',
        action: 'tea',
        facing: -1,
        wind: 0.08,
        t,
        phaseOffset: 0.9,
      });

      // 西湖醋鱼与龙井茶餐桌前景 + 袅袅热气
      g.drawImage(layers.banquetTable, 0, 720);
      drawTableSteam(g,t,g.globalAlpha);
      // 茶杯与手腕共用同一个姿态锚点，餐桌前沿遮挡下半身。
      for(const [x,pose] of [[775,teaBoy],[1145,teaGirl]]){
        const arm=pose.dir>0?pose.rightArm:pose.leftArm;
        g.save();g.translate(x+arm.ex*1.24,907+arm.ey*1.24);g.scale(pose.dir,1);
        g.fillStyle='#f9f5e4';g.strokeStyle='#667772';g.lineWidth=2;
        g.beginPath();g.moveTo(0,-15);g.lineTo(38,-15);g.quadraticCurveTo(36,9,25,10);g.lineTo(11,10);g.quadraticCurveTo(2,8,0,-15);g.fill();g.stroke();
        g.fillStyle='#b5ad67';g.beginPath();g.ellipse(19,-14,18,4,0,0,TAU);g.fill();g.stroke();
        g.strokeStyle='#86a7a2';g.beginPath();g.moveTo(6,1);g.quadraticCurveTo(17,6,32,1);g.stroke();g.restore();
      }
      }

      g.restore();
    });
  }

  // Bar 30.6–31 尾拍：雨丝微亮化作初春航站楼清透玻璃微光衔接北京篇
  const springBridge = smoothstep(4.58, 4.99, localBar);
  if (springBridge > 0.01) {
    ctx.fillStyle = `rgba(222, 232, 240, ${springBridge * 0.36})`;
    ctx.fillRect(0, 0, 1920, 1080);
  }


}
