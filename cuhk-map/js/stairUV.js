// Map a repeating tread across each flight, including vertices created when
// the terrain grid clips the road. Shared by the worker and synchronous build.
export function stairUV(width, sampleRaw) {
  const uv = [];
  let project = null;
  function onVertex(x, z) {
    if (project) project(x, z);
    else uv.push(.5, .5); // solid stone for landings and round end caps
  }

  function draw(deck, pts) {
    const distances = [0];
    for (let i = 1; i < pts.length; i++) {
      const a = pts[i - 1], b = pts[i];
      distances.push(distances[i - 1] + Math.hypot(b.x - a.x, b.z - a.z));
    }
    const length = distances.at(-1);
    const landing = Math.min(width / 2, length / 2);
    const run = length - 2 * landing;
    const a = pts[0], b = pts.at(-1);
    const uphill = sampleRaw(b.x, b.z) >= sampleRaw(a.x, a.z) ? 1 : -1;
    // Exaggerate tread spacing for map readability, fitting whole treads.
    const repeats = run > .45 ? uphill * Math.round(run / .68) / run : 0;

    for (let i = 1; i < pts.length; i++) {
      const p = pts[i - 1], q = pts[i];
      const start = distances[i - 1], end = distances[i], len = end - start;
      const dx = (q.x - p.x) / len, dz = (q.z - p.z) / len;
      const skew0 = p.nx * dx + p.nz * dz, skew1 = q.nx * dx + q.nz * dz;
      // A bend's two sides have different lengths. Measure the distance
      // between the mitres at this lateral offset to keep the pattern joined.
      function tread(x, z) {
        const across = (z - p.z) * dx - (x - p.x) * dz;
        const along = (x - p.x) * dx + (z - p.z) * dz - across * skew0;
        const span = len + across * (skew1 - skew0);
        const t = span > .001 ? Math.max(0, Math.min(1, along / span)) : 0;
        uv.push(.5 + across / width, (start + len * t - landing) * repeats);
      }
      function side(s, w) {
        const t = (s - start) / len;
        return [p.x + dx * (s - start) + w * (p.nx + t * (q.nx - p.nx)),
          p.z + dz * (s - start) + w * (p.nz + t * (q.nz - p.nz))];
      }
      function patch(from, to, mapping) {
        if (to <= from) return;
        project = mapping;
        const r = width / 2;
        deck.quad(side(from, r), side(to, r), side(to, -r), side(from, -r));
      }
      patch(start, Math.min(end, landing), null);
      patch(Math.max(start, landing), Math.min(end, length - landing), repeats ? tread : null);
      patch(Math.max(start, length - landing), end, null);
    }
    project = null;
  }
  return { onVertex, draw, finish: () => new Float32Array(uv) };
}
