export function perfMark(name) {
  try { performance.mark(name); } catch { /* ignore */ }
}
export function perfMeasure(name, startMark, endMark) {
  try {
    if (endMark) performance.measure(name, startMark, endMark);
    else performance.measure(name, startMark);
  } catch { /* ignore */ }
}

export function reportPerfSummary(scene, renderer, workerTimings, debugMode) {
  const measures = performance.getEntriesByType('measure')
    .filter((m) => m.name.startsWith('cuhk:'))
    .map((m) => ({
      stage: m.name,
      startMs: +m.startTime.toFixed(1),
      durationMs: +m.duration.toFixed(1),
    }));
  const resources = performance.getEntriesByType('resource').map((r) => ({
    name: r.name.split('/').slice(-2).join('/'),
    encodedKB: +(r.encodedBodySize / 1024).toFixed(1),
    decodedKB: +(r.decodedBodySize / 1024).toFixed(1),
    durationMs: +r.duration.toFixed(1),
  }));
  const paints = Object.fromEntries(
    performance.getEntriesByType('paint').map((p) => [p.name, +p.startTime.toFixed(1)])
  );
  const nav = performance.getEntriesByType('navigation')[0];
  const summary = {
    firstRenderMs: +(performance.getEntriesByName('cuhk:firstRender:end')[0]?.startTime || 0).toFixed(1),
    interactiveMs: +(performance.getEntriesByName('cuhk:interactive')[0]?.startTime || 0).toFixed(1),
    domInteractiveMs: nav ? +nav.domInteractive.toFixed(1) : 0,
    paints,
    workerTimings,
    measures,
    resources,
  };
  if (debugMode) {
    const tris = {};
    for (const child of scene.children) {
      if (!child.name) continue;
      let t = 0;
      child.traverse((o) => {
        if (!o.isMesh || !o.geometry) return;
        const g = o.geometry;
        const base = g.index ? g.index.count / 3 : (g.attributes.position?.count || 0) / 3;
        t += o.isInstancedMesh ? base * o.count : base;
      });
      if (t > 0) tris[child.name] = Math.round(t);
    }
    summary.triangles = tris;
    summary.totalEncodedKB = +(resources.reduce((s, r) => s + r.encodedKB, 0)).toFixed(1);
    summary.totalDecodedKB = +(resources.reduce((s, r) => s + r.decodedKB, 0)).toFixed(1);
    summary.resourceCount = resources.length;
    summary.programs = renderer.info.programs ? renderer.info.programs.length : 0;
  }
  window.__cuhkPerf = summary;
  if (debugMode) {
    console.group('[CUHK Map Perf]');
    console.table(measures);
    console.table(resources);
    console.log('Summary:', {
      firstRenderMs: summary.firstRenderMs,
      interactiveMs: summary.interactiveMs,
      paints,
      workerTimings,
      triangles: summary.triangles,
      programs: summary.programs,
      totalEncodedKB: summary.totalEncodedKB,
    });
    console.groupEnd();
    const params = new URLSearchParams(window.location.search);
    if (params.get('beacon') === '1') {
      const tag = params.get('tag') || 'run';
      fetch('/__perf_beacon', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ tag, vw: window.innerWidth, vh: window.innerHeight, ...summary }),
      }).catch(() => {});
    }
  }
}
