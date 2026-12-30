export function escapeHtml(str) {
  return String(str)
    .replaceAll('&', '&amp;')
    .replaceAll('<', '&lt;')
    .replaceAll('>', '&gt;')
    .replaceAll('"', '&quot;')
    .replaceAll("'", '&#39;');
}

export function scheduleRowsHtml(rows) {
  return (rows || []).map(row =>
    `<div class="rest-hour-row"><span>${escapeHtml(row.days ?? row.day ?? '')}</span><strong>${escapeHtml(row.hours ?? '')}</strong></div>`
  ).join('');
}

export function usesDarkBadge(route) {
  return Boolean(route.textDark || ['2S', '下行'].includes(route.code));
}

export function isCjkCode(code) {
  return /[\u4e00-\u9fff]/.test(code);
}
