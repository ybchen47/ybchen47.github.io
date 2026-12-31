#!/usr/bin/env python3
"""
Offline geometry compressor & initial/deferred data splitter for CUHK 3D Campus Map.

Takes the full `data/features.json` (or `--input` archive) and produces:
  - data/features.json  (initial screen core: roads, campusOutline, campus buildings,
                         waters, pitches, zones, zoneAnchors, holidays, meta)
  - data/context.json   (deferred surrounding 552 context buildings)
  - data/shuttle.json   (deferred 14 shuttleRoutes + 51 shuttleStops)

Compression rules:
  - Straight segments on roads and shuttleRoutes[].path collapse to endpoints only.
  - Curves keep Ramer-Douglas-Peucker chord error <= 0.035m (strictly <= 0.05m).
  - Rail tracks lock vertices near University Station (340, 625) and endpoints.
  - Shuttle routes lock all pathHalfWidth transition vertices and endpoints.
  - All coordinates and geometry floats are rounded uniformly to 1 decimal place (0.1m).
  - Unused legacy `busStops` key is omitted.
"""

import argparse
import gzip
import json
import math
import os
import sys
from pathlib import Path


def round1(v):
    if isinstance(v, bool) or not isinstance(v, (int, float)):
        return v
    r = round(float(v), 1)
    if r == 0.0:
        return 0
    if r == int(r):
        return int(r)
    return r


def rpt2(pt):
    return [round1(pt[0]), round1(pt[1])]


def pt_seg_dist(px, pz, ax, az, bx, bz):
    dx = bx - ax
    dz = bz - az
    l2 = dx * dx + dz * dz
    if l2 < 1e-12:
        return math.hypot(px - ax, pz - az)
    t = ((px - ax) * dx + (pz - az) * dz) / l2
    if t < 0.0:
        t = 0.0
    elif t > 1.0:
        t = 1.0
    return math.hypot(px - (ax + t * dx), pz - (az + t * dz))


def rdp_indices(pts, eps, locked=None):
    n = len(pts)
    if n <= 2:
        return list(range(n))
    keep = [False] * n
    keep[0] = True
    keep[-1] = True
    if locked:
        for i in locked:
            if 0 <= i < n:
                keep[i] = True

    anchors = [i for i in range(n) if keep[i]]
    for a_idx in range(len(anchors) - 1):
        stack = [(anchors[a_idx], anchors[a_idx + 1])]
        while stack:
            i, j = stack.pop()
            if j <= i + 1:
                continue
            ax, az = pts[i][0], pts[i][1]
            bx, bz = pts[j][0], pts[j][1]
            max_d = -1.0
            best_k = -1
            for k in range(i + 1, j):
                d = pt_seg_dist(pts[k][0], pts[k][1], ax, az, bx, bz)
                if d > max_d:
                    max_d = d
                    best_k = k
            if max_d > eps and best_k != -1:
                keep[best_k] = True
                stack.append((i, best_k))
                stack.append((best_k, j))

    return [i for i in range(n) if keep[i]]


def measure_chord_error(orig_pts, idxs, out_pts):
    max_chord = 0.0
    max_total = 0.0
    for s in range(len(idxs) - 1):
        i0, i1 = idxs[s], idxs[s + 1]
        ox0, oz0 = orig_pts[i0][0], orig_pts[i0][1]
        ox1, oz1 = orig_pts[i1][0], orig_pts[i1][1]
        rx0, rz0 = out_pts[s][0], out_pts[s][1]
        rx1, rz1 = out_pts[s + 1][0], out_pts[s + 1][1]
        for k in range(i0, i1 + 1):
            px, pz = orig_pts[k][0], orig_pts[k][1]
            dc = pt_seg_dist(px, pz, ox0, oz0, ox1, oz1)
            dt = pt_seg_dist(px, pz, rx0, rz0, rx1, rz1)
            if dc > max_chord:
                max_chord = dc
            if dt > max_total:
                max_total = dt
    return max_chord, max_total


