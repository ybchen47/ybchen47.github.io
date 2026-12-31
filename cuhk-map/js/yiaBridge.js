// Local metres along the straight walkway between the two existing landings.
// Positive lateral distances point towards the service road.
const x0 = 460.9, z0 = 426.3;
const dx = 492.9 - x0, dz = 502 - z0;
const length = Math.hypot(dx, dz);
const ux = dx / length, uz = dz / length;
const along = (x, z) => (x - x0) * ux + (z - z0) * uz;
const across = (x, z) => (z - z0) * ux - (x - x0) * uz;
const point = (s, d) => [x0 + ux * s - uz * d, z0 + uz * s + ux * d];

// Design grade, not surveyed elevations. Ease down to the south landing
// while keeping the deck above both tracks.
function grade(t) {
  return 22 - 6.4 * t ** 3 * (4 - 3 * t);
}

// The 5 m display grid still contains the old bridge approaches. Trim only
// the narrow deck corridor, leaving the lower railway cutting untouched.
export function trimYiaApproaches({ xMin, zMin, step, cols, rows, scale }, heights) {
  for (let r = Math.max(0, Math.floor((z0 - 10 - zMin) / step)); r < rows; r++) {
    const z = zMin + r * step;
    if (z > z0 + dz + 12) break;
    for (let c = Math.max(0, Math.floor((x0 - 16 - xMin) / step)); c < cols; c++) {
      const x = xMin + c * step;
      if (x > x0 + dx + 12) break;
      const s = along(x, z);
      const margin = Math.max(Math.abs(across(x, z) - 3.9) - 10.4, -s - 5, s - length - 5);
      if (margin >= 5) continue;
      const cap = grade(Math.min(1, Math.max(0, s / length))) / scale;
      const i = r * cols + c;
      heights[i] -= Math.max(0, heights[i] - cap) * (1 - Math.max(0, margin) / 5);
    }
  }
}

const spanSteps = 32;
const rampSteps = 14;
const ease = t => t * t * (3 - 2 * t);

export function yiaProfile(line, shift, sampler, curbHeight) {
  const first = line[0], last = line.at(-1);
  const [a, b] = first[1] < last[1] ? [first, last] : [last, first];
  const path = [];
  // Cubic Hermite offsets meet the north junction almost square on and
  // follow the tangent of the existing service lane on the south side.
  function ramp(end, s, reverse) {
    for (let i = 1; i <= rampSteps; i++) {
      const t = (reverse ? rampSteps + 1 - i : i) / rampSteps;
      const run = along(...end) - s;
      const rate = reverse ? -.36 : -.28;
      const d = shift + (across(...end) - shift) * ease(t) + run * rate * t * t * (t - 1);
      path.push(point(s + run * t, d));
    }
  }
  if (shift) ramp(a, 0, true);
  for (let i = 0; i <= spanSteps; i++) path.push(point(length * i / spanSteps, shift));
  if (shift) ramp(b, length, false);

  const north = sampler.sampleRaw(...a), south = sampler.sampleRaw(...b);
  function heightAt(x, z) {
    const s = along(x, z);
    if (!shift) {
      const t = Math.min(1, Math.max(0, s / length));
      const taper = ease(Math.max(0, 1 - length * Math.min(t, 1 - t) / 7));
      return grade(t) + (north + (south - north) * t - grade(t) - curbHeight) * taper;
    }
    if (s >= 0 && s <= length) return grade(s / length);
    // Meet the cross-slope at the junctions without burying the kerbs.
    const t = Math.min(1, s < 0 ? s / along(...a) : (s - length) / (along(...b) - length));
    const deck = s < 0 ? grade(0) : grade(1);
    const landing = s < 0 ? north : south;
    const y = deck + (landing - deck) * ease(t);
    const surface = sampler.sampleRaw(x, z);
    const blend = ease(Math.min(1, t / .74));
    return surface + Math.max(0, y - surface) * (1 - blend);
  }

  // Place both rows of piers at the same stations on either side of the tracks.
  const piers = [10, 19].map(i => (i + (shift ? rampSteps : 0)) / (path.length - 1));
  return { path, heightAt, piers, rampSteps };
}

// Paint the bend and the northbound frontage as a single continuous road.
// Match the short, direct link at the building, not the access loop that
// shares its endpoints. Keep all routing and terrain inputs intact.
export function yiaContinuation(roads) {
  const service = roads.service || [];
  const near = ([x, z], [a, b]) => Math.hypot(x - a, z - b) < 1;
  function link(a, b, direct = false) {
    return service.find(line => (!direct || line.length === 2) &&
      ((near(line[0], a) && near(line.at(-1), b)) || (near(line[0], b) && near(line.at(-1), a))));
  }
  const landing = [494.7, 517.8];
  if (!link([449.1, 415.9], landing)) return null;
  const nodes = [landing, [564.1, 519.7], [571.9, 500], [573.4, 478.1], [586, 422]];
  const segments = new Set();
  const path = [];
  for (let i = 1; i < nodes.length; i++) {
    const line = link(nodes[i - 1], nodes[i], i === 3);
    if (!line) break;
    segments.add(line);
    const ordered = near(line[0], nodes[i - 1]) ? line : [...line].reverse();
    path.push(...ordered.slice(i === 1 ? 0 : 1));
  }
  return path.length ? { segments, path } : null;
}

// The campus road runs NE through the T junction. Round each corner
// independently: the two sides meet the main road at different angles.
export function yiaRoadEdges(pts, radius) {
  const a = pts[0], b = pts[rampSteps];
  const tx = .7, tz = -Math.sqrt(1 - tx * tx);
  const distance = (x, z) => (z - a.z) * tx - (x - a.x) * tz;
  function corner(side, r) {
    const x = b.x - uz * side * r, z = b.z + ux * side * r;
    const run = (distance(x, z) - r) / (uz * tx - ux * tz);
    const cx = x - ux * run, cz = z - uz * run;
    const turn = side * (side > 0 ? 5 : 7);
    return Array.from({ length: rampSteps }, (_, i) => {
      const t = i / rampSteps;
      const lateral = turn * (1 - t) ** 2;
      return [cx - tx * lateral + ux * run * t * t, cz - tz * lateral + uz * run * t * t];
    });
  }
  function boundary(side, border) {
    const result = corner(side, radius + border);
    for (let i = rampSteps; i < pts.length; i++) {
      const p = pts[i];
      const width = side * (radius + border);
      result.push([p.x + p.nx * width, p.z + p.nz * width]);
    }
    return result;
  }
  return [boundary(1, .38), boundary(1, 0), boundary(-1, 0), boundary(-1, .38)];
}

// Round the short survey segments without moving either junction.
export function smoothBend(path) {
  for (let pass = 0; pass < 2; pass++) {
    const next = [path[0]];
    for (let i = 1; i < path.length; i++) {
      const [x, z] = path[i - 1], [u, v] = path[i];
      for (const t of [.25, .75]) next.push([x + (u - x) * t, z + (v - z) * t]);
    }
    next.push(path.at(-1));
    path = next;
  }
  return path;
}
