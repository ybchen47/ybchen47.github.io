// Called by test-landmarks.mjs after installing its vendored Three.js resolver.
import assert from 'node:assert/strict';
import { waterFeatures, bedHeight, waterKind } from '../js/waterGrid.js';
import { harbourSurface } from '../js/waterSurface.js';
import { CLASSIC_LIGHTING } from '../js/lighting.js';

function along(points, interval, check) {
  for (let i=1; i<points.length; i++) {
    const [x,z] = points[i-1], [u,v] = points[i];
    const n = Math.max(1,Math.ceil(Math.hypot(u-x,v-z)/interval));
    for (let j=0; j<=n; j++) check(x+(u-x)*j/n,z+(v-z)*j/n);
  }
}

export function checkWater({features, before, grid, sampler, landmarks, THREE}) {
  const { coast, zMin, step } = grid;
  const { group, water, lakeMesh } = landmarks;
  const sea = harbourSurface(water,grid);
  const pos = sea.geometry.attributes.position;
  assert.equal(pos.count,grid.rows*2);
  for (let r=0; r<grid.rows; r++) {
    assert.equal(pos.getX(2*r),coast[r]);
    assert.equal(pos.getX(2*r+1),grid.xMin+grid.width);
    assert.equal(pos.getZ(2*r),zMin+r*step);
    assert.equal(pos.getZ(2*r+1),zMin+r*step);
  }
  const seaLine = Array.from(coast,(x,i) => [x,zMin+i*step]);
  along(seaLine,.25,(x,z) => assert.equal(sampler.sampleRaw(x,z),0,'harbour bed'));
  const basins = waterFeatures(features);
  const surfaces = group.children.filter(o => o.name.startsWith('Water/'));
  assert.equal(surfaces.length,basins.length);
  let bytes = 0;
  for (const [i,f] of basins.entries()) {
    const mesh = surfaces[i], h = bedHeight(f)+.09;
    assert.equal(mesh.name,'Water/'+waterKind(f));
    assert.equal(mesh.position.y,h);
    along([...f.o,f.o[0]],.25,(x,z) => {
      const clearance = h-sampler.sampleRaw(x,z);
      assert.ok(clearance>.08 && (clearance<.10 || mesh.children.length && clearance<1),
        'exposed edge or intrusion at '+[x,z]);
    });
    const field = mesh.material.uniforms.uBank.value;
    assert.equal(field.format,THREE.RedFormat);
    assert.equal(field.generateMipmaps,false);
    assert.ok(field.image.data.some(v => v>32));
    bytes += field.image.data.byteLength;
  }
  assert.ok(bytes < 128*1024);
  for (const mesh of [...surfaces,sea]) {
    const attr = mesh.geometry.attributes.position;
    for (let i=0; i<attr.count; i++) assert.ok(Math.abs(attr.getY(i)-attr.getY(0))<1e-5);
    assert.equal(mesh.castShadow,false);
    const center = new THREE.Box3().setFromObject(mesh).getCenter(new THREE.Vector3());
    const ray = new THREE.Raycaster(center.setY(500),new THREE.Vector3(0,-1,0));
    assert.equal(ray.intersectObject(mesh,true).length,0);
  }
  for (const key of ['campus','highway','service','rail']) {
    for (const line of features.roads[key]) along(line,1,(x,z) => {
      assert.equal(sampler.sampleRaw(x,z),before.sampleRaw(x,z),key+' at '+[x,z]);
    });
  }
  const u = lakeMesh.material.uniforms;
  assert.equal(sea.material.uniforms.uDeep,water.sea.uDeep);
  assert.notEqual(u.uDeep.value.getHex(),group.getObjectByName('Water/pool').material.uniforms.uDeep.value.getHex());
  water.update(.025,false);
  assert.equal(u.uTime.value,.025);
  water.update(.05,true);
  assert.equal(u.uTime.value,.025);
  assert.equal(u.uStill.value,1);
  water.setLighting({...CLASSIC_LIGHTING,altDeg:1});
  assert.equal(u.uWarm.value,1);
  water.setLighting({...CLASSIC_LIGHTING,altDeg:-30,nightFactor:1});
  assert.ok(u.uDeep.value.b > u.uDeep.value.g && u.uDeep.value.g > u.uDeep.value.r);
  water.setLighting(CLASSIC_LIGHTING);
  water.update(0,false);
  console.log('Water passed:',basins.length,'level basins,',coast.length,'coastal samples,',bytes,'field bytes, road and rail heights, power and lighting.');
}
