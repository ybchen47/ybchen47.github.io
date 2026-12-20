/**
 * 全片地域环境拟音与关键分镜音效引擎 (`audio/foley.js`)
 *
 * 【双模式共用】无论使用模式 A（外挂《Princess Destiny》原曲）还是模式 B（内置程序化管弦乐），
 * 本模块均在精准小节时间点叠入环境氛围音与事件拟音：
 * - Bar 0.28 / 1.72：开场手机清脆消息提示音与回复发送声；
 * - Bar 4–7.5：新干线原创四音符报站铃 + 精准踩拍 120 BPM 铁轨律动轻响；
 * - Bar 12–14.5：隅田川巨型烟花升空哨音、强拍低频轰鸣与火花脆裂声；
 * - Bar 21–22.6：八広电车呼啸擦屏声 + 四季台历翻页纸声；
 * - Bar 28–31：西湖骤雨淅沥雨声；
 * - Bar 37–38.5：老北京胡同隐约悠扬鸽哨声；
 * - Bar 50–54.5：巢湖红石咀轻柔晚风浪花声；
 * - Bar 56–60.2：苏州落地窗外经过低通滤波处理的台风呼啸与密集打窗雨闷响；
 * - Bar 62.1–63.0：澳门黄金树升起时的璀璨竖琴/星光滑音；
 * - Bar 63.2–65.0：港珠澳大桥海风呼啸；
 * - Bar 69.5–78.5：深圳湾海浪声，并在 Bar 74.8 穿入望海翼落地窗瞬间经低通滤波丝滑转为静谧室内底噪；
 * - Bar 80–85：悉尼彩蛋复古磁带倒带声、远处大学钟楼钟声、两串左右交错清脆脚步声与擦肩命运微光铃音。
 */

import { barToTime } from '../src/beat/timeline.js';
import { playHarp, playMusicBox, playImperialBell, midiToFreq } from './voices.js';

/** 循环噪声铺底辅助（带淡入淡出、带通/低通滤波与可选低通扫描自动化） */
function scheduleNoiseBed(ctx, dest, noiseBuf, {
  startTime,
  endTime,
  fadeIn = 0.6,
  fadeOut = 0.8,
  gain = 0.12,
  filterType = 'lowpass',
  freqStart = 1200,
  freqEnd = null,
  freqSweepStart = null,
  freqSweepEnd = null,
  Q = 0.7,
  waveLfoHz = 0,
  waveDepth = 0,
} = {}) {
  const dur = Math.max(0.1, endTime - startTime);
  const src = ctx.createBufferSource();
  src.buffer = noiseBuf;
  src.loop = true;

  const filter = ctx.createBiquadFilter();
  filter.type = filterType;
  filter.Q.value = Q;
  filter.frequency.setValueAtTime(freqStart, startTime);
  if (freqEnd !== null && freqSweepStart !== null && freqSweepEnd !== null) {
    filter.frequency.setValueAtTime(freqStart, freqSweepStart);
    filter.frequency.exponentialRampToValueAtTime(Math.max(80, freqEnd), freqSweepEnd);
  }

  const g = ctx.createGain();
  g.gain.setValueAtTime(0.0001, startTime);
  g.gain.linearRampToValueAtTime(gain, startTime + Math.min(fadeIn, dur * 0.45));
  g.gain.setValueAtTime(gain, Math.max(startTime + 0.05, endTime - fadeOut));
  g.gain.exponentialRampToValueAtTime(0.0001, endTime);

  if (waveLfoHz > 0 && waveDepth > 0) {
    const lfo = ctx.createOscillator();
    lfo.type = 'sine';
    lfo.frequency.value = waveLfoHz;
    const lg = ctx.createGain();
    lg.gain.value = waveDepth;
    lfo.connect(lg);
    lg.connect(g.gain);
    lfo.start(startTime);
    lfo.stop(endTime + 0.05);
  }

  src.connect(filter);
  filter.connect(g);
  g.connect(dest);

  src.start(startTime);
  src.stop(endTime + 0.05);
}

/** 1. 清脆现代手机消息提示音（原创双音阶，零真实商业软件采样） */
function triggerMessagePop(ctx, dest, time, isReply = false) {
  const notes = isReply ? [76, 83] : [79, 86];
  notes.forEach((midi, idx) => {
    const t = time + idx * 0.085;
    const osc = ctx.createOscillator();
    osc.type = 'sine';
    osc.frequency.setValueAtTime(midiToFreq(midi), t);
    const g = ctx.createGain();
    g.gain.setValueAtTime(0.0001, t);
    g.gain.linearRampToValueAtTime(isReply ? 0.13 : 0.16, t + 0.008);
    g.gain.exponentialRampToValueAtTime(0.0001, t + 0.34);
    osc.connect(g);
    g.connect(dest);
    osc.start(t);
    osc.stop(t + 0.38);
  });
}

