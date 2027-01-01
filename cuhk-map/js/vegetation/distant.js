import * as THREE from 'three';

// A distant crown fits in a few pixels. Draw the entire grove in one point
// batch, with screen-space coverage and ordinary scene fog and tone mapping.
export function distantCrowns(campus,capacity) {
  const geometry=new THREE.BufferGeometry();
  function attribute(name,n) {
    const a=new THREE.BufferAttribute(new Float32Array(n*capacity),n);
    a.setUsage(THREE.DynamicDrawUsage);
    geometry.setAttribute(name,a);
    return a;
  }
  const positions=attribute('position',3);
  const colors=attribute('color',3);
  const widths=attribute('diameter',1);
  const material=new THREE.PointsMaterial({vertexColors:true});
  material.onBeforeCompile=shader=>{
    shader.vertexShader='attribute float diameter;\n'+shader.vertexShader.replace(
      'gl_PointSize = size;', 'gl_PointSize = size * diameter * projectionMatrix[1][1];');
    shader.fragmentShader=shader.fragmentShader.replace('#include <color_fragment>', `
      #include <color_fragment>
      vec2 p = gl_PointCoord*2.-1.;
      if(dot(p,p)>1.) discard;
      diffuseColor.rgb *= 1.-.18*p.y-.08*p.x;`);
  };
  const points=new THREE.Points(geometry,material);
  points.name='Distant crowns';
  points.frustumCulled=false;
  points.raycast=()=>{};
  geometry.setDrawRange(0,0);
  const light=new THREE.Color();
  const tint=new THREE.Color();
  let count=0;
  return {
    points,
    light(night) {
      const {sunLight,hemiLight,fillLight}=campus;
      if (!sunLight) return;
      const altitude=Math.max(0,sunLight.position.y/sunLight.position.length());
      light.copy(hemiLight.color).multiplyScalar(hemiLight.intensity*.31);
      light.add(tint.copy(sunLight.color).multiplyScalar(sunLight.intensity*(.07+.18*altitude)));
      light.add(tint.copy(fillLight.color).multiplyScalar(fillLight.intensity*.13));
      material.color.copy(light).addScalar(.035*night);
    },
    add(x,y,z,radius,color) {
      positions.setXYZ(count,x,y,z);
      colors.setXYZ(count,color.r,color.g,color.b);
      widths.setX(count++,radius*2);
    },
    finish() {
      geometry.setDrawRange(0,count);
      points.visible=count>0;
      if (count) for (const a of [positions,colors,widths]) {
        a.clearUpdateRanges();
        a.addUpdateRange(0,count*a.itemSize);
        a.needsUpdate=true;
      }
      count=0;
    },
  };
}
