/**
 * 梦幻童话管弦乐与地域原声乐器合成组 (`audio/voices.js`)
 *
 * 设计目标：
 * - 摒弃生硬电子合成音色，全部乐器均经过泛音塑形、柔性起振包络、低通空气柔化与音乐厅立体声混响；
 * - 100% 兼容实时 `AudioContext` 与离线 48kHz `OfflineAudioContext`，保证预览与最终 1080p MP4 音色完全一致。
 */

import { createRng } from '../src/beat/timeline.js';

export function midiToFreq(midi) {
  return 440 * (2 ** ((midi - 69) / 12));
}

/** 构造确定性种子立体声白噪声 / 粉红噪声缓冲（供雨声、海浪、台风、烟花与铁轨共用） */
export function createNoiseBuffers(ctx) {
  const sr = ctx.sampleRate;
  const len = Math.floor(sr * 4.0);
  const white = ctx.createBuffer(2, len, sr);
  const pink = ctx.createBuffer(2, len, sr);
  const rng = createRng(20260824);

  for (let ch = 0; ch < 2; ch++) {
    const wData = white.getChannelData(ch);
    const pData = pink.getChannelData(ch);
    let b0 = 0, b1 = 0, b2 = 0, b3 = 0, b4 = 0, b5 = 0, b6 = 0;
    for (let i = 0; i < len; i++) {
      const w = rng() * 2 - 1;
      wData[i] = w;
      b0 = 0.99886 * b0 + w * 0.0555179;
      b1 = 0.99332 * b1 + w * 0.0750759;
      b2 = 0.96900 * b2 + w * 0.1538520;
      b3 = 0.86650 * b3 + w * 0.3104856;
      b4 = 0.55000 * b4 + w * 0.5329522;
      b5 = -0.7616 * b5 - w * 0.0168980;
      pData[i] = (b0 + b1 + b2 + b3 + b4 + b5 + b6 + w * 0.5362) * 0.11;
      b6 = w * 0.115926;
    }
  }
  return { white, pink };
}

/** 算法生成温暖清透的音乐厅立体声脉冲混响（约 2.2 秒柔和空气尾韵） */
export function createHallReverb(ctx, durationSec = 2.25) {
  const sr = ctx.sampleRate;
  const len = Math.floor(sr * durationSec);
  const ir = ctx.createBuffer(2, len, sr);
  const rng = createRng(120887);

  for (let ch = 0; ch < 2; ch++) {
    const data = ir.getChannelData(ch);
    let lp = 0;
    const preDelay = Math.floor(sr * (ch === 0 ? 0.016 : 0.021));
    for (let i = 0; i < len; i++) {
      if (i < preDelay) {
        data[i] = 0;
        continue;
      }
      const u = (i - preDelay) / (len - preDelay);
      const decay = ((1 - u) ** 2.75) * Math.exp(-u * 2.4);
      const raw = (rng() * 2 - 1) * decay;
      // 柔和空气阻尼低通，避免刺耳金属感
      lp = lp * 0.62 + raw * 0.38;
      data[i] = lp * 0.68;
    }
  }

  const convolver = ctx.createConvolver();
  convolver.buffer = ir;
  return convolver;
}

/** 辅助：创建带声像定位的目标路由 */
function connectWithPan(ctx, node, dest, pan = 0) {
  if (typeof ctx.createStereoPanner === 'function' && Math.abs(pan) > 0.01) {
    const panner = ctx.createStereoPanner();
    panner.pan.value = Math.max(-1, Math.min(1, pan));
    node.connect(panner);
    panner.connect(dest);
    return panner;
  }
  node.connect(dest);
  return node;
}

const _transientCache = new WeakMap();

