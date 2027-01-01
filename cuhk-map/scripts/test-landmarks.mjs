// Run with Node >=22.15. Use the vendored Three.js build and the real graded DTM.
// Only the entrance inscription needs a canvas. No WebGL context is required.
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { registerHooks } from 'node:module';

const root = new URL('../', import.meta.url);
const json = file => JSON.parse(readFileSync(new URL(file, root), 'utf8'));
const map = readFileSync(new URL('index.html', root), 'utf8').match(/<script type="importmap">([\s\S]*?)<\/script>/)[1];
const { imports } = JSON.parse(map);
registerHooks({
  resolve(id, context, next) {
    if (id === 'three') return next(new URL(imports.three, root).href, context);
    if (id.startsWith('three/addons/')) {
      return next(new URL(id.replace('three/addons/', imports['three/addons/']), root).href, context);
    }
    return next(id, context);
  },
});
const THREE = await import('three');
const { gradeRoadCorridors, upsampleTerrain, benchRoadCarriageways, createTerrainSampler } = await import('../js/terrain.js');
const { buildBuildings } = await import('../js/buildings.js');
const { buildLandmarks } = await import('../js/landmarks.js');
const { createDetails } = await import('../js/landmarks/manager.js');
globalThis.document = { createElement(tag) {
  assert.equal(tag, 'canvas');
  return { getContext: () => ({ fillText() {} }) };
} };

const features = json('data/features.json');
const raw = json('data/terrain.json');
const grid = upsampleTerrain(gradeRoadCorridors(raw, features.roads), 2);
const { gradeWater, waterFeatures } = await import('../js/waterGrid.js');
const { checkWater } = await import('./water-assertions.mjs');
const display = benchRoadCarriageways(grid, raw, features.roads, features.buildings);
const before = createTerrainSampler({...display,heights:display.heights.slice()});
gradeWater(display,waterFeatures(features),features.roads);
const sampler = createTerrainSampler(display);
const bldgs = buildBuildings(features, sampler, 1);
const landmarks = buildLandmarks(features, sampler);
checkWater({features,before,grid:display,sampler,landmarks,THREE});
const west = bldgs.campusById.get('r10266054');
const cast = (x,z) => new THREE.Raycaster(new THREE.Vector3(x,500,z),new THREE.Vector3(0,-1,0));
assert.equal(cast(-267,-259).intersectObject(west,false).length,0,'WS pool exposed');
assert.ok(cast(-269.8,-272.2).intersectObject(west,false).length,'WS roof pick');
const original = new Map(bldgs.campusMeshes.map(mesh => [mesh,mesh.geometry]));
const camera = new THREE.PerspectiveCamera(42, 1.5, 2, 12000);
let shadows = 0;
const manager = createDetails({ landmarks, bldgs, sampler }, () => {}, () => shadows++);
const update = () => manager.update(camera, false, .8);

async function view(x, z, distance, name, level) {
  const y = sampler.sampleRaw(x,z);
  camera.position.set(x,y+distance,z+.01);
  camera.lookAt(x,y,z);
  camera.updateMatrixWorld();
  const target = name + ' LOD ' + level;
  for (let i=0; i<100; i++) {
    update();
    const group = landmarks.group.getObjectByName(target);
    if (group) {
      const prev = shadows;
      update();
      assert.equal(shadows,prev,'stable LOD should reuse shadows');
      return group;
    }
    await new Promise(resolve => setTimeout(resolve, 2));
  }
  assert.fail('Missing ' + target);
}

function checkGeometry(g) {
  for (const {array} of Object.values(g.attributes)) assert.ok(array.every(Number.isFinite));
  if (g.index) assert.ok(g.index.array.every(i => i < g.attributes.position.count));
}

