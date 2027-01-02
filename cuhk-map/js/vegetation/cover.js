// Work in grid coordinates; the renderer keeps ownership of its live buffers.
// Respects building paving aprons (R) and steep exposed rock (B) from aTerrainInfo
// so seasonal woodland floor blends naturally without erasing hardscape or rock faces.
export function tint(colors, weights, shade, info = null, meadow = null) {
  const n = weights.length;
  for (let i = 0; i < n; i++) {
    const p = i * 3;
    let w = weights[i];
    if (info) {
      const i4 = i * 4;
      const apron = info[i4] / 255;
      const verge = info[i4 + 1] / 255;
      const rock = info[i4 + 2] / 255;
      const keepGrass = (1 - apron * 0.80) * (1 - rock * 0.48) * (1 - verge * 0.50);
      if (meadow && keepGrass > 0.05) {
        // Gentle open-meadow seasonal nuance (skips sea bed & paved aprons)
        const mw = 0.09 * keepGrass * (1 - w * 0.7);
        colors[p]     += (meadow[0] - colors[p])     * mw;
        colors[p + 1] += (meadow[1] - colors[p + 1]) * mw;
        colors[p + 2] += (meadow[2] - colors[p + 2]) * mw;
      }
      w *= keepGrass;
    }
    if (!w) continue;
    colors[p]     += (shade[0] - colors[p])     * w;
    colors[p + 1] += (shade[1] - colors[p + 1]) * w;
    colors[p + 2] += (shade[2] - colors[p + 2]) * w;
  }
}

function prepare({ sites, colors, grid, cols, shade, info, meadow }) {
  const { xMin, zMin, step } = grid;
  const weights = new Float32Array(colors.length / 3);
  for (let p = 0; p < sites.length; p += 3) {
    const x = sites[p], z = sites[p + 1], radius = 5.2 + sites[p + 2] * 1.05;
    const c = Math.round((x - xMin) / step), r = Math.round((z - zMin) / step);
    for (let j = r - 3; j <= r + 3; j++) for (let k = c - 3; k <= c + 3; k++) {
      const i = j * cols + k;
      if (k < 0 || k >= cols || i < 0 || i >= weights.length) continue;
      const squared = (xMin + k * step - x) ** 2 + (zMin + j * step - z) ** 2;
      const weight = Math.max(0, 1 - squared / (radius * radius));
      weights[i] = Math.min(.58, weights[i] + weight * weight * .48);
    }
  }
  tint(colors, weights, shade, info, meadow);
  return { weights, colors };
}

if (typeof WorkerGlobalScope !== 'undefined' && self instanceof WorkerGlobalScope) {
  self.onmessage = ({ data }) => {
    const result = prepare(data);
    self.postMessage(result, [result.weights.buffer, result.colors.buffer]);
  };
}

export async function prepareCover(sites, original, grid, cols, shade, info = null, meadow = null) {
  const xyz = new Float32Array(sites.length * 3);
  sites.forEach(({ x, z, h }, i) => { xyz[3 * i] = x; xyz[3 * i + 1] = z; xyz[3 * i + 2] = h; });
  const input = () => ({ sites: xyz, colors: original.slice(), grid, cols, shade, info, meadow });
  if (typeof Worker === 'undefined') return prepare(input());
  let worker;
  try {
    worker = new Worker(import.meta.url, { type: 'module' });
    return await new Promise((resolve, reject) => {
      worker.onmessage = e => resolve(e.data);
      worker.onerror = worker.onmessageerror = reject;
      const data = input();
      worker.postMessage(data, [data.colors.buffer]);
    });
  } catch {
    return prepare(input());
  } finally {
    worker?.terminate();
  }
}
