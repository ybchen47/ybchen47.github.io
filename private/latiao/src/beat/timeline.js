/**
 * 纯函数节拍时间轴与 18 幕区间映射
 * 任意时刻 t (秒) 均可无状态反推出精确的 bar、beat、当前幕、幕内局部进度与过渡权重。
 */

import { VIDEO_SPEC, beatConfig } from './config.js';
import { timelineLabels } from '../data/subtitles.js';

export const TAU = Math.PI * 2;
export const WIDTH = VIDEO_SPEC.width;
export const HEIGHT = VIDEO_SPEC.height;
export const FPS = VIDEO_SPEC.fps;

/** 单拍时长（秒），默认 120 BPM -> 0.5s */
export function secondsPerBeat(bpm = beatConfig.bpm) {
  return 60 / bpm;
}

/** 单小节时长（秒），默认 120 BPM, 4/4 -> 2.0s */
export function secondsPerBar(bpm = beatConfig.bpm) {
  return secondsPerBeat(bpm) * beatConfig.beatsPerBar;
}

/** 全片总时长（秒），默认 87 * 2.0 = 174.0s (2分54秒) */
export function totalDuration(bpm = beatConfig.bpm) {
  return beatConfig.totalBars * secondsPerBar(bpm);
}

/** 全片总帧数，默认 174 * 30 = 5220 帧 */
export function totalFrames(bpm = beatConfig.bpm, fps = FPS) {
  return Math.round(totalDuration(bpm) * fps);
}

export const clamp = (v, min = 0, max = 1) => Math.max(min, Math.min(max, v));
export const lerp = (a, b, u) => a + (b - a) * u;
export const invLerp = (a, b, v) => (a === b ? 0 : clamp((v - a) / (b - a)));

export function smoothstep(a, b, x) {
  const u = invLerp(a, b, x);
  return u * u * (3 - 2 * u);
}

export function smootherstep(a, b, x) {
  const u = invLerp(a, b, x);
  return u * u * u * (u * (u * 6 - 15) + 10);
}

export function easeOutCubic(u) {
  const x = clamp(u);
  return 1 - (1 - x) ** 3;
}

export function easeInOutCubic(u) {
  const x = clamp(u);
  return x < 0.5 ? 4 * x * x * x : 1 - ((-2 * x + 2) ** 3) / 2;
}

