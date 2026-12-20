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

  // Orthographic projection of the two rulings through each point on the waist.
  const mesh = document.querySelector('#rulings');
  function draw(path, style) {
    const line = document.createElementNS('http://www.w3.org/2000/svg', 'path');
    line.setAttribute('d', path);
    line.setAttribute('class', style);
    mesh.appendChild(line);
  }
  const scale = 63, limit = 1.82, slope = 0.35;
  const front = Math.sqrt(1 - slope * slope);
  function project(x, y, z) {
    return (scale * x).toFixed(2) + ',' + (scale * (slope * y - front * z)).toFixed(2);
  }
  for (const side of [-1, 1]) {
    for (let i = 0; i < 52; i++) {
      const angle = i * 2 * Math.PI / 52;
      const c = Math.cos(angle), s = Math.sin(angle);
      const point = z => project(c - side*z*s, s + side*z*c, z);
      const depth = z => front * (s + side*z*c) - slope*z;
      const cuts = [-limit, limit];
      if (depth(-limit) * depth(limit) < 0) cuts.splice(1, 0, -front*s / (side*front*c - slope));
      for (let j = 1; j < cuts.length; j++) {
        const a = cuts[j-1], b = cuts[j];
        draw('M' + point(a) + 'L' + point(b), depth((a+b)/2) > 0 ? 'near' : 'far');
      }
    }
  }
  for (const z of [-limit, 0, limit]) {
    let d = '';
    for (let i = 0; i <= 144; i++) {
      const a = i * Math.PI / 72, r = Math.hypot(1, z);
      d += (i ? 'L' : 'M') + project(r*Math.cos(a), r*Math.sin(a), z);
    }
    draw(d, z ? 'rim' : 'waist');
  }
  document.querySelector('figure').hidden = false;
})();
