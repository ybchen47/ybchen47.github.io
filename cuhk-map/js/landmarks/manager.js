import * as THREE from 'three';
import { mall, pillars, ridge, tank } from './overview.js';
import { Batch } from './kit.js';

// The existing footprint and water layers serve as LOD 0 and as a fallback
// while loading. Each site retains at most three immutable, lazily built levels.
export function createDetails({ landmarks, bldgs, sampler, ao }, invalidate, shadows) {
  const material = new THREE.MeshStandardMaterial({ vertexColors:true, roughness:.86 });
  ao?.patchLandmarkMaterial(material);
  const lamps = new THREE.MeshStandardMaterial({ color:'#f6dca1', emissive:'#ffd395' });
  const sites = [
    ['University Mall', -79,107,45,140, () => import('./central.js'), mall],
    ['Lake Ad Excellentiam', 258,6,473,104, () => import('./lake.js')],
    ['New Asia', 238,154,-133,112, () => import('./newAsia.js'), ridge],
    ['Main Entrance', -406,96,195,25, () => import('./entrance.js'), pillars],
    ['Station campus', 465,54,399,83, () => import('./east.js')],
  ].map(([name,x,y,z,r,load,overview]) => ({
    name, bounds:new THREE.Sphere(new THREE.Vector3(x,y,z),r),
    load, overview, levels:[], level:-1,
  }));
  const frustum = new THREE.Frustum(), projection = new THREE.Matrix4();
  const ground = sampler.sampleRaw;

  const tankBase = ground(tank.x,tank.z);
  bldgs.setLandmarkFloor((x,z,exag) => {
    const dx = Math.max(0,Math.abs(x-tank.x)-tank.width/2);
    const dz = Math.max(0,Math.abs(z-tank.z)-tank.depth/2);
    return Math.max(0,tankBase*exag+tank.height+8-2*Math.hypot(dx,dz));
  });

  function build(site, level) {
    const group = new THREE.Group(), buildings = new Map();
    const solids = new Batch(), lights = new Batch();
    group.name = site.name + ' LOD ' + level;
    function building(id, model) {
      const mesh = bldgs.campusById.get(id);
      if (!mesh) return;
      const batch = new Batch();
      model(batch, mesh.userData.building, mesh.userData.collegeColor, mesh.userData.site);
      buildings.set(mesh, batch.finish());
    }
    const model = level ? site.model : site.overview;
    model({ group, ground, sampler, material, solids, lights, building,
      fine:level === 2, water:landmarks.water });
    if (solids.indices.length) {
      const mesh = new THREE.Mesh(solids.finish(), material);
      mesh.castShadow = mesh.receiveShadow = true;
      group.add(mesh);
    }
    if (lights.indices.length) group.add(new THREE.Mesh(lights.finish(), lamps));
    group.matrixAutoUpdate = false;
    return { group, buildings };
  }

  function switchLevel(site, level) {
    if (level === site.level) return;
    const before = site.levels[site.level];
    if (level || site.overview) site.levels[level] ??= build(site,level);
    const next = site.levels[level];
    if (before) {
      landmarks.group.remove(before.group);
      for (const mesh of before.buildings.keys()) {
        if (!next?.buildings.has(mesh)) bldgs.setDetail(mesh,null);
      }
    }
    if (next) {
      landmarks.group.add(next.group);
      for (const [mesh,g] of next.buildings) bldgs.setDetail(mesh,g);
    }
    site.level = level;
    if (before || next) shadows();
  }

  function update(camera, saving, night) {
    lamps.emissiveIntensity = night * 1.9;
    material.emissive.setRGB(.009*night,.016*night,.028*night);
    frustum.setFromProjectionMatrix(projection.multiplyMatrices(camera.projectionMatrix, camera.matrixWorldInverse));
    for (const site of sites) {
      if (site.failed) continue;
      const distance = site.bounds.distanceToPoint(camera.position);
      const near = (saving ? 240 : 340) + (site.level === 2 ? 50 : 0);
      const far = (saving ? 750 : 1040) + (site.level > 0 ? 100 : 0);
      const level = distance > far ? 0 : distance < near ? 2 : 1;
      // Retain nearby off-screen casters, but don't fetch a hidden district.
      if (level && !frustum.intersectsSphere(site.bounds)) continue;
      if (level && !site.model) {
        site.pending ??= site.load().then(module => {
          site.model = module.build;
          invalidate();
        }).catch(error => {
          site.failed = true;
          console.warn(site.name, error);
        });
        continue;
      }
      try { switchLevel(site,level); }
      catch (error) {
        site.failed = true;
        console.warn(site.name, error);
      }
    }
  }
  return { update };
}
