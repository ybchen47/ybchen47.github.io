import * as THREE from 'three';
import { mergeGeometries } from 'three/addons/BufferGeometryUtils.js';
import { paintSign, SIGN_HEIGHT, SIGN_WIDTH } from './stopSign.js';

// The original Object3D roots still own their picking boxes and poses.
// Only visible instances are packed. Live timetables may grow the fleet.
export function batch(parent, geometry, material, name, order=0) {
  let mesh, capacity=0;
  return (items, frustum, radius, write) => {
    if (items.length>capacity) {
      if (mesh) {
        parent.remove(mesh);
        mesh.dispose();
      }
      capacity=Math.max(items.length,capacity*2);
      mesh=new THREE.InstancedMesh(geometry,material,capacity);
      mesh.name=name;
      mesh.renderOrder=order;
      mesh.frustumCulled=false;
      mesh.raycast=()=>{};
      mesh.instanceMatrix.setUsage(THREE.DynamicDrawUsage);
      parent.add(mesh);
    }
    if (!mesh) return;
    mesh.count=0;
    for (const item of items) {
      const {root}=item;
      if (!root.visible) continue;
      bounds.center.copy(root.position);
      bounds.radius=radius;
      if (!frustum.intersectsSphere(bounds)) continue;
      root.updateMatrix();
      mesh.setMatrixAt(mesh.count,root.matrix);
      write?.(mesh,mesh.count,item);
      mesh.count++;
    }
    mesh.visible=mesh.count>0;
    if (mesh.visible) {
      mesh.instanceMatrix.needsUpdate=true;
      if (mesh.instanceColor) mesh.instanceColor.needsUpdate=true;
    }
  };
}
const bounds=new THREE.Sphere();

// Keep both faces at their native resolution. One padded atlas per 16 stops
// stays below 2048px, including the small transparent gutter around each sign.
export function signPages(parent) {
  const pages=[];
  const tileW=SIGN_WIDTH+8, tileH=SIGN_HEIGHT+8;
  const scratch=globalThis.document?.createElement('canvas');
  function page() {
    const atlas=document.createElement('canvas');
    atlas.width=tileW*4;
    atlas.height=tileH*4;
    const map=new THREE.CanvasTexture(atlas);
    map.colorSpace=THREE.SRGBColorSpace;
    map.anisotropy=4;
    const material=new THREE.MeshBasicMaterial({map,alphaTest:.5,toneMapped:false});
    const y=8.08-(SIGN_HEIGHT/2-126)*.015;
    const plane=new THREE.PlaneGeometry(SIGN_WIDTH*.015,SIGN_HEIGHT*.015).translate(0,y,.17);
    const faces=mergeGeometries([plane,plane.clone().rotateY(Math.PI)]);
    const uv=faces.attributes.uv;
    for (let i=0;i<uv.count;i++) {
      uv.setXY(i,(4+uv.getX(i)*SIGN_WIDTH)/atlas.width,(4+uv.getY(i)*SIGN_HEIGHT)/atlas.height);
    }
    const offset=new THREE.InstancedBufferAttribute(new Float32Array(32),2);
    faces.setAttribute('atlasOffset',offset);
    material.onBeforeCompile=shader=>{
      shader.vertexShader='attribute vec2 atlasOffset;\n'+shader.vertexShader.replace(
        '#include <uv_vertex>', '#include <uv_vertex>\nvMapUv += atlasOffset;');
    };
    const draw=batch(parent,faces,material,'Stop plates');
    const items=[];
    return {
      items,
      add(root,stop) {
        const x=items.length%4, row=Math.floor(items.length/4);
        paintSign(scratch,stop,1);
        atlas.getContext('2d').drawImage(scratch,x*tileW+4,row*tileH+4);
        items.push({root,u:x/4,v:(3-row)/4});
      },
      update(frustum) {
        draw(items,frustum,12,(_,i,item)=>offset.setXY(i,item.u,item.v));
        offset.needsUpdate=true;
      },
    };
  }
  return {
    add(root,stop) {
      if (!scratch?.getContext) return;
      if (!pages.length || pages.at(-1).items.length===16) pages.push(page());
      pages.at(-1).add(root,stop);
    },
    update(frustum) { for (const p of pages) p.update(frustum); },
  };
}

// Rebuild only the small index list on route or category changes. Each
// stop type shares its highlight and opacity; the draped vertices never move.
export function stopRings(parent,stops) {
  return [false,true].map(mini=>{
    const items=[...stops.values()].filter(s=>s.isMinibusStop===mini);
    if (!items.length) return null;
    const geometry=mergeGeometries(items.map(s=>s.ring));
    for (const item of items) {
      item.ringCount=item.ring.index.count;
      item.ring=null;
    }
    const all=geometry.index.array.slice();
    const material=new THREE.MeshBasicMaterial({
      transparent:true,side:THREE.DoubleSide,depthWrite:false,forceSinglePass:true,
    });
    const mesh=new THREE.Mesh(geometry,material);
    mesh.name='Stop rings';
    mesh.position.y=.48;
    mesh.renderOrder=10;
    parent.add(mesh);
    return {
      mesh, mini,
      show(color,selected) {
        material.color.copy(color);
        material.opacity=selected ? .94 : .52;
        let start=0, count=0;
        for (const item of items) {
          const end=start+item.ringCount;
          if (item.pin.visible) {
            geometry.index.array.set(all.subarray(start,end),count);
            count+=end-start;
          }
          start=end;
        }
        geometry.setDrawRange(0,count);
        geometry.index.needsUpdate=true;
        mesh.visible=count>0;
      },
    };
  }).filter(Boolean);
}
