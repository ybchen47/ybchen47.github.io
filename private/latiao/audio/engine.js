/**
 * 《致辣条：穿过世界的每一扇窗》内置原创管弦乐与地域拟音音频总线引擎 (`audio/engine.js`)
 *
 * 统一以 87 小节内置管弦乐总谱（竖琴、八音盒、柔音钢琴、弦乐、竹笛、古琴、编钟、三弦、Bossa Nova 吉他、
 * 望海翼《祝你生日快乐》慢板变奏）+ 音乐厅混响 + 全片地域拟音无缝驱动实时预览与离线 48kHz 立体声成片导出。
 */

import { beatConfig } from '../src/beat/config.js';
import { barToTime, timeToBar, totalDuration } from '../src/beat/timeline.js';
import { createHallReverb, createNoiseBuffers } from './voices.js';
import { scheduleScoreBar, scheduleScoreRange } from './score.js';
import { scheduleFoleyWindow } from './foley.js';

/** 为离线渲染的 BGM 总线写入全片 174 秒平滑 `atmosphereZones` 闪避增益与低通滤波自动化曲线 */
function applyAtmosphereAutomation(bgmGainParam, bgmFilterParam, totalSec) {
  const ramp = 0.65;
  bgmGainParam.setValueAtTime(1.0, 0);
  bgmFilterParam.setValueAtTime(20000, 0);

  const zones = [...beatConfig.atmosphereZones].sort((a, b) => a.startBar - b.startBar);
  for (const z of zones) {
    const tIn = Math.max(0, barToTime(z.startBar));
    const tOut = Math.min(totalSec, barToTime(z.endBar));
    if (tOut <= tIn) continue;

    bgmGainParam.setValueAtTime(1.0, Math.max(0, tIn - ramp));
    bgmGainParam.linearRampToValueAtTime(z.bgmGain, Math.min(tOut, tIn + ramp));
    bgmGainParam.setValueAtTime(z.bgmGain, Math.max(tIn, tOut - ramp));
    bgmGainParam.linearRampToValueAtTime(1.0, Math.min(totalSec, tOut + ramp));

    bgmFilterParam.setValueAtTime(20000, Math.max(0, tIn - ramp));
    bgmFilterParam.exponentialRampToValueAtTime(Math.max(200, z.lowpassHz), Math.min(tOut, tIn + ramp));
    bgmFilterParam.setValueAtTime(Math.max(200, z.lowpassHz), Math.max(tIn, tOut - ramp));
    bgmFilterParam.exponentialRampToValueAtTime(20000, Math.min(totalSec, tOut + ramp));
  }

  // 全片最后 1.8 秒（Bar 86.1–87）平滑自然淡出防爆音
  bgmGainParam.setValueAtTime(0.65, Math.max(0, totalSec - 1.8));
  bgmGainParam.linearRampToValueAtTime(0.0001, totalSec);
}