/** 2. 新干线原创四音符报站铃 + 踩拍铁轨轻响 */
function triggerShinkansenChime(ctx, dest, time) {
  const notes = [74, 78, 81, 86]; // D5-F#5-A5-D6 清亮原创四音符迎宾铃
  notes.forEach((midi, i) => {
    playMusicBox(ctx, dest, time + i * 0.19, midi, 0.95, 0.14, -0.25 + i * 0.16);
  });
}

function triggerRailClack(ctx, dest, noiseBuf, time, accent = false) {
  const src = ctx.createBufferSource();
  src.buffer = noiseBuf;
  const bp = ctx.createBiquadFilter();
  bp.type = 'bandpass';
  bp.frequency.value = accent ? 620 : 480;
  bp.Q.value = 2.4;

  const g = ctx.createGain();
  g.gain.setValueAtTime(0.0001, time);
  g.gain.linearRampToValueAtTime(accent ? 0.075 : 0.045, time + 0.006);
  g.gain.exponentialRampToValueAtTime(0.0001, time + 0.075);

  src.connect(bp);
  bp.connect(g);
  g.connect(dest);
  src.start(time);
  src.stop(time + 0.09);
}

/** 3. 隅田川大型烟花升空与高空绽放轰鸣 */
function triggerFireworkBurst(ctx, dest, noiseBuf, time, pan = 0, power = 1.0) {
  // 低频夜空礼花炸裂轰鸣
  const boom = ctx.createOscillator();
  boom.type = 'sine';
  boom.frequency.setValueAtTime(108, time);
  boom.frequency.exponentialRampToValueAtTime(34, time + 0.42);
  const bg = ctx.createGain();
  bg.gain.setValueAtTime(0.0001, time);
  bg.gain.linearRampToValueAtTime(0.24 * power, time + 0.015);
  bg.gain.exponentialRampToValueAtTime(0.0001, time + 0.85);
  boom.connect(bg);
  bg.connect(dest);
  boom.start(time);
  boom.stop(time + 0.9);

  // 绚烂火花空气扩散与微裂声
  const src = ctx.createBufferSource();
  src.buffer = noiseBuf;
  const bp = ctx.createBiquadFilter();
  bp.type = 'bandpass';
  bp.frequency.setValueAtTime(1400, time);
  bp.frequency.exponentialRampToValueAtTime(420, time + 1.15);
  bp.Q.value = 0.8;

  const ng = ctx.createGain();
  ng.gain.setValueAtTime(0.0001, time);
  ng.gain.linearRampToValueAtTime(0.18 * power, time + 0.02);
  ng.gain.exponentialRampToValueAtTime(0.0001, time + 1.35);

  const panner = typeof ctx.createStereoPanner === 'function' ? ctx.createStereoPanner() : null;
  src.connect(bp);
  bp.connect(ng);
  if (panner) {
    panner.pan.value = pan;
    ng.connect(panner);
    panner.connect(dest);
  } else {
    ng.connect(dest);
  }
  src.start(time);
  src.stop(time + 1.4);
}

/** 4. 复古磁带倒带音效（Bar 80 悉尼彩蛋引子） */
function triggerTapeRewind(ctx, dest, noiseBuf, time) {
  const dur = 1.05;
  const src = ctx.createBufferSource();
  src.buffer = noiseBuf;
  const bp = ctx.createBiquadFilter();
  bp.type = 'bandpass';
  bp.Q.value = 3.5;
  bp.frequency.setValueAtTime(600, time);
  bp.frequency.exponentialRampToValueAtTime(4200, time + dur * 0.65);
  bp.frequency.exponentialRampToValueAtTime(420, time + dur);

  const g = ctx.createGain();
  g.gain.setValueAtTime(0.0001, time);
  g.gain.linearRampToValueAtTime(0.12, time + 0.14);
  g.gain.exponentialRampToValueAtTime(0.0001, time + dur);

  // 倒带磁头高频啸鸣
  const wh = ctx.createOscillator();
  wh.type = 'triangle';
  wh.frequency.setValueAtTime(480, time);
  wh.frequency.exponentialRampToValueAtTime(1680, time + dur * 0.58);
  wh.frequency.exponentialRampToValueAtTime(340, time + dur);
  const wg = ctx.createGain();
  wg.gain.setValueAtTime(0.0001, time);
  wg.gain.linearRampToValueAtTime(0.06, time + 0.12);
  wg.gain.exponentialRampToValueAtTime(0.0001, time + dur);

  src.connect(bp);
  bp.connect(g);
  g.connect(dest);
  wh.connect(wg);
  wg.connect(dest);

  src.start(time);
  src.stop(time + dur + 0.05);
  wh.start(time);
  wh.stop(time + dur + 0.05);
}

