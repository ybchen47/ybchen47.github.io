// 日落侧逆光特写。以唇部为转动支点，发梢、衣领和袖口随肩部呼吸。
import {lerp} from '../beat/timeline.js';

function highlight(ctx,path,color,width){
  ctx.strokeStyle=color;
  ctx.lineWidth=width;
  ctx.stroke(new Path2D(path));
}
function hair(ctx,boy,t){
  const sweep=17*Math.sin(t*2.8)+7*Math.sin(t*5.2);
  const locks=new Path2D(boy?
    'M-155 35 Q-163 14 -190 4 L-179 0 Q-210 -13 -206 -56 L-210 -42 Q-229 -100 -181 -143 L-201 -139 Q-192 -172 -141 -182 Q-161 -192 -172 -182 Q-165 -201 -122 -195 Q-109 -211 -75 -205 L-87 -196 Q-28 -202 -12 -149 Q-1 -124 -12 -85 Q-24 -101 -40 -112 Q-33 -92 -42 -81 Q-65 -123 -88 -119 Q-82 -98 -95 -85 L-103 -105 Q-128 -81 -118 -51 Q-132 -70 -134 -74 Q-149 -66 -154 -35 Q-138 4 -155 35Z':
    'M-21 -66 Q-21 -20 -90 35 C-135 94 -48 106 -101 212 Q-131 272 -87 337 Q-153 331 -186 289 Q-180 327 -127 358 C-310 344 -338 240 -270 127 Q-339 193 -283 302 C-358 241 -297 128 -247 66 C-198 -4 -288 -125 -156 -171 C-59 -201 1 -136 -21 -66Z');
  const gradient=ctx.createLinearGradient(-230,-85,-35,120);
  gradient.addColorStop(0,boy?'#1e1426':'#40202d');gradient.addColorStop(.5,boy?'#2b1929':'#311723');
  gradient.addColorStop(1,boy?'#4b2533':'#652830');
  ctx.fillStyle=gradient;ctx.strokeStyle='#ffb567';ctx.lineWidth=2.6;ctx.fill(locks);ctx.stroke(locks);
  if(boy){
    highlight(ctx,'M-29 -166 Q-93 -208 -151 -163 M-91 -160 Q-148 -169 -188 -110 M-76 -141 Q-53 -142 -51 -121 M-144 -139 Q-187 -112 -181 -64','#a9533e99',3);
    highlight(ctx,'M-94 -195 Q-47 -212 -25 -167 M-152 -176 Q-217 -152 -211 -97 M-31 -158 Q-2 -130 -8 -92','#ffe2a2',1.8);
  }else{
    for(let n=0;n<6;n++){
      ctx.save();ctx.translate(-n*4,-n*2);ctx.beginPath();
      ctx.moveTo(-46,-117);ctx.bezierCurveTo(-174,-120,-127,31,-186,95);
      ctx.bezierCurveTo(-241+sweep,176,-291-sweep,244,-183+n*5,304);
      ctx.lineWidth=n%2?1.5:3;ctx.strokeStyle=n%3?'#f69d5855':'#ffbd7385';ctx.stroke();ctx.restore();
    }
    ctx.beginPath();ctx.moveTo(-156,-166);ctx.bezierCurveTo(-292,-139,-207,-7,-289,88);
    ctx.bezierCurveTo(-331,153,-367+sweep,224,-331+sweep,261);
    ctx.strokeStyle='#ffc587';ctx.lineWidth=2;ctx.stroke();
    highlight(ctx,'M-24 -98 C-29 -48 -39 -13 -69 14 C-134 84 -59 119 -90 175 M-177 -146 Q-222 -119 -222 -53','#f2965c',2);
  }
}

