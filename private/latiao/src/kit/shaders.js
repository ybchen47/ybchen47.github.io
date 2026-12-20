/**
 * 东方宣纸水墨肌理、冷压水彩纸与胶片暖颗粒共用 GLSL 着色器 (WebGL2)
 * 在 `initScene()` 阶段一次性烘焙底纹纸张图层至离屏缓存，逐帧渲染零着色器重复开销。
 */

export const PAPER_VERTEX_SHADER = `#version 300 es
precision highp float;
out vec2 vUv;
void main() {
  vec2 pos = vec2(
    (gl_VertexID == 1) ? 3.0 : -1.0,
    (gl_VertexID == 2) ? 3.0 : -1.0
  );
  vUv = pos * 0.5 + 0.5;
  gl_Position = vec4(pos, 0.0, 1.0);
}
`;

/**
 * 支持三种艺术纸张基底模式 (u_mode):
 * 0 = 宣纸 (Xuan Paper)：细长纤维纹理 + 水墨湿润气韵晕染（用于雨雾西湖、苏州台风窗外等）
 * 1 = 冷压水彩纸 (Cold-Press Watercolor)：明显凹凸纸纹颗粒（用于杭州植物园、合肥风筝、悉尼钢笔淡彩等）
 * 2 = 暖调电影胶片画布 (Cinema Canvas / Film Stock)：细腻暗角与柔和颗粒（用于东京、红石咀油画、蛇口等）
 */
export const PAPER_FRAGMENT_SHADER = `#version 300 es
precision highp float;
in vec2 vUv;
out vec4 fragColor;

uniform vec2 u_resolution;
uniform vec3 u_baseColor;
uniform vec3 u_tintColor;
uniform float u_seed;
uniform float u_grainStrength;
uniform float u_vignette;
uniform int u_mode;

float hash21(vec2 p) {
  p = fract(p * vec2(123.34 + u_seed * 0.01, 456.21 + u_seed * 0.017));
  p += dot(p, p + 45.32);
  return fract(p.x * p.y);
}

float valueNoise(vec2 p) {
  vec2 i = floor(p);
  vec2 f = fract(p);
  f = f * f * (3.0 - 2.0 * f);
  float a = hash21(i);
  float b = hash21(i + vec2(1.0, 0.0));
  float c = hash21(i + vec2(0.0, 1.0));
  float d = hash21(i + vec2(1.0, 1.0));
  return mix(mix(a, b, f.x), mix(c, d, f.x), f.y);
}

float fbm(vec2 p) {
  float sum = 0.0;
  float amp = 0.5;
  mat2 rot = mat2(0.8, 0.6, -0.6, 0.8);
  for (int i = 0; i < 5; i++) {
    sum += amp * valueNoise(p);
    p = rot * p * 2.03 + vec2(17.1, 31.7);
    amp *= 0.5;
  }
  return sum;
}

void main() {
  vec2 uv = vec2(vUv.x, 1.0 - vUv.y);
  vec2 px = uv * u_resolution;

  // 大尺度水色/墨气漫延渐变
  float wash = fbm(uv * vec2(3.2, 2.1) + u_seed * 0.13);
  vec3 col = mix(u_baseColor, u_tintColor, smoothstep(0.18, 0.85, wash * 0.7 + uv.y * 0.35));

  if (u_mode == 0) {
    // 宣纸：横向与斜向交织的植物纤维丝缕 + 柔和帘纹
    float fiberA = valueNoise(px * vec2(0.045, 0.38));
    float fiberB = valueNoise((mat2(0.94, 0.34, -0.34, 0.94) * px) * vec2(0.32, 0.05));
    float laidLines = sin(px.y * 0.55) * 0.5 + 0.5;
    float textureDelta = ((fiberA * 0.48 + fiberB * 0.37 + laidLines * 0.15) - 0.5) * u_grainStrength;
    col += vec3(textureDelta * 0.09, textureDelta * 0.085, textureDelta * 0.072);
  } else if (u_mode == 1) {
    // 冷压水彩纸：凹凸纸窝与微阴影立体质感
    float dimple = fbm(px * 0.095);
    float micro = hash21(px * 0.7) - 0.5;
    float relief = ((dimple - 0.48) * 1.35 + micro * 0.22) * u_grainStrength;
    col += vec3(relief * 0.11);
  } else {
    // 电影胶片暖调颗粒
    float film = (hash21(px * 0.85) - 0.5) * 0.65 + (fbm(px * 0.03) - 0.5) * 0.5;
    col += vec3(film * 0.055 * u_grainStrength);
  }

  // 柔和电影感画幅暗角
  vec2 centered = uv - 0.5;
  float dist = dot(centered * vec2(1.12, 1.0), centered * vec2(1.12, 1.0));
  col *= 1.0 - dist * u_vignette;

  fragColor = vec4(clamp(col, 0.0, 1.0), 1.0);
}
`;

