import assert from 'node:assert/strict';
import { prepareBands } from '../js/openingBands.js';
import { openingWork } from '../js/openingWork.js';
import { createFleet } from '../js/transitModels.js';

export function checkStartup(THREE) {
  const positions = new Float32Array(600 * 9);
  const indices = Uint32Array.from({length: 1800}, (_, i) => i);
  for (let i = 0; i < indices.length; i++) {
    positions[i*3] = 2000 - Math.floor(i/3)*3 + i%3;
    positions[i*3+2] = i%3;
  }
  const buffer = {positions, indices};
  prepareBands(buffer);
  assert.equal(buffer.indices, indices, 'keep the original transferable buffer');
  assert.equal(new Set(indices).size, indices.length);
  assert.equal(buffer.openingBands.at(-1), indices.length);
  for (let i = 0; i < indices.length; i+=3) {
    assert.equal(indices[i]%3, 0);
    assert.equal(indices[i+1], indices[i]+1);
    assert.equal(indices[i+2], indices[i]+2);
    const band = Math.min(31, Math.floor(positions[indices[i]*3]/980*20));
    assert.ok(i >= (buffer.openingBands[band-1] ?? 0) && i < buffer.openingBands[band]);
  }
  const group = new THREE.Group(), geometry = new THREE.BufferGeometry();
  geometry.userData.openingBands = buffer.openingBands;
  group.add(new THREE.Mesh(geometry));
  let ratio = 2;
  const renderer = {
    getPixelRatio: () => ratio, setPixelRatio: value => { ratio = value; },
    extensions: { has: () => false },
  };
  const frame = () => openingWork({terrain:{group},roads:{group:new THREE.Group()},renderer});
  const start = frame();
  start(.21);
  assert.equal(ratio, 1.5);
  const partial = geometry.drawRange.count;
  assert.ok(partial > 0 && partial < indices.length);
  start(.46);
  assert.ok(geometry.drawRange.count > partial);
  start(1); // Interrupted by user input.
  assert.equal(geometry.drawRange.count, Infinity);
  assert.equal(ratio, 2);
  const full = frame();
  let count = 0;
  for (let i = 0; i <= 90; i++) {
    full(i/100);
    assert.ok(geometry.drawRange.count >= count);
    count = geometry.drawRange.count;
  }
  assert.equal(count, Infinity);
  assert.equal(ratio, 2);

  const fleet = new THREE.Group(), vehicle = createFleet(fleet);
  const frustum = new THREE.Frustum();
  const first = vehicle(false, new THREE.Color('red'));
  const visible = name => fleet.children.filter(m => m.visible && m.name === name)
    .reduce((total,m) => total + m.count, 0);
  vehicle.update(frustum);
  assert.equal(visible('Vehicle bodies'), 1);
  assert.equal(visible('HeadlightCone'), 0);
  vehicle(false, new THREE.Color('blue')).position.x = 4;
  vehicle(true, new THREE.Color('green'));
  vehicle.setNightFactor(1);
  vehicle.update(frustum);
  assert.equal(visible('Vehicle bodies'), 3);
  assert.equal(visible('HeadlightCone'), 3);
  first.visible = false;
  vehicle.update(frustum);
  assert.equal(visible('Vehicle bodies'), 2);
  assert.equal(visible('Route roofs'), 2);
  assert.equal(visible('HeadlightCone'), 2);
  const roof = fleet.getObjectByName('Route roofs');
  assert.equal(roof.instanceMatrix.array[12], 4);
  assert.equal(roof.instanceColor.getZ(0), 1);
  console.log('Opening bands, resolution recovery and vehicle batches passed.');
}

export async function checkTransitStartup(THREE, data, sampler) {
  const {buildShuttleSystem} = await import('../js/buses.js');
  const shuttle = await buildShuttleSystem(data, sampler);
  const camera = new THREE.OrthographicCamera(-2500,2500,2500,-2500,1,8000);
  camera.position.set(0,4000,1);
  camera.lookAt(0,0,0);
  camera.updateMatrixWorld();
  const instances = name => {
    let count = 0;
    shuttle.group.traverseVisible(mesh => { if (mesh.name === name) count += mesh.count; });
    return count;
  };
  const check = () => {
    shuttle.update(0);
    shuttle.orientSigns(camera);
    assert.ok(!shuttle.updateBatches(camera,false));
    for (const [name,targets] of [['Vehicle bodies',shuttle.busPickMeshes],['Stop hardware',shuttle.stopPickMeshes]]) {
      assert.equal(instances(name),targets.filter(hit => hit.parent.visible).length,name);
    }
  };
  shuttle.setPaused(true);
  shuttle.orientSigns(camera);
  assert.equal(shuttle.updateBatches(camera,true),true);
  assert.equal(instances('Stop hardware'),data.shuttleStops.length);
  assert.equal(instances('Vehicle bodies'),0);
  check();
  assert.ok(instances('Vehicle bodies')>0);
  shuttle.setActiveRoute('1');
  check();
  assert.ok(instances('Stop hardware')<data.shuttleStops.length);
  shuttle.setVisible(false);
  shuttle.setStopsVisible(false);
  check();
  shuttle.setActiveRoute(null);
  shuttle.setVisible(true);
  shuttle.setStopsVisible(true);
  check();
  console.log('Shuttle startup, stop filtering and pick targets passed.');
}
