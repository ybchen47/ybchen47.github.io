import { routes } from './routes.js';
import { timeline, returnFlight } from './flight.js';
import { createPanel } from './panel.js';

export function createTour({campus,mapCtrl,layout,layers,loop,stopFollowBus,collapseDrawer}) {
  const reduced = matchMedia('(prefers-reduced-motion: reduce)');
  let saved, id, shots, index, time, playing, frameTime, listeners, entry;
  let returning, homeOffset;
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
    if (returning) {
      if (reduced.matches) exit();
      return;
    }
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
    homeOffset = campus.camera.view?.offsetY ?? 0;
    plan(first);
    campus.bldgs.setHovered(null);
    listeners = new AbortController();
    const opts = {signal:listeners.signal,capture:true};
    const take = () => exit(true);
    const stage = document.querySelector('#map-stage');
    function takeView() {
      layout.retainOffset();
      take();
    }
    for (const event of ['pointerdown','wheel','touchstart','gesturestart']) {
      // Let picking see that this press began in a tour before taking over.
      stage.addEventListener(event,takeView,{...opts,capture:event!=='pointerdown',passive:true});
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
      } else if (returning) {
        return;
      } else if (e.code==='Space' && e.target.tagName!=='BUTTON') {
        e.preventDefault();
        if (!e.repeat) toggle();
      } else if (['ArrowLeft','ArrowRight'].includes(e.key)) {
        e.preventDefault();
        skip(e.key==='ArrowLeft' ? -1 : 1);
      }
    },opts);
    panel.enter();
    collapseDrawer(true);
    playing = true;
    seek(shots[first].start);
    loop.invalidateLayout();
  }
  function exit(takeOver=false) {
    if (!saved) return;
    if (!takeOver && !reduced.matches) {
      if (returning) return;
      returning = {
        ...returnFlight(mapCtrl.current,saved),
        offset:campus.camera.view?.offsetY ?? 0, progress:0,
      };
      playing=true;
      frameTime=null;
      panel.paint(null,false);
      return;
    }
    finish(takeOver);
  }
  function finish(takeOver=false) {
    listeners.abort();
    playing=false;
    returning=null;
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
  function draw(t) {
    // Hold the last frame with the caption and takeover controls still active.
    time = Math.min(total(),Math.max(0,t));
    if (time>=total()) playing=false;
    const i = shots.findIndex(s=>time<s.end);
    index = i<0 ? shots.length-1 : i;
    const s = shots[index];
    if (entry && (index!==entry.first || time>=s.arrival)) entry=null;
    mapCtrl.setTourPose(entry ? entry.shot.at(entry.shot.arrival*(time-s.start)/(s.arrival-s.start)) : s.at(time));
    // The arrival pose frames the subject, including on a shared start or skip.
    panel.paint(time >= s.arrival ? index : null, reduced.matches);
  }
  function seek(t) {
    frameTime = null;
    draw(t);
    loop.invalidateScene();
  }
  function skip(step) {
    const s = shots[index+step];
    if (s) seek(s.arrival);
  }
  function toggle() {
    playing = !playing;
    seek(time);
  }
  function update(now) {
    if (!playing || document.hidden) return;
    const elapsed=frameTime==null ? 0 : (now-frameTime)/1000;
    frameTime = now;
    if (returning) {
      returning.progress+=Math.min(elapsed,.1)/returning.duration;
      if (returning.progress>=1) return finish();
      mapCtrl.setTourPose(returning.at(returning.progress));
      return;
    }
    draw(time+elapsed);
  }
  return {
    open:panel.open, update, exit,
    get active() { return !!saved; },
    get moving() { return playing && (!!returning || time<shots[index].arrival); },
    get offset() {
      if (!returning) return panel.offset;
      const {offset,progress:t}=returning;
      return offset+(homeOffset-offset)*t*t*(3-2*t);
    },
  };
}
