// Pure grid operations shared by the geometry worker and the synchronous path.
// All dimensions are metres. Source elevations and the routing graph stay intact.
export function waterFeatures({ waters = [], pitches = [] }) {
  return [...waters, ...pitches.filter(f => f.kind === 'swimming_pool')];
}

export function waterKind(f) {
  if (f.kind === 'swimming_pool') return 'pool';
  return f.en === 'Lake Ad Excellentiam' ? 'lake' : 'pond';
}

// The adjacent reflecting basins share the same paved terrace. Their source
// elevations vary by several decimetres, enough to create steps at shared rims.
export function bedHeight(f) {
  // The narrow western pond is on a separate terrace beside a service lane.
  return waterKind(f) === 'pond' && f.o[0][0] > -250 ? Math.floor(f.y) : f.y - .09;
}

// Protect the grid vertices supporting each carriageway and rail line.
// A short sample interval catches cells at corners of long segments too.
function transportMask({cols,rows,xMin,zMin,step}, roads) {
  const mask = new Uint8Array(cols*rows);
  for (const tier of ['campus','service','rail','highway']) {
    for (const line of roads[tier] || []) for (let j=1; j<line.length; j++) {
      const [ax,az] = line[j-1], [bx,bz] = line[j];
      const n = Math.max(1, Math.ceil(Math.hypot(ax-bx,az-bz)/step*4));
      for (let i=0; i<=n; i++) {
        const c = Math.floor((ax+(bx-ax)*i/n-xMin)/step);
        const r = Math.floor((az+(bz-az)*i/n-zMin)/step);
        if (c<0 || r<0 || r>=rows-1 || c>=cols-1) continue;
        const k = r*cols+c;
        mask[k] = mask[k+1] = mask[k+cols] = mask[k+cols+1] = 1;
      }
    }
  }
  return mask;
}

// Split each bank segment at grid edges and the terrain's NE/SW diagonals.
// Only the triangles touched by the basin need a level foundation.
function levelBasin(grid, f, protectedNodes) {
  const { cols, rows, step, heights, xMin, zMin, scale } = grid;
  const y = bedHeight(f) / scale;
  const lake = waterKind(f) === 'lake';
  const margin = new Set();
  function level(i) {
    // Keep the surveyed slope between the west pond and the lane. The last
    // two nodes already lie below the water and also support the carriageway.
    if (protectedNodes[i]) return;
    heights[i] = y;
    if (lake) margin.add(i);
  }
  const rings = [f.o, ...(f.i || [])].map(ring =>
    ring.map(([x,z]) => [(x-xMin)/step, (z-zMin)/step]));
  const edges = [];
  for (const ring of rings) {
    let a = ring.at(-1);
    for (const b of ring) {
      const [u,v] = a, dx = b[0]-u, dz = b[1]-v;
      edges.push([u,v,dx,dz]);
      const cuts = [0,1];
      for (const [start,d] of [[u,dx],[v,dz],[u+v,dx+dz]]) {
        for (let k=Math.floor(Math.min(start,start+d))+1; k<Math.max(start,start+d); k++) {
          cuts.push((k-start)/d);
        }
      }
      cuts.sort((i,j) => i-j);
      for (let j=1; j<cuts.length; j++) {
        const t = (cuts[j-1]+cuts[j])*.5;
        const x = u+t*dx, z = v+t*dz;
        const c = Math.floor(x), r = Math.floor(z);
        if (c<0 || r<0 || r>=rows-1 || c>=cols-1) continue;
        const i = r*cols+c;
        level(i+1); level(i+cols);
        level(x-c+z-r <= 1 ? i : i+cols+1);
      }
      a = b;
    }
  }
  // Scanline fill of interior grid nodes, including any holes.
  const zs = rings[0].map(p=>p[1]);
  const last = Math.min(rows-1,Math.floor(Math.max(...zs)));
  for (let r=Math.max(0,Math.ceil(Math.min(...zs))); r<=last; r++) {
    const hits = [];
    for (const [u,v,dx,dz] of edges) {
      if ((v>r) !== (v+dz>r)) hits.push(u+dx*(r-v)/dz);
    }
    hits.sort((a,b)=>a-b);
    for (let k=1; k<hits.length; k+=2) {
      const start = Math.max(0,Math.ceil(hits[k-1]));
      const end = Math.min(cols,Math.floor(hits[k])+1);
      for (let c=start; c<end; c++) level(r*cols+c);
    }
  }
  if (!lake) return;
  // Blend the first 15 m of the hillside. Leave the road benches north
  // and west of the island fixed. Relax inward spikes on the island too.
  const fringe = [];
  let edge = [...margin];
  for (let pass=0; pass<3; pass++) {
    const next = [];
    for (const i of edge) for (const k of [i+1,i-1,i+cols,i-cols]) {
      if (margin.has(k)) continue;
      if (protectedNodes[k] || k<cols || k>=heights.length-cols ||
          k%cols===0 || k%cols===cols-1) continue;
      margin.add(k);
      next.push(k);
      fringe.push(k);
    }
    edge = next;
  }
  for (let pass=0; pass<12; pass++) {
    for (const i of fringe) {
      const mean = (heights[i-1]+heights[i+1]+heights[i-cols]+heights[i+cols])*.25;
      heights[i] = .2*heights[i]+.8*mean;
    }
  }
}

// Tolo Harbour meets the eastern edge in every row. Trace the outermost
// crossing so isolated low points inland never turn into seawater.
function harbour(grid) {
  const { cols, rows, step, heights, xMin, scale } = grid;
  const raw = new Float32Array(rows), coast = new Float32Array(rows);
  const threshold = .65 / scale;
  for (let r = 0; r < rows; r++) {
    const start = r*cols;
    let c = cols-1;
    while (c > 0 && heights[start+c] < threshold) c--;
    const h = heights[start+c], next = heights[start+c+1];
    raw[r] = xMin + (c + (h-threshold)/Math.max(.01,h-next))*step;
  }
  for (let r = 0; r < rows; r++) {
    let sum = 0;
    for (let k = -4; k <= 4; k++) {
      sum += (5-Math.abs(k)) * raw[Math.max(0,Math.min(rows-1,r+k))];
    }
    coast[r] = Math.max(raw[r]-3, sum/25);
  }
  for (let r = 0; r < rows; r++) {
    const west = Math.min(coast[r],coast[Math.max(0,r-1)],coast[Math.min(rows-1,r+1)]+step);
    const first = Math.max(0,Math.floor((west-xMin)/step));
    heights.fill(0,r*cols+first,(r+1)*cols);
  }
  return coast;
}

export function gradeWater(grid, features, roads) {
  const mask = transportMask(grid,roads);
  for (const f of features) levelBasin(grid,f,mask);
  grid.coast = harbour(grid);
  return grid;
}