/** 缓存极短确定性木质/毛毡瞬态噪声样本（供钢琴琴槌与弹拨乐器拨弦使用，零内存抖动） */
function getTransientBuffer(ctx) {
  let buf = _transientCache.get(ctx);
  if (buf) return buf;
  const len = Math.max(256, Math.floor(ctx.sampleRate * 0.045));
  buf = ctx.createBuffer(1, len, ctx.sampleRate);
  const d = buf.getChannelData(0);
  const rng = createRng(991024);
  for (let i = 0; i < len; i++) {
    const u = i / len;
    d[i] = (rng() * 2 - 1) * ((1 - u) ** 2.6);
  }
  _transientCache.set(ctx, buf);
  return buf;
}

/** 叠加短促滤波瞬态（毛毡琴槌软击 / 木质拨片拨弦质感） */
function addAttackTransient(ctx, dest, time, { freq = 950, Q = 1.2, gain = 0.03, dur = 0.025, type = 'bandpass' } = {}) {
  const src = ctx.createBufferSource();
  src.buffer = getTransientBuffer(ctx);
  const flt = ctx.createBiquadFilter();
  flt.type = type;
  flt.frequency.setValueAtTime(freq, time);
  flt.Q.value = Q;
  const g = ctx.createGain();
  g.gain.setValueAtTime(0.0001, time);
  g.gain.linearRampToValueAtTime(gain, time + 0.003);
  g.gain.exponentialRampToValueAtTime(0.0001, time + dur);
  src.connect(flt);
  flt.connect(g);
  g.connect(dest);
  src.start(time);
  src.stop(time + dur + 0.01);
}

/** 1. 梦幻音乐会竖琴（童话琶音与华丽过渡滑音核心音色） */
export function playHarp(ctx, dest, time, midi, dur = 1.6, vel = 0.24, pan = 0) {
  const freq = midiToFreq(midi);
  const t0 = Math.max(0, time);

  const g = ctx.createGain();
  g.gain.setValueAtTime(0.0001, t0);
  g.gain.linearRampToValueAtTime(vel, t0 + 0.012);
  g.gain.exponentialRampToValueAtTime(vel * 0.36, t0 + 0.24);
  g.gain.exponentialRampToValueAtTime(0.0001, t0 + dur);

  const lpf = ctx.createBiquadFilter();
  lpf.type = 'lowpass';
  lpf.frequency.setValueAtTime(Math.min(7200, freq * 6.5), t0);
  lpf.frequency.exponentialRampToValueAtTime(Math.max(900, freq * 1.9), t0 + dur * 0.8);

  const osc1 = ctx.createOscillator();
  osc1.type = 'triangle';
  osc1.frequency.setValueAtTime(freq, t0);

  const osc2 = ctx.createOscillator();
  osc2.type = 'sine';
  osc2.frequency.setValueAtTime(freq * 2.0, t0);
  const g2 = ctx.createGain();
  g2.gain.setValueAtTime(0.28, t0);
  g2.gain.exponentialRampToValueAtTime(0.01, t0 + 0.35);

  osc1.connect(lpf);
  osc2.connect(g2);
  g2.connect(lpf);
  lpf.connect(g);
  connectWithPan(ctx, g, dest, pan);

  osc1.start(t0);
  osc2.start(t0);
  osc1.stop(t0 + dur + 0.05);
  osc2.stop(t0 + dur + 0.05);
}

/** 1b. 璀璨竖琴滑音扫弦（用于章节转场、杭州邀约起飞、黄金树升起与望海翼高潮） */
export function playHarpGlissando(ctx, dest, startTime, notes, { stepSec = 0.042, vel = 0.14, dur = 1.85, panStart = -0.5, panEnd = 0.5 } = {}) {
  notes.forEach((midi, i) => {
    const u = notes.length > 1 ? i / (notes.length - 1) : 0.5;
    const pan = panStart + (panEnd - panStart) * u;
    const v = vel * (0.78 + 0.34 * Math.sin(u * Math.PI));
    playHarp(ctx, dest, startTime + i * stepSec, midi, dur, v, pan);
  });
}

