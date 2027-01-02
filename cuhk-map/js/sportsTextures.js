// Procedural, mipmapped CanvasTexture factory for CUHK outdoor sports grounds.
// Shared across all venues of the same sport type (zero external PNG assets,
// zero per-line Mesh, smooth mipmap anti-aliasing at overview zoom).

import * as THREE from 'three';

const LINE_WHITE = '#f0ede5';     // Soft off-white architectural markings (never harsh neon)
const LINE_SUBTLE = 'rgba(240,237,229,0.78)';

function makeCanvas(w, h) {
  const c = document.createElement('canvas');
  c.width = w;
  c.height = h;
  return c;
}

function finalizeTex(canvas, maxAniso = 8, wrapS = THREE.ClampToEdgeWrapping, wrapT = THREE.ClampToEdgeWrapping) {
  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.wrapS = wrapS;
  tex.wrapT = wrapT;
  tex.generateMipmaps = true;
  tex.minFilter = THREE.LinearMipmapLinearFilter;
  tex.magFilter = THREE.LinearFilter;
  tex.anisotropy = Math.min(8, maxAniso || 4);
  tex.needsUpdate = true;
  return tex;
}

// Subtle deterministic micro-grain so large court & turf surfaces read as refined diorama matte finish
function addMicroGrain(ctx, w, h, alpha = 0.025, step = 4) {
  let seed = 1337;
  const rnd = () => {
    seed = (seed * 16807) % 2147483647;
    return (seed - 1) / 2147483646;
  };
  for (let y = 0; y < h; y += step) {
    for (let x = 0; x < w; x += step) {
      const v = rnd() > 0.5 ? 255 : 0;
      ctx.fillStyle = `rgba(${v},${v},${v},${alpha * rnd()})`;
      ctx.fillRect(x, y, step, step);
    }
  }
}

/**
 * Running track lane strip texture mapped parametrically around continuous stadium curves:
 *   u in [0..1] = inner curb (0) -> outer curb (1)
 *   v in [0..1] = full lap perimeter (0 = start of west straight, repeats cleanly)
 */
export function createTrackTexture(lanes = 8, maxAniso = 8) {
  const W = 512, H = 1024;
  const c = makeCanvas(W, H);
  const ctx = c.getContext('2d');

  // Low-saturation brick-red / terracotta synthetic all-weather track
  ctx.fillStyle = '#b96d5c';
  ctx.fillRect(0, 0, W, H);

  // Subtle radial tone variation across lanes (slightly warmer inner lanes)
  const grad = ctx.createLinearGradient(0, 0, W, 0);
  grad.addColorStop(0, 'rgba(155,74,58,0.12)');
  grad.addColorStop(0.5, 'rgba(255,235,220,0.03)');
  grad.addColorStop(1, 'rgba(120,58,46,0.14)');
  ctx.fillStyle = grad;
  ctx.fillRect(0, 0, W, H);
  addMicroGrain(ctx, W, H, 0.03, 4);

  // Inner aluminum-white curb rail & outer edge trim
  ctx.fillStyle = '#e5e2d9';
  ctx.fillRect(0, 0, 12, H);
  ctx.fillStyle = 'rgba(85,52,44,0.30)';
  ctx.fillRect(12, 0, 4, H);
  ctx.fillStyle = 'rgba(235,232,223,0.75)';
  ctx.fillRect(W - 8, 0, 8, H);

  // White lane divider lines
  const usable = W - 20;
  const lanePx = usable / lanes;
  ctx.fillStyle = LINE_WHITE;
  const lw = Math.max(3, Math.round(lanePx * 0.068));
  for (let i = 1; i < lanes; i++) {
    const x = Math.round(12 + i * lanePx - lw * 0.5);
    ctx.fillRect(x, 0, lw, H);
  }

  // Finish line & staggered start ticks (Canvas Y=0 maps to UV v=1 due to flipY=true).
  // West straight sits at v in [0.00..0.22], i.e., Canvas Y in [0.78*H .. 1.00*H].
  const yFinish = Math.round(H * 0.84); // right in front of west spectator grandstand
  ctx.fillStyle = LINE_WHITE;
  ctx.fillRect(12, yFinish - 2, usable, 4);
  ctx.fillStyle = 'rgba(90,46,38,0.32)';
  ctx.fillRect(12, yFinish - 4, usable, 2);
  ctx.fillRect(12, yFinish + 2, usable, 2);

  // Subtle 100m straight start line near north end of west straight (v ~ 0.03 -> Y ~ 0.97*H)
  ctx.fillStyle = LINE_SUBTLE;
  ctx.fillRect(12, Math.round(H * 0.97), usable, 3);

  // Staggered 400m / 200m lane start marks (crisp 3px ticks per lane)
  for (let i = 0; i < lanes; i++) {
    const x0 = Math.round(14 + i * lanePx + 3);
    const wTick = Math.max(6, Math.round(lanePx - 8));
    // Staggered 400m start just behind finish on west straight
    const yStagger = Math.max(8, yFinish - 16 - Math.round(i * 11));
    ctx.fillRect(x0, yStagger, wTick, 3);
    // 200m curve stagger on east back straight (v ~ 0.56 -> Y ~ 0.44*H)
    const y200 = Math.round(H * 0.44) - Math.round(i * 7);
    ctx.fillRect(x0, y200, wTick, 3);
  }

  return finalizeTex(c, maxAniso, THREE.ClampToEdgeWrapping, THREE.RepeatWrapping);
}

