#!/usr/bin/env node
/**
 * Offline pedestrian walk-graph builder for CUHK 3D Campus Map.
 *
 * Reads:
 *   - data/features.json (roads: footpath, steps, service, campus; buildings)
 *   - data/terrain.json  (RAW 10m DTM elevations — NOT gradeRoadCorridors)
 *   - data/buildingMeta.json
 *
 * Outputs:
 *   - data/walkGraph.json      (nodes: [x,z,elev], edges: {a,b,len,tier,up,down,maxGrade,geom?})
 *   - data/buildingMeta.json   (updates auto-generated entrances[] where verified !== true)
 *
 * Usage: node cuhk-map/scripts/build-walk-graph.mjs
 */

import fs from 'node:fs';
import path from 'node:path';
import zlib from 'node:zlib';
import { fileURLToPath } from 'node:url';

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const MAP_ROOT = path.resolve(__dirname, '..');

const WALK_TIERS = ['footpath', 'steps', 'service', 'campus'];
const SNAP_TOL = 0.3;
const TJUNCT_TOL = 2.0;
const SAMPLE_STEP = 2.0;

const round1 = (v) => {
  const r = Math.round(v * 10) / 10;
  return Object.is(r, -0) ? 0 : r;
};
const round3 = (v) => {
  const r = Math.round(v * 1000) / 1000;
  return Object.is(r, -0) ? 0 : r;
};

function makeRawSampler(terr) {
  const { cols, rows, step, xMin, zMin, heights, scale } = terr;
  return function sampleRaw(x, z) {
    const fc = (x - xMin) / step;
    const fr = (z - zMin) / step;
    const c0 = Math.max(0, Math.min(cols - 2, Math.floor(fc)));
    const r0 = Math.max(0, Math.min(rows - 2, Math.floor(fr)));
    const u = Math.max(0, Math.min(1, fc - c0));
    const v = Math.max(0, Math.min(1, fr - r0));
    const idx = r0 * cols + c0;
    const h00 = heights[idx] * scale;
    const h10 = heights[idx + 1] * scale;
    const h01 = heights[idx + cols] * scale;
    const h11 = heights[idx + cols + 1] * scale;
    if (u + v <= 1.0) return h00 + u * (h10 - h00) + v * (h01 - h00);
    return h11 + (1.0 - u) * (h01 - h11) + (1.0 - v) * (h10 - h11);
  };
}

function projectPtSeg(px, pz, ax, az, bx, bz) {
  const dx = bx - ax, dz = bz - az;
  const l2 = dx * dx + dz * dz;
  if (l2 < 1e-10) return { qx: ax, qz: az, t: 0, d: Math.hypot(px - ax, pz - az) };
  const t = Math.max(0, Math.min(1, ((px - ax) * dx + (pz - az) * dz) / l2));
  const qx = ax + t * dx, qz = az + t * dz;
  return { qx, qz, t, d: Math.hypot(px - qx, pz - qz) };
}

function polyLen(pts) {
  let len = 0;
  for (let i = 1; i < pts.length; i++) {
    len += Math.hypot(pts[i][0] - pts[i - 1][0], pts[i][1] - pts[i - 1][1]);
  }
  return len;
}

function rdp2D(pts, eps = 0.08) {
  if (pts.length <= 2) return pts;
  const [ax, az] = pts[0], [bx, bz] = pts[pts.length - 1];
  let maxD = -1, idx = -1;
  for (let i = 1; i < pts.length - 1; i++) {
    const { d } = projectPtSeg(pts[i][0], pts[i][1], ax, az, bx, bz);
    if (d > maxD) { maxD = d; idx = i; }
  }
  if (maxD > eps && idx !== -1) {
    return [...rdp2D(pts.slice(0, idx + 1), eps).slice(0, -1), ...rdp2D(pts.slice(idx), eps)];
  }
  return [pts[0], pts[pts.length - 1]];
}

