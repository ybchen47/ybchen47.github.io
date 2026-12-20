/**
 * 【阶段 3 · 第三批重点核查幕（片尾彩蛋）· 精修版】第 17 幕：悉尼大学的冬日擦肩 (`src/scenes/scene17_sydney.js`)
 * Bar 80–87 (14.0s, 2023.08)
 *
 * 视觉母题宿命闭环与合规红线：
 * - 视窗母题终极闭环：从第 16 幕望海翼最大全景落地窗倒带回 `2023.08`，重新缩回两人各自低头注视的**两块方寸手机屏幕**；
 * - **南半球 8 月冬季严禁出现紫色蓝花楹**！采用学院派钢笔淡彩与冷压水彩纸张肌理（精雕细琢的悉尼大学蜜金砂岩 Quadrangle：
 *   杂色砂岩石块肌理、阶梯哥特扶壁、十字穹顶回廊与悬吊锻铁回廊灯、大钟楼四瓣尖塔与哥特玫瑰石棂窗 + 苍劲无花冬日落叶乔木枯枝 +
 *   长款毛呢大衣与羊绒围巾 + 飘飞冬日枯叶）；
 * - Bar 80–81 (localBar 0..1.05)：复古磁带倒带黑屏与 `subtitles.captions.postCreditsIntro`；
 * - Bar 81–85 (localBar 1.05..5.05)：十五与辣条分别从左右步入，各自低头看发光手机；在 `Bar 83.0` 正中央迎面擦肩而过，
 *   头顶闪过一瞬精准呼应蛇口阶梯的微弱金色命运微光，却毫无察觉地彻底错过，各自走出画面左右边缘；
 * - Bar 85–87 (localBar 5.05..7.0)：水彩纸面柔化，中央缓缓浮现 `subtitles.captions.postCreditsEnding`
 *   （“幸好后来，你发来了那条去东京的消息。”）与右下角极小落款 `getSignatureText()`（`—— 十五`）。
 */

import { TAU, easeOutCubic, lerp, smoothstep, smootherstep, createRng } from '../beat/timeline.js';
import { bakeAtelierLayer } from '../kit/atelier.js';
import { drawVolumetricCloud } from '../kit/landmarks.js';
import {
  drawCenteredCaption,
  FONTS,
} from '../kit/typography.js';
import { getSignatureText } from '../data/subtitles.js';
import { drawCharacter } from '../rig/couple.js';

