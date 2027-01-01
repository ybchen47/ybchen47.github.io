import { MathUtils } from 'three';

// Match the relief shader's ellipse with a margin for oblique views and
// different elevations. Finish all outer bands before the plinth fades in.
export function openingWork({ terrain, roads, landmarks, bldgs, camera, scene, renderer }) {
  const ranges = [];
  for (const group of [terrain.group, roads.group]) {
    group.traverse(({geometry}) => {
      const ends = geometry?.userData.openingBands;
      if (ends) ranges.push({geometry, ends});
    });
  }
  const smooth = MathUtils.smoothstep;
  const ratio = renderer.getPixelRatio();
  const low = Math.min(1.5, ratio);
  if (low < ratio) renderer.setPixelRatio(low);
  let reduced = low < ratio;
  // Start one common shader variant per early frame. compileAsync also
  // traverses children, so don't pass the entire set of campus buildings.
  const queue = renderer.extensions.has('KHR_parallel_shader_compile') ? [
    terrain.terrainMesh, terrain.group.getObjectByName('Water/Tolo Harbour'),
    landmarks.lakeMesh, roads.group.getObjectByName('Deck'), bldgs.campusMeshes[0],
  ].filter(Boolean) : [];
  let previous = -1;
  return t => {
    if (t > 0 && t < .21 && queue.length) {
      renderer.compileAsync(queue.shift(), camera, scene).catch(() => {});
    }
    if (reduced && t >= .78) {
      reduced = false;
      if (renderer.getPixelRatio() === low) renderer.setPixelRatio(ratio);
    }
    const radius = .38 + .62*smooth(t,.22,.68) + .09 + .55*smooth(t,.68,.90);
    const band = Math.min(31, Math.floor(radius*20));
    if (band === previous) return;
    previous = band;
    for (const {geometry, ends} of ranges) {
      geometry.setDrawRange(0, band === 31 ? Infinity : ends[band]);
    }
  };
}