function main() {
  const feat = JSON.parse(fs.readFileSync(path.join(MAP_ROOT, 'data/features.json'), 'utf8'));
  const terr = JSON.parse(fs.readFileSync(path.join(MAP_ROOT, 'data/terrain.json'), 'utf8'));
  const metaPath = path.join(MAP_ROOT, 'data/buildingMeta.json');
  const meta = fs.existsSync(metaPath) ? JSON.parse(fs.readFileSync(metaPath, 'utf8')) : {};
  const sampleRaw = makeRawSampler(terr);

  // 1. Collect walkable lines
  const lines = [];
  for (const tier of WALK_TIERS) {
    for (const raw of feat.roads[tier] || []) {
      const pts = [];
      for (const p of raw) {
        const pt = [Number(p[0]), Number(p[1])];
        if (!pts.length || Math.hypot(pt[0] - pts[pts.length - 1][0], pt[1] - pts[pts.length - 1][1]) > 1e-4) {
          pts.push(pt);
        }
      }
      if (pts.length >= 2) lines.push({ tier, pts });
    }
  }

  // 2. Endpoint snapping (0.3m)
  const endCoords = [];
  lines.forEach((ln, li) => {
    endCoords.push([li, 0, ln.pts[0][0], ln.pts[0][1]]);
    endCoords.push([li, ln.pts.length - 1, ln.pts[ln.pts.length - 1][0], ln.pts[ln.pts.length - 1][1]]);
  });
  const parent = endCoords.map((_, i) => i);
  const find = (i) => (parent[i] === i ? i : (parent[i] = find(parent[i])));
  const union = (a, b) => { const ra = find(a), rb = find(b); if (ra !== rb) parent[rb] = ra; };
  const buckets = new Map();
  endCoords.forEach(([, , x, z], idx) => {
    const cx = Math.floor(x), cz = Math.floor(z);
    for (let dx = -1; dx <= 1; dx++) {
      for (let dz = -1; dz <= 1; dz++) {
        for (const j of buckets.get(`${cx + dx},${cz + dz}`) || []) {
          if (Math.hypot(x - endCoords[j][2], z - endCoords[j][3]) <= SNAP_TOL) union(idx, j);
        }
      }
    }
    const k = `${cx},${cz}`;
    if (!buckets.has(k)) buckets.set(k, []);
    buckets.get(k).push(idx);
  });
  const clusters = new Map();
  endCoords.forEach((_, i) => {
    const r = find(i);
    if (!clusters.has(r)) clusters.set(r, []);
    clusters.get(r).push(i);
  });
  for (const grp of clusters.values()) {
    if (grp.length < 2) continue;
    const mx = grp.reduce((s, i) => s + endCoords[i][2], 0) / grp.length;
    const mz = grp.reduce((s, i) => s + endCoords[i][3], 0) / grp.length;
    for (const i of grp) {
      const [li, ei] = endCoords[i];
      lines[li].pts[ei] = [mx, mz];
    }
  }

  // 3. T-junction snapping (< 2m)
  const segCell = 10.0;
  const segGrid = new Map();
  lines.forEach((ln, li) => {
    for (let si = 0; si < ln.pts.length - 1; si++) {
      const [ax, az] = ln.pts[si], [bx, bz] = ln.pts[si + 1];
      const x0 = Math.floor((Math.min(ax, bx) - TJUNCT_TOL) / segCell);
      const x1 = Math.floor((Math.max(ax, bx) + TJUNCT_TOL) / segCell);
      const z0 = Math.floor((Math.min(az, bz) - TJUNCT_TOL) / segCell);
      const z1 = Math.floor((Math.max(az, bz) + TJUNCT_TOL) / segCell);
      for (let cx = x0; cx <= x1; cx++) {
        for (let cz = z0; cz <= z1; cz++) {
          const k = `${cx},${cz}`;
          if (!segGrid.has(k)) segGrid.set(k, []);
          segGrid.get(k).push([li, si]);
        }
      }
    }
  });

  const splits = new Map();
  let snappedT = 0;
  lines.forEach((ln, li) => {
    for (const isEnd of [false, true]) {
      const endIdx = isEnd ? ln.pts.length - 1 : 0;
      const [px, pz] = ln.pts[endIdx];
      const cands = segGrid.get(`${Math.floor(px / segCell)},${Math.floor(pz / segCell)}`) || [];
      let best = null;
      for (const [oli, osi] of cands) {
        if (oli === li) continue;
        const opts = lines[oli].pts;
        const [ax, az] = opts[osi], [bx, bz] = opts[osi + 1];
        if (Math.hypot(px - ax, pz - az) <= SNAP_TOL || Math.hypot(px - bx, pz - bz) <= SNAP_TOL) continue;
        const proj = projectPtSeg(px, pz, ax, az, bx, bz);
        if (proj.d < TJUNCT_TOL && (!best || proj.d < best.d)) {
          best = { ...proj, oli, osi };
        }
      }
      if (best) {
        const opts = lines[best.oli].pts;
        const [ax, az] = opts[best.osi], [bx, bz] = opts[best.osi + 1];
        let { qx, qz } = best;
        if (Math.hypot(qx - ax, qz - az) <= SNAP_TOL) { qx = ax; qz = az; }
        else if (Math.hypot(qx - bx, qz - bz) <= SNAP_TOL) { qx = bx; qz = bz; }
        else {
          const sk = `${best.oli},${best.osi}`;
          if (!splits.has(sk)) splits.set(sk, []);
          splits.get(sk).push([best.t, qx, qz]);
        }
        if (best.d > SNAP_TOL) {
          if (!isEnd) ln.pts.unshift([qx, qz]);
          else ln.pts.push([qx, qz]);
        } else {
          ln.pts[endIdx] = [qx, qz];
        }
        snappedT++;
      }
    }
  });

  // Apply splits
  const splitLines = [];
  lines.forEach((ln, li) => {
    let cur = [ln.pts[0]];
    for (let si = 0; si < ln.pts.length - 1; si++) {
      const sp = splits.get(`${li},${si}`);
      if (sp) {
        sp.sort((a, b) => a[0] - b[0]);
        for (const [, qx, qz] of sp) {
          if (Math.hypot(qx - cur[cur.length - 1][0], qz - cur[cur.length - 1][1]) > 0.05) cur.push([qx, qz]);
          if (cur.length >= 2) splitLines.push({ tier: ln.tier, pts: cur });
          cur = [[qx, qz]];
        }
      }
      const nxt = ln.pts[si + 1];
      if (Math.hypot(nxt[0] - cur[cur.length - 1][0], nxt[1] - cur[cur.length - 1][1]) > 0.05) cur.push(nxt);
    }
    if (cur.length >= 2) splitLines.push({ tier: ln.tier, pts: cur });
  });

  // Build nodes & edges
  const nodes = [];
  const nodeGrid = new Map();
  function getOrAddNode(x, z) {
    const cx = Math.floor(x), cz = Math.floor(z);
    let bestI = -1, bestD = SNAP_TOL + 1e-9;
    for (let dx = -1; dx <= 1; dx++) {
      for (let dz = -1; dz <= 1; dz++) {
        for (const ni of nodeGrid.get(`${cx + dx},${cz + dz}`) || []) {
          const d = Math.hypot(x - nodes[ni][0], z - nodes[ni][1]);
          if (d < bestD) { bestD = d; bestI = ni; }
        }
      }
    }
    if (bestI >= 0) return bestI;
    const ni = nodes.length;
    nodes.push([x, z, sampleRaw(x, z)]);
    const k = `${cx},${cz}`;
    if (!nodeGrid.has(k)) nodeGrid.set(k, []);
    nodeGrid.get(k).push(ni);
    return ni;
  }

  const rawEdges = [];
  for (const seg of splitLines) {
    const a = getOrAddNode(seg.pts[0][0], seg.pts[0][1]);
    const b = getOrAddNode(seg.pts[seg.pts.length - 1][0], seg.pts[seg.pts.length - 1][1]);
    if (a === b && polyLen(seg.pts) < 1.0) continue;
    seg.pts[0] = [nodes[a][0], nodes[a][1]];
    seg.pts[seg.pts.length - 1] = [nodes[b][0], nodes[b][1]];
    rawEdges.push({ a, b, tier: seg.tier, pts: seg.pts });
  }

  // Merge degree-2 same-tier chains
  const adj = nodes.map(() => []);
  rawEdges.forEach((e, ei) => { adj[e.a].push(ei); adj[e.b].push(ei); });
  const isFixed = (ni) => {
    const inc = adj[ni];
    if (inc.length !== 2) return true;
    const e0 = rawEdges[inc[0]], e1 = rawEdges[inc[1]];
    return e0.a === e0.b || e1.a === e1.b || e0.tier !== e1.tier;
  };
  const used = new Uint8Array(rawEdges.length);
  const orient = (e, start) => (e.a === start ? [...e.pts] : [...e.pts].reverse());
  const mergedEdges = [];
  for (let ni = 0; ni < nodes.length; ni++) {
    if (!isFixed(ni)) continue;
    for (let ei of adj[ni]) {
      if (used[ei]) continue;
      used[ei] = 1;
      const tier = rawEdges[ei].tier;
      const pts = orient(rawEdges[ei], ni);
      let curN = rawEdges[ei].a === ni ? rawEdges[ei].b : rawEdges[ei].a;
      while (!isFixed(curN)) {
        const nxtEi = adj[curN][0] === ei ? adj[curN][1] : adj[curN][0];
        if (used[nxtEi]) break;
        used[nxtEi] = 1;
        ei = nxtEi;
        pts.push(...orient(rawEdges[ei], curN).slice(1));
        curN = rawEdges[ei].a === curN ? rawEdges[ei].b : rawEdges[ei].a;
      }
      mergedEdges.push({ a: ni, b: curN, tier, pts });
    }
  }

  // Compact nodes & sample elevations every 2m from raw DTM
  const remap = new Map();
  const cNodes = [];
  for (const e of mergedEdges) {
    for (const k of ['a', 'b']) {
      if (!remap.has(e[k])) { remap.set(e[k], cNodes.length); cNodes.push(nodes[e[k]]); }
      e[k] = remap.get(e[k]);
    }
  }

  const outNodes = cNodes.map(([x, z, el]) => [round1(x), round1(z), round1(el)]);
  const edges = [];
  for (const e of mergedEdges) {
    const len = polyLen(e.pts);
    if (len < 0.1) continue;
    const cum = [0];
    for (let i = 1; i < e.pts.length; i++) {
      cum.push(cum[i - 1] + Math.hypot(e.pts[i][0] - e.pts[i - 1][0], e.pts[i][1] - e.pts[i - 1][1]));
    }
    const nSteps = Math.max(1, Math.ceil(len / SAMPLE_STEP));
    const ds = len / nSteps;
    let up = 0, down = 0, maxGrade = 0;
    const elevs = [sampleRaw(e.pts[0][0], e.pts[0][1])];
    for (let s = 1; s <= nSteps; s++) {
      const d = Math.min(len, s * ds);
      let lo = 0, hi = cum.length - 1;
      while (hi - lo > 1) { const m = (lo + hi) >> 1; if (cum[m] <= d) lo = m; else hi = m; }
      const t = (cum[hi] - cum[lo]) > 1e-9 ? (d - cum[lo]) / (cum[hi] - cum[lo]) : 0;
      const x = e.pts[lo][0] + t * (e.pts[hi][0] - e.pts[lo][0]);
      const z = e.pts[lo][1] + t * (e.pts[hi][1] - e.pts[lo][1]);
      const h = sampleRaw(x, z);
      const dh = h - elevs[s - 1];
      if (dh > 0) up += dh; else down += -dh;
      elevs.push(h);
    }
    const win = Math.min(3, nSteps);
    for (let s = win; s <= nSteps; s++) {
      const g = Math.abs(elevs[s] - elevs[s - win]) / Math.max(0.5, win * ds);
      if (g > maxGrade) maxGrade = g;
    }
    const simp = rdp2D(e.pts, 0.08);
    const inner = [];
    for (let i = 1; i < simp.length - 1; i++) {
      const rx = round1(simp[i][0]), rz = round1(simp[i][1]);
      if (!inner.length || rx !== inner[inner.length - 2] || rz !== inner[inner.length - 1]) inner.push(rx, rz);
    }
    const rec = { a: e.a, b: e.b, len: round1(len), tier: e.tier, up: round1(up), down: round1(down), maxGrade: round3(maxGrade) };
    if (inner.length) rec.geom = inner;
    edges.push(rec);
  }

  // Write walkGraph.json & print summary
  const walkGraph = {
    meta: { tiers: WALK_TIERS, snapTolM: SNAP_TOL, tJunctionTolM: TJUNCT_TOL, elevSampleStepM: SAMPLE_STEP, elevSource: 'raw-dtm-10m', nodeCount: outNodes.length, edgeCount: edges.length },
    nodes: outNodes,
    edges,
  };
  const raw = Buffer.from(JSON.stringify(walkGraph));
  const gz = zlib.gzipSync(raw, { level: 9 });
  fs.writeFileSync(path.join(MAP_ROOT, 'data/walkGraph.json'), raw);
  console.log(`Built walkGraph.json: ${outNodes.length} nodes, ${edges.length} edges, T-junctions=${snappedT}, ${(gz.length / 1024).toFixed(1)} KB gz (${(raw.length / 1024).toFixed(1)} KB raw)`);
}

main();
