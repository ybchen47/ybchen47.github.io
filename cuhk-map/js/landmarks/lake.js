import * as THREE from 'three';
import { stone } from './kit.js';

function lion({building,fine}) {
  building('w697781253',(m,b,zone,{low,high}) => {
    const x = b.cx, z = b.cz, y = high+.12;
    const red = '#ac5440', jade = '#40786c';
    m.column(x,(y+low-1)/2,z,3.49,3.72,y-low+1,stone);
    for (let i=0;i<8;i++) {
      const a = (i+.5)*Math.PI/4, dx = Math.cos(a), dz = Math.sin(a);
      m.column(x+2.83*dx,y+1.42,z+2.83*dz,.15,.18,2.84,red);
      if (fine) {
        m.box(x+2.83*dx,y+2.57,z+2.83*dz,.56,.29,.56,'#d09a60',-a);
        if (i%2===0) m.box(x+2.55*dx,y+.39,z+2.55*dz,.46,.26,1.85,red,-a);
      }
    }
    m.column(x,y+2.68,z,3.46,3.16,.35,red,8,Math.PI/8);
    m.column(x,y+2.98,z,2.47,4.01,.36,jade,8,Math.PI/8);
    m.column(x,y+3.71,z,.27,2.48,1.1,zone,8,Math.PI/8);
    m.column(x,y+4.43,z,.09,.26,.47,'#c39d58');
  });
}

function bridge(site,a,b) {
  const {ground,solids:m,fine} = site;
  const dx=b[0]-a[0], dz=b[1]-a[1], len=Math.hypot(dx,dz);
  const count = Math.ceil(len/(fine ? 2.6 : 5));
  for (const side of [-1,1]) {
    let prev;
    for (let i=0;i<=count;i++) {
      const x=a[0]+dx*i/count-side*dz*1.25/len, z=a[1]+dz*i/count+side*dx*1.25/len;
      const y=ground(x,z);
      m.box(x,y+.64,z,.19,1.39,.19,stone);
      if (prev) {
        const [u,v,h]=prev;
        // Follow the same longitudinal grade as the existing walkable deck.
        const rail = new THREE.BoxGeometry(Math.hypot(x-u,z-v)+.08,.14,.16);
        const pos = rail.attributes.position;
        for (let k=0;k<pos.count;k++) pos.setY(k,pos.getY(k)+(pos.getX(k)>0 ? y : h));
        rail.rotateY(Math.atan2(v-z,x-u)).translate((x+u)/2,1.25,(z+v)/2);
        m.add(rail,'#ad805f');
        if (fine) m.add(rail.translate(0,-.58,0),stone);
      }
      prev=[x,z,y];
    }
  }
}

export function build(site) {
  lion(site);
  // Existing paths across the two island channels and the zigzag crossing.
  for (const [a,b] of [
    [[234.1,398.6],[237.6,414]], [[216.1,438.6],[216.1,455]],
    [[336,439.6],[316.6,446.2]], [[316.3,446.5],[312,467]], [[311.7,467.5],[294,473.1]],
  ]) bridge(site,a,b);
}
