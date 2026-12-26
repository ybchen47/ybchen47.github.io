import * as THREE from 'three';
import { parts, shell, createHeadlightBeamGeometry, getSharedHeadlightMaterial } from './transitModels.js';

const SPACING = 22.6;
const CARS = 9;
const SPEED = 22;
const BRAKE = 16;
const DWELL = 14;
const railY = .72;
const silver = '#e0e6ed', navy = '#172e44', red = '#ca2c42', blue = '#4aaddb';

// One shared mesh per car style, in metres. The cab faces local +Z.
function carriage(cab, tail, pantograph) {
  const { add, box, rod, finish } = parts();
  const front = cab ? 10.25 : 10.96;
  const mid = (front - 10.96) / 2;
  const length = front + 10.96;
  add(shell([[.72,1.36,-10.95,front,.18],[1.08,1.53,-10.96,front,.21],
    [3.40,1.53,-10.96,front,.25],[3.84,1.44,-10.94,front,.32],
    [4.04,1.18,-10.89,front-.03,.34]]),silver);
  box(navy,0,.64,mid,2.56,.50,length-.64);
  box('#424f5d',0,2.05,-11.14,2.26,2.94,.47);
  for (const z of [-7.7,7.7]) {
    box(navy,0,.4,z,2.56,.59,2.75);
    for (const side of [-1,1]) {
      for (const offset of [-.9,.9]) {
        add(new THREE.CylinderGeometry(.41,.41,.23,12).rotateZ(Math.PI/2),
          '#303e50',side*1.19,.41,z+offset);
      }
    }
  }
  for (const side of [-1,1]) {
    const x=side*1.53;
    box(red,x,1.63,mid,.034,.24,length-.46);
    box(blue,x,3.42,mid,.032,.1,length-.5);
    // A slim red roof edge keeps the silver cars distinct from platform roofs overhead.
    box(red,side*1.28,3.98,mid,.24,.1,length-.54);
    box(navy,x,2.61,mid,.03,1.18,length-.62);
    for (let i=0; i<5; i++) {
      const z=mid+(i-2)*4.18;
      box('#a4b5c6',x,2.21,z,.075,2.37,1.76);
      for (const dz of [-.4,.4]) box(navy,x,2.56,z+dz,.088,1.19,.64);
      box('#405368',x,2.2,z,.091,2.33,.039);
      if (i<4) box(silver,x,2.6,z+2.09,.056,1.24,.076);
    }
  }
  box('#839aae',0,4.05,mid,1.38,.07,length-.68);
  for (const z of [-6,6]) {
    box('#bdcbd8',0,4.18,z,2.15,.31,4.2);
    for (let i=-2;i<=2;i++) box('#8495a4',0,4.35,z+i*.41,1.68,.045,.16);
  }
  if (pantograph) {
    for (const x of [-.44,.44]) {
      rod(navy,[x,4.08,-1.4],[x,4.75,1.1],.066);
      rod(navy,[x,4.75,1.1],[x,5.22,-.55],.06);
    }
    box('#45596d',0,5.23,-.55,2.03,.09,.18);
  }
  if (cab) {
    add(shell([[.68,1.22,9.7,11,.3],[1.38,1.54,9.7,11.28,.58],
      [3.32,1.54,9.7,11.04,.55],[4.05,1.2,9.7,10.45,.34]]),red);
    add(shell([[1.22,1.17,10.42,11.36,.38],[1.88,1.43,10.38,11.35,.45],
      [3.36,1.44,10.18,11.12,.46],[3.89,1.13,10.15,10.73,.26]]),navy);
    box('#426684',0,2.72,11.23,2.08,1.17,.06,-.153);
    box('#ffb651',0,3.48,11.08,1.32,.14,.06,-.45);
    for(const x of [-.93,.93]) box(tail?'#ff4050':'#fff8d1',x,1.68,11.34,.49,.20,.07);
  }
  return finish();
}