/** 2. 晶莹八音盒 / 钢片钟琴（开场、迪士尼奇幻夜、蛇口单音与悉尼俏皮收尾） */
export function playMusicBox(ctx, dest, time, midi, dur = 1.8, vel = 0.2, pan = 0) {
  const freq = midiToFreq(midi);
  const t0 = Math.max(0, time);

  const g = ctx.createGain();
  g.gain.setValueAtTime(0.0001, t0);
  g.gain.linearRampToValueAtTime(vel, t0 + 0.007);
  g.gain.exponentialRampToValueAtTime(vel * 0.28, t0 + 0.32);
  g.gain.exponentialRampToValueAtTime(0.0001, t0 + dur);

  const osc1 = ctx.createOscillator();
  osc1.type = 'sine';
  osc1.frequency.setValueAtTime(freq, t0);

  // 清澈微闪的高次钟琴泛音（约 3x 与 5.4x 微量点缀）
  const osc2 = ctx.createOscillator();
  osc2.type = 'sine';
  osc2.frequency.setValueAtTime(freq * 3.0, t0);
  const g2 = ctx.createGain();
  g2.gain.setValueAtTime(0.16, t0);
  g2.gain.exponentialRampToValueAtTime(0.001, t0 + 0.25);

  osc1.connect(g);
  osc2.connect(g2);
  g2.connect(g);
  connectWithPan(ctx, g, dest, pan);

  osc1.start(t0);
  osc2.start(t0);
  osc1.stop(t0 + dur + 0.05);
  osc2.stop(t0 + dur + 0.05);
}

/** 3. 温润毛毡钢琴（含毛毡琴槌轻击瞬态、立体声高低音键位分布与丝滑踏板延音） */
export function playFeltPiano(ctx, dest, time, midi, dur = 1.9, vel = 0.26, pan = 0) {
  const freq = midiToFreq(midi);
  const t0 = Math.max(0, time);
  // 自然钢琴键盘声场（低音微偏左，高音微偏右）
  const keyPan = Math.max(-0.75, Math.min(0.75, pan + (midi - 66) * 0.012));

  const lpf = ctx.createBiquadFilter();
  lpf.type = 'lowpass';
  lpf.frequency.setValueAtTime(Math.min(4600, freq * (3.0 + vel * 4.4)), t0);
  lpf.frequency.exponentialRampToValueAtTime(Math.max(460, freq * 1.35), t0 + dur);

  const bodyEq = ctx.createBiquadFilter();
  bodyEq.type = 'peaking';
  bodyEq.frequency.value = 340;
  bodyEq.Q.value = 0.9;
  bodyEq.gain.value = 2.2;

  const g = ctx.createGain();
  g.gain.setValueAtTime(0.0001, t0);
  g.gain.linearRampToValueAtTime(vel, t0 + 0.014);
  g.gain.exponentialRampToValueAtTime(vel * 0.48, t0 + 0.26);
  g.gain.exponentialRampToValueAtTime(0.0001, t0 + dur + 0.08);

  const osc1 = ctx.createOscillator();
  osc1.type = 'triangle';
  osc1.frequency.setValueAtTime(freq, t0);

  const osc2 = ctx.createOscillator();
  osc2.type = 'sine';
  osc2.frequency.setValueAtTime(freq * 2, t0);
  osc2.detune.setValueAtTime(1.6, t0);
  const g2 = ctx.createGain();
  g2.gain.setValueAtTime(0.22, t0);
  g2.gain.exponentialRampToValueAtTime(0.015, t0 + dur * 0.58);

  const osc3 = ctx.createOscillator();
  osc3.type = 'sine';
  osc3.frequency.setValueAtTime(freq * 0.5, t0);
  const g3 = ctx.createGain();
  g3.gain.setValueAtTime(midi > 54 ? 0.07 : 0.16, t0);

  osc1.connect(lpf);
  osc2.connect(g2);
  g2.connect(lpf);
  osc3.connect(g3);
  g3.connect(lpf);
  lpf.connect(bodyEq);
  bodyEq.connect(g);
  const outNode = connectWithPan(ctx, g, dest, keyPan);

  // 极轻柔毛毡琴槌敲击暖瞬态
  addAttackTransient(ctx, outNode, t0, {
    freq: Math.min(1300, Math.max(420, freq * 1.6)),
    Q: 0.9,
    gain: vel * 0.12,
    dur: 0.022,
    type: 'lowpass',
  });

  osc1.start(t0);
  osc2.start(t0);
  osc3.start(t0);
  osc1.stop(t0 + dur + 0.12);
  osc2.stop(t0 + dur + 0.12);
  osc3.stop(t0 + dur + 0.12);
}

