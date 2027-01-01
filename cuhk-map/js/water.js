import * as THREE from 'three';
import { CLASSIC_LIGHTING } from './lighting.js';

// Palette in display sRGB, shared by the opening relief and campus. Every
// surface is flat. Only the analytic reflection normal moves.
const palette = {
  sea:     ['#a2cec8','#739eae', 125, 1],
  lake:    ['#a6cbb4','#62a29a', 17, .66],
  pond:    ['#a9cfc3','#75a89f', 3.4, .46],
  harmony: ['#96c4bf','#558e98', 3, .34],
  pool:    ['#a3dedc','#62b4ca', 5, .53],
};
const display = hex => new THREE.Color(hex).convertLinearToSRGB();

const vertexShader = `
  varying vec3 vWorld;
  varying vec2 vBank;
  void main(){
    vBank = uv;
    vWorld = (modelMatrix*vec4(position,1.)).xyz;
    gl_Position = projectionMatrix*viewMatrix*vec4(vWorld,1.);
  }`;

// Use the same world-anchored swells in the opening relief and the map.
// Blend two fixed wavelengths so the pattern never slides while zooming.
export const distantWater = `
  uniform float uTime, uStill, uNight, uWarm;
  uniform vec3 uSun;
  vec3 offshore(vec2 p, vec3 view, float distanceM, float shore) {
    float swell = sin(dot(p,vec2(.023,.051)) + uTime*.29);
    float ripple = sin(dot(p,vec2(-.068,.218)) - uTime*.35 + 1.2*swell);
    float crossWave = sin(dot(p,vec2(.163,.098)) + uTime*.22 - 1.7*swell);
    float wave = mix(.58*ripple+.42*crossWave,swell,smoothstep(1350.,4900.,distanceM));
    vec3 n = normalize(vec3(.018*swell,1.,.029*wave));
    vec3 r = reflect(-view,n);
    float sun = max(0.,dot(r,uSun));
    float glint = pow(sun,14.);
    float facing = max(0.,dot(r.xz,uSun.xz));
    float rim = 1.-clamp(dot(n,view),0.,1.);
    vec3 day = vec3(.92,.97,1.)*(.009*wave+.003*swell+.081*glint+.038*rim*rim);
    day += vec3(.15,.08,.036)*uWarm*(.16+facing*facing)*(.75+.14*wave);
    vec3 night = vec3(.004,.006,.011)*wave + vec3(.067,.047,.024)
      *shore*smoothstep(.62,1.,wave)*smoothstep(.35,.9,swell);
    return mix(day,night,uNight);
  }`;

const fragmentShader = `
  ${distantWater}
  varying vec3 vWorld;
  varying vec2 vBank;
  uniform float uRange, uScale, uStep;
  uniform vec3 uShallow, uDeep;
  uniform sampler2D uBank;
  float sq(float a) { return a*a; }
  void main() {
    #ifdef HARBOUR
      float bank = vBank.x;
    #else
      float bank = (texture2D(uBank,vBank).r*255.-32.)*uStep*.125;
    #endif
    float aa = max(.025, .72*fwidth(bank));
    float alpha = smoothstep(-aa,aa,bank);
    if (alpha < .002) discard;
    vec3 eye = cameraPosition-vWorld;
    float dist = max(1.,length(eye));
    vec3 V = eye/dist;
    float depth = max(bank,0.)/uRange;
    float shoal = 1./(1.+depth*(2.+depth));
    vec3 color = mix(uDeep,uShallow,shoal);
    float daylight = 1.-uNight;
    float edge = 1.-smoothstep(0.,aa+min(.75,uRange*.062),bank);
    color += vec3(.055,.047,.035)*edge*daylight;
    float broad = smoothstep(250.,680.,dist);
    float close = (1.-broad)*(1.-uStill);
    if (broad > .001 && uStill < .5) {
      color += broad*offshore(vWorld.xz/uScale,V,dist/uScale,shoal);
    }
    if (close > .001) {
      vec2 p = vWorld.xz/uScale;
      float narrow = 1.-smoothstep(105.,340.,dist);
      float swell = sin(dot(p,vec2(.17,.21))+.9*sin(p.y*.29));
      float a = sin(dot(p,vec2(.37,1.85))+uTime*.54+1.6*swell);
      float b = sin(dot(p,vec2(-.62,2.37))-uTime*.43+a*.66+1.8*sin(p.x*.37-p.y*.13));
      float c = sin(dot(p,vec2(.76,5.23))+uTime*.76+b)*narrow;
      float waves = .44*a+.36*b+.20*c;
      vec3 N = normalize(vec3(.024*b,1.,.047*waves));
      vec3 reflected = reflect(-V,N);
      float glint = pow(max(0.,dot(reflected,uSun)),18.);
      float fresnel = sq(1.-clamp(dot(N,V),0.,1.));
      float facing = max(0.,dot(reflected.xz,uSun.xz));
      float sunset = uWarm*(.14+.86*sq(facing))*(.70+.20*waves+.10*swell);
      vec3 sparkle = vec3(.93,.97,1.)*(.013*waves+.11*glint+.046*fresnel);
      sparkle += vec3(.23,.13,.058)*sunset;
      // Short broken reflections close to the bank, without a scene texture.
      if (uNight > .001) {
        // Anchor the glints to the shore, stretching them offshore.
        #ifdef HARBOUR
          float along = p.y;
        #else
          float along = p.x+.26*p.y;
        #endif
        float cluster = sin(dot(p,vec2(.071,.127)))+.6*sin(p.x*.181-p.y*.052);
        float band = sin(along*.55+.66*swell+waves);
        float light = smoothstep(.68,1.52,cluster)*smoothstep(.54,.99,band)
                    * smoothstep(-.18,.9,b)*shoal*shoal;
        color += close*uNight*(vec3(.33,.22,.10)*light+vec3(.011,.018,.024)*waves);
      }
      color += close*daylight*sparkle;
    }
    gl_FragColor = vec4(color,alpha);
  }`;

