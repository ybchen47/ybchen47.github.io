import * as THREE from 'three';
import { paintSign, SIGN_HEIGHT, SIGN_WIDTH, STOP_COLORS } from './stopSign.js';

const glass = '#1e293b', white = '#ffffff', cream = '#fcfaf2';
const purple = '#6b3fa0', green = '#1b8a5a';
const halfPi = Math.PI / 2;

// Bake the small mouldings, panels and wheel assemblies into one shared
// mesh per vehicle type. Only the route-coloured roof needs separate paint.
export function parts(withGlow = false) {
  const positions = [], normals = [], colors = [], indices = [];
  const glows = withGlow ? [] : null;
  const up = new THREE.Vector3(0, 1, 0);
  function add(geo, color, x = 0, y = 0, z = 0, glow = null) {
    geo.translate(x, y, z);
    const { position, normal } = geo.attributes;
    const c = new THREE.Color(color);
    let gr = 0, gg = 0, gb = 0;
    if (glows && glow) {
      if (Array.isArray(glow)) {
        gr = glow[0]; gg = glow[1]; gb = glow[2];
      } else {
        const gc = new THREE.Color(glow);
        gr = gc.r; gg = gc.g; gb = gc.b;
      }
    }
    const start = positions.length / 3;
    const count = geo.index ? geo.index.count : position.count;
    for (let i = 0; i < count; i++) indices.push(start + (geo.index ? geo.index.getX(i) : i));
    for (let k = 0; k < position.count; k++) {
      positions.push(position.getX(k), position.getY(k), position.getZ(k));
      normals.push(normal.getX(k), normal.getY(k), normal.getZ(k));
      colors.push(c.r, c.g, c.b);
      if (glows) glows.push(gr, gg, gb);
    }
    geo.dispose();
  }
  function box(color, x, y, z, w, h, l, tilt = 0, glow = null) {
    add(new THREE.BoxGeometry(w, h, l).rotateX(tilt), color, x, y, z, glow);
  }
  function rod(color, a, b, radius, sides = 8) {
    const p = new THREE.Vector3(...a), q = new THREE.Vector3(...b);
    const dir = q.clone().sub(p);
    const geo = new THREE.CylinderGeometry(radius, radius, dir.length(), sides);
    geo.applyQuaternion(new THREE.Quaternion().setFromUnitVectors(up, dir.normalize()));
    const mid = p.lerp(q, .5);
    add(geo, color, mid.x, mid.y, mid.z);
  }
  function finish() {
    const geo = new THREE.BufferGeometry();
    for (const [key, values] of Object.entries({position: positions, normal: normals, color: colors})) {
      geo.setAttribute(key, new THREE.Float32BufferAttribute(values, 3));
    }
    if (glows) geo.setAttribute('aGlow', new THREE.Float32BufferAttribute(glows, 3));
    geo.setIndex(indices);
    return geo;
  }
  return { add, box, rod, finish };
}

// Sweep rounded horizontal sections. Each level specifies height, half
// width, back and front Z and corner radius. Forward is local +Z.
export function shell(levels) {
  const points = [], indices = [];
  const steps = 5, n = 4 * (steps + 1);
  levels.forEach(([y, w, back, front, r], row) => {
    for (let k = 0; k < 4; k++) {
      const cx = (k === 0 || k === 3) ? w - r : r - w;
      const cz = k < 2 ? front - r : back + r;
      for (let i = 0; i <= steps; i++) {
        const t = (k + i / steps) * halfPi;
        points.push(cx + r * Math.cos(t), y, cz + r * Math.sin(t));
      }
    }
    if (row) for (let i = 0; i < n; i++) {
      const a = (row - 1) * n + i, b = (row - 1) * n + (i + 1) % n;
      indices.push(a, a+n, b, b, a+n, b+n);
    }
  });
  const last = (levels.length - 1) * n;
  for (let i = 1; i < n - 1; i++) indices.push(0, i, i+1, last, last+i+1, last+i);
  const geo = new THREE.BufferGeometry();
  geo.setAttribute('position', new THREE.Float32BufferAttribute(points, 3));
  geo.setIndex(indices);
  geo.computeVertexNormals();
  return geo;
}