/** 4. 电影级三声部温暖室内乐弦乐群（木质琴体共振峰滤波 + 动态弓压起振 + 丝滑揉弦） */
export function playBowedString(ctx, dest, time, midi, dur = 1.8, vel = 0.16, { pan = 0, bright = 2200, attack = 0.24, vibratoDepth = 5.5 } = {}) {
  const freq = midiToFreq(midi);
  const t0 = Math.max(0, time);
  const att = Math.min(attack, dur * 0.38);
  const rel = Math.min(0.52, dur * 0.36);

  const g = ctx.createGain();
  g.gain.setValueAtTime(0.0001, t0);
  g.gain.linearRampToValueAtTime(vel * 0.88, t0 + att);
  g.gain.linearRampToValueAtTime(vel * 0.96, t0 + Math.max(att + 0.06, dur * 0.56));
  g.gain.setValueAtTime(vel * 0.86, t0 + Math.max(att + 0.08, dur - rel));
  g.gain.exponentialRampToValueAtTime(0.0001, t0 + dur + 0.24);

  // 动态运弓低通滤波器（起弓柔和温润，中段渐亮如歌，收弓丝滑回落）
  const lpf = ctx.createBiquadFilter();
  lpf.type = 'lowpass';
  lpf.Q.value = 0.72;
  const maxCut = Math.min(bright, freq * 3.8 + 680);
  lpf.frequency.setValueAtTime(Math.max(420, maxCut * 0.52), t0);
  lpf.frequency.exponentialRampToValueAtTime(maxCut, t0 + att + 0.14);
  lpf.frequency.exponentialRampToValueAtTime(Math.max(380, maxCut * 0.62), t0 + dur + 0.18);

  // 木质弦乐琴体温暖共振峰（290Hz 醇厚胸腔感，彻底消除电子锯齿尖刺）
  const bodyFormant = ctx.createBiquadFilter();
  bodyFormant.type = 'peaking';
  bodyFormant.frequency.value = 290;
  bodyFormant.Q.value = 1.0;
  bodyFormant.gain.value = 3.0;

  // 三声部群奏（主三角暖芯 + 左右微失谐锯齿泛音层）
  const oscMid = ctx.createOscillator();
  oscMid.type = 'triangle';
  oscMid.frequency.setValueAtTime(freq, t0);
  const midGain = ctx.createGain();
  midGain.gain.value = 0.52;

  const oscA = ctx.createOscillator();
  oscA.type = 'sawtooth';
  oscA.frequency.setValueAtTime(freq, t0);
  oscA.detune.setValueAtTime(-6.5, t0);
  const gA = ctx.createGain();
  gA.gain.value = 0.36;

  const oscB = ctx.createOscillator();
  oscB.type = 'sawtooth';
  oscB.frequency.setValueAtTime(freq, t0);
  oscB.detune.setValueAtTime(6.5, t0);
  const gB = ctx.createGain();
  gB.gain.value = 0.36;

  // 延迟切入的丝滑揉弦颤音（5.1 Hz）
  const lfo = ctx.createOscillator();
  lfo.type = 'sine';
  lfo.frequency.setValueAtTime(5.1, t0);
  const lfoGain = ctx.createGain();
  lfoGain.gain.setValueAtTime(0.001, t0);
  lfoGain.gain.linearRampToValueAtTime(vibratoDepth, t0 + att + 0.24);
  lfo.connect(lfoGain);
  lfoGain.connect(oscMid.detune);
  lfoGain.connect(oscA.detune);
  lfoGain.connect(oscB.detune);

  oscMid.connect(midGain);
  midGain.connect(lpf);
  oscA.connect(gA);
  gA.connect(lpf);
  oscB.connect(gB);
  gB.connect(lpf);

  lpf.connect(bodyFormant);
  bodyFormant.connect(g);
  connectWithPan(ctx, g, dest, pan);

  oscMid.start(t0);
  oscA.start(t0);
  oscB.start(t0);
  lfo.start(t0);
  const stopAt = t0 + dur + 0.28;
  oscMid.stop(stopAt);
  oscA.stop(stopAt);
  oscB.stop(stopAt);
  lfo.stop(stopAt);
}

