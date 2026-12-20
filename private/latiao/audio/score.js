/**
 * 90 小节（3 分 00 秒）电影级原创管弦乐与地域主导动机总谱 (`audio/score.js`)
 *
 * 【升级版电影原声编曲架构】
 * 1. 差异化地域和声调式：告别单一 8 小节循环——涩谷 City Pop 爵士九和弦、杭州江南五声挂留和弦、
 *    北京中轴线宏阔五声和声、巢湖红石咀初吻全音升调转入 A 大调（瞬间拉满情感爆发）、澳门阳光 Bossa Nova 扩展和声；
 * 2. 前后场分层混音：`soloDest`（前场清晰居中独奏总线）承载小提琴/竹笛/八音盒/主奏旋律，
 *    `reverbDest`（宽广音乐厅混响总线）承载三声部弦乐铺底、竖琴琶音与编钟；
 * 3. 人性化呼吸律动与四小节拱形强弱起伏（Humanization & Phrase Arch）；
 * 4. 章节平滑过渡桥梁：八広“你来杭州”气泡弹出竖琴滑音、合肥转江南地图轻盈过门、
 *    澳门黄金树两八度璀璨竖琴大滑音、望海翼穿窗入《祝你生日快乐》宏大推进！
 */

import { barToTime } from '../src/beat/timeline.js';
import {
  playHarp,
  playHarpGlissando,
  playMusicBox,
  playFeltPiano,
  playBowedString,
  playFlute,
  playGuqin,
  playPluckedLute,
  playImperialBell,
  playPalaceDrum,
  playNylonGuitar,
  playElectricPiano,
} from './voices.js';

/** 1. 浪漫童话核心 8 小节和弦进行（G 大调抒情主导动机） */
const FAIRYTALE_CHORDS = [
  { root: 43, notes: [55, 59, 62, 66] }, // Gmaj7
  { root: 47, notes: [59, 62, 66, 69] }, // Bm7
  { root: 40, notes: [52, 55, 59, 62] }, // Em7
  { root: 48, notes: [55, 60, 64, 67] }, // Cmaj7
  { root: 45, notes: [57, 60, 64, 67] }, // Am7
  { root: 50, notes: [57, 62, 66, 69] }, // D7
  { root: 48, notes: [55, 60, 64, 71] }, // Cmaj9
  { root: 50, notes: [57, 62, 66, 72] }, // D9
];

/** 2. 涩谷霓虹夜：温暖 City Pop 爵士九和弦进行 */
const SHIBUYA_JAZZ_CHORDS = [
  { root: 48, notes: [59, 62, 64, 67] }, // Cmaj9
  { root: 47, notes: [57, 62, 66, 69] }, // Bm7(11)
  { root: 45, notes: [55, 59, 60, 64] }, // Am9
  { root: 50, notes: [60, 64, 66, 71] }, // D13
];

/** 3. 杭州江南水墨：清透中国五声与挂留九和弦（G 宫 / E 羽意境） */
const JIANGNAN_CHORDS = [
  { root: 43, notes: [55, 57, 62, 67] }, // Gsus2/add9
  { root: 40, notes: [52, 59, 62, 64] }, // Em7(add11)
  { root: 48, notes: [55, 60, 62, 67] }, // Cadd9
  { root: 50, notes: [55, 57, 62, 69] }, // Dsus4
];

/** 4. 北京中轴线：庄严宽广五声空灵帝都和声 */
const BEIJING_IMPERIAL_CHORDS = [
  { root: 43, notes: [50, 55, 62, 67] }, // G5/D
  { root: 48, notes: [55, 60, 67, 71] }, // Cmaj7(open)
  { root: 45, notes: [52, 57, 64, 67] }, // Am7(open)
  { root: 50, notes: [57, 62, 67, 69] }, // Dsus4
  { root: 40, notes: [52, 59, 64, 67] }, // Em7(open)
];

/** 5. 巢湖红石咀初吻高潮：全音升调转入 A 大调（Amaj7 -> F#m9 -> Dmaj9 -> E13），情感瞬间升华！ */
const CHAOHU_KISS_A_CHORDS = [
  { root: 45, notes: [57, 61, 64, 68] }, // Amaj7
  { root: 42, notes: [54, 57, 61, 68] }, // F#m9
];

/** 6. 澳门南欧晴空：阳光 Bossa Nova 扩展和声 */
const MACAU_BOSSA_CHORDS = [
  { root: 48, notes: [59, 62, 64, 67] }, // Cmaj9
  { root: 47, notes: [57, 61, 63, 66] }, // B7(9)
  { root: 40, notes: [55, 59, 62, 66] }, // Em9
  { root: 45, notes: [55, 61, 64, 69] }, // A13
];

/** 原创梦幻主导旋律（每小节 4 拍的抒情歌谣句式） */
const LEITMOTIV_PHRASES = [
  // Phrase A (bars 0..3)
  [[0, 74, 1.5], [1.5, 79, 1.0], [2.5, 78, 0.75], [3.25, 74, 0.75]],
  [[0, 71, 2.0], [2.0, 74, 1.0], [3.0, 76, 1.0]],
  [[0, 79, 1.5], [1.5, 81, 1.0], [2.5, 83, 1.5]],
  [[0, 78, 2.5], [2.5, 74, 1.5]],
  // Phrase B (bars 4..7)
  [[0, 76, 1.5], [1.5, 79, 1.0], [2.5, 83, 1.5]],
  [[0, 81, 1.5], [1.5, 78, 1.0], [2.5, 74, 1.5]],
  [[0, 76, 1.5], [1.5, 74, 1.0], [2.5, 71, 1.5]],
  [[0, 74, 3.2]],
];

