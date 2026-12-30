/**
 * Slope- and stair-aware A* pedestrian routing engine for CUHK 3D Campus Map.
 *
 * Modes:
 *  - fastest     : minimize Tobler walking time
 *  - least_climb : walking time + climbPenaltySecPerM * ascent (default 15 s/m, tunable)
 *  - accessible  : forbid steps & maxGrade > 8.3% (1:12); if unreachable, auto-retry up to 12%
 *
 * Future-ready connector hook:
 *  - Edges may carry `type: "connector"` with `available(now)` / `hours` support.
 */

const TOBLER_MAX_MPS = 6000 / 3600; // 6 km/h = 1.6667 m/s (at -5% grade)
const CAMPUS_ROAD_PENALTY = 1.1;
const ACCESSIBLE_STD_GRADE = 0.0834; // 1:12 (~8.33%)
const ACCESSIBLE_RELAXED_GRADE = 0.12; // 12% fallback
const STEP_RISER_M = 0.175; // ~17.5cm per outdoor stair step

export const ROUTE_MODES = {
  fastest: { key: 'fastest', zh: '最快', desc: '最短步行時間（Tobler 坡度步速）' },
  least_climb: { key: 'least_climb', zh: '最少爬坡', desc: '降低上坡權重，優先平緩路段' },
  accessible: { key: 'accessible', zh: '無障礙', desc: '避開所有樓梯，限制最大坡度 ≤ 8.3%' },
};

/**
 * Tobler's hiking function: v(g) = 6 * exp(-3.5 * |g + 0.05|) km/h -> m/s
 */
export function toblerSpeedMps(grade) {
  return TOBLER_MAX_MPS * Math.exp(-3.5 * Math.abs(grade + 0.05));
}

/**
 * Estimate directed edge traversal time (seconds).
 * - steps: horizontal walk + vertical rise * 2.5 s/m (+ gentle downhill factor)
 * - walkable tiers: Tobler formula split by uphill/downhill shares
 */
export function edgeTimeSec(edge, forward) {
  const len = Math.max(0.1, edge.len);
  const up = forward ? edge.up : edge.down;
  const down = forward ? edge.down : edge.up;

  if (edge.tier === 'steps') {
    const horiz = len / 1.35;
    return horiz + up * 2.5 + down * 1.0;
  }

  const totalVert = up + down;
  if (totalVert <= 0.05) {
    return len / toblerSpeedMps(0);
  }
  const upLen = len * (up / totalVert);
  const downLen = len - upLen;
  let t = 0;
  if (upLen > 0.05) {
    const gUp = Math.min(0.6, up / Math.max(0.5, upLen));
    t += upLen / toblerSpeedMps(gUp);
  }
  if (downLen > 0.05) {
    const gDown = -Math.min(0.6, down / Math.max(0.5, downLen));
    t += downLen / toblerSpeedMps(gDown);
  }
  return Math.max(len / TOBLER_MAX_MPS, t);
}

/**
 * Reserved connector availability hook for future indoor elevators / passages.
 */
export function isConnectorAvailable(edge, now = new Date()) {
  if (edge.type !== 'connector') return true;
  if (typeof edge.available === 'function') return Boolean(edge.available(now));
  if (edge.hours && Array.isArray(edge.hours)) {
    const mins = now.getHours() * 60 + now.getMinutes();
    return edge.hours.some(([s, e]) => mins >= s && mins <= e);
  }
  return true;
}

/**
 * Reconstruct full 2D polyline [[x, z], ...] for an edge oriented in direction `forward`.
 */
export function edgePolyline(graph, edge, forward = true) {
  const na = graph.nodes[edge.a];
  const nb = graph.nodes[edge.b];
  const pts = [[na[0], na[1]]];
  const g = edge.geom;
  if (g && g.length) {
    if (Array.isArray(g[0])) {
      for (const p of g) pts.push([p[0], p[1]]);
    } else {
      for (let i = 0; i < g.length; i += 2) pts.push([g[i], g[i + 1]]);
    }
  }
  pts.push([nb[0], nb[1]]);
  if (!forward) pts.reverse();
  return pts;
}