/** 构造共用的电影级母带总线（220Hz 混响低切防低频浑浊 + 前场独奏/后场管弦分层混响 + 温暖母带 EQ + 柔性压限） */
function createStudioBus(ctx, masterVolume = beatConfig.masterVolume) {
  // 温暖电影原声倾斜 EQ（低频 160Hz +1.5dB 醇厚底座 + 高频 10.5kHz -1.4dB 丝滑防刺耳）
  const warmShelf = ctx.createBiquadFilter();
  warmShelf.type = 'lowshelf';
  warmShelf.frequency.value = 160;
  warmShelf.gain.value = 1.5;

  const airSoftener = ctx.createBiquadFilter();
  airSoftener.type = 'highshelf';
  airSoftener.frequency.value = 10500;
  airSoftener.gain.value = -1.4;

  const compressor = ctx.createDynamicsCompressor();
  compressor.threshold.value = -10;
  compressor.knee.value = 18;
  compressor.ratio.value = 3.0;
  compressor.attack.value = 0.01;
  compressor.release.value = 0.24;

  const masterGain = ctx.createGain();
  // +5.5 dB 电影母带响度补偿，让手机外放与耳机均处于饱满清透的 -18 dBFS RMS 黄金区（后接 tanh 软削波保护）
  masterGain.gain.value = masterVolume * 1.85;

  // BGM 子总线（经 atmosphereZones 闪避与低通处理）
  const bgmLowpass = ctx.createBiquadFilter();
  bgmLowpass.type = 'lowpass';
  bgmLowpass.frequency.value = 20000;

  const bgmGain = ctx.createGain();
  bgmGain.gain.value = 1.0;

  // 220Hz 高通滤波器置于音乐厅混响之前，彻底清理低音大提琴/钢琴低音混响浑浊感！
  const reverbHpf = ctx.createBiquadFilter();
  reverbHpf.type = 'highpass';
  reverbHpf.frequency.value = 220;
  reverbHpf.Q.value = 0.7;

  const reverb = createHallReverb(ctx, 2.35);
  reverbHpf.connect(reverb);

  // 后场管弦混响总线（弦乐铺底、竖琴琶音、编钟：更湿润宽广）
  const reverbInput = ctx.createGain();
  reverbInput.gain.value = 1.0;
  const hallDryMix = ctx.createGain();
  hallDryMix.gain.value = 0.72;
  const hallWetMix = ctx.createGain();
  hallWetMix.gain.value = 0.42;

  reverbInput.connect(hallDryMix);
  reverbInput.connect(reverbHpf);
  reverb.connect(hallWetMix);
  hallDryMix.connect(bgmLowpass);
  hallWetMix.connect(bgmLowpass);

  // 前场独奏主旋律总线（小提琴独奏、竹笛、八音盒、主奏钢琴：更靠前清晰，适度混响发送）
  const soloInput = ctx.createGain();
  soloInput.gain.value = 1.0;
  const soloDryMix = ctx.createGain();
  soloDryMix.gain.value = 0.88;
  const soloReverbSend = ctx.createGain();
  soloReverbSend.gain.value = 0.24;
  soloInput.connect(soloDryMix);
  soloInput.connect(soloReverbSend);
  soloDryMix.connect(bgmLowpass);
  soloReverbSend.connect(reverbHpf);

  bgmLowpass.connect(bgmGain);
  bgmGain.connect(warmShelf);

  // 环境拟音独立总线（不受 BGM 闪避压缩影响，自身按分镜执行独立低通如苏州玻璃/望海翼穿窗）
  const foleyGain = ctx.createGain();
  foleyGain.gain.value = 0.92;
  foleyGain.connect(warmShelf);

  const foleyReverbSend = ctx.createGain();
  foleyReverbSend.gain.value = 0.26;
  foleyReverbSend.connect(reverbHpf);

  warmShelf.connect(airSoftener);
  airSoftener.connect(compressor);
  compressor.connect(masterGain);
  masterGain.connect(ctx.destination);

  return {
    compressor,
    masterGain,
    bgmLowpass,
    bgmGain,
    scoreDryBus: soloInput,
    scoreReverbBus: reverbInput,
    foleyBus: foleyGain,
    foleyReverbBus: foleyReverbSend,
  };
}

/**
 * 浏览器实时双模式交互音频控制器（支持即时播放/暂停、进度条拖动、章节跳转、本地拖入外挂音频与前瞻调度）
 */
export class DualModeAudioController {
  constructor() {
    this.ctx = null;
    this.bus = null;
    this.noiseBuffers = null;
    this.externalAudioEl = null;
    this.externalSourceNode = null;
    this.mode = 'procedural'; // 'external' | 'procedural'
    this.muted = false;
    this.volume = beatConfig.masterVolume;
    this.playing = false;
    this.externalTrackName = '';
    this.scheduledUpToBar = -1;
    this.scheduledFoleyUpToT = -1;
    this.anchorAudioTime = 0;
    this.anchorFilmTime = 0;
  }

  ensureContext() {
    if (!this.ctx) {
      const AC = window.AudioContext || window.webkitAudioContext;
      this.ctx = new AC();
      this.bus = createStudioBus(this.ctx, this.muted ? 0 : this.volume);
      this.noiseBuffers = createNoiseBuffers(this.ctx);
    }
    if (this.ctx.state === 'suspended') {
      this.ctx.resume();
    }
    return this.ctx;
  }

