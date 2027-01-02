import * as THREE from 'three';
import { openingWork } from './openingWork.js';
import { distantWater } from './water.js';

const SIZE = 129; // scripts/build-approach.py
const motionOff = matchMedia('(prefers-reduced-motion: reduce)');

function canFly() {
  const query = new URLSearchParams(location.search);
  return !motionOff.matches && !document.hidden && query.get('intro') !== '0' &&
    !/^#(q|route)=/.test(location.hash) &&
    !(query.get('debug') === '1' && ['cam', 'mockgps', 'mockerr'].some(k => query.has(k)));
}

// Fetch alongside campus data, never hold the first frame for the optional relief.
export function prepareOpening(assetVersion) {
  if (!canFly()) return null;
  let heights;
  fetch(`./data/approach.bin?v=${assetVersion}`)
    .then(r => r.ok ? r.arrayBuffer() : null)
    .then(data => {
      if (data?.byteLength === 2 * SIZE * SIZE) heights = new Uint8Array(data);
    })
    .catch(() => {}); // Offline or missing relief: approach the campus model directly.
  return options => canFly() ? startFlight(options, heights) : null;
}

// A single temporary mesh for Tolo Harbour and the surrounding ridgelines.
// Project both resolutions with the same camera. Crossfade in world coordinates
// so a coarser peak can never poke through a campus building.
function buildRelief(heights, lighting, sea) {
  const geo = new THREE.PlaneGeometry(1, 1, SIZE - 1, SIZE - 1);
  const pos = geo.attributes.position;
  const axis = Array.from({ length: SIZE }, (_, i) => {
    const n = 200 * i / (SIZE - 1) - 100;
    return 65 * n + .009 * n ** 3; // scripts/build-approach.py
  });
  for (let i = 0; i < pos.count; i++) {
    pos.setXYZ(i, axis[i % SIZE], heights[i] * 4, axis[Math.floor(i / SIZE)]);
  }
  // Filter coastline independently from the triangles so even the low-power
  // renderer gets smooth water edges without multisampling or a blur pass.
  const coast = new THREE.DataTexture(heights.subarray(pos.count), SIZE, SIZE, THREE.RedFormat);
  coast.minFilter = coast.magFilter = THREE.LinearFilter;
  coast.needsUpdate = true;
  geo.computeVertexNormals();

  const material = new THREE.ShaderMaterial({
    transparent: true, depthTest: false, depthWrite: false,
    uniforms: {
      coast: { value: coast },
      progress: { value: 0 },
      night: { value: lighting.nightFactor },
      twilight: { value: 1-THREE.MathUtils.smoothstep(lighting.altDeg,-4,18) },
      ...sea.shared,
      seaTint: sea.uDeep,
      seaShelf: sea.uShallow,
      backdrop: { value: new THREE.Color(lighting.bgColor).convertLinearToSRGB() },
    },
    vertexShader: `
      uniform vec3 seaTint;
      uniform float twilight;
      uniform float night;
      uniform float progress;
      varying vec2 coastUV;
      varying vec2 world;
      varying float level;
      varying vec3 land;
      varying vec3 sea;
      void main() {
        world = position.xz;
        coastUV = (vec2(uv.x, 1. - uv.y) * ${SIZE - 1}. + .5) / ${SIZE}.;
        float rise = smoothstep(0., .32, progress);
        float relief = mix(.42, 1.38, rise) - .38 * smoothstep(.32, .56, progress);
        vec3 n = normalize(vec3(normal.xz * relief, normal.y));
        float sun = dot(n, vec3(-.64, -.55, .54));
        float h = position.y;
        level = h / 85.;
        // Match the campus DTM's pale coastal stone, soft sage meadows, wooded hills & gentle SE/NW aspect.
        vec3 meadow = mix(vec3(.795,.792,.748), vec3(.695,.742,.658), smoothstep(0.,105.,h));
        land = mix(meadow, vec3(.545,.628,.548), smoothstep(68.,320.,h));
        land = mix(land, vec3(.648,.692,.645), smoothstep(320.,760.,h));
        float aspect = clamp(dot(normalize(n.xy + vec2(1e-4)), vec2(.68, .73)), -1., 1.) * smoothstep(.04, .35, length(n.xy));
        land *= vec3(1. + aspect * .032, 1. + aspect * .018, 1. - aspect * .018);
        land *= .80 + .37 * sun;
        float haze = .75 * smoothstep(1650.,11500.,length(world)) + .08 * (1. - rise);
        land = mix(land, vec3(.87,.91,.94), haze);
        // Match the warm dimming of the local terrain during the reveal.
        land = mix(land, land*vec3(.52,.40,.44)+vec3(.035,.014,.018), twilight*(1.-night));
        sea = seaTint + vec3(.045,.035,.025) * (haze - .6 * (1. - rise)) * (1. - night);
        gl_Position = projectionMatrix * modelViewMatrix * vec4(position.x, h * relief, position.z, 1.);
      }`,
    fragmentShader: `
      ${distantWater}
      uniform float progress;
      uniform float night;
      uniform sampler2D coast;
      uniform vec3 seaShelf;
      uniform vec3 backdrop;
      varying vec2 coastUV;
      varying vec2 world;
      varying float level;
      varying vec3 land;
      varying vec3 sea;
      void main() {
        float shore = texture2D(coast, coastUV).r;
        float aa = max(.036, fwidth(shore));
        float shallows = smoothstep(.02,.55,shore);
        vec3 water = mix(sea,seaShelf,.85*shallows);
        if (shore < .54+aa && uStill < .5) {
          vec3 eye = cameraPosition-vec3(world.x,0.,world.y);
          water += offshore(world,normalize(eye),length(eye),shallows);
        }
        vec3 ground = mix(land, land * vec3(.10,.16,.24) + vec3(.01,.024,.055), night);
        vec3 color = mix(water, ground, smoothstep(.54-aa,.54+aa,shore));
        // Thin ink contours fade out where the projected spacing gets too tight.
        float width = max(.001, fwidth(level));
        float line = abs(fract(level + .5) - .5);
        float ink = (1. - smoothstep(0., width, line)) * (1. - smoothstep(.22,.5,width));
        color *= 1. - .12 * ink * smoothstep(.1,.9,level) * smoothstep(.02,.22,progress);

        // Reveal detail through a growing, feathered oval. Keep the outer
        // mesh opaque over the entire plinth until the camera has settled.
        float radius = length(world / vec2(980.,1060.));
        float reach = smoothstep(.22,.68,progress);
        float edge = mix(.38,1.,reach);
        float detail = smoothstep(.22,.48,progress) * (1. - smoothstep(edge - .42,edge,radius));
        float mist = smoothstep(.64,.94,progress) * smoothstep(.65,1.35,radius);
        // The harbour and land share the same centre-out reveal.
        color = mix(color, backdrop, mist);
        float alpha = (1. - detail) * (1. - smoothstep(.90,1.,progress));
        gl_FragColor = vec4(color, alpha);
      }`,
  });
  const mesh = new THREE.Mesh(geo, material);
  mesh.name = 'OpeningRelief';
  mesh.renderOrder = 1000;
  return mesh;
}