/**
 * Full-size FIFA grass football pitch texture (length along V, width along U).
 * Includes ultra-subtle alternating mowing stripes and crisp soft-white markings.
 */
export function createSoccerTexture(maxAniso = 8) {
  const W = 1024, H = 1024;
  const c = makeCanvas(W, H);
  const ctx = c.getContext('2d');

  // Base calm campus turf green
  ctx.fillStyle = '#84b07e';
  ctx.fillRect(0, 0, W, H);

  // Subtle alternating horizontal mowing stripes (14 bands)
  const bands = 14;
  const bandH = H / bands;
  for (let i = 0; i < bands; i++) {
    if (i % 2 === 0) {
      ctx.fillStyle = 'rgba(255,255,245,0.055)';
      ctx.fillRect(0, i * bandH, W, bandH);
    } else {
      ctx.fillStyle = 'rgba(42,68,42,0.035)';
      ctx.fillRect(0, i * bandH, W, bandH);
    }
  }
  addMicroGrain(ctx, W, H, 0.022, 4);

  // Pitch boundary inset (3.2% margin so outer touchlines never clip on UV edge)
  const mx = W * 0.035, my = H * 0.032;
  const pw = W - mx * 2, ph = H - my * 2;
  const cx = W * 0.5, cy = H * 0.5;
  const lw = 6;

  ctx.strokeStyle = LINE_WHITE;
  ctx.fillStyle = LINE_WHITE;
  ctx.lineWidth = lw;
  ctx.lineJoin = 'miter';

  // Touchlines & goal lines
  ctx.strokeRect(mx, my, pw, ph);

  // Halfway line
  ctx.beginPath();
  ctx.moveTo(mx, cy);
  ctx.lineTo(mx + pw, cy);
  ctx.stroke();

  // Centre circle (radius = 9.15m on ~62m width x ~92m length -> elliptical in square UV!)
  const rx = (9.15 / 62) * pw;
  const ry = (9.15 / 92) * ph;
  ctx.beginPath();
  ctx.ellipse(cx, cy, rx, ry, 0, 0, Math.PI * 2);
  ctx.stroke();
  // Centre spot
  ctx.beginPath();
  ctx.ellipse(cx, cy, 5.5, 5.5, 0, 0, Math.PI * 2);
  ctx.fill();

  // Penalty areas (40.32m x 16.5m), goal areas (18.32m x 5.5m), penalty spots (11m), penalty arcs
  const penW = (40.32 / 62) * pw;
  const penH = (16.5 / 92) * ph;
  const goalW = (18.32 / 62) * pw;
  const goalH = (5.5 / 92) * ph;
  const spotD = (11.0 / 92) * ph;
  const arcHalfAng = Math.acos((16.5 - 11.0) / 9.15);

  for (const top of [true, false]) {
    const yEdge = top ? my : my + ph;
    const dir = top ? 1 : -1;
    // 18-yard box
    ctx.strokeRect(cx - penW * 0.5, top ? yEdge : yEdge - penH, penW, penH);
    // 6-yard box
    ctx.strokeRect(cx - goalW * 0.5, top ? yEdge : yEdge - goalH, goalW, goalH);
    // Penalty spot
    const sy = yEdge + dir * spotD;
    ctx.beginPath();
    ctx.ellipse(cx, sy, 5, 5, 0, 0, Math.PI * 2);
    ctx.fill();
    // Penalty arc outside 18-yard box
    ctx.beginPath();
    if (top) {
      ctx.ellipse(cx, sy, rx, ry, 0, Math.PI * 0.5 - arcHalfAng, Math.PI * 0.5 + arcHalfAng);
    } else {
      ctx.ellipse(cx, sy, rx, ry, 0, -Math.PI * 0.5 - arcHalfAng, -Math.PI * 0.5 + arcHalfAng);
    }
    ctx.stroke();
  }

  // Four corner arcs
  const crx = (1.6 / 62) * pw, cry = (1.6 / 92) * ph;
  const corners = [
    [mx, my, 0, Math.PI * 0.5],
    [mx + pw, my, Math.PI * 0.5, Math.PI],
    [mx + pw, my + ph, Math.PI, Math.PI * 1.5],
    [mx, my + ph, Math.PI * 1.5, Math.PI * 2],
  ];
  for (const [x, y, a0, a1] of corners) {
    ctx.beginPath();
    ctx.ellipse(x, y, crx, cry, 0, a0, a1);
    ctx.stroke();
  }

  return finalizeTex(c, maxAniso);
}