// Use the paired through tracks at University, excluding short sidings.
// Extend each north end along its own branch until the map boundary.
function tracks(rails, sampler) {
  const lines = rails.filter(line => line.some(([x,z])=>Math.hypot(x-340,z-625)<10));
  return lines.map(line => {
    const points = line[0][1] < line.at(-1)[1] ? [...line] : [...line].reverse();
    const used = new Set([line]);
    while (true) {
      const [x,z] = points[0];
      const segment = rails.filter(r => !used.has(r) && r[0][0]===x && r[0][1]===z && r.at(-1)[1]<z)
        .sort((a,b)=>a.at(-1)[1]-b.at(-1)[1])[0];
      if (!segment) break;
      used.add(segment);
      points.unshift(...segment.slice(1).reverse());
    }
    const dist=[0];
    let nearest=Infinity, station=0;
    points.forEach(([x,z],i)=>{
      if(i) dist.push(dist[i-1]+Math.hypot(x-points[i-1][0],z-points[i-1][1]));
      const delta=Math.hypot(x-340,z-625);
      if(delta<nearest) { nearest=delta; station=dist[i]; }
    });
    function sample(d,out,exag=1) {
      let a=0,b=dist.length-1;
      while(b-a>1) {
        const k=(a+b)>>1;
        if(dist[k]<d) a=k; else b=k;
      }
      const t=THREE.MathUtils.clamp((d-dist[a])/(dist[b]-dist[a]||1),0,1);
      const x=THREE.MathUtils.lerp(points[a][0],points[b][0],t);
      const z=THREE.MathUtils.lerp(points[a][1],points[b][1],t);
      return out.set(x,sampler.sampleRaw(x,z)*exag+railY,z);
    }
    return {sample,station,length:dist.at(-1),x:sample(station,new THREE.Vector3()).x};
  }).sort((a,b)=>a.x-b.x);
}

// Signed position about the station, with constant acceleration on either side
// of the dwell. Each bogie follows the arc independently through the bend.
function run(t) {
  const ramp = Math.min(t,BRAKE);
  return SPEED*(ramp*ramp/(2*BRAKE)+t-ramp);
}

