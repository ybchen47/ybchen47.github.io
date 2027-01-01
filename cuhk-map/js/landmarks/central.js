import { forecourt, avenue as mallStrip } from '../mallPaving.js';
import { Batch, glass, metal, stone, trim } from './kit.js';

function library(site) {
  site.building('w134410449', (m,b,zone,{low}) => {
    const roof = b.topY, pale = zone.clone().lerp({r:1,g:.96,b:.92},.5);
    // Recessed ground floor faces east. The west party wall joins Tin Ka Ping.
    const inset = b.o.map(([x,z]) => [Math.min(x,-193),z]);
    m.slab(inset,low-1,106.6,zone);
    m.slab(b.o,106.6,roof-1,zone);
    m.slab(b.o,roof-1,roof-.45,pale);
    m.box(-213,roof-.18,45.5,34,.54,27,'#b3a9c2');
    m.box(-219,roof+.6,45.5,13,1.1,18,pale);
    m.box(-192.86,103.85,45.5,.32,5.4,30,glass,0,true);
    for (let i=0; i<=6; i++) m.box(-191.95,103.65,30.6+i*4.93,.85,5.9,.66,stone);
    // Narrow vertical lights and folded pale fins wrap both corners.
    for (const [a,c,n] of [
      [[-191.25,30],[-191.05,61],19],
      [[-193.9,63.35],[-233.5,63.6],23],
      [[-233.5,27.24],[-193.9,27.12],23],
    ]) {
      m.bar(a,c,115.85,16.3,.44,glass,0,5);
      const count = site.fine ? n : Math.ceil(n/2);
      for (let i=0; i<=count; i++) {
        const x = a[0]+(c[0]-a[0])*i/count, z = a[1]+(c[1]-a[1])*i/count;
        m.box(x,115.65,z,site.fine ? .91 : 1.52,17.95,1.43,pale,
          Math.atan2(a[1]-c[1],c[0]-a[0])+.22);
      }
      if (site.fine) for (let j=0; j<4; j++) m.bar(a,c,110.96+j*3.26,.48,.66,zone);
    }
    if (site.fine) {
      for (let i=0; i<4; i++) m.box(-203,roof+.2,37.2+5.4*i,5,.6,3.6,'#9185a4');
      for (const z of [32,59]) m.box(-213,roof-.1,z,34,.7,.42,trim);
    }
  });

  // This portico is a separate pickable polygon in the source map.
  site.building('w1072300300',(m,b,zone) => {
    m.slab(b.o,b.topY-.52,b.topY,stone);
    for (const z of [42.85,50.55]) {
      m.box(-187,104.5,z,8.4,.32,.36,metal);
      for (const x of [-190.9,-183.2]) m.box(x,102.35,z,.5,5.7,.5,zone);
    }
    m.box(-190.9,102.9,46.7,.4,4.6,7.2,glass,0,true);
    if (site.fine) for (let j=0;j<5;j++) m.box(-190.65,102.9,43.3+j*1.7,.15,4.6,.12,trim);
  });
}

