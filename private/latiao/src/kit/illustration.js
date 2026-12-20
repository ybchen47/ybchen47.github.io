/** 静景画笔。所有斑驳、枝叶、木纹都以固定种子烘焙，避免运动中颗粒跳变。 */
import {createRng, TAU} from '../beat/timeline.js';

export function wash(g,x,y,w,h,colour,strength=1){
  g.save(); g.translate(x,y);g.scale(w,h);g.globalAlpha*=strength;
  const tint=g.createRadialGradient(0,0,0,0,0,1);
  tint.addColorStop(0,colour);tint.addColorStop(1,'transparent');
  g.fillStyle=tint;g.fillRect(-1,-1,2,2);g.restore();
}
function oval(g,x,y,a,b,angle=0){
  g.beginPath();g.ellipse(x,y,a,b,angle,0,TAU);g.fill();
}

// 云的外轮廓来自不等宽的重叠云峰。云底由纵向含水量衰减，云缘用细碎干笔擦亮。
export function paintCloud(g,x,y,scale,opt={}){
  const rand=createRng(Math.round(x*547+y*31+scale*91));
  const {topColor=opt.top || '#fffef5',midColor=opt.mid || '#f6f8fc',
    shadowColor=opt.shadow || '#afc9e0',rimColor=topColor,alpha=.92}=opt;
  g.save();g.translate(x,y);g.scale(scale*(.92+rand()*.36),scale*(.72+rand()*.53));
  const strength=g.globalAlpha*alpha;
  const peaks=Array.from({length:10},(_,i)=>[i*40-185+rand()*28,25+rand()*56,25+rand()*45]);
  peaks.push([rand()*140-70,113+rand()*38,56+rand()*26]);
  const height=(x)=>Math.max(0,...peaks.map(([cx,h,r])=>h*Math.sqrt(Math.max(0,1-((x-cx)/r)**2))));
  const body=g.createLinearGradient(0,-123,0,48);
  body.addColorStop(0,topColor);body.addColorStop(.52,midColor);body.addColorStop(1,shadowColor);
  for(let pass=0;pass<3;pass++){
    g.globalAlpha=strength*[.27,.84,.36][pass];
    g.fillStyle=body;g.beginPath();
    for(let i=-236;i<=236;i+=2){
      const h=height(i)*Math.min(1,(236-Math.abs(i))/72);
      g.lineTo(i,18-h+pass*4+Math.sin(i*.16)*3+rand()*3);
    }
    for(let i=236;i>=-236;i-=3)g.lineTo(i,17+(25+Math.sin(i*.04)*5)*(1-(i/236)**2)+rand()*2);
    g.fill();
  }
  for(let i=0;i<90;i++){
    const u=rand()*440-220;
    const h=height(u)*Math.min(1,(236-Math.abs(u))/72);
    const v=rand();
    g.globalAlpha=strength*(.08+.25*rand());g.fillStyle=v>.4?rimColor:shadowColor;
    oval(g,u,19-v*h,6+rand()*Math.min(27,h*.35),3+rand()*Math.min(12,h*.12),-.11);
  }
  for(let i=0;i<64;i++){
    const px=(rand()-.5)*615,py=rand()*51+5;
    g.globalAlpha=strength*rand()*.37;g.fillStyle=i%3?midColor:shadowColor;
    oval(g,px,py,10+rand()*78,1+rand()*4,-.025);
  }
  g.restore();
}

export function leaves(g,x,y,r,colors,seed,flatten=.75){
  const rand=createRng(seed);
  g.save(); g.translate(x,y);g.scale(1,flatten);
  for(let k=0;k<23;k++){
    const a=rand()*TAU,d=Math.sqrt(rand())*.82*r;
    const u=d*Math.cos(a),v=d*Math.sin(a);
    const b=r*(.17+rand()*.22);
    const c=Math.max(0,Math.min(colors.length-1,Math.floor((.53-v/r*.46-u/r*.15)*colors.length)));
    g.fillStyle=colors[c];g.globalAlpha=.71;
    oval(g,u,v,b,b*.84);
    for(let j=0;j<36;j++){
      const angle=TAU*rand(),rad=rand()*b*1.26;
      g.globalAlpha=.36+rand()*.55;
      g.fillStyle=colors[Math.min(colors.length-1,c+(rand()>.74?1:0))];
      oval(g,u+rad*Math.cos(angle),v+rad*Math.sin(angle),r*(.025+.082*rand()),r*(.016+.043*rand()),angle);
    }
  }
  g.restore();
}