/** 5. 悉尼石板路冬日清脆脚步声 */
function triggerFootstep(ctx, dest, noiseBuf, time, pan = 0, heelBright = 1400) {
  const src = ctx.createBufferSource();
  src.buffer = noiseBuf;
  const bp = ctx.createBiquadFilter();
  bp.type = 'bandpass';
  bp.frequency.value = heelBright;
  bp.Q.value = 2.6;

  const g = ctx.createGain();
  g.gain.setValueAtTime(0.0001, time);
  g.gain.linearRampToValueAtTime(0.085, time + 0.005);
  g.gain.exponentialRampToValueAtTime(0.0001, time + 0.085);

  src.connect(bp);
  bp.connect(g);
  if (typeof ctx.createStereoPanner === 'function') {
    const p = ctx.createStereoPanner();
    p.pan.value = Math.max(-0.9, Math.min(0.9, pan));
    g.connect(p);
    p.connect(dest);
  } else {
    g.connect(dest);
  }
  src.start(time);
  src.stop(time + 0.1);
}

/** 6. 隐约老北京胡同鸽哨（温和气声双和音滑鸣） */
function triggerPigeonWhistle(ctx, dest, time) {
  const dur = 2.2;
  [1046.5, 1318.5].forEach((f, idx) => {
    const osc = ctx.createOscillator();
    osc.type = 'sine';
    osc.frequency.setValueAtTime(f * 0.96, time);
    osc.frequency.linearRampToValueAtTime(f * 1.02, time + dur * 0.5);
    osc.frequency.linearRampToValueAtTime(f * 0.98, time + dur);

    const g = ctx.createGain();
    g.gain.setValueAtTime(0.0001, time);
    g.gain.linearRampToValueAtTime(idx === 0 ? 0.032 : 0.022, time + 0.55);
    g.gain.exponentialRampToValueAtTime(0.0001, time + dur);
    osc.connect(g);
    g.connect(dest);
    osc.start(time);
    osc.stop(time + dur + 0.05);
  });
}

/**
 * 调度指定时间窗 `[windowStart, windowEnd)` 内的全部地域环境拟音
 * - 离线渲染传入 `[0, 174]` 一次性完整调度；
 * - 实时播放器传入当前播放头前方窗口实现零延迟跟拍同步。
 */
