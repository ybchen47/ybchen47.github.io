import * as THREE from 'three';

// Static, single-channel distance to the actual bank. Only the narrow band
// around a segment needs exact distances. Propagate them into the open water
// in two raster passes. One texel is 80 cm at the lake, 16 cm at small pools.
function bankField(outline, holes, step) {
  const xs = outline.map(p => p[0]), zs = outline.map(p => p[1]);
  const x = Math.min(...xs)-step*2, z = Math.min(...zs)-step*2;
  const width = Math.ceil((Math.max(...xs)-x)/step)+3;
  const height = Math.ceil((Math.max(...zs)-z)/step)+3;
  const field = new Float32Array(width*height).fill(64);
  const crossings = Array.from({length:height},()=>[]);
  for (const ring of [outline,...holes]) {
    let a = ring.at(-1);
    for (const b of ring) {
      const u = (a[0]-x)/step, v = (a[1]-z)/step;
      const dx = (b[0]-a[0])/step, dz = (b[1]-a[1])/step;
      const inv = 1/(dx*dx+dz*dz || 1);
      const xmin = Math.max(0,Math.floor(Math.min(u,u+dx))-1);
      const xmax = Math.min(width-1,Math.ceil(Math.max(u,u+dx))+1);
      const zmax = Math.min(height-1,Math.ceil(Math.max(v,v+dz))+1);
      for (let j=Math.max(0,Math.floor(Math.min(v,v+dz))-1); j<=zmax; j++) {
        if ((v>j) !== (v+dz>j)) crossings[j].push(u+dx*(j-v)/dz);
        for (let i=xmin; i<=xmax; i++) {
          const t = Math.max(0,Math.min(1,((i-u)*dx+(j-v)*dz)*inv));
          const k = j*width+i;
          field[k] = Math.min(field[k],Math.sqrt((i-u-t*dx)**2+(j-v-t*dz)**2));
        }
      }
      a = b;
    }
  }
  for (const s of [1,-1]) {
    const row = s*width;
    for (let j=1; j<height-1; j++) {
      let k = s>0 ? j*width+1 : (height-j)*width-2;
      for (let i=1; i<width-1; i++, k+=s) {
        field[k] = Math.min(field[k],field[k-s]+1,field[k-row]+1,
          field[k-row-s]+Math.SQRT2,field[k-row+s]+Math.SQRT2);
      }
    }
  }
  const bytes = new Uint8Array(field.length);
  for (let j=0; j<height; j++) {
    const cuts = crossings[j].sort((a,b)=>a-b);
    let count = 0;
    for (let i=0; i<width; i++) {
      while (count<cuts.length && cuts[count]<i) count++;
      const k = j*width+i;
      bytes[k] = Math.max(0,Math.min(255,Math.round(32+(count%2 ? 1 : -1)*field[k]*8)));
    }
  }
  const texture = new THREE.DataTexture(bytes,width,height,THREE.RedFormat);
  texture.minFilter = texture.magFilter = THREE.LinearFilter;
  texture.needsUpdate = true;
  return { texture, x, z, w:(width-1)*step, d:(height-1)*step };
}

export function basinSurface(water, kind, outline, height, holes = []) {
  const step = kind === 'lake' ? .8 : .16;
  const {texture,x,z,w,d} = bankField(outline, holes, step);
  const geo = new THREE.PlaneGeometry(w+step,d+step);
  geo.rotateX(-Math.PI/2).translate(x+w/2,0,z+d/2);
  // Texture row zero is north. PlaneGeometry's top row has v=1.
  const uv = geo.attributes.uv;
  for (let i=0;i<uv.count;i++) uv.setY(i,1-uv.getY(i));
  const mesh = new THREE.Mesh(geo,water.material(kind,texture,step));
  mesh.name = 'Water/' + kind;
  mesh.position.y = height;
  mesh.raycast = () => {};
  return mesh;
}

// Stop at the original terrain tile on all three exposed sides.
export function harbourSurface(water, { coast, xMin, cols, zMin, step }) {
  const positions = [], uv = [], indices = [];
  const east = xMin + (cols-1)*step;
  for (let r=0; r<coast.length; r++) {
    const x = coast[r], z = zMin+r*step, i = 2*r;
    positions.push(x,.08,z, east,.08,z);
    uv.push(0,0, east-x,0);
    if (i) indices.push(i-2,i,i-1, i,i+1,i-1);
  }
  const geo = new THREE.BufferGeometry();
  geo.setAttribute('position',new THREE.Float32BufferAttribute(positions,3));
  geo.setAttribute('uv',new THREE.Float32BufferAttribute(uv,2));
  geo.setIndex(indices);
  const mesh = new THREE.Mesh(geo,water.material('sea'));
  mesh.name = 'Water/Tolo Harbour';
  mesh.raycast = () => {};
  return mesh;
}