/**
 * Full-size FIBA outdoor basketball court texture (28m along V, 15m along U)
 * or compact half-court (14m x 15m) with low-saturation green/terracotta CUHK palette.
 */
export function createBasketballTexture(halfCourt = false, maxAniso = 8) {
  const W = 512, H = halfCourt ? 512 : 1024;
  const c = makeCanvas(W, H);
  const ctx = c.getContext('2d');

  // Outer surround apron (slightly deeper muted slate-green)
  ctx.fillStyle = '#4e736b';
  ctx.fillRect(0, 0, W, H);

  const mx = W * 0.055;
  const my = H * (halfCourt ? 0.065 : 0.045);
  const pw = W - mx * 2;
  const ph = H - my * 2;

  // Main playing floor: low-saturation teal-green acrylic
  ctx.fillStyle = '#629388';
  ctx.fillRect(mx, my, pw, ph);
  addMicroGrain(ctx, W, H, 0.024, 4);

  const cx = W * 0.5;
  const cy = H * 0.5;
  const sx = pw / 15.0; // px per meter across width
  const sy = ph / (halfCourt ? 14.0 : 28.0); // px per meter along length

  // Painted areas (keys + center circle) in calm warm brick-terracotta
  const keyW = 4.9 * sx;
  const keyH = 5.8 * sy;
  const ftR_x = 1.8 * sx, ftR_y = 1.8 * sy;

  ctx.fillStyle = '#bd7a66';
  // Top / primary end key
  ctx.fillRect(cx - keyW * 0.5, my, keyW, keyH);
  if (!halfCourt) {
    // Bottom end key
    ctx.fillRect(cx - keyW * 0.5, my + ph - keyH, keyW, keyH);
    // Center circle fill
    ctx.beginPath();
    ctx.ellipse(cx, cy, ftR_x, ftR_y, 0, 0, Math.PI * 2);
    ctx.fill();
  }

  ctx.strokeStyle = LINE_WHITE;
  ctx.lineWidth = 4.2;

  // Outer court boundary
  ctx.strokeRect(mx, my, pw, ph);

  // Half-court line & center circle
  if (!halfCourt) {
    ctx.beginPath();
    ctx.moveTo(mx, cy);
    ctx.lineTo(mx + pw, cy);
    ctx.stroke();
    ctx.beginPath();
    ctx.ellipse(cx, cy, ftR_x, ftR_y, 0, 0, Math.PI * 2);
    ctx.stroke();
  } else {
    // Half-court end center semicircle at bottom edge
    ctx.beginPath();
    ctx.ellipse(cx, my + ph, ftR_x, ftR_y, 0, Math.PI, Math.PI * 2);
    ctx.stroke();
  }

  // Draw FIBA key, free-throw semicircle, restricted area, and 3-point arc at each end
  const ends = halfCourt ? [true] : [true, false];
  for (const top of ends) {
    const yBase = top ? my : my + ph;
    const dir = top ? 1 : -1;
    const yFT = yBase + dir * keyH;
    const yRim = yBase + dir * (1.575 * sy);

    // Key box
    ctx.strokeRect(cx - keyW * 0.5, top ? yBase : yBase - keyH, keyW, keyH);

    // Free-throw semicircle outside key
    ctx.beginPath();
    if (top) ctx.ellipse(cx, yFT, ftR_x, ftR_y, 0, 0, Math.PI);
    else ctx.ellipse(cx, yFT, ftR_x, ftR_y, 0, Math.PI, Math.PI * 2);
    ctx.stroke();

    // Restricted area no-charge semicircle (1.25m radius around rim)
    ctx.beginPath();
    if (top) ctx.ellipse(cx, yRim, 1.25 * sx, 1.25 * sy, 0, 0, Math.PI);
    else ctx.ellipse(cx, yRim, 1.25 * sx, 1.25 * sy, 0, Math.PI, Math.PI * 2);
    ctx.stroke();

    // 3-point line: straight corner lines 0.9m from sidelines meeting 6.75m arc
    const cornerOff = 0.9 * sx;
    const xL = mx + cornerOff;
    const xR = mx + pw - cornerOff;
    const halfSpanM = 7.5 - 0.9; // 6.6m
    const dyArcM = Math.sqrt(Math.max(0.01, 6.75 * 6.75 - halfSpanM * halfSpanM)); // ~1.41m
    const yStraightEnd = yRim + dir * (dyArcM * sy);
    const aJoin = Math.asin(dyArcM / 6.75);

    ctx.beginPath();
    ctx.moveTo(xL, yBase);
    ctx.lineTo(xL, yStraightEnd);
    if (top) {
      ctx.ellipse(cx, yRim, 6.75 * sx, 6.75 * sy, 0, Math.PI - aJoin, aJoin, true);
    } else {
      ctx.ellipse(cx, yRim, 6.75 * sx, 6.75 * sy, 0, Math.PI + aJoin, Math.PI * 2 - aJoin, false);
    }
    ctx.lineTo(xR, yBase);
    ctx.stroke();
  }

  return finalizeTex(c, maxAniso);
}

