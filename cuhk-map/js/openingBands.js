// Bucket triangle indices once in the geometry worker. The normal full-range
// mesh and the opening use the same vertex buffers and the same draw call.
export function prepareBands(buffer) {
  const { positions, indices } = buffer;
  if (indices.length < 1500) return;
  const ends = new Uint32Array(32);
  const buckets = new Uint8Array(indices.length / 3);
  for (let i = 0; i < indices.length; i += 3) {
    let nearest = Infinity;
    for (let j = i; j < i + 3; j++) {
      const p = indices[j] * 3;
      const x = positions[p] / 980, z = positions[p + 2] / 1060;
      nearest = Math.min(nearest, x*x + z*z);
    }
    const band = Math.min(31, Math.floor(Math.sqrt(nearest) * 20));
    buckets[i / 3] = band;
    ends[band] += 3;
  }
  let offset = 0;
  for (let i = 0; i < ends.length; i++) {
    const size = ends[i];
    ends[i] = offset;
    offset += size;
  }
  const sorted = new indices.constructor(indices.length);
  for (let i = 0; i < indices.length; i += 3) {
    const band = buckets[i / 3], dst = ends[band];
    sorted[dst] = indices[i];
    sorted[dst+1] = indices[i+1];
    sorted[dst+2] = indices[i+2];
    ends[band] += 3;
  }
  // Road buffers are already in the worker's transfer list.
  indices.set(sorted);
  buffer.openingBands = ends;
}
