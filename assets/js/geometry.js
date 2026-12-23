(() => {
  // A log-symplectic structure on T². Its zero set consists of two
  // disjoint (2,3) curves: u = 2t, v = 3t or 3t + π/2.
  const figure = document.querySelector('.poisson');
  if (!figure) return;
  const {sin, cos, atan2, PI} = Math;
  const turn = 2 * PI, R = 135, r = 55;
  const tilt = 0.68, eye = Math.sqrt(1 - tilt * tilt);

  // Orthographic projection. With tilt² > r/R the two silhouette
  // curves do not fold, so the normal determines front/back visibility.
  function sample(u, v) {
    const radius = R + r * cos(v);
    const x = radius * cos(u), y = -radius * sin(u) * tilt - r * sin(v) * eye;
    return {
      xy: x.toFixed(2) + ',' + y.toFixed(2),
      facing: tilt * sin(v) - eye * sin(u) * cos(v)
    };
  }

  function trace(steps, curve) {
    const parts = ['', ''];
    let last;
    for (let i = 0; i <= steps; i++) {
      const p = curve(turn * i / steps);
      const side = p.facing >= 0 ? 1 : 0;
      if (!last) parts[side] += 'M' + p.xy;
      else {
        if (side !== last.side) {
          const fraction = last.facing / (last.facing - p.facing);
          const edge = curve(turn * (i - 1 + fraction) / steps).xy;
          parts[last.side] += 'L' + edge;
          parts[side] += 'M' + edge;
        }
        parts[side] += 'L' + p.xy;
      }
      last = {side, facing:p.facing};
    }
    return parts;
  }

  const diagram = figure.querySelector('.model-frame > svg');
  const path = (id, d) => diagram.querySelector('#'+id).setAttribute('d', d);
  let outline = '', grid = '';
  for (const offset of [0, PI]) {
    for (let i = 0; i < 360; i++) {
      const u = i * turn / 360;
      const v = atan2(eye * sin(u), tilt) + offset;
      outline += (i ? 'L' : 'M') + sample(u,v).xy;
    }
    outline += 'Z';
  }
  for (let i = 0; i < 84; i++) grid += trace(90, v => sample(turn * i / 84, v))[1];
  for (let i = 0; i < 32; i++) grid += trace(180, u => sample(u, turn * i / 32))[1];
  path('surface', outline);
  path('net', grid);

  // Rotate the viewing azimuth. The unmarked torus is rotationally symmetric.
  function drawTorus(degrees) {
    const angle = degrees * PI / 180;
    for (const [i, offset] of [0, PI/2].entries()) {
      const [back, front] = trace(500, t => sample(2*t + angle, 3*t + offset));
      path('back-' + i, back);
      path('front-' + i, front);
    }
  }
  const dialog = document.querySelector('#geometry');
  const stage = dialog.querySelector('.stage');
  const frame = figure.querySelector('.model-frame');
  const expand = figure.querySelector('.enlarge');
  const buttons = dialog.querySelectorAll('[data-model]');
  const reduced = matchMedia('(prefers-reduced-motion: reduce)');
  const angles = {torus:75, sphere:30, leaves:45};
  let model = 'torus';

  // Additional models have a variable viewing elevation.
  const alternate = document.createElementNS('http://www.w3.org/2000/svg','svg');
  alternate.setAttribute('viewBox','-210 -176 420 352');
  alternate.setAttribute('role','slider');
  alternate.setAttribute('tabindex','0');
  alternate.setAttribute('aria-valuemin','0');
  alternate.setAttribute('aria-valuemax','360');

  function sphere(angle) {
    const a = .48*sin(angle), b = Math.sqrt(1-a*a);
    function point(u,v) {
      const y = cos(v)*sin(u);
      return {
        xy: (155*cos(v)*cos(u)).toFixed(2)+','+(-155*(a*y+b*sin(v))).toFixed(2),
        facing:a*sin(v)-b*y
      };
    }
    let grid = '';
    for (let i=0;i<24;i++) grid += trace(120,v=>point(i*PI/24,v))[1];
    for (let j=-11;j<=11;j++) if (j) grid += trace(120,u=>point(u,j*PI/24))[1];
    const [back,front] = trace(180,u=>point(u,0));
    return `<g transform="rotate(-23)">
      <circle r="155" fill="currentColor" fill-opacity=".035"/>
      <path d="${grid}" opacity=".53" stroke-width=".9"/>
      <path class="gold hidden-curves" d="${back}"/>
      <path class="gold zero-set" d="${front}"/>
    </g>`;
  }

  function leaves(angle) {
    // Project three equal patches of z = x² + y² + c, from bottom to top.
    const tilt = .245+.11*sin(angle), vertical = Math.sqrt(1-tilt*tilt);
    let grid = '', rim = '';
    for (let i=1;i<=9;i++) {
      const r = i/9;
      const ellipse = `M${-140*r},${-50*r*r*vertical}a${140*r},${140*r*tilt} 0 1,0 ${280*r},0a${140*r},${140*r*tilt} 0 1,0 ${-280*r},0Z`;
      if (i===9) rim=ellipse;
      else grid+=ellipse;
    }
    for (let i=0;i<22;i++) {
      const x=140*cos(i*PI/22), y=140*tilt*sin(i*PI/22), h=50*vertical;
      grid+=`M${-x},${y-h}Q0,${h} ${x},${-y-h}`;
    }
    return `<g transform="rotate(-10) translate(0 26)">`+
      [1,0,-1].map(level=>`<g transform="translate(0 ${level*84*vertical})" class="${level?'':'gold'}">
        <path d="${rim}" fill="currentColor" fill-opacity=".06" stroke-width="2"/>
        <path d="${grid}" opacity="${level ? .55 : .84}" stroke-width="1"/>
      </g>`).join('')+'</g>';
  }

  function rotate(degrees) {
    angles[model] = degrees;
    const view = model==='torus' ? diagram : alternate;
    view.setAttribute('aria-valuenow',Math.round(degrees));
    view.setAttribute('aria-valuetext',Math.round(degrees)+' degrees');
    if (model==='torus') drawTorus(degrees);
    else view.innerHTML = (model==='sphere'?sphere:leaves)(degrees*PI/180);
  }
  let drag, animation;
  function stop() {
    cancelAnimationFrame(animation);
    animation = null;
  }
  function autoRotate(event) {
    if (event.pointerType !== 'mouse' || reduced.matches || dialog.open || drag || animation) return;
    let last = performance.now();
    function tick(now) {
      if (now-last >= 32) {
        rotate((angles.torus+Math.min(80,now-last)*.009)%360);
        last = now;
      }
      animation = requestAnimationFrame(tick);
    }
    animation = requestAnimationFrame(tick);
  }
  diagram.addEventListener('pointerenter',autoRotate);
  diagram.addEventListener('pointerleave',stop);
  reduced.addEventListener('change',stop);
  window.addEventListener('blur',stop);

  function showModel(name) {
    drag = null;
    model = name;
    for (const button of buttons) {
      const selected = button.dataset.model===name;
      button.setAttribute('aria-pressed',selected);
      document.getElementById('note-'+button.dataset.model).hidden=!selected;
      if (selected) alternate.setAttribute('aria-label','Rotate '+button.textContent);
    }
    stage.replaceChildren(model==='torus'?diagram:alternate);
    rotate(angles[model]);
    dialog.scrollTop=0;
  }
  function openViewer() {
    stop();
    showModel('torus');
    dialog.showModal();
  }
  expand.addEventListener('click',openViewer);
  for (const button of buttons) button.addEventListener('click',()=>showModel(button.dataset.model));
  dialog.querySelector('.dismiss').addEventListener('click',()=>dialog.close());
  dialog.addEventListener('click',event=>{
    if (event.target===dialog) {
      const box=dialog.getBoundingClientRect();
      if (event.clientX<box.left || event.clientX>box.right || event.clientY<box.top || event.clientY>box.bottom) dialog.close();
    }
  });
  dialog.addEventListener('close',()=>{
    if (dialog.open) return;
    drag = null;
    model='torus';
    frame.prepend(diagram);
    expand.focus({preventScroll:true});
  });

  for (const view of [diagram,alternate]) {
    view.addEventListener('pointerdown',event=>{
      if (!event.isPrimary || event.button!==0) return;
      stop();
      view.setPointerCapture(event.pointerId);
      drag={id:event.pointerId,x:event.clientX,y:event.clientY,start:angles[model],moved:false};
    });
    view.addEventListener('pointermove',event=>{
      if (!drag || drag.id!==event.pointerId) return;
      const dx=event.clientX-drag.x;
      if (Math.hypot(dx,event.clientY-drag.y)>5) drag.moved=true;
      if (!drag.moved) return;
      const delta=dx*180/view.getBoundingClientRect().width;
      rotate(((drag.start+delta)%360+360)%360);
    });
    view.addEventListener('pointerup',event=>{
      if (!drag || drag.id!==event.pointerId) return;
      const tap=!drag.moved && !dialog.open;
      drag=null;
      if (tap) openViewer();
    });
    view.addEventListener('lostpointercapture',()=>{drag=null;});
    view.addEventListener('keydown',event=>{
      stop();
      if (event.key==='Enter' && !dialog.open) return openViewer();
      const angle=angles[model];
      const next={ArrowRight:angle+5,ArrowUp:angle+5,ArrowLeft:angle-5,ArrowDown:angle-5,Home:0,End:360}[event.key];
      if (typeof next!=='number') return;
      event.preventDefault();
      rotate(Math.min(360,Math.max(0,next)));
    });
  }
  rotate(angles.torus);
  figure.hidden=false;
})();
