(() => {
  // src/beat/config.js
  var VIDEO_SPEC = {
    width: 1920,
    height: 1080,
    fps: 30
  };

  // src/data/subtitles.js
  var couple = {
    /** 女主名字（用于聊天备注、生日祝福等） */
    girlfriendName: "\u8FA3\u6761",
    /** 男主名字（仅在聊天界面与片尾极小落款处自然使用，日常画面不刻意标名） */
    boyfriendName: "\u5341\u4E94",
    /**
     * 生日年龄槽位：
     * - 保持 `null` 时，终幕显示："祝辣条生日快乐"
     * - 填入数字（如 `25`）时，自动切换为："祝辣条 25 岁生日快乐"
     */
    age: null
  };
  var timelineLabels = {
    s00_invite: "2024.05",
    s01_shinkansen: "2024.08",
    s02_shibuya: "2024.08",
    s03_sumida: "2024.08",
    s04_disneysea: "2024.08",
    s05_yahiro: "2024.08",
    s06_botanical: "2025.08",
    s07_westlake: "2025.08",
    s08_centralAxis: "2026.03",
    s09_hutongHotpot: "2026.03",
    s10_magicDaxing: "2026.03",
    s11_hefeiKite: "2026.05",
    s12_chaohuKiss: "2026.05",
    s12b_jiangnanMap: "2026.07",
    s13_suzhouTyphoon: "2026.07",
    s14_macauBridge: "2026.09",
    s15_hkCastle: "2026.10",
    s16_shekou2022: "2022.07",
    s16_shekou2024: "2024.03",
    s16_shekou2026: "2026.08",
    s17_sydney2023: "2023.08"
  };

  // src/beat/timeline.js
  var TAU = Math.PI * 2;
  var WIDTH = VIDEO_SPEC.width;
  var HEIGHT = VIDEO_SPEC.height;
  var FPS = VIDEO_SPEC.fps;
  var clamp = (v, min = 0, max = 1) => Math.max(min, Math.min(max, v));
  var invLerp = (a, b, v) => a === b ? 0 : clamp((v - a) / (b - a));
  function smoothstep(a, b, x) {
    const u = invLerp(a, b, x);
    return u * u * (3 - 2 * u);
  }

  // src/kit/typography.js
  var FONTS = {
    serifSC: '"Noto Serif SC", serif',
    serifJP: '"Noto Serif JP", "Noto Serif SC", serif',
    mono: '"JetBrains Mono", "Noto Serif SC", monospace'
  };
  async function ensureLocalFontsLoaded() {
    if (typeof document === "undefined" || !document.fonts) return;
    await Promise.all([
      document.fonts.load('400 28px "Noto Serif SC"', "\u81F4\u8FA3\u6761\u7A7F\u8FC7\u4E16\u754C\u7684\u6BCF\u4E00\u6247\u7A97\u5408\u80A5\u7AD9\u9996\u90FD\u5927\u5174\u673A\u573A"),
      document.fonts.load('700 48px "Noto Serif SC"', "\u795D\u8FA3\u6761\u751F\u65E5\u5FEB\u4E50\u5341\u4E94"),
      document.fonts.load('400 28px "Noto Serif JP"', "\u3072\u304B\u308A\u65B0\u5927\u962A\u540D\u53E4\u5C4B\u6771\u4EAC\u516B\u5E83\u3084\u3072\u308D"),
      document.fonts.load('400 22px "JetBrains Mono"', "2024.08 2026.10"),
      document.fonts.ready
    ]);
  }

  // src/kit/shaders.js
  var PAPER_VERTEX_SHADER = `#version 300 es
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
  var PAPER_FRAGMENT_SHADER = `#version 300 es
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

  // \u5927\u5C3A\u5EA6\u6C34\u8272/\u58A8\u6C14\u6F2B\u5EF6\u6E10\u53D8
  float wash = fbm(uv * vec2(3.2, 2.1) + u_seed * 0.13);
  vec3 col = mix(u_baseColor, u_tintColor, smoothstep(0.18, 0.85, wash * 0.7 + uv.y * 0.35));

  if (u_mode == 0) {
    // \u5BA3\u7EB8\uFF1A\u6A2A\u5411\u4E0E\u659C\u5411\u4EA4\u7EC7\u7684\u690D\u7269\u7EA4\u7EF4\u4E1D\u7F15 + \u67D4\u548C\u5E18\u7EB9
    float fiberA = valueNoise(px * vec2(0.045, 0.38));
    float fiberB = valueNoise((mat2(0.94, 0.34, -0.34, 0.94) * px) * vec2(0.32, 0.05));
    float laidLines = sin(px.y * 0.55) * 0.5 + 0.5;
    float textureDelta = ((fiberA * 0.48 + fiberB * 0.37 + laidLines * 0.15) - 0.5) * u_grainStrength;
    col += vec3(textureDelta * 0.09, textureDelta * 0.085, textureDelta * 0.072);
  } else if (u_mode == 1) {
    // \u51B7\u538B\u6C34\u5F69\u7EB8\uFF1A\u51F9\u51F8\u7EB8\u7A9D\u4E0E\u5FAE\u9634\u5F71\u7ACB\u4F53\u8D28\u611F
    float dimple = fbm(px * 0.095);
    float micro = hash21(px * 0.7) - 0.5;
    float relief = ((dimple - 0.48) * 1.35 + micro * 0.22) * u_grainStrength;
    col += vec3(relief * 0.11);
  } else {
    // \u7535\u5F71\u80F6\u7247\u6696\u8C03\u9897\u7C92
    float film = (hash21(px * 0.85) - 0.5) * 0.65 + (fbm(px * 0.03) - 0.5) * 0.5;
    col += vec3(film * 0.055 * u_grainStrength);
  }

  // \u67D4\u548C\u7535\u5F71\u611F\u753B\u5E45\u6697\u89D2
  vec2 centered = uv - 0.5;
  float dist = dot(centered * vec2(1.12, 1.0), centered * vec2(1.12, 1.0));
  col *= 1.0 - dist * u_vignette;

  fragColor = vec4(clamp(col, 0.0, 1.0), 1.0);
}
`;
  function hexToRgbNorm(hex) {
    const clean = hex.replace("#", "");
    const full = clean.length === 3 ? clean.split("").map((c) => c + c).join("") : clean;
    const num = parseInt(full.slice(0, 6), 16);
    return [(num >> 16 & 255) / 255, (num >> 8 & 255) / 255, (num & 255) / 255];
  }
  var shaderState = null;
  function ensurePaperGL(width, height) {
    if (shaderState) {
      if (shaderState.canvas.width !== width || shaderState.canvas.height !== height) {
        shaderState.canvas.width = width;
        shaderState.canvas.height = height;
        shaderState.gl.viewport(0, 0, width, height);
      }
      return shaderState;
    }
    const canvas = document.createElement("canvas");
    canvas.width = width;
    canvas.height = height;
    const gl = canvas.getContext("webgl2", { preserveDrawingBuffer: true, premultipliedAlpha: false });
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
        u_resolution: gl.getUniformLocation(prog, "u_resolution"),
        u_baseColor: gl.getUniformLocation(prog, "u_baseColor"),
        u_tintColor: gl.getUniformLocation(prog, "u_tintColor"),
        u_seed: gl.getUniformLocation(prog, "u_seed"),
        u_grainStrength: gl.getUniformLocation(prog, "u_grainStrength"),
        u_vignette: gl.getUniformLocation(prog, "u_vignette"),
        u_mode: gl.getUniformLocation(prog, "u_mode")
      }
    };
    return shaderState;
  }
  function stampPaperShader(ctx, width, height, {
    baseColor = "#f6efe2",
    tintColor = "#ebe0cc",
    mode = "watercolor",
    seed = 17,
    grainStrength = 0.85,
    vignette = 0.28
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

  // src/kit/cache.js
  function bake2DLayer(width, height, drawFn) {
    const canvas = document.createElement("canvas");
    canvas.width = width;
    canvas.height = height;
    const ctx = canvas.getContext("2d", { willReadFrequently: true });
    ctx.lineCap = "round";
    ctx.lineJoin = "round";
    drawFn(ctx, width, height);
    return canvas;
  }

  // src/rig/wardrobe.js
  var CHARACTER_ANCHORS = {
    ink: "#52362B",
    inkSoft: "rgba(82, 54, 43, 0.84)",
    latiao: {
      heightCm: 175,
      weightKg: 50,
      skinLight: "#FFF0E5",
      skin: "#FFE4D2",
      skinShadow: "#F6C8AE",
      neckShadow: "#E8B498",
      noseStroke: "#C98E72",
      kneeStroke: "#DCA88A",
      blush: "#F69E9E",
      hairLight: "#965F3B",
      hairBase: "#7C4B2C",
      hairMid: "#6B3E23",
      hairDark: "#472512",
      hairHighlight: "#B87E4F",
      irisTop: "#4A2713",
      irisMid: "#7A4824",
      irisBot: "#B87A44",
      lash: "#472716",
      brow: "#6B4229",
      lip: "#D96B6B",
      lipGentle: "#8C483E",
      tongue: "#F29B9B"
    },
    shiwu: {
      heightCm: 180,
      weightKg: 70,
      skinLight: "#FFE9D8",
      skin: "#FAD9C2",
      skinShadow: "#E5B698",
      neckShadow: "#DBA688",
      noseStroke: "#C79276",
      blush: "#F2A496",
      hairLight: "#4C3831",
      hairBase: "#352520",
      hairDark: "#1E1411",
      hairBack: "#221714",
      hairHighlight: "#6E544A",
      irisTop: "#2D1B12",
      irisMid: "#5C3B28",
      irisBot: "#8C5D3E",
      brow: "#352520",
      lip: "#7A453B",
      lipLaugh: "#D46A6A",
      glassesRim: "#4C525A",
      glassesRimSilver: "#B8C3CE",
      glassesGlint: "rgba(255, 255, 255, 0.72)"
    }
  };
  var PALETTES = {
    latiao: {
      creamWhite: "#FAF8F5",
      whiteMid: "#F8F4EE",
      whiteShadow: "#E6DED5",
      lilacLight: "#D4B8E6",
      lilacMid: "#C19ED9",
      lilacDark: "#A37EC0",
      lilacRib: "#B28ECF",
      lilacHeel: "#D5B6E0",
      cloudCream: "#F2E7C6",
      butterLight: "#FFF7E2",
      butterMid: "#F9ECC9",
      butterDark: "#EAD6A8",
      butterPleat: "#E3D0A3",
      vintageBlack: "#2E2B33",
      paleApricot: "#F3D8BE",
      apricotDark: "#D9B694",
      mistyBlue: "#95B5CE",
      mistyBlueDark: "#7195B2",
      dustyRose: "#DF9FA6",
      dustyRoseDark: "#C27D86",
      warmCamel: "#D9B68E",
      warmCamelDark: "#BA936A",
      woodButton: "#A06F4B"
    },
    shiwu: {
      whiteLight: "#FFFFFF",
      whiteMid: "#F8F4EE",
      oatmealLight: "#FAF4E6",
      oatmealMid: "#EFE5D0",
      oatmealDark: "#D9CBB2",
      collarBlueLight: "#9AC1D9",
      collarBlueMid: "#7FAAC5",
      collarBlueDark: "#618DA8",
      chinosLight: "#D6C2A5",
      chinosMid: "#C5AE8F",
      chinosDark: "#A68E6E",
      lightGrey: "#C7CDD4",
      lightGreyDark: "#9CA4AE",
      navyLight: "#3B4E6B",
      navyMid: "#2A3A52",
      navyDark: "#1C283B",
      charcoal: "#3A404A",
      charcoalDark: "#262B33"
    }
  };
  var WARDROBES = {
    // 2024.08 东京：轻盈盛夏装（奶白短袖 + 雾霾蓝百褶半裙 / 米白雾霾蓝领短袖衬衣 + 藏青长裤）
    midsummer: {
      labelKey: "s01_shinkansen",
      latiao: {
        top: PALETTES.latiao.creamWhite,
        topDark: PALETTES.latiao.whiteShadow,
        bottom: PALETTES.latiao.mistyBlue,
        bottomDark: PALETTES.latiao.mistyBlueDark,
        pleatColor: "#7B9EB8",
        heelTab: PALETTES.latiao.mistyBlue,
        garment: "summer_pleated_skirt",
        socks: true,
        shoes: PALETTES.latiao.creamWhite
      },
      shiwu: {
        top: PALETTES.shiwu.whiteLight,
        outer: PALETTES.shiwu.oatmealLight,
        outerDark: PALETTES.shiwu.oatmealDark,
        collar: PALETTES.shiwu.collarBlueMid,
        collarLight: PALETTES.shiwu.collarBlueLight,
        bottom: PALETTES.shiwu.navyMid,
        bottomDark: PALETTES.shiwu.navyDark,
        garment: "short_overshirt",
        backHair: "long",
        shoes: PALETTES.shiwu.whiteMid
      }
    },
    // 2025.08 杭州：江南盛夏清透穿搭（浅杏奶油连衣裙 / 浅灰短袖衬衣 + 卡其长裤）
    midsummer_hz: {
      labelKey: "s06_botanical",
      latiao: {
        top: PALETTES.latiao.paleApricot,
        topDark: PALETTES.latiao.apricotDark,
        bottom: PALETTES.latiao.butterLight,
        bottomDark: PALETTES.latiao.butterDark,
        pleatColor: "#E5CFA6",
        heelTab: PALETTES.latiao.paleApricot,
        garment: "summer_dress",
        socks: true,
        shoes: PALETTES.latiao.creamWhite
      },
      shiwu: {
        top: PALETTES.shiwu.whiteLight,
        outer: PALETTES.shiwu.lightGrey,
        outerDark: PALETTES.shiwu.lightGreyDark,
        collar: PALETTES.shiwu.collarBlueMid,
        collarLight: PALETTES.shiwu.collarBlueLight,
        bottom: PALETTES.shiwu.chinosMid,
        bottomDark: PALETTES.shiwu.chinosDark,
        garment: "short_overshirt",
        backHair: "short",
        shoes: PALETTES.shiwu.whiteMid
      }
    },
    // 2026.03 北京：初春长风衣与招牌燕麦雾霾蓝领外套
    early_spring: {
      labelKey: "s08_centralAxis",
      latiao: {
        top: PALETTES.latiao.creamWhite,
        outer: PALETTES.latiao.paleApricot,
        outerDark: PALETTES.latiao.apricotDark,
        bottom: PALETTES.latiao.vintageBlack,
        bottomDark: "#1C1A20",
        heelTab: PALETTES.latiao.paleApricot,
        garment: "spring_trench",
        socks: false,
        shoes: PALETTES.latiao.vintageBlack
      },
      shiwu: {
        top: PALETTES.shiwu.whiteLight,
        outer: PALETTES.shiwu.oatmealMid,
        outerDark: PALETTES.shiwu.oatmealDark,
        collar: PALETTES.shiwu.collarBlueMid,
        collarLight: PALETTES.shiwu.collarBlueLight,
        bottom: PALETTES.shiwu.navyMid,
        bottomDark: PALETTES.shiwu.navyDark,
        garment: "svg_overshirt",
        backHair: "short",
        shoes: PALETTES.shiwu.whiteMid
      }
    },
    // 2026.03 北京奇幻魔法乐园：原创学院风披风（严禁版权徽章）
    wizard_spring: {
      labelKey: "s10_magicDaxing",
      latiao: {
        top: PALETTES.latiao.creamWhite,
        outer: PALETTES.latiao.vintageBlack,
        outerDark: "#1A1820",
        trim: PALETTES.latiao.dustyRose,
        bottom: PALETTES.latiao.vintageBlack,
        bottomDark: "#1A1820",
        garment: "academy_cloak",
        socks: false,
        shoes: PALETTES.latiao.vintageBlack
      },
      shiwu: {
        top: PALETTES.shiwu.whiteLight,
        outer: PALETTES.shiwu.navyMid,
        outerDark: PALETTES.shiwu.navyDark,
        trim: PALETTES.shiwu.oatmealMid,
        bottom: PALETTES.shiwu.charcoal,
        bottomDark: PALETTES.shiwu.charcoalDark,
        garment: "academy_cloak",
        backHair: "short",
        shoes: PALETTES.shiwu.charcoal
      }
    },
    // 2026.05 合肥 & 默认主定妆：【100% 还原 svg.html 招牌造型】
    // 辣条：淡紫奶油云朵针织开衫 + 白色内搭 + 奶油黄百褶裙 + 白色罗纹袜 + 紫粉尾小白鞋
    // 十五：白色圆领T恤 + 燕麦色拼接雾霾蓝翻领外套 + 卡其长裤 + 小白鞋
    early_summer: {
      labelKey: "s11_hefeiKite",
      latiao: {
        top: PALETTES.latiao.creamWhite,
        outer: PALETTES.latiao.lilacMid,
        outerLight: PALETTES.latiao.lilacLight,
        outerDark: PALETTES.latiao.lilacDark,
        ribColor: PALETTES.latiao.lilacRib,
        cloudPatch: PALETTES.latiao.cloudCream,
        bottom: PALETTES.latiao.butterMid,
        bottomLight: PALETTES.latiao.butterLight,
        bottomDark: PALETTES.latiao.butterDark,
        pleatColor: PALETTES.latiao.butterPleat,
        heelTab: PALETTES.latiao.lilacHeel,
        garment: "svg_cardigan_skirt",
        socks: true,
        shoes: PALETTES.latiao.creamWhite
      },
      shiwu: {
        top: PALETTES.shiwu.whiteLight,
        outer: PALETTES.shiwu.oatmealMid,
        outerLight: PALETTES.shiwu.oatmealLight,
        outerDark: PALETTES.shiwu.oatmealDark,
        collar: PALETTES.shiwu.collarBlueMid,
        collarLight: PALETTES.shiwu.collarBlueLight,
        collarDark: PALETTES.shiwu.collarBlueDark,
        bottom: PALETTES.shiwu.chinosMid,
        bottomLight: PALETTES.shiwu.chinosLight,
        bottomDark: PALETTES.shiwu.chinosDark,
        garment: "svg_overshirt",
        backHair: "short",
        shoes: PALETTES.shiwu.whiteMid
      }
    },
    // 2026.07 苏州高空酒店室内：柔软居家休闲服
    cozy_indoor: {
      labelKey: "s13_suzhouTyphoon",
      latiao: {
        top: PALETTES.latiao.creamWhite,
        topDark: PALETTES.latiao.whiteShadow,
        trim: PALETTES.latiao.dustyRose,
        bottom: PALETTES.latiao.dustyRose,
        bottomDark: PALETTES.latiao.dustyRoseDark,
        garment: "loungewear",
        socks: true,
        shoes: PALETTES.latiao.creamWhite
      },
      shiwu: {
        top: PALETTES.shiwu.oatmealMid,
        topDark: PALETTES.shiwu.oatmealDark,
        trim: PALETTES.shiwu.collarBlueLight,
        bottom: PALETTES.shiwu.lightGrey,
        bottomDark: PALETTES.shiwu.lightGreyDark,
        garment: "loungewear",
        backHair: "short",
        shoes: PALETTES.shiwu.oatmealMid
      }
    },
    // 2026.09 澳门：夏末轻薄利落穿搭（复古黑优雅长裙 / 燕麦雾霾蓝领外套 + 藏青长裤）
    late_summer: {
      labelKey: "s14_macauBridge",
      latiao: {
        top: PALETTES.latiao.vintageBlack,
        topDark: "#1A1820",
        collar: PALETTES.latiao.creamWhite,
        bottom: PALETTES.latiao.vintageBlack,
        bottomDark: "#1A1820",
        pleatColor: "#1E1C24",
        heelTab: PALETTES.latiao.dustyRose,
        garment: "summer_dress",
        socks: true,
        shoes: PALETTES.latiao.creamWhite
      },
      shiwu: {
        top: PALETTES.shiwu.whiteLight,
        outer: PALETTES.shiwu.oatmealMid,
        outerLight: PALETTES.shiwu.oatmealLight,
        outerDark: PALETTES.shiwu.oatmealDark,
        collar: PALETTES.shiwu.collarBlueMid,
        collarLight: PALETTES.shiwu.collarBlueLight,
        bottom: PALETTES.shiwu.navyMid,
        bottomDark: PALETTES.shiwu.navyDark,
        garment: "svg_overshirt",
        backHair: "short",
        shoes: PALETTES.shiwu.whiteMid
      }
    },
    // 2026.10 香港：秋日晴空童话明媚轻薄装（淡紫云朵/雾霾蓝裙装 + 燕麦蓝领卡其裤）
    late_summer_hk: {
      labelKey: "s15_hkCastle",
      latiao: {
        top: PALETTES.latiao.creamWhite,
        outer: PALETTES.latiao.lilacMid,
        outerLight: PALETTES.latiao.lilacLight,
        outerDark: PALETTES.latiao.lilacDark,
        ribColor: PALETTES.latiao.lilacRib,
        cloudPatch: PALETTES.latiao.cloudCream,
        bottom: PALETTES.latiao.mistyBlue,
        bottomLight: "#B1CDE2",
        bottomDark: PALETTES.latiao.mistyBlueDark,
        pleatColor: "#7FA1BD",
        heelTab: PALETTES.latiao.lilacHeel,
        garment: "svg_cardigan_skirt",
        socks: true,
        shoes: PALETTES.latiao.creamWhite
      },
      shiwu: {
        top: PALETTES.shiwu.whiteLight,
        outer: PALETTES.shiwu.oatmealLight,
        outerDark: PALETTES.shiwu.oatmealDark,
        collar: PALETTES.shiwu.collarBlueMid,
        collarLight: PALETTES.shiwu.collarBlueLight,
        bottom: PALETTES.shiwu.chinosMid,
        bottomDark: PALETTES.shiwu.chinosDark,
        garment: "short_overshirt",
        backHair: "short",
        shoes: PALETTES.shiwu.whiteMid
      }
    },
    // 2022.07 / 2024.03 / 2026.08 深圳蛇口：海滨夏末清透装
    late_summer_shekou: {
      labelKey: "s16_shekou2026",
      latiao: {
        top: PALETTES.latiao.creamWhite,
        topDark: PALETTES.latiao.whiteShadow,
        bottom: PALETTES.latiao.butterMid,
        bottomDark: PALETTES.latiao.butterDark,
        pleatColor: PALETTES.latiao.butterPleat,
        heelTab: PALETTES.latiao.lilacHeel,
        garment: "summer_pleated_skirt",
        socks: true,
        shoes: PALETTES.latiao.creamWhite
      },
      shiwu: {
        top: PALETTES.shiwu.whiteLight,
        outer: PALETTES.shiwu.oatmealLight,
        outerDark: PALETTES.shiwu.oatmealDark,
        collar: PALETTES.shiwu.collarBlueMid,
        collarLight: PALETTES.shiwu.collarBlueLight,
        bottom: PALETTES.shiwu.chinosMid,
        bottomDark: PALETTES.shiwu.chinosDark,
        garment: "svg_overshirt",
        backHair: "short",
        shoes: PALETTES.shiwu.whiteMid
      }
    },
    // 2023.08 悉尼（南半球冬日）：长款毛呢大衣与温暖羊绒围巾（严禁夏装）
    sydney_winter: {
      labelKey: "s17_sydney2023",
      latiao: {
        top: PALETTES.latiao.creamWhite,
        outer: PALETTES.latiao.warmCamel,
        outerDark: PALETTES.latiao.warmCamelDark,
        scarf: PALETTES.latiao.creamWhite,
        bottom: PALETTES.latiao.vintageBlack,
        bottomDark: "#1C1A20",
        garment: "winter_coat",
        socks: false,
        shoes: "#47342A"
      },
      shiwu: {
        top: PALETTES.shiwu.oatmealLight,
        outer: PALETTES.shiwu.navyMid,
        outerDark: PALETTES.shiwu.navyDark,
        scarf: PALETTES.shiwu.oatmealMid,
        bottom: PALETTES.shiwu.charcoal,
        bottomDark: PALETTES.shiwu.charcoalDark,
        garment: "winter_coat",
        backHair: "long",
        shoes: "#3B2D26"
      }
    }
  };
  function getWardrobe(season = "early_summer") {
    return WARDROBES[season] || WARDROBES.early_summer;
  }

  // src/rig/pose.js
  var RIG_METRICS = {
    // 精确对齐新版 svg.html 绘本风发顶像素高度 (349px @ scale=1 => 180cm, 339px @ scale=1 => 175cm)
    shiwu: {
      totalH: 349,
      headR: 33,
      headH: 76,
      neckY: -268,
      shoulderY: -250,
      shoulderW: 74,
      waistW: 60,
      hipY: -158,
      hipW: 62,
      upperArm: 52,
      foreArm: 50,
      thigh: 76,
      calf: 74
    },
    latiao: {
      totalH: 339,
      headR: 30.8,
      headH: 71,
      neckY: -260,
      shoulderY: -244,
      shoulderW: 56,
      waistW: 44,
      hipY: -176,
      hipW: 48,
      upperArm: 46,
      foreArm: 45,
      thigh: 86,
      calf: 82
    }
  };
  function limbEndpoint(ox, oy, len1, ang1, len2, ang2) {
    const mx = ox + Math.sin(ang1) * len1;
    const my = oy + Math.cos(ang1) * len1;
    const ex = mx + Math.sin(ang2) * len2;
    const ey = my + Math.cos(ang2) * len2;
    return { ox, oy, mx, my, ex, ey };
  }
  function solveCharacterPose(who = "latiao", {
    action = "stand",
    t = 0,
    facing = 1,
    wind = 0.35,
    lean = 0,
    reach = 0,
    travelling = false,
    phaseOffset = 0,
    lookUp = 0,
    glance = 0
  } = {}) {
    const m = RIG_METRICS[who] || RIG_METRICS.latiao;
    const dir = facing === 0 ? 1 : Math.sign(facing);
    const isFront = facing === 0;
    const breath = Math.sin(t * 2 + phaseOffset) * 1.8;
    let bodyBounce = 0;
    let torsoTilt = lean;
    let headTilt = isFront ? Math.sin(t * 1.8 + phaseOffset) * 0.025 : 0;
    let headTurn = isFront ? 0 : dir * 0.36;
    let thighL = isFront ? -0.03 : -0.04 * dir;
    let calfL = isFront ? 0.01 : 0.03 * dir;
    let thighR = isFront ? who === "latiao" ? 0.09 : 0.04 : 0.05 * dir;
    let calfR = isFront ? who === "latiao" ? -0.14 : 0.01 : 0.01 * dir;
    let uArmL = isFront ? -0.09 : -0.11 * dir;
    let fArmL = isFront ? -0.04 : 0.06 * dir;
    let uArmR = isFront ? who === "latiao" ? 0.16 : 0.14 : 0.12 * dir;
    let fArmR = isFront ? who === "latiao" ? 0.12 : -0.12 : 0.16 * dir;
    if (isFront && action === "stand") {
      if (who === "latiao") {
        uArmL = -1.42;
        fArmL = -2.72 + Math.sin(t * 2.6) * 0.16;
        uArmR = 0.12;
        fArmR = 0.05;
      } else {
        uArmL = -0.08;
        fArmL = -0.02;
        uArmR = 0.28;
        fArmR = -0.22;
      }
    } else if (action === "walk") {
      const cyc = t * 4.4 + phaseOffset;
      const s = Math.sin(cyc);
      torsoTilt += 0.04 * dir;
      uArmL = -s * 0.25 * dir;
      fArmL = uArmL + 0.18 * dir;
      uArmR = s * 0.25 * dir;
      fArmR = uArmR + 0.2 * dir;
    } else if (action === "walk_phone") {
      const cyc = t * 3.4 + phaseOffset;
      const s = Math.sin(cyc);
      const g = Math.max(0, Math.min(1, glance));
      torsoTilt += (0.05 - 0.02 * g) * dir;
      headTilt = (0.2 - 0.25 * g) * dir;
      headTurn = dir * (0.6 - 0.08 * g);
      if (dir >= 0) {
        uArmL = -s * 0.14 * dir;
        fArmL = uArmL + 0.1 * dir;
        uArmR = (0.36 - 0.06 * g) * dir;
        fArmR = (1.24 - 0.14 * g) * dir;
      } else {
        uArmR = -s * 0.14 * dir;
        fArmR = uArmR + 0.1 * dir;
        uArmL = (0.36 - 0.06 * g) * dir;
        fArmL = (1.24 - 0.14 * g) * dir;
      }
    } else if (action === "run_kite") {
      const cyc = t * 7 + phaseOffset;
      const s = Math.sin(cyc);
      torsoTilt += 0.13 * dir;
      headTilt = -0.14 * dir;
      headTurn = dir * 0.5;
      uArmL = -s * 0.38 * dir;
      fArmL = uArmL + 0.32 * dir;
      uArmR = (who === "shiwu" ? -0.32 * s : 0.78) * dir;
      fArmR = who === "shiwu" ? uArmR + 0.83 * dir : 1.32 * dir;
    } else if (action === "wave") {
      headTilt = -0.05 * dir;
      headTurn = dir * 0.38;
      uArmR = 1.38 * dir;
      fArmR = (2.68 + Math.sin(t * 5.8) * 0.22) * dir;
      uArmL = -0.12 * dir;
      fArmL = 0.06 * dir;
    } else if (action === "selfie") {
      headTilt = who === "latiao" ? -0.07 : 0.05;
      headTurn = dir * 0.22;
      if (who === "latiao") {
        uArmL = -0.25;
        fArmL = 2.97;
        uArmR = 0.25;
        fArmR = -2.97;
      } else {
        uArmR = 0.12;
        fArmR = -0.1;
      }
    } else if (action === "cheer") {
      const jump = Math.max(0, Math.sin(t * 5 + phaseOffset));
      bodyBounce = -jump * 14;
      headTilt = -0.1 * dir;
      uArmL = -2.05 * dir;
      fArmL = -2.42 * dir;
      uArmR = 2.15 * dir;
      fArmR = 2.48 * dir;
      thighL = -0.12 * dir;
      calfL = -0.22 * dir;
      thighR = 0.16 * dir;
      calfR = -0.16 * dir;
    } else if (action === "sit_window" || action === "tea") {
      bodyBounce = 62;
      headTurn = 0.69 * dir;
      thighL = 1.02 * dir;
      calfL = -0.18 * dir;
      thighR = 0.88 * dir;
      calfR = -0.07 * dir;
      uArmL = 0.08 * dir;
      fArmL = 0.65 * dir;
      uArmR = 0.18 * dir;
      fArmR = 0.85 * dir;
    } else if (action === "reach") {
      torsoTilt = dir * 0.04;
      headTilt = dir * (who === "latiao" ? -0.1 : 0.08);
      headTurn = 0.84 * dir;
    } else if (action === "kiss") {
      headTurn = dir * 0.92;
      if (who === "shiwu") {
        torsoTilt = 0.08 * dir;
        headTilt = 0.16 * dir;
        uArmR = 0.32 * dir;
        fArmR = 0.68 * dir;
        uArmL = 0.24 * dir;
        fArmL = 0.58 * dir;
      } else {
        torsoTilt = 0.07 * dir;
        headTilt = -0.16 * dir;
        bodyBounce = -4;
        uArmR = 0.16 * dir;
        fArmR = 2.5 * dir;
        uArmL = 0.1 * dir;
        fArmL = 2.42 * dir;
      }
    } else if (action === "embrace") {
      headTurn = dir * 0.88;
      if (who === "shiwu") {
        torsoTilt = 0.08 * dir;
        headTilt = 0.14 * dir;
        uArmR = 0.28 * dir;
        fArmR = 0.64 * dir;
        uArmL = 0.22 * dir;
        fArmL = 0.54 * dir;
      } else {
        torsoTilt = 0.07 * dir;
        headTilt = -0.13 * dir;
        uArmR = 0.14 * dir;
        fArmR = 2.52 * dir;
        uArmL = 0.1 * dir;
        fArmL = 2.44 * dir;
      }
    } else if (action === "cozy_bed") {
      bodyBounce = 68;
      headTurn = dir * 0.28;
      uArmR = 0.36 * dir;
      fArmR = 1.3 * dir;
      uArmL = 0.26 * dir;
      fArmL = 1.15 * dir;
    }
    if (action === "walk" || action === "walk_phone" || action === "run_kite" || travelling && action === "wave") {
      const run = action === "run_kite";
      const stride = t * (run ? 7 : action === "walk" ? 4.4 : 3.4) + phaseOffset;
      const sweep = Math.sin(stride), lift = Math.cos(stride);
      const angle = run ? 0.3 : action === "wave" ? 0.13 : 0.21;
      const knee = run ? 0.56 : 0.37;
      const swingL = Math.max(0, lift) ** 2, swingR = Math.max(0, -lift) ** 2;
      thighL = dir * (angle * sweep + 0.13 * swingL);
      thighR = dir * (-angle * sweep + 0.13 * swingR);
      calfL = thighL - dir * knee * swingL;
      calfR = thighR - dir * knee * swingR;
      bodyBounce = (m.thigh + m.calf) * (1 - Math.cos(angle * sweep));
      if (run) bodyBounce -= 5 * lift * lift;
      headTilt += 0.019 * Math.sin(2 * stride + 0.4) * dir;
      if (action === "walk") headTurn = dir * (0.42 + 0.06 * Math.sin(t * 1.45 + phaseOffset));
    }
    if (lookUp) {
      headTilt -= 0.15 * dir * lookUp;
    }
    const hipX = 0;
    const hipY = m.hipY + bodyBounce;
    const torsoLen = m.hipY - m.shoulderY;
    const shoulderX = hipX + Math.sin(torsoTilt) * torsoLen;
    const shoulderY = hipY - Math.cos(torsoTilt) * torsoLen + breath * 0.65;
    const neckX = shoulderX + Math.sin(torsoTilt) * 14;
    const neckY = shoulderY - 14;
    const headX = neckX + Math.sin(torsoTilt + headTilt) * (m.headH * 0.44);
    const headY = neckY - Math.cos(torsoTilt + headTilt) * (m.headH * 0.44);
    const hipSpread = isFront ? m.hipW * 0.26 : 5 * dir;
    const shoulderSpread = isFront ? m.shoulderW * 0.42 : action === "selfie" ? 12 : 8;
    const leftLeg = limbEndpoint(hipX - hipSpread, hipY, m.thigh, thighL, m.calf, calfL);
    const rightLeg = limbEndpoint(hipX + hipSpread, hipY, m.thigh, thighR, m.calf, calfR);
    const leftArm = limbEndpoint(shoulderX - shoulderSpread, shoulderY + 6, m.upperArm, uArmL, m.foreArm, fArmL);
    const rightArm = limbEndpoint(shoulderX + shoulderSpread, shoulderY + 6, m.upperArm, uArmR, m.foreArm, fArmR);
    if (travelling) {
      if (action === "wave") Object.assign(leftArm, limbEndpoint(shoulderX - 8, shoulderY + 6, m.upperArm, uArmR, m.foreArm, fArmR));
      rightArm.mx = shoulderX + 26;
      rightArm.my = shoulderY + 43;
      rightArm.ex = 52;
      rightArm.ey = -163;
    }
    if (action === "reach") {
      const arm = dir > 0 ? rightArm : leftArm;
      arm.ex = dir * reach;
      arm.ey = -169 + 2 * Math.sin(t * 1.8);
      const dx = arm.ex - arm.ox, dy = arm.ey - arm.oy, len = Math.hypot(dx, dy);
      const along = (m.upperArm ** 2 - m.foreArm ** 2 + len ** 2) / (2 * len);
      const bend = Math.sqrt(Math.max(0, m.upperArm ** 2 - along ** 2));
      arm.mx = arm.ox + (along * dx - dir * dy * bend) / len;
      arm.my = arm.oy + (along * dy + dir * dx * bend) / len;
    }
    if (action === "tea") {
      const arm = dir > 0 ? rightArm : leftArm;
      const lift = (0.5 + 0.5 * Math.sin(t * 1.79 + phaseOffset * 4)) ** 2;
      arm.mx = shoulderX + dir * 13;
      arm.my = shoulderY + 48;
      arm.ex = shoulderX + dir * (54 - lift * 12);
      arm.ey = shoulderY + 42 - 25 * lift;
    }
    if (action === "selfie" && who === "latiao") {
      for (const [arm, side] of [[leftArm, -1], [rightArm, 1]]) {
        arm.mx = shoulderX + side * 26;
        arm.my = shoulderY + 36;
        arm.ex = shoulderX + side * 13;
        arm.ey = shoulderY + 16;
      }
    }
    const hairWave = [0, 1, 2, 3].map((node) => {
      const amp = (2.8 + node * 3.8) * (0.35 + wind);
      return Math.sin(t * 2.5 - node * 0.8 + phaseOffset) * amp - dir * wind * node * 3.8;
    });
    const hemSway = Math.sin(t * 2.4 + phaseOffset + 0.6) * (3.5 + wind * 8) - dir * wind * 5;
    const isUpbeat = action === "wave" || action === "cheer" || action === "selfie" || action === "run_kite" || lookUp > 0.35 || isFront && who === "latiao";
    const isLaugh = action === "cheer" || action === "selfie";
    return {
      who,
      metrics: m,
      facing,
      dir,
      isFront,
      action,
      torsoTilt,
      headTilt,
      headTurn,
      hip: { x: hipX, y: hipY },
      shoulder: { x: shoulderX, y: shoulderY },
      neck: { x: neckX, y: neckY },
      head: { x: headX, y: headY },
      leftLeg,
      rightLeg,
      leftArm,
      rightArm,
      hairWave,
      hemSway,
      isUpbeat,
      isLaugh,
      gazeX: action === "selfie" ? 0 : headTurn * 1.9 + 0.6 * Math.sin(0.8 * t + phaseOffset),
      gazeY: lookUp ? -1.65 * lookUp : action === "run_kite" ? -1.3 : action === "walk_phone" ? 1.7 - 1.9 * Math.max(0, Math.min(1, glance)) : 0.25 * Math.sin(t * 1.8),
      eyeBlink: smoothstep(0.022, 0.108, Math.abs((t + phaseOffset * 0.7) % (who === "latiao" ? 4.12 : 4.67) - 3.79))
    };
  }

  // src/rig/couple.js
  function drawCapsuleLimb(ctx, x1, y1, x2, y2, w1, w2, fill, stroke = null, lw = 1.65) {
    const dx = x2 - x1;
    const dy = y2 - y1;
    const len = Math.hypot(dx, dy) || 1;
    const nx = -dy / len;
    const ny = dx / len;
    const angLeft = Math.atan2(ny, nx);
    const angRight = Math.atan2(-ny, -nx);
    ctx.beginPath();
    ctx.moveTo(x1 + nx * w1 * 0.5, y1 + ny * w1 * 0.5);
    ctx.lineTo(x2 + nx * w2 * 0.5, y2 + ny * w2 * 0.5);
    ctx.arc(x2, y2, w2 * 0.5, angLeft, angRight, true);
    ctx.lineTo(x1 - nx * w1 * 0.5, y1 - ny * w1 * 0.5);
    ctx.arc(x1, y1, w1 * 0.5, angRight, angLeft, true);
    ctx.closePath();
    ctx.fillStyle = fill;
    ctx.fill();
    if (stroke) {
      ctx.strokeStyle = stroke;
      ctx.lineWidth = lw;
      ctx.stroke();
    }
  }
  function drawSeamlessLimb(ctx, x0, y0, x1, y1, x2, y2, w0, w1, w2, fill, stroke = null, lw = 1.65) {
    const dx1 = x1 - x0;
    const dy1 = y1 - y0;
    const len1 = Math.hypot(dx1, dy1) || 1;
    const n1x = -dy1 / len1;
    const n1y = dx1 / len1;
    const dx2 = x2 - x1;
    const dy2 = y2 - y1;
    const len2 = Math.hypot(dx2, dy2) || 1;
    const n2x = -dy2 / len2;
    const n2y = dx2 / len2;
    let mx = n1x + n2x;
    let my = n1y + n2y;
    const mLen = Math.hypot(mx, my) || 1;
    mx /= mLen;
    my /= mLen;
    const dot = Math.max(0.45, n1x * mx + n1y * my);
    const mw = Math.min(w1 * 1.25, w1 / dot);
    const angEndL = Math.atan2(n2y, n2x);
    const angEndR = Math.atan2(-n2y, -n2x);
    const angStartL = Math.atan2(n1y, n1x);
    const angStartR = Math.atan2(-n1y, -n1x);
    ctx.beginPath();
    ctx.moveTo(x0 + n1x * w0 * 0.5, y0 + n1y * w0 * 0.5);
    const l = x1 + mx * mw * 0.5, top = y1 + my * mw * 0.5;
    const right = x1 - mx * mw * 0.5, bottom = y1 - my * mw * 0.5;
    const bend = 0.27;
    ctx.lineTo(l + dx1 * -bend, top + dy1 * -bend);
    ctx.quadraticCurveTo(l, top, l + dx2 * bend, top + dy2 * bend);
    ctx.lineTo(x2 + n2x * w2 * 0.5, y2 + n2y * w2 * 0.5);
    ctx.arc(x2, y2, w2 * 0.5, angEndL, angEndR, true);
    ctx.lineTo(right + dx2 * bend, bottom + dy2 * bend);
    ctx.quadraticCurveTo(right, bottom, right - dx1 * bend, bottom - dy1 * bend);
    ctx.lineTo(x0 - n1x * w0 * 0.5, y0 - n1y * w0 * 0.5);
    ctx.arc(x0, y0, w0 * 0.5, angStartR, angStartL, true);
    ctx.closePath();
    ctx.fillStyle = fill;
    ctx.fill();
    if (stroke) {
      ctx.strokeStyle = stroke;
      ctx.lineWidth = lw;
      ctx.stroke();
    }
  }
  function makeGrad(ctx, x0, y0, x1, y1, c0, c1, c2 = null) {
    const g = ctx.createLinearGradient(x0, y0, x1, y1);
    if (c2) {
      g.addColorStop(0, c0);
      g.addColorStop(0.58, c1);
      g.addColorStop(1, c2);
    } else {
      g.addColorStop(0, c0);
      g.addColorStop(1, c1);
    }
    return g;
  }
  function resolveStyleColors(who, outfit, styleMode) {
    const anchor = CHARACTER_ANCHORS[who];
    if (styleMode === "sunset_impasto") {
      return {
        isSilhouette: true,
        fillBody: "#251726",
        fillSecondary: "#311d2d",
        skin: "#2c1a29",
        hair: "#1e121f",
        rimStroke: "#ffb76b",
        rimWidth: 2.2,
        glassesRim: "#ffdca8",
        glassesGlint: "rgba(255, 240, 200, 0.94)"
      };
    }
    if (styleMode === "ink_silhouette") {
      return {
        isSilhouette: true,
        fillBody: "#2b2826",
        fillSecondary: "#3a3531",
        skin: "#36312d",
        hair: "#1f1c1a",
        rimStroke: "rgba(255, 224, 172, 0.65)",
        rimWidth: 1.5,
        glassesRim: "#d9dfe6",
        glassesGlint: "rgba(255, 250, 240, 0.85)"
      };
    }
    if (styleMode === "amber_ghost") {
      return {
        isSilhouette: true,
        fillBody: "rgba(244, 188, 106, 0.44)",
        fillSecondary: "rgba(255, 214, 145, 0.38)",
        skin: "rgba(255, 226, 175, 0.48)",
        hair: "rgba(218, 152, 74, 0.52)",
        rimStroke: "rgba(255, 243, 204, 0.88)",
        rimWidth: 1.9,
        glassesRim: "rgba(255, 248, 225, 0.92)",
        glassesGlint: "rgba(255, 255, 255, 0.88)"
      };
    }
    return {
      isSilhouette: false,
      outline: styleMode === "watercolor" ? CHARACTER_ANCHORS.inkSoft : CHARACTER_ANCHORS.ink,
      anchor,
      skinLight: anchor.skinLight,
      skin: anchor.skin,
      skinShadow: anchor.skinShadow,
      hairLight: anchor.hairLight,
      hairBase: anchor.hairBase,
      hairMid: anchor.hairMid || anchor.hairBase,
      hairDark: anchor.hairDark,
      hairHighlight: anchor.hairHighlight,
      top: outfit.top,
      topDark: outfit.topDark || outfit.top,
      outer: outfit.outer || null,
      outerLight: outfit.outerLight || outfit.outer || null,
      outerDark: outfit.outerDark || outfit.outer || null,
      collar: outfit.collar || null,
      collarLight: outfit.collarLight || outfit.collar || null,
      ribColor: outfit.ribColor || outfit.outerDark || null,
      cloudPatch: outfit.cloudPatch || null,
      bottom: outfit.bottom,
      bottomLight: outfit.bottomLight || outfit.bottom,
      bottomDark: outfit.bottomDark || outfit.bottom,
      pleatColor: outfit.pleatColor || outfit.bottomDark || outfit.bottom,
      heelTab: outfit.heelTab || null,
      socks: Boolean(outfit.socks),
      scarf: outfit.scarf || null,
      trim: outfit.trim || null,
      shoes: outfit.shoes,
      glassesRim: CHARACTER_ANCHORS.shiwu.glassesRim,
      glassesGlint: CHARACTER_ANCHORS.shiwu.glassesGlint
    };
  }
  function drawLatiaoBackHair(ctx, p, pal) {
    const { head, hairWave, headTurn, dir } = p;
    const r = p.metrics.headR;
    const absTurn = Math.abs(headTurn);
    const [w0, w1, w2, w3] = hairWave;
    const stroke = pal.isSilhouette ? pal.rimStroke : pal.outline;
    const lw = pal.isSilhouette ? pal.rimWidth : 1.75;
    ctx.save();
    ctx.translate(head.x, head.y);
    const backFill = pal.isSilhouette ? pal.hair : makeGrad(ctx, 0, -r * 0.8, 0, r * 3.1, pal.hairMid, pal.hairDark);
    const curlFill = pal.isSilhouette ? pal.hair : makeGrad(ctx, -r, -r * 0.6, r, r * 2.8, pal.hairLight, pal.hairBase, pal.hairDark);
    if (absTurn > 0.72) {
      const backDir = -dir;
      ctx.beginPath();
      ctx.moveTo(backDir * r * 0.15, -r * 1.18);
      ctx.bezierCurveTo(
        backDir * r * 1.18,
        -r * 1.05,
        backDir * r * 1.56 + w1 * 0.45,
        r * 0.55,
        backDir * r * 1.48 + w2 * 0.75,
        r * 2.55
      );
      ctx.quadraticCurveTo(backDir * r * 0.85 + w3 * 0.75, r * 3.12, backDir * r * 0.28 + w2 * 0.55, r * 2.72);
      ctx.bezierCurveTo(backDir * r * 0.15 + w1 * 0.3, r * 1.65, -dir * r * 0.08, r * 0.65, backDir * r * 0.15, -r * 1.18);
      ctx.closePath();
      ctx.fillStyle = backFill;
      ctx.fill();
      ctx.strokeStyle = stroke;
      ctx.lineWidth = lw;
      ctx.stroke();
      ctx.restore();
      return;
    }
    ctx.beginPath();
    ctx.moveTo(-r * 1.04, -r * 0.45);
    ctx.bezierCurveTo(
      -r * 1.44 + w0 * 0.25,
      r * 0.45,
      -r * 1.56 + w1 * 0.55,
      r * 1.65,
      -r * 1.28 + w2 * 0.85,
      r * 2.68
    );
    ctx.quadraticCurveTo(-r * 0.72 + w3 * 0.85, r * 3.18, -r * 0.08 + w3 * 0.75, r * 2.86);
    ctx.quadraticCurveTo(r * 0.62 + w3 * 0.85, r * 3.22, r * 1.24 + w2 * 0.85, r * 2.7);
    ctx.bezierCurveTo(
      r * 1.54 + w1 * 0.55,
      r * 1.65,
      r * 1.42 + w0 * 0.25,
      r * 0.42,
      r * 1.02,
      -r * 0.45
    );
    ctx.bezierCurveTo(r * 0.62, -r * 1.28, -r * 0.62, -r * 1.28, -r * 1.04, -r * 0.45);
    ctx.closePath();
    ctx.fillStyle = backFill;
    ctx.fill();
    ctx.strokeStyle = stroke;
    ctx.lineWidth = lw;
    ctx.stroke();
    if (!pal.isSilhouette) {
      for (const sgn of [-1, 1]) {
        ctx.beginPath();
        ctx.moveTo(sgn * r * 1.26 + w1 * 0.45, r * 1.62);
        ctx.bezierCurveTo(
          sgn * r * 1.62 + w2 * 0.7,
          r * 1.98,
          sgn * r * 1.58 + w2 * 0.85,
          r * 2.52,
          sgn * r * 1.18 + w3 * 0.8,
          r * 2.78
        );
        ctx.quadraticCurveTo(sgn * r * 1.32 + w2 * 0.65, r * 2.38, sgn * r * 1.06 + w1 * 0.4, r * 2.02);
        ctx.closePath();
        ctx.fillStyle = curlFill;
        ctx.fill();
        ctx.strokeStyle = stroke;
        ctx.lineWidth = lw * 0.9;
        ctx.stroke();
      }
    }
    ctx.restore();
  }
  function drawShiwuBackHair(ctx, p, pal, backHair = "short") {
    const { head, headTilt, isFront, dir } = p;
    const r = p.metrics.headR;
    const isShort = backHair === "short";
    ctx.save();
    ctx.translate(head.x, head.y);
    ctx.rotate(headTilt * 0.55);
    ctx.beginPath();
    if (isShort) {
      if (isFront) {
        ctx.moveTo(-r * 0.98, -r * 0.34);
        ctx.bezierCurveTo(-r * 1.02, -r * 0.04, -r * 0.96, r * 0.14, -r * 0.78, r * 0.24);
        ctx.quadraticCurveTo(0, r * 0.32, r * 0.78, r * 0.24);
        ctx.bezierCurveTo(r * 0.96, r * 0.14, r * 1.02, -r * 0.04, r * 0.98, -r * 0.34);
        ctx.quadraticCurveTo(0, -r * 1.4, -r * 0.98, -r * 0.34);
      } else {
        ctx.scale(dir, 1);
        ctx.moveTo(-r * 0.96, -r * 0.36);
        ctx.bezierCurveTo(-r * 1.01, -r * 0.08, -r * 0.94, r * 0.12, -r * 0.74, r * 0.24);
        ctx.quadraticCurveTo(-r * 0.18, r * 0.3, r * 0.74, r * 0.22);
        ctx.bezierCurveTo(r * 0.94, r * 0.1, r * 0.99, -r * 0.1, r * 0.96, -r * 0.36);
        ctx.quadraticCurveTo(0, -r * 1.4, -r * 0.96, -r * 0.36);
      }
    } else {
      if (isFront) {
        ctx.moveTo(-r * 1.06, -r * 0.32);
        ctx.bezierCurveTo(-r * 1.16, r * 0.18, -r * 1.12, r * 0.68, -r * 0.92, r * 0.94);
        ctx.lineTo(-r * 0.86, r * 0.76);
        ctx.lineTo(-r * 0.64, r * 1.02);
        ctx.quadraticCurveTo(0, r * 1.06, r * 0.64, r * 1.02);
        ctx.lineTo(r * 0.86, r * 0.76);
        ctx.lineTo(r * 0.92, r * 0.94);
        ctx.bezierCurveTo(r * 1.12, r * 0.68, r * 1.16, r * 0.18, r * 1.06, -r * 0.32);
        ctx.quadraticCurveTo(0, -r * 1.48, -r * 1.06, -r * 0.32);
      } else {
        ctx.scale(dir, 1);
        ctx.moveTo(-r * 1.08, -r * 0.34);
        ctx.bezierCurveTo(-r * 1.24, r * 0.2, -r * 1.2, r * 0.72, -r * 0.96, r * 1);
        ctx.lineTo(-r * 0.86, r * 0.8);
        ctx.lineTo(-r * 0.56, r * 1.05);
        ctx.quadraticCurveTo(-r * 0.08, r * 0.98, r * 0.54, r * 0.66);
        ctx.lineTo(r * 0.78, r * 0.44);
        ctx.bezierCurveTo(r * 1.02, r * 0.24, r * 1.08, -r * 0.12, r * 0.98, -r * 0.34);
        ctx.quadraticCurveTo(-r * 0.04, -r * 1.48, -r * 1.08, -r * 0.34);
      }
    }
    ctx.closePath();
    ctx.fillStyle = pal.isSilhouette ? pal.hair : CHARACTER_ANCHORS.shiwu.hairBack;
    ctx.fill();
    ctx.strokeStyle = pal.isSilhouette ? pal.rimStroke : pal.outline;
    ctx.lineWidth = pal.isSilhouette ? pal.rimWidth * 0.85 : 1.7;
    ctx.stroke();
    ctx.restore();
  }
  function drawLatiaoFrontHair(ctx, p, pal) {
    const { head, headTurn, headTilt, hairWave, dir } = p;
    const r = p.metrics.headR;
    const shift = headTurn * r * 0.38;
    const absTurn = Math.abs(headTurn);
    const w1 = hairWave[1] * 0.32;
    const stroke = pal.isSilhouette ? pal.rimStroke : pal.outline;
    const lw = pal.isSilhouette ? pal.rimWidth * 0.85 : 1.7;
    ctx.save();
    ctx.translate(head.x, head.y);
    ctx.rotate(headTilt * 0.55);
    const mainFill = pal.isSilhouette ? pal.hair : makeGrad(ctx, -r, -r * 1.3, r, r * 1.5, pal.hairLight, pal.hairBase, pal.hairDark);
    if (absTurn > 0.72) {
      ctx.beginPath();
      ctx.moveTo(-dir * r * 0.95, r * 0.4);
      ctx.bezierCurveTo(-dir * r * 1.12, -r * 0.62, -dir * r * 0.65, -r * 1.24, dir * r * 0.15, -r * 1.22);
      ctx.bezierCurveTo(dir * r * 0.78, -r * 1.18, dir * r * 0.98, -r * 0.65, dir * r * 0.96, -r * 0.16);
      ctx.quadraticCurveTo(dir * r * 0.58, -r * 0.45, dir * r * 0.25, -r * 0.32);
      ctx.quadraticCurveTo(dir * r * 0.05, r * 0.45, -dir * r * 0.25 + w1 * 0.35, r * 1.72);
      ctx.quadraticCurveTo(-dir * r * 0.78 + w1 * 0.3, r * 1.35, -dir * r * 0.95, r * 0.4);
      ctx.closePath();
      ctx.fillStyle = mainFill;
      ctx.fill();
      if (!pal.isSilhouette) {
        ctx.strokeStyle = stroke;
        ctx.lineWidth = lw;
        ctx.stroke();
        ctx.save();
        ctx.clip();
        ctx.scale(dir * r, r);
        ctx.lineWidth = 0.039;
        ctx.strokeStyle = "rgba(255,212,152,.47)";
        ctx.beginPath();
        ctx.moveTo(0.5, -1.16);
        ctx.bezierCurveTo(-0.46, -1, -0.75, 0.45, -0.31, 1.3);
        ctx.moveTo(0.69, -1.15);
        ctx.quadraticCurveTo(0.66, -0.75, 0.92, -0.37);
        ctx.stroke();
        ctx.restore();
      } else if (pal.rimStroke) {
        ctx.strokeStyle = pal.rimStroke;
        ctx.lineWidth = pal.rimWidth * 0.85;
        ctx.beginPath();
        ctx.moveTo(-dir * r * 0.95, r * 0.4);
        ctx.bezierCurveTo(-dir * r * 1.12, -r * 0.62, -dir * r * 0.65, -r * 1.24, dir * r * 0.15, -r * 1.22);
        ctx.bezierCurveTo(dir * r * 0.78, -r * 1.18, dir * r * 0.98, -r * 0.65, dir * r * 0.96, -r * 0.16);
        ctx.stroke();
      }
      ctx.restore();
      return;
    }
    ctx.beginPath();
    ctx.moveTo(0, -r * 1.28);
    ctx.bezierCurveTo(-r * 0.9, -r * 1.28, -r * 1.34, -r * 0.65, -r * 1.32, r * 0.14);
    ctx.bezierCurveTo(-r * 1.3, r * 0.88, -r * 1.12 + w1 * 0.3, r * 1.48, -r * 0.92 + w1 * 0.45, r * 1.94);
    ctx.bezierCurveTo(-r * 0.78 + w1 * 0.25, r * 1.46, -r * 0.8, r * 0.9, -r * 0.88, r * 0.32);
    ctx.bezierCurveTo(-r * 0.92, -r * 0.06, -r * 0.72 + shift * 0.35, -r * 0.42, -r * 0.38 + shift * 0.45, -r * 0.56);
    ctx.quadraticCurveTo(shift * 0.48, -r * 0.24, r * 0.38 + shift * 0.45, -r * 0.56);
    ctx.bezierCurveTo(r * 0.72 + shift * 0.35, -r * 0.42, r * 0.92, -r * 0.06, r * 0.88, r * 0.32);
    ctx.bezierCurveTo(r * 0.8, r * 0.9, r * 0.78 + w1 * 0.25, r * 1.46, r * 0.92 + w1 * 0.45, r * 1.94);
    ctx.bezierCurveTo(r * 1.12 + w1 * 0.3, r * 1.48, r * 1.3, r * 0.88, r * 1.32, r * 0.14);
    ctx.bezierCurveTo(r * 1.34, -r * 0.65, r * 0.9, -r * 1.28, 0, -r * 1.28);
    ctx.closePath();
    ctx.fillStyle = mainFill;
    ctx.fill();
    ctx.strokeStyle = stroke;
    ctx.lineWidth = lw;
    ctx.stroke();
    if (!pal.isSilhouette) {
      const bangs = [
        [-0.56, -0.68, -0.78, -0.06, -0.44, -0.52],
        [-0.22, -0.74, -0.36, -0.1, -0.04, -0.64],
        [0.14, -0.72, 0.38, -0.1, 0.26, -0.68],
        [0.48, -0.66, 0.78, -0.06, 0.62, -0.62]
      ];
      for (const [x0, y0, tx, ty, x1, y1] of bangs) {
        ctx.beginPath();
        ctx.moveTo(x0 * r + shift * 0.45, y0 * r);
        ctx.quadraticCurveTo((x0 + tx) * 0.5 * r + shift * 0.48, (y0 + ty) * 0.52 * r, tx * r + shift * 0.5, ty * r);
        ctx.quadraticCurveTo((tx + x1) * 0.5 * r + shift * 0.48, (ty + y1) * 0.55 * r, x1 * r + shift * 0.45, y1 * r);
        ctx.closePath();
        ctx.fillStyle = mainFill;
        ctx.fill();
        ctx.strokeStyle = stroke;
        ctx.lineWidth = lw * 0.75;
        ctx.stroke();
      }
      ctx.save();
      ctx.scale(r, r);
      for (const side of [-1, 1]) {
        ctx.strokeStyle = "rgba(245,177,107,.39)";
        ctx.lineWidth = 0.036;
        ctx.beginPath();
        ctx.moveTo(0.08, -1.22);
        ctx.bezierCurveTo(side * 0.65, -1.14, side * 1.5, -0.44, side * 0.99 + w1 / r * 0.3, 1.53);
        ctx.moveTo(side * 0.58, -1.08);
        ctx.quadraticCurveTo(side * 1.17, -0.71, side * 1.12, 0.45);
        ctx.stroke();
      }
      ctx.restore();
      ctx.strokeStyle = pal.hairHighlight;
      ctx.lineWidth = 2.3;
      const hairAlpha = ctx.globalAlpha;
      ctx.globalAlpha = hairAlpha * 0.68;
      ctx.beginPath();
      ctx.moveTo(-r * 0.78, -r * 0.74);
      ctx.quadraticCurveTo(-r * 0.34, -r * 1.04, r * 0.14, -r * 0.96);
      ctx.stroke();
      ctx.lineWidth = 2.4;
      ctx.globalAlpha = hairAlpha * 0.58;
      ctx.beginPath();
      ctx.moveTo(r * 0.34, -r * 0.9);
      ctx.quadraticCurveTo(r * 0.68, -r * 0.8, r * 0.88, -r * 0.54);
      ctx.stroke();
      ctx.globalAlpha = hairAlpha;
    }
    ctx.strokeStyle = pal.isSilhouette ? pal.rimStroke : pal.hairMid;
    ctx.lineWidth = 1.8;
    ctx.beginPath();
    ctx.moveTo(-r * 0.02, -r * 1.26);
    ctx.bezierCurveTo(r * 0.06, -r * 1.48, r * 0.26, -r * 1.5, r * 0.34, -r * 1.38);
    ctx.stroke();
    ctx.restore();
  }
  function drawShiwuHairAndGlasses(ctx, p, pal, backHair = "short") {
    const { head, headTurn, headTilt, dir, isFront } = p;
    const r = p.metrics.headR;
    const shift = headTurn * r * 0.37;
    const absTurn = Math.abs(headTurn);
    const stroke = pal.isSilhouette ? pal.rimStroke : pal.outline;
    const lw = pal.isSilhouette ? pal.rimWidth * 0.85 : 1.75;
    const isShort = backHair === "short";
    ctx.save();
    ctx.translate(head.x, head.y);
    ctx.rotate(headTilt * 0.55);
    const eyeY = r * 0.06;
    const frameCol = pal.isSilhouette ? pal.glassesRim : makeGrad(ctx, 0, eyeY - 8, 0, eyeY + 8, "#464553", "#97a6b3", "#535d6a");
    ctx.lineWidth = pal.isSilhouette ? 2.1 : 1.85;
    if (absTurn > 0.72) {
      const fx = dir * r * 0.68;
      const gw = r * 0.38;
      const gh = r * 0.42;
      ctx.fillStyle = pal.isSilhouette ? "rgba(255, 240, 210, 0.14)" : "rgba(232, 244, 255, 0.3)";
      ctx.strokeStyle = frameCol;
      ctx.beginPath();
      ctx.roundRect(fx - (dir > 0 ? gw * 0.55 : gw * 0.45), eyeY - gh * 0.5, gw, gh, 4);
      ctx.fill();
      ctx.stroke();
      ctx.beginPath();
      ctx.moveTo(fx - dir * gw * 0.45, eyeY - gh * 0.14);
      ctx.lineTo(-dir * r * 0.16, eyeY - gh * 0.06);
      ctx.stroke();
      ctx.strokeStyle = pal.glassesGlint;
      ctx.lineWidth = 1.6;
      ctx.beginPath();
      ctx.moveTo(fx - gw * 0.12, eyeY + gh * 0.26);
      ctx.lineTo(fx + gw * 0.18, eyeY - gh * 0.24);
      ctx.stroke();
    } else {
      const gw = r * 0.68;
      const gh = r * 0.48;
      const leftCx = shift - r * 0.42;
      const rightCx = shift + r * 0.42;
      const leftScale = headTurn < 0 ? 0.85 : 1;
      const rightScale = headTurn > 0 ? 0.85 : 1;
      const lW = gw * leftScale;
      const rW = gw * rightScale;
      const lensGrad = pal.isSilhouette ? "rgba(255, 240, 210, 0.14)" : makeGrad(
        ctx,
        leftCx - lW * 0.5,
        eyeY - gh * 0.5,
        rightCx + rW * 0.5,
        eyeY + gh * 0.5,
        "rgba(255, 255, 255, 0.48)",
        "rgba(255, 255, 255, 0.1)",
        "rgba(220, 235, 245, 0.28)"
      );
      ctx.fillStyle = lensGrad;
      ctx.strokeStyle = frameCol;
      ctx.beginPath();
      ctx.roundRect(leftCx - lW / 2, eyeY - gh / 2, lW, gh, 5);
      ctx.fill();
      ctx.stroke();
      ctx.beginPath();
      ctx.roundRect(rightCx - rW / 2, eyeY - gh / 2, rW, gh, 5);
      ctx.fill();
      ctx.stroke();
      ctx.beginPath();
      ctx.moveTo(leftCx + lW / 2, eyeY - 2);
      ctx.quadraticCurveTo((leftCx + lW / 2 + rightCx - rW / 2) * 0.5, eyeY - 6, rightCx - rW / 2, eyeY - 2);
      ctx.moveTo(leftCx - lW / 2, eyeY - 3);
      ctx.lineTo(-r * 0.96, eyeY - 1);
      ctx.moveTo(rightCx + rW / 2, eyeY - 3);
      ctx.lineTo(r * 0.96, eyeY - 1);
      ctx.stroke();
      ctx.strokeStyle = pal.glassesGlint;
      ctx.lineWidth = 1.7;
      ctx.beginPath();
      ctx.moveTo(leftCx - lW * 0.28, eyeY + gh * 0.34);
      ctx.lineTo(leftCx - lW * 0.02, eyeY - gh * 0.32);
      ctx.moveTo(rightCx - rW * 0.28, eyeY + gh * 0.34);
      ctx.lineTo(rightCx - rW * 0.02, eyeY - gh * 0.32);
      ctx.stroke();
    }
    const hairFill = pal.isSilhouette ? pal.hair : makeGrad(ctx, -r, -r * 1.4, r, r * 0.6, pal.hairLight, pal.hairBase, pal.hairDark);
    const trimLeft = isShort && !isFront && dir > 0;
    const trimRight = isShort && !isFront && dir < 0;
    const leftEdgeX = trimLeft ? -r * 0.96 : -r * 1.06;
    const leftEdgeY = trimLeft ? -r * 0.14 : -r * 0.02;
    const leftCrownX = trimLeft ? -r * 1.06 : -r * 1.18;
    const rightEdgeX = trimRight ? r * 0.96 : r * 1.06;
    const rightEdgeY = trimRight ? -r * 0.14 : -r * 0.02;
    const rightCrownX = trimRight ? r * 1.06 : r * 1.2;
    ctx.beginPath();
    ctx.moveTo(leftEdgeX, leftEdgeY);
    ctx.bezierCurveTo(leftCrownX, -r * 0.64, -r * 0.94, -r * 1.24, -r * 0.5, -r * 1.42);
    ctx.bezierCurveTo(-r * 0.28, -r * 1.56, -r * 0.06, -r * 1.58, r * 0.08, -r * 1.52);
    ctx.bezierCurveTo(r * 0.28, -r * 1.62, r * 0.62, -r * 1.5, r * 0.8, -r * 1.32);
    ctx.bezierCurveTo(r * 1.08, -r * 1.04, rightCrownX, -r * 0.52, rightEdgeX, rightEdgeY);
    ctx.quadraticCurveTo(rightEdgeX * 0.88, -r * 0.44, r * 0.68 + shift * 0.3, -r * 0.68);
    ctx.quadraticCurveTo(r * 0.56 + shift * 0.35, -r * 0.45, r * 0.36 + shift * 0.4, -r * 0.32);
    ctx.quadraticCurveTo(r * 0.3 + shift * 0.38, -r * 0.58, r * 0.1 + shift * 0.4, -r * 0.75);
    ctx.quadraticCurveTo(-r * 0.04 + shift * 0.4, -r * 0.52, -r * 0.28 + shift * 0.4, -r * 0.32);
    ctx.quadraticCurveTo(-r * 0.32 + shift * 0.36, -r * 0.56, -r * 0.52 + shift * 0.3, -r * 0.72);
    ctx.quadraticCurveTo(leftEdgeX * 0.78 + shift * 0.2, -r * 0.48, leftEdgeX, leftEdgeY);
    ctx.closePath();
    ctx.fillStyle = hairFill;
    ctx.fill();
    ctx.strokeStyle = stroke;
    ctx.lineWidth = lw;
    ctx.stroke();
    if (!pal.isSilhouette) {
      ctx.save();
      ctx.scale(r, r);
      ctx.strokeStyle = "rgba(206,151,113,.42)";
      ctx.lineWidth = 0.032;
      ctx.beginPath();
      ctx.moveTo(-0.97, -0.46);
      ctx.quadraticCurveTo(-0.89, -1.21, 0.06, -1.36);
      ctx.moveTo(0.86, -0.59);
      ctx.quadraticCurveTo(0.65, -1.08, 0.25, -1.31);
      ctx.moveTo(0.38, -1.36);
      ctx.quadraticCurveTo(0.95, -1.1, 0.96, -0.67);
      ctx.stroke();
      ctx.restore();
      ctx.strokeStyle = pal.hairHighlight;
      ctx.lineWidth = 1.8;
      const hairAlpha = ctx.globalAlpha;
      ctx.globalAlpha = hairAlpha * 0.65;
      ctx.beginPath();
      ctx.moveTo(-r * 0.64, -r * 1.02);
      ctx.quadraticCurveTo(-r * 0.22, -r * 1.24, r * 0.16, -r * 1.08);
      ctx.stroke();
      ctx.lineWidth = 2.3;
      ctx.globalAlpha = hairAlpha * 0.55;
      ctx.beginPath();
      ctx.moveTo(r * 0.34, -r * 1.04);
      ctx.quadraticCurveTo(r * 0.64, -r * 0.96, r * 0.82, -r * 0.74);
      ctx.stroke();
      ctx.globalAlpha = hairAlpha;
    }
    ctx.restore();
  }
  function drawNeck(ctx, p, pal) {
    const { who, head } = p;
    const r = p.metrics.headR;
    const anchor = CHARACTER_ANCHORS[who];
    const stroke = pal.isSilhouette ? pal.rimStroke : pal.outline;
    const lw = pal.isSilhouette ? pal.rimWidth : 1.7;
    const neckW = who === "latiao" ? 13.5 : 19;
    const neckTopY = head.y + r * 0.65;
    const neckBotY = p.shoulder.y + 18;
    ctx.save();
    ctx.beginPath();
    ctx.moveTo(head.x - neckW * 0.45, neckTopY);
    ctx.lineTo(head.x + neckW * 0.45, neckTopY);
    ctx.lineTo(p.shoulder.x + neckW * 0.55, neckBotY);
    ctx.lineTo(p.shoulder.x - neckW * 0.55, neckBotY);
    ctx.closePath();
    ctx.fillStyle = pal.isSilhouette ? pal.skin : makeGrad(ctx, head.x - neckW, neckTopY, head.x + neckW, neckBotY, pal.skinLight, pal.skin, pal.skinShadow);
    ctx.fill();
    if (!pal.isSilhouette) {
      ctx.save();
      ctx.clip();
      ctx.fillStyle = anchor.neckShadow;
      ctx.globalAlpha *= 0.48;
      ctx.beginPath();
      ctx.ellipse(head.x, head.y + r * 1.07, neckW * 0.54, 6.2, 0, 0, TAU);
      ctx.fill();
      ctx.restore();
    }
    ctx.beginPath();
    ctx.moveTo(head.x - neckW * 0.45, neckTopY);
    ctx.lineTo(p.shoulder.x - neckW * 0.55, neckBotY);
    ctx.moveTo(head.x + neckW * 0.45, neckTopY);
    ctx.lineTo(p.shoulder.x + neckW * 0.55, neckBotY);
    ctx.strokeStyle = stroke;
    ctx.lineWidth = lw * 0.95;
    ctx.stroke();
    ctx.restore();
  }
  function drawHeadAndFace(ctx, p, pal) {
    const { who, head, headTurn, headTilt, dir, eyeBlink, isUpbeat, isLaugh, action } = p;
    const r = p.metrics.headR;
    const anchor = CHARACTER_ANCHORS[who];
    const stroke = pal.isSilhouette ? pal.rimStroke : pal.outline;
    const lw = pal.isSilhouette ? pal.rimWidth : 1.7;
    ctx.save();
    ctx.translate(head.x, head.y);
    ctx.rotate(headTilt * 0.55);
    const absTurn = Math.abs(headTurn);
    const skinFill = pal.isSilhouette ? pal.skin : makeGrad(ctx, -r, -r, r, r * 1.1, pal.skinLight, pal.skin, pal.skinShadow);
    if (absTurn <= 0.72) {
      for (const sgn of [-1, 1]) {
        ctx.beginPath();
        ctx.ellipse(sgn * r * 0.96, r * 0.12, r * 0.16, r * 0.22, sgn * 0.15, 0, TAU);
        ctx.fillStyle = skinFill;
        ctx.fill();
        ctx.strokeStyle = stroke;
        ctx.lineWidth = lw * 0.92;
        ctx.stroke();
      }
    }
    ctx.beginPath();
    if (absTurn > 0.72) {
      ctx.ellipse(0, 0, r * 0.88, r * 1.04, 0, 0, TAU);
      ctx.moveTo(dir * r * 0.78, -r * 0.08);
      ctx.quadraticCurveTo(dir * r * 1.06, r * 0.14, dir * r * 0.84, r * 0.26);
    } else {
      const fw = who === "latiao" ? r * 0.94 : r * 0.96;
      ctx.moveTo(-fw, -r * 0.24);
      ctx.bezierCurveTo(-fw, -r * 1.18, fw, -r * 1.18, fw, -r * 0.24);
      ctx.bezierCurveTo(fw, r * 0.52, fw * 0.62, r * 1.04, 0, r * 1.12);
      ctx.bezierCurveTo(-fw * 0.62, r * 1.04, -fw, r * 0.52, -fw, -r * 0.24);
      ctx.closePath();
    }
    ctx.fillStyle = skinFill;
    ctx.fill();
    ctx.strokeStyle = stroke;
    ctx.lineWidth = lw;
    ctx.stroke();
    if (!pal.isSilhouette) {
      const shift = headTurn * r * 0.37;
      const eyeY = r * 0.08;
      if (absTurn > 0.72) {
        const ex = dir * r * 0.48;
        ctx.strokeStyle = anchor.lash || anchor.brow;
        ctx.lineWidth = 2;
        ctx.beginPath();
        ctx.moveTo(ex - dir * 5, eyeY - 1);
        ctx.quadraticCurveTo(ex + dir * 2, eyeY + 3, ex + dir * 8, eyeY);
        ctx.stroke();
        ctx.strokeStyle = anchor.lipGentle || anchor.lip;
        ctx.lineWidth = 1.7;
        ctx.beginPath();
        ctx.moveTo(dir * r * 0.68, r * 0.52);
        ctx.quadraticCurveTo(dir * r * 0.52, r * 0.58, dir * r * 0.42, r * 0.49);
        ctx.stroke();
      } else {
        const blushY = r * 0.44;
        const blushAlpha = who === "latiao" ? 0.54 : 0.32;
        for (const sgn of [-1, 1]) {
          const bx = shift * 0.55 + sgn * r * 0.53;
          const br = who === "latiao" ? r * 0.3 : r * 0.25;
          const bg = ctx.createRadialGradient(bx, blushY, 1, bx, blushY, br);
          bg.addColorStop(0, who === "latiao" ? `rgba(246, 158, 158, ${blushAlpha})` : `rgba(242, 164, 150, ${blushAlpha})`);
          bg.addColorStop(1, "rgba(246, 158, 158, 0)");
          ctx.fillStyle = bg;
          ctx.beginPath();
          ctx.ellipse(bx, blushY, br * 1.18, br * 0.72, 0, 0, TAU);
          ctx.fill();
        }
        const eyeSpread = who === "latiao" ? r * 0.44 : r * 0.42;
        for (const sgn of [-1, 1]) {
          const ex = shift + sgn * eyeSpread;
          ctx.strokeStyle = anchor.brow;
          ctx.lineWidth = who === "latiao" ? 1.8 : 2.5;
          ctx.beginPath();
          ctx.moveTo(ex - r * 0.2, eyeY - r * 0.36);
          ctx.quadraticCurveTo(ex, eyeY - r * 0.45, ex + r * 0.2, eyeY - r * 0.35);
          ctx.stroke();
          if (eyeBlink < 0.25) {
            ctx.strokeStyle = anchor.lash || anchor.brow;
            ctx.lineWidth = 2.2;
            ctx.beginPath();
            ctx.moveTo(ex - r * 0.2, eyeY + 1);
            ctx.quadraticCurveTo(ex, eyeY + r * 0.12, ex + r * 0.2, eyeY + 1);
            ctx.stroke();
          } else if (isLaugh) {
            ctx.strokeStyle = anchor.lash || anchor.brow;
            ctx.lineWidth = 2.4;
            ctx.beginPath();
            ctx.moveTo(ex - r * 0.2, eyeY + r * 0.04);
            ctx.quadraticCurveTo(ex, eyeY - r * 0.16, ex + r * 0.2, eyeY + r * 0.04);
            ctx.stroke();
          } else {
            const rx = r * (who === "latiao" ? 0.22 : 0.175) * (1 - Math.max(0, sgn * headTurn) * 0.22);
            const ry = r * (who === "latiao" ? 0.22 : 0.17) * Math.max(0.18, eyeBlink);
            ctx.fillStyle = "#FFFFFF";
            ctx.beginPath();
            ctx.ellipse(ex, eyeY, rx, ry, 0, 0, TAU);
            ctx.fill();
            const ix = ex - sgn * r * 0.015 + p.gazeX;
            const iy = eyeY + r * 0.015 + p.gazeY;
            const irx = rx * 0.78;
            const iry = ry * 0.84;
            ctx.fillStyle = makeGrad(ctx, ix, iy - iry, ix, iy + iry, anchor.irisTop, anchor.irisMid, anchor.irisBot);
            ctx.beginPath();
            ctx.ellipse(ix, iy, irx, iry, 0, 0, TAU);
            ctx.fill();
            ctx.strokeStyle = anchor.irisTop;
            ctx.lineWidth = 1;
            ctx.stroke();
            ctx.fillStyle = who === "latiao" ? "#2E1609" : "#1B0E08";
            ctx.beginPath();
            ctx.ellipse(ix, iy, irx * 0.52, iry * 0.67, 0, 0, TAU);
            ctx.fill();
            ctx.fillStyle = "#FFFFFF";
            ctx.beginPath();
            ctx.arc(ix - irx * 0.36, iy - iry * 0.38, irx * 0.35, 0, TAU);
            ctx.fill();
            ctx.beginPath();
            ctx.arc(ix + irx * 0.38, iy + iry * 0.34, irx * 0.18, 0, TAU);
            ctx.fill();
            ctx.strokeStyle = anchor.lash || anchor.brow;
            ctx.lineWidth = who === "latiao" ? 2.6 : 2.2;
            ctx.beginPath();
            ctx.moveTo(ex - rx * 1.12, eyeY - ry * 0.28);
            ctx.bezierCurveTo(ex - rx * 0.5, eyeY - ry * 1.16, ex + rx * 0.5, eyeY - ry * 1.16, ex + rx * 1.12, eyeY - ry * 0.28);
            ctx.stroke();
            if (who === "latiao") {
              ctx.lineWidth = 1.65;
              ctx.beginPath();
              ctx.moveTo(ex + sgn * rx * 1.05, eyeY - ry * 0.36);
              ctx.lineTo(ex + sgn * rx * 1.38, eyeY - ry * 0.56);
              ctx.stroke();
            }
          }
        }
        ctx.strokeStyle = anchor.noseStroke;
        ctx.lineWidth = 1.35;
        ctx.beginPath();
        if (who === "latiao") {
          ctx.moveTo(shift, r * 0.3);
          ctx.quadraticCurveTo(shift + 2.2, r * 0.38, shift - 1.2, r * 0.42);
        } else {
          ctx.moveTo(shift, r * 0.18);
          ctx.lineTo(shift, r * 0.38);
          ctx.quadraticCurveTo(shift + 2, r * 0.44, shift - 2, r * 0.46);
        }
        ctx.stroke();
        const mouthY = r * 0.62;
        if (who === "latiao" && isUpbeat && action !== "walk_phone" || who === "shiwu" && isLaugh) {
          const mw = r * 0.22;
          const mh = r * 0.28;
          ctx.beginPath();
          ctx.moveTo(shift - mw, mouthY);
          ctx.quadraticCurveTo(shift, mouthY + 3, shift + mw, mouthY);
          ctx.bezierCurveTo(shift + mw * 0.92, mouthY + mh, shift + mw * 0.35, mouthY + mh * 1.12, shift, mouthY + mh * 1.12);
          ctx.bezierCurveTo(shift - mw * 0.35, mouthY + mh * 1.12, shift - mw * 0.92, mouthY + mh, shift - mw, mouthY);
          ctx.closePath();
          ctx.fillStyle = who === "latiao" ? anchor.lip : anchor.lipLaugh;
          ctx.fill();
          ctx.strokeStyle = stroke;
          ctx.lineWidth = 1.4;
          ctx.stroke();
          ctx.fillStyle = "#FFFFFF";
          ctx.beginPath();
          ctx.moveTo(shift - mw * 0.82, mouthY + 1);
          ctx.quadraticCurveTo(shift, mouthY + 3.5, shift + mw * 0.82, mouthY + 1);
          ctx.lineTo(shift + mw * 0.72, mouthY + 5);
          ctx.quadraticCurveTo(shift, mouthY + 6.5, shift - mw * 0.72, mouthY + 5);
          ctx.closePath();
          ctx.fill();
          if (who === "latiao") {
            ctx.fillStyle = anchor.tongue;
            ctx.beginPath();
            ctx.ellipse(shift, mouthY + mh * 0.86, mw * 0.46, mh * 0.24, 0, 0, TAU);
            ctx.fill();
          }
        } else {
          ctx.strokeStyle = who === "latiao" ? anchor.lipGentle : anchor.lip;
          ctx.lineWidth = 1.8;
          ctx.beginPath();
          ctx.moveTo(shift - r * 0.22, mouthY + 2);
          ctx.quadraticCurveTo(shift, mouthY + r * 0.16, shift + r * 0.22, mouthY + 2);
          ctx.stroke();
        }
      }
    }
    ctx.restore();
  }
  function drawSculptedFootwear(ctx, leg, who, outfit, pal, dir) {
    const stroke = pal.isSilhouette ? pal.rimStroke : pal.outline;
    const lw = pal.isSilhouette ? pal.rimWidth * 0.85 : 1.7;
    const isBareLeg = outfit.garment === "svg_cardigan_skirt" || outfit.garment === "summer_pleated_skirt" || outfit.garment === "summer_dress";
    if (!pal.isSilhouette && pal.socks && isBareLeg) {
      const sx0 = leg.mx + (leg.ex - leg.mx) * 0.62;
      const sy0 = leg.my + (leg.ey - leg.my) * 0.62;
      drawCapsuleLimb(ctx, sx0, sy0, leg.ex, leg.ey - 2, 14.5, 13.5, "#FAF8F5", stroke, lw * 0.9);
      ctx.strokeStyle = "#E0D8CE";
      ctx.lineWidth = 1;
      ctx.beginPath();
      ctx.moveTo(sx0 - 3, sy0 + 4);
      ctx.lineTo(leg.ex - 3, leg.ey - 4);
      ctx.moveTo(sx0 + 3, sy0 + 4);
      ctx.lineTo(leg.ex + 3, leg.ey - 4);
      ctx.stroke();
    }
    ctx.save();
    ctx.translate(leg.ex, leg.ey + 4);
    const footDir = dir === 0 ? 1 : dir;
    const shoeLen = who === "shiwu" ? 28 : 24;
    const shoeH = who === "shiwu" ? 14 : 13;
    const shoeFill = pal.isSilhouette ? pal.fillBody : makeGrad(ctx, 0, -shoeH, 0, 4, outfit.garment === "winter_coat" ? "#82604b" : "#fff", pal.shoes, outfit.garment === "winter_coat" ? "#38262a" : "#e5dcd0");
    ctx.beginPath();
    ctx.moveTo(-footDir * shoeLen * 0.36, -shoeH * 0.88);
    ctx.lineTo(footDir * shoeLen * 0.24, -shoeH * 0.84);
    ctx.bezierCurveTo(footDir * shoeLen * 0.72, -shoeH * 0.56, footDir * shoeLen * 0.88, -shoeH * 0.14, footDir * shoeLen * 0.82, 2);
    ctx.bezierCurveTo(footDir * shoeLen * 0.5, 6, -footDir * shoeLen * 0.26, 6, -footDir * shoeLen * 0.4, 2);
    ctx.bezierCurveTo(-footDir * shoeLen * 0.48, -shoeH * 0.25, -footDir * shoeLen * 0.44, -shoeH * 0.65, -footDir * shoeLen * 0.36, -shoeH * 0.88);
    ctx.closePath();
    ctx.fillStyle = shoeFill;
    ctx.fill();
    ctx.strokeStyle = stroke;
    ctx.lineWidth = lw;
    ctx.stroke();
    if (!pal.isSilhouette) {
      if (pal.heelTab) {
        ctx.fillStyle = pal.heelTab;
        ctx.beginPath();
        ctx.roundRect(-footDir * shoeLen * 0.42 - (footDir < 0 ? 8 : 0), -shoeH * 0.82, 8, shoeH * 0.62, 3);
        ctx.fill();
      }
      ctx.strokeStyle = outfit.garment === "winter_coat" ? "#352123" : "#DDD5CB";
      ctx.lineWidth = 2.8;
      ctx.beginPath();
      ctx.moveTo(-footDir * shoeLen * 0.36, 1.5);
      ctx.quadraticCurveTo(footDir * shoeLen * 0.22, 4.5, footDir * shoeLen * 0.78, 1.5);
      ctx.stroke();
      ctx.strokeStyle = "#8C7466";
      ctx.lineWidth = 1.25;
      ctx.beginPath();
      ctx.moveTo(footDir * 2, -shoeH * 0.58);
      ctx.lineTo(footDir * 9, -shoeH * 0.42);
      ctx.moveTo(footDir * 5, -shoeH * 0.32);
      ctx.lineTo(footDir * 12, -shoeH * 0.18);
      ctx.stroke();
    }
    ctx.restore();
  }
  function drawWavingHand(ctx, arm, pal, dir) {
    const ang = Math.atan2(arm.ey - arm.my, arm.ex - arm.mx);
    const stroke = pal.isSilhouette ? pal.rimStroke : pal.outline;
    ctx.save();
    ctx.translate(arm.ex, arm.ey);
    ctx.rotate(ang + Math.PI * 0.5);
    ctx.scale(dir >= 0 ? 1 : -1, 1);
    const fill = pal.isSilhouette ? pal.skin : makeGrad(ctx, -10, -24, 10, 4, pal.skinLight, pal.skin, pal.skinShadow);
    ctx.fillStyle = fill;
    ctx.strokeStyle = stroke;
    ctx.lineWidth = pal.isSilhouette ? pal.rimWidth * 0.75 : 1.5;
    ctx.beginPath();
    ctx.ellipse(0, -6, 6.5, 7.5, 0, 0, TAU);
    ctx.fill();
    ctx.stroke();
    const fingers = [
      [-6.5, -8, -11.5, -14],
      [-4.2, -12, -6.5, -22],
      [-0.5, -13, -0.5, -24.5],
      [3.2, -12, 5.2, -22.5],
      [6, -9, 9.5, -16.5]
    ];
    for (const [x0, y0, x1, y1] of fingers) {
      drawCapsuleLimb(ctx, x0, y0, x1, y1, 3.2, 2.5, fill, stroke, pal.isSilhouette ? 1 : 1.25);
    }
    ctx.restore();
  }
  function drawTorsoAndGarments(ctx, p, outfit, pal) {
    const { who, shoulder, hip, leftLeg, rightLeg, leftArm, rightArm, hemSway, isFront, dir, action } = p;
    const m = p.metrics;
    const gType = outfit.garment || "svg_overshirt";
    const stroke = pal.isSilhouette ? pal.rimStroke : pal.outline;
    const lw = pal.isSilhouette ? pal.rimWidth : 1.75;
    const isBareLegSkirt = gType === "svg_cardigan_skirt" || gType === "summer_pleated_skirt" || gType === "summer_dress";
    const isLongCoat = gType === "spring_trench" || gType === "winter_coat" || gType === "academy_cloak";
    const isShortSleeve = gType === "summer_pleated_skirt" || gType === "summer_dress" || gType === "short_overshirt";
    const drawSingleLeg = (leg, footDir) => {
      const thighW = who === "latiao" ? isBareLegSkirt ? 18 : 19 : 29;
      const kneeW = who === "latiao" ? isBareLegSkirt ? 14.5 : 16 : 25;
      const ankleW = who === "latiao" ? isBareLegSkirt ? 12 : 14 : 22;
      const legFill = pal.isSilhouette ? pal.fillBody : isBareLegSkirt ? makeGrad(ctx, leg.ox - 10, leg.oy, leg.ox + 10, leg.ey, "#FCE0CD", "#FFECE0", "#F2C4A9") : makeGrad(ctx, leg.ox - 14, leg.oy, leg.ox + 14, leg.ey, pal.bottomLight, pal.bottom, pal.bottomDark);
      drawSeamlessLimb(ctx, leg.ox, leg.oy, leg.mx, leg.my, leg.ex, leg.ey, thighW, kneeW, ankleW, legFill, stroke, lw);
      if (!pal.isSilhouette) {
        if (isBareLegSkirt) {
          ctx.strokeStyle = CHARACTER_ANCHORS.latiao.kneeStroke;
          ctx.lineWidth = 1.3;
          ctx.beginPath();
          ctx.moveTo(leg.mx - 4, leg.my);
          ctx.quadraticCurveTo(leg.mx, leg.my + 3, leg.mx + 4, leg.my - 0.5);
          ctx.stroke();
        } else if (who === "shiwu") {
          ctx.strokeStyle = "rgba(122, 98, 73, 0.48)";
          ctx.lineWidth = 1.3;
          ctx.beginPath();
          ctx.moveTo(leg.mx - 8, leg.my + 1);
          ctx.quadraticCurveTo(leg.mx, leg.my + 4.5, leg.mx + 8, leg.my);
          ctx.moveTo(leg.ex - 7, leg.ey - 10);
          ctx.quadraticCurveTo(leg.ex, leg.ey - 7, leg.ex + 7, leg.ey - 10);
          ctx.stroke();
        }
      }
      drawSculptedFootwear(ctx, leg, who, outfit, pal, footDir);
    };
    const backLeg = dir >= 0 ? leftLeg : rightLeg;
    const frontLeg = dir >= 0 ? rightLeg : leftLeg;
    const backArm = dir >= 0 ? leftArm : rightArm;
    const frontArm = dir >= 0 ? rightArm : leftArm;
    drawSingleLeg(backLeg, isFront ? -1 : dir);
    drawSingleLeg(frontLeg, isFront ? 1 : dir);
    const sleeveFill = (arm) => {
      if (pal.isSilhouette) return pal.fillSecondary;
      const base = pal.outer || pal.top;
      const light = pal.outerLight || base;
      const dark = pal.outerDark || pal.topDark || base;
      return makeGrad(ctx, arm.ox - 10, arm.oy, arm.ex + 10, arm.ey, light, base, dark);
    };
    const skinFillArm = (arm) => pal.isSilhouette ? pal.skin : makeGrad(ctx, arm.mx, arm.my, arm.ex, arm.ey, pal.skinLight, pal.skin, pal.skinShadow);
    const drawSingleArm = (arm, isWavingArm = false) => {
      const uW = who === "latiao" ? 15.5 : 21;
      const eW = who === "latiao" ? 13.5 : 18.5;
      const wW = who === "latiao" ? 11.5 : 15;
      const sFill = sleeveFill(arm);
      if (isShortSleeve) {
        drawCapsuleLimb(ctx, arm.ox, arm.oy, arm.mx, arm.my, uW, eW, sFill, stroke, lw * 0.92);
        drawCapsuleLimb(ctx, arm.mx, arm.my, arm.ex, arm.ey, eW * 0.82, wW * 0.8, skinFillArm(arm), stroke, lw * 0.85);
      } else {
        drawSeamlessLimb(ctx, arm.ox, arm.oy, arm.mx, arm.my, arm.ex, arm.ey, uW, eW, wW * 1.05, sFill, stroke, lw * 0.92);
        if (!pal.isSilhouette && pal.cloudPatch) {
          ctx.fillStyle = pal.cloudPatch;
          ctx.beginPath();
          ctx.ellipse((arm.ox + arm.mx) * 0.5, (arm.oy + arm.my) * 0.5, 6.2, 4.2, 0.3, 0, TAU);
          ctx.fill();
          ctx.beginPath();
          ctx.ellipse((arm.mx + arm.ex) * 0.5, (arm.my + arm.ey) * 0.5, 5.2, 3.8, -0.2, 0, TAU);
          ctx.fill();
        }
        if (!pal.isSilhouette && pal.ribColor) {
          const cx = arm.mx + (arm.ex - arm.mx) * 0.86;
          const cy = arm.my + (arm.ey - arm.my) * 0.86;
          drawCapsuleLimb(ctx, cx, cy, arm.ex, arm.ey, wW * 1.12, wW * 1.08, pal.ribColor, stroke, lw * 0.8);
        }
      }
      if (isWavingArm && who === "latiao") {
        drawWavingHand(ctx, arm, pal, isFront ? -1 : dir);
      } else {
        const grip = ["cheer", "selfie", "walk_phone", "run_kite"].includes(action);
        ctx.save();
        ctx.translate(arm.ex, arm.ey);
        ctx.rotate(Math.atan2(arm.ey - arm.my, arm.ex - arm.mx) - Math.PI / 2);
        const size = who === "latiao" ? 0.85 : 1;
        ctx.scale((arm === leftArm ? -1 : 1) * size, size * (grip ? 0.74 : 1));
        ctx.fillStyle = pal.isSilhouette ? pal.skin : makeGrad(ctx, -6, -1, 6, 8, pal.skinLight, pal.skin, pal.skinShadow);
        ctx.strokeStyle = stroke;
        ctx.lineWidth = lw * 0.87;
        ctx.beginPath();
        ctx.moveTo(-5, -4);
        ctx.bezierCurveTo(-5, 0, -10, 4, -8, 6);
        ctx.quadraticCurveTo(-7, 8, -5, 5);
        ctx.bezierCurveTo(-6, 14, 4, 16, 6, 8);
        ctx.quadraticCurveTo(8, 4, 5, -4);
        ctx.quadraticCurveTo(1, -6, -5, -4);
        ctx.fill();
        ctx.stroke();
        if (!pal.isSilhouette) {
          ctx.strokeStyle = pal.anchor.noseStroke;
          ctx.lineWidth = 0.9;
          ctx.beginPath();
          ctx.moveTo(-2, 7);
          ctx.lineTo(-2, 11);
          ctx.moveTo(1, 8);
          ctx.lineTo(1, 12);
          ctx.stroke();
        }
        ctx.restore();
      }
    };
    if (!isFront) {
      drawSingleArm(backArm, false);
    }
    drawNeck(ctx, p, pal);
    const sw = isFront ? m.shoulderW * 0.54 : m.shoulderW * 0.36;
    const ww = isFront ? m.waistW * 0.52 : m.waistW * 0.36;
    const hw = isFront ? m.hipW * 0.56 : m.hipW * 0.4;
    if (gType === "svg_cardigan_skirt" || gType === "summer_pleated_skirt") {
      ctx.save();
      if (action === "sit_window") {
        ctx.translate(hip.x, hip.y);
        ctx.rotate(-dir * 0.83);
        ctx.translate(-hip.x, -hip.y);
      }
      const skirtLen = 78;
      const hemW = hw * 1.85;
      const skirtFill = pal.isSilhouette ? pal.fillBody : makeGrad(ctx, hip.x, hip.y, hip.x, hip.y + skirtLen, pal.bottomLight, pal.bottom, pal.bottomDark);
      ctx.beginPath();
      ctx.moveTo(hip.x - ww * 1.06, hip.y - 4);
      ctx.lineTo(hip.x + ww * 1.06, hip.y - 4);
      ctx.quadraticCurveTo(hip.x + hemW * 0.86 + hemSway * 0.35, hip.y + skirtLen * 0.52, hip.x + hemW + hemSway * 0.55, hip.y + skirtLen);
      ctx.quadraticCurveTo(hip.x + hemSway * 0.35, hip.y + skirtLen + 9, hip.x - hemW + hemSway * 0.45, hip.y + skirtLen);
      ctx.quadraticCurveTo(hip.x - hemW * 0.86 + hemSway * 0.25, hip.y + skirtLen * 0.52, hip.x - ww * 1.06, hip.y - 4);
      ctx.closePath();
      ctx.fillStyle = skirtFill;
      ctx.fill();
      ctx.strokeStyle = stroke;
      ctx.lineWidth = lw;
      ctx.stroke();
      if (!pal.isSilhouette) {
        const pleats = [-0.66, -0.22, 0.24, 0.68];
        for (const frac of pleats) {
          const tx = hip.x + frac * ww * 0.92;
          const bx = hip.x + frac * hemW * 0.88 + hemSway * 0.45;
          ctx.fillStyle = pal.pleatColor;
          const pleatAlpha = ctx.globalAlpha;
          ctx.globalAlpha *= 0.78;
          ctx.beginPath();
          ctx.moveTo(tx, hip.y + 4);
          ctx.lineTo(bx - 5, hip.y + skirtLen + 2);
          ctx.lineTo(bx + 4.5, hip.y + skirtLen + 2);
          ctx.lineTo(tx + 4.5, hip.y + 4);
          ctx.closePath();
          ctx.fill();
          ctx.globalAlpha = pleatAlpha;
          ctx.strokeStyle = "rgba(140, 115, 91, 0.62)";
          ctx.lineWidth = 1.15;
          ctx.beginPath();
          ctx.moveTo(tx, hip.y + 4);
          ctx.lineTo(bx - 4, hip.y + skirtLen + 1);
          ctx.stroke();
        }
        ctx.fillStyle = pal.bottomLight;
        ctx.strokeStyle = stroke;
        ctx.lineWidth = lw * 0.85;
        ctx.beginPath();
        ctx.roundRect(hip.x - ww * 1.08, hip.y - 6, ww * 2.16, 10, 3);
        ctx.fill();
        ctx.stroke();
      }
      ctx.restore();
    }
    if (gType === "summer_dress") {
      const skirtLen = 104;
      const hemW = hw * 1.85;
      const dressFill = pal.isSilhouette ? pal.fillBody : makeGrad(ctx, shoulder.x, shoulder.y, shoulder.x, hip.y + skirtLen, pal.top, pal.bottom, pal.bottomDark);
      ctx.beginPath();
      ctx.moveTo(shoulder.x - sw * 0.86, shoulder.y + 2);
      ctx.quadraticCurveTo(shoulder.x, shoulder.y + 12, shoulder.x + sw * 0.86, shoulder.y + 2);
      ctx.lineTo(hip.x + ww * 0.95, hip.y);
      ctx.quadraticCurveTo(hip.x + hemW * 0.92 + hemSway * 0.35, hip.y + skirtLen * 0.55, hip.x + hemW + hemSway * 0.5, hip.y + skirtLen);
      ctx.quadraticCurveTo(hip.x + hemSway * 0.35, hip.y + skirtLen + 9, hip.x - hemW + hemSway * 0.45, hip.y + skirtLen);
      ctx.quadraticCurveTo(hip.x - hemW * 0.92 + hemSway * 0.25, hip.y + skirtLen * 0.55, hip.x - ww * 0.95, hip.y);
      ctx.closePath();
      ctx.fillStyle = dressFill;
      ctx.fill();
      ctx.strokeStyle = stroke;
      ctx.lineWidth = lw;
      ctx.stroke();
      if (!pal.isSilhouette && pal.collar) {
        ctx.fillStyle = pal.collar;
        ctx.beginPath();
        ctx.ellipse(shoulder.x - 9, shoulder.y + 8, 10, 5, 0.35, 0, TAU);
        ctx.ellipse(shoulder.x + 9, shoulder.y + 8, 10, 5, -0.35, 0, TAU);
        ctx.fill();
        ctx.stroke();
      }
    } else {
      const innerFill = pal.isSilhouette ? pal.fillBody : makeGrad(ctx, shoulder.x - sw, shoulder.y, shoulder.x + sw, hip.y, "#FFFFFF", pal.top, pal.topDark);
      const colHalf = Math.min(sw * 0.58, who === "latiao" ? 9.5 : 12.8);
      ctx.beginPath();
      ctx.moveTo(shoulder.x - sw, shoulder.y + 15);
      ctx.quadraticCurveTo(shoulder.x - sw, shoulder.y - 2, shoulder.x - colHalf, shoulder.y - 1);
      if (pal.isSilhouette) {
        ctx.lineTo(shoulder.x + colHalf, shoulder.y - 1);
      } else {
        ctx.quadraticCurveTo(shoulder.x, shoulder.y + 9, shoulder.x + colHalf, shoulder.y - 1);
      }
      ctx.quadraticCurveTo(shoulder.x + sw, shoulder.y - 2, shoulder.x + sw, shoulder.y + 15);
      ctx.lineTo(hip.x + ww * 1.05, hip.y + 4);
      ctx.lineTo(hip.x - ww * 1.05, hip.y + 4);
      ctx.closePath();
      ctx.fillStyle = innerFill;
      ctx.fill();
      ctx.strokeStyle = stroke;
      ctx.lineWidth = lw * 0.92;
      if (pal.isSilhouette) {
        const silNeckHalf = (who === "latiao" ? 13.5 : 19) * 0.55;
        ctx.beginPath();
        ctx.moveTo(shoulder.x - silNeckHalf, shoulder.y - 1);
        ctx.quadraticCurveTo(shoulder.x - sw, shoulder.y - 2, shoulder.x - sw, shoulder.y + 15);
        ctx.lineTo(hip.x - ww * 1.05, hip.y + 4);
        ctx.moveTo(shoulder.x + silNeckHalf, shoulder.y - 1);
        ctx.quadraticCurveTo(shoulder.x + sw, shoulder.y - 2, shoulder.x + sw, shoulder.y + 15);
        ctx.lineTo(hip.x + ww * 1.05, hip.y + 4);
        ctx.stroke();
      } else {
        ctx.stroke();
      }
      if (!pal.isSilhouette) {
        ctx.strokeStyle = "rgba(218, 208, 198, 0.85)";
        ctx.lineWidth = 1.25;
        ctx.beginPath();
        ctx.moveTo(shoulder.x - ww * 0.52, (shoulder.y + hip.y) * 0.52);
        ctx.quadraticCurveTo(shoulder.x, (shoulder.y + hip.y) * 0.52 + 5, shoulder.x + ww * 0.52, (shoulder.y + hip.y) * 0.52);
        ctx.stroke();
      }
    }
    if (gType === "svg_cardigan_skirt" && pal.outer && !pal.isSilhouette) {
      const cardFill = pal.isSilhouette ? pal.fillSecondary : makeGrad(ctx, shoulder.x - sw, shoulder.y, shoulder.x + sw, hip.y, pal.outerLight, pal.outer, pal.outerDark);
      for (const sgn of [-1, 1]) {
        ctx.beginPath();
        ctx.moveTo(shoulder.x + sgn * sw * 1.06, shoulder.y + 3);
        ctx.lineTo(shoulder.x + sgn * sw * 0.34, shoulder.y + 6);
        ctx.lineTo(hip.x + sgn * ww * 0.28, hip.y + 6);
        ctx.quadraticCurveTo(hip.x + sgn * ww * 0.85, hip.y + 9, hip.x + sgn * (ww * 1.18 + 3), hip.y + 2);
        ctx.closePath();
        ctx.fillStyle = cardFill;
        ctx.fill();
        ctx.strokeStyle = stroke;
        ctx.lineWidth = lw;
        ctx.stroke();
        if (!pal.isSilhouette) {
          ctx.save();
          ctx.clip();
          if (pal.cloudPatch) {
            ctx.fillStyle = pal.cloudPatch;
            ctx.beginPath();
            ctx.ellipse(shoulder.x + sgn * sw * 0.68, shoulder.y + 32, 9.5, 8.5, sgn * 0.2, 0, TAU);
            ctx.fill();
            ctx.beginPath();
            ctx.ellipse(shoulder.x + sgn * sw * 0.72, hip.y - 10, 8.5, 6.5, -sgn * 0.15, 0, TAU);
            ctx.fill();
          }
          ctx.fillStyle = pal.ribColor;
          ctx.fillRect(
            sgn < 0 ? hip.x - ww * 1.18 : hip.x + ww * 0.28,
            hip.y - 1,
            ww * 0.9,
            7
          );
          ctx.restore();
        }
      }
      if (!pal.isSilhouette) {
        ctx.fillStyle = PALETTES.latiao.woodButton;
        ctx.strokeStyle = stroke;
        ctx.lineWidth = 1;
        for (let b = 0; b < 4; b++) {
          const by = shoulder.y + 18 + b * 13.5;
          ctx.beginPath();
          ctx.arc(shoulder.x * (1 - (by - shoulder.y) / (hip.y - shoulder.y)) + ww * 0.44, by, 2.3, 0, TAU);
          ctx.fill();
          ctx.stroke();
        }
      }
    }
    if ((gType === "svg_overshirt" || gType === "short_overshirt") && pal.outer && !pal.isSilhouette) {
      const shirtFill = pal.isSilhouette ? pal.fillSecondary : makeGrad(ctx, shoulder.x - sw, shoulder.y, shoulder.x + sw, hip.y + 14, pal.outerLight, pal.outer, pal.outerDark);
      const collarFill = pal.isSilhouette ? pal.fillBody : makeGrad(ctx, shoulder.x, shoulder.y - 6, shoulder.x, shoulder.y + 28, pal.collarLight || "#9AC1D9", pal.collar || "#7FAAC5");
      const hemDrop = 14;
      for (const sgn of [-1, 1]) {
        ctx.beginPath();
        ctx.moveTo(shoulder.x + sgn * sw * 1.08, shoulder.y + 4);
        ctx.lineTo(shoulder.x + sgn * sw * 0.36, shoulder.y + 2);
        ctx.lineTo(hip.x + sgn * ww * 0.28, hip.y + hemDrop);
        ctx.quadraticCurveTo(hip.x + sgn * ww * 0.85, hip.y + hemDrop + 3, hip.x + sgn * ww * 1.16, hip.y + hemDrop - 2);
        ctx.closePath();
        ctx.fillStyle = shirtFill;
        ctx.fill();
        ctx.strokeStyle = stroke;
        ctx.lineWidth = lw;
        ctx.stroke();
        if (!pal.isSilhouette && pal.collar) {
          ctx.beginPath();
          ctx.moveTo(shoulder.x + sgn * sw * 0.44, shoulder.y + 3);
          ctx.lineTo(shoulder.x + sgn * sw * 0.28, shoulder.y + 3);
          ctx.lineTo(hip.x + sgn * ww * 0.2, hip.y + hemDrop);
          ctx.lineTo(hip.x + sgn * ww * 0.38, hip.y + hemDrop);
          ctx.closePath();
          ctx.fillStyle = collarFill;
          ctx.fill();
          ctx.strokeStyle = stroke;
          ctx.lineWidth = 1.25;
          ctx.stroke();
        }
      }
      if (!pal.isSilhouette) {
        ctx.fillStyle = "#FAF4E6";
        ctx.strokeStyle = stroke;
        ctx.lineWidth = 1;
        for (let b = 0; b < 4; b++) {
          ctx.beginPath();
          ctx.arc(shoulder.x * (1 - (24 + b * 20) / (hip.y + hemDrop - shoulder.y)) - ww * 0.32, shoulder.y + 24 + b * 20, 2.2, 0, TAU);
          ctx.fill();
          ctx.stroke();
        }
        const px = shoulder.x + sw * 0.86 - 16;
        const py = shoulder.y + 32;
        ctx.fillStyle = "#EFE4CE";
        ctx.strokeStyle = stroke;
        ctx.lineWidth = 1.3;
        ctx.beginPath();
        ctx.roundRect(px, py, 16, 22, [1, 1, 4, 4]);
        ctx.fill();
        ctx.stroke();
        ctx.fillStyle = "#FAF4E6";
        ctx.beginPath();
        ctx.moveTo(px, py);
        ctx.lineTo(px + 16, py);
        ctx.lineTo(px + 16, py + 6);
        ctx.lineTo(px + 8, py + 10);
        ctx.lineTo(px, py + 6);
        ctx.closePath();
        ctx.fill();
        ctx.stroke();
        if (pal.collar) {
          for (const sgn of [-1, 1]) {
            ctx.fillStyle = collarFill;
            ctx.strokeStyle = stroke;
            ctx.lineWidth = 1.5;
            ctx.beginPath();
            ctx.moveTo(shoulder.x + sgn * sw * 0.34, shoulder.y - 2);
            ctx.quadraticCurveTo(shoulder.x + sgn * sw * 0.58, shoulder.y + 8, shoulder.x + sgn * sw * 0.56, shoulder.y + 20);
            ctx.lineTo(shoulder.x + sgn * sw * 0.24, shoulder.y + 12);
            ctx.closePath();
            ctx.fill();
            ctx.stroke();
          }
        }
      }
    }
    if (isLongCoat && pal.outer) {
      const coatLen = gType === "academy_cloak" ? 116 : 112;
      const hemSpread = gType === "academy_cloak" ? hw * 2.15 : hw * 1.52;
      const coatFill = pal.isSilhouette ? pal.fillSecondary : makeGrad(ctx, shoulder.x - sw, shoulder.y, shoulder.x + sw, hip.y + coatLen, pal.outerLight, pal.outer, pal.outerDark);
      ctx.beginPath();
      ctx.moveTo(shoulder.x - sw * 1.06, shoulder.y + 2);
      ctx.lineTo(shoulder.x + sw * 1.06, shoulder.y + 2);
      ctx.quadraticCurveTo(
        hip.x + hemSpread * 0.72 + hemSway * 0.35,
        hip.y + coatLen * 0.45,
        hip.x + hemSpread + hemSway * 0.65,
        hip.y + coatLen
      );
      ctx.quadraticCurveTo(
        hip.x + hemSway * 0.35,
        hip.y + coatLen + 8,
        hip.x - hemSpread + hemSway * 0.5,
        hip.y + coatLen
      );
      ctx.quadraticCurveTo(
        hip.x - hemSpread * 0.72 + hemSway * 0.25,
        hip.y + coatLen * 0.45,
        shoulder.x - sw * 1.06,
        shoulder.y + 2
      );
      ctx.closePath();
      ctx.fillStyle = coatFill;
      ctx.fill();
      ctx.strokeStyle = stroke;
      ctx.lineWidth = lw;
      ctx.stroke();
      if (!pal.isSilhouette) {
        ctx.save();
        ctx.clip();
        ctx.fillStyle = makeGrad(
          ctx,
          hip.x - hemSpread,
          hip.y,
          hip.x + hemSpread,
          hip.y,
          "rgba(85,44,35,.28)",
          "rgba(255,237,196,.08)",
          "rgba(72,33,28,.24)"
        );
        ctx.fillRect(hip.x - 80, shoulder.y - 15, 160, 300);
        for (const side of [-1, 1]) {
          ctx.fillStyle = "rgba(51,29,34,.11)";
          ctx.beginPath();
          ctx.moveTo(hip.x + side * ww * 0.7, hip.y - 8);
          ctx.quadraticCurveTo(hip.x + side * ww * 0.55, hip.y + 50, hip.x + side * hemSpread * 0.76, hip.y + coatLen + 10);
          ctx.lineTo(hip.x + side * hemSpread * 0.42, hip.y + coatLen + 10);
          ctx.fill();
        }
        ctx.restore();
      }
      if (!pal.isSilhouette) {
        ctx.fillStyle = pal.top || "#FAF4E8";
        ctx.beginPath();
        ctx.moveTo(shoulder.x - sw * 0.34, shoulder.y + 2);
        ctx.quadraticCurveTo(shoulder.x, shoulder.y + 8, shoulder.x + sw * 0.34, shoulder.y + 2);
        ctx.lineTo(shoulder.x, shoulder.y + 25);
        ctx.closePath();
        ctx.fill();
        ctx.strokeStyle = pal.trim || stroke;
        ctx.lineWidth = gType === "academy_cloak" ? 2.8 : 1.5;
        ctx.beginPath();
        ctx.moveTo(shoulder.x - sw * 0.35, shoulder.y + 3);
        ctx.lineTo(shoulder.x, shoulder.y + 26);
        ctx.lineTo(shoulder.x + sw * 0.35, shoulder.y + 3);
        ctx.moveTo(shoulder.x, shoulder.y + 26);
        ctx.lineTo(hip.x + hemSway * 0.35, hip.y + coatLen);
        ctx.stroke();
        if (gType !== "academy_cloak") {
          ctx.fillStyle = PALETTES.latiao.woodButton;
          for (let b = 0; b < 3; b++) {
            const by = shoulder.y + 42 + b * 24;
            ctx.beginPath();
            ctx.arc(shoulder.x - 8, by, 2.5, 0, TAU);
            ctx.fill();
            ctx.beginPath();
            ctx.arc(shoulder.x + 8, by, 2.5, 0, TAU);
            ctx.fill();
          }
        }
      }
    }
    if (outfit.scarf) {
      const scarfCol = pal.isSilhouette ? pal.fillSecondary : outfit.scarf;
      ctx.fillStyle = scarfCol;
      ctx.strokeStyle = stroke;
      ctx.lineWidth = lw * 0.85;
      ctx.beginPath();
      ctx.roundRect(shoulder.x - sw * 0.85, shoulder.y - 9, sw * 1.7, 19, 8);
      ctx.fill();
      ctx.stroke();
      ctx.beginPath();
      ctx.moveTo(shoulder.x + dir * 4, shoulder.y + 8);
      ctx.lineTo(shoulder.x + dir * 18, shoulder.y + 8);
      ctx.lineTo(shoulder.x + dir * 15 + hemSway * 0.45, shoulder.y + 62);
      ctx.lineTo(shoulder.x + dir * 1 + hemSway * 0.45, shoulder.y + 60);
      ctx.closePath();
      ctx.fill();
      ctx.stroke();
    }
    if (isFront) {
      drawSingleArm(leftArm, who === "latiao" && action === "stand");
      drawSingleArm(rightArm, false);
    } else {
      if (action === "selfie" && who === "latiao") drawSingleArm(backArm);
      drawSingleArm(frontArm, action === "wave");
    }
  }
  function drawOptionalProp(ctx, p, prop, pal) {
    if (!prop) return;
    const hand = p.dir >= 0 ? p.rightArm : p.leftArm;
    if (prop === "phone_glow") {
      ctx.save();
      ctx.translate(hand.ex + p.dir * 5, hand.ey - 4);
      ctx.rotate(p.dir * -0.35);
      const g = ctx.createRadialGradient(0, -4, 1, 0, -4, 30);
      g.addColorStop(0, "rgba(255, 244, 214, 0.62)");
      g.addColorStop(1, "rgba(255, 244, 214, 0)");
      ctx.fillStyle = g;
      ctx.beginPath();
      ctx.arc(0, -4, 30, 0, TAU);
      ctx.fill();
      ctx.fillStyle = "#242B36";
      ctx.beginPath();
      ctx.roundRect(-5.5, -12, 11, 21, 2.6);
      ctx.fill();
      ctx.fillStyle = "#FFF6DE";
      ctx.fillRect(-4, -10, 8, 16.5);
      ctx.fillStyle = "#febc96";
      ctx.fillRect(-2.8, -6, 5.6, 2);
      ctx.fillStyle = "#b8cfd5";
      ctx.fillRect(-1, -2, 4, 2);
      ctx.fillStyle = pal.skin;
      ctx.strokeStyle = pal.outline;
      ctx.lineWidth = 0.8;
      ctx.beginPath();
      ctx.ellipse(-p.dir * 3, 4, 3.7, 2.5, -p.dir * 0.25, 0, TAU);
      ctx.fill();
      ctx.stroke();
      ctx.restore();
    } else if (prop === "wand") {
      ctx.save();
      ctx.translate(hand.ex, hand.ey);
      ctx.strokeStyle = "#6B442A";
      ctx.lineWidth = 3.2;
      ctx.beginPath();
      ctx.moveTo(0, 0);
      ctx.lineTo(p.dir * 28, -26);
      ctx.stroke();
      ctx.fillStyle = "#FFE58F";
      ctx.beginPath();
      ctx.arc(p.dir * 29, -27, 4.8, 0, TAU);
      ctx.fill();
      ctx.restore();
    } else if (prop === "warm_mug") {
      ctx.save();
      ctx.translate(hand.ex + p.dir * 3, hand.ey - 3);
      ctx.fillStyle = "#FAF2E4";
      ctx.strokeStyle = pal.isSilhouette ? pal.rimStroke : CHARACTER_ANCHORS.ink;
      ctx.lineWidth = 1.5;
      ctx.beginPath();
      ctx.roundRect(-7, -9, 14, 16, 3);
      ctx.fill();
      ctx.stroke();
      ctx.restore();
    } else if (prop === "cute_headband" && !pal.isSilhouette) {
      const { head, headTilt, who } = p;
      const r = p.metrics.headR;
      ctx.save();
      ctx.translate(head.x, head.y);
      ctx.rotate(headTilt * 0.55);
      if (who === "latiao") {
        ctx.fillStyle = "#E598A2";
        ctx.strokeStyle = CHARACTER_ANCHORS.ink;
        ctx.lineWidth = 1.5;
        ctx.beginPath();
        ctx.moveTo(0, -r * 1.18);
        ctx.lineTo(-16, -r * 1.44);
        ctx.lineTo(-13, -r * 1.06);
        ctx.closePath();
        ctx.fill();
        ctx.stroke();
        ctx.beginPath();
        ctx.moveTo(0, -r * 1.18);
        ctx.lineTo(16, -r * 1.44);
        ctx.lineTo(13, -r * 1.06);
        ctx.closePath();
        ctx.fill();
        ctx.stroke();
        ctx.fillStyle = "#FFF3D6";
        ctx.beginPath();
        ctx.arc(0, -r * 1.18, 4.2, 0, TAU);
        ctx.fill();
        ctx.stroke();
      } else {
        ctx.fillStyle = "#F6CF78";
        ctx.strokeStyle = CHARACTER_ANCHORS.ink;
        ctx.lineWidth = 1.4;
        ctx.beginPath();
        ctx.moveTo(0, -r * 1.64);
        ctx.lineTo(5, -r * 1.44);
        ctx.lineTo(15, -r * 1.38);
        ctx.lineTo(5, -r * 1.32);
        ctx.lineTo(0, -r * 1.14);
        ctx.lineTo(-5, -r * 1.32);
        ctx.lineTo(-15, -r * 1.38);
        ctx.lineTo(-5, -r * 1.44);
        ctx.closePath();
        ctx.fill();
        ctx.stroke();
      }
      ctx.restore();
    }
  }
  function drawCharacter(ctx, who = "latiao", {
    x = 960,
    y = 860,
    scale = 1,
    season = "early_summer",
    style = "illustration",
    action = "stand",
    facing = 1,
    t = 0,
    wind = 0.35,
    lean = 0,
    prop = null,
    alpha = 1,
    reach = 0,
    phaseOffset = 0,
    lookUp = 0,
    glance = 0,
    backHair = null
  } = {}) {
    const wardrobePair = getWardrobe(season);
    const outfit = wardrobePair[who] || wardrobePair.latiao;
    const pal = resolveStyleColors(who, outfit, style);
    const resolvedBackHair = backHair || outfit.backHair || "short";
    const p = solveCharacterPose(who, { action, t, facing, wind, lean, reach, phaseOffset, lookUp, glance, travelling: prop === "travel_case" });
    ctx.save();
    ctx.globalAlpha *= alpha;
    ctx.translate(x, y);
    ctx.scale(scale, scale);
    ctx.lineCap = "round";
    ctx.lineJoin = "round";
    if (action !== "sit_window" && action !== "tea" && action !== "cozy_bed") {
      for (const foot of [p.leftLeg, p.rightLeg]) {
        ctx.save();
        ctx.translate(foot.ex + 5 * p.dir, 0.8);
        ctx.scale(1, 0.21);
        ctx.globalAlpha *= 0.38 + Math.max(0, 0.6 + (foot.ey + 8) * 0.065);
        const sg = ctx.createRadialGradient(0, 0, 0, 0, 0, 27);
        sg.addColorStop(0, "rgba(45, 29, 35, 0.38)");
        sg.addColorStop(0.54, "rgba(53,36,42,.16)");
        sg.addColorStop(1, "rgba(140, 102, 74, 0)");
        ctx.fillStyle = sg;
        ctx.beginPath();
        ctx.arc(0, 0, 27, 0, TAU);
        ctx.fill();
        ctx.restore();
      }
    }
    if (who === "latiao") {
      drawLatiaoBackHair(ctx, p, pal);
    } else {
      drawShiwuBackHair(ctx, p, pal, resolvedBackHair);
    }
    if (prop === "travel_case") {
      const { ex, ey } = p.rightArm;
      ctx.save();
      ctx.translate(ex, 0);
      ctx.fillStyle = "#37243144";
      ctx.beginPath();
      ctx.ellipse(6, -1, 32, 4, 0, 0, TAU);
      ctx.fill();
      ctx.strokeStyle = "#564149";
      ctx.lineWidth = 2;
      ctx.beginPath();
      ctx.moveTo(-8, -67);
      ctx.lineTo(-8, ey + 5);
      ctx.lineTo(8, ey + 5);
      ctx.lineTo(8, -67);
      ctx.stroke();
      ctx.fillStyle = "#372f39";
      for (const x2 of [-12, 12]) {
        ctx.beginPath();
        ctx.arc(x2, -4, 4, 0, TAU);
        ctx.fill();
      }
      ctx.fillStyle = makeGrad(ctx, -20, -35, 20, -35, "#c69677", "#f8ebce", "#d7ad88");
      ctx.beginPath();
      ctx.roundRect(-20, -81, 40, 74, 7);
      ctx.fill();
      ctx.stroke();
      ctx.strokeStyle = "#9661428a";
      ctx.lineWidth = 1.6;
      for (let dx = -12; dx <= 12; dx += 8) {
        ctx.beginPath();
        ctx.moveTo(dx, -74);
        ctx.lineTo(dx, -14);
        ctx.stroke();
      }
      ctx.fillStyle = "#aa5639";
      ctx.fillRect(5, -67, 10, 14);
      ctx.fillStyle = "#f3d7a0";
      ctx.fillRect(7, -64, 6, 4);
      ctx.restore();
    }
    drawTorsoAndGarments(ctx, p, outfit, pal);
    drawHeadAndFace(ctx, p, pal);
    if (who === "latiao") {
      drawLatiaoFrontHair(ctx, p, pal);
    } else {
      drawShiwuHairAndGlasses(ctx, p, pal, resolvedBackHair);
    }
    drawOptionalProp(ctx, p, prop, pal);
    ctx.restore();
    return p;
  }
  function drawCouple(ctx, {
    x = 960,
    y = 860,
    scale = 1,
    spacing = 86,
    season = "early_summer",
    style = "illustration",
    interaction = "walk_together",
    t = 0,
    wind = 0.35,
    facing = 1,
    alpha = 1,
    boyLeft = true,
    latiaoProp = null,
    shiwuProp = null,
    lookUp = 0,
    shiwuBackHair = null
  } = {}) {
    const sgn = boyLeft ? -1 : 1;
    if (interaction === "sunset_kiss") {
      drawCharacter(ctx, "shiwu", {
        x: x + sgn * 42 * scale,
        y,
        scale,
        season,
        style,
        action: "kiss",
        facing: -sgn,
        t,
        wind,
        alpha,
        backHair: shiwuBackHair
      });
      drawCharacter(ctx, "latiao", {
        x: x - sgn * 42 * scale,
        y,
        scale,
        season,
        style,
        action: "kiss",
        facing: sgn,
        t,
        wind,
        alpha,
        phaseOffset: 0.8
      });
      return;
    }
    if (interaction === "window_embrace") {
      drawCharacter(ctx, "shiwu", {
        x: x + sgn * 38 * scale,
        y,
        scale,
        season,
        style,
        action: "embrace",
        facing: -sgn,
        t,
        wind: wind * 0.25,
        alpha,
        backHair: shiwuBackHair
      });
      drawCharacter(ctx, "latiao", {
        x: x - sgn * 38 * scale,
        y,
        scale,
        season,
        style,
        action: "embrace",
        facing: sgn,
        t,
        wind: wind * 0.25,
        alpha,
        phaseOffset: 0.5
      });
      return;
    }
    const actionMap = {
      walk_together: "walk",
      stand_together: "stand",
      selfie_together: "selfie",
      cheer_together: "cheer",
      run_kite: "run_kite",
      sit_together: "sit_window",
      cozy_bed: "cozy_bed"
    };
    const act = actionMap[interaction] || "stand";
    const safeSpacing = Math.max(spacing, act === "walk" ? 98 : 84);
    drawCharacter(ctx, "shiwu", {
      x: x + sgn * (safeSpacing * 0.5) * scale,
      y,
      scale,
      season,
      style,
      action: act,
      facing,
      t,
      wind,
      prop: shiwuProp,
      alpha,
      lookUp,
      backHair: shiwuBackHair
    });
    drawCharacter(ctx, "latiao", {
      x: x - sgn * (safeSpacing * 0.5) * scale,
      y,
      scale,
      season,
      style,
      action: act,
      facing,
      t,
      wind,
      prop: latiaoProp,
      alpha,
      phaseOffset: 1.15,
      lookUp
    });
  }

  // src/main/character-sheet-app.js
  var CARDS = [
    {
      season: "midsummer",
      date: timelineLabels.s01_shinkansen,
      tag: "\u4E1C\u4EAC\u76DB\u590F \xB7 \u8F7B\u76C8\u77ED\u886B\u4E0E\u534A\u88D9",
      interaction: "walk_together",
      style: "illustration"
    },
    {
      season: "midsummer_hz",
      date: timelineLabels.s06_botanical,
      tag: "\u676D\u5DDE\u6C5F\u5357 \xB7 \u6C34\u5F69\u6D45\u674F\u957F\u88D9",
      interaction: "stand_together",
      style: "watercolor"
    },
    {
      season: "early_spring",
      date: timelineLabels.s08_centralAxis,
      tag: "\u5317\u4EAC\u521D\u6625 \xB7 \u957F\u98CE\u8863\u4E0E\u71D5\u9EA6\u5939\u514B",
      interaction: "walk_together",
      style: "illustration"
    },
    {
      season: "early_summer",
      date: timelineLabels.s12_chaohuKiss,
      tag: "\u7EA2\u77F3\u5480\u843D\u65E5 \xB7 \u6A58\u5B50\u6D77\u9006\u5149\u521D\u543B",
      interaction: "sunset_kiss",
      style: "sunset_impasto",
      darkBg: true
    },
    {
      season: "cozy_indoor",
      date: timelineLabels.s13_suzhouTyphoon,
      tag: "\u82CF\u5DDE\u843D\u5730\u7A97 \xB7 \u6E29\u6696\u5C45\u5BB6\u4F11\u95F2\u670D",
      interaction: "stand_together",
      style: "illustration",
      latiaoProp: "warm_mug",
      shiwuProp: "warm_mug"
    },
    {
      season: "late_summer_shekou",
      date: timelineLabels.s16_shekou2026,
      tag: "\u86C7\u53E3\u671B\u6D77\u7FFC \xB7 \u84DD\u8C03\u843D\u5730\u7A97\u76F8\u62E5",
      interaction: "window_embrace",
      style: "sunset_impasto",
      darkBg: true
    },
    {
      season: "sydney_winter",
      date: timelineLabels.s17_sydney2023,
      tag: "\u6089\u5C3C\u5357\u534A\u7403\u51AC\u65E5 \xB7 \u6BDB\u5462\u5927\u8863\u56F4\u5DFE",
      interaction: "sydney_pass",
      style: "watercolor"
    }
  ];
  async function bootCharacterSheet() {
    await ensureLocalFontsLoaded();
    const canvas = document.getElementById("sheet-canvas");
    const ctx = canvas.getContext("2d");
    let activeStyleOverride = "auto";
    let wind = 0.42;
    let playing = true;
    let simT = 1.25;
    let lastNow = performance.now();
    const paperBg = bake2DLayer(1920, 1080, (g) => {
      stampPaperShader(g, 1920, 1080, {
        baseColor: "#f8f2e7",
        tintColor: "#ede2cf",
        mode: "watercolor",
        seed: 202608,
        grainStrength: 0.72,
        vignette: 0.2
      });
    });
    function renderSheet(t) {
      ctx.drawImage(paperBg, 0, 0);
      ctx.fillStyle = "#26211e";
      ctx.font = `700 34px ${FONTS.serifSC}`;
      ctx.textAlign = "left";
      ctx.textBaseline = "middle";
      ctx.fillText(
        `\u300A\u81F4${couple.girlfriendName}\uFF1A\u7A7F\u8FC7\u4E16\u754C\u7684\u6BCF\u4E00\u6247\u7A97\u300B \xB7 \u89D2\u8272\u5B9A\u5986\u4E0E\u56DB\u5B63\u7740\u88C5\u8BBE\u5B9A\u8868`,
        64,
        54
      );
      ctx.fillStyle = "#6b5e54";
      ctx.font = `400 17px ${FONTS.mono}`;
      ctx.fillText(
        "\u8FA3\u6761   175 cm     \u6DF1\u6817\u8272\u5FAE\u5377\u957F\u53D1    /    \u5341\u4E94   180 cm     \u9ED1\u8272\u788E\u53D1\u4E0E\u94F6\u7070\u65B9\u6846\u773C\u955C",
        64,
        90
      );
      const stageX = 60;
      const stageY = 122;
      const stageW = 500;
      const stageH = 900;
      ctx.save();
      ctx.fillStyle = "rgba(255, 252, 246, 0.76)";
      ctx.strokeStyle = "rgba(110, 92, 78, 0.28)";
      ctx.lineWidth = 1.5;
      ctx.beginPath();
      ctx.roundRect(stageX, stageY, stageW, stageH, 16);
      ctx.fill();
      ctx.stroke();
      const groundY = stageY + 770;
      const pxPerCm = 349 * 1.82 / 180;
      for (const cm of [0, 50, 100, 150, 175, 180]) {
        const ly = groundY - cm * pxPerCm;
        const isHighlight = cm === 175 || cm === 180;
        ctx.strokeStyle = isHighlight ? "rgba(186, 88, 76, 0.55)" : "rgba(120, 108, 96, 0.18)";
        ctx.lineWidth = isHighlight ? 1.5 : 1;
        ctx.setLineDash(isHighlight ? [6, 4] : []);
        ctx.beginPath();
        ctx.moveTo(stageX + 26, ly);
        ctx.lineTo(stageX + stageW - 24, ly);
        ctx.stroke();
        ctx.setLineDash([]);
        ctx.fillStyle = isHighlight ? "#9e3e34" : "#7d7065";
        ctx.font = `${isHighlight ? 700 : 400} 13px ${FONTS.mono}`;
        ctx.textAlign = "left";
        ctx.fillText(`${cm}cm`, stageX + 30, ly - 8);
      }
      const mainStyle = activeStyleOverride === "auto" ? "illustration" : activeStyleOverride;
      if (mainStyle === "sunset_impasto" || mainStyle === "amber_ghost") {
        const g = ctx.createLinearGradient(0, stageY, 0, groundY + 40);
        g.addColorStop(0, "#2d243b");
        g.addColorStop(0.65, "#9d4a38");
        g.addColorStop(1, "#e89b5a");
        ctx.fillStyle = g;
        ctx.beginPath();
        ctx.roundRect(stageX + 14, stageY + 46, stageW - 28, stageH - 135, 12);
        ctx.fill();
      }
      drawCharacter(ctx, "latiao", {
        x: stageX + 188,
        y: groundY,
        scale: 1.82,
        season: "early_summer",
        style: mainStyle,
        action: "stand",
        facing: 0,
        t,
        wind,
        phaseOffset: 0.9
      });
      drawCharacter(ctx, "shiwu", {
        x: stageX + 332,
        y: groundY,
        scale: 1.82,
        season: "early_summer",
        style: mainStyle,
        action: "stand",
        facing: 0,
        t,
        wind
      });
      ctx.fillStyle = "#3a312c";
      ctx.font = `700 20px ${FONTS.serifSC}`;
      ctx.textAlign = "center";
      ctx.fillText(`${couple.girlfriendName} (175cm)`, stageX + 188, stageY + 822);
      ctx.fillText(`${couple.boyfriendName} (180cm)`, stageX + 332, stageY + 822);
      ctx.fillStyle = "#6f6258";
      ctx.font = `400 14px ${FONTS.serifSC}`;
      ctx.fillText("\u521D\u590F\u65E5\u5E38\u88C5", stageX + stageW / 2, stageY + 862);
      ctx.restore();
      const gridX = 592;
      const gridY = 122;
      const cols = 4;
      const cardW = 302;
      const cardH = 436;
      const gapX = 20;
      const gapY = 28;
      CARDS.forEach((card, idx) => {
        const col = idx % cols;
        const row = Math.floor(idx / cols);
        const rowOffset = row === 1 ? (cardW + gapX) * 0.5 : 0;
        const cx = gridX + col * (cardW + gapX) + rowOffset;
        const cy = gridY + row * (cardH + gapY);
        ctx.save();
        ctx.beginPath();
        ctx.roundRect(cx, cy, cardW, cardH, 14);
        const useStyle = activeStyleOverride === "auto" ? card.style : activeStyleOverride;
        const isDark = card.darkBg || useStyle === "sunset_impasto" || useStyle === "amber_ghost";
        if (isDark) {
          const bg = ctx.createLinearGradient(cx, cy, cx, cy + cardH);
          if (card.season === "late_summer_shekou") {
            bg.addColorStop(0, "#16243b");
            bg.addColorStop(0.65, "#2b476b");
            bg.addColorStop(1, "#d99962");
          } else {
            bg.addColorStop(0, "#44263a");
            bg.addColorStop(0.55, "#c95c3c");
            bg.addColorStop(1, "#f7b267");
          }
          ctx.fillStyle = bg;
        } else {
          ctx.fillStyle = "rgba(255, 252, 246, 0.82)";
        }
        ctx.fill();
        ctx.strokeStyle = isDark ? "rgba(255, 214, 153, 0.42)" : "rgba(110, 92, 78, 0.24)";
        ctx.lineWidth = 1.4;
        ctx.stroke();
        ctx.fillStyle = isDark ? "#ffe8c2" : "#7b6a5d";
        ctx.font = `400 14px ${FONTS.mono}`;
        ctx.textAlign = "right";
        ctx.fillText(card.date, cx + cardW - 18, cy + 28);
        const footY = cy + 362;
        if (card.interaction === "sydney_pass") {
          drawCharacter(ctx, "shiwu", {
            x: cx + cardW * 0.36,
            y: footY,
            scale: 0.82,
            season: card.season,
            style: useStyle,
            action: "walk_phone",
            facing: 1,
            t,
            wind,
            prop: "phone_glow"
          });
          drawCharacter(ctx, "latiao", {
            x: cx + cardW * 0.66,
            y: footY,
            scale: 0.82,
            season: card.season,
            style: useStyle,
            action: "walk_phone",
            facing: -1,
            t,
            wind,
            prop: "phone_glow",
            phaseOffset: 1.4
          });
        } else {
          if (card.interaction === "sunset_kiss") {
            ctx.fillStyle = "rgba(255, 236, 179, 0.34)";
            ctx.beginPath();
            ctx.arc(cx + cardW * 0.5, cy + 175, 76, 0, Math.PI * 2);
            ctx.fill();
          }
          drawCouple(ctx, {
            x: cx + cardW * 0.5,
            y: footY,
            scale: 0.84,
            spacing: 84,
            season: card.season,
            style: useStyle,
            interaction: card.interaction,
            t,
            wind,
            facing: 1,
            latiaoProp: card.latiaoProp || null,
            shiwuProp: card.shiwuProp || null
          });
        }
        ctx.fillStyle = isDark ? "#fff3dc" : "#2f2723";
        ctx.font = `700 16px ${FONTS.serifSC}`;
        ctx.textAlign = "center";
        ctx.fillText(card.tag, cx + cardW / 2, cy + cardH - 30);
        ctx.restore();
      });
    }
    window.__renderSheetAt = (tVal = 1.6) => {
      simT = tVal;
      renderSheet(simT);
      return true;
    };
    window.__sheetReady = true;
    document.querySelectorAll("[data-style]").forEach((btn) => {
      btn.addEventListener("click", () => {
        document.querySelectorAll("[data-style]").forEach((b) => b.classList.remove("active"));
        btn.classList.add("active");
        activeStyleOverride = btn.dataset.style;
        renderSheet(simT);
      });
    });
    const windSlider = document.getElementById("wind-range");
    if (windSlider) {
      windSlider.addEventListener("input", (e) => {
        wind = Number(e.target.value);
        renderSheet(simT);
      });
    }
    const toggleBtn = document.getElementById("toggle-anim");
    if (toggleBtn) {
      toggleBtn.addEventListener("click", () => {
        playing = !playing;
        toggleBtn.textContent = playing ? "\u6682\u505C\u52A8\u6001\u98CE\u6548" : "\u6062\u590D\u52A8\u6001\u98CE\u6548";
      });
    }
    function tick(now) {
      const dt = Math.min(0.05, (now - lastNow) / 1e3);
      lastNow = now;
      if (playing) {
        simT += dt;
        renderSheet(simT);
      }
      requestAnimationFrame(tick);
    }
    renderSheet(simT);
    requestAnimationFrame(tick);
  }
  bootCharacterSheet();
})();