def simplify_building(b):
    nb = dict(b)
    if 'o' in nb:
        nb['o'] = [rpt2(pt) for pt in nb['o']]
    if 'i' in nb and nb['i']:
        nb['i'] = [[rpt2(pt) for pt in ring] for ring in nb['i']]
    for k in ('cx', 'cz', 'gElev', 'baseY', 'topY', 'h', 'area'):
        if k in nb and isinstance(nb[k], (int, float)):
            nb[k] = round1(nb[k])
    return nb


def dump_compact(obj):
    return json.dumps(obj, separators=(',', ':'), ensure_ascii=False).encode('utf-8')


def gz_size(raw_bytes):
    return len(gzip.compress(raw_bytes, compresslevel=9))


def main():
    parser = argparse.ArgumentParser(description='Compress & split CUHK map features.json')
    parser.add_argument('--input', help='Source full features.json path')
    parser.add_argument('--out-dir', help='Output data directory')
    parser.add_argument('--sync-holidays', action='store_true',
                        help='Refresh only the bundled holiday dates from academicCalendar.json')
    parser.add_argument('--eps', type=float, default=0.035, help='RDP chord-error tolerance in metres (default 0.035)')
    args = parser.parse_args()

    # The live panels need holidays before the optional transit planner loads.
    data = Path(__file__).resolve().parents[1] / 'data'
    holidays = json.loads((data / 'academicCalendar.json').read_text(encoding='utf-8'))['holidays']
    if args.sync_holidays:
        if args.input or args.out_dir:
            parser.error('--sync-holidays operates on the bundled data only')
        core = data / 'features.json'
        features = json.loads(core.read_bytes())
        features['holidays'] = holidays
        core.write_bytes(dump_compact(features))
        print(f'Synced {len(holidays)} public holidays')
        return
    if not args.input or not args.out_dir:
        parser.error('compression requires --input and --out-dir')

    raw_in = open(args.input, 'rb').read()
    src = json.loads(raw_in)

    # 1. Simplify roads
    roads_out = {}
    road_orig_pts = 0
    road_new_pts = 0
    road_max_chord = 0.0
    road_max_total = 0.0
    for tier, lines in (src.get('roads') or {}).items():
        tier_out = []
        for ln in lines:
            road_orig_pts += len(ln)
            locked = set()
            if tier == 'rail':
                # Preserve vertices near MTR University Station (340, 625) for eastRail.js track lookup
                for idx, pt in enumerate(ln):
                    if math.hypot(pt[0] - 340.0, pt[1] - 625.0) < 15.0:
                        locked.add(idx)
            idxs = rdp_indices(ln, args.eps, locked)
            out_ln = [rpt2(ln[i]) for i in idxs]
            dc, dt = measure_chord_error(ln, idxs, out_ln)
            road_max_chord = max(road_max_chord, dc)
            road_max_total = max(road_max_total, dt)
            tier_out.append(out_ln)
            road_new_pts += len(out_ln)
        roads_out[tier] = tier_out

    # 2. Simplify campusOutline (2D [x, z], 1 decimal)
    outline_out = []
    for ln in (src.get('campusOutline') or []):
        pts2d = [[p[0], p[2] if len(p) >= 3 else p[1]] for p in ln]
        idxs = rdp_indices(pts2d, 0.05)
        outline_out.append([rpt2(pts2d[i]) for i in idxs])

    # 3. Split buildings -> campus vs context
    campus_bldgs = []
    context_bldgs = []
    for b in (src.get('buildings') or []):
        sb = simplify_building(b)
        if sb.get('campus'):
            campus_bldgs.append(sb)
        else:
            context_bldgs.append(sb)

    # 4. Simplify waters & pitches
    waters_out = []
    for w in (src.get('waters') or []):
        nw = dict(w)
        nw['o'] = [rpt2(pt) for pt in nw.get('o', [])]
        if nw.get('i'):
            nw['i'] = [[rpt2(pt) for pt in ring] for ring in nw['i']]
        waters_out.append(nw)

    pitches_out = []
    for p in (src.get('pitches') or []):
        np_ = dict(p)
        np_['o'] = [rpt2(pt) for pt in np_.get('o', [])]
        if np_.get('i'):
            np_['i'] = [[rpt2(pt) for pt in ring] for ring in np_['i']]
        pitches_out.append(np_)

    # 5. Simplify shuttleRoutes & shuttleStops
    sr_out = []
    sr_orig_pts = 0
    sr_new_pts = 0
    sr_max_chord = 0.0
    sr_max_total = 0.0
    for sr in (src.get('shuttleRoutes') or []):
        nsr = dict(sr)
        pts = sr.get('path') or []
        hws = sr.get('pathHalfWidth')
        sr_orig_pts += len(pts)
        locked = set()
        if hws and len(hws) == len(pts):
            for i in range(1, len(hws)):
                if hws[i] != hws[i - 1]:
                    locked.add(i - 1)
                    locked.add(i)
        idxs = rdp_indices(pts, args.eps, locked)
        out_pts = [rpt2(pts[i]) for i in idxs]
        dc, dt = measure_chord_error(pts, idxs, out_pts)
        sr_max_chord = max(sr_max_chord, dc)
        sr_max_total = max(sr_max_total, dt)
        nsr['path'] = out_pts
        if hws and len(hws) == len(pts):
            nsr['pathHalfWidth'] = [round1(hws[i]) for i in idxs]
        if 'lengthM' in nsr and isinstance(nsr['lengthM'], (int, float)):
            nsr['lengthM'] = round1(nsr['lengthM'])
        if 'stops' in nsr:
            nsr['stops'] = [
                {**st, **({'dist': round1(st['dist'])} if 'dist' in st else {})}
                for st in nsr['stops']
            ]
        sr_out.append(nsr)
        sr_new_pts += len(out_pts)

    stops_out = []
    for st in (src.get('shuttleStops') or []):
        nst = dict(st)
        for k in ('x', 'y', 'z'):
            if k in nst and isinstance(nst[k], (int, float)):
                nst[k] = round1(nst[k])
        stops_out.append(nst)

    # Round zoneAnchors
    anchors_out = {
        k: [round1(v) for v in coords]
        for k, coords in (src.get('zoneAnchors') or {}).items()
    }

    # Assemble core features.json (initial screen)
    core_features = {
        'meta': src.get('meta', {}),
        'zones': src.get('zones', {}),
        'zoneAnchors': anchors_out,
        'holidays': holidays,
        'campusOutline': outline_out,
        'roads': roads_out,
        'waters': waters_out,
        'pitches': pitches_out,
        'buildings': campus_bldgs,
    }
    context_payload = {'buildings': context_bldgs}
    shuttle_payload = {
        'shuttleRoutes': sr_out,
        'shuttleStops': stops_out,
    }

    os.makedirs(args.out_dir, exist_ok=True)
    files = [
        ('features.json', core_features),
        ('context.json', context_payload),
        ('shuttle.json', shuttle_payload),
    ]
    total_gz = 0
    total_raw = 0
    print(f'Input features.json: {gz_size(raw_in)/1024:.1f} KB gz ({len(raw_in)/1024:.1f} KB raw)')
    for fname, obj in files:
        raw = dump_compact(obj)
        gz = gz_size(raw)
        total_gz += gz
        total_raw += len(raw)
        out_path = os.path.join(args.out_dir, fname)
        with open(out_path, 'wb') as f:
            f.write(raw)
        print(f'  -> {fname:15s}: {gz/1024:6.1f} KB gz ({len(raw)/1024:6.1f} KB raw)')

    print(f'Combined (all 3): {total_gz/1024:.1f} KB gz ({total_raw/1024:.1f} KB raw)')
    print(f'Roads pts:   {road_orig_pts} -> {road_new_pts} (-{(1-road_new_pts/road_orig_pts)*100:.1f}%) | max chord err: {road_max_chord:.4f}m | max total err w/ 0.1m rounding: {road_max_total:.4f}m')
    print(f'Shuttle pts: {sr_orig_pts} -> {sr_new_pts} (-{(1-sr_new_pts/sr_orig_pts)*100:.1f}%) | max chord err: {sr_max_chord:.4f}m | max total err w/ 0.1m rounding: {sr_max_total:.4f}m')
    print(f'Buildings:   {len(campus_bldgs)} campus + {len(context_bldgs)} context')


if __name__ == '__main__':
    main()
