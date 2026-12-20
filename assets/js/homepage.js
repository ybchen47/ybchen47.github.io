// Light / Dark theme toggle
(function () {
  var btn = document.getElementById('theme-toggle');
  if (btn) {
    btn.addEventListener('click', function () {
      var isDark = document.documentElement.getAttribute('data-theme') === 'dark';
      var next = isDark ? 'light' : 'dark';
      document.documentElement.setAttribute('data-theme', next);
      try {
        localStorage.setItem('theme', next);
      } catch (e) {}
    });
  }

  const copy = document.querySelector('#copy-email');
  const status = document.querySelector('[role="status"]');
  let timer;
  if (navigator.clipboard && navigator.clipboard.writeText) {
    copy.hidden = false;
    copy.addEventListener('click', async () => {
      try {
        await navigator.clipboard.writeText(copy.previousElementSibling.textContent);
        status.textContent = 'Copied!';
      } catch {
        status.textContent = 'Please copy the address manually.';
      }
      clearTimeout(timer);
      timer = setTimeout(() => { status.textContent = ''; }, 2200);
    });
  }

  const links = [...document.querySelectorAll('.nav-links a')];
  const sections = [...document.querySelectorAll('.section')];
  function markSection() {
    const boundary = document.querySelector('header').offsetHeight + 55;
    const current = sections.filter(s => s.getBoundingClientRect().top <= boundary).pop();
    for (const link of links) {
      if (current && link.hash === '#' + current.id) link.setAttribute('aria-current', 'location');
      else link.removeAttribute('aria-current');
    }
  }
  markSection();
  window.addEventListener('scroll', markSection, { passive: true });
  window.addEventListener('resize', markSection);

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

  const path = (id, d) => figure.querySelector('#' + id).setAttribute('d', d);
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
  const diagram = figure.querySelector('svg');
  let azimuth = 75;
  function rotate(degrees) {
    azimuth = degrees;
    diagram.setAttribute('aria-valuenow', Math.round(azimuth));
    diagram.setAttribute('aria-valuetext', Math.round(azimuth) + ' degrees');
    const angle = degrees * PI / 180;
    for (const [i, offset] of [0, PI/2].entries()) {
      const [back, front] = trace(500, t => sample(2*t + angle, 3*t + offset));
      path('back-' + i, back);
      path('front-' + i, front);
    }
  }
  let drag;
  diagram.addEventListener('pointerdown', event => {
    if (!event.isPrimary || event.button !== 0) return;
    diagram.setPointerCapture(event.pointerId);
    drag = {id:event.pointerId, x:event.clientX, start:azimuth};
  });
  diagram.addEventListener('pointermove', event => {
    if (!drag || drag.id !== event.pointerId) return;
    const delta = (event.clientX - drag.x) * 180 / diagram.getBoundingClientRect().width;
    rotate(((drag.start + delta) % 360 + 360) % 360);
  });
  diagram.addEventListener('lostpointercapture', () => { drag = null; });
  diagram.addEventListener('keydown', event => {
    const next = {ArrowRight:azimuth+5, ArrowUp:azimuth+5, ArrowLeft:azimuth-5,
                  ArrowDown:azimuth-5, Home:0, End:360}[event.key];
    if (typeof next !== 'number') return;
    event.preventDefault();
    rotate(Math.min(360, Math.max(0, next)));
  });
  rotate(azimuth);
  figure.hidden = false;
})();

// Fetch a sample only when the visitor requests it.
(function () {
  const samples = document.querySelector('.samples');
  if (!samples || !window.Audio) return;
  const status = document.querySelector('.sample-status');
  let current;
  function stop() {
    if (!current) return;
    current.audio.pause();
    current.button.classList.remove('playing');
    current = null;
  }
  samples.querySelectorAll('button[data-sample]').forEach(button => {
    button.hidden = false;
    button.addEventListener('click', () => {
      const replay = current && current.button === button;
      stop();
      status.textContent = '';
      if (replay) return;
      const audio = new Audio(button.dataset.sample);
      current = { audio, button };
      button.classList.add('playing');
      audio.onended = () => { if (current && current.audio === audio) stop(); };
      audio.play().catch(() => {
        if (!current || current.audio !== audio) return;
        stop();
        status.textContent = 'Audio unavailable. Select a name to see its pronunciation.';
      });
    });
  });
  window.addEventListener('pagehide', stop);
})();
