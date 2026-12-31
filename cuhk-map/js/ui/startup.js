// Only the splash covers the canvas. Leave the camera and WebGL draw loop alone.
const reducedMotion = matchMedia('(prefers-reduced-motion: reduce)');
let revealedAt;
let lowPower = false;

export function setProgress(percent, text) {
  document.getElementById('loading-fill').style.transform = `scaleX(${percent / 100})`;
  document.getElementById('loading-percent').textContent = `${percent}%`;
  const status = document.getElementById('loading-status');
  if (text && text !== status.textContent) status.textContent = text;
}

export function showStartupError(error) {
  document.getElementById('loading-screen').classList.add('failed');
  document.getElementById('loading-percent').textContent = '';
  document.getElementById('loading-status').textContent = `載入失敗：${error.message}`;
}

function enter(el, delay, lift = false) {
  // Projected labels own their transforms. Only the small dock buttons move.
  const frames = { opacity: [0, 1], visibility: ['hidden', 'visible'] };
  if (lift) frames.transform = ['translateY(6px)', 'translateY(0)'];
  el.animate(frames, {
    delay, duration: lowPower ? 150 : 230, easing: 'cubic-bezier(.22,.7,.28,1)', fill: 'backwards',
  });
}

export function dismissSplash(saving) {
  const splash = document.getElementById('loading-screen');
  setProgress(100, '地圖已就緒');
  if (reducedMotion.matches || !splash.animate || document.hidden) {
    splash.remove();
    return;
  }

  splash.style.pointerEvents = 'none';
  // Never hold a rendered map behind the illustration. On a fast load,
  // compress the remaining stages into the fade, keeping their order.
  const duration = saving ? 130 : 180;
  const stages = splash.querySelector('.campus-mini')?.getAnimations?.({ subtree: true }) ?? [];
  const remaining = Math.max(0, ...stages.map(a => a.effect.getComputedTiming().endTime - a.currentTime));
  if (remaining > duration) {
    for (const stage of stages) stage.playbackRate = remaining / duration;
  }
  const fade = splash.animate({ opacity: [1, 0] }, {
    duration, easing: 'ease-out', fill: 'forwards',
  });
  fade.onfinish = fade.oncancel = () => splash.remove();
}

export function revealMap(saving) {
  if (reducedMotion.matches || !Element.prototype.animate || document.hidden) return;
  lowPower = saving;
  revealedAt = performance.now();
  enter(document.getElementById('labels-layer'), 65);
  enter(document.getElementById('rail-marker'), 65);
  for (const id of Object.keys(layerOffsets)) {
    const layer = document.getElementById(id);
    if (layer.childElementCount) revealLayer(layer);
  }
  enter(document.querySelector('.top-left-bar'), 115);
  const dock = document.querySelector('.map-controls-dock');
  if (saving) {
    enter(dock, 150);
  } else {
    Array.from(dock.children).forEach((button, i) => enter(button, 155 + 32 * i, true));
  }
  enter(document.querySelector('.bottom-right-meta'), saving ? 175 : 330);
}

const layerOffsets = {
  'dining-labels-layer': 250,
  'stop-labels-layer': 320,
  'sports-labels-layer': 390,
};

// Fast responses join the opening sequence. Late arrivals fade in immediately.
export function revealLayer(layer) {
  if (revealedAt == null || reducedMotion.matches || document.hidden || layer.style.display === 'none') return;
  const offset = lowPower ? 130 : (layerOffsets[layer.id] ?? 0);
  const delay = Math.max(0, revealedAt + offset - performance.now());
  enter(layer, delay);
}
