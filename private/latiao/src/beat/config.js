/**
 * 节拍与内置管弦乐音频总线配置
 */

export const VIDEO_SPEC = {
  width: 1920,
  height: 1080,
  fps: 30,
};

export const beatConfig = {
  /** 基准速度：120 BPM（4/4 拍下每拍 0.5 秒，每小节 2.0 秒，90 小节共 180.0 秒 = 3分00秒） */
  bpm: 120,
  /** 每小节拍数 */
  beatsPerBar: 4,
  /** 全片总小节数 */
  totalBars: 90,
  /** 主音量 */
  masterVolume: 0.88,
  /**
   * 智能音频闪避（Audio Ducking）与低通滤波（Low-pass Filter）关键区间（单位：Bar）
   */
  atmosphereZones: [
    // 第 7 幕：楼外楼推窗入雨雾西湖，高频微敛让骤雨与古琴泛音浮出
    { id: 'westlake_rain', startBar: 28.0, endBar: 31.0, bgmGain: 0.72, lowpassHz: 3400 },
    // 第 12 幕：巢湖红石咀初吻，BGM 推至浪漫饱满峰值，环境海浪轻托底
    { id: 'chaohu_kiss', startBar: 52.0, endBar: 54.5, bgmGain: 1.0, lowpassHz: 18000 },
    // 第 14 幕：苏州台风落地窗，窗外狂风经低通滤波呈闷响安全感，BGM 温柔包裹
    { id: 'suzhou_typhoon', startBar: 59.0, endBar: 63.2, bgmGain: 0.78, lowpassHz: 4200 },
    // 第 17 幕前段：海上世界大阶梯跨时空叠影，伴奏大幅抽离只留海浪与空灵单音
    { id: 'shekou_steps', startBar: 72.0, endBar: 77.5, bgmGain: 0.28, lowpassHz: 1800 },
    // 第 17 幕后段：穿入望海翼落地窗相拥与星空生日祝福，弦乐全开推至全片情感巅峰
    { id: 'shekou_climax', startBar: 78.0, endBar: 82.8, bgmGain: 1.0, lowpassHz: 20000 },
    // 彩蛋：悉尼冬日擦肩，轻盈克制收尾
    { id: 'sydney_coda', startBar: 83.0, endBar: 90.0, bgmGain: 0.65, lowpassHz: 6500 },
  ],
};
