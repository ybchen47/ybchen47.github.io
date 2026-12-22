// The map model and the enlarged sign share the same lettering and route grid.
export const SIGN_WIDTH = 320;
export const SIGN_HEIGHT = 354;
export const STOP_COLORS = { bus: '#6b3fa0', minibus: '#159960' };

export function signData(stop) {
  const mini = stop.kind === 'minibus';
  // Match the posted grid, with night and holiday services after the numbered routes.
  const rank = code => code === 'N' ? 1 : code === 'H' ? 2 : 0;
  const routes = [...stop.routes].sort((a, b) =>
    rank(a) - rank(b) || a.localeCompare(b, 'en', { numeric: true }));
  return {
    kind: mini ? '小巴站' : '校車站',
    en: stop.en.replace(/ \(PSLB\)| · PSLB/g, ''),
    routes, mini,
  };
}

export function paintSign(canvas, stop, scale = 2, { roundOnly = false } = {}) {
  const data = signData(stop);
  const { kind, routes, mini, en } = data;
  canvas.width = (roundOnly ? 252 : SIGN_WIDTH) * scale;
  canvas.height = (roundOnly ? 252 : SIGN_HEIGHT) * scale;
  const ctx = canvas.getContext('2d');
  ctx.scale(scale, scale);
  if (roundOnly) ctx.translate(-34, 0);
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  const ink = '#1e293b', rim = STOP_COLORS[stop.kind];
  function text(value, x, y, size, maxWidth, weight = 600) {
    ctx.fillStyle = ink;
    ctx.font = weight + ' ' + size + 'px "Helvetica Neue", Arial, "PingFang HK", sans-serif';
    ctx.fillText(value, x, y, maxWidth);
  }
  function circle(x, y, radius, fill) {
    ctx.beginPath();
    ctx.arc(x, y, radius, 0, Math.PI * 2);
    ctx.fillStyle = fill;
    ctx.fill();
  }
  ctx.fillStyle = rim;
  if (!roundOnly) ctx.fillRect(151, 236, 18, 39);
  circle(160, 126, 122, rim);
  circle(160, 126, 104, mini ? '#ecfdf5' : '#fff');
  if (mini) {
    text(kind, 160, 82, 39, 145);
    text('LIGHT BUS', 160, 128, 29, 171);
    text('STOP', 160, 164, 30, 110);
  } else {
    const rows = Math.ceil(routes.length / 4);
    const top = rows === 3 ? 109 : rows === 2 ? 119 : 130;
    text('校 車 站', 160, top - 55, 28, 132);
    text('BUS STOP', 160, top - 23, 26, 149);
    const cols = Math.min(4, routes.length);
    const w = rows === 3 ? 35 : 38, h = rows === 3 ? 27 : 32;
    const left = 160 - cols * w / 2;
    ctx.strokeStyle = ink;
    ctx.lineWidth = 2;
    ctx.beginPath();
    for (let i = 0; i <= cols; i++) {
      ctx.moveTo(left + i * w, top);
      ctx.lineTo(left + i * w, top + rows * h);
    }
    for (let i = 0; i <= rows; i++) {
      ctx.moveTo(left, top + i * h);
      ctx.lineTo(left + cols * w, top + i * h);
    }
    ctx.stroke();
    routes.forEach((code, i) => text(code, left + (i % cols + .5) * w,
      top + (Math.floor(i / cols) + .5) * h + 1, rows === 3 ? 19 : 22, w - 6, 550));
  }
  for (const x of [155, 165]) {
    circle(x, 239, 3.1, '#424d5c');
    circle(x, 238, 2.5, '#d4dce3');
  }
  if (!roundOnly) {
    ctx.fillStyle = ink;
    ctx.fillRect(5, 264, 310, 84);
    ctx.fillStyle = '#fff';
    ctx.fillRect(10, 269, 300, 74);
    text(stop.zh, 160, 292, 30, 280);
    text(en, 160, 325, 19, 281, 500);
  }
  canvas.setAttribute('aria-label', [kind, stop.zh, en, routes.join('、')].join(' '));
  return data;
}