export function createWater() {
  const shared = {
    uTime: {value:0}, uStill: {value:0}, uNight: {value:0}, uWarm: {value:0},
    uSun: {value:new THREE.Vector3()},
  };
  const colors = {};
  for (const [kind,[light,dark]] of Object.entries(palette)) {
    colors[kind] = {
      shore:display(light), deep:display(dark),
      uShallow:{value:new THREE.Color()}, uDeep:{value:new THREE.Color()},
    };
  }
  const moon = display('#132d49'), moonShore = display('#21455b');
  const warm = display('#c98f78'), poolMoon = display('#18435e');
  function setLighting(state) {
    const night = state.nightFactor;
    const sunset = (1-THREE.MathUtils.smoothstep(Math.abs(state.altDeg-1),0,12))*(1-night);
    shared.uSun.value.fromArray(state.sunDir).normalize();
    shared.uNight.value = night;
    shared.uWarm.value = sunset;
    const dusk = 1-THREE.MathUtils.smoothstep(state.altDeg,-4,18);
    for (const entry of Object.values(colors)) {
      const {shore,deep,uShallow,uDeep} = entry;
      uShallow.value.copy(shore).lerp(warm,.17*sunset).lerp(moonShore,.48*dusk).lerp(moonShore,night);
      uDeep.value.copy(deep).lerp(warm,.19*sunset).lerp(moon,.52*dusk).lerp(entry === colors.pool ? poolMoon : moon,night);
    }
  }
  setLighting(CLASSIC_LIGHTING);

  function material(kind, texture = null, step = 1) {
    const { uShallow, uDeep } = colors[kind];
    const [, , range, scale] = palette[kind];
    return new THREE.ShaderMaterial({
      defines:kind === 'sea' ? {HARBOUR:1} : {},
      uniforms:{ ...shared, uShallow, uDeep, uRange:{value:range}, uScale:{value:scale},
        uStep:{value:step}, uBank:{value:texture} },
      // Reserve a few depth units during the long-range approach, when
      // the centimetre gap above the bed is smaller than a depth step.
      polygonOffset:true, polygonOffsetUnits:kind === 'sea' ? -6 : -1,
      vertexShader, fragmentShader, transparent:true, depthWrite:true, toneMapped:false,
    });
  }
  const freeze = typeof location !== 'undefined' && new URLSearchParams(location.search).get('water') === 'static';
  const reduced = globalThis.matchMedia?.('(prefers-reduced-motion: reduce)');
  // Piggyback on frames the map is already drawing. Never request a frame.
  function update(elapsed, saving) {
    const still = saving || freeze || reduced?.matches;
    shared.uStill.value = still ? 1 : 0;
    if (!still) shared.uTime.value += Math.min(elapsed,.1);
  }
  return { material, update, setLighting, sea:{...colors.sea, shared} };
}
