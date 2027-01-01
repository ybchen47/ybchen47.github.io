// Deterministic landscape plan. Run with Node 22.15+ after replacing the map.
// The output is a design approximation, not a survey of individual trees.
import {readFileSync,writeFileSync} from 'node:fs';
import assert from 'node:assert/strict';
const read = file => JSON.parse(readFileSync(new URL('../data/'+file+'.json',import.meta.url)));
const f = read('features'), context=read('context'), terrain=read('terrain');
const sites = [], grid = new Map();
let seed = 470381;
function random() {
  seed = (Math.imul(seed,1664525)+1013904223)>>>0;
  return seed/4294967296;
}
function inside(x,z,o) {
  let hit=false, a=o.at(-1);
  for (const b of o) {
    if ((a[1]>z)!==(b[1]>z) && x<(b[0]-a[0])*(z-a[1])/(b[1]-a[1])+a[0]) hit=!hit;
    a=b;
  }
  return hit;
}
const cell = p => Math.floor(p/24);
function add(o, test, padding=12) {
  const xs=o.map(p=>p[0]),zs=o.map(p=>p[1]);
  for (let i=cell(Math.min(...xs)-padding);i<=cell(Math.max(...xs)+padding);i++) {
    for (let j=cell(Math.min(...zs)-padding);j<=cell(Math.max(...zs)+padding);j++) {
      const k=i*1000+j;
      if (!grid.has(k)) grid.set(k,[]);
      grid.get(k).push(test);
    }
  }
}
function segment(x,z,[a,b],[c,d]) {
  const dx=c-a,dz=d-b;
  const t=Math.min(1,Math.max(0,((x-a)*dx+(z-b)*dz)/(dx*dx+dz*dz||1)));
  return Math.hypot(x-a-dx*t,z-b-dz*t);
}
function exclude(o,gap) {
  add(o,(x,z)=>{
    if (inside(x,z,o)) return -1;
    let nearest=Infinity;
    for (let i=0;i<o.length;i++) nearest=Math.min(nearest,segment(x,z,o[i],o.at(i-1)));
    return nearest-gap;
  });
}
for (const b of [...f.buildings,...context.buildings]) exclude(b.o,1.25);
for (const w of [...f.waters,...f.pitches]) exclude(w.o,.45);
function clearRect(x,z,w,d) {
  exclude([[x,z],[x+w,z],[x+w,z+d],[x,z+d]],.6);
}
// Standalone solids, stone gate, pergola and bridge abutments.
for (const box of [[294,-197,23,14],[159,-94,22,18],[-420,180,25,31],
  [-185,19,39,5],[444,393,62,126],[607,-32,124,40]]) clearRect(...box);
