import { perfMark, perfMeasure } from './mapPerformance.js';

// Small entry points only. Defer both scene extensions until the opening ends.
export function bindExperiences(options) {
  const {campus,loop,layers} = options;
  const start = document.querySelector('#campus-tour');
  const plants = document.querySelector('#vegetation');
  const season = document.querySelector('#tree-season');
  const valid = value => [...season.options].some(o=>o.value===value);
  try {
    plants.checked = localStorage.getItem('cuhk.trees') !== 'off';
    const saved = localStorage.getItem('cuhk.treeSeason');
    if (valid(saved)) season.value=saved;
  } catch { /* optional storage */ }
  season.disabled=!plants.checked;
  let ready=false, tour, vegetation, loading;
  async function loadTrees() {
    perfMark('cuhk:vegetation:start');
    const {createVegetation} = await import('./vegetation/scene.js');
    const scene = await createVegetation(campus,loop.invalidateScene,season.value);
    perfMark('cuhk:vegetation:end');
    perfMeasure('cuhk:vegetation','cuhk:vegetation:start','cuhk:vegetation:end');
    return scene;
  }
  async function configure(event) {
    season.disabled=!plants.checked;
    if (event) try {
      localStorage.setItem('cuhk.trees',plants.checked?'on':'off');
      localStorage.setItem('cuhk.treeSeason',season.value);
    } catch { /* private session */ }
    if (!ready) return;
    if (plants.checked && !vegetation) {
      try {
        loading ??= loadTrees();
        vegetation = await loading;
      } catch (error) {
        loading=null;
        plants.checked=false;
        season.disabled=true;
        plants.title='未能載入植被，請重試';
        console.warn('Vegetation unavailable',error);
        return;
      }
    }
    vegetation?.configure(plants.checked,season.value);
    loop.invalidateScene();
  }
  async function open(id,stop) {
    if (layers.driverView?.isActive() || start.hasAttribute('aria-busy')) return;
    start.setAttribute('aria-busy','true');
    try {
      tour ??= (await import('./tour/controller.js')).createTour(options);
      if (!layers.driverView?.isActive()) tour.open(id,stop);
    } catch(error) {
      start.title='未能載入導覽，請重試';
      console.warn('Tour unavailable',error);
    } finally { start.removeAttribute('aria-busy'); }
  }
  start.onclick=()=>open();
  plants.onchange=season.onchange=configure;
  return {
    ready() {
      ready=true;
      const q = new URLSearchParams(location.search);
      if (q.has('tour') && !/^#(route|q)=/.test(location.hash)) open(q.get('tour'),q.get('stop'));
      // Let the overview landmarks get the first landing frame.
      if (plants.checked) requestAnimationFrame(()=>{ if (plants.checked && !loading) configure(); });
    },
    get tour(){ return tour; },
    get vegetation(){ return vegetation; },
  };
}