function buildBody(mini) {
  const { add, box, rod, finish } = parts();
  const base = mini ? cream : white, trim = mini ? green : purple;
  const end = mini ? 4.85 : 6, w = 1.76;
  // Shaped lower valance, rising waist and a raked wraparound windscreen.
  add(shell([[.43,1.59,-end+.16,end-.10,.38],[.55,1.74,-end,end+.05,.42],
    [.97,w,-end,end+.08,.44],[1.18,w,-end,end+.03,.43]]), trim);
  add(shell([[1.18,w,-end,end+.03,.43],[1.53,w,-end,end,.43],
    [1.86,w,-end,end-.02,.44],[3.86,1.72,-end+.04,end-.32,.42],
    [4.04,1.63,-end+.14,end-.43,.44],[4.12,1.50,-end+.27,end-.56,.46]]), base);
  add(shell([[1.98,1.775,-end-.012,end+.012,.44],[3.72,1.742,-end+.008,end-.255,.42]]), glass);
  // Dropped lower edge of the panoramic windscreen.
  add(shell([[1.59,1.42,end-.51,end+.055,.18],[1.72,1.65,end-.68,end+.068,.29],
    [2.15,1.76,end-.9,end+.015,.44]]), glass);
  const frontAxle = end - 2.54, rearAxle = -end + 2.55;
  for (const side of [-1,1]) {
    const x = side * w;
    const door = end - 1.13;
    const count = mini ? 4 : 6;
    const span = (end * 2 - 2.48) / count;
    for (let k=1; k<count; k++) {
      box('#424d5c', x, 2.85, -end + .45 + k * span, .054, 1.71, .065);
    }
    box(base, x, 2.85, end - 1.98, .064, 1.82, .14, -.24);
    box(base, x, 2.85, -end + .48, .06, 1.75, .09);
    // Fine window bead, lower luggage hatches and rear cooling slots.
    box('#424d5c', x, 3.49, -.12, .055, .038, 2*end-1.32);
    box(trim, x, 1.93, -.15, .04, .07, 2*end-1.4);
    for (const z of [rearAxle+1, 0, frontAxle-1]) box('#424d5c', x, .93, z, .014, .92, .022);
    for (let k=0; k<5; k++) box(glass, x, 1.28+.091*k, -end+.95, .032, .042, .82);
    if (side === 1) {
      box(glass, x, 2.05, door, .083, 3.17, 1.24);
      box('#424d5c', x+.046, 2.05, door, .028, 3.15, .062);
      box(base, x+.05, .55, door, .05, .053, 1.12);
      box(base, x+.05, 1.53, door-.48, .03, .24, .034);
    }
    for (const z of [frontAxle,rearAxle]) {
      const axle = (color, radius, offset, depth) =>
        add(new THREE.CylinderGeometry(radius,radius,depth,24).rotateZ(halfPi),
          color, side*offset, .69, z);
      axle(glass,.69,1.61,.42);
      axle('#424d5c',.456,1.82,.048);
      axle(base,.375,1.85,.035);
      axle(glass,.226,1.875,.04);
      axle(base,.134,1.90,.035);
      for (let k=0; k<8; k++) {
        const a = k*Math.PI/4;
        box('#424d5c', side*1.876, .69+.294*Math.cos(a), z+.294*Math.sin(a), .026,.066,.066);
      }
      const arch = new THREE.TorusGeometry(.76,.065,5,18,Math.PI).rotateY(halfPi);
      add(arch, base, x, .69, z);
    }
    // Mirror arms, pods and paired swept headlamps.
    rod(glass,[side*1.59,3.61,end-.34],[side*2.02,3.53,end+.10],.049);
    rod(glass,[side*2.02,3.53,end+.10],[side*2.02,3.19,end+.10],.048);
    add(shell([[2.88,.098,-.088,.088,.052],[2.95,.133,-.125,.125,.07],
      [3.37,.133,-.125,.125,.07],[3.43,.098,-.09,.09,.052]]), glass,side*2.02,0,end+.1);
    for (const [color,width,height,depth] of [[glass,.75,.27,.085],['#fff4bd',.65,.17,.1]]) {
      const lamp = new THREE.BoxGeometry(width,height,.06).rotateZ(side*.27).rotateY(side*.15);
      add(lamp,color,side*1.15,1.24,end+depth);
    }
    rod(glass,[side*.95,1.74,end+.085],[side*.19,1.94,end+.072],.023);
    rod(glass,[side*.78,1.94,end+.072],[side*.05,1.94,end+.072],.028);
    box('#f85a5a',side*1.22,1.34,-end-.021,.24,.53,.045);
  }
  box(glass,0,.815,end+.085,1.65,.19,.04);
  box(base,0,.815,end+.112,.65,.16,.02);
  for(let j=0;j<4;j++) box(glass,0,1.37+.113*j,-end-.022,1.68,.044,.04);
  return finish();
}