// Lightweight binary min-heap for sub-5ms A* queries
class MinHeap {
  constructor() {
    this.nodes = [];
    this.keys = [];
  }
  get size() { return this.nodes.length; }
  push(node, key) {
    let i = this.nodes.length;
    this.nodes.push(node);
    this.keys.push(key);
    while (i > 0) {
      const p = (i - 1) >> 1;
      if (this.keys[p] <= key) break;
      this.nodes[i] = this.nodes[p];
      this.keys[i] = this.keys[p];
      i = p;
    }
    this.nodes[i] = node;
    this.keys[i] = key;
  }
  pop() {
    const top = this.nodes[0];
    const lastN = this.nodes.pop();
    const lastK = this.keys.pop();
    const n = this.nodes.length;
    if (n > 0) {
      let i = 0;
      while (true) {
        const l = (i << 1) + 1, r = l + 1;
        let smallest = i;
        let sk = lastK;
        if (l < n && this.keys[l] < sk) { smallest = l; sk = this.keys[l]; }
        if (r < n && this.keys[r] < sk) { smallest = r; sk = this.keys[r]; }
        if (smallest === i) break;
        this.nodes[i] = this.nodes[smallest];
        this.keys[i] = this.keys[smallest];
        i = smallest;
      }
      this.nodes[i] = lastN;
      this.keys[i] = lastK;
    }
    return top;
  }
}

