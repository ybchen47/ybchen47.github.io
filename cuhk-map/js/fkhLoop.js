// Fung King Hey Building: the paired curves, stop frontage and small
// roundabout are single lanes. The three connecting main roads stay full width.
export const FKH_RADIUS = 2;

export function onFkhLoop([x, z]) {
  return x >= -418 && x <= -351.5 && z >= -82 && z <= 3.2 && (x <= -369 || z <= -52);
}

// Use the same geometry in the worker and the main-thread fallback. Round
// the square corner by the bus stop while preserving the service road join.
export function fkhLane(line) {
  if (line.length < 2 || !onFkhLoop(line[0]) || !onFkhLoop(line.at(-1))) return null;
  const atCorner = ([x, z]) => Math.hypot(x + 416.9, z - 1.6) < .3;
  const reversed = atCorner(line.at(-1));
  if (!reversed && !atCorner(line[0])) return line;
  const points = reversed ? [...line].reverse() : line;
  const turn = points[1][0] > -410
    ? [[-413.9, 1.65]]
    : [[-413.9, 1.65], [-415.05, 1.41], [-416.03, .74], [-416.66, -.25], [-416.85, -1.4]];
  const path = [...turn, ...points.slice(1)];
  return reversed ? path.reverse() : path;
}

// Index the approach direction at each end of a full-width campus road.
export function mainRoadEnds(lines = []) {
  const ends = new Map();
  for (const line of lines) {
    if (line.length < 2 || fkhLane(line)) continue;
    for (const [a, b] of [[line[0], line[1]], [line.at(-1), line.at(-2)]]) {
      const dx = a[0] - b[0], dz = a[1] - b[1];
      const len = Math.hypot(dx, dz);
      if (len) ends.set(String(a), [dx / len, dz / len]);
    }
  }
  return ends;
}

// Follow the main road tangent at the fork, then ease back to the surveyed
// centreline and single-lane width. Only subdivide the transition itself.
export function drawLaneTaper(lane, ends, radius, border, deck, edge, stations, cap) {
  const reverse = ends.has(String(lane.at(-1)));
  const path = reverse ? [...lane].reverse() : lane;
  const tangent = ends.get(String(path[0]));
  if (!tangent) return false;
  const points = [path[0]], widths = [radius];
  let distance = 0;
  const run = 10;
  for (let i = 1; i < path.length; i++) {
    const [x, z] = path[i - 1], [u, v] = path[i];
    const len = Math.hypot(u - x, v - z);
    if (!len) continue;
    const count = Math.max(1, Math.ceil(Math.min(len, run - distance) / .75));
    for (let j = 1; j <= count; j++) {
      const d = j === count ? len : Math.min(len, run - distance) * j / count;
      const s = distance + d, t = Math.min(1, s / run);
      const mix = (1 - t) ** 2;
      const px = x + (u - x) * d / len, pz = z + (v - z) * d / len;
      points.push([px + (path[0][0] + tangent[0] * s - px) * mix,
        pz + (path[0][1] + tangent[1] * s - pz) * mix]);
      widths.push(FKH_RADIUS + (radius - FKH_RADIUS) * mix * (1 + 2 * t));
    }
    distance += len;
  }
  const pts = stations(points);
  for (const [surface, extra] of [[deck, 0], [edge, border - radius]]) {
    const side = (i, sign) => {
      const p = pts[i], w = sign * (widths[i] + extra);
      return [p.x + p.nx * w, p.z + p.nz * w];
    };
    for (let i = 1; i < pts.length; i++) {
      surface.quad(side(i - 1, 1), side(i, 1), side(i, -1), side(i - 1, -1));
    }
    cap(surface, pts.at(-1), widths.at(-1) + extra);
  }
  return true;
}