export function wood(g,x,y,w,h,seed=162){
  const rand=createRng(seed);
  g.save();g.beginPath();g.rect(x,y,w,h);g.clip();
  for(let i=0;i<h*1.7;i++){
    const px=x+rand()*w,py=y+rand()*h,r=rand()*260+32;
    g.strokeStyle=i%3?'#cf8a59':'#32161c';g.globalAlpha=.018+rand()*.095;
    g.lineWidth=rand()*1.8+.4;g.beginPath();g.moveTo(px-r,py);
    g.bezierCurveTo(px,py-1-rand()*6,px,py+rand()*5,px+r,py-1);g.stroke();
  }
  g.restore();
}

export function townLights(g,x,y,w,h,seed=90){
  const rand=createRng(seed);
  g.save();g.translate(x,y);g.beginPath();g.rect(0,0,w,h);g.clip();
  for(let i=0;i<86;i++){
    g.fillStyle=i%3?'#ffd698':'#b5d6fa';g.globalAlpha=.13+rand()*.64;oval(g,rand()*w,rand()*h,rand()*1.5+.3,1);
  }
  for(let k=0;k<3;k++){
    for(let u=-8;u<w;){
      const width=18+rand()*63,top=h*(.38+k*.18+rand()*.25);
      g.globalAlpha=.9;g.fillStyle=['#4a536d','#303954','#1b2137'][k];g.fillRect(u,top,width,h);
      if(rand()>.5)g.fillRect(u+3,top-10,12,11);
      for(let row=top+8;row<h;row+=11) for(let col=u+5;col<u+width-6;col+=9){
        if(rand()<.6)continue;
        g.fillStyle=rand()>.24?'#ffd79d':'#bddbee';g.globalAlpha=.32+rand()*.44;
        g.fillRect(col,row,4,5);
      }
      u+=width+1;
    }
  }
  for(let i=0;i<50;i++) wash(g,rand()*w,h*(.61+rand()*.39),12,11,'#ffb963',.28);
  g.restore();
}

export function springMeadow(g){
  const rand=createRng(3177);
  const colors=['#39695a','#508361','#669c5e','#94b967','#c3d979'];
  for(let i=0;i<64;i++){
    const x=rand()*1920, y=640+Math.sin(x*.008)*10;
    leaves(g,x,y,16+rand()*38,colors,814+i);
  }
  for(const x of [95,1845]){
    g.strokeStyle='#625f45';g.lineWidth=12;g.beginPath();g.moveTo(x,705);
    g.quadraticCurveTo(x-10,632,x+12,542);g.stroke();
    for(const s of [-1,1]){
      g.lineWidth=6;g.beginPath();g.moveTo(x,636);g.lineTo(x+s*65,564);g.stroke();
      leaves(g,x+s*63,534,79,colors,x+s,.81);
    }
    leaves(g,x,478,95,colors,x,.84);
    wash(g,x+18,704,150,16,'#305d49',.5);
  }
  for(let i=0;i<3700;i++){
    const x=rand()*1920,u=rand(),y=773+u*320;
    g.fillStyle=['#498644','#c9e885','#f5dc72','#387d53'][i%4];
    g.globalAlpha=.1+rand()*.27;
    oval(g,x,y,rand()*15+1,1+u*1.8,-.13);
  }
  g.globalAlpha=1;
  for(let i=0;i<680;i++){
    const x=rand()*1920;const u=Math.abs(x-960)/960;
    const y=1094-rand()*(40+u**3*90);
    const size=.4+rand()*(.38+u*.79);
    g.strokeStyle=colors[i%4];g.lineWidth=1.6*size;
    g.beginPath();g.moveTo(x,y+63*size);g.quadraticCurveTo(x-15*size,y+20*size,x,y);g.stroke();
    if(i%4)continue;
    g.save();g.translate(x,y);g.scale(size,size*.84);g.fillStyle=['#fffbee','#ffcf65','#f6b6aa'][i%3];
    for(let j=0;j<7;j++){g.rotate(TAU/7);oval(g,0,-5,2.1,5);}
    g.fillStyle='#d88a26';oval(g,0,0,3,3);g.restore();
  }
  wash(g,330,240,820,710,'#fffbc8',.23);
}