function beacon({solids:m, fine, ground}) {
  // Four granite steps around the bronze, on the loop in the pedestrian graph.
  const x = -166.3, z = 46, y = ground(x,z);
  for (let i=0;i<4;i++) {
    const size = 9.1-i*.64;
    m.box(x,y-.5+i*.145,z,size,1.7,size,i===3 ? '#cdad94' : '#b6b2ac');
  }
  const top = y+.785;
  // Carved, irregular profiles seen from the library axis (east looking west).
  function bronze(outline, depth, center, color) {
    const ring = outline.map(([u,v]) => [z-u,top+v]);
    const g = new Batch();
    g.slab(ring,center-depth/2,center+depth/2,color);
    const shape = g.finish();
    // (z,x,y) -> (x,y,z)
    shape.rotateZ(-Math.PI/2).rotateX(-Math.PI/2).translate(x,0,0);
    m.add(shape,color);
  }
  bronze([[-2.25,0],[-1.36,0],[-1.15,1.51],[-1.93,1.83],[-2.34,1.2]],1.24,0,'#60483b');
  bronze([[1.13,0],[2.28,0],[2.32,1.34],[1.04,1.81]],1.13,0,'#533f34');
  bronze([[-2.1,1.66],[-1.56,2.15],[1.34,1.61],[1.9,1.42],[1.54,2.32],
    [-.98,2.79],[-2,2.64]],1.04,0,'#725440');
  bronze([[-2.98,1.39],[-2.36,1.24],[-1.55,1.97],[-2.36,2.51]],1.38,.09,'#483935');
  bronze([[1.14,1.64],[2.02,1.44],[3.14,2.55],[2.58,3.1],[1.84,2.39],[1.3,2.5]],1.33,.1,'#604738');
  if (fine) bronze([[1.37,1.73],[1.87,1.59],[2.63,2.33],[1.52,2.12]],.35,.73,'#89674f');
}

function avenue(site) {
  const { solids:m, sampler, ground, fine } = site;
  const pave = (x1,x2,z1,z2,y,color) =>
    m.paving(sampler,[[x1,z1],[x1,z2],[x2,z2],[x2,z1]],y,color);
  const [start,end,north,south] = mallStrip;
  pave(...forecourt,.29,'#d7cbb9');
  pave(start,52,north,south,.29,'#d6b69e');
  pave(52,end,north,south,.29,'#d7cbb9');
  for (const z of [33.2,54.2]) {
    pave(-141.9,52,z-2.25,z+2.25,.32,'#e1d6bf');
    for (let i=0;i<18;i++) {
      const x = -135+i*10.5;
      if (Math.abs(x+90)<3 || Math.abs(x+40)<3 || Math.abs(x+12)<3 ||
          Math.abs(x-25)<3 || Math.abs(x-39)<3) continue;
      const y = ground(x,z);
      pave(x-3.6,x+3.6,z-1.42,z+1.42,.39,'#819874');
      if (fine) {
        const side = z<40 ? 1 : -1;
        m.box(x,y+.54,z+side*1.4,5.6,.32,.4,stone);
        m.box(x,y+.73,z+side*1.4,5.66,.1,.46,'#ac8364');
      }
    }
  }
  for (const z of [36.2,50.8]) pave(-141.8,52,z,z+.42,.34,stone);
  if (fine) {
    for (let x=-139;x<82;x+=10.5) pave(x,x+.29,36.65,50.75,.33,'#ece0cf');
    for (const z of [38,48.9]) pave(-140,52,z,z+.25,.34,'#b59684');
    for (const x of [-180,-174,-158,-152,-146]) pave(x,x+.22,31,61,.33,'#b5a794');
    for (const z of [34,40,52,58]) pave(-190,-142,z,z+.22,.34,'#b5a794');
    for (const z of [37.3,50.2]) {
      for (const x of [-132,-100.5,-69,-37.5,-6,15,46.5]) {
        const y = ground(x,z);
        m.box(x,y+.58,z,.22,.72,.22,metal);
        site.lights.box(x,y+.99,z,.24,.2,.24,trim);
      }
    }
  }
  // Pergola behind the three mapped reflecting basins.
  for (let x=-182;x<=-149;x+=5.5) m.box(x,101.42,21.7,.48,6.5,.48,stone);
  m.box(-165.5,104.68,21.7,33.7,.44,.7,stone);
  if (fine) for (let i=0;i<24;i++) m.box(-182+i*1.42,105,22.8,.25,.24,3.85,trim);
}

export function build(site) {
  library(site);
  avenue(site);
  beacon(site);
  if (site.fine) {
    for (const z of [43,49.8]) site.lights.box(-186.9,105.16,z,7.4,.12,.2,trim);
  }
}
