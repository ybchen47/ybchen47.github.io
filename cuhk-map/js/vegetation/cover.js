// Work in grid coordinates; the renderer keeps ownership of its live buffers.
export function tint(colors, weights, shade) {
  for (let i=0;i<weights.length;i++) {
    const w=weights[i];
    if (!w) continue;
    for (let k=0;k<3;k++) {
      const p=i*3+k;
      colors[p]+=(shade[k]-colors[p])*w;
    }
  }
}

function prepare({ sites, colors, grid, cols, shade }) {
  const {xMin,zMin,step}=grid;
  const weights=new Float32Array(colors.length/3);
  for (let p=0;p<sites.length;p+=3) {
    const x=sites[p],z=sites[p+1],radius=5+sites[p+2]*1.02;
    const c=Math.round((x-xMin)/step),r=Math.round((z-zMin)/step);
    for (let j=r-3;j<=r+3;j++) for (let k=c-3;k<=c+3;k++) {
      const i=j*cols+k;
      if (k<0 || k>=cols || i<0 || i>=weights.length) continue;
      const squared=(xMin+k*step-x)**2+(zMin+j*step-z)**2;
      const weight=Math.max(0,1-squared/(radius*radius));
      weights[i]=Math.min(.73,weights[i]+weight*weight*.59);
    }
  }
  tint(colors,weights,shade);
  return {weights,colors};
}

if (typeof WorkerGlobalScope !== 'undefined' && self instanceof WorkerGlobalScope) {
  self.onmessage=({data})=>{
    const result=prepare(data);
    self.postMessage(result,[result.weights.buffer,result.colors.buffer]);
  };
}

export async function prepareCover(sites, original, grid, cols, shade) {
  const xyz=new Float32Array(sites.length*3);
  sites.forEach(({x,z,h},i)=>{xyz[3*i]=x;xyz[3*i+1]=z;xyz[3*i+2]=h});
  const input=()=>({sites:xyz,colors:original.slice(),grid,cols,shade});
  if (typeof Worker==='undefined') return prepare(input());
  let worker;
  try {
    worker=new Worker(import.meta.url,{type:'module'});
    return await new Promise((resolve,reject)=>{
      worker.onmessage=e=>resolve(e.data);
      worker.onerror=worker.onmessageerror=reject;
      const data=input();
      worker.postMessage(data,[data.colors.buffer]);
    });
  } catch {
    return prepare(input());
  } finally {
    worker?.terminate();
  }
}
