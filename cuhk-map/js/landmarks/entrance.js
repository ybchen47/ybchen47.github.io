import * as THREE from 'three';
import { stone } from './kit.js';
import { pillars } from './overview.js';

function tablet({group,ground,solids:m,fine}) {
  const x = -402.2, z = 205, yaw = -.35, y = ground(x,z)+.48;
  m.box(x,y-.3,z,3.6,1.6,.85,'#a8a296',yaw);
  m.box(x,y+1.4,z,6.4,1.97,.66,stone,yaw);
  if (!fine) return;
  const canvas = document.createElement('canvas');
  canvas.width = 768;
  canvas.height = 192;
  const ctx = canvas.getContext('2d');
  ctx.fillStyle = '#524032';
  ctx.textAlign = 'center';
  ctx.font = 'bold 80px "Songti TC",serif';
  ctx.fillText('香 港 中 文 大 學',384,102,700);
  ctx.font = 'bold 30px Georgia,serif';
  ctx.fillText('THE CHINESE UNIVERSITY OF HONG KONG',384,158,718);
  const map = new THREE.CanvasTexture(canvas);
  map.colorSpace = THREE.SRGBColorSpace;
  const face = new THREE.Mesh(new THREE.PlaneGeometry(6.2,1.65),
    new THREE.MeshStandardMaterial({map, alphaTest:.3}));
  face.rotation.y = yaw;
  face.position.set(x+.34*Math.sin(yaw),y+1.4,z+.34*Math.cos(yaw));
  group.add(face);
}

export function build(site) {
  pillars(site);
  tablet(site);
}