const widths = {service:2.5,steps:1.6,footpath:1.45,campus:4.1,highway:6.6,rail:4.8};
for (const [key,lines] of Object.entries(f.roads)) {
  for (const line of lines) for (let j=1;j<line.length;j++) {
    const a=line[j-1],b=line[j];
    add([a,b],(x,z)=>segment(x,z,a,b)-widths[key],20);
  }
}
const field = (x,z) => grid.get(cell(x)*1000+cell(z))||[];
function clearance(x,z) {
  let space=10;
  for (const check of field(x,z)) {
    space=Math.min(space,check(x,z));
    if (space<=0) break;
  }
  return space;
}
const canopy=new Map();
function place(x,z,kind,height,priority=false) {
  x=Math.round(x*10)/10; z=Math.round(z*10)/10;
  const free=clearance(x,z);
  if (free<.97) return;
  const roadScale=priority ? 1 : .68+.32*Math.min(1,free/7);
  let h=Math.min(height*roadScale,free/(kind===1?.31:kind===2?.64:kind===3?.23:.41));
  if (kind===2) h=Math.min(2.8,h);
  if (kind!==2 && h<4.8) {
    if (priority) return;
    kind=2;
    h=Math.min(free/.64,1.3+random()*1.3);
  }
  h=Math.floor(h*10)/10;
  const radius=h*[.41,.31,.64,.23,.41][kind];
  for (let i=cell(x-10);i<=cell(x+10);i++) for(let j=cell(z-10);j<=cell(z+10);j++) {
    for(const p of canopy.get(i*1000+j)||[]) if(Math.hypot(p.x-x,p.z-z)<.88*(radius+p.radius)+1.15) return;
  }
  const k=cell(x)*1000+cell(z);
  if(!canopy.has(k)) canopy.set(k,[]);
  const p={x,z,h,kind,radius,priority,tint:Math.floor(random()*256),angle:Math.floor(random()*256)};
  canopy.get(k).push(p);
  sites.push(p);
}
// University Mall planter centres. Preserve the cross paths and the Beacon.
for (const z of [33.2,54.2]) for (let i=0;i<18;i++) {
  const x=-135+10.5*i;
  if ([-90,-40,-12,25,39].every(u=>Math.abs(x-u)>=3)) place(x,z,1,7.5+random()*2,true);
}
const mall=sites.length;
clearRect(-193,30,281,29);
// The lakeside planting includes slender cypress silhouettes and scattered
// flowering crowns. Keep the terrace and bridge approaches clear.
for (const [x,z] of f.waters[0].o) {
  const angle=random()*Math.PI*2,d=3.5+random()*9;
  place(x+Math.cos(angle)*d,z+Math.sin(angle)*d,random()<.34?3:random()<.2?4:0,7+random()*5,true);
}
const lake=sites.length-mall;
for (const line of f.roads.campus) for (let j=1;j<line.length;j++) {
  const [x,z]=line[j-1],dx=line[j][0]-x,dz=line[j][1]-z;
  const length=Math.hypot(dx,dz);
  for (let s=random()*15;s<length;s+=11+random()*8) {
    const d=(random()<.5?-1:1)*(7+random()*3);
    place(x+(s*dx-d*dz)/length,z+(s*dz+d*dx)/length,random()<.6?1:0,6+random()*3);
  }
}
// Broad hillside belts, smaller broken groves on the upper college terraces.
// Coordinates are in the same local x/z frame as the walking map.
const belts=[
  [240,394,210,174,2100],[133,605,205,205,1850],[38,314,190,118,1050],
  [250,-148,210,125,2050],[-194,-154,205,143,1900],[60,-47,265,75,1300],
  [-383,87,174,257,1400],[-502,-320,206,188,1650],[-130,-372,320,165,2200],
  [99,-460,283,250,2100],[410,-160,101,357,1300],[307,165,93,200,950],
  [-164,165,116,105,750],[-519,332,230,255,1350],[-360,-630,380,211,1300],
];
const raw=(x,z)=>terrain.heights[Math.round((z-terrain.zMin)/terrain.step)*terrain.cols+Math.round((x-terrain.xMin)/terrain.step)]*terrain.scale;
for (const [cx,cz,rx,rz,n] of belts) for (let i=0;i<n;i++) {
  const a=2*Math.PI*random(),r=Math.sqrt(random());
  const x=cx+rx*r*Math.cos(a),z=cz+rz*r*Math.sin(a);
  if (!inside(x,z,f.campusOutline[0]) || raw(x,z)<3) continue;
  const slope=Math.hypot(raw(x+6,z)-raw(x-6,z),raw(x,z+6)-raw(x,z-6))/12;
  const clump=Math.sin(x*.047+Math.cos(z*.064))+Math.cos(z*.071+x*.023);
  if (random()>.235+Math.min(.5,slope)+.21*clump || slope>1.15) continue;
  const t=random(),kind=t<.16?2:t<.20?3:t<.27?4:t<.55?1:0;
  place(x,z,kind,kind===2?1.6+random()*1.45:7.3+random()*6.4);
}
// Fill selected woodland pockets and leave open glades between them.
// A second pass around established trees avoids a uniform peppered spacing.
for (const tree of sites.slice(mall)) {
  const {x,z,priority,h}=tree;
  if (!priority && (h<8 || random()>.58)) continue;
  for (let n=0;n<(priority?7:4);n++) {
    const a=random()*2*Math.PI,d=6+random()*10;
    const u=x+d*Math.cos(a), v=z+d*Math.sin(a);
    if (!inside(u,v,f.campusOutline[0]) || raw(u,v)<3) continue;
    place(u,v,random()<.19?(priority?4:2):random()<.5?0:1,7.5+random()*5);
  }
}
const bytes=Buffer.alloc(sites.length*8);
sites.forEach(({x,z,h,kind,tint,angle,priority,radius},i)=>{
  if (i>=mall) assert.ok(clearance(x,z)+.001>=radius);
  bytes.writeInt16LE(Math.round(x*10),i*8);
  bytes.writeInt16LE(Math.round(z*10),i*8+2);
  bytes[i*8+4]=Math.round(h*10);
  bytes[i*8+5]=kind+(priority?128:0);
  bytes[i*8+6]=tint;
  bytes[i*8+7]=angle;
});
assert.ok(mall>=12 && lake>=12);
const output=new URL('../data/trees.bin',import.meta.url);
if (process.argv.includes('--check')) assert.ok(bytes.equals(readFileSync(output)));
else writeFileSync(output,bytes);
console.log({mall,lake,total:sites.length,bytes:bytes.length});