export function initScene() {
  // 悉尼大学 Quadrangle 博物馆级学院派钢笔淡彩蜜金新哥特砂岩拱廊、大钟楼与南半球 8 月冬日枯枝（严格 0 蓝花楹）
  const sydneyQuadBg = bakeAtelierLayer({
    seed: 20230817,
    paper: {
      baseColor: '#d9ebf7',
      tintColor: '#f6efe2',
      mode: 'watercolor',
      grainStrength: 0.9,
      vignette: 0.2,
    },
    under2D: (ctx) => {
      // 南半球八月冬日清澈冷冽淡蓝晴空（自然延伸至草坪地平线，杜绝左右边角接缝）
      const sky = ctx.createLinearGradient(0, 0, 0, 740);
      sky.addColorStop(0.0, '#6aa6da');
      sky.addColorStop(0.45, '#badbf2');
      sky.addColorStop(0.76, '#e9e7e0');
      sky.addColorStop(1.0, '#e3dfd5');
      ctx.fillStyle = sky;
      ctx.fillRect(0, 0, 1920, 740);

      // 左右两侧远处延伸的悉尼校园低矮砂岩院墙与冬日苍翠常青松树剪影
      ctx.fillStyle = '#c8ae84';
      ctx.fillRect(0, 620, 126, 120);
      ctx.fillRect(1794, 620, 126, 120);
      ctx.fillStyle = '#758b72';
      for(const x of [46,1874]){
        const leaf=createRng(x);
        for(let j=0;j<90;j++){
          ctx.fillStyle=['#596f5c','#71876e','#819974','#a8af7c'][j%4];
          const dx=leaf()*160-80;
          ctx.beginPath();
          ctx.ellipse(x+dx,552+Math.abs(dx)*.61+leaf()*106,10+leaf()*29,19+leaf()*23,0,0,TAU);
          ctx.fill();
        }
      }
    },
    drawBrush: (b) => {
      // p5.brush 冷压水彩：冬日草坪冷青绿晕染（严控范围不越过砂岩屋脊破坏清澈蓝天）
      b.noStroke();
      b.fill('#96a882', 84);
      b.fillBleed(0.36);
      b.fillTexture(0.46, 0.34);
      b.rect(0, 735, 1920, 345);
    },
    over2D: (ctx) => {
      // 冬日清薄舒展立体高云
      drawVolumetricCloud(ctx, 365, 128, 1.0, { top: '#ffffff', mid: '#f6fafd', shadow: '#cde0f0', alpha: 0.9 });
      drawVolumetricCloud(ctx, 1545, 118, 1.06, { top: '#ffffff', mid: '#f6fafd', shadow: '#cde0f0', alpha: 0.9 });
      drawVolumetricCloud(ctx, 645, 185, 0.68, { top: '#ffffff', mid: '#f4f8fc', shadow: '#d2e2ef', alpha: 0.72 });

      // === 悉尼大学标志性新哥特式蜜金砂岩主楼（Quadrangle）与中央大钟楼 ===
      const sandBright = '#ecd4aa';
      const sandLight = '#e3c799';
      const sandMid = '#d4b382';
      const sandDark = '#a68456';
      const inkPen = '#4b3c2f';

      // 左右砂岩主翼斜坡深青石板屋面（含斜坡石板瓦纹与山墙老虎窗）
      const roofGrad = ctx.createLinearGradient(0, 206, 0, 268);
      roofGrad.addColorStop(0, '#444b55');
      roofGrad.addColorStop(1, '#5e6672');
      ctx.fillStyle = roofGrad;
      ctx.beginPath();
      ctx.moveTo(108, 268);
      ctx.lineTo(182, 206);
      ctx.lineTo(1738, 206);
      ctx.lineTo(1812, 268);
      ctx.closePath();
      ctx.fill();
      // 屋脊铁艺细饰线与斜坡石板水平纹
      ctx.strokeStyle = 'rgba(220, 230, 240, 0.22)';
      ctx.lineWidth = 1.2;
      for (let ry = 218; ry < 264; ry += 12) {
        ctx.beginPath();
        ctx.moveTo(155, ry);
        ctx.lineTo(1765, ry);
        ctx.stroke();
      }

      // 主翼屋檐雕花哥特山墙老虎窗点缀 (Dormer Gablets)
      for (const gx of [405, 680, 1240, 1515]) {
        ctx.fillStyle = sandLight;
        ctx.beginPath();
        ctx.moveTo(gx - 28, 266);
        ctx.lineTo(gx, 224);
        ctx.lineTo(gx + 28, 266);
        ctx.closePath();
        ctx.fill();
        ctx.strokeStyle = inkPen;
        ctx.lineWidth = 1.6;
        ctx.stroke();
        ctx.fillStyle = '#40454d';
        ctx.beginPath();
        ctx.roundRect(gx - 8, 242, 16, 20, [8, 8, 0, 0]);
        ctx.fill();
      }

      // 左右砂岩主翼温暖多色调渐变墙身
      const wingGrad = ctx.createLinearGradient(120, 268, 120, 734);
      wingGrad.addColorStop(0.0, '#e3c79a');
      wingGrad.addColorStop(0.55, '#d4b383');
      wingGrad.addColorStop(1.0, '#bf9d6d');
      ctx.fillStyle = wingGrad;
      ctx.fillRect(120, 268, 1680, 466);

      // 悉尼黄砂岩 (Sydney Yellowblock Sandstone) 细腻水彩石块冷暖跳色肌理
      const blockRng = createRng(20230801);
      for (let row = 0; row < 16; row++) {
        const by = 276 + row * 28;
        for (let col = 0; col < 24; col++) {
          const bx = 124 + col * 70 + (row % 2) * 26;
          if (bx + 62 > 1796) continue;
          const v = blockRng();
          if (v > 0.68) {
            ctx.fillStyle = v > 0.85 ? 'rgba(255, 242, 214, 0.22)' : 'rgba(148, 108, 62, 0.12)';
            ctx.fillRect(bx, by, 62, 24);
          }
        }
      }
      // 砂岩石块细微钢笔砌缝
      ctx.strokeStyle = 'rgba(92, 74, 54, 0.16)';
      ctx.lineWidth = 1.1;
      for (let ry = 296; ry < 728; ry += 28) {
        ctx.beginPath();
        ctx.moveTo(120, ry);
        ctx.lineTo(1800, ry);
        ctx.stroke();
      }

      // 石块迎光边与檐下长投影
      ctx.save();
      for(let r=0;r<16;r++){
        for(let x=142+(r%2)*34;x<1790;x+=68){
          ctx.fillStyle='rgba(88,55,39,.15)';
          ctx.fillRect(x,269+r*28,1.4,27);
          ctx.fillStyle='rgba(255,237,203,.29)';
          ctx.fillRect(x+1.4,269+r*28,1.1,27);
        }
      }
      const eaveShadow=ctx.createLinearGradient(0,270,0,320);
      eaveShadow.addColorStop(0,'rgba(68,57,66,.42)');
      eaveShadow.addColorStop(1,'rgba(68,57,66,0)');
      ctx.fillStyle=eaveShadow;ctx.fillRect(120,270,1680,50);
      ctx.restore();
      // 屋檐锯齿石雕女儿墙城垛与横向层间腰线 (String Course)
      for (let b = 0; b < 32; b++) {
        ctx.fillStyle = sandBright;
        ctx.fillRect(130 + b * 52, 254, 30, 15);
        ctx.strokeStyle = inkPen;
        ctx.lineWidth = 1.3;
        ctx.strokeRect(130 + b * 52, 254, 30, 15);
      }
      ctx.fillStyle = sandBright;
      ctx.fillRect(116, 468, 1688, 10);
      ctx.fillStyle = 'rgba(76, 58, 40, 0.25)';
      ctx.fillRect(116, 478, 1688, 5);

      // 二层精致新哥特式双联尖拱石棂花窗（含 Y 型石棂、三叶花饰与凸起滴水拱眉）
      for (let i = 0; i < 9; i++) {
        if (i === 4) continue;
        const wx = 220 + i * 185;
        ctx.fillStyle = '#3c4552';
        ctx.beginPath();
        ctx.moveTo(wx - 30, 434);
        ctx.lineTo(wx - 30, 354);
        ctx.quadraticCurveTo(wx, 310, wx + 30, 354);
        ctx.lineTo(wx + 30, 434);
        ctx.closePath();
        ctx.fill();

        // 玻璃微微映出冬日晴空斜光
        ctx.fillStyle = 'rgba(176, 212, 240, 0.22)';
        ctx.beginPath();
        ctx.moveTo(wx - 24, 386);
        ctx.lineTo(wx + 12, 344);
        ctx.lineTo(wx + 22, 356);
        ctx.lineTo(wx - 16, 402);
        ctx.closePath();
        ctx.fill();

        // 雕花砂岩窗框、中央垂直石棂与 Y 型哥特分叉花棂
        ctx.strokeStyle = sandBright;
        ctx.lineWidth = 3.2;
        ctx.beginPath();
        ctx.moveTo(wx - 30, 434);
        ctx.lineTo(wx - 30, 354);
        ctx.quadraticCurveTo(wx, 310, wx + 30, 354);
        ctx.lineTo(wx + 30, 434);
        ctx.closePath();
        ctx.stroke();
        ctx.lineWidth = 2.4;
        ctx.beginPath();
        ctx.moveTo(wx, 354);
        ctx.lineTo(wx, 434);
        ctx.moveTo(wx - 30, 394);
        ctx.lineTo(wx + 30, 394);
        ctx.moveTo(wx, 354);
        ctx.lineTo(wx - 16, 336);
        ctx.moveTo(wx, 354);
        ctx.lineTo(wx + 16, 336);
        ctx.stroke();

        // 窗顶哥特石雕滴水线拱眉 (Hood Moulding)
        ctx.strokeStyle = sandDark;
        ctx.lineWidth = 2.6;
        ctx.beginPath();
        ctx.moveTo(wx - 38, 354);
        ctx.quadraticCurveTo(wx, 300, wx + 38, 354);
        ctx.stroke();
      }

      // 主翼一层与二层之间立面凸起的【阶梯哥特扶壁柱】(Stepped Gothic Buttresses)
      for (let i = 0; i <= 9; i++) {
        if (i === 4 || i === 5) continue;
        const bx = 127 + i * 185;
        ctx.fillStyle='rgba(69,48,42,.21)';
        ctx.beginPath();ctx.moveTo(bx+6,273);ctx.lineTo(bx+39,314);
        ctx.lineTo(bx+39,734);ctx.lineTo(bx+6,734);ctx.fill();
        ctx.fillStyle = sandBright;
        ctx.fillRect(bx - 12, 272, 24, 462);
        ctx.fillStyle = sandDark;
        ctx.fillRect(bx + 4, 272, 8, 462);
        // 阶梯状斜石披水坎与顶饰小尖帽
        for (const wy of [470, 598]) {
          ctx.fillStyle = '#f2dcb6';
          ctx.fillRect(bx - 15, wy, 30, 7);
          ctx.fillStyle = 'rgba(72, 54, 38, 0.25)';
          ctx.fillRect(bx - 15, wy + 7, 30, 4);
        }
        ctx.fillStyle = sandLight;
        ctx.beginPath();
        ctx.moveTo(bx - 13, 272);
        ctx.lineTo(bx, 242);
        ctx.lineTo(bx + 13, 272);
        ctx.closePath();
        ctx.fill();
        ctx.strokeStyle = inkPen;
        ctx.lineWidth = 1.4;
        ctx.stroke();
      }

      // === 中央高耸宏伟哥特式 Quadrangle 大钟楼方塔 ===
      const tx = 960;
      const towerGrad = ctx.createLinearGradient(tx - 150, 108, tx + 150, 108);
      towerGrad.addColorStop(0.0, '#edd6ae');
      towerGrad.addColorStop(0.62, '#e2c596');
      towerGrad.addColorStop(1.0, '#c2a070');
      ctx.fillStyle = towerGrad;
      ctx.fillRect(tx - 148, 108, 296, 626);
      ctx.strokeStyle = inkPen;
      ctx.lineWidth = 2.2;
      ctx.strokeRect(tx - 148, 108, 296, 626);

      // 钟楼多级水平石雕腰线
      for (const ty of [266, 468]) {
        ctx.fillStyle = '#f4e0bc';
        ctx.fillRect(tx - 158, ty, 316, 10);
        ctx.strokeStyle = inkPen;
        ctx.lineWidth = 1.4;
        ctx.strokeRect(tx - 158, ty, 316, 10);
      }

      // 钟楼左右八角隅角阶梯扶壁与高耸哥特尖顶小塔 (Pinnacles)
      for (const sx of [-144, 144]) {
        ctx.fillStyle = sx < 0 ? '#e6cb9f' : sandDark;
        ctx.fillRect(tx + sx - 18, 106, 36, 628);
        ctx.strokeStyle = inkPen;
        ctx.lineWidth = 1.8;
        ctx.strokeRect(tx + sx - 18, 106, 36, 628);

        ctx.fillStyle = sandBright;
        ctx.beginPath();
        ctx.moveTo(tx + sx - 20, 106);
        ctx.lineTo(tx + sx, 44);
        ctx.lineTo(tx + sx + 20, 106);
        ctx.closePath();
        ctx.fill();
        ctx.stroke();
        // 尖塔顶端十字石华
        ctx.beginPath();
        ctx.moveTo(tx + sx, 44);
        ctx.lineTo(tx + sx, 30);
        ctx.stroke();
      }

      // 钟楼顶部整齐石雕城垛与中央小尖塔
      for (let c = 0; c < 7; c++) {
        ctx.fillStyle = sandBright;
        ctx.fillRect(tx - 122 + c * 38, 88, 22, 20);
        ctx.strokeRect(tx - 122 + c * 38, 88, 22, 20);
      }

      // 古典双金环罗马刻度圆表盘大钟（冬日午后时光）
      ctx.fillStyle = '#2d2a27';
      ctx.beginPath();
      ctx.arc(tx, 198, 40, 0, TAU);
      ctx.fill();
      ctx.strokeStyle = '#efd59b';
      ctx.lineWidth = 4;
      ctx.stroke();
      ctx.strokeStyle = 'rgba(239, 213, 155, 0.52)';
      ctx.lineWidth = 1.5;
      ctx.beginPath();
      ctx.arc(tx, 198, 32, 0, TAU);
      ctx.stroke();
      // 12 枚细密金色钟点刻度
      ctx.strokeStyle = '#f5dea6';
      ctx.lineWidth = 1.8;
      for (let h = 0; h < 12; h++) {
        const a = (h / 12) * TAU;
        ctx.beginPath();
        ctx.moveTo(tx + Math.cos(a) * 26, 198 + Math.sin(a) * 26);
        ctx.lineTo(tx + Math.cos(a) * 33, 198 + Math.sin(a) * 33);
        ctx.stroke();
      }
      // 鎏金钟面指针
      ctx.strokeStyle = '#fff0c4';
      ctx.lineWidth = 2.6;
      ctx.beginPath();
      ctx.moveTo(tx, 198);
      ctx.lineTo(tx - 15, 185);
      ctx.moveTo(tx, 198);
      ctx.lineTo(tx + 20, 178);
      ctx.stroke();

      // 钟楼二层宏伟哥特多棂扇形玫瑰花窗 (Perpendicular Gothic Window)
      ctx.fillStyle = '#363c48';
      ctx.beginPath();
      ctx.moveTo(tx - 64, 438);
      ctx.lineTo(tx - 64, 336);
      ctx.quadraticCurveTo(tx, 272, tx + 64, 336);
      ctx.lineTo(tx + 64, 438);
      ctx.closePath();
      ctx.fill();
      // 窗内哥特四分垂直石棂 + 顶部精致镂空圆玫瑰花格
      ctx.strokeStyle = sandBright;
      ctx.lineWidth = 3.2;
      ctx.stroke();
      ctx.lineWidth = 2.4;
      for (const mx of [-32, 0, 32]) {
        ctx.beginPath();
        ctx.moveTo(tx + mx, 336);
        ctx.lineTo(tx + mx, 438);
        ctx.stroke();
      }
      ctx.beginPath();
      ctx.moveTo(tx - 64, 386);
      ctx.lineTo(tx + 64, 386);
      ctx.stroke();
      ctx.beginPath();
      ctx.arc(tx, 324, 18, 0, TAU);
      ctx.stroke();
      ctx.beginPath();
      ctx.arc(tx - 26, 342, 11, 0, TAU);
      ctx.stroke();
      ctx.beginPath();
      ctx.arc(tx + 26, 342, 11, 0, TAU);
      ctx.stroke();

      // === 底层一排深邃新哥特尖券砂岩拱廊 (Pointed Gothic Cloisters with Vaulting & Lanterns) ===
      for (let i = 0; i < 9; i++) {
        const ax = 220 + i * 185;
        const ay = 734;
        const aw = i === 4 ? 140 : 114;
        const ah = i === 4 ? 242 : 210;

        const traceArch = () => {
          ctx.beginPath();
          ctx.moveTo(ax - aw / 2, ay);
          ctx.lineTo(ax - aw / 2, ay - ah * 0.56);
          ctx.quadraticCurveTo(ax - aw * 0.42, ay - ah * 0.92, ax, ay - ah);
          ctx.quadraticCurveTo(ax + aw * 0.42, ay - ah * 0.92, ax + aw / 2, ay - ah * 0.56);
          ctx.lineTo(ax + aw / 2, ay);
          ctx.closePath();
        };

        // 拱廊内部深邃层次暗影（顶部穹顶深暖褐 -> 下方石廊余光）
        const archGrad = ctx.createLinearGradient(ax, ay - ah, ax, ay);
        archGrad.addColorStop(0.0, '#2c231c');
        archGrad.addColorStop(0.6, '#48392c');
        archGrad.addColorStop(1.0, '#6a5644');
        traceArch();
        ctx.fillStyle = archGrad;
        ctx.fill();

        // 裁切在拱廊内部绘制哥特交叉肋拱顶、里廊后门窗与温暖锻铁吊灯
        ctx.save();
        traceArch();
        ctx.clip();
        ctx.strokeStyle = 'rgba(196, 168, 130, 0.25)';
        ctx.lineWidth = 2;
        ctx.beginPath();
        ctx.moveTo(ax - aw * 0.5, ay - ah * 0.52);
        ctx.quadraticCurveTo(ax, ay - ah * 0.84, ax + aw * 0.5, ay - ah * 0.52);
        ctx.stroke();

        // 里廊温润石板地面透视反光
        ctx.fillStyle = 'rgba(226, 206, 174, 0.26)';
        ctx.fillRect(ax - aw * 0.44, ay - 38, aw * 0.88, 38);

        // 拱心悬吊的古典锻铁回廊小暖灯（冬日书院静谧呼吸感）
        const lanY = ay - ah * 0.66;
        const lanGlow = ctx.createRadialGradient(ax, lanY, 2, ax, lanY, 30);
        lanGlow.addColorStop(0, 'rgba(255, 224, 152, 0.65)');
        lanGlow.addColorStop(1, 'rgba(255, 204, 118, 0)');
        ctx.fillStyle = lanGlow;
        ctx.beginPath();
        ctx.arc(ax, lanY, 30, 0, TAU);
        ctx.fill();
        ctx.strokeStyle = '#241c16';
        ctx.lineWidth = 1.6;
        ctx.beginPath();
        ctx.moveTo(ax, ay - ah);
        ctx.lineTo(ax, lanY - 6);
        ctx.stroke();
        ctx.fillStyle = '#ffdf9e';
        ctx.fillRect(ax - 3.5, lanY - 5, 7, 9);
        ctx.restore();

        // 多层浮雕哥特拱券线脚描边
        traceArch();
        ctx.strokeStyle = sandDark;
        ctx.lineWidth = 6.5;
        ctx.stroke();
        ctx.strokeStyle = inkPen;
        ctx.lineWidth = 1.6;
        ctx.stroke();
      }

        // 柱脚阴影与退台石阶
      for (const [y,c] of [[728,'#ab865f'],[733,'#82664e'],[738,'#cfb690']]){
        ctx.fillStyle=c;ctx.fillRect(120,y,1680,5);
      }
      // === 冬日修剪草坪、浅蜜色石板校园步道与低角度清冽冬日斜光 ===
      ctx.fillStyle='#859369';ctx.fillRect(0,742,1920,78);
      const herb=createRng(53105);
      for(let x=126;x<1780;x+=185){
        if(x>800 && x<1100) continue;
        for(let n=0;n<24;n++){
          const ox=(herb()-.5)*90;
          const v=herb();
          ctx.fillStyle=v<.25?'#435846':v<.7?'#627a55':'#94a269';
          ctx.beginPath();
          ctx.ellipse(x+ox,748-14*v+Math.abs(ox)*.26,8+herb()*11,8+herb()*7,0,0,TAU);ctx.fill();
        }
      }
      ctx.fillStyle='#dac6a6';
      ctx.beginPath();ctx.moveTo(889,742);ctx.lineTo(1031,742);
      ctx.lineTo(1076,816);ctx.lineTo(844,816);ctx.fill();

      const pathGrad = ctx.createLinearGradient(0, 815, 0, 968);
      pathGrad.addColorStop(0, '#e6ddcc');
      pathGrad.addColorStop(1, '#d1c5b0');
      ctx.fillStyle = pathGrad;
      ctx.fillRect(0, 815, 1920, 152);
      // 步道条石路缘与透视石板砌缝
      ctx.fillStyle = '#c2b59e';
      ctx.fillRect(0, 815, 1920, 6);
      ctx.fillRect(0, 961, 1920, 6);
      ctx.strokeStyle = 'rgba(116, 102, 86, 0.24)';
      ctx.lineWidth = 1.6;
      for (let s = 0; s < 16; s++) {
        ctx.beginPath();
        ctx.moveTo(s * 135, 815);
        ctx.lineTo(s * 135 - 40, 967);
        ctx.stroke();
      }

      // 前景冬日草坪收边
      ctx.fillStyle = '#97a685';
      ctx.fillRect(0, 967, 1920, 113);

      // 逆光草尖、零星枯叶，暖色和冷色交错的冬日下午。
      for(let i=0;i<4800;i++){
        const x=herb()*1920, y=i<1200?769+herb()*44:976+herb()*112;
        if(y<814&&Math.abs(x-960)<120) continue;
        ctx.strokeStyle=i%3?'rgba(62,76,46,.19)':'rgba(255,240,171,.54)';
        ctx.lineWidth=.8+herb()*1.4;ctx.beginPath();ctx.moveTo(x,y);
        ctx.lineTo(x+(herb()-.35)*7,y-herb()*(y>965?17:6));ctx.stroke();
      }
      for(let i=0;i<150;i++){
        const x=herb()*1920, y=776+herb()*308;
        if(y<964 && y>816 && x>440 && x<1480)continue;
        ctx.fillStyle=i%3?'#ae7946':'#e3b269';
        ctx.beginPath();ctx.ellipse(x,y,2+herb()*6,1+herb()*2,herb()-.5,0,TAU);ctx.fill();
      }
      // 树枝在步道上的斜影。使用独立路径的透明度，避免交叠处发黑。
      ctx.save();ctx.lineCap='round';
      for(const root of [136,1784,-510]){
        ctx.strokeStyle='rgba(44,47,75,.13)';ctx.lineWidth=18;
        ctx.beginPath();ctx.moveTo(root,797);ctx.quadraticCurveTo(root+135,841,root+286,877);ctx.stroke();
        for(let k=0;k<10;k++){
          const x=root+120+herb()*160;
          const y=797+(x-root)*.29;
          const tx=x+164+herb()*230, ty=y-60+herb()*280;
          ctx.lineWidth=2+herb()*5;ctx.beginPath();ctx.moveTo(x,y);
          ctx.quadraticCurveTo((x+tx)*.5,y,tx,ty);ctx.stroke();
          ctx.lineWidth=1.5;ctx.beginPath();ctx.moveTo(tx,ty);ctx.lineTo(tx+112,ty-15);ctx.moveTo(tx,ty);ctx.lineTo(tx+74,ty+31);ctx.stroke();
        }
      }
      ctx.restore();
      // 南半球八月冬日清澈斜射柔光（左上向右下洒向砂岩拱廊与石板路）
      const sunShaft = ctx.createLinearGradient(260, 0, 1160, 940);
      sunShaft.addColorStop(0.0, 'rgba(255, 250, 232, 0.16)');
      sunShaft.addColorStop(0.5, 'rgba(255, 245, 218, 0.06)');
      sunShaft.addColorStop(1.0, 'rgba(255, 240, 200, 0)');
      ctx.fillStyle = sunShaft;
      ctx.fillRect(0, 0, 1920, 1080);

      // === 南半球 8 月冬日落叶乔木苍劲无花多级枯枝（严格 0 蓝花楹、0 花瓣！） ===
      const drawBareWinterTree = (tx0, ty0, flip = 1) => {
        ctx.save();
        ctx.translate(tx0, ty0);
        ctx.scale(flip, 1);

        // 立体受光冬日苍劲树干（左微暖灰褐受光 + 右深赭树影）
        ctx.fillStyle = '#473b32';
        ctx.beginPath();
        ctx.moveTo(-22, 12);
        ctx.quadraticCurveTo(-12, -135, -8, -285);
        ctx.lineTo(10, -285);
        ctx.quadraticCurveTo(18, -135, 24, 12);
        ctx.closePath();
        ctx.fill();
        ctx.fillStyle = '#6c5c4e';
        ctx.beginPath();
        ctx.moveTo(-18, 10);
        ctx.quadraticCurveTo(-9, -135, -6, -285);
        ctx.lineTo(0, -285);
        ctx.quadraticCurveTo(-2, -135, -8, 10);
        ctx.closePath();
        ctx.fill();

        ctx.strokeStyle = '#44382f';
        ctx.lineCap = 'round';
        const limbs = [
          [0, -185, -88, -300, -176, -382, 8.0],
          [2, -215, 86, -325, 184, -412, 7.6],
          [-2, -258, -54, -382, -112, -476, 6.2],
          [4, -268, 44, -396, 86, -492, 6.0],
          [-32, -238, -136, -276, -212, -310, 4.8],
          [38, -248, 142, -286, 218, -322, 4.6],
        ];
        for (const [x0, y0, x1, y1, x2, y2, w] of limbs) {
          ctx.lineWidth = w;
          ctx.beginPath();
          ctx.moveTo(x0, y0);
          ctx.quadraticCurveTo(x1, y1, x2, y2);
          ctx.stroke();

          // 二级与三级蕾丝般纤细冬日分叉枯梢（彻底无花无叶，清冽冬韵）
          const mx1 = .36*x0+.48*x1+.16*x2;
          const my1 = .36*y0+.48*y1+.16*y2;
          const mx2 = .0625*x0+.375*x1+.5625*x2;
          const my2 = .0625*y0+.375*y1+.5625*y2;
          ctx.lineWidth = Math.max(2.0, w * 0.44);
          ctx.beginPath();
          ctx.moveTo(mx1, my1);
          ctx.quadraticCurveTo(mx1 + (x2 - x1) * 0.2, my1 - 38, mx1 + (x2 - x1) * 0.52 - 14, my1 - 68);
          ctx.moveTo(mx2, my2);
          ctx.quadraticCurveTo(mx2 + 12, my2 - 22, x2 + 28, y2 - 42);
          ctx.moveTo(mx2, my2);
          ctx.lineTo(x2 - 22, y2 - 34);
          ctx.stroke();

          ctx.lineWidth = 1.25;
          ctx.beginPath();
          ctx.moveTo(x2, y2);
          ctx.lineTo(x2 + 18, y2 - 26);
          ctx.moveTo(x2, y2);
          ctx.lineTo(x2 - 16, y2 - 22);
          ctx.stroke();
        }
        ctx.restore();
      };

      // 两株冬日落叶枯木稳稳植根于校园草坪两侧（绝不压在石板步道上，含柔和草坪根部阴影）
      for (const tx0 of [136, 1784]) {
        ctx.fillStyle = 'rgba(54, 64, 48, 0.24)';
        ctx.beginPath();
        ctx.ellipse(tx0 + 10, 796, 42, 10, 0, 0, TAU);
        ctx.fill();
      }
      drawBareWinterTree(136, 794, 1);
      drawBareWinterTree(1784, 794, -1);
      // 冬季西斜阳光沿左侧穿过树梢。
      const sunlight=ctx.createRadialGradient(62,196,15,62,196,545);
      sunlight.addColorStop(0,'rgba(255,250,217,.75)');
      sunlight.addColorStop(.35,'rgba(255,222,163,.24)');
      sunlight.addColorStop(1,'rgba(255,218,164,0)');
      ctx.fillStyle=sunlight;ctx.fillRect(0,0,710,785);
    },
  });

  return { sydneyQuadBg };
}

