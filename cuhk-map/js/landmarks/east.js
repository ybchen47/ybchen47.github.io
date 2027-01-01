import { glass, metal, stone, trim } from './kit.js';

// Both station footprints run counterclockwise on the north-up map.
// Keep shading devices on the outside and stop them short of the corners.
const mix = (a,b,t) => [a[0]+t*(b[0]-a[0]), a[1]+t*(b[1]-a[1])];
function facade(m,a,b,base,top,floors,bays,fine,frame,depth) {
  const step = (top-base)/floors;
  const yaw = Math.atan2(a[1]-b[1],b[0]-a[0]);
  m.bar(a,b,(base+top)/2,top-base,.32,glass,.06,floors);
  for (let i=0;i<=floors;i++) {
    const y = base+i*step;
    m.bar(a,b,y,.82,.5,frame,.15);
    if (fine) m.bar(a,b,y-.43,.15,depth+.25,stone,depth*.5);
  }
  for (let i=0;i<=bays;i++) {
    if (!fine && i%3 && i!==bays) continue;
    const [x,z] = mix(a,b,i/bays);
    const thick = i%3===0 || i===bays;
    const offset = thick ? depth*.42 : .22;
    m.box(x+Math.sin(yaw)*offset,(base+top)/2,z+Math.cos(yaw)*offset,
      thick ? .38 : .115,top-base+.68,offset*2+.16,thick ? frame : metal,yaw);
  }
}

function architecture({ building, fine }) {
  building('w201907977',(m,b,zone,{low}) => {
    const p = b.o, roof = b.topY, concrete = zone.clone().lerp({r:.91,g:.94,b:.9},.55);
    const foot = p.map(v => mix(v,[493,404],.055));
    m.slab(foot,low-1,35.4,zone);
    // Split-level entrance below the studio wing next to the YIA bridge.
    const [a,c] = [p[6],p[7]];
    m.bar(a,c,28.8,12.9,1.4,glass,-1.3,3);
    m.bar(a,c,27.5,.5,3.8,concrete);
    for (const t of [.09,.91]) {
      const [x,z] = mix(a,c,t);
      m.column(x,28,z,.37,.37,15,stone);
    }
    m.slab(p,35.4,roof-2.3,zone);
    m.slab(p,roof-2.3,roof-1.65,concrete);
    facade(m,p[1],p[2],36,58.4,6,16,fine,concrete,1.1);
    facade(m,p[7],p[8],35.9,58.4,6,24,fine,concrete,.94);
    facade(m,a,c,36,58.4,6,5,fine,concrete,.7);
    // Double-height studio frames on the rail elevation, with a recessed
    // lower gallery and a solid service core at the uphill end.
    const rail = t => mix(p[7],p[8],t);
    m.bar(foot[7],foot[8],30.7,8.7,.28,glass,.02,2);
    for (const t of [.045,.245,.445,.645,.845,.96]) {
      const [x,z] = mix(foot[7],foot[8],t);
      m.box(x,28.4,z,.65,14.2,1.1,concrete,.76);
    }
    for (const y of [35.8,43.4,50.9,58.5]) m.bar(rail(0),rail(.86),y,.94,1.57,concrete,.57);
    for (const t of [.005,.25,.5,.75]) m.bar(rail(t),rail(t+.014),47.15,22.8,1.59,concrete,.58);
    m.bar(rail(.86),rail(1),47.13,23.4,1.4,zone,.51);
    if (fine) for (let i=0;i<8;i++) {
      const t = .75+i*.013;
      m.bar(rail(t),rail(t+.004),47,22.5,1.6,stone,.56);
    }
    m.bar(p[0],p[1],46.8,21,.42,concrete,.1);
    // Roof garden and the long daylight well between the two studio bars.
    const axis = Math.PI/4;
    m.box(492,roof-1.42,402,40,.49,6.1,metal,axis);
    m.box(492,roof-1,402,39,.42,5.4,'#9ac5c3',axis);
    m.box(486,roof-1.49,396,36,.34,6.7,'#87aa78',axis);
    m.box(503,roof-.7,400,18,1.9,6,concrete,axis);
    if (fine) {
      for (let i=-18;i<=18;i+=3) m.box(492+i*.707,roof-.73,402-i*.707,.14,.17,5.8,trim,axis);
      for (let i=-3;i<=3;i++) {
        m.box(486+i*3.25,roof-.96,396-i*3.25,3.3,.9,2.1,'#679578',axis);
      }
      for (const t of [.25,.5,.75]) {
        const [x,z] = mix(a,c,t);
        m.box(x,25,z,.15,4.8,.22,metal,-axis);
      }
    }
  });
}

function yasumoto({building, fine}) {
  building('w201907981',(m,b,zone,{low}) => {
    const p = b.o, roof = b.topY;
    const porcelain = zone.clone().lerp({r:1,g:.98,b:.94},.64);
    // The campus bookstore occupies the shared plinth up to 51.2 m.
    // Only three outer edges of the lower tower face open air.
    m.slab(p.map(v => mix(v,[423,396],.025)),low-1,52,zone);
    m.slab(p,52,roof-2.1,zone);
    m.slab(p,roof-2.1,roof-1.1,porcelain);
    for (const [a,c,n] of [[0,1,18],[1,2,5],[3,4,3],[4,7,17],[7,8,5]]) {
      facade(m,p[a],p[c],53,roof-2.7,10,n,fine,porcelain,.64);
    }
    for (const [a,c] of [[1,2],[3,4]]) {
      m.bar(p[a],p[c],36.2,28.4,1.8,glass,-.64,6);
      for (let i=0;i<=6;i++) m.bar(p[a],p[c],22+i*4.72,.6,1.1,porcelain,.22);
    }
    m.bar(p[1],p[2],26,.58,4.2,stone,.86);
    m.bar(p[4],p[5],37,29,1.3,glass,-.47,6);
    m.bar(p[4],p[5],51.86,.66,1.5,porcelain,.38);
    const axis = -1.22;
    m.box(422,roof-.44,398,33,1.36,12,zone,axis);
    m.box(420,roof+.38,392,17,.34,9,porcelain,axis);
    if (fine) {
      for (let i=0;i<4;i++) m.box(424+i,roof+.52,403+i*2.8,2.3,.57,6,metal,axis);
      for (const i of [1,2,4,7]) {
        const [x,z] = p[i];
        m.box(x,72,z,.9,39,.88,trim,axis);
      }
    }
  });

  // The rounded glass drum is mapped as the southern end of the bookstore.
  // Keep this skin on its own selectable ID, including the original light court.
  building('r2712284',(m,b,zone,{low}) => {
    m.slab(b.o,low-1,b.topY,zone,b.i);
    // Clad the exposed bookstore wing, keeping the central atrium open.
    for (let i=16;i<23;i++) {
      const a = b.o[i], c = b.o[i+1];
      m.bar(a,c,37.8,23,.42,glass,.03,5);
      for (let j=0;j<=5;j++) m.bar(a,c,26.3+j*4.6,.71,.74,zone,.16);
    }
    for (let i=25;i<35;i++) {
      const a = b.o[i], c = b.o[i+1];
      m.bar(a,c,36.2,28.4,.34,glass,.05,6);
      for (let j=0;j<=6;j++) {
        m.bar(a,c,22+j*4.72,.51,.78,stone,.22);
        if (fine && j<6) m.bar(a,c,24.4+j*4.72,.16,.64,metal,.24);
      }
      if (fine) m.column(a[0],36.2,a[1],.13,.13,28.7,trim,6);
    }
  });
}

export function build(site) {
  architecture(site);
  yasumoto(site);
}