/** 江南五声（G 宫调式：G A B D E）舒缓旋律句 */
const PENTATONIC_HANGZHOU = [
  [[0, 79, 1.5], [1.5, 81, 0.5], [2.0, 83, 1.5], [3.5, 81, 0.5]],
  [[0, 79, 1.0], [1.0, 76, 1.0], [2.0, 74, 2.0]],
  [[0, 76, 1.5], [1.5, 79, 1.0], [2.5, 81, 1.5]],
  [[0, 74, 3.0]],
];

/** 确定性微小人性化时间偏移（±12ms，模拟真人演奏呼吸感，零随机漂移） */
function humanTime(seed, maxSec = 0.011) {
  const s = Math.sin(seed * 12.9898) * 43758.5453;
  return ((s - Math.floor(s)) * 2 - 1) * maxSec;
}

/** 4 小节拱形乐句呼吸强弱曲线（轻起 -> 渐强推起 -> 舒缓收尾） */
function phraseArch(barIdx) {
  return [0.90, 1.02, 1.09, 0.94][barIdx % 4];
}

/** 辅助：绘制单小节 6 音圆舞感竖琴流动琶音（含人性化微错拍与强弱起伏） */
function playRollingHarpBar(ctx, dest, barStart, chord, vel = 0.16, octaveShift = 0, barIdx = 0) {
  const step = 2.0 / 6;
  const seq = [
    chord.notes[0] + octaveShift,
    chord.notes[1] + octaveShift,
    chord.notes[2] + octaveShift,
    chord.notes[3] + octaveShift,
    chord.notes[2] + octaveShift + 12,
    chord.notes[1] + octaveShift + 12,
  ];
  const arch = phraseArch(barIdx);
  seq.forEach((m, i) => {
    const jitter = humanTime(barIdx * 17 + i * 5, 0.012);
    const v = vel * arch * (i === 0 ? 1.15 : i === 3 ? 0.98 : 0.84);
    playHarp(ctx, dest, Math.max(0, barStart + i * step + jitter), m, 1.65, v, -0.45 + i * 0.18);
  });
}