function hexToRgbNorm(hex) {
  const clean = hex.replace('#', '');
  const full = clean.length === 3
    ? clean.split('').map((c) => c + c).join('')
    : clean;
  const num = parseInt(full.slice(0, 6), 16);
  return [((num >> 16) & 255) / 255, ((num >> 8) & 255) / 255, (num & 255) / 255];
}

let shaderState = null;

function ensurePaperGL(width, height) {
  if (shaderState) {
    if (shaderState.canvas.width !== width || shaderState.canvas.height !== height) {
      shaderState.canvas.width = width;
      shaderState.canvas.height = height;
      shaderState.gl.viewport(0, 0, width, height);
    }
    return shaderState;
  }
  const canvas = document.createElement('canvas');
  canvas.width = width;
  canvas.height = height;
  const gl = canvas.getContext('webgl2', { preserveDrawingBuffer: true, premultipliedAlpha: false });
  if (!gl) return null;

  const compile = (type, src) => {
    const sh = gl.createShader(type);
    gl.shaderSource(sh, src);
    gl.compileShader(sh);
    if (!gl.getShaderParameter(sh, gl.COMPILE_STATUS)) {
      const info = gl.getShaderInfoLog(sh);
      gl.deleteShader(sh);
      throw new Error(`Paper shader compile error: ${info}`);
    }
    return sh;
  };

  const vs = compile(gl.VERTEX_SHADER, PAPER_VERTEX_SHADER);
  const fs = compile(gl.FRAGMENT_SHADER, PAPER_FRAGMENT_SHADER);
  const prog = gl.createProgram();
  gl.attachShader(prog, vs);
  gl.attachShader(prog, fs);
  gl.linkProgram(prog);
  if (!gl.getProgramParameter(prog, gl.LINK_STATUS)) {
    throw new Error(`Paper shader link error: ${gl.getProgramInfoLog(prog)}`);
  }

  const vao = gl.createVertexArray();
  shaderState = {
    canvas,
    gl,
    prog,
    vao,
    locs: {
      u_resolution: gl.getUniformLocation(prog, 'u_resolution'),
      u_baseColor: gl.getUniformLocation(prog, 'u_baseColor'),
      u_tintColor: gl.getUniformLocation(prog, 'u_tintColor'),
      u_seed: gl.getUniformLocation(prog, 'u_seed'),
      u_grainStrength: gl.getUniformLocation(prog, 'u_grainStrength'),
      u_vignette: gl.getUniformLocation(prog, 'u_vignette'),
      u_mode: gl.getUniformLocation(prog, 'u_mode'),
    },
  };
  return shaderState;
}

/**
 * 渲染宣纸/水彩/胶片基底至目标 2D Context（自动回退纯 2D 渐变以防极端无 WebGL 环境）
 */
export function stampPaperShader(ctx, width, height, {
  baseColor = '#f6efe2',
  tintColor = '#ebe0cc',
  mode = 'watercolor',
  seed = 17,
  grainStrength = 0.85,
  vignette = 0.28,
} = {}) {
  const modeMap = { xuan: 0, watercolor: 1, cinema: 2 };
  const st = ensurePaperGL(width, height);
  if (!st) {
    const grad = ctx.createLinearGradient(0, 0, 0, height);
    grad.addColorStop(0, baseColor);
    grad.addColorStop(1, tintColor);
    ctx.fillStyle = grad;
    ctx.fillRect(0, 0, width, height);
    return;
  }
  const { gl, prog, vao, locs, canvas } = st;
  gl.viewport(0, 0, width, height);
  gl.useProgram(prog);
  gl.bindVertexArray(vao);
  gl.uniform2f(locs.u_resolution, width, height);
  gl.uniform3fv(locs.u_baseColor, hexToRgbNorm(baseColor));
  gl.uniform3fv(locs.u_tintColor, hexToRgbNorm(tintColor));
  gl.uniform1f(locs.u_seed, seed);
  gl.uniform1f(locs.u_grainStrength, grainStrength);
  gl.uniform1f(locs.u_vignette, vignette);
  gl.uniform1i(locs.u_mode, modeMap[mode] ?? 1);
  gl.drawArrays(gl.TRIANGLES, 0, 3);
  ctx.drawImage(canvas, 0, 0, width, height);
}