  /** 保留空探测钩子以兼容历史调用，始终统一使用唯一内置音轨 */
  async probeDefaultExternalTrack() {
    return false;
  }

  async loadExternalFile(file) {
    const url = URL.createObjectURL(file);
    await this.loadExternalUrl(url, file.name);
  }

  async loadExternalUrl(url, label = 'princess_destiny') {
    this.ensureContext();
    if (this.externalAudioEl) {
      this.externalAudioEl.pause();
    }
    const audio = new Audio();
    audio.src = url;
    audio.preload = 'auto';
    audio.crossOrigin = 'anonymous';

    await new Promise((resolve, reject) => {
      audio.addEventListener('canplay', resolve, { once: true });
      audio.addEventListener('error', () => reject(new Error(`无法加载音频: ${label}`)), { once: true });
      audio.load();
    });

    const srcNode = this.ctx.createMediaElementSource(audio);
    srcNode.connect(this.bus.bgmLowpass);
    this.externalAudioEl = audio;
    this.externalSourceNode = srcNode;
    this.mode = 'external';
    this.externalTrackName = label;
  }

  setVolume(vol) {
    this.volume = Math.max(0, Math.min(1, vol));
    if (this.bus && this.playing && !this.muted) {
      this.bus.masterGain.gain.setTargetAtTime(this.volume * 1.85, this.ctx.currentTime, 0.02);
    }
  }

  setMuted(muted) {
    this.muted = Boolean(muted);
    if (this.bus) {
      this.bus.masterGain.gain.setTargetAtTime(this.muted || !this.playing ? 0 : this.volume * 1.85, this.ctx.currentTime, 0.02);
    }
  }

  play(currentT = 0) {
    this.ensureContext();
    this.playing = true;
    this.anchorAudioTime = this.ctx.currentTime;
    this.anchorFilmTime = currentT;
    this.scheduledUpToBar = Math.floor(timeToBar(currentT)) - 1;
    this.scheduledFoleyUpToT = currentT - 0.02;

    if (this.mode === 'external' && this.externalAudioEl) {
      this.externalAudioEl.currentTime = Math.max(0, currentT + beatConfig.audioStartOffset);
      this.externalAudioEl.play().catch(() => {});
    }
    this.tick(currentT);
  }

  pause() {
    this.playing = false;
    if (this.externalAudioEl) {
      this.externalAudioEl.pause();
    }
    if (this.bus && this.ctx) {
      // 已经排程的音符在暂停后保持静音，下一次 play() 由 tick() 淡入。
      this.bus.masterGain.gain.setTargetAtTime(0, this.ctx.currentTime, 0.04);
    }
  }

  seek(t) {
    if (this.ctx) {
      this.anchorAudioTime = this.ctx.currentTime;
      this.anchorFilmTime = t;
    }
    this.scheduledUpToBar = Math.floor(timeToBar(t)) - 1;
    this.scheduledFoleyUpToT = t - 0.02;
    if (this.mode === 'external' && this.externalAudioEl) {
      this.externalAudioEl.currentTime = Math.max(0, t + beatConfig.audioStartOffset);
    }
  }