export function scheduleFoleyWindow(ctx, foleyDest, reverbDest, noiseBuffers, {
  windowStart = 0,
  windowEnd = 180,
  timeOffset = 0, // 实时播放时 audioCtxTime = timeOffset + filmTime；离线渲染时 timeOffset = 0
} = {}) {
  const inWin = (filmT) => filmT >= windowStart && filmT < windowEnd;
  const at = (filmT) => Math.max(0, timeOffset + filmT);

  // --- 开场（Bar 0–4）：手机消息提示音 ---
  if (inWin(barToTime(0.28))) triggerMessagePop(ctx, foleyDest, at(barToTime(0.28)), false);
  if (inWin(barToTime(1.72))) triggerMessagePop(ctx, foleyDest, at(barToTime(1.72)), true);

  // --- 第 1 幕（Bar 4–8）：新干线原创四音符报站铃 + 踩拍铁轨轻响 ---
  if (inWin(barToTime(4.06))) triggerShinkansenChime(ctx, reverbDest, at(barToTime(4.06)));
  if (inWin(barToTime(5.12))) triggerShinkansenChime(ctx, reverbDest, at(barToTime(5.12)));
  for (let b = 4.25; b < 7.6; b += 0.25) {
    const tRail = barToTime(b);
    if (inWin(tRail)) {
      const step = Math.round(b * 4) % 4;
      if (step === 0 || step === 1) {
        triggerRailClack(ctx, foleyDest, noiseBuffers.white, at(tRail), step === 0);
      }
    }
  }

  // --- 第 3 幕（Bar 11–15）：隅田川花火强拍轰鸣 ---
  const fireworks = [
    { bar: 12.0, pan: -0.35, power: 1.0 },
    { bar: 12.68, pan: 0.28, power: 1.15 },
    { bar: 13.25, pan: -0.15, power: 0.95 },
    { bar: 13.75, pan: 0.42, power: 1.1 },
    { bar: 14.2, pan: 0.0, power: 0.8 },
  ];
  for (const fw of fireworks) {
    const tFw = barToTime(fw.bar);
    if (inWin(tFw)) triggerFireworkBurst(ctx, foleyDest, noiseBuffers.pink, at(tFw), fw.pan, fw.power);
  }

  // --- 第 5 幕（Bar 19–23）：八広电车驶过呼啸 + 四季台历翻页滴答 ---
  const tTrain = barToTime(20.92);
  if (inWin(tTrain)) {
    scheduleNoiseBed(ctx, foleyDest, noiseBuffers.pink, {
      startTime: at(tTrain),
      endTime: at(barToTime(21.95)),
      fadeIn: 0.35,
      fadeOut: 0.45,
      gain: 0.15,
      filterType: 'bandpass',
      freqStart: 420,
      freqEnd: 1180,
      freqSweepStart: at(tTrain),
      freqSweepEnd: at(barToTime(21.45)),
      Q: 0.9,
    });
  }
  for (let p = 0; p < 5; p++) {
    const tFlip = barToTime(21.15 + p * 0.14);
    if (inWin(tFlip)) {
      triggerRailClack(ctx, foleyDest, noiseBuffers.white, at(tFlip), false);
    }
  }
  // 辣条“你来杭州，我请你吃西湖醋鱼！”漂浮对话气泡弹出时的清脆消息铃音（精准踩拍 Bar 21.82）
  if (inWin(barToTime(21.82))) {
    triggerMessagePop(ctx, reverbDest, at(barToTime(21.82)), false);
  }

  // --- 第 7 幕（Bar 28–31）：雨雾西湖细腻骤雨声 ---
  const tWestLakeRain = barToTime(27.95);
  if (inWin(tWestLakeRain)) {
    scheduleNoiseBed(ctx, foleyDest, noiseBuffers.pink, {
      startTime: at(tWestLakeRain),
      endTime: at(barToTime(31.05)),
      fadeIn: 0.75,
      fadeOut: 0.9,
      gain: 0.145,
      filterType: 'bandpass',
      freqStart: 2400,
      Q: 0.55,
    });
  }

  // --- 第 9 幕（Bar 36–39）：胡同上空隐约鸽哨 ---
  if (inWin(barToTime(36.8))) {
    triggerPigeonWhistle(ctx, reverbDest, at(barToTime(36.8)));
  }

  // --- 第 12 幕（Bar 50–54.5）：巢湖红石咀晚风与轻柔湖浪 ---
  const tChaohu = barToTime(50.0);
  if (inWin(tChaohu)) {
    scheduleNoiseBed(ctx, foleyDest, noiseBuffers.pink, {
      startTime: at(tChaohu),
      endTime: at(barToTime(54.8)),
      fadeIn: 1.0,
      fadeOut: 1.1,
      gain: 0.095,
      filterType: 'lowpass',
      freqStart: 780,
      waveLfoHz: 0.22,
      waveDepth: 0.04,
    });
  }

  // --- 第 13 幕（Bar 56–59）：江南图卷高铁轻响 + 杭州接上辣条清脆双铃 ---
  if (inWin(barToTime(56.42))) {
    triggerShinkansenChime(ctx, reverbDest, at(barToTime(56.42)));
  }
  if (inWin(barToTime(58.02))) {
    triggerMessagePop(ctx, reverbDest, at(barToTime(58.02)), false);
  }

  // --- 第 14 幕（Bar 59–63.4）：苏州高空酒店隔窗低通台风呼啸与闷响打窗雨 ---
  const tTyphoon = barToTime(59.0);
  if (inWin(tTyphoon)) {
    // 隔着全景厚玻璃的深沉低通台风呼啸 (480Hz 温暖闷响安全感)
    scheduleNoiseBed(ctx, foleyDest, noiseBuffers.pink, {
      startTime: at(tTyphoon),
      endTime: at(barToTime(63.45)),
      fadeIn: 0.8,
      fadeOut: 1.2,
      gain: 0.19,
      filterType: 'lowpass',
      freqStart: 540,
      freqEnd: 260,
      freqSweepStart: at(barToTime(62.4)),
      freqSweepEnd: at(barToTime(63.4)),
      Q: 1.2,
      waveLfoHz: 0.34,
      waveDepth: 0.055,
    });
    // 玻璃雨点密集柔和敲击纹理
    scheduleNoiseBed(ctx, foleyDest, noiseBuffers.white, {
      startTime: at(tTyphoon),
      endTime: at(barToTime(63.1)),
      fadeIn: 0.7,
      fadeOut: 1.0,
      gain: 0.065,
      filterType: 'bandpass',
      freqStart: 1350,
      Q: 0.9,
    });
  }

  // --- 第 15 幕（Bar 65.1–66.0）：永利黄金树升起璀璨竖琴滑音 + 港珠澳大桥海风 ---
  const tGoldGliss = barToTime(65.12);
  if (inWin(tGoldGliss)) {
    const scale = [67, 69, 71, 74, 76, 78, 79, 81, 83, 86, 88, 91];
    scale.forEach((m, idx) => {
      playHarp(ctx, reverbDest, at(tGoldGliss) + idx * 0.068, m, 1.8, 0.18, -0.5 + (idx / scale.length));
    });
  }
  const tHzmbWind = barToTime(66.15);
  if (inWin(tHzmbWind)) {
    scheduleNoiseBed(ctx, foleyDest, noiseBuffers.pink, {
      startTime: at(tHzmbWind),
      endTime: at(barToTime(68.1)),
      fadeIn: 0.55,
      fadeOut: 0.7,
      gain: 0.09,
      filterType: 'bandpass',
      freqStart: 920,
      Q: 0.65,
    });
  }

  // --- 第 17 幕（Bar 72.5–81.5）：深圳湾海浪 -> Bar 77.8 穿入望海翼落地窗瞬间低通切换为室内静谧 ---
  const tShekouSea = barToTime(72.5);
  if (inWin(tShekouSea)) {
    scheduleNoiseBed(ctx, foleyDest, noiseBuffers.pink, {
      startTime: at(tShekouSea),
      endTime: at(barToTime(81.8)),
      fadeIn: 1.0,
      fadeOut: 1.6,
      gain: 0.14,
      filterType: 'lowpass',
      freqStart: 2200,
      freqEnd: 290, // Bar 77.6 -> 78.55 穿窗瞬间高频彻底被玻璃隔绝，化作温暖静谧室内底噪！
      freqSweepStart: at(barToTime(77.6)),
      freqSweepEnd: at(barToTime(78.55)),
      Q: 0.75,
      waveLfoHz: 0.2,
      waveDepth: 0.045,
    });
  }
  // 蛇口跨时空重叠命运微光晶莹一响 (Bar 75.85)
  if (inWin(barToTime(75.85))) {
    playMusicBox(ctx, reverbDest, at(barToTime(75.85)), 91, 2.8, 0.22, 0);
    playMusicBox(ctx, reverbDest, at(barToTime(75.92)), 98, 2.6, 0.14, 0.15);
  }

  // --- 片尾彩蛋（Bar 83–90）：悉尼彩蛋复古倒带 + 大学钟楼钟声 + 两串交错冬日脚步声 + 擦肩命运微光 ---
  if (inWin(barToTime(83.04))) {
    triggerTapeRewind(ctx, foleyDest, noiseBuffers.pink, at(barToTime(83.04)));
  }
  if (inWin(barToTime(83.95))) {
    playImperialBell(ctx, reverbDest, at(barToTime(83.95)), 55, 3.4, 0.14, -0.3);
  }
  if (inWin(barToTime(84.85))) {
    playImperialBell(ctx, reverbDest, at(barToTime(84.85)), 62, 3.2, 0.11, 0.25);
  }
  // 两串错开的石板路冬日清脆脚步声（左->右十五，右->左辣条，于 Bar 86.0 正中交会）
  for (let i = 0; i < 12; i++) {
    const bBoy = 84.25 + i * 0.3;
    const uBoy = i / 11;
    if (inWin(barToTime(bBoy))) {
      triggerFootstep(ctx, foleyDest, noiseBuffers.white, at(barToTime(bBoy)), -0.75 + uBoy * 1.5, 1150);
    }
    const bGirl = 84.4 + i * 0.3;
    const uGirl = i / 11;
    if (inWin(barToTime(bGirl))) {
      triggerFootstep(ctx, foleyDest, noiseBuffers.white, at(barToTime(bGirl)), 0.75 - uGirl * 1.5, 1650);
    }
  }
  // Bar 86.0 擦肩瞬间极轻柔的金色命运微光铃音（精准呼应蛇口大阶梯重叠！）
  if (inWin(barToTime(86.0))) {
    playMusicBox(ctx, reverbDest, at(barToTime(86.0)), 91, 2.2, 0.18, 0);
  }
}