let sharedHeadlightMat = null;
function getHeadlightMaterial() {
  if (sharedHeadlightMat) return sharedHeadlightMat;
  const canvas = globalThis.document?.createElement('canvas');
  let map = null;
  if (canvas?.getContext) {
    canvas.width = 128;
    canvas.height = 128;
    const ctx = canvas.getContext('2d');
    ctx.clearRect(0, 0, 128, 128);
    // Twin subtle warm-white headlamp beams fanning from top (bumper, y=0) toward bottom (far, y=128)
    for (const cx of [44, 84]) {
      ctx.save();
      ctx.beginPath();
      ctx.moveTo(cx - 7, 0);
      ctx.lineTo(cx + 7, 0);
      ctx.lineTo(cx + 38, 128);
      ctx.lineTo(cx - 38, 128);
      ctx.closePath();
      const g = ctx.createLinearGradient(cx, 0, cx, 128);
      g.addColorStop(0.0, 'rgba(255, 246, 214, 0.72)');
      g.addColorStop(0.32, 'rgba(255, 238, 190, 0.36)');
      g.addColorStop(0.75, 'rgba(255, 224, 160, 0.09)');
      g.addColorStop(1.0, 'rgba(255, 215, 140, 0.0)');
      ctx.fillStyle = g;
      ctx.fill();
      ctx.restore();
    }
    map = new THREE.CanvasTexture(canvas);
    map.colorSpace = THREE.SRGBColorSpace;
  }
  sharedHeadlightMat = new THREE.MeshBasicMaterial({
    map,
    color: '#fff4d4',
    transparent: true,
    opacity: 0.0,
    blending: THREE.AdditiveBlending,
    depthWrite: false,
    side: THREE.DoubleSide,
    toneMapped: false,
    polygonOffset: true,
    polygonOffsetFactor: -0.6,
    polygonOffsetUnits: -52,
  });
  return sharedHeadlightMat;
}

export function createHeadlightBeamGeometry(width, length, zStart, yOff = 0.24) {
  const geo = new THREE.PlaneGeometry(width, length);
  geo.rotateX(-Math.PI / 2);
  geo.translate(0, yOff, zStart + length * 0.5);
  return geo;
}

export function getSharedHeadlightMaterial() {
  return getHeadlightMaterial();
}

