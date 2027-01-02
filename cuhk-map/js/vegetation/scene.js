import { prepareCover, tint } from './cover.js';
import { distantCrowns } from './distant.js';
import * as THREE from 'three';
import { mergeVertices } from 'three/addons/BufferGeometryUtils.js';

// Evergreen canopy, sunny foliage, cool foliage, flower, woodland floor, open meadow nuance.
const palette = {
  spring:['#80a67e','#a3b77b','#789986','#dcaebd','#8bac82','#c9dbbe'],
  summer:['#598a68','#90aa65','#558575','#93a476','#769a74','#b8cfaf'],
  autumn:['#7e9666','#a7a368','#658779','#b28d5f','#95a178','#d0d4b7'],
  winter:['#738c76','#98a17b','#708e83','#9f9876','#8b9c86','#c2d0be'],
};
const month = new Intl.DateTimeFormat('en-US',{month:'numeric',timeZone:'Asia/Hong_Kong'});
export function hkSeason(date=new Date()) {
  const m = +month.format(date);
  return m>=12 || m<=2 ? 'winter' : m<=5 ? 'spring' : m<=8 ? 'summer' : 'autumn';
}

// Packed in scripts/build-trees.mjs. The only elevation source is the live
// graded mesh. The banyan grows from the cut-out in the New Asia terrace.
function readSites(buffer,sampler) {
  const sites = [], v = new DataView(buffer);
  for (let i=0;i<v.byteLength;i+=8) {
    const x=v.getInt16(i,true)/10,z=v.getInt16(i+2,true)/10;
    const flags=v.getUint8(i+5);
    sites.push({x,z,y:sampler.sampleRaw(x,z),h:v.getUint8(i+4)/10,kind:flags&127,
      priority:flags>=128,tint:v.getUint8(i+6),angle:v.getUint8(i+7)/256*Math.PI*2});
  }
  sites.push({x:310.3,z:-188.78,y:sampler.sampleRaw(305.5,-185.3)+.74,
    h:10,kind:0,priority:true,tint:38,angle:2});
  // Stable, nested density sets. Do not bias the visible set by tint.
  for (let i=0; i<sites.length; i++) {
    const t=sites[i];
    t.rank=t.priority ? 0 : (Math.imul(i+1,0x9e3779b1)>>>0)/4294967296;
  }
  return sites;
}

// A soft, static woodland footprint stays visible at overview scale. Restore
// the exact source colors when disabled, without touching the contour shader.
async function groundCover(terrain,sites,grid,initialSeason) {
  const {color,position,aTerrainInfo}=terrain.terrainMesh.geometry.attributes;
  const original=color.array.slice();
  const info=aTerrainInfo ? aTerrainInfo.array : null;
  const cols=Math.round((position.getX(position.count-1)-grid.xMin)/grid.step)+1;
  const initial=new THREE.Color(palette[initialSeason][4]);
  const initialMeadow=new THREE.Color(palette[initialSeason][5]);
  const cover=await prepareCover(sites,original,grid,cols,initial.toArray(),info,initialMeadow.toArray());
  return (shade, meadow)=>{
    if (shade && cover.colors && initial.equals(shade)) {
      color.array.set(cover.colors);
    } else {
      color.array.set(original);
      if (shade) tint(color.array,cover.weights,shade.toArray(),info,meadow ? meadow.toArray() : null);
    }
    cover.colors=null;
    color.needsUpdate=true;
  };
}