/** 冬日清风中缓缓飘落的零星赭褐色干枯树叶 */
function drawWinterDryLeaves(ctx, t) {
  const rng = createRng(202308);
  ctx.save();
  for (let i = 0; i < 20; i++) {
    const x = ((rng() * 1920 + t * (72 + rng() * 48)) % 1920);
    const y = ((rng() * 940 + t * (45 + rng() * 36)) % 940);
    ctx.save();
    ctx.translate(x, y);
    ctx.rotate(t * 1.9 + i);
    ctx.fillStyle = i % 2 === 0 ? 'rgba(136, 98, 66, 0.72)' : 'rgba(166, 126, 82, 0.65)';
    ctx.beginPath();
    ctx.ellipse(0, 0, 7.5, 3.6, 0, 0, TAU);
    ctx.fill();
    ctx.restore();
  }
  ctx.restore();
}

export function renderAt(ctx, clock, layers, sub) {
  const { localBar, t } = clock;

  // Bar 80–81 (localBar 0..1.05)：复古磁带倒带黑屏与彩蛋剧透引子文案
  if (localBar < 1.05) {
    ctx.fillStyle = '#0a0b0f';
    ctx.fillRect(0, 0, 1920, 1080);

    // 极淡的复古磁带倒带微光横纹（纯氛围质感，0 硬编码文字）
    const rewindPulse = 1 - smoothstep(0.0, 0.85, localBar);
    if (rewindPulse > 0.01) {
      ctx.fillStyle = `rgba(255, 240, 210, ${rewindPulse * 0.06})`;
      for (let i = 0; i < 6; i++) {
        const y = ((i * 185 - t * 620) % 1080 + 1080) % 1080;
        ctx.fillRect(0, y, 1920, 3);
      }
    }

    const introIn = smoothstep(0.08, 0.40, localBar);
    const introOut = smoothstep(0.80, 1.04, localBar);
    const introAlpha = introIn * (1 - introOut);
    drawCenteredCaption(ctx, sub.captions.postCreditsIntro, {
      y: 540,
      size: 36,
      color: '#f5ead6',
      alpha: introAlpha,
      offsetY: lerp(13, 0, easeOutCubic(introIn)) - introOut * 7,
      scale: lerp(0.988, 1.0, easeOutCubic(introIn)),
      underline: easeOutCubic(smoothstep(0.18, 0.52, localBar)) * (1 - introOut),
      underlineWidth: 140,
    });
    return;
  }

  // Bar 81–87：悉尼大学冬日清冽阳光砂岩拱廊画卷
  ctx.drawImage(layers.sydneyQuadBg, 0, 0);
  drawWinterDryLeaves(ctx, t);

  // Bar 81–85 (localBar 1.05..5.05)：身穿长款毛呢大衣与围巾的两人分别从左右步入；
  // 快要碰面瞬间略微抬头粗略瞥了对方一眼，随即立刻继续低头看手机擦肩错过
  if (localBar < 5.15) {
    const passU = (localBar - 1.05) / 4.05;
    const boyX = lerp(-120, 2040, passU);
    const girlX = lerp(2040, -120, passU);

    // 碰面擦肩前约两三步（passU 0.375..0.500）的一瞬抬头轻瞥，随即在擦肩前立刻低回手机
    const boyGlance = smootherstep(0.375, 0.428, passU) * (1 - smootherstep(0.452, 0.495, passU));
    const girlGlance = smootherstep(0.382, 0.434, passU) * (1 - smootherstep(0.458, 0.500, passU));

    drawCharacter(ctx, 'shiwu', {
      x: boyX,
      y: 912,
      scale: 1.05,
      season: 'sydney_winter',
      style: 'watercolor',
      action: 'walk_phone',
      facing: 1,
      prop: 'phone_glow',
      wind: 0.42,
      glance: boyGlance,
      t,
    });

    drawCharacter(ctx, 'latiao', {
      x: girlX,
      y: 924,
      scale: 1.05,
      season: 'sydney_winter',
      style: 'watercolor',
      action: 'walk_phone',
      facing: -1,
      prop: 'phone_glow',
      wind: 0.46,
      glance: girlGlance,
      t,
      phaseOffset: 1.3,
    });

    // 迎面擦肩瞬间：肩膀几乎轻轻擦过，头顶上方闪过一瞬极微弱的金色命运微光星芒（精准呼应蛇口大阶梯的重叠微光）
    const dist = Math.abs(boyX - girlX);
    if (dist < 165) {
      const sparkAlpha = smootherstep(165, 0, dist) * 0.92;
      const mx = (boyX + girlX) * 0.5;
      const my = 524;
      ctx.save();
      const halo = ctx.createRadialGradient(mx, my, 2, mx, my, 64);
      halo.addColorStop(0.0, `rgba(255, 253, 232, ${sparkAlpha})`);
      halo.addColorStop(0.38, `rgba(255, 218, 128, ${sparkAlpha * 0.65})`);
      halo.addColorStop(1.0, 'rgba(255, 198, 96, 0)');
      ctx.fillStyle = halo;
      ctx.beginPath();
      ctx.arc(mx, my, 64, 0, TAU);
      ctx.fill();

      ctx.strokeStyle = `rgba(255, 250, 224, ${sparkAlpha * 0.95})`;
      ctx.lineWidth = 2.2;
      ctx.beginPath();
      ctx.moveTo(mx - 24, my);
      ctx.lineTo(mx + 24, my);
      ctx.moveTo(mx, my - 24);
      ctx.lineTo(mx, my + 24);
      ctx.stroke();

      ctx.strokeStyle = `rgba(255, 222, 138, ${sparkAlpha * 0.52})`;
      ctx.lineWidth = 1.6;
      ctx.beginPath();
      ctx.arc(mx, my, 26 + (1 - sparkAlpha) * 32, 0, TAU);
      ctx.stroke();
      ctx.restore();
    }
  }

  // 右上角极简电影感 2023.08 年月坐标（终极落版前温柔淡出，保持落版画面纯净无干扰）


  // Bar 85–87 (localBar 4.95..7.0)：水彩纸面渐柔，主句柔和上浮落定，随后落款 `—— 十五` 轻柔浮现
  if (localBar >= 4.95) {
    const veilAlpha = smootherstep(4.95, 5.58, localBar);
    ctx.fillStyle = `rgba(247, 240, 228, ${veilAlpha * 0.88})`;
    ctx.fillRect(0, 0, 1920, 1080);

    const quoteU = smoothstep(5.08, 5.82, localBar);
    const quoteEase = easeOutCubic(quoteU);
    drawCenteredCaption(ctx, sub.captions.postCreditsEnding, {
      y: 512,
      size: 42,
      color: '#2b2420',
      alpha: quoteU,
      shadow: false,
      offsetY: lerp(15, 0, quoteEase),
      scale: lerp(0.986, 1.0, quoteEase),
    });

    const sigU = smoothstep(5.62, 6.32, localBar);
    if (sigU > 0.01) {
      const sigEase = easeOutCubic(sigU);
      ctx.save();
      ctx.globalAlpha = sigU * 0.92;
      ctx.font = `400 28px ${FONTS.serifSC}`;
      ctx.fillStyle = '#3b322c';
      ctx.textAlign = 'right';
      ctx.textBaseline = 'middle';
      ctx.fillText(getSignatureText(), 1316 + lerp(12, 0, sigEase), 600 + lerp(10, 0, sigEase));
      ctx.restore();
    }
  }
}