export function createFleet() {
  const bodyMat = new THREE.MeshStandardMaterial({vertexColors:true, roughness:.49, metalness:.08});
  const beamMat = getHeadlightMaterial();
  const coachBeamGeo = createHeadlightBeamGeometry(4.8, 13.5, 5.9, 0.26);
  const miniBeamGeo = createHeadlightBeamGeometry(4.4, 11.5, 4.75, 0.26);
  const roofMats = [];
  const beamMeshes = [];
  let currentNight = 0;

  const models = [false,true].map(mini => {
    const length = mini ? 3.35 : 5.22;
    const roof = shell([[4.014,1.62,-length,length,.41],[4.14,1.58,-length,length,.42],
      [4.26,1.42,-length+.17,length-.17,.43],[4.31,1.30,-length+.31,length-.31,.42]]);
    return {body:buildBody(mini),roof};
  });

  const makeVehicle = (mini, color) => {
    const root = new THREE.Group();
    root.name = mini ? 'LightBus' : 'Coach';
    const model = models[Number(mini)];
    const body = new THREE.Mesh(model.body,bodyMat);
    body.castShadow = false;
    const baseEmissive = mini ? .45 : .42;
    const roofMat = new THREE.MeshStandardMaterial({
      color, emissive:color, emissiveIntensity: baseEmissive + currentNight * 0.48, roughness:.35,
    });
    roofMats.push({ mat: roofMat, base: baseEmissive });
    const roof = new THREE.Mesh(model.roof, roofMat);

    const beam = new THREE.Mesh(mini ? miniBeamGeo : coachBeamGeo, beamMat);
    beam.name = 'HeadlightCone';
    beam.renderOrder = 10;
    beam.visible = currentNight > 0.15;
    beamMeshes.push(beam);

    root.add(body, roof, beam);
    if (mini) root.scale.set(.805,.84,.82);
    return root;
  };

  makeVehicle.setNightFactor = (t) => {
    const f = Math.max(0, Math.min(1, t || 0));
    currentNight = f;
    const showBeams = f > 0.15;
    beamMat.opacity = showBeams ? ((f - 0.15) / 0.85) * 0.68 : 0.0;
    for (const b of beamMeshes) b.visible = showBeams;
    for (const item of roofMats) item.mat.emissiveIntensity = item.base + f * 0.48;
  };

  return makeVehicle;
}

// Model the disc and enamel name board as solids. Both faces use the
// same sign artwork as the enlarged, accessible stop detail.
export function createSigns() {
  const hardware = [false, true].map(mini => {
    const { add, box, rod, finish } = parts();
    const pole = mini ? '#147a4d' : '#424d5c';
    const trim = mini ? STOP_COLORS.minibus : STOP_COLORS.bus;
    rod(pole,[0,-.56,0],[0,7.3,0],.136,12);
    rod(pole,[0,-.18,0],[0,.18,0],.32,16);
    rod(trim,[0,1.23,0],[0,1.55,0],.185);
    rod(trim,[0,4.18,0],[0,4.42,0],.185);
    // Framed timetable case below the two plates.
    box(trim,0,2.92,0,1.38,2.60,.32);
    for (const side of [-1,1]) {
      box(white,0,2.92,.167*side,1.18,2.38,.022);
      box(trim,0,3.87,.185*side,.98,.17,.018);
      for (let j=0;j<7;j++) {
        box(j===3 ? trim : pole,0,3.56-.218*j,.185*side,.93,j === 3 ? .11 : .044,.018);
      }
    }
    // The plate centres are 180 artwork units apart.
    box(glass,0,5.38,0,4.65,1.26,.32);
    add(new THREE.CylinderGeometry(1.83,1.83,.32,48).rotateX(halfPi),trim,0,8.08,0);
    return new THREE.Mesh(finish(),new THREE.MeshStandardMaterial({vertexColors:true,roughness:.54}));
  });
  const faces = new THREE.PlaneGeometry(SIGN_WIDTH*.015, SIGN_HEIGHT*.015);
  return stop => {
    const root = new THREE.Group();
    root.name = 'Sign_' + stop.id;
    root.add(hardware[Number(stop.kind === 'minibus')].clone());
    const canvas = globalThis.document?.createElement('canvas');
    if (canvas?.getContext) {
      paintSign(canvas,stop,1);
      const map = new THREE.CanvasTexture(canvas);
      map.colorSpace = THREE.SRGBColorSpace;
      map.anisotropy = 4;
      const material = new THREE.MeshBasicMaterial({map,alphaTest:.5,toneMapped:false});
      for (const side of [1,-1]) {
        const face = new THREE.Mesh(faces,material);
        face.position.set(0,8.08-(SIGN_HEIGHT/2-126)*.015,side*.17);
        if (side < 0) face.rotation.y = Math.PI;
        root.add(face);
      }
    }
    return root;
  };
}
