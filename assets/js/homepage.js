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