export async function createVegetation(campus,invalidate,season="auto") {
  const response = await fetch(new URL('../../data/trees.bin?v=2',import.meta.url));
  if (!response.ok) throw new Error('Tree plan '+response.status);
  const sites = readSites(await response.arrayBuffer(),campus.sampler);
  const tintGround = await groundCover(campus.terrain,sites,campus.sampler.grid,season==='auto'?hkSeason():season);
  const group = new THREE.Group();
  group.name = 'CampusVegetation';
  campus.scene.add(group);
  const foliage = new THREE.MeshStandardMaterial({roughness:1,flatShading:true,vertexColors:true});
  const wood = new THREE.MeshStandardMaterial({color:'#79654e',roughness:1,vertexColors:true});
  function bakeVerticalAo(geometry, bottomRgb, topRgb, midRgb = null) {
    const pos = geometry.attributes.position;
    let yMin = Infinity, yMax = -Infinity;
    for (let i = 0; i < pos.count; i++) {
      const y = pos.getY(i);
      if (y < yMin) yMin = y;
      if (y > yMax) yMax = y;
    }
    const span = Math.max(1e-4, yMax - yMin);
    const cols = new Float32Array(pos.count * 3);
    for (let i = 0; i < pos.count; i++) {
      const t = (pos.getY(i) - yMin) / span;
      let r, g, b;
      if (midRgb) {
        if (t < 0.45) {
          const u = t / 0.45;
          r = bottomRgb[0] + (midRgb[0] - bottomRgb[0]) * u;
          g = bottomRgb[1] + (midRgb[1] - bottomRgb[1]) * u;
          b = bottomRgb[2] + (midRgb[2] - bottomRgb[2]) * u;
        } else {
          const u = (t - 0.45) / 0.55;
          r = midRgb[0] + (topRgb[0] - midRgb[0]) * u;
          g = midRgb[1] + (topRgb[1] - midRgb[1]) * u;
          b = midRgb[2] + (topRgb[2] - midRgb[2]) * u;
        }
      } else {
        const u = t * t * (3 - 2 * t);
        r = bottomRgb[0] + (topRgb[0] - bottomRgb[0]) * u;
        g = bottomRgb[1] + (topRgb[1] - bottomRgb[1]) * u;
        b = bottomRgb[2] + (topRgb[2] - bottomRgb[2]) * u;
      }
      cols[i * 3] = r;
      cols[i * 3 + 1] = g;
      cols[i * 3 + 2] = b;
    }
    geometry.setAttribute('color', new THREE.BufferAttribute(cols, 3));
    return geometry;
  }
  function batch(name,geometry,material) {
    const mesh = new THREE.InstancedMesh(geometry,material,sites.length);
    mesh.name=name;
    mesh.count=0;
    mesh.instanceMatrix.setUsage(THREE.DynamicDrawUsage);
    mesh.raycast=()=>{};
    mesh.frustumCulled=false; // culled per tree before upload
    mesh.receiveShadow=true;
    mesh.castShadow=false;
    group.add(mesh);
    return mesh;
  }
  // Flat shading permits sharing the same vertices on adjacent faces.
  function canopy(name,geometry) {
    geometry.deleteAttribute('normal');
    geometry.deleteAttribute('uv');
    const indexed=mergeVertices(geometry);
    indexed.computeVertexNormals();
    bakeVerticalAo(indexed, [0.76, 0.80, 0.86], [1.02, 1.02, 1.0]);
    return batch(name,indexed,foliage);
  }
  const distant=distantCrowns(campus,sites.length);
  const middle=canopy('Mid crowns',new THREE.IcosahedronGeometry(1));
  const leaves=canopy('Canopy',new THREE.DodecahedronGeometry(1));
  const cypress=batch('Cypress',bakeVerticalAo(new THREE.CylinderGeometry(.12,1,2,7), [0.74, 0.78, 0.84], [1.02, 1.02, 1.0]),foliage);
  const trunks=batch('Trunks',bakeVerticalAo(new THREE.CylinderGeometry(.72,1,1,5,1,true), [0.60, 0.63, 0.68], [0.72, 0.74, 0.79], [0.95, 0.95, 0.95]),wood);
  const batches=group.children.slice();
  group.add(distant.points);
  const matrix=new THREE.Matrix4(),scale=new THREE.Vector3(),point=new THREE.Vector3();
  const bounds = new THREE.Sphere(point,1);
  const frustum=new THREE.Frustum(), proj=new THREE.Matrix4(), last=new THREE.Matrix4();
  let enabled,mode,dirty=true,prevSaving,prevExag,prevHeight,timer;
  function configure(on,season) {
    enabled=on;
    group.visible=on;
    mode=season;
    clearTimeout(timer);
    dirty=true;
    if (!on) {
      campus.ao?.setTrees(null);
      return tintGround(null);
    }
    campus.ao?.setTrees(sites);
    if (mode==='auto') {
      const now=Date.now();
      const untilMidnight=86400000-(now+28800000)%86400000;
      timer=setTimeout(()=>{configure(true,'auto');invalidate();},untilMidnight+1000);
    }
    const colors=palette[mode==='auto'?hkSeason():mode].map(c=>new THREE.Color(c));
    for (const tree of sites) {
      const {kind,tint}=tree;
      const which=kind===4 ? 3 : kind===3 ? 2 : tint%3;
      tree.color=colors[which].clone().multiplyScalar(.84+.31*tint/255);
    }
    tintGround(colors[4], colors[5]);
  }
  function update(camera,saving,night,exag) {
    if (!enabled) return;
    distant.light(night);
    foliage.emissive.setRGB(.009*night,.019*night,.023*night);
    proj.multiplyMatrices(camera.projectionMatrix,camera.matrixWorldInverse);
    if (!dirty && last.equals(proj) && prevSaving===saving && prevExag===exag && prevHeight===innerHeight) return;
    dirty=false;
    last.copy(proj);
    prevSaving=saving;
    prevExag=exag;
    prevHeight=innerHeight;
    frustum.setFromProjectionMatrix(proj);
    for (const mesh of batches) mesh.count=0;
    const focal=innerHeight*.5*camera.projectionMatrix.elements[5];
    const quality=saving ? .74 : 1;
    const density=saving ? .5 : 1;
    const smooth=THREE.MathUtils.smoothstep;
    for (const t of sites) {
      const {x,z,h,kind,angle,rank}=t;
      if (rank>=density) continue;
      const y=t.y*exag;
      point.set(x,y+h*.55,z);
      bounds.radius=h*.65;
      if (!frustum.intersectsSphere(bounds)) continue;
      const dist=Math.max(1,point.distanceTo(camera.position));
      // A pixel budget with a distance cap keeps a large desktop monitor
      // from promoting the entire mountain to the most expensive level.
      const pixels=h*focal/dist;
      const size=quality*Math.min(pixels,6800/dist);
      const keep=.30+.35*smooth(size,5,8)+.35*smooth(size,11,16);
      if (rank>=keep*density) continue;
      // Grow additional trees into view. Permanent trees retain full size.
      const fade=rank<.30*density ? 1 : smooth(keep,rank/density,Math.min(1,rank/density+.095));
      const height=h*fade;
      const bush=kind===2;
      const radius=height*(bush ? .64 : kind===1 ? .31 : kind===3 ? .23 : .41);
      const detail=size+(t.tint/255-.5)*1.4;
      if (detail<6.2) {
        distant.add(x,y+height*.56,z,radius,t.color);
        continue;
      }
      const full=detail>=12;
      const mesh=full ? (kind===3 ? cypress : leaves) : middle;
      // Simpler crowns taper to the ground in place of subpixel trunks.
      const ry=height*(!full ? .55 : bush ? .54 : kind===0||kind===4 ? .34 : .4);
      matrix.makeRotationY(angle).scale(scale.set(radius,ry,radius*(.78+.21*t.tint/255)))
        .setPosition(x,y+height-ry,z);
      mesh.setMatrixAt(mesh.count,matrix);
      mesh.setColorAt(mesh.count++,t.color);
      if (full && !bush) {
        const r=height*.029;
        trunks.setMatrixAt(trunks.count++,matrix.makeScale(r,height*.64+1,r).setPosition(x,y+height*.32-.5,z));
      }
    }
    distant.finish();
    for (const mesh of batches) {
      mesh.visible=mesh.count>0;
      if (!mesh.count) continue;
      for (const a of [mesh.instanceMatrix,mesh.instanceColor]) if (a) {
        a.clearUpdateRanges();
        a.addUpdateRange(0,mesh.count*a.itemSize);
        a.needsUpdate=true;
      }
    }
  }
  return {configure,update};
}
