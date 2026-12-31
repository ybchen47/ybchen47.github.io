import * as THREE from 'three';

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
function buildRelief(heights, lighting) {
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
      seaTint: { value: new THREE.Color(lighting.seaColor).convertLinearToSRGB() },
      backdrop: { value: new THREE.Color(lighting.bgColor).convertLinearToSRGB() },
    },
    vertexShader: `
      uniform vec3 seaTint;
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
        // Match the campus DTM's stone lowlands and grey-green slopes.
        vec3 meadow = mix(vec3(.805,.803,.765), vec3(.716,.75,.671), smoothstep(0.,115.,h));
        land = mix(meadow, vec3(.54,.62,.55), smoothstep(70.,340.,h));
        land = mix(land, vec3(.655,.694,.653), smoothstep(340.,760.,h));
        land *= .79 + .39 * sun;
        float haze = .75 * smoothstep(1650.,11500.,length(world)) + .08 * (1. - rise);
        land = mix(land, vec3(.87,.91,.94), haze);
        sea = seaTint + vec3(.045,.035,.025) * (haze - .6 * (1. - rise)) * (1. - night);
        gl_Position = projectionMatrix * modelViewMatrix * vec4(position.x, h * relief, position.z, 1.);
      }`,
    fragmentShader: `
      uniform float progress;
      uniform float night;
      uniform sampler2D coast;
      uniform vec3 backdrop;
      varying vec2 coastUV;
      varying vec2 world;
      varying float level;
      varying vec3 land;
      varying vec3 sea;
      void main() {
        float shore = texture2D(coast, coastUV).r;
        float aa = max(.026, fwidth(shore));
        float shallows = smoothstep(.06,.54,shore) * (1. - night) * (1. - smoothstep(.28,.64,progress));
        vec3 water = sea + vec3(.103,.079,.045) * shallows;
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
  const relief = heights ? buildRelief(heights, lighting.current) : null;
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
    terrain.group.visible = !relief || t >= .21;
    landmarks.group.visible = t >= .29;
    roads.group.visible = t >= .35;
    if (lamp) lamp.visible = t >= .43;
    bldgs.group.visible = t >= .43;
    if (t >= .43 && !built) {
      bldgs.setOpeningProgress(smooth(t, .43, .78));
      if (t >= .78) {
        built = true;
        lighting.requestShadowUpdate();
      }
    }
  }

  function finish(takeOver = false) {
    if (!active) return;
    active = false;
    listeners.abort();
    setDetails(1);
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

  return { update, takeOver, get active() { return active; }, get ready() { return ready; } };
}