/**
 * Two-tone acrylic hard-court tennis texture (23.77m x 10.97m playing court
 * centered inside a contrasting sage-green outer buffer zone).
 * @param {number} courtUFrac Fraction of texture width occupied by doubles width (10.97m)
 * @param {number} courtVFrac Fraction of texture height occupied by baseline length (23.77m)
 */
export function createTennisTexture(courtUFrac = 0.72, courtVFrac = 0.72, maxAniso = 8) {
  const W = 512, H = 1024;
  const c = makeCanvas(W, H);
  const ctx = c.getContext('2d');

  // Outer runback & side buffer zone: calm sage-green hard court
  ctx.fillStyle = '#688c79';
  ctx.fillRect(0, 0, W, H);

  const cw = W * courtUFrac;
  const ch = H * courtVFrac;
  const x0 = (W - cw) * 0.5;
  const y0 = (H - ch) * 0.5;

  // Inner playing court: low-saturation slate-blue hard court
  ctx.fillStyle = '#507d90';
  ctx.fillRect(x0, y0, cw, ch);
  addMicroGrain(ctx, W, H, 0.022, 4);

  // Subtle shadow strip right under the center net
  ctx.fillStyle = 'rgba(26,42,48,0.16)';
  ctx.fillRect(x0 - 10, H * 0.5 - 4, cw + 20, 8);

  const cx = W * 0.5, cy = H * 0.5;
  // Standard tennis proportions: singles = 8.23 / 10.97 = 0.7502; service line = 6.40 / 11.885 = 0.5385 from net
  const alleyW = cw * (1.37 / 10.97);
  const svcDist = (ch * 0.5) * (6.40 / 11.885);

  ctx.strokeStyle = LINE_WHITE;
  ctx.lineWidth = 4.2;

  // Doubles outer box (baselines + doubles sidelines)
  ctx.strokeRect(x0, y0, cw, ch);

  // Singles sidelines
  ctx.beginPath();
  ctx.moveTo(x0 + alleyW, y0);
  ctx.lineTo(x0 + alleyW, y0 + ch);
  ctx.moveTo(x0 + cw - alleyW, y0);
  ctx.lineTo(x0 + cw - alleyW, y0 + ch);
  ctx.stroke();

  // Service lines
  ctx.beginPath();
  ctx.moveTo(x0 + alleyW, cy - svcDist);
  ctx.lineTo(x0 + cw - alleyW, cy - svcDist);
  ctx.moveTo(x0 + alleyW, cy + svcDist);
  ctx.lineTo(x0 + cw - alleyW, cy + svcDist);
  ctx.stroke();

  // Center service line
  ctx.beginPath();
  ctx.moveTo(cx, cy - svcDist);
  ctx.lineTo(cx, cy + svcDist);
  ctx.stroke();

  // Baseline center marks
  ctx.beginPath();
  ctx.moveTo(cx, y0);
  ctx.lineTo(cx, y0 + 10);
  ctx.moveTo(cx, y0 + ch - 10);
  ctx.lineTo(cx, y0 + ch);
  ctx.stroke();

  return finalizeTex(c, maxAniso);
}