const ids = ['w134410449','w1072300300','w697781253','w201907977','w201907981','r2712284'];
assert.equal(bldgs.campusMeshes.length, features.meta.campusBuildingCount);
assert.ok(bldgs.cameraFloor(170,-85,1) > sampler.sampleRaw(170,-85)+37);
for (const [name,x,z,items] of [
  ['University Mall',-168,46,ids.slice(0,2)],
  ['Main Entrance',-407,195,[]],
  ['New Asia',240,-141,[]],
  ['Lake Ad Excellentiam',247,435,ids.slice(2,3)],
  ['Station campus',458,401,ids.slice(3)],
]) {
  const first = bldgs.campusById.get(items[0]);
  if (first) bldgs.setSelected(items[0]);
  const mid = await view(x,z,650,name,1);
  const near = await view(x,z,160,name,2);
  assert.notEqual(near,mid);
  if (name === 'New Asia') {
    const pool = near.getObjectByName('Water/harmony');
    assert.equal(pool.material,mid.getObjectByName('Water/harmony').material);
    assert.equal(pool.geometry,mid.getObjectByName('Water/harmony').geometry);
    assert.equal(cast(305,-190).intersectObject(pool,false).length,0);
  }
  near.traverse(obj => { if (obj.geometry) checkGeometry(obj.geometry); });
  for (const id of items) {
    const mesh = bldgs.campusById.get(id);
    assert.equal(mesh.userData.building.id,id);
    assert.ok(original.has(mesh) && mesh.material.vertexColors);
    assert.notEqual(original.get(mesh),mesh.geometry);
    checkGeometry(mesh.geometry);
    if (id !== 'w697781253') assert.ok(mesh.geometry.attributes.aRoofGap.array.some(v => v >= 2));
    const {cx,cz} = mesh.userData.building;
    const ray = new THREE.Raycaster(new THREE.Vector3(cx,500,cz), new THREE.Vector3(0,-1,0));
    assert.ok(ray.intersectObject(mesh,false).length, 'pick ' + id);
  }
  assert.equal(await view(x,z,650,name,1),mid);
  assert.equal(await view(x,z,160,name,2),near);
  await view(0,0,2150,'University Mall',0);
  if (first) {
    assert.equal(bldgs.getSelectedBuilding(),first.userData.building);
    assert.equal(first.material.emissiveIntensity,.42);
    bldgs.setSelected(null);
  }
  for (const [mesh,g] of original) assert.equal(mesh.geometry,g);
  assert.equal(landmarks.lakeMesh.material.vertexColors,false);
}
console.log('Landmarks passed: 5 districts, 3 LODs, 6 pickable meshes, selection, geometry and shadow reuse.');
const { checkExperiences } = await import('./experience-assertions.mjs');
checkExperiences(sampler,bldgs);
const {buildTerrain}=await import('../js/terrain.js');
const {checkVegetation}=await import('./experience-assertions.mjs');
await checkVegetation({
  terrain:buildTerrain(display,grid,null,landmarks.water),sampler,camera,
  scene:new THREE.Scene(),bytes:readFileSync(new URL('data/trees.bin',root)),
});

// Both path builders clip the same convex patches before terrain subdivision.
// Verify that the two adjoining rectangles neither duplicate nor lose an edge.
const {outsideMall,forecourt,avenue}=await import('../js/mallPaving.js');
function area(poly) {
  let sum=0;
  for (let i=0;i<poly.length;i++) {
    const [x,z]=poly[i], [u,v]=poly.at(i-1);
    sum+=x*v-z*u;
  }
  return Math.abs(sum)/2;
}
let remaining=0;
const trim=outsideMall(poly=>{remaining+=area(poly);});
trim([[-210,25],[100,25],[100,75],[-210,75]]);
const rectArea=([x,u,z,v])=>(u-x)*(v-z);
assert.ok(Math.abs(remaining+rectArea(forecourt)+rectArea(avenue)-310*50)<1e-5);
remaining=0;
trim([[-150,36],[-133,37],[-138,45],[-170,42]]);
assert.equal(remaining,0);
trim([[0,50],[2,50],[2,65],[0,65]]);
assert.ok(Math.abs(remaining-2*(65-avenue[3]))<1e-5);
console.log('University Mall passed: continuous paving, crossing paths and exterior stair ends.');

delete globalThis.document;
const {checkStartup,checkTransitStartup} = await import('./startup-assertions.mjs');
checkStartup(THREE);
await checkTransitStartup(THREE,{...json('data/shuttle.json'),buildings:features.buildings},sampler);