/** 调度单小节 (`barIdx = 0..89`，总计 90 小节 / 3 分 00 秒) 的完整多声部总谱 */
export function scheduleScoreBar(ctx, soloDest, reverbDest, barIdx, barStartTime) {
  if (barIdx < 0 || barIdx >= 90) return;
  const beatSec = 0.5;
  const chord = FAIRYTALE_CHORDS[barIdx % FAIRYTALE_CHORDS.length];
  const phrase = LEITMOTIV_PHRASES[barIdx % LEITMOTIV_PHRASES.length];
  const arch = phraseArch(barIdx);

  // =========================================================================
  // 1. 开场（Bar 0–4）：手机邀约 —— 晶莹八音盒前场独奏 + 轻灵竖琴琶音切入
  // =========================================================================
  if (barIdx < 4) {
    if (barIdx >= 1) {
      playRollingHarpBar(ctx, reverbDest, barStartTime, chord, 0.13, 12, barIdx);
    } else {
      playHarp(ctx, reverbDest, barStartTime + 0.55, 67, 1.9, 0.14, -0.2);
      playHarp(ctx, reverbDest, barStartTime + 1.05, 71, 1.9, 0.14, 0.1);
      playHarp(ctx, reverbDest, barStartTime + 1.55, 74, 2.0, 0.15, 0.3);
    }
    for (const [bOff, midi, bDur] of phrase) {
      const jt = humanTime(barIdx * 13 + bOff * 7, 0.008);
      playMusicBox(ctx, soloDest, barStartTime + bOff * beatSec + jt, midi + 12, bDur * beatSec * 1.45, 0.14 * arch, 0.06);
    }
    if (barIdx === 3) {
      // Bar 3 手机边框化作车窗前，暖弦乐与上行竖琴轻柔托起奔赴东京的期待感
      playBowedString(ctx, reverbDest, barStartTime, 55, 2.1, 0.10, { pan: -0.25 });
      playBowedString(ctx, reverbDest, barStartTime, 62, 2.1, 0.10, { pan: 0.25 });
      playHarpGlissando(ctx, reverbDest, barStartTime + 1.35, [67, 71, 74, 78, 79, 83, 86], { stepSec: 0.055, vel: 0.11 });
    }
    return;
  }

  // =========================================================================
  // 2. 第 1 幕（Bar 4–8）：ひかり号新干线重逢 —— 轻快竖琴 + 钢琴 + 清透前场长笛
  // =========================================================================
  if (barIdx < 8) {
    playRollingHarpBar(ctx, reverbDest, barStartTime, chord, 0.15, 12, barIdx);
    playFeltPiano(ctx, reverbDest, barStartTime, chord.root + 12, 1.85, 0.19 * arch, -0.32);
    playFeltPiano(ctx, reverbDest, barStartTime + 1.0 + humanTime(barIdx, 0.008), chord.notes[1], 1.15, 0.14 * arch, 0.22);
    for (const [bOff, midi, bDur] of phrase) {
      playFlute(ctx, soloDest, barStartTime + bOff * beatSec + humanTime(bOff * 9, 0.008), midi, bDur * beatSec * 1.12, 0.14 * arch, { pan: 0.08 });
    }
    if (barIdx === 7) {
      // 柔和过渡至涩谷爵士律动
      playFeltPiano(ctx, reverbDest, barStartTime + 1.5, 62, 0.9, 0.12, 0.15);
      playFeltPiano(ctx, reverbDest, barStartTime + 1.75, 67, 0.9, 0.13, 0.22);
    }
    return;
  }

  // =========================================================================
  // 3. 第 2 幕（Bar 8–11）：涩谷霓虹 —— 暖调 City Pop 爵士九和弦 Rhodes 电钢琴
  // =========================================================================
  if (barIdx < 11) {
    const jChord = SHIBUYA_JAZZ_CHORDS[(barIdx - 8) % SHIBUYA_JAZZ_CHORDS.length];
    for (const hit of [0, 0.75, 1.5, 2.5, 3.25]) {
      jChord.notes.forEach((m, idx) => {
        const strum = idx * 0.016 + humanTime(barIdx * 11 + hit * 4 + idx, 0.006);
        playElectricPiano(ctx, reverbDest, barStartTime + hit * beatSec + strum, m + 12, 0.68, 0.095 * arch, -0.32 + idx * 0.21);
      });
    }
    playFeltPiano(ctx, soloDest, barStartTime, jChord.root, 1.25, 0.20, -0.15);
    playFeltPiano(ctx, soloDest, barStartTime + 1.0, jChord.root + 7, 0.95, 0.16, -0.1);
    for (const [bOff, midi, bDur] of phrase) {
      playMusicBox(ctx, soloDest, barStartTime + bOff * beatSec, midi + 12, bDur * beatSec * 1.05, 0.11 * arch, 0.18);
    }
    return;
  }

  // =========================================================================
  // 4. 第 3 幕（Bar 11–15）：隅田川花火 —— 三味线五声拨弦 + 璀璨宽广弦乐
  // =========================================================================
  if (barIdx < 15) {
    playBowedString(ctx, reverbDest, barStartTime, chord.root + 12, 2.1, 0.125 * arch, { pan: -0.38, bright: 1850 });
    playBowedString(ctx, reverbDest, barStartTime, chord.notes[2], 2.1, 0.115 * arch, { pan: 0.38, bright: 2250 });
    const shamisenScale = [62, 64, 67, 69, 71, 74, 76, 79];
    for (let s = 0; s < 8; s++) {
      if (s === 0 || s === 2 || s === 3 || s === 5 || s === 6) {
        const m = shamisenScale[(barIdx * 3 + s) % shamisenScale.length];
        playPluckedLute(ctx, soloDest, barStartTime + s * 0.25 + humanTime(s * 5, 0.007), m, 0.4, 0.15 * arch, (s % 2 === 0 ? -0.28 : 0.28));
      }
    }
    playRollingHarpBar(ctx, reverbDest, barStartTime, chord, 0.13, 12, barIdx);
    return;
  }

  // =========================================================================
  // 5. 第 4 幕（Bar 15–19）：东京迪士尼海洋奇幻夜 —— 华丽童话管弦圆舞曲
  // =========================================================================
  if (barIdx < 19) {
    playRollingHarpBar(ctx, reverbDest, barStartTime, chord, 0.18, 12, barIdx);
    playBowedString(ctx, reverbDest, barStartTime, chord.root + 12, 2.1, 0.135 * arch, { pan: -0.42, bright: 2350 });
    playBowedString(ctx, reverbDest, barStartTime, chord.notes[1] + 12, 2.1, 0.115 * arch, { pan: 0.42, bright: 2700 });
    for (const [bOff, midi, bDur] of phrase) {
      const jt = humanTime(barIdx * 7 + bOff * 5, 0.009);
      playBowedString(ctx, soloDest, barStartTime + bOff * beatSec + jt, midi, bDur * beatSec * 1.18, 0.14 * arch, { pan: 0.06, bright: 3100, attack: 0.16 });
      playMusicBox(ctx, soloDest, barStartTime + bOff * beatSec + jt, midi + 12, bDur * beatSec * 1.35, 0.11 * arch, -0.14);
    }
    return;
  }

  // =========================================================================
  // 6. 第 5 幕（Bar 19–23）：八広分别与四季流转 —— 怀旧钢琴 + 大提琴 + 杭州气泡弹出竖琴滑音桥梁
  // =========================================================================
  if (barIdx < 23) {
    playFeltPiano(ctx, reverbDest, barStartTime, chord.root + 12, 2.0, 0.20 * arch, -0.22);
    playFeltPiano(ctx, reverbDest, barStartTime + 0.5 + humanTime(barIdx, 0.01), chord.notes[1], 1.5, 0.14 * arch, 0.14);
    playFeltPiano(ctx, reverbDest, barStartTime + 1.0 + humanTime(barIdx + 3, 0.01), chord.notes[2], 1.3, 0.14 * arch, -0.08);
    playBowedString(ctx, reverbDest, barStartTime, chord.root + 12, 2.1, 0.115, { pan: -0.28, bright: 1350 });
    if (barIdx >= 21) {
      playRollingHarpBar(ctx, reverbDest, barStartTime, chord, 0.15, 12, barIdx);
    }
    if (barIdx === 21) {
      // Bar 21.82（辣条“你来杭州，我请你吃西湖醋鱼！”气泡弹出瞬间）：清脆五声上行竖琴滑音桥梁
      playHarpGlissando(ctx, reverbDest, barStartTime + 1.62, [67, 69, 71, 74, 76, 79, 81, 83, 86], { stepSec: 0.042, vel: 0.135 });
    }
    if (barIdx === 22) {
      // Bar 22.6（纸飞机起飞飞向江南）：柔美竹笛预告单音衔接入第 6 幕
      playFlute(ctx, soloDest, barStartTime + 1.25, 79, 0.9, 0.11, { pan: 0.18, bamboo: true });
    }
    return;
  }

  // =========================================================================
  // 7. 第 6 幕（Bar 23–26）：杭州植物园 —— 江南五声和声 + 清亮竹笛 + 古琴
  // =========================================================================
  if (barIdx < 26) {
    const jnChord = JIANGNAN_CHORDS[(barIdx - 23) % JIANGNAN_CHORDS.length];
    const hzPhrase = PENTATONIC_HANGZHOU[(barIdx - 23) % PENTATONIC_HANGZHOU.length];
    playRollingHarpBar(ctx, reverbDest, barStartTime, jnChord, 0.14, 12, barIdx);
    for (const [bOff, midi, bDur] of hzPhrase) {
      playFlute(ctx, soloDest, barStartTime + bOff * beatSec + humanTime(bOff * 11, 0.01), midi, bDur * beatSec * 1.15, 0.15 * arch, { pan: 0.12, bamboo: true });
    }
    playGuqin(ctx, reverbDest, barStartTime, jnChord.root + 12, 2.3, 0.16, { pan: -0.32, harmonic: false });
    return;
  }

  // =========================================================================
  // 8. 第 7 幕（Bar 26–31）：楼外楼醋鱼与雨雾西湖 —— 宋画留白古琴泛音 + 呼吸感毛毡钢琴
  // =========================================================================
  if (barIdx < 31) {
    const jnChord = JIANGNAN_CHORDS[(barIdx - 26) % JIANGNAN_CHORDS.length];
    const hzPhrase = PENTATONIC_HANGZHOU[(barIdx - 26) % PENTATONIC_HANGZHOU.length];
    const rubato = barIdx >= 28 ? 0.035 : 0.012;
    playFeltPiano(ctx, reverbDest, barStartTime + humanTime(barIdx, rubato), jnChord.root + 12, 2.35, 0.16 * arch, -0.25);
    playFeltPiano(ctx, reverbDest, barStartTime + 1.05 + humanTime(barIdx + 5, rubato), jnChord.notes[2], 1.9, 0.12 * arch, 0.25);
    for (const [bOff, midi, bDur] of hzPhrase) {
      playGuqin(ctx, soloDest, barStartTime + bOff * beatSec + humanTime(bOff * 7, rubato), midi, bDur * beatSec * 1.6, 0.175 * arch, {
        pan: barIdx >= 28 ? 0.12 : -0.12,
        harmonic: barIdx >= 28,
      });
    }
    if (barIdx === 30) {
      // Bar 30.6 柔和暖弦乐承前启后衔接入首都机场
      playBowedString(ctx, reverbDest, barStartTime + 1.1, 62, 1.3, 0.09, { pan: 0, bright: 1500, attack: 0.4 });
    }
    return;
  }

  // =========================================================================
  // 9. 第 8 幕（Bar 31–36）：北京中轴线 —— 帝都宏阔五声和声 + 编钟 + 宫廷大鼓
  // =========================================================================
  if (barIdx < 36) {
    const bjChord = BEIJING_IMPERIAL_CHORDS[(barIdx - 31) % BEIJING_IMPERIAL_CHORDS.length];
    if (barIdx >= 32) {
      playPalaceDrum(ctx, soloDest, barStartTime, 0.28);
      if (barIdx === 33 || barIdx === 35) {
        playPalaceDrum(ctx, soloDest, barStartTime + 1.0, 0.2);
      }
      playImperialBell(ctx, reverbDest, barStartTime, bjChord.notes[0] + 12, 2.6, 0.155, -0.32);
      playImperialBell(ctx, reverbDest, barStartTime + 1.0, bjChord.notes[2] + 12, 2.3, 0.125, 0.32);
    } else {
      playRollingHarpBar(ctx, reverbDest, barStartTime, bjChord, 0.15, 12, barIdx);
    }
    playBowedString(ctx, reverbDest, barStartTime, bjChord.root + 12, 2.15, 0.14 * arch, { pan: -0.35, bright: 1950 });
    playBowedString(ctx, reverbDest, barStartTime, bjChord.notes[2], 2.15, 0.125 * arch, { pan: 0.35, bright: 2450 });
    return;
  }

  // =========================================================================
  // 10. 第 9 幕（Bar 36–41）：园林胡同、铜锅涮肉烤鸭与双奥夜色 —— 京韵三弦 + 温馨钢琴 -> 双奥璀璨弦乐
  // =========================================================================
  if (barIdx < 41) {
    if (barIdx < 40) {
      const beijingNotes = [62, 64, 67, 69, 71, 74, 76];
      for (let s = 0; s < 4; s++) {
        const m = beijingNotes[(barIdx * 2 + s * 2) % beijingNotes.length];
        playPluckedLute(ctx, soloDest, barStartTime + s * 0.5 + humanTime(s * 9, 0.009), m, 0.44, 0.135 * arch, s % 2 === 0 ? -0.22 : 0.22);
      }
      playFeltPiano(ctx, reverbDest, barStartTime, chord.root + 12, 1.85, 0.18 * arch, 0);
      playFeltPiano(ctx, reverbDest, barStartTime + 0.52, chord.notes[1], 1.25, 0.13 * arch, 0.2);
      playFeltPiano(ctx, reverbDest, barStartTime + 1.02, chord.notes[2], 1.25, 0.13 * arch, -0.2);
    } else {
      playRollingHarpBar(ctx, reverbDest, barStartTime, chord, 0.18, 12, barIdx);
      playBowedString(ctx, reverbDest, barStartTime, 55, 2.2, 0.145, { pan: -0.38, bright: 2700 });
      playBowedString(ctx, reverbDest, barStartTime, 67, 2.2, 0.145, { pan: 0.38, bright: 3100 });
      playHarpGlissando(ctx, reverbDest, barStartTime + 1.4, [67, 71, 74, 79, 83, 86], { stepSec: 0.05, vel: 0.13 });
    }
    return;
  }

  // =========================================================================
  // 11. 第 10 幕（Bar 41–45）：魔法乐园与大兴送机 —— 魔法铃铛宏大管弦 -> 大兴温情钢琴
  // =========================================================================
  if (barIdx < 45) {
    if (barIdx < 43) {
      playRollingHarpBar(ctx, reverbDest, barStartTime, chord, 0.18, 12, barIdx);
      playBowedString(ctx, reverbDest, barStartTime, chord.root + 12, 2.1, 0.14 * arch, { pan: -0.42, bright: 2600 });
      playBowedString(ctx, reverbDest, barStartTime, chord.notes[2] + 12, 2.1, 0.125 * arch, { pan: 0.42, bright: 3300 });
      for (const [bOff, midi, bDur] of phrase) {
        playMusicBox(ctx, soloDest, barStartTime + bOff * beatSec, midi + 12, bDur * beatSec * 1.4, 0.14 * arch, 0.18);
      }
    } else {
      playFeltPiano(ctx, reverbDest, barStartTime, chord.root + 12, 2.1, 0.18 * arch, -0.15);
      playFeltPiano(ctx, reverbDest, barStartTime + 0.67, chord.notes[1], 1.55, 0.14 * arch, 0.15);
      playFeltPiano(ctx, reverbDest, barStartTime + 1.34, chord.notes[2], 1.55, 0.14 * arch, 0);
      playBowedString(ctx, reverbDest, barStartTime, chord.notes[3], 2.1, 0.095, { pan: 0.2, bright: 1800 });
    }
    return;
  }

  // =========================================================================
  // 12. 第 11 幕（Bar 45–50）：合肥站与骆岗放风筝 —— 明媚钢琴 + 木吉他 + 晴空前场长笛
  // =========================================================================
  if (barIdx < 50) {
    for (const [hit, idx] of [[0, 0], [0.5, 1], [1.0, 2], [1.5, 3], [2.0, 1], [2.5, 2], [3.0, 3], [3.5, 2]]) {
      playNylonGuitar(ctx, reverbDest, barStartTime + hit * beatSec + humanTime(hit * 13, 0.008), chord.notes[idx], 0.82, 0.15 * arch, -0.25 + idx * 0.16);
    }
    playFeltPiano(ctx, reverbDest, barStartTime, chord.root + 12, 1.85, 0.18 * arch, -0.25);
    for (const [bOff, midi, bDur] of phrase) {
      playFlute(ctx, soloDest, barStartTime + bOff * beatSec, midi, bDur * beatSec * 1.15, 0.135 * arch, { pan: 0.16 });
    }
    return;
  }

  // =========================================================================
  // 13. 第 12 幕（Bar 50–56）：巢湖红石咀日落初吻与合肥南站送别
  //     Bar 52–54 核心情感高潮：全音升调转入【A 大调】！深情宽广呼吸感，独奏小提琴高八度拉响浪漫峰值！
  // =========================================================================
  if (barIdx < 56) {
    const isKissClimax = barIdx >= 52 && barIdx < 54;
    if (isKissClimax) {
      const aChord = CHAOHU_KISS_A_CHORDS[barIdx - 52];
      // A 大调宏阔双翼大提琴/中提琴铺底（比前段升高一个全音，瞬间拉升情绪温度！）
      playBowedString(ctx, reverbDest, barStartTime, aChord.root + 12, 2.35, 0.17, { pan: -0.42, bright: 1750, attack: 0.34 });
      playBowedString(ctx, reverbDest, barStartTime, aChord.notes[1] + 12, 2.35, 0.145, { pan: 0.42, bright: 2500, attack: 0.32 });
      playFeltPiano(ctx, reverbDest, barStartTime, aChord.root, 2.4, 0.21, -0.15);

      // 独奏小提琴高八度深情拉响 A 大调浪漫高潮长音（送入前场 soloDest，丝滑靠前）
      const soloNotes = barIdx === 52
        ? [[0.03, 85, 2.0], [2.04, 88, 2.0]] // C#6 -> E6
        : [[0.02, 90, 1.5], [1.54, 88, 1.0], [2.56, 85, 1.75]]; // F#6 -> E6 -> C#6
      for (const [bOff, midi, bDur] of soloNotes) {
        playBowedString(ctx, soloDest, barStartTime + bOff * beatSec, midi, bDur * beatSec * 1.18, 0.175, {
          pan: 0.04,
          bright: 3350,
          attack: 0.22,
          vibratoDepth: 7.2,
        });
      }
      playHarpGlissando(ctx, reverbDest, barStartTime, [aChord.notes[0] + 12, aChord.notes[1] + 12, aChord.notes[2] + 12, aChord.notes[3] + 12, aChord.notes[2] + 24], {
        stepSec: 0.14,
        vel: 0.17,
        dur: 2.2,
      });
    } else {
      playFeltPiano(ctx, reverbDest, barStartTime, chord.root + 12, 2.05, 0.18 * arch, -0.2);
      playRollingHarpBar(ctx, reverbDest, barStartTime, chord, 0.14, 12, barIdx);
      playBowedString(ctx, reverbDest, barStartTime, chord.notes[2], 2.1, 0.115, { pan: 0.25, bright: 1900 });
      if (barIdx === 51) {
        // Bar 51.6 属和弦上行竖琴过渡，丝滑推升入 Bar 52 A 大调初吻高潮！
        playHarpGlissando(ctx, reverbDest, barStartTime + 1.25, [64, 68, 71, 76, 80, 83], { stepSec: 0.065, vel: 0.13 });
      }
      if (barIdx === 55) {
        // Bar 55.5 轻盈竖琴小过门引入第 13 幕江南旅行地图
        playHarpGlissando(ctx, reverbDest, barStartTime + 1.35, [67, 71, 74, 79, 83], { stepSec: 0.06, vel: 0.12 });
      }
    }
    return;
  }

  // =========================================================================
  // 14. 第 13 幕（Bar 56–59）：江南图卷，跨城相迎 —— 轻快木吉他 + 竖琴 + 雀跃长笛旅行小品
  // =========================================================================
  if (barIdx < 59) {
    playRollingHarpBar(ctx, reverbDest, barStartTime, chord, 0.16, 12, barIdx);
    for (const [hit, idx] of [[0, 0], [0.5, 1], [1.0, 2], [1.5, 3], [2.0, 1], [2.5, 2], [3.0, 3], [3.5, 1]]) {
      playNylonGuitar(ctx, reverbDest, barStartTime + hit * beatSec + humanTime(hit * 7, 0.008), chord.notes[idx], 0.72, 0.145 * arch, -0.25 + idx * 0.16);
    }
    for (const [bOff, midi, bDur] of phrase) {
      playFlute(ctx, soloDest, barStartTime + bOff * beatSec, midi, bDur * beatSec * 1.08, 0.135 * arch, { pan: 0.12 });
      if (barIdx === 58) {
        // 接上辣条共同驶回苏州时叠加甜蜜八音盒高音
        playMusicBox(ctx, soloDest, barStartTime + bOff * beatSec, midi + 12, bDur * beatSec * 1.25, 0.12, -0.14);
      }
    }
    return;
  }

  // =========================================================================
  // 15. 第 14 幕（Bar 59–64）：台风天里的苏州落地窗 —— 室内极度温暖治愈的摇篮曲毛毡钢琴
  // =========================================================================
  if (barIdx < 64) {
    playFeltPiano(ctx, reverbDest, barStartTime + humanTime(barIdx, 0.015), chord.root + 12, 2.2, 0.18 * arch, -0.25);
    playFeltPiano(ctx, soloDest, barStartTime + 0.51 + humanTime(barIdx + 1, 0.014), chord.notes[0] + 12, 1.7, 0.145 * arch, 0.04);
    playFeltPiano(ctx, soloDest, barStartTime + 1.02 + humanTime(barIdx + 2, 0.014), chord.notes[1] + 12, 1.7, 0.145 * arch, 0.22);
    playFeltPiano(ctx, soloDest, barStartTime + 1.53 + humanTime(barIdx + 3, 0.014), chord.notes[2] + 12, 1.6, 0.135 * arch, 0.1);
    playBowedString(ctx, reverbDest, barStartTime, chord.root + 12, 2.2, 0.10, { pan: -0.32, bright: 1150, attack: 0.42 });
    if (barIdx === 63) {
      // Bar 63 破云见日：温暖上行竖琴迎来晴朗澳门
      playHarpGlissando(ctx, reverbDest, barStartTime + 0.9, [60, 64, 67, 71, 74, 79, 83, 86], { stepSec: 0.075, vel: 0.145 });
    }
    return;
  }

  // =========================================================================
  // 16. 第 15 幕（Bar 64–68）：澳门金光与港珠澳大桥 —— 阳光 Bossa Nova 扩展和声 -> 黄金树大滑音 -> 跨海弦乐
  // =========================================================================
  if (barIdx < 68) {
    const bChord = MACAU_BOSSA_CHORDS[(barIdx - 64) % MACAU_BOSSA_CHORDS.length];
    const bossaHits = [0, 0.75, 1.5, 2.5, 3.0];
    bossaHits.forEach((h, i) => {
      bChord.notes.forEach((m, idx) => {
        playNylonGuitar(ctx, reverbDest, barStartTime + h * beatSec + idx * 0.013, m, 0.58, 0.115 * arch, -0.22 + idx * 0.15);
      });
      if (i === 0 || i === 3) {
        playNylonGuitar(ctx, soloDest, barStartTime + h * beatSec, bChord.root, 0.88, 0.175, -0.1);
      }
    });
    if (barIdx === 65) {
      // 永利黄金树璀璨升起：两八度辉煌竖琴大滑音
      playHarpGlissando(ctx, reverbDest, barStartTime + 0.25, [64, 67, 71, 74, 78, 79, 83, 86, 90, 91, 95], { stepSec: 0.055, vel: 0.16, dur: 2.1 });
    }
    if (barIdx >= 66) {
      // 港珠澳大桥碧蓝晴空弦乐开阔舒展
      playBowedString(ctx, reverbDest, barStartTime, bChord.notes[2] + 12, 2.1, 0.135, { pan: 0.28, bright: 2750 });
    }
    return;
  }

  // =========================================================================
  // 17. 第 16 幕（Bar 68–72）：香港秋日童话城堡 —— 明亮欢快的童话圆舞再现 -> 柔和留白衔接蛇口
  // =========================================================================
  if (barIdx < 72) {
    const fadeOutScale = barIdx === 71 ? 0.55 : 1.0;
    playRollingHarpBar(ctx, reverbDest, barStartTime, chord, 0.17 * fadeOutScale, 12, barIdx);
    playBowedString(ctx, reverbDest, barStartTime, chord.root + 12, 2.0, 0.125 * fadeOutScale, { pan: -0.32, bright: 2550 });
    for (const [bOff, midi, bDur] of phrase) {
      playFlute(ctx, soloDest, barStartTime + bOff * beatSec, midi, bDur * beatSec * 1.12, 0.145 * fadeOutScale, { pan: 0.12 });
      playMusicBox(ctx, soloDest, barStartTime + bOff * beatSec, midi + 12, bDur * beatSec * 1.25, 0.12 * fadeOutScale, -0.16);
    }
    if (barIdx === 71) {
      // Bar 71.5 柔美长尾高音泛音过渡至蛇口黑屏呼吸
      playHarp(ctx, reverbDest, barStartTime + 1.2, 86, 2.6, 0.10, 0);
    }
    return;
  }

  // =========================================================================
  // 18. 第 17 幕（Bar 72–83）：终幕 · 海上世界大阶梯与望海翼落地窗
  //     - Bar 72–77：抽离伴奏，仅留空灵钢琴与八音盒单音漂浮于海浪之上
  //     - Bar 77–79：镜头穿窗拉升，竖琴与弦乐渐强涌起 + 大滑音推向情感巅峰
  //     - Bar 79–83：全片情感巅峰！宏大钢琴弦乐齐奏，自然织入《祝你生日快乐》抒情慢板变奏！
  // =========================================================================
  if (barIdx < 83) {
    if (barIdx === 72) {
      playFeltPiano(ctx, reverbDest, barStartTime + 0.62, 74, 2.8, 0.125, 0);
      return;
    }
    if (barIdx < 77) {
      const sparseNotes = [79, 78, 74, 71][barIdx - 73];
      playFeltPiano(ctx, reverbDest, barStartTime + 0.1, chord.root + 12, 2.5, 0.135, -0.2);
      playMusicBox(ctx, soloDest, barStartTime + 0.65, sparseNotes + 12, 2.5, 0.135, 0.14);
      playMusicBox(ctx, reverbDest, barStartTime + 1.45, sparseNotes + 7, 2.1, 0.10, -0.16);
      return;
    }
    if (barIdx < 79) {
      const swell = barIdx === 77 ? 0.92 : 1.08;
      playRollingHarpBar(ctx, reverbDest, barStartTime, chord, 0.19 * swell, 12, barIdx);
      playBowedString(ctx, reverbDest, barStartTime, chord.root + 12, 2.3, 0.155 * swell, { pan: -0.42, bright: 2400, attack: 0.44 });
      playBowedString(ctx, reverbDest, barStartTime, chord.notes[2] + 12, 2.3, 0.145 * swell, { pan: 0.42, bright: 2800, attack: 0.44 });
      if (barIdx === 78) {
        // Bar 78.55 穿入望海翼落地窗瞬间：璀璨竖琴大滑音丝滑推入《祝你生日快乐》巅峰！
        playHarpGlissando(ctx, reverbDest, barStartTime + 1.15, [62, 66, 67, 71, 74, 78, 79, 83, 86], { stepSec: 0.072, vel: 0.165, dur: 2.2 });
      }
      return;
    }

    // === Bar 79–82：望海翼相拥与星空生日祝福巅峰 —— 《祝你生日快乐》G大调抒情慢板变奏（含温柔弹性呼吸） ===
    const bdayBars = {
      79: {
        bass: 43, // G
        pad: [55, 59, 62, 67],
        melody: [[0.0, 74, 0.45], [0.46, 74, 0.3], [0.78, 76, 0.76], [1.54, 74, 0.76], [2.28, 79, 0.76], [3.04, 78, 1.2]],
      },
      80: {
        bass: 50, // D -> G
        pad: [57, 62, 66, 69],
        melody: [[0.0, 74, 0.45], [0.46, 74, 0.3], [0.78, 76, 0.76], [1.54, 74, 0.76], [2.28, 81, 0.76], [3.04, 79, 1.2]],
      },
      81: {
        bass: 48, // Cmaj7
        pad: [55, 60, 64, 67],
        melody: [[0.0, 74, 0.4], [0.42, 74, 0.3], [0.74, 86, 0.82], [1.56, 83, 0.72], [2.26, 79, 0.66], [2.90, 78, 0.56], [3.44, 76, 0.8]],
      },
      82: {
        bass: 43, // Gmaj9 温暖终结泛音（微渐慢呼吸收尾）
        pad: [55, 59, 62, 66],
        melody: [[0.0, 84, 0.46], [0.48, 84, 0.32], [0.82, 83, 0.78], [1.60, 79, 0.74], [2.32, 81, 0.76], [3.06, 79, 2.0]],
      },
    };

    const bd = bdayBars[barIdx];
    const dyn = barIdx === 82 ? 0.84 : (barIdx === 81 ? 1.06 : 1.0);

    playFeltPiano(ctx, reverbDest, barStartTime, bd.bass, 2.5, 0.24 * dyn, -0.18);
    playFeltPiano(ctx, reverbDest, barStartTime + 0.045, bd.bass + 12, 2.4, 0.18 * dyn, 0.16);
    playRollingHarpBar(ctx, reverbDest, barStartTime, { notes: bd.pad }, 0.18 * dyn, 12, barIdx);
    playBowedString(ctx, reverbDest, barStartTime, bd.bass + 12, 2.45, 0.165 * dyn, { pan: -0.42, bright: 1850, attack: 0.3 });
    playBowedString(ctx, reverbDest, barStartTime, bd.pad[1] + 12, 2.45, 0.145 * dyn, { pan: 0.42, bright: 2800, attack: 0.3 });

    for (const [bOff, midi, bDur] of bd.melody) {
      const tNote = barStartTime + bOff * beatSec;
      const dNote = bDur * beatSec * 1.18;
      playBowedString(ctx, soloDest, tNote, midi, dNote, 0.17 * dyn, { pan: 0.04, bright: 3400, attack: 0.14, vibratoDepth: 6.5 });
      playFeltPiano(ctx, soloDest, tNote, midi, dNote * 1.25, 0.18 * dyn, -0.05);
      playMusicBox(ctx, soloDest, tNote, midi + 12, dNote * 1.45, 0.11 * dyn, 0.12);
    }

    if (barIdx === 82) {
      playMusicBox(ctx, soloDest, barStartTime + 1.68, 91, 2.7, 0.12, -0.2);
      playMusicBox(ctx, soloDest, barStartTime + 1.86, 95, 2.6, 0.10, 0.2);
    }
    return;
  }

  // =========================================================================
  // 19. 片尾彩蛋（Bar 83–90）：悉尼大学的冬日擦肩
  //     Bar 83–84 留给复古倒带与钟楼钟声；Bar 84–90 温柔俏皮八音盒收束全片宿命闭环！
  // =========================================================================
  if (barIdx === 83) return;

  if (barIdx < 88) {
    const sydneySeq = [
      [[0.25, 79, 1.0], [1.5, 78, 1.0], [2.75, 74, 1.2]],
      [[0.0, 76, 1.2], [1.5, 74, 1.0], [2.75, 71, 1.2]],
      [[0.25, 74, 1.0], [1.5, 79, 1.2], [3.0, 81, 1.0]],
      [[0.0, 78, 1.5], [2.0, 74, 1.8]],
    ][(barIdx - 84) % 4];
    for (const [bOff, midi, bDur] of sydneySeq) {
      playMusicBox(ctx, soloDest, barStartTime + bOff * beatSec + humanTime(bOff * 9, 0.012), midi + 12, bDur * beatSec * 1.45, 0.135, (barIdx % 2 === 0 ? -0.16 : 0.16));
    }
    playFeltPiano(ctx, reverbDest, barStartTime, chord.root + 12, 2.2, 0.115, 0);
    return;
  }

  // Bar 88–89：终极落版“幸好后来，你发来了那条去东京的消息。” —— 温柔俏皮的最后几枚八音盒音符甜蜜收尾！
  if (barIdx === 88) {
    const coda1 = [[0.0, 83, 0.9], [0.76, 86, 0.9], [1.54, 88, 1.15], [2.56, 86, 1.45]];
    for (const [bOff, midi, bDur] of coda1) {
      playMusicBox(ctx, soloDest, barStartTime + bOff * beatSec, midi, bDur * beatSec * 1.55, 0.155, -0.1 + bOff * 0.08);
    }
  } else if (barIdx === 89) {
    const coda2 = [[0.0, 83, 0.85], [0.68, 81, 0.85], [1.38, 83, 0.95], [2.12, 79, 2.5]];
    for (const [bOff, midi, bDur] of coda2) {
      playMusicBox(ctx, soloDest, barStartTime + bOff * beatSec, midi, bDur * beatSec * 1.65, 0.155, 0.1 - bOff * 0.06);
    }
    playMusicBox(ctx, reverbDest, barStartTime + 1.12, 86, 2.7, 0.105, -0.25);
    playMusicBox(ctx, reverbDest, barStartTime + 1.26, 91, 2.9, 0.115, 0.25);
  }
}

/**
 * 调度指定小节区间内的完整总谱（供离线渲染一次性调度 0..89 或实时播放器按小节前瞻调度）
 */
export function scheduleScoreRange(ctx, dryDest, reverbDest, {
  startBar = 0,
  endBar = 90,
  timeOffset = 0,
} = {}) {
  const s = Math.max(0, Math.floor(startBar));
  const e = Math.min(90, Math.ceil(endBar));
  for (let b = s; b < e; b++) {
    const barStart = Math.max(0, timeOffset + barToTime(b));
    scheduleScoreBar(ctx, dryDest, reverbDest, b, barStart);
  }
}