/** 5. 清透长笛 / 江南竹笛（空气感气声 + 柔美高音旋律） */
export function playFlute(ctx, dest, time, midi, dur = 1.2, vel = 0.17, { pan = 0, bamboo = false } = {}) {
  const freq = midiToFreq(midi);
  const t0 = Math.max(0, time);
  const att = Math.min(0.12, dur * 0.25);

  const g = ctx.createGain();
  g.gain.setValueAtTime(0.0001, t0);
  g.gain.linearRampToValueAtTime(vel, t0 + att);
  g.gain.setValueAtTime(vel * 0.88, t0 + Math.max(att + 0.04, dur - 0.2));
  g.gain.exponentialRampToValueAtTime(0.0001, t0 + dur + 0.08);

  const osc = ctx.createOscillator();
  osc.type = 'sine';
  osc.frequency.setValueAtTime(freq * (bamboo ? 0.992 : 1.0), t0);
  if (bamboo) {
    // 江南竹笛细腻倚音上滑
    osc.frequency.exponentialRampToValueAtTime(freq, t0 + 0.055);
  }

  const osc2 = ctx.createOscillator();
  osc2.type = 'triangle';
  osc2.frequency.setValueAtTime(freq * 2, t0);
  const g2 = ctx.createGain();
  g2.gain.value = bamboo ? 0.16 : 0.07;

  const lfo = ctx.createOscillator();
  lfo.frequency.value = bamboo ? 5.8 : 4.8;
  const lfoG = ctx.createGain();
  lfoG.gain.setValueAtTime(0, t0);
  lfoG.gain.linearRampToValueAtTime(bamboo ? 9 : 5, t0 + att + 0.15);
  lfo.connect(lfoG);
  lfoG.connect(osc.detune);

  osc.connect(g);
  osc2.connect(g2);
  g2.connect(g);
  connectWithPan(ctx, g, dest, pan);

  osc.start(t0);
  osc2.start(t0);
  lfo.start(t0);
  osc.stop(t0 + dur + 0.1);
  osc2.stop(t0 + dur + 0.1);
  lfo.stop(t0 + dur + 0.1);
}

