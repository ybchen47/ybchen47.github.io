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
        localStorage.setItem('theme_ts', String(Date.now()));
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

  const nav = document.querySelector('.nav-links');
  const header = document.querySelector('.site-nav');
  const links = [...nav.querySelectorAll('a')];
  const sections = links.map(link => document.querySelector(link.hash));
  let active, hovered;

  function underline() {
    const link = hovered || nav.querySelector('a:focus-visible') || active;
    nav.classList.toggle('has-line', !!link);
    if (link) {
      nav.style.setProperty('--left', link.offsetLeft + 'px');
      nav.style.setProperty('--length', link.offsetWidth + 'px');
    }
  }
  function markSection() {
    const boundary = header.offsetHeight + 55;
    let next;
    sections.forEach((section, index) => {
      if (section.getBoundingClientRect().top <= boundary) next = links[index];
    });
    // A tall viewport can reach the end before the last anchor reaches the header.
    if (window.scrollY > 0 && window.scrollY + innerHeight >= document.documentElement.scrollHeight - 2) {
      next = links[links.length-1];
    }
    if (active === next) return;
    if (active) active.removeAttribute('aria-current');
    active = next;
    if (active) active.setAttribute('aria-current', 'location');
    underline();
  }
  for (const link of links) {
    link.addEventListener('pointerenter', event => {
      if (event.pointerType === 'mouse') { hovered = link; underline(); }
    });
  }
  nav.addEventListener('pointerleave', () => { hovered = null; underline(); });
  nav.addEventListener('focusin', underline);
  nav.addEventListener('focusout', () => requestAnimationFrame(underline));
  function refresh() { markSection(); underline(); }
  window.addEventListener('scroll', markSection, {passive:true});
  window.addEventListener('resize', refresh);
  window.addEventListener('load', refresh);
  document.fonts.ready.then(refresh);
  refresh();
})();

// A silent visualization of Mathpron pronunciation recordings.
(() => {
  const wave = document.querySelector('.wave-lines');
  if (!wave) return;
  const card = wave.closest('a');
  const lobes = [...wave.querySelectorAll('.pulse')];
  const reduced = matchMedia('(prefers-reduced-motion: reduce)');

  // Each row is one name. Each hex digit gives 64 ms of relative energy
  // in one frequency band (80–330, 330–840, 840–2100, 2100–6250 Hz).
  const names = [
    // de-DE-amalie-emmy-noether
    ['3cfcbcdd93dfeeed82952', '5cdedb8ff7d9c9ad73a71', 'af6ff4246464223433972', '5e5ac8bfa9f5a5566fb41'],
    // de-DE-georg-riemann
    ['ffdd8104fa9d436aba7b12efe975', '6ffd5212c48d217ea34c11c95a62', '328d38374146326fd3af05313d82', 'fc752877c569e88f948719784652'],
    // de-DE-johann-carl-friedrich-gauss
    ['2cfd5df51babb11ce29d11b85100', '06ff4b7237cd912a928a12fc5111', '02978d416dfc3254245324ff5222', '1a526742ba874687a767c8943ff6'],
    // fr-FR-evariste-galois
    ['4f7aafc01b99b964', '7b2f842017af9ec4', '241f9221133d49e5', '9f3e8c7339af5482'],
    // fr-FR-jules-henri-poincare
    ['46cfdeaf92d3a8765', '63c7ec6442e1fc9e6', '1244ff5212b16b321', '3fc976794281f76c4'],
    // fr-FR-simeon-denis-poisson
    ['104ffcccfbccc0a60275', '00496cc95fb751f602a5', '1239b6ef696542f523b5', '26bedf863d98c1a8aa63'],
    // ru-RU-sofya-vacilyevna-kovalevskaya
    ['100ee2ce9f41eefcfa2cced9610974', '001fb13f7b1175b59929aa9a100432', '123c9329bd222234797dff35331563', '4ef889ae6fccb8d45a379f9d8a1883'],
    // ta-IN-srinivasa-aiyangar-ramanujan
    ['00fe124a990badfcbcb9603bccdcefd7d854', '005ebc8c960abb6f43fa7048da3ba674a321', '1132112ef51ae51321be4023fd2c92214100', '667f9a3884359c8f31c82013c817822c7100']
  ];
  const rest = lobes.map(lobe => Number(getComputedStyle(lobe).getPropertyValue('--rest')));
  const heights = rest.slice();
  let frame, previous, start, index = -1, hovered = false, active = false;

  function nextName(now) {
    // Avoid repeating a name at the boundary between gestures or phrases.
    let choice = Math.floor(Math.random() * (names.length - 1));
    if (index < 0) choice = Math.floor(Math.random() * names.length);
    else if (choice >= index) choice++;
    index = choice;
    start = now;
  }

  function draw(now) {
    const dt = Math.min(80, now - previous);
    previous = now;
    // Stretch each 64 ms sample to 256 ms and glide between adjacent levels.
    const position = (now - start) / 256;
    const sample = Math.floor(position);
    const fraction = position - sample;
    const bands = names[index];
    let settled = true;
    lobes.forEach((lobe, i) => {
      const band = bands[i];
      const from = parseInt(band[sample] || '0', 16);
      const to = parseInt(band[sample + 1] || '0', 16);
      const energy = (from + (to - from) * fraction) / 15;
      const range = i === 0 || i === 3 ? .91 : 1.31;
      const target = active ? .08 + range * energy : rest[i];
      // Let peaks fade a little more slowly than they rise.
      const time = !active ? 90 : target > heights[i] ? 160 : 260;
      heights[i] += (target - heights[i]) * (1 - Math.exp(-dt / time));
      lobe.style.transform = 'scaleY(' + heights[i].toFixed(3) + ')';
      if (Math.abs(heights[i] - rest[i]) > .003) settled = false;
    });
    if (active && sample >= bands[0].length) nextName(now + 90 + Math.random()*170);
    if (active || !settled) frame = requestAnimationFrame(draw);
    else reset();
  }

  function reset() {
    cancelAnimationFrame(frame);
    frame = null;
    active = false;
    lobes.forEach((lobe, i) => {
      heights[i] = rest[i];
      lobe.style.removeProperty('transform');
    });
  }

  function update() {
    if (document.hidden || reduced.matches) return reset();
    const play = hovered || card.matches(':focus-visible');
    if (play && !active) {
      previous = performance.now();
      nextName(previous);
      if (!frame) frame = requestAnimationFrame(draw);
    }
    active = play;
  }
  card.addEventListener('pointerenter', e => { hovered = e.pointerType === 'mouse'; update(); });
  card.addEventListener('pointerleave', () => { hovered = false; update(); });
  card.addEventListener('focus', update);
  card.addEventListener('blur', update);
  document.addEventListener('visibilitychange', update);
  reduced.addEventListener('change', update);
})();
