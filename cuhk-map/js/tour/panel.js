import { routes, stops } from './routes.js';

const paths = {
  play:'M7 4v16l13-8z', close:'M5 5l14 14M5 19L19 5',
  share:'M12 15V2m-5 5 5-5 5 5M6 10H4v11h16V10h-2',
  campus:'M2 19l6-12 5 9 3-6 6 9zM17 3a2 2 0 1 0 .01 0',
  colleges:'M2 9l10-5 10 5zM6 12v6m6-6v6m6-6v6M3 21h18',
  landmarks:'M19 10c0 5-7 11-7 11S5 15 5 10a7 7 0 1 1 14 0M15 10a3 3 0 1 1-6 0 3 3 0 0 1 6 0',
  freshmen:'M2 9l10-5 10 5-10 5zM6 11v6q6 5 12 0v-6m4-2v8',
};
const icon = id => '<svg width="20" height="20" viewBox="0 0 24 24" fill="'+(id==='play'?'currentColor':'none')+'" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="'+paths[id]+'"/></svg>';
function button(id,name) {
  return '<button type="button" data-do="'+id+'" title="'+name+'" aria-label="'+name+'">'+icon(id)+'</button>';
}

export function createPanel(actions) {
  const menu = document.createElement('dialog');
  menu.className = 'tour-menu';
  menu.setAttribute('aria-label','校園導覽');
  menu.innerHTML = '<header><h2>校園導覽</h2>'+button('close','關閉')+'</header>'+
    Object.entries(routes).map(([key,r])=>'<button class="tour-choice" data-route="'+key+'">'+icon(key)+
      '<span><strong>'+r.name+'</strong><small>'+r.subtitle+'</small></span><b>'+r.ids.length+' 站</b></button>').join('')+
    '<div class="tour-origin"><label for="tour-stop">起點</label><select id="tour-stop"></select>'+
    button('share','複製導覽連結')+'</div><output role="status" hidden></output><button class="tour-start">'+icon('play')+'開始導覽</button>';
  const dock = document.createElement('section');
  dock.hidden = true;
  dock.tabIndex = -1;
  dock.className='tour-dock';
  dock.innerHTML='<div class="tour-caption" aria-live="polite" aria-atomic="true"><h2></h2><small lang="en"></small></div>'+
    '<button data-do="exit">'+icon('close')+'退出</button>';
  document.body.append(menu,dock);
  const select=menu.querySelector('select'), choices=menu.querySelectorAll('.tour-choice');
  const exit=dock.querySelector('[data-do=exit]');
  installLens(exit);
  const status=menu.querySelector('output');
  const caption=dock.querySelector('.tour-caption');
  const title=caption.querySelector('h2'), subtitle=caption.querySelector('small');
  let selected, last, fade;
  menu.querySelector('[data-do=share]').onclick=async()=>{
    const url=new URL(location.href);
    url.search=url.hash='';
    url.searchParams.set('tour',selected);
    url.searchParams.set('stop',select.value);
    try {
      await navigator.clipboard.writeText(url.href);
      status.textContent='已複製導覽連結';
      status.hidden=false;
    } catch { window.prompt('複製導覽連結',url.href); }
  };
  select.onchange=()=>{status.hidden=true;};
  function choose(id,stop) {
    selected = id;
    status.hidden=true;
    choices.forEach(b=>b.setAttribute('aria-pressed',String(b.dataset.route===id)));
    select.replaceChildren(...routes[id].ids.map((k,i)=>new Option((i+1)+'　'+stops[k].zh,k)));
    if (routes[id].ids.includes(stop)) select.value=stop;
  }
  choices.forEach(b=>b.onclick=()=>choose(b.dataset.route));
  menu.querySelector('[data-do=close]').onclick=()=>menu.close();
  menu.querySelector('.tour-start').onclick=()=>{
    menu.close();
    actions.start(selected,select.selectedIndex);
  };
  exit.onclick=()=>actions.exit();
  function cancelFade(){
    if (!fade) return;
    fade.onfinish=null;
    fade.cancel();
    fade=null;
  }
  function paint(i,reduced){
    if (i===last && !(reduced && fade)) return;
    const first=last==null;
    last=i;
    // Resume from the visible opacity if another skip interrupts a transition.
    const opacity=fade ? Number(getComputedStyle(caption).opacity) : 1;
    cancelFade();
    const animate=!reduced && typeof caption.animate==='function';
    function reveal(){
      cancelFade();
      if (i===null) {
        clearCaption();
        return;
      }
      const stop=stops[routes[selected].ids[i]];
      title.textContent=stop.zh;
      subtitle.textContent=stop.en;
      title.setAttribute('aria-description',stop.description);
      if (!animate) return;
      fade=caption.animate({opacity:[0,1]},{duration:480,easing:'ease-out'});
      fade.onfinish=cancelFade;
    }
    if (first || !animate || opacity===0) return reveal();
    fade=caption.animate({opacity:[opacity,0]},{duration:280*opacity,easing:'ease-in',fill:'forwards'});
    fade.onfinish=reveal;
  }
  function clearCaption(){
    title.textContent=subtitle.textContent='';
    title.removeAttribute('aria-description');
  }
  return {
    open(id,stop) {
      choose(Object.hasOwn(routes,id)?id:'campus',stop);
      menu.showModal();
    },
    enter() {
      last=null;
      document.body.classList.add('touring');
      dock.hidden=false;
      dock.focus({preventScroll:true});
    },
    paint,
    leave(takeOver) {
      cancelFade();
      document.body.classList.remove('touring');
      dock.hidden=true;
      clearCaption();
      if (!takeOver) document.getElementById('drawer-launcher').focus({preventScroll:true});
    },
    get offset(){ return -Math.min(48,innerHeight*.06); },
  };
}

// Local refraction map. Only the perimeter bends light.
function installLens(button) {
  if(!CSS.supports('backdrop-filter','url("#exit-lens")'))return;
  const svg=document.createElementNS('http://www.w3.org/2000/svg','svg');
  svg.setAttribute('width',0); svg.setAttribute('height',0);
  svg.setAttribute('aria-hidden','true');
  svg.style.position='absolute';
  button.parentElement.append(svg);
  const canvas=document.createElement('canvas');
  const ctx=canvas.getContext('2d');
  if (!ctx) return;
  new ResizeObserver(()=>{
    const w=button.offsetWidth,h=button.offsetHeight;
    if(!w || !h || (canvas.width===w && canvas.height===h))return;
    canvas.width=w;canvas.height=h;
    const frame=ctx.createImageData(w,h);
    const r=h/2;
    for(let y=0,i=0;y<h;y++) for(let x=0;x<w;x++){
      const a=x+.5-Math.max(r,Math.min(w-r,x+.5)),b=y+.5-r;
      const length=Math.hypot(a,b)||1;
      const t=Math.min(1,Math.max(0,(r-length)/10));
      const bend= -((1-t)**2);
      frame.data[i++]=127.5*(1+bend*a/length);
      frame.data[i++]=127.5*(1+bend*b/length);
      frame.data[i++]=128; frame.data[i++]=255;
    }
    ctx.putImageData(frame,0,0);
    svg.innerHTML='<defs><filter id="exit-lens" x="0" y="0" width="100%" height="100%" color-interpolation-filters="sRGB">'+
      '<feImage href="'+canvas.toDataURL()+'" width="100%" height="100%" preserveAspectRatio="none" result="map"/>'+
      '<feDisplacementMap in="SourceGraphic" in2="map" scale="28" xChannelSelector="R" yChannelSelector="G"/></filter></defs>';
    button.classList.add('lens');
  }).observe(button);
}