/** 6. 温润古琴泛音 / 江南古筝（第 6、7 幕杭州水墨神韵） */
export function playGuqin(ctx, dest, time, midi, dur = 2.4, vel = 0.22, { pan = 0, harmonic = true } = {}) {
  const freq = midiToFreq(midi);
  const t0 = Math.max(0, time);

  const g = ctx.createGain();
  g.gain.setValueAtTime(0.0001, t0);
  g.gain.linearRampToValueAtTime(vel, t0 + 0.015);
  g.gain.exponentialRampToValueAtTime(vel * 0.32, t0 + 0.55);
  g.gain.exponentialRampToValueAtTime(0.0001, t0 + dur);

  const osc = ctx.createOscillator();
  osc.type = harmonic ? 'sine' : 'triangle';
  osc.frequency.setValueAtTime(harmonic ? freq : freq * 0.988, t0);
  if (!harmonic) {
    osc.frequency.exponentialRampToValueAtTime(freq, t0 + 0.09);
  }

  const lpf = ctx.createBiquadFilter();
  lpf.type = 'lowpass';
  lpf.frequency.setValueAtTime(harmonic ? 3600 : 2800, t0);
  lpf.frequency.exponentialRampToValueAtTime(850, t0 + dur);

  osc.connect(lpf);
  lpf.connect(g);
  const outNode = connectWithPan(ctx, g, dest, pan);
  // 丝弦指尖拨响微瞬态
  addAttackTransient(ctx, outNode, t0, { freq: harmonic ? 2400 : 1200, Q: 1.6, gain: vel * 0.14, dur: 0.018 });

  osc.start(t0);
  osc.stop(t0 + dur + 0.06);
}

/** 7. 脆亮三味线 / 京韵三弦（含拨片木腔清脆瞬态，第 3 幕隅田川花火 & 第 9 幕老北京胡同铜锅） */
export function playPluckedLute(ctx, dest, time, midi, dur = 0.45, vel = 0.22, pan = 0) {
  const freq = midiToFreq(midi);
  const t0 = Math.max(0, time);

  const bp = ctx.createBiquadFilter();
  bp.type = 'bandpass';
  bp.frequency.setValueAtTime(Math.min(3400, freq * 2.4), t0);
  bp.Q.value = 1.6;

  const g = ctx.createGain();
  g.gain.setValueAtTime(0.0001, t0);
  g.gain.linearRampToValueAtTime(vel, t0 + 0.005);
  g.gain.exponentialRampToValueAtTime(0.0001, t0 + dur);

  const osc = ctx.createOscillator();
  osc.type = 'sawtooth';
  osc.frequency.setValueAtTime(freq * 1.022, t0);
  osc.frequency.exponentialRampToValueAtTime(freq, t0 + 0.025);

  osc.connect(bp);
  bp.connect(g);
  const outNode = connectWithPan(ctx, g, dest, pan);
  addAttackTransient(ctx, outNode, t0, { freq: 2100, Q: 2.0, gain: vel * 0.24, dur: 0.016 });
  osc.start(t0);
  osc.stop(t0 + dur + 0.04);
}

/** 8. 帝都编钟与宫廷大鼓（第 8 幕故宫中轴线） */
export function playImperialBell(ctx, dest, time, midi, dur = 2.6, vel = 0.2, pan = 0) {
  const freq = midiToFreq(midi);
  const t0 = Math.max(0, time);
  const ratios = [1.0, 2.02, 2.76, 4.18];
  const amps = [1.0, 0.42, 0.22, 0.1];

  const master = ctx.createGain();
  master.gain.setValueAtTime(0.0001, t0);
  master.gain.linearRampToValueAtTime(vel, t0 + 0.01);
  master.gain.exponentialRampToValueAtTime(0.0001, t0 + dur);
  connectWithPan(ctx, master, dest, pan);

  ratios.forEach((rat, idx) => {
    const osc = ctx.createOscillator();
    osc.type = 'sine';
    osc.frequency.setValueAtTime(freq * rat, t0);
    const pg = ctx.createGain();
    pg.gain.setValueAtTime(amps[idx], t0);
    pg.gain.exponentialRampToValueAtTime(0.001, t0 + dur / (1 + idx * 0.7));
    osc.connect(pg);
    pg.connect(master);
    osc.start(t0);
    osc.stop(t0 + dur + 0.05);
  });
}

