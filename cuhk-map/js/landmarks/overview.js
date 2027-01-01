import { forecourt, avenue as mallStrip } from '../mallPaving.js';
import { basinSurface } from '../waterSurface.js';
import { metal, stone, trim } from './kit.js';

// Basic silhouettes for landscape features absent from the footprint layer.
// Shared with closer levels so the tall tank and gate stay put across zooms.
export function mall({solids:m, sampler, ground}) {
  for (const rect of [forecourt, mallStrip]) {
    const [a,b,c,d] = rect;
    m.paving(sampler,[[a,c],[a,d],[b,d],[b,c]],.29,rect===forecourt?'#d7cbb9':'#d6bda7');
  }
  m.box(-166.3,ground(-166.3,46)+.25,46,8.6,.84,8.6,stone);
  m.box(-166.3,ground(-166.3,46)+2,46,1.6,2.8,5.6,'#715345');
}

export function pillars({ground,solids:m,lights,fine}) {
  // The four 29'3" granite pylons straddle University Avenue, in two pairs.
  // Offset each station along its own normal, outside both painted curbs.
  for (const [cx,cz,yaw] of [[-409.3,198.6,-.41],[-405.4,190.3,-.53]]) {
    for (const side of [-1,1]) {
      const x = cx+side*6.1*Math.cos(yaw), z = cz-side*6.1*Math.sin(yaw);
      const y = ground(x,z);
      m.box(x,y-.28,z,1.72,1.46,1.72,'#baafa0',yaw);
      m.box(x,y+4.46,z,1.04,8.92,1.05,stone,yaw);
      m.box(x,y+7.22,z,2.24,.75,.68,trim,yaw);
      if (fine) {
        for (const s of [-1,1]) {
          const dx = Math.cos(yaw)*s, dz = -Math.sin(yaw)*s;
          m.box(x+.84*dx,y+7.65,z+.84*dz,.5,.16,.62,metal,yaw);
          lights.box(x+.84*dx,y+7.4,z+.84*dz,.47,.45,.71,trim,yaw);
        }
        m.box(x,y+4.62,z,1.11,8.64,.16,'#cac0af',yaw);
      }
    }
  }
}

export function ridge(site) {
  tower(site);
  reflectingPool(site);
}

// Share the basin geometry and field through all three zoom levels.
const pools = new WeakMap();
export function reflectingPool(site) {
  const m = site.solids;
  const x = 305.5, z = -188.3;
  // North-facing infinity edge. The south path climbs steeply towards Chih Hsing.
  const deck = site.ground(x,z+3)+.74;
  const arc = (r,n) => Array.from({length:n+1},(_,i) => {
    const a = Math.PI*i/n;
    return [x-r*Math.cos(a),z-r*.77*Math.sin(a)];
  });
  const outline = arc(8.85,20);
  const base = [...outline,[x+8.85,z+1.8],[x-8.85,z+1.8]];
  m.slab(base,deck-10,deck-.22,'#938d81');
  m.slab(base,deck-.22,deck,'#514f4b');
  // A semicircular cut-out in the basin leaves room for the banyan.
  const water = [...arc(8.62,20),[x+7.2,z]];
  for (let i=0;i<=12;i++) {
    const a = i*Math.PI/12;
    water.push([x+4.8+2.28*Math.cos(a),z-2.3*Math.sin(a)]);
  }
  if (!pools.has(site.water)) pools.set(site.water,basinSurface(site.water,'harmony',water,deck+.08));
  const surface = pools.get(site.water);
  const instance = surface.clone();
  instance.raycast = surface.raycast;
  site.group.add(instance);
  return {x,z,deck};
}

export const tank = { x:170, z:-85, width:18, depth:12.8, height:37.22 };

export function tower({ground,solids:m,fine,lights}) {
  // The rectangular tank sits above the ridge behind the circular forum.
  const { x, z, width, depth } = tank;
  const y = ground(x,z);
  const sand = '#d5bd9e', shadow = '#a78970';
  m.box(x,y-1.65,z,7.2,4.9,6.1,sand);
  m.box(x,y+15,z,5.2,30,4.6,stone);
  m.box(x,y+29.7,z,8.4,1.8,6.8,shadow);
  m.box(x,y+32.85,z,17.6,6.2,12.4,sand);
  m.box(x,y+36.25,z,width,.6,depth,trim);
  m.box(x,y+36.62,z,16.8,.16,11.6,'#a99c8d');
  if (fine) {
    for (const side of [-1,1]) {
      m.box(x,y+15,z+2.31*side,.87,28,.12,shadow);
      for (let j=0;j<8;j++) m.box(x,y+3+j*3.4,z+side*2.39,.56,1.26,.08,metal);
      m.box(x,y+30.3,z+side*6.2,17.67,.28,.2,'#b09a84');
      for (let j=-3;j<=3;j++) m.box(x+j*2.2,y+33.1,z+side*6.21,.075,5.3,.05,'#b6a48d');
      lights.box(x+side*8.5,y+36.65,z,.26,.28,.26,trim);
    }
    m.box(x,y+36.92,z,3.1,.6,2.2,stone);
    m.box(x,y+1.82,z+2.38,1.46,2.3,.18,metal);
  }
}
