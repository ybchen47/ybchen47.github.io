// Use the same terrain and Three.js resolver as test-landmarks.mjs.
import assert from 'node:assert/strict';
import { routes, stops } from '../js/tour/routes.js';
import { timeline, returnFlight } from '../js/tour/flight.js';
import { AppleMapController } from '../js/cameraController.js';
import { PerspectiveCamera } from 'three';
import { hkSeason } from '../js/vegetation/scene.js';

export function checkExperiences(sampler,bldgs) {
  for (const [iso,season] of [
    ['2026-02-28T15:59Z','winter'],['2026-02-28T16:00Z','spring'],
    ['2026-05-31T16:00Z','summer'],['2026-08-31T16:00Z','autumn'],
    ['2026-11-30T16:00Z','winter'],
  ]) assert.equal(hkSeason(new Date(iso)),season);
  assert.equal(new Set(routes.colleges.ids).size,9);
  assert.equal(routes.campus.ids.at(-1),'harbour');
  const initial={x:40,z:40,y:sampler.sampleRaw(40,40),pitch:.0005,azimuth:0,distance:2150};
  // A tap during a high crossing must not pull the camera down to the ground.
  class TestController extends AppleMapController { _bindEvents() {} }
  const ctrl=new TestController(new PerspectiveCamera(42,1.5,2,12000),null,sampler);
  const flight=timeline(['station'],initial,sampler,1.5,1,false)[0];
  const pose=flight.at(flight.arrival/2);
  ctrl.setTourPose(pose);
  for(let i=0;i<60;i++) ctrl.update(i*1000/60,1/60);
  assert.deepEqual(ctrl.current,pose,'tap retains the in-flight view');
  const back=returnFlight(ctrl.current,initial);
  assert.deepEqual(back.at(0),pose);
  assert.ok(back.duration>0 && back.duration<=2.4);
  for (let i=1;i<=60;i++) {
    const p=back.at(i/60);
    assert.ok(Math.abs(p.x-initial.x)<Math.abs(ctrl.current.x-initial.x));
    ctrl.setTourPose(p);
  }
  for (const key of Object.keys(initial)) {
    assert.ok(Math.abs(ctrl.current[key]-initial[key])<1e-6,'return flight: '+key);
  }
  const wrap=returnFlight({...pose,azimuth:Math.PI-.1},{...initial,azimuth:-Math.PI+.1});
  assert.ok(Math.abs(wrap.at(.5).azimuth-Math.PI)<1e-6,'shortest turn across north');
  ctrl.setTourPose(pose);
  ctrl.flyTo({...initial,pitchRad:initial.pitch,durationMs:0});
  ctrl.update(performance.now(),1/60);
  for (const key of Object.keys(initial)) {
    assert.ok(Math.abs(ctrl.current[key]-initial[key])<1e-6,'navigation resumes: '+key);
  }
  let samples=0, closest=Infinity;
  for (const {ids} of Object.values(routes)) {
    for (const id of ids) {
      const s=stops[id];
      assert.ok(s.zh && s.en && s.description);
      assert.match(new URL(s.source).hostname,/\.cuhk\.edu\.hk$/);
    }
    for (const aspect of [390/844,1000/680,844/390]) {
      for (const s of timeline(ids,initial,sampler,aspect,1,true)) {
        assert.equal(s.start,s.arrival);
        assert.deepEqual(s.at(s.start),s.at(s.end));
      }
      let last = initial;
      for (const s of timeline(ids,initial,sampler,aspect,1,false)) {
        const start=s.at(s.start);
        for (const k of ['x','y','z','pitch','distance']) assert.ok(Math.abs(start[k]-last[k])<1e-6);
        assert.ok(Math.abs(Math.cos(start.azimuth-last.azimuth)-1)<1e-6);
        for(let i=0;i<=120;i++) {
          const p=s.at(s.start+(s.end-s.start)*i/120);
          const r=p.distance*Math.sin(p.pitch);
          const x=p.x+r*Math.sin(p.azimuth),z=p.z+r*Math.cos(p.azimuth);
          const y=p.y+p.distance*Math.cos(p.pitch);
          const near=Math.max(2,Math.min(50,p.distance*.02));
          const gap=y-near-Math.max(bldgs.cameraFloor(x,z,1),sampler.sampleRaw(x,z)+14);
          assert.ok(gap>0,s.id+' clearance '+gap);
          closest=Math.min(closest,gap);
          samples++;
        }
        last=s.at(s.end);
      }
    }
  }
  console.log('Tour passed:',samples,'samples, minimum clearance above safety floor',closest.toFixed(1),'m. HKT season boundaries passed.');
}

// Run the deferred layer against the same triangle mesh as the application.
export async function checkVegetation({sampler,terrain,scene,camera,bytes}) {
  const {createVegetation}=await import('../js/vegetation/scene.js');
  const originalFetch=globalThis.fetch;
  const colors=terrain.terrainMesh.geometry.attributes.color.array;
  const initial=colors.slice();
  try {
    globalThis.innerHeight=680;
    globalThis.fetch=async url=>{
      assert.ok(url.pathname.endsWith('/data/trees.bin'));
      return new Response(bytes);
    };
    const plants=await createVegetation({sampler,terrain,scene},()=>{});
    plants.configure(true,'spring');
    const group=scene.getObjectByName('CampusVegetation');
    assert.equal(group.children.length,5);
    const far=group.getObjectByName('Distant crowns');
    const mid=group.getObjectByName('Mid crowns');
    const trunks=group.getObjectByName('Trunks');
    assert.ok(far.isPoints && mid.isInstancedMesh);
    assert.ok(group.children.every(m=>(m.isInstancedMesh || m===far) && !m.castShadow));
    assert.ok(colors.some((c,i)=>c!==initial[i]));
    const draw=(distance,saving=false)=>{
      camera.position.set(210,120+distance,-127);
      camera.lookAt(210,120,-128);
      camera.updateMatrixWorld();
      plants.update(camera,saving,0,1);
      return group.children.reduce((n,m)=>n+(m.isPoints ? m.geometry.drawRange.count : m.count),0);
    };
    const count=draw(330);
    assert.ok(count>0);
    const canopy=group.getObjectByName('Canopy');
    const oldColor=canopy.instanceColor.array.slice(0,3);
    const version=canopy.instanceMatrix.version;
    draw(330);
    assert.equal(canopy.instanceMatrix.version,version,'static view reuses instances');
    plants.configure(true,'winter');
    assert.equal(draw(330),count);
    assert.notDeepEqual(canopy.instanceColor.array.slice(0,3),oldColor);
    assert.ok(draw(330,true)<count);
    draw(820);
    assert.ok(mid.count>0 && trunks.count===0);
    const distantCount=draw(2150);
    assert.equal(distantCount,far.geometry.drawRange.count);
    assert.ok(distantCount>1400 && distantCount<1900);
    assert.equal(draw(4600),far.geometry.drawRange.count);
    assert.ok(far.visible && !mid.visible && !trunks.visible);
    assert.ok(draw(2150,true)<distantCount && far.visible);
    assert.equal(draw(2150),distantCount);
    const versionFar=far.geometry.attributes.position.version;
    draw(2150);
    assert.equal(far.geometry.attributes.position.version,versionFar);
    assert.equal(draw(330),count);
    plants.configure(false,'winter');
    assert.equal(group.visible,false);
    assert.deepEqual(colors,initial);
    console.log('Vegetation passed: instance reuse, seasonal colors, power saving, distance and ground restoration.');
  } finally {
    globalThis.fetch=originalFetch;
    delete globalThis.innerHeight;
  }
}