export function playPalaceDrum(ctx, dest, time, vel = 0.34) {
  const t0 = Math.max(0, time);
  const osc = ctx.createOscillator();
  osc.type = 'sine';
  osc.frequency.setValueAtTime(118, t0);
  osc.frequency.exponentialRampToValueAtTime(48, t0 + 0.28);

  const g = ctx.createGain();
  g.gain.setValueAtTime(0.0001, t0);
  g.gain.linearRampToValueAtTime(vel, t0 + 0.01);
  g.gain.exponentialRampToValueAtTime(0.0001, t0 + 0.65);

  osc.connect(g);
  g.connect(dest);
  osc.start(t0);
  osc.stop(t0 + 0.7);
}

/** 9. 暖调巴萨诺瓦尼龙弦吉他 / 民谣木吉他（第 11 幕合肥 & 第 14 幕澳门） */
export function playNylonGuitar(ctx, dest, time, midi, dur = 0.9, vel = 0.22, pan = 0) {
  const freq = midiToFreq(midi);
  const t0 = Math.max(0, time);

  const lpf = ctx.createBiquadFilter();
  lpf.type = 'lowpass';
  lpf.frequency.setValueAtTime(Math.min(3000, freq * 4.5), t0);
  lpf.frequency.exponentialRampToValueAtTime(Math.max(420, freq * 1.5), t0 + dur);

  const g = ctx.createGain();
  g.gain.setValueAtTime(0.0001, t0);
  g.gain.linearRampToValueAtTime(vel, t0 + 0.01);
  g.gain.exponentialRampToValueAtTime(vel * 0.35, t0 + 0.16);
  g.gain.exponentialRampToValueAtTime(0.0001, t0 + dur);

  const osc = ctx.createOscillator();
  osc.type = 'triangle';
  osc.frequency.setValueAtTime(freq, t0);
  const osc2 = ctx.createOscillator();
  osc2.type = 'sawtooth';
  osc2.frequency.setValueAtTime(freq, t0);
  const g2 = ctx.createGain();
  g2.gain.value = 0.18;

  osc.connect(lpf);
  osc2.connect(g2);
  g2.connect(lpf);
  lpf.connect(g);
  const outNode = connectWithPan(ctx, g, dest, pan);
  addAttackTransient(ctx, outNode, t0, { freq: 1450, Q: 1.4, gain: vel * 0.14, dur: 0.018 });

  osc.start(t0);
  osc2.start(t0);
  osc.stop(t0 + dur + 0.05);
  osc2.stop(t0 + dur + 0.05);
}

/** 10. 温暖都市电钢琴 Rhodes（第 2 幕涩谷霓虹夜） */
export function playElectricPiano(ctx, dest, time, midi, dur = 1.4, vel = 0.22, pan = 0) {
  const freq = midiToFreq(midi);
  const t0 = Math.max(0, time);

  const g = ctx.createGain();
  g.gain.setValueAtTime(0.0001, t0);
  g.gain.linearRampToValueAtTime(vel, t0 + 0.012);
  g.gain.exponentialRampToValueAtTime(vel * 0.42, t0 + 0.25);
  g.gain.exponentialRampToValueAtTime(0.0001, t0 + dur);

  const carrier = ctx.createOscillator();
  carrier.type = 'sine';
  carrier.frequency.setValueAtTime(freq, t0);

  const tine = ctx.createOscillator();
  tine.type = 'sine';
  tine.frequency.setValueAtTime(freq * 4.0, t0);
  const tineG = ctx.createGain();
  tineG.gain.setValueAtTime(0.18, t0);
  tineG.gain.exponentialRampToValueAtTime(0.001, t0 + 0.14);

  carrier.connect(g);
  tine.connect(tineG);
  tineG.connect(g);
  connectWithPan(ctx, g, dest, pan);

  carrier.start(t0);
  tine.start(t0);
  carrier.stop(t0 + dur + 0.05);
  tine.stop(t0 + dur + 0.05);
}
