import * as THREE from 'three';
import { metal, stone } from './kit.js';
import { reflectingPool, tower } from './overview.js';

function harmony(site) {
  const {group,solids:m} = site;
  const {x,z,deck} = reflectingPool(site);
  for (let i=0;i<4;i++) {
    const width = 16.5-i*.7;
    m.box(x,deck-1.66-i*.146,z+2+i*.39,width,3.3,.46,i%2 ? '#afa99d' : stone);
  }
  // Slender steel colonnade and glazed shelter on the west side.
  const px = x-6, pz = z+1.68;
  for (const dx of [-2.55,2.55]) for (const dz of [-1.23,1.23]) {
    m.column(px+dx,deck+1.61,pz+dz,.108,.108,3.95,metal);
  }
  m.box(px,deck+.38,pz,4.5,.36,.68,stone);
  for (const dx of [-1.7,1.7]) m.box(px+dx,deck+.05,pz,.32,.58,.55,metal);
  for (const dz of [-1.42,1.42]) m.box(px,deck+3.51,pz+dz,6.6,.22,.14,metal);
  for (let i=-3;i<=3;i++) m.box(px+i,deck+3.62,pz,.11,.16,3.6,metal);
  const roof = new THREE.Mesh(new THREE.BoxGeometry(6.6,.09,3.6),
    new THREE.MeshStandardMaterial({color:'#a0d4da',transparent:true,opacity:.57,depthWrite:false}));
  roof.position.set(px,deck+3.74,pz);
  group.add(roof);
}

export function build(site) {
  tower(site);
  harmony(site);
}