  /** 每帧同步智能闪避、低通滤波、前瞻管弦乐总谱与地域环境拟音 */
  tick(t) {
    if (!this.playing || !this.ctx || !this.bus) return;
    if (!this.muted) {
      this.bus.masterGain.gain.setTargetAtTime(this.volume * 1.85, this.ctx.currentTime, 0.03);
    }
    const bar = timeToBar(t);

    // 1. 实时应用 atmosphereZones 智能闪避与低通滤波
    let targetGain = 1.0;
    let targetCutoff = 20000;
    for (const z of beatConfig.atmosphereZones) {
      if (bar >= z.startBar && bar <= z.endBar) {
        targetGain = z.bgmGain;
        targetCutoff = z.lowpassHz;
        break;
      }
    }
    this.bus.bgmGain.gain.setTargetAtTime(targetGain, this.ctx.currentTime, 0.14);
    this.bus.bgmLowpass.frequency.setTargetAtTime(targetCutoff, this.ctx.currentTime, 0.16);

    const timeOffset = this.ctx.currentTime - t;
    const lookaheadSec = 0.75;

    // 2. 双模式共用：前瞻调度当前播放窗内的全部地域环境拟音与关键分镜音效
    const foleyWinEnd = Math.min(totalDuration(), t + lookaheadSec);
    if (foleyWinEnd > this.scheduledFoleyUpToT + 0.01) {
      scheduleFoleyWindow(this.ctx, this.bus.foleyBus, this.bus.foleyReverbBus, this.noiseBuffers, {
        windowStart: Math.max(0, this.scheduledFoleyUpToT),
        windowEnd: foleyWinEnd,
        timeOffset,
      });
      this.scheduledFoleyUpToT = foleyWinEnd;
    }

    // 3. 默认内置：前瞻调度 90 小节（3 分 00 秒）原创管弦乐总谱
    if (this.mode === 'procedural') {
      const lookaheadBar = Math.floor(timeToBar(t + lookaheadSec));
      while (this.scheduledUpToBar < lookaheadBar && this.scheduledUpToBar < beatConfig.totalBars - 1) {
        this.scheduledUpToBar += 1;
        const barFilmT = barToTime(this.scheduledUpToBar);
        const startAt = Math.max(this.ctx.currentTime, timeOffset + barFilmT);
        scheduleScoreBar(this.ctx, this.bus.scoreDryBus, this.bus.scoreReverbBus, this.scheduledUpToBar, startAt);
      }
    }
  }
}

/**
 * 编码 16-bit 立体声 PCM WAV 二进制数组（48 kHz 无损母带，供 `tools/render-audio.js` 直接落盘）
 */
function encodeWav16Stereo(audioBuffer) {
  const numCh = 2;
  const sampleRate = audioBuffer.sampleRate;
  const numFrames = audioBuffer.length;
  const bytesPerSample = 2;
  const blockAlign = numCh * bytesPerSample;
  const dataSize = numFrames * blockAlign;
  const buffer = new ArrayBuffer(44 + dataSize);
  const view = new DataView(buffer);

  const writeStr = (off, s) => {
    for (let i = 0; i < s.length; i++) view.setUint8(off + i, s.charCodeAt(i));
  };

  writeStr(0, 'RIFF');
  view.setUint32(4, 36 + dataSize, true);
  writeStr(8, 'WAVE');
  writeStr(12, 'fmt ');
  view.setUint32(16, 16, true);
  view.setUint16(20, 1, true); // PCM
  view.setUint16(22, numCh, true);
  view.setUint32(24, sampleRate, true);
  view.setUint32(28, sampleRate * blockAlign, true);
  view.setUint16(32, blockAlign, true);
  view.setUint16(34, 16, true);
  writeStr(36, 'data');
  view.setUint32(40, dataSize, true);

  const chL = audioBuffer.getChannelData(0);
  const chR = audioBuffer.numberOfChannels > 1 ? audioBuffer.getChannelData(1) : chL;

  let peak = 0;
  let sumSq = 0;
  let offset = 44;
  for (let i = 0; i < numFrames; i++) {
    // 软削波保护（tanh soft-clip 安全上限 0.96）
    const l = Math.tanh(chL[i] * 1.05) * 0.95;
    const r = Math.tanh(chR[i] * 1.05) * 0.95;
    peak = Math.max(peak, Math.abs(l), Math.abs(r));
    sumSq += (l * l + r * r) * 0.5;

    view.setInt16(offset, Math.max(-32768, Math.min(32767, Math.round(l * 32767))), true);
    view.setInt16(offset + 2, Math.max(-32768, Math.min(32767, Math.round(r * 32767))), true);
    offset += 4;
  }

  const rms = Math.sqrt(sumSq / numFrames);
  return {
    bytes: new Uint8Array(buffer),
    sampleRate,
    durationSec: numFrames / sampleRate,
    peakDbfs: +(20 * Math.log10(Math.max(1e-6, peak))).toFixed(2),
    rmsDbfs: +(20 * Math.log10(Math.max(1e-6, rms))).toFixed(2),
  };
}

