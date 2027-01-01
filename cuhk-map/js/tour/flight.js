import { stops } from './routes.js';

const rad = Math.PI/180;
const ease = t => t*t*(3-2*t);
const mix = (a,b,t) => a+(b-a)*t;
const delta = a => Math.atan2(Math.sin(a),Math.cos(a));

function shot(id, sampler, aspect, exag) {
  const s = stops[id];
  const distance = s.distance*Math.min(1.65,Math.max(1,Math.sqrt(1/aspect)));
  const from = {
    x:s.x, z:s.z, y:sampler.sample(s.x,s.z,exag)+s.y,
    distance, pitch:s.pitch*rad, azimuth:s.heading*rad,
  };
  const to = {...from};
  switch (s.motion) {
    case 'orbit': to.azimuth += 23*rad; break;
    case 'in': from.distance *= 1.22; break;
    case 'out': to.distance *= 1.23; break;
    case 'overhead': to.pitch = 6*rad; break;
  }
  return {from,to};
}

// Ease both ends of each shot. Interpolate radius in log space for a smooth
// zoom, choosing the short way around north. Long transfers climb before
// crossing the ridge, with the live terrain / roof guard as the final limit.
function pose(a,b,f,lift=0) {
  const t = ease(f);
  const arc = 4*t*(1-t);
  return {
    x:mix(a.x,b.x,t),z:mix(a.z,b.z,t),y:mix(a.y,b.y,t),
    pitch:mix(a.pitch,b.pitch,t)*(1-Math.min(.36,lift/640)*arc),
    azimuth:a.azimuth+delta(b.azimuth-a.azimuth)*t,
    distance:a.distance*(b.distance/a.distance)**t + lift*arc,
  };
}

// Fly back from the actual pose, including a partially completed transfer.
export function returnFlight(current, home) {
  const from={...current};
  const span=Math.hypot(home.x-from.x,home.z-from.z);
  const turn=Math.abs(delta(home.azimuth-from.azimuth));
  const zoom=Math.abs(Math.log(home.distance/from.distance));
  const duration=Math.min(2.4, .9+span/900+turn*.23+zoom*.23);
  const lift=Math.min(360,span*.42);
  return { duration, at: fraction=>pose(from,home,fraction,lift) };
}

export function timeline(ids, initial, sampler, aspect, exag, reduced) {
  let end = 0, prev = initial;
  return ids.map(id => {
    const {from,to} = shot(id,sampler,aspect,exag);
    const start = end;
    const span = Math.hypot(prev.x-from.x,prev.z-from.z);
    const rotation = Math.abs(delta(from.azimuth-prev.azimuth));
    const travel = reduced ? 0 : Math.min(6,2.15+span/240+rotation*.68+Math.abs(Math.log(from.distance/prev.distance))*.42);
    const arrival = start+travel;
    const hold = stops[id].hold;
    end = arrival+hold;
    const origin = prev;
    prev = reduced ? from : to;
    const lift = Math.min(410,span*.49);
    return {id,start,arrival,end,at(time) {
      if (reduced) return from;
      if (time<arrival) return pose(origin,from,(time-start)/travel,lift);
      return pose(from,to,Math.min(1,(time-arrival)/hold));
    }};
  });
}