const smooth = THREE.MathUtils.smoothstep;

function startFlight({ campus, mapCtrl, lighting }, heights) {
  const { camera, scene, terrain, bldgs, roads, landmarks, saving } = campus;
  const relief = heights ? buildRelief(heights, lighting.current, campus.water.sea) : null;
  const prepareFrame = relief && openingWork(campus);
  const far = camera.far;
  const density = scene.fog.density;
  const lamp = scene.getObjectByName('StreetLamps');
  const focus = document.getElementById('flight-focus');
  const home = mapCtrl.target;
  const distance = relief ? 11800 : 4350;
  const duration = saving ? 2350 : 3050;
  const listeners = new AbortController();
  let elapsed = 0, previous;
  let active = true;
  let ready = false;
  let built = false;

  if (relief) {
    scene.add(relief);
    camera.far = 36000;
    camera.updateProjectionMatrix();
  }
  document.body.classList.add('approaching');

  function setDetails(t) {
    prepareFrame?.(t);
    terrain.group.visible = !relief || t >= .21;
    landmarks.group.visible = t >= .29;
    roads.group.visible = t >= .35;
    if (lamp) lamp.visible = t >= .43;
    bldgs.group.visible = t >= .43;
    if (t >= .43 && !built) {
      const reveal = smooth(t, .43, .78);
      bldgs.setOpeningProgress(reveal);
      campus.terraces?.setOpeningProgress(reveal);
      campus.ao?.setOpeningReveal(reveal);
      if (t >= .78) {
        built = true;
        lighting.requestShadowUpdate();
      }
    } else if (t < .43) {
      campus.terraces?.setOpeningProgress(0);
      campus.ao?.setOpeningReveal(0);
    }
  }

  function finish(takeOver = false) {
    if (!active) return;
    active = false;
    listeners.abort();
    setDetails(1);
    campus.terraces?.setOpeningProgress(1);
    campus.ao?.setOpeningReveal(1);
    scene.fog.density = density;
    camera.far = far;
    camera.updateProjectionMatrix();
    if (relief) {
      scene.remove(relief);
      relief.geometry.dispose();
      relief.material.uniforms.coast.value.dispose();
      relief.material.dispose();
    }
    mapCtrl.finishOpening(takeOver);
  }

  // Wheel and Safari pinch are handled in the controller before it applies input.
  const takeOver = () => finish(true);
  const skip = () => finish();
  const capture = { capture: true, passive: true, signal: listeners.signal };
  window.addEventListener('pointerdown', takeOver, capture);
  for (const type of ['keydown', 'hashchange', 'visibilitychange']) {
    window.addEventListener(type, skip, capture);
  }
  motionOff.addEventListener('change', skip, { signal: listeners.signal });

  function update(now) {
    // A long first shader compilation must not skip the whole approach.
    if (previous !== undefined) elapsed += Math.min(now - previous, duration * .15);
    previous = now;
    const t = elapsed / duration;
    if (t >= 1) return finish();

    const zoom = smooth(t, 0, .9);
    const d = distance * (home.distance / distance) ** zoom;
    const tilt = (.51 + .27 * smooth(t, 0, .39)) * (1 - smooth(t, .39, .9));
    mapCtrl.setOpeningPose(d, home.pitch + tilt, .52 * (1 - smooth(t, .06, .9)));
    scene.fog.density = density * home.distance / d;
    if (relief) {
      relief.material.uniforms.progress.value = t;
    }
    setDetails(t);
    focus.style.opacity = 1 - smooth(t, .28, .46);
    ready = t >= .84;
  }

  return {
    update, takeOver,
    get active() { return active; },
    get ready() { return ready; },
    get buildingShadowsPending() { return active && !built; },
  };
}