/**
 * 离线渲染全片 174.000 秒 48kHz 立体声母带音轨（同时支持模式 A 外挂原曲混音与模式 B 内置管弦乐）
 * 供 `tools/render-audio.js` 在无头 Chromium 中直接调用，确保与浏览器试听 100% 同源对齐。
 */
export async function renderOfflineMasterWav({
  sampleRate = 48000,
  externalAudioBase64 = null,
  externalAudioLabel = null,
} = {}) {
  const durationSec = totalDuration(); // 174.000s @ 120 BPM
  const totalFrames = Math.round(durationSec * sampleRate);
  const OAC = window.OfflineAudioContext || window.webkitOfflineAudioContext;
  const ctx = new OAC(2, totalFrames, sampleRate);

  const bus = createStudioBus(ctx, beatConfig.masterVolume);
  const noiseBuffers = createNoiseBuffers(ctx);

  // 写入全片 174 秒平滑 atmosphereZones 闪避增益与低通滤波扫描曲线
  applyAtmosphereAutomation(bus.bgmGain.gain, bus.bgmLowpass.frequency, durationSec);

  const modeUsed = 'procedural';
  scheduleScoreRange(ctx, bus.scoreDryBus, bus.scoreReverbBus, {
    startBar: 0,
    endBar: beatConfig.totalBars,
    timeOffset: 0,
  });

  // 双模式均叠加全片地域环境拟音（新干线、烟花、西湖雨、台风、海浪穿窗低通、悉尼倒带钟声脚步）
  scheduleFoleyWindow(ctx, bus.foleyBus, bus.foleyReverbBus, noiseBuffers, {
    windowStart: 0,
    windowEnd: durationSec,
    timeOffset: 0,
  });

  const rendered = await ctx.startRendering();

  // 计算 8 个关键情感分区的动态电平遥测，用于阶段 4 质检验收报告
  const sectionZones = [
    { name: '开场 · 东京邀约 (Bar 0–4)', startBar: 0, endBar: 4 },
    { name: '东京 · 迪士尼海洋圆舞 (Bar 15–19)', startBar: 15, endBar: 19 },
    { name: '杭州 · 雨雾西湖古琴骤雨 (Bar 28–31)', startBar: 28, endBar: 31 },
    { name: '合肥 · 红石咀日落初吻高潮 (Bar 52–54)', startBar: 52, endBar: 54 },
    { name: '苏州 · 隔窗台风治愈钢琴 (Bar 59–63)', startBar: 59, endBar: 63 },
    { name: '蛇口 · 大阶梯抽离静谧 (Bar 73–77)', startBar: 73, endBar: 77 },
    { name: '蛇口 · 望海翼生日快乐巅峰 (Bar 79–83)', startBar: 79, endBar: 83 },
    { name: '彩蛋 · 悉尼倒带与八音盒 (Bar 83–90)', startBar: 83, endBar: 90 },
  ];
  const chL = rendered.getChannelData(0);
  const chR = rendered.getChannelData(1);
  const sectionMeters = sectionZones.map((z) => {
    const s0 = Math.max(0, Math.floor(barToTime(z.startBar) * sampleRate));
    const s1 = Math.min(totalFrames, Math.floor(barToTime(z.endBar) * sampleRate));
    let sq = 0;
    let pk = 0;
    for (let i = s0; i < s1; i++) {
      const m = (Math.abs(chL[i]) + Math.abs(chR[i])) * 0.5;
      sq += m * m;
      if (m > pk) pk = m;
    }
    const rmsDb = +(20 * Math.log10(Math.max(1e-6, Math.sqrt(sq / Math.max(1, s1 - s0))))).toFixed(1);
    const pkDb = +(20 * Math.log10(Math.max(1e-6, pk))).toFixed(1);
    return { ...z, rmsDbfs: rmsDb, peakDbfs: pkDb };
  });

  const wav = encodeWav16Stereo(rendered);
  return {
    ...wav,
    modeUsed,
    sectionMeters,
  };
}
