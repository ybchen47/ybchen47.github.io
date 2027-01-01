import { routes } from './routes.js';
import { timeline } from './flight.js';
import { createPanel } from './panel.js';

export function createTour({campus,mapCtrl,layout,layers,loop,stopFollowBus}) {
  const reduced = matchMedia('(prefers-reduced-motion: reduce)');
  let saved, id, shots, index, time, playing, frameTime, listeners, entry;
  const panel = createPanel({start,exit});
  const total = () => shots.at(-1).end;

  function plan(first) {
    shots = timeline(routes[id].ids,saved,campus.sampler,campus.camera.aspect,mapCtrl.exaggeration,reduced.matches);
    // A shared start flies from the saved camera. Discard that one-off
    // approach after arrival so rewinding always follows the normal route.
    entry = first>0 && !reduced.matches ? {
      first,
      shot:timeline([shots[first].id],saved,campus.sampler,campus.camera.aspect,mapCtrl.exaggeration,false)[0],
    } : null;
  }
  function reframe() {
    const shot = shots[index];
    const flying = time<shot.arrival;
    const fraction = flying ? (time-shot.start)/(shot.arrival-shot.start)
      : (time-shot.arrival)/(shot.end-shot.arrival);
    plan(entry?.first);
    const next = shots[index];
    seek(flying ? next.start+fraction*(next.arrival-next.start) : next.arrival+fraction*(next.end-next.arrival));
  }
  function start(route, first) {
    if (saved || layers.driverView?.isActive()) return;
    loop.takeOverOpening();
    id = route;
    saved = {...mapCtrl.current};
    plan(first);
    campus.bldgs.setHovered(null);
    listeners = new AbortController();
    const opts = {signal:listeners.signal,capture:true};
    const take = () => exit(true);
    const stage = document.querySelector('#map-stage');
    for (const event of ['pointerdown','wheel','touchstart','gesturestart']) {
      stage.addEventListener(event,take,{...opts,passive:true});
    }
    window.addEventListener('hashchange',take,opts);
    window.addEventListener('resize',reframe,{signal:listeners.signal});
    reduced.addEventListener('change',reframe,opts);
    document.addEventListener('visibilitychange',()=>{
      frameTime=null; // Exclude time spent away without stranding a touch user on pause.
    },opts);
    window.addEventListener('keydown',e=>{
      if (e.key==='Escape') {
        e.preventDefault();
        e.stopImmediatePropagation();
        exit();
      } else if (e.code==='Space' && e.target.tagName!=='BUTTON') {
        e.preventDefault();
        if (!e.repeat) toggle();
      } else if (['ArrowLeft','ArrowRight'].includes(e.key)) {
        e.preventDefault();
        skip(e.key==='ArrowLeft' ? -1 : 1);
      }
    },opts);
    panel.enter();
    playing = true;
    seek(shots[first].start);
    loop.invalidateLayout();
  }
  function exit(takeOver=false) {
    if (!saved) return;
    listeners.abort();
    if (!takeOver) mapCtrl.setTourPose(saved);
    else {
      if (layers.followedBus && !layers.driverView?.isActive()) stopFollowBus();
      layers.locate?.onUserManualInteract();
    }
    saved = null;
    panel.leave(takeOver);
    if (!takeOver) layout.resetOffset();
    loop.invalidateLayout();
  }
  function draw() {
    const i = shots.findIndex(s=>time<s.end);
    index = i<0 ? shots.length-1 : i;
    const s = shots[index];
    if (entry && (index!==entry.first || time>=s.arrival)) entry=null;
    mapCtrl.setTourPose(entry ? entry.shot.at(entry.shot.arrival*(time-s.start)/(s.arrival-s.start)) : s.at(time));
    panel.paint(index);
  }
  function seek(t) {
    time = Math.min(total(),Math.max(0,t));
    if (time>=total()) playing = false;
    frameTime = null;
    draw();
    loop.invalidateScene();
  }
  function skip(step) {
    const s = shots[index+step];
    if (s) seek(s.arrival);
  }
  function toggle() {
    playing = !playing;
    seek(time>=total() ? 0 : time);
  }
  function update(now) {
    if (!playing || document.hidden) return;
    if (frameTime!=null) time = Math.min(total(),time+(now-frameTime)/1000);
    frameTime = now;
    if (time>=total()) playing=false;
    draw();
  }
  return {
    open:panel.open, update, exit,
    get active() { return !!saved; },
    get moving() { return playing && time<shots[index].arrival; },
    get offset() { return panel.offset; },
  };
}
