import {smoothstep, smootherstep, TAU, createRng} from '../beat/timeline.js';
import {bake2DLayer} from '../kit/cache.js';

// 只有这三次跨幕要同时画两个镜头。新场景从视窗中展开，前景之间用实边遮罩分隔。
const windows = {
  0: {span:.33, kind:'train'},
  6: {span:.28, kind:'garden'},
  15:{span:.21, kind:'bus'}
};
export function aperture(clock){
  const spec=windows[clock.sceneIndex];
  if(!spec || clock.spanBars-clock.localBar>=spec.span) return null;
  return {...spec,u:smootherstep(0,spec.span,clock.localBar-clock.spanBars+spec.span)};
}

export function reveal(g,next,{kind,u}){
  g.save();
  if(kind==='bus'){
    const x=2000-u*2100;
    g.save();g.beginPath();g.rect(x,0,2200,1080);g.clip();
    g.drawImage(next,0,0);g.restore();
    const bar=g.createLinearGradient(x-80,0,x+88,0);
    for(const [p,c] of [[0,'#192d4600'],[.25,'#192d46'],[.47,'#293f56'],[.53,'#acbbc3'],[.6,'#31455b'],[1,'#243b5300']])bar.addColorStop(p,c);
    g.fillStyle=bar;g.fillRect(x-80,0,168,1080);
  }else{
    const garden=kind==='garden';
    const radius=1130*u;
    g.beginPath();
    if(garden)g.arc(960,546,radius,0,TAU);
    else{
      const w=1476+520*u*u,h=712+505*u*u;
      g.roundRect(960-w/2,500+40*u-h/2,w,h,68);
    }
    g.save();g.clip();
    const z=1+.1*(1-u);
    g.translate(960,540);g.scale(z,z);g.translate(-960,-540);
    // 在无人物的车窗风景内由晴空过渡到车站，窗外的书桌不参与混合。
    if(!garden)g.globalAlpha=smoothstep(0,.42,u);
    g.drawImage(next,0,0);g.restore();
    g.globalAlpha=Math.sin(u*Math.PI)*.84;
    g.strokeStyle=garden?'#f1e2bd':'#fff8e8';g.lineWidth=garden?5:13;g.stroke();
    if(garden){
      const ring=g.createRadialGradient(960,546,Math.max(0,radius-76),960,546,radius+70);
      ring.addColorStop(0,'#fff6d900');ring.addColorStop(.54,'#fff6d9ac');ring.addColorStop(1,'#fff6d900');
      g.fillStyle=ring;g.fillRect(0,0,1920,1080);
    }
  }
  g.restore();
}

// 以小节为单位。先将旧画面隐入环境色，再从同一种色调显出新场景。
// 场景内的几处切换也走同一节拍函数，无须缓存前一帧。
const veils=[
  [8,.12,.14,'#182338','pass'], [11,.09,.18,'#0b142b','still'],
  [15,.15,.14,'#17213d','still'], [19,.16,.13,'#ffd69f','sun'],
  [23,.18,.18,'#f0ecda','mist'],[31,.24,.20,'#e5ece8','mist'],
  [32.1,.09,.09,'#fff5dc','pass'], [36,.12,.15,'#d09b84','pass'],
  [38,.13,.12,'#462538','still'],[41,.12,.14,'#ffe1a0','sun'],
  [43.2,.14,.19,'#fff0cc','sun'],[45,.13,.14,'#fff7de','mist'],
  [47,.1,.10,'#d6e8e6','pass'],[50,.24,.2,'#ffb968','sun'],
  [56,.17,.21,'#f4ead8','mist'],[59,.17,.21,'#171e2e','still'],[64,.19,.16,'#ffebc6','sun'],
];
export function veil(g,bar){
  for (const [cut,before,after,color,kind] of veils){
    const d=bar-cut;
    if(d<=-before || d>=after)continue;
    const f=Math.abs(d)/(d<0?before:after);
    g.save();
    // 明亮场景保留窗后景物，即使恰好在切点暂停也能看清地标。
    if(kind!=='still')g.globalAlpha=kind==='pass'?.26:([31,45,56,64].includes(cut)?.32:.61);
    if(kind==='still') {
      g.globalAlpha=(cut===59?1:.75)*(1-smoothstep(0,1,f));
      g.fillStyle=color;
    } else {
      const grad=kind==='sun'?g.createRadialGradient(980,470,0,980,470,1250):
        kind==='mist'?g.createLinearGradient(320,1080,1360,0):g.createLinearGradient(-150,0,2070,250);
      for(let i=0;i<=12;i++){
        const a=i/12;
        const delay=kind!=='sun' && d>0?1-a:a;
        const k=smoothstep(.06,.94,(1-f)*1.54-delay*.58);
        grad.addColorStop(a,color+Math.round(255*k).toString(16).padStart(2,'0'));
      }
      g.fillStyle=grad;
    }
    g.fillRect(0,0,1920,1080);g.restore();return;
  }
}

// 低反差棉纸，颗粒固定在放映画面坐标，镜头运动时不闪烁。
export function makePaper(){
  return bake2DLayer(1920,1080,g=>{
    const rng=createRng(201711);
    const pixels=g.createImageData(1920,1080),p=pixels.data;
    for(let j=0;j<p.length;j+=4){
      const k=rng()+rng()-1;
      p[j]=k>0?255:41;p[j+1]=k>0?249:33;p[j+2]=k>0?217:47;
      p[j+3]=Math.round(Math.abs(k)*12);
    }
    g.putImageData(pixels,0,0);
    for(let i=0;i<7600;i++){
      const x=rng()*1920,y=rng()*1080;
      g.strokeStyle=i%3?'#ffebc00d':'#4019230b';
      g.beginPath();g.moveTo(x,y);g.lineTo(x+3+rng()*12,y+6*rng()-3);g.stroke();
    }
    const edge=g.createRadialGradient(960,520,420,960,520,1160);
    edge.addColorStop(0,'#34143100');edge.addColorStop(.69,'#34143109');edge.addColorStop(1,'#25152a32');
    g.fillStyle=edge;g.fillRect(0,0,1920,1080);
  });
}
