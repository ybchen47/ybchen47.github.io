// Campus Circuit East: the short link from the main road to the west abutment.
export function drawEastApproach(line, deck, edge, radius, curb) {
  if (line.length !== 2) return false;
  const [a, b] = line[0][0] < line[1][0] ? line : [line[1], line[0]];
  if (Math.hypot(a[0] - 602.3, a[1] + 4.9) > .5 ||
      Math.hypot(b[0] - 610.9, b[1] + 6.2) > .5) return false;

  // Local axes follow the bridge and the perpendicular main road.
  const angle = Math.atan2(-12.6, 98.8);
  const u = Math.cos(angle), v = Math.sin(angle);
  const run = (b[0] - a[0]) * u + (b[1] - a[1]) * v;
  const drift = (b[1] - a[1]) * u - (b[0] - a[0]) * v;
  function corner(side, width, t) {
    const x = width + (run + .5 - width) * t * t;
    const z = drift + side * (width + (run - width) * (1 - t) ** 2);
    return [a[0] + u * x - v * z, a[1] + v * x + u * z];
  }
  function section(t) {
    return [corner(1, curb, t), corner(1, radius, t),
      corner(-1, radius, t), corner(-1, curb, t)];
  }
  let prev = section(0);
  // Overlap the main road slightly to accommodate its surveyed bearing.
  const inset = p => [p[0] - u, p[1] - v];
  deck.quad(inset(prev[1]), prev[1], prev[2], inset(prev[2]));
  for (let i = 1; i <= 12; i++) {
    const next = section(i / 12);
    for (let j = 0; j < 3; j++) {
      const surface = j === 1 ? deck : edge;
      surface.quad(prev[j], next[j], next[j + 1], prev[j + 1]);
    }
    prev = next;
  }
  return true;
}