/** 确定性伪随机数生成器（Mulberry32），保证任意跳帧或并行分段渲染完全一致 */
export function createRng(seed = 202608) {
  let a = seed >>> 0;
  return function next() {
    a |= 0;
    a = (a + 0x6d2b79f5) | 0;
    let t = Math.imul(a ^ (a >>> 15), 1 | a);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

/** 19 幕权威时间轴定义（总计 90 小节 = 180.0 秒 = 03:00） */
export const SCENE_TIMELINE = [
  { index: 0, id: 's00_invite', chapter: 1, startBar: 0, endBar: 4, season: 'early_summer', dateKey: 's00_invite' },
  { index: 1, id: 's01_shinkansen', chapter: 2, startBar: 4, endBar: 8, season: 'midsummer', dateKey: 's01_shinkansen' },
  { index: 2, id: 's02_shibuya', chapter: 2, startBar: 8, endBar: 11, season: 'midsummer', dateKey: 's02_shibuya' },
  { index: 3, id: 's03_sumida', chapter: 2, startBar: 11, endBar: 15, season: 'midsummer', dateKey: 's03_sumida' },
  { index: 4, id: 's04_disneysea', chapter: 2, startBar: 15, endBar: 19, season: 'midsummer', dateKey: 's04_disneysea' },
  { index: 5, id: 's05_yahiro', chapter: 2, startBar: 19, endBar: 23, season: 'midsummer', dateKey: 's05_yahiro' },
  { index: 6, id: 's06_botanical', chapter: 3, startBar: 23, endBar: 26, season: 'midsummer_hz', dateKey: 's06_botanical' },
  { index: 7, id: 's07_westlake', chapter: 3, startBar: 26, endBar: 31, season: 'midsummer_hz', dateKey: 's07_westlake' },
  { index: 8, id: 's08_centralAxis', chapter: 4, startBar: 31, endBar: 36, season: 'early_spring', dateKey: 's08_centralAxis' },
  { index: 9, id: 's09_hutongHotpot', chapter: 4, startBar: 36, endBar: 41, season: 'early_spring', dateKey: 's09_hutongHotpot' },
  { index: 10, id: 's10_magicDaxing', chapter: 4, startBar: 41, endBar: 45, season: 'wizard_spring', dateKey: 's10_magicDaxing' },
  { index: 11, id: 's11_hefeiKite', chapter: 5, startBar: 45, endBar: 50, season: 'early_summer', dateKey: 's11_hefeiKite' },
  { index: 12, id: 's12_chaohuKiss', chapter: 5, startBar: 50, endBar: 56, season: 'early_summer', dateKey: 's12_chaohuKiss' },
  { index: 13, id: 's12b_jiangnanMap', chapter: 6, startBar: 56, endBar: 59, season: 'midsummer', dateKey: 's12b_jiangnanMap' },
  { index: 14, id: 's13_suzhouTyphoon', chapter: 6, startBar: 59, endBar: 64, season: 'cozy_indoor', dateKey: 's13_suzhouTyphoon' },
  { index: 15, id: 's14_macauBridge', chapter: 6, startBar: 64, endBar: 68, season: 'late_summer', dateKey: 's14_macauBridge' },
  { index: 16, id: 's15_hkCastle', chapter: 6, startBar: 68, endBar: 72, season: 'late_summer_hk', dateKey: 's15_hkCastle' },
  { index: 17, id: 's16_shekou', chapter: 7, startBar: 72, endBar: 83, season: 'late_summer_shekou', dateKey: 's16_shekou2026' },
  { index: 18, id: 's17_sydney', chapter: 8, startBar: 83, endBar: 90, season: 'sydney_winter', dateKey: 's17_sydney2023' },
];

export function barToTime(bar, bpm = beatConfig.bpm) {
  return bar * secondsPerBar(bpm);
}

export function timeToBar(t, bpm = beatConfig.bpm) {
  return clamp(t, 0, totalDuration(bpm)) / secondsPerBar(bpm);
}

export function findSceneAtBar(bar) {
  const clampedBar = clamp(bar, 0, beatConfig.totalBars - 1e-6);
  for (let i = 0; i < SCENE_TIMELINE.length; i++) {
    const s = SCENE_TIMELINE[i];
    if (clampedBar >= s.startBar && clampedBar < s.endBar) {
      return s;
    }
  }
  return SCENE_TIMELINE[SCENE_TIMELINE.length - 1];
}

/**
 * 根据全局秒数 t 解算当前帧的完整时间与节拍状态
 */
export function resolveClock(t, bpm = beatConfig.bpm) {
  const dur = totalDuration(bpm);
  const clampedT = clamp(t, 0, dur);
  const spBar = secondsPerBar(bpm);
  const spBeat = secondsPerBeat(bpm);
  const bar = clampedT / spBar;
  const beat = clampedT / spBeat;
  const beatInBar = beat % beatConfig.beatsPerBar;
  const beatPulse = 1 - clamp(beat % 1, 0, 1);

  const scene = findSceneAtBar(bar);
  const spanBars = scene.endBar - scene.startBar;
  const localBar = bar - scene.startBar;
  const localT = localBar * spBar;
  const progress = clamp(localBar / spanBars, 0, 1);

  return {
    t: clampedT,
    duration: dur,
    bpm,
    bar,
    beat,
    beatInBar,
    beatPulse,
    sceneIndex: scene.index,
    sceneId: scene.id,
    chapter: scene.chapter,
    season: scene.season,
    dateLabel: timelineLabels[scene.dateKey] || '',
    startBar: scene.startBar,
    endBar: scene.endBar,
    spanBars,
    localBar,
    localT,
    progress,
  };
}