export function createRouter(graph) {
  const { nodes, edges } = graph;
  let nNodes = 0;
  let adj = [];
  let compId = null;
  let bestComp = 0;
  let accCompId = null;
  let bestAccComp = 0;
  let gScore = null;
  let prevNode = null;
  let prevEdge = null;
  let prevFwd = null;
  let seenEpoch = null;
  let closedEpoch = null;
  let epoch = 1;

  function rebuildIndex() {
    nNodes = nodes.length;
    adj = Array.from({ length: nNodes }, () => []);
    for (let ei = 0; ei < edges.length; ei++) {
      const e = edges[ei];
      adj[e.a].push({ to: e.b, ei, forward: true });
      adj[e.b].push({ to: e.a, ei, forward: false });
    }

    // Identify main connected component (largest by total edge length)
    compId = new Int32Array(nNodes).fill(-1);
    bestComp = 0;
    let bestCompLen = -1;
    let cid = 0;
    for (let i = 0; i < nNodes; i++) {
      if (compId[i] !== -1) continue;
      const stack = [i];
      compId[i] = cid;
      let sumLen = 0;
      while (stack.length) {
        const u = stack.pop();
        for (const { to, ei } of adj[u]) {
          sumLen += edges[ei].len;
          if (compId[to] === -1) {
            compId[to] = cid;
            stack.push(to);
          }
        }
      }
      if (sumLen > bestCompLen) { bestCompLen = sumLen; bestComp = cid; }
      cid++;
    }

    // Reusable typed buffers for A* (zero per-query allocation)
    gScore = new Float64Array(nNodes);
    prevNode = new Int32Array(nNodes);
    prevEdge = new Int32Array(nNodes);
    prevFwd = new Uint8Array(nNodes);
    seenEpoch = new Uint32Array(nNodes);
    closedEpoch = new Uint32Array(nNodes);
    epoch = 1;

    // Identify largest connected component of non-steps edges so accessible routing
    // snaps buildings whose courtyard is stair-bounded to their nearest road/ramp entrance.
    accCompId = new Int32Array(nNodes).fill(-1);
    bestAccComp = 0;
    let bestAccLen = -1;
    let acid = 0;
    for (let i = 0; i < nNodes; i++) {
      if (accCompId[i] !== -1) continue;
      const stack = [i];
      accCompId[i] = acid;
      let sumLen = 0;
      while (stack.length) {
        const u = stack.pop();
        for (const { to, ei } of adj[u]) {
          if (edges[ei].tier === 'steps') continue;
          sumLen += edges[ei].len;
          if (accCompId[to] === -1) {
            accCompId[to] = acid;
            stack.push(to);
          }
        }
      }
      if (sumLen > bestAccLen) { bestAccLen = sumLen; bestAccComp = acid; }
      acid++;
    }
  }

  rebuildIndex();

  function findNearestNode(x, z, { preferMain = true, forbidSteps = false, maxDist = 250 } = {}) {
    let bestMain = -1, bestMainD = Infinity;
    let bestAny = -1, bestAnyD = Infinity;
    for (let i = 0; i < nNodes; i++) {
      const inMain = forbidSteps ? accCompId[i] === bestAccComp : compId[i] === bestComp;
      const d = Math.hypot(nodes[i][0] - x, nodes[i][1] - z);
      if (d < bestAnyD) { bestAnyD = d; bestAny = i; }
      if (inMain && d < bestMainD) { bestMainD = d; bestMain = i; }
    }
    if (preferMain && bestMain >= 0 && bestMainD <= maxDist) return { node: bestMain, dist: bestMainD };
    if (!forbidSteps && bestAny >= 0 && bestAnyD <= maxDist) return { node: bestAny, dist: bestAnyD };
    return null;
  }

  function resolveEndpointNodes(endpoint, { forbidSteps = false } = {}) {
    // Endpoint can be: { kind: 'building', b }, { kind: 'rail', x, z }, { kind: 'point', x, z }
    const candidates = [];
    const seen = new Set();
    const snapMax = forbidSteps ? 55 : 250;
    const pushNode = (x, z, extraWalkM = 0) => {
      const hit = findNearestNode(x, z, { preferMain: true, forbidSteps, maxDist: snapMax });
      if (hit && !seen.has(hit.node)) {
        seen.add(hit.node);
        candidates.push({ node: hit.node, accessM: extraWalkM + hit.dist });
      }
    };

    if (endpoint.kind === 'building' && endpoint.b) {
      const b = endpoint.b;
      const ents = b.meta?.entrances;
      if (ents && ents.length) {
        for (const ent of ents) pushNode(ent.x, ent.z, 0);
      }
      if (!candidates.length) {
        pushNode(b.cx, b.cz, 0);
        if (b.o && b.o.length) {
          const step = Math.max(1, Math.floor(b.o.length / 6));
          for (let i = 0; i < b.o.length; i += step) pushNode(b.o[i][0], b.o[i][1], 0);
        }
      }
    } else if (Number.isFinite(endpoint.x) && Number.isFinite(endpoint.z)) {
      pushNode(endpoint.x, endpoint.z, 0);
    }
    return candidates;
  }

  function runAStar(startCands, goalCands, opts) {
    const {
      mode = 'fastest',
      climbPenaltySecPerM = 15,
      maxGradeLimit = Infinity,
      forbidSteps = false,
      now = new Date(),
    } = opts;

    const goalSet = new Set(goalCands.map((g) => g.node));
    const goalCoords = goalCands.map((g) => nodes[g.node]);

    const heuristic = (u) => {
      const [ux, uz] = nodes[u];
      let minD = Infinity;
      for (let i = 0; i < goalCoords.length; i++) {
        const d = Math.hypot(ux - goalCoords[i][0], uz - goalCoords[i][1]);
        if (d < minD) minD = d;
      }
      return minD / TOBLER_MAX_MPS;
    };

    epoch++;
    if (epoch > 0xffffff00) {
      seenEpoch.fill(0);
      closedEpoch.fill(0);
      epoch = 1;
    }

    const heap = new MinHeap();
    for (const s of startCands) {
      seenEpoch[s.node] = epoch;
      gScore[s.node] = 0;
      prevNode[s.node] = -1;
      prevEdge[s.node] = -1;
      heap.push(s.node, heuristic(s.node));
    }

    let goalHit = -1;
    let expanded = 0;

    while (heap.size > 0) {
      const u = heap.pop();
      if (closedEpoch[u] === epoch) continue;
      closedEpoch[u] = epoch;
      expanded++;

      if (goalSet.has(u)) {
        goalHit = u;
        break;
      }

      const gu = gScore[u];
      const neighbors = adj[u];
      for (let i = 0; i < neighbors.length; i++) {
        const { to, ei, forward } = neighbors[i];
        if (closedEpoch[to] === epoch) continue;
        const edge = edges[ei];

        if (edge.type === 'connector' && !isConnectorAvailable(edge, now)) continue;
        if (forbidSteps && edge.tier === 'steps') continue;
        if (edge.maxGrade > maxGradeLimit) continue;

        const baseTime = edgeTimeSec(edge, forward);
        const tierMul = edge.tier === 'campus' ? CAMPUS_ROAD_PENALTY : 1.0;
        let stepCost = baseTime * tierMul;
        if (mode === 'least_climb') {
          const asc = forward ? edge.up : edge.down;
          stepCost += asc * climbPenaltySecPerM;
        }

        const candG = gu + stepCost;
        if (seenEpoch[to] !== epoch || candG < gScore[to]) {
          seenEpoch[to] = epoch;
          gScore[to] = candG;
          prevNode[to] = u;
          prevEdge[to] = ei;
          prevFwd[to] = forward ? 1 : 0;
          heap.push(to, candG + heuristic(to));
        }
      }
    }

    if (goalHit < 0) return null;

    // Reconstruct path edges
    const pathEdges = [];
    let cur = goalHit;
    while (prevNode[cur] !== -1) {
      pathEdges.push({
        ei: prevEdge[cur],
        edge: edges[prevEdge[cur]],
        forward: prevFwd[cur] === 1,
        from: prevNode[cur],
        to: cur,
      });
      cur = prevNode[cur];
    }
    pathEdges.reverse();
    return { startNode: cur, endNode: goalHit, pathEdges, expanded };
  }

  function buildStepsAndProfile(pathEdges, startNode, endNode) {
    let totalDist = 0;
    let totalTimeSec = 0;
    let totalUp = 0;
    let totalDown = 0;
    let maxGrade = 0;
    let stepEdges = 0;
    let stepClimbM = 0;

    // Build contiguous polyline + per-edge polylines + elevation profile
    const fullPts = [];
    const profile = [];
    const rawSegs = [];

    if (!pathEdges.length) {
      const n0 = nodes[startNode];
      fullPts.push([n0[0], n0[1]]);
      profile.push({ d: 0, elev: n0[2], x: n0[0], z: n0[1], tier: 'footpath' });
      return {
        totalDist: 0, totalTimeSec: 0, totalUp: 0, totalDown: 0, maxGrade: 0,
        hasSteps: false, approxStepsCount: 0,
        fullPts, profile, segments: [], renderChains: [],
      };
    }

    let cumD = 0;
    for (let i = 0; i < pathEdges.length; i++) {
      const pe = pathEdges[i];
      const { edge, forward, from, to } = pe;
      const pts = edgePolyline(graph, edge, forward);
      const tSec = edgeTimeSec(edge, forward);
      const up = forward ? edge.up : edge.down;
      const down = forward ? edge.down : edge.up;

      totalDist += edge.len;
      totalTimeSec += tSec;
      totalUp += up;
      totalDown += down;
      if (edge.maxGrade > maxGrade) maxGrade = edge.maxGrade;
      if (edge.tier === 'steps') {
        stepEdges++;
        stepClimbM += up + down;
      }

      const hStart = nodes[from][2];
      const hEnd = nodes[to][2];
      const segStartD = cumD;
      const segLen = Math.max(0.1, edge.len);

      let localD = 0;
      for (let k = 0; k < pts.length; k++) {
        if (k > 0) localD += Math.hypot(pts[k][0] - pts[k - 1][0], pts[k][1] - pts[k - 1][1]);
        if (i === 0 || k > 0) {
          fullPts.push(pts[k]);
          const frac = Math.min(1, localD / segLen);
          const elev = hStart + (hEnd - hStart) * frac;
          profile.push({
            d: +(segStartD + localD).toFixed(1),
            elev: +elev.toFixed(1),
            x: pts[k][0],
            z: pts[k][1],
            tier: edge.tier,
          });
        }
      }
      cumD += edge.len;

      rawSegs.push({
        tier: edge.tier,
        len: edge.len,
        up,
        down,
        timeSec: tSec,
        maxGrade: edge.maxGrade,
        pts,
        startD: segStartD,
        endD: cumD,
        netDh: hEnd - hStart,
      });
    }

    // Group contiguous render chains by isSteps (for distinct 3D ribbon color on stairs)
    const renderChains = [];
    for (const seg of rawSegs) {
      const isSteps = seg.tier === 'steps';
      const last = renderChains[renderChains.length - 1];
      if (last && last.isSteps === isSteps) {
        last.pts.push(...seg.pts.slice(1));
      } else {
        renderChains.push({ isSteps, pts: [...seg.pts] });
      }
    }

    // Merge consecutive edges into concise human-readable turn-by-turn steps
    const tierGroup = (t) => (t === 'steps' ? 'steps' : t === 'campus' ? 'campus' : 'footpath');
    const slopeDir = (netDh, len) => {
      if (len < 1) return 'flat';
      const g = netDh / len;
      if (g > 0.03) return 'up';
      if (g < -0.03) return 'down';
      return 'flat';
    };

    const grouped = [];
    for (const seg of rawSegs) {
      const tg = tierGroup(seg.tier);
      const sd = slopeDir(seg.netDh, seg.len);
      const prev = grouped[grouped.length - 1];
      let sharpTurn = false;
      if (prev && prev.pts.length >= 2 && seg.pts.length >= 2) {
        const a0 = prev.pts[prev.pts.length - 2], a1 = prev.pts[prev.pts.length - 1];
        const b0 = seg.pts[0], b1 = seg.pts[1];
        const ux = a1[0] - a0[0], uz = a1[1] - a0[1];
        const vx = b1[0] - b0[0], vz = b1[1] - b0[1];
        const ul = Math.hypot(ux, uz), vl = Math.hypot(vx, vz);
        if (ul > 0.5 && vl > 0.5) {
          const cos = (ux * vx + uz * vz) / (ul * vl);
          if (cos < 0.55) sharpTurn = true; // > ~56° turn
        }
      }
      if (prev && prev.tg === tg && (tg === 'steps' || (prev.sd === sd && !sharpTurn))) {
        prev.len += seg.len;
        prev.up += seg.up;
        prev.down += seg.down;
        prev.netDh += seg.netDh;
        prev.timeSec += seg.timeSec;
        prev.endD = seg.endD;
        prev.pts.push(...seg.pts.slice(1));
      } else {
        grouped.push({
          tg,
          sd,
          len: seg.len,
          up: seg.up,
          down: seg.down,
          netDh: seg.netDh,
          timeSec: seg.timeSec,
          startD: seg.startD,
          endD: seg.endD,
          pts: [...seg.pts],
        });
      }
    }

    const segments = grouped.map((g, idx) => {
      const m = Math.max(1, Math.round(g.len));
      const net = Math.round(g.netDh);
      const upR = Math.round(g.up);
      const downR = Math.round(g.down);
      let text;
      if (g.tg === 'steps') {
        const vert = Math.max(1, Math.abs(g.netDh) > 0.5 ? Math.abs(g.netDh) : g.up + g.down);
        const stairCnt = Math.max(4, Math.round(vert / STEP_RISER_M));
        const dirTxt = g.netDh >= 0 ? '上行' : '下行';
        const signTxt = g.netDh >= 0 ? `+${Math.max(1, upR)}m` : `-${Math.max(1, downR)}m`;
        text = `走樓梯${dirTxt}約 ${stairCnt} 級（${signTxt}）`;
      } else {
        const roadName = g.tg === 'campus' ? '校園道路' : '步道';
        if (net >= 2) text = `沿${roadName}上坡 ${m}m（+${net}m）`;
        else if (net <= -2) text = `沿${roadName}下坡 ${m}m（${net}m）`;
        else text = `沿${roadName}平路 ${m}m`;
      }
      let minX = Infinity, maxX = -Infinity, minZ = Infinity, maxZ = -Infinity;
      for (const [x, z] of g.pts) {
        if (x < minX) minX = x; if (x > maxX) maxX = x;
        if (z < minZ) minZ = z; if (z > maxZ) maxZ = z;
      }
      return {
        index: idx,
        tierGroup: g.tg,
        text,
        lenM: +g.len.toFixed(1),
        upM: +g.up.toFixed(1),
        downM: +g.down.toFixed(1),
        timeSec: Math.round(g.timeSec),
        startD: +g.startD.toFixed(1),
        endD: +g.endD.toFixed(1),
        cx: (minX + maxX) * 0.5,
        cz: (minZ + maxZ) * 0.5,
        span: Math.hypot(maxX - minX, maxZ - minZ),
        pts: g.pts,
      };
    });

    return {
      totalDist: +totalDist.toFixed(1),
      totalTimeSec: Math.round(totalTimeSec),
      totalUp: +totalUp.toFixed(1),
      totalDown: +totalDown.toFixed(1),
      maxGrade: +maxGrade.toFixed(3),
      hasSteps: stepEdges > 0,
      approxStepsCount: Math.round(stepClimbM / STEP_RISER_M),
      fullPts,
      profile,
      segments,
      renderChains,
    };
  }

  function findRoute(fromEndpoint, toEndpoint, { mode = 'fastest', climbPenaltySecPerM = 15, now = new Date() } = {}) {
    const t0 = performance.now();
    const forbidSteps = mode === 'accessible';
    const startCands = resolveEndpointNodes(fromEndpoint, { forbidSteps });
    const goalCands = resolveEndpointNodes(toEndpoint, { forbidSteps });
    if (!startCands.length || !goalCands.length) {
      return {
        ok: false,
        mode,
        reason: '起點或終點附近未找到可連通步行路網節點',
        queryMs: +(performance.now() - t0).toFixed(2),
      };
    }

    let res = null;
    let relaxed = false;
    let notice = null;
    let maxGradeUsed = null;

    if (mode === 'accessible') {
      res = runAStar(startCands, goalCands, {
        mode,
        forbidSteps: true,
        maxGradeLimit: ACCESSIBLE_STD_GRADE,
        now,
      });
      maxGradeUsed = ACCESSIBLE_STD_GRADE;
      if (!res) {
        res = runAStar(startCands, goalCands, {
          mode,
          forbidSteps: true,
          maxGradeLimit: ACCESSIBLE_RELAXED_GRADE,
          now,
        });
        if (res) {
          relaxed = true;
          maxGradeUsed = ACCESSIBLE_RELAXED_GRADE;
          notice = '按標準無障礙坡度（≤ 8.3% / 1:12）無法連通，已自動放寬至 ≤ 12%（全程仍避開所有樓梯）';
        } else {
          // Final diagnostic: check if steps-free path exists at any grade
          const anyNoSteps = runAStar(startCands, goalCands, {
            mode,
            forbidSteps: true,
            maxGradeLimit: Infinity,
            now,
          });
          const reason = anyNoSteps
            ? '標準無障礙（≤ 8.3%）及放寬至 12% 均無法連通：沿途斜坡超過 12%，建議改乘校巴或切換「最少爬坡」模式。'
            : '無可用無障礙路線：起終點之間必須經過樓梯，建議改乘校巴。';
          return {
            ok: false,
            mode,
            reason,
            queryMs: +(performance.now() - t0).toFixed(2),
          };
        }
      }
    } else {
      res = runAStar(startCands, goalCands, {
        mode,
        climbPenaltySecPerM,
        forbidSteps: false,
        maxGradeLimit: Infinity,
        now,
      });
      if (!res) {
        return {
          ok: false,
          mode,
          reason: '無法找到連通的步行路線（起點或終點位於孤立路段）。',
          queryMs: +(performance.now() - t0).toFixed(2),
        };
      }
    }

    const built = buildStepsAndProfile(res.pathEdges, res.startNode, res.endNode);
    const queryMs = +(performance.now() - t0).toFixed(2);
    return {
      ok: true,
      mode,
      relaxed,
      notice,
      maxGradeLimit: maxGradeUsed,
      startCoord: [nodes[res.startNode][0], nodes[res.startNode][1]],
      endCoord: [nodes[res.endNode][0], nodes[res.endNode][1]],
      expanded: res.expanded,
      queryMs,
      ...built,
    };
  }

  /**
   * Single-source Dijkstra across the full walk graph (forward or reverse).
   * - reverse=false: travel from `endpoint` -> every node u.
   * - reverse=true : travel from every node u -> `endpoint` (respects asymmetric uphill/downhill!).
   * Returns { timeSec, distM, upM, cost: Float32Array, relaxed } for fast RAPTOR access/egress.
   */
  function runWalkField(endpoint, { mode = 'fastest', climbPenaltySecPerM = 15, now = new Date(), reverse = false } = {}) {
    const forbidSteps = mode === 'accessible';
    const seeds = resolveEndpointNodes(endpoint, { forbidSteps });
    const INF = Infinity;
    const costArr = new Float32Array(nNodes).fill(INF);
    const timeArr = new Float32Array(nNodes).fill(INF);
    const distArr = new Float32Array(nNodes).fill(INF);
    const upArr = new Float32Array(nNodes).fill(INF);
    if (!seeds.length) {
      return { timeSec: timeArr, distM: distArr, upM: upArr, cost: costArr, relaxed: false };
    }

    const solve = (maxGradeLimit) => {
      costArr.fill(INF);
      timeArr.fill(INF);
      distArr.fill(INF);
      upArr.fill(INF);
      epoch++;
      if (epoch > 0xffffff00) {
        seenEpoch.fill(0);
        closedEpoch.fill(0);
        epoch = 1;
      }
      const heap = new MinHeap();
      for (const s of seeds) {
        seenEpoch[s.node] = epoch;
        costArr[s.node] = 0;
        timeArr[s.node] = 0;
        distArr[s.node] = 0;
        upArr[s.node] = 0;
        heap.push(s.node, 0);
      }
      let reached = 0;
      while (heap.size > 0) {
        const u = heap.pop();
        if (closedEpoch[u] === epoch) continue;
        closedEpoch[u] = epoch;
        reached++;
        const cu = costArr[u];
        const tu = timeArr[u];
        const du = distArr[u];
        const uu = upArr[u];
        const neighbors = adj[u];
        for (let i = 0; i < neighbors.length; i++) {
          const { to, ei, forward } = neighbors[i];
          if (closedEpoch[to] === epoch) continue;
          const edge = edges[ei];
          if (edge.type === 'connector' && !isConnectorAvailable(edge, now)) continue;
          if (forbidSteps && edge.tier === 'steps') continue;
          if (edge.maxGrade > maxGradeLimit) continue;

          // Physical direction walked: u -> to when forward search, to -> u when reverse search
          const physFwd = reverse ? !forward : forward;
          const baseTime = edgeTimeSec(edge, physFwd);
          const tierMul = edge.tier === 'campus' ? CAMPUS_ROAD_PENALTY : 1.0;
          const asc = physFwd ? edge.up : edge.down;
          const stepCost = baseTime * tierMul + (mode === 'least_climb' ? asc * climbPenaltySecPerM : 0);
          const candC = cu + stepCost;
          if (seenEpoch[to] !== epoch || candC < costArr[to]) {
            seenEpoch[to] = epoch;
            costArr[to] = candC;
            timeArr[to] = tu + baseTime;
            distArr[to] = du + edge.len;
            upArr[to] = uu + asc;
            heap.push(to, candC);
          }
        }
      }
      return reached;
    };

    let relaxed = false;
    if (mode === 'accessible') {
      const cnt = solve(ACCESSIBLE_STD_GRADE);
      if (cnt < 25) {
        solve(ACCESSIBLE_RELAXED_GRADE);
        relaxed = true;
      }
    } else {
      solve(Infinity);
    }

    return { timeSec: timeArr, distM: distArr, upM: upArr, cost: costArr, relaxed };
  }

  function walkTimesFrom(endpoint, opts = {}) {
    return runWalkField(endpoint, { ...opts, reverse: false });
  }

  function walkTimesTo(endpoint, opts = {}) {
    return runWalkField(endpoint, { ...opts, reverse: true });
  }

  return {
    graph,
    findNearestNode,
    findRoute,
    walkTimesFrom,
    walkTimesTo,
    rebuildIndex,
    isMainAccessibleNode: (i) => accCompId[i] === bestAccComp,
  };
}