export function sunsetProfiles(ctx,approach,t){
  const gap=48*(1-approach);
  const zoom=1.03+.075*approach;
  ctx.save();ctx.translate(960,491);ctx.scale(zoom,zoom);
  ctx.lineCap='round';ctx.lineJoin='round';
  for(const dir of [1,-1]){
    const boy=dir===1;
    ctx.save();ctx.translate(-dir*gap,-dir*(1-approach)*19);ctx.scale(dir,1);
    ctx.rotate(boy?-.095*(1-approach):.08*(1-approach));
    const form=new Path2D(boy?
      'M-343 646 C-344 440 -360 190 -216 128 C-146 91 -139 48 -169 4 C-210 -58 -194 -169 -121 -183 C-78 -205 -30 -174 -21 -132 C-5 -121 -13 -87 -19 -74 C-19 -59 -9 -46 -2 -36 Q2 -30 -10 -26 Q-17 -20 -6 -13 Q-2 -9 -4 -5 L0 0 Q-1 5 -8 9 C-12 16 -4 28 -14 35 C-30 46 -52 36 -69 35 C-85 81 -55 100 -36 157 C-14 216 -37 315 -17 643 Z':
      'M-263 640 C-267 369 -298 232 -212 153 Q-145 89 -175 -29 C-215 -93 -171 -169 -96 -164 C-34 -162 -13 -113 -18 -79 C-22 -56 -13 -45 -6 -31 Q0 -24 -10 -19 Q-14 -15 -6 -10 Q-3 -8 -5 -5 L1 0 Q1 5 -7 9 C-11 14 -3 25 -13 33 C-26 43 -47 39 -67 35 C-75 94 -60 108 -20 163 C20 218 -35 247 -20 316 Q-11 391 -3 640 Z');
    const grad=ctx.createLinearGradient(-300,124,8,124);
    grad.addColorStop(0,boy?'#321f36':'#4c2635');grad.addColorStop(.72,boy?'#251727':'#311726');grad.addColorStop(.94,'#603032');grad.addColorStop(1,'#ac5136');
    ctx.fillStyle=grad;ctx.strokeStyle='#ffe3a7';ctx.lineWidth=2.1;ctx.fill(form);ctx.stroke(form);
    if(boy){
      highlight(ctx,'M-209 124 L-166 73 Q-98 80 -52 142 L-76 189 L-130 137 L-178 148 Z M-75 184 Q-46 297 -65 595','#b65f46',3);
      highlight(ctx,'M-160 90 Q-104 105 -70 151 M-62 202 L-60 273','#e79856',2);
    }else{
      highlight(ctx,'M-77 97 Q-68 137 -23 156 M-91 120 Q-67 149 -44 141','#f8ba80',2.7);
    }
    hair(ctx,boy,t);
    // 睫毛弧线随两人靠近微微低垂。
    ctx.save();ctx.translate(-37,-48);ctx.rotate(lerp(-.14,.18,approach));
    highlight(ctx,'M-13 -2 Q-5 5 8 0 M-9 0 L-15 -5','#e49059',2.5);ctx.restore();
    if(boy){
      highlight(ctx,'M-146 -53 L-60 -64 L-14 -61 L-12 -53 M-60 -63 Q-57 -37 -47 -36 L-25 -36 Q-16 -37 -15 -60','#fbd5a2',3.8);
      highlight(ctx,'M-34 -57 L-43 -43','#ffefcb',2);
    }
    ctx.restore();
  }
  // 两边的手腕锚定在同一个位置；袖口和小臂逐渐收窄，手指交叠而非圆形端点。
  const y=331-44*approach+3*Math.sin(t*2);
  for(const dir of [1,-1]){
    const boy=dir===1;
    ctx.save();ctx.scale(dir,1);
    const x=-(boy?213:184)-gap;
    const sleeve=new Path2D();
    sleeve.moveTo(x-55,184);sleeve.bezierCurveTo(x-73,244,x-75,y+61,x-28,y+69);
    sleeve.bezierCurveTo(x+48,y+88,-65,y+35,-12,y+21);
    sleeve.lineTo(-21,y-15);
    sleeve.bezierCurveTo(-91,y+1,x+56,y+13,x+48,y+3);
    sleeve.bezierCurveTo(x+30,y-11,x+58,206,x+28,172);
    sleeve.quadraticCurveTo(x-23,126,x-55,184);
    const cloth=ctx.createLinearGradient(x,172,x,y+84);
    cloth.addColorStop(0,boy?'#352136':'#45242e');cloth.addColorStop(1,boy?'#25152a':'#311927');
    ctx.fillStyle=cloth;ctx.fill(sleeve);ctx.strokeStyle='#cc7847';ctx.lineWidth=2;ctx.stroke(sleeve);
    ctx.beginPath();ctx.moveTo(x-60,247);ctx.quadraticCurveTo(x-25,269,x+40,248);ctx.stroke();
    ctx.fillStyle=boy?'#402130':'#602d2f';ctx.strokeStyle='#ffc180';ctx.lineWidth=2;
    ctx.translate(0,y);
    const palm=new Path2D(boy?'M-34 -13 Q-18 -22 -2 -18 L25 -8 Q35 -2 24 14 L-7 26 Q-19 26 -31 19':'M-32 -16 Q-21 -11 -14 -21 Q-4 -30 12 -25 L31 -16 Q39 -10 25 -6 L11 -7 Q26 9 11 16 L-13 23 L-36 18');
    ctx.fill(palm);ctx.stroke(palm);
    if(!boy)highlight(ctx,'M-2 -4 Q5 4 10 12 M-11 1 L-1 13','#e9945a',2);
    ctx.restore();
  }
  ctx.restore();
}