/**
 * Practice grass / handball / 5-a-side field texture (Lingnan west practice field [15]).
 */
export function createHandballTexture(maxAniso = 8) {
  const W = 512, H = 1024;
  const c = makeCanvas(W, H);
  const ctx = c.getContext('2d');

  ctx.fillStyle = '#87b282';
  ctx.fillRect(0, 0, W, H);
  for (let i = 0; i < 10; i++) {
    ctx.fillStyle = i % 2 === 0 ? 'rgba(255,255,245,0.05)' : 'rgba(42,68,42,0.03)';
    ctx.fillRect(0, (i * H) / 10, W, H / 10);
  }
  addMicroGrain(ctx, W, H, 0.02, 4);

  const mx = W * 0.14, my = H * 0.12;
  const pw = W - mx * 2, ph = H - my * 2;
  const cx = W * 0.5, cy = H * 0.5;
  ctx.strokeStyle = LINE_WHITE;
  ctx.lineWidth = 4.5;
  ctx.strokeRect(mx, my, pw, ph);

  // Halfway line & center circle
  ctx.beginPath();
  ctx.moveTo(mx, cy); ctx.lineTo(mx + pw, cy);
  ctx.stroke();
  ctx.beginPath();
  ctx.ellipse(cx, cy, pw * 0.14, ph * 0.075, 0, 0, Math.PI * 2);
  ctx.stroke();

  // Handball / mini-pitch 6m goal arcs at both ends
  for (const top of [true, false]) {
    const y0 = top ? my : my + ph;
    ctx.beginPath();
    if (top) ctx.ellipse(cx, y0, pw * 0.28, ph * 0.14, 0, 0, Math.PI);
    else ctx.ellipse(cx, y0, pw * 0.28, ph * 0.14, 0, Math.PI, Math.PI * 2);
    ctx.stroke();
  }
  return finalizeTex(c, maxAniso);
}

/**
 * Outdoor volleyball / multi-purpose hard court texture (Lingnan south-west court [17]).
 */
export function createVolleyballTexture(maxAniso = 8) {
  const W = 512, H = 1024;
  const c = makeCanvas(W, H);
  const ctx = c.getContext('2d');

  ctx.fillStyle = '#6c8d7b';
  ctx.fillRect(0, 0, W, H);
  const mx = W * 0.11, my = H * 0.12;
  const pw = W - mx * 2, ph = H - my * 2;
  ctx.fillStyle = '#5a8c89';
  ctx.fillRect(mx, my, pw, ph);
  addMicroGrain(ctx, W, H, 0.022, 4);

  const cy = H * 0.5;
  const atk = ph * (3.0 / 18.0);
  ctx.strokeStyle = LINE_WHITE;
  ctx.lineWidth = 4.5;
  ctx.strokeRect(mx, my, pw, ph);
  ctx.beginPath();
  ctx.moveTo(mx, cy); ctx.lineTo(mx + pw, cy);
  ctx.moveTo(mx, cy - atk); ctx.lineTo(mx + pw, cy - atk);
  ctx.moveTo(mx, cy + atk); ctx.lineTo(mx + pw, cy + atk);
  ctx.stroke();

  return finalizeTex(c, maxAniso);
}