export function buildEastRail(rails,sampler) {
  const group = new THREE.Group();
  group.name = 'EastRail';
  const paths = tracks(rails,sampler);
  const material = new THREE.MeshStandardMaterial({vertexColors:true,roughness:.54,metalness:.12});
  const bodies = [carriage(true,false,false),carriage(false,false,false),
    carriage(false,false,true),carriage(true,true,false)];
  const trains=[];
  const trainBeams = [];
  const trainBeamGeo = createHeadlightBeamGeometry(4.2, 18.0, 11.2, 0.25);
  const trainBeamMat = getSharedHeadlightMaterial();
  const a=new THREE.Vector3(), b=new THREE.Vector3(), centre=new THREE.Vector3();
  const station = new THREE.Vector3();
  const platforms=[];
  // A single curved pick target spans the track gap as well as both platforms.
  const stationTarget = new THREE.InstancedMesh(
    new THREE.BoxGeometry(8,5.5,10.2).translate(0,2.6,0),
    new THREE.MeshBasicMaterial({visible:false}), paths.length * 22);
  group.add(stationTarget);
  let exag=1;
  let liveMode = false;
  let liveSynced = false;
  // Track recent & upcoming arrival timestamps (ms) per direction: 0 = UP (northbound), 1 = DOWN (southbound)
  const liveArrivals = [[], []];
  for(const [index,path] of paths.entries()) {
    // The west track carries northbound trains (left-hand running).
    const dir = index===0 ? -1 : 1;
    station.add(path.sample(path.station,centre));
    const platform = parts();
    // Local +X points to the east of the southbound track.
    platform.box('#9aaab6',dir*3.82,-.06,0,3.52,2.48,10.1);
    platform.box('#f7f3e8',dir*3.82,1.21,0,3.55,.12,10.1);
    platform.box('#efb440',dir*2.43,1.28,0,.26,.035,10.02);
    platform.box('#618ba4',dir*2.16,1.75,0,.09,.92,9.96);
    platform.box('#e8f4f8',dir*2.16,2.22,0,.13,.12,9.96);
    platform.box('#57758d',dir*4.76,3.16,0,.24,3.8,.26);
    platform.box('#c9e8f5',dir*4.48,5.16,0,2.96,.30,10.08);
    platform.box(blue,dir*3,5.05,0,.12,.38,10.06);
    platform.box('#83b6cd',dir*4.74,5.33,0,.75,.055,10.03);
    const canopy = new THREE.InstancedMesh(platform.finish(),material,22);
    canopy.name='UniversityPlatform';
    platforms.push(canopy);
    group.add(canopy);
    const before = (dir===1?path.station:path.length-path.station)+CARS*SPACING/2;
    const period = (path.length+CARS*SPACING)/SPEED+BRAKE+DWELL;
    for (let n=0;n<2;n++) {
      const cars = Array.from({length:CARS},(_,j)=>{
        const type = j===0?0:j===CARS-1?3:j===2||j===6?2:1;
        const mesh = new THREE.Mesh(bodies[type],material);
        mesh.name='EastRailCar';
        if (j === 0) {
          const beam = new THREE.Mesh(trainBeamGeo, trainBeamMat);
          beam.name = 'TrainHeadlightCone';
          beam.renderOrder = 10;
          beam.visible = false;
          mesh.add(beam);
          trainBeams.push(beam);
        }
        group.add(mesh);
        return mesh;
      });
      trains.push({cars,path,dir,index,slot:n,period,start:before/SPEED+BRAKE/2,
        clock:n*period/2+(index===0?-6:-46)});
    }
  }
  station.divideScalar(paths.length || 1);
  const section = new THREE.Object3D();
  function setExaggeration(value) {
    exag=value;
    station.y=sampler.sampleRaw(station.x,station.z)*exag+6;
    platforms.forEach((mesh,i)=>{
      const path=paths[i];
      for(let k=0;k<mesh.count;k++){
        const d=path.station+(k-mesh.count/2)*10;
        path.sample(d,a,exag);
        path.sample(d+10,b,exag);
        section.position.lerpVectors(a,b,.5);
        section.lookAt(b);
        section.updateMatrix();
        mesh.setMatrixAt(k,section.matrix);
        section.translateX(i===0?-1.95:1.95);
        stationTarget.setMatrixAt(i*mesh.count+k,section.matrix);
      }
      mesh.instanceMatrix.needsUpdate=true;
      mesh.computeBoundingSphere();
    });
    stationTarget.computeBoundingSphere();
  }
  function setLiveMode(enabled) {
    liveMode = Boolean(enabled);
    if (!liveMode) liveSynced = false;
  }

  function setLiveSchedule(feed) {
    if (!feed || feed.error) {
      liveSynced = false;
      return;
    }
    const now = Date.now();
    const dirs = [feed.up || [], feed.down || []];
    for (let idx = 0; idx < 2; idx++) {
      // Keep trains that recently departed (within 120s) so they smoothly exit the map
      const kept = liveArrivals[idx].filter((arrMs) => arrMs >= now - 120000 && arrMs <= now + 15000);
      for (const item of dirs[idx]) {
        const arrMs = item.isDeparture ? item.etaMs - DWELL * 1000 : item.etaMs;
        if (!kept.some((existing) => Math.abs(existing - arrMs) < 45000)) {
          kept.push(arrMs);
        }
      }
      kept.sort((a, b) => a - b);
      liveArrivals[idx] = kept.slice(0, 4);
    }
    liveSynced = true;
  }

  function update(dt) {
    const nowMs = Date.now();
    for(const train of trains) {
      const {cars,path,dir,index,slot,period,start}=train;
      let t;
      if (liveMode && liveSynced) {
        const list = liveArrivals[index] || [];
        // Pick trains currently within visible track window (or approaching)
        const visibleList = list.filter((arrMs) => {
          const dtSec = (nowMs - arrMs) * 0.001;
          return dtSec >= -start - 15 && dtSec <= period - start + 15;
        });
        const arrMs = visibleList[slot];
        if (arrMs === undefined) {
          for (const car of cars) car.visible = false;
          continue;
        }
        t = (nowMs - arrMs) * 0.001;
        train.clock = t;
      } else {
        train.clock=(train.clock+Math.min(dt,.1)+start+period)%period-start;
        t=train.clock;
      }
      const offset=t<0?-run(-t):run(Math.max(0,t-DWELL));
      for (const [i,car] of cars.entries()) {
        const d=path.station+dir*(offset+((CARS-1)/2-i)*SPACING);
        car.visible=d>=8 && d<=path.length-8;
        if (!car.visible) continue;
        path.sample(d-7.7,a,exag);
        path.sample(d+7.7,b,exag);
        path.sample(d,centre,exag);
        car.position.lerpVectors(a,b,.5);
        car.position.y=Math.max(car.position.y,centre.y);
        const forward=i===CARS-1?-dir:dir;
        centre.subVectors(b,a).multiplyScalar(forward).add(car.position);
        car.lookAt(centre);
      }
    }
  }
  function setNightFactor(t) {
    const f = Math.max(0, Math.min(1, t || 0));
    const show = f > 0.15;
    trainBeamMat.opacity = show ? ((f - 0.15) / 0.85) * 0.68 : 0.0;
    for (const beam of trainBeams) beam.visible = show;
  }

  setExaggeration(1);
  update(0);
  return {group,station,platforms,stationTarget,update,setExaggeration,setLiveMode,setLiveSchedule,setNightFactor};
}