/**
 * Archery & Woodball turf range texture (south of Haddon-Cave [12]).
 */
export function createArcheryTexture(maxAniso = 8) {
  const W = 1024, H = 512;
  const c = makeCanvas(W, H);
  const ctx = c.getContext('2d');

  ctx.fillStyle = '#89b383';
  ctx.fillRect(0, 0, W, H);
  for (let i = 0; i < 12; i++) {
    ctx.fillStyle = i % 2 === 0 ? 'rgba(255,255,245,0.05)' : 'rgba(42,68,42,0.03)';
    ctx.fillRect((i * W) / 12, 0, W / 12, H);
  }
  addMicroGrain(ctx, W, H, 0.022, 4);

  const mx = W * 0.03, my = H * 0.06;
  ctx.strokeStyle = 'rgba(240,237,229,0.72)';
  ctx.lineWidth = 4;
  ctx.strokeRect(mx, my, W - mx * 2, H - my * 2);

  // Shooting line & 30m/50m distance yardage lines
  for (const frac of [0.16, 0.45, 0.72]) {
    const x = mx + (W - mx * 2) * frac;
    ctx.beginPath();
    ctx.setLineDash(frac === 0.16 ? [] : [12, 10]);
    ctx.moveTo(x, my);
    ctx.lineTo(x, H - my);
    ctx.stroke();
  }
  ctx.setLineDash([]);
  return finalizeTex(c, maxAniso);
}

/**
 * Submerged 8-lane competition pool bottom T-markings (transparent alpha overlay
 * seated softly beneath/on the animated water.js pool surface).
 */
export function createPoolBottomTexture(lanes = 8, maxAniso = 8) {
  const W = 1024, H = 512;
  const c = makeCanvas(W, H);
  const ctx = c.getContext('2d');
  ctx.clearRect(0, 0, W, H);

  // Deep cool navy-teal submerged tile markings
  ctx.fillStyle = 'rgba(18, 66, 94, 0.56)';
  const laneH = H / lanes;
  const xStart = Math.round(W * 0.055);
  const xEnd = Math.round(W * 0.945);
  const barH = Math.max(5, Math.round(laneH * 0.13));
  const tArm = Math.round(laneH * 0.46);

  for (let i = 0; i < lanes; i++) {
    const yc = Math.round((i + 0.5) * laneH);
    // Center bottom lane stripe
    ctx.fillRect(xStart, yc - barH * 0.5, xEnd - xStart, barH);
    // End T-crossbars (2m from walls)
    ctx.fillRect(xStart, yc - tArm * 0.5, barH * 1.1, tArm);
    ctx.fillRect(xEnd - barH * 1.1, yc - tArm * 0.5, barH * 1.1, tArm);
  }

  // Subtle 5m backstroke warning ticks along pool sides
  ctx.fillStyle = 'rgba(220, 96, 86, 0.36)';
  const x5mL = Math.round(W * 0.10);
  const x5mR = Math.round(W * 0.90);
  ctx.fillRect(x5mL, 0, 4, H);
  ctx.fillRect(x5mR, 0, 4, H);

  return finalizeTex(c, maxAniso);
}

/**
 * Light warm ceramic/stone tiled pool deck texture.
 */
export function createPoolDeckTexture(maxAniso = 8) {
  const S = 256;
  const c = makeCanvas(S, S);
  const ctx = c.getContext('2d');
  ctx.fillStyle = '#ddd8ce';
  ctx.fillRect(0, 0, S, S);
  addMicroGrain(ctx, S, S, 0.02, 4);
  ctx.strokeStyle = 'rgba(135, 130, 120, 0.22)';
  ctx.lineWidth = 2;
  const step = 32;
  for (let i = 0; i <= S; i += step) {
    ctx.beginPath(); ctx.moveTo(i, 0); ctx.lineTo(i, S); ctx.stroke();
    ctx.beginPath(); ctx.moveTo(0, i); ctx.lineTo(S, i); ctx.stroke();
  }
  return finalizeTex(c, maxAniso, THREE.RepeatWrapping, THREE.RepeatWrapping);
}
