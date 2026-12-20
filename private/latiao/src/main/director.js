/**
 * 全片场景生命周期与跨幕视窗合成调度器 (`src/main/director.js`)
 *
 * 职责：
 * 1. 纯函数 `renderAt(t)` 驱动全片 87 小节 18 幕绘制。
 * 2. 联动 `SceneCacheManager`：进入第 `i` 幕时确保 `i`（及即将到来的 `i+1`）已在离屏画布预烘焙，
 *    同时自动卸载滑出 `[i-1, i+1]` 窗口外的历史场景显存，杜绝长时渲染 OOM。
 */

import {aperture, reveal, veil, makePaper} from './cuts.js';
import * as subtitles from '../data/subtitles.js';
import { WIDTH, HEIGHT, barToTime, resolveClock, smoothstep } from '../beat/timeline.js';
import { SceneCacheManager, bake2DLayer } from '../kit/cache.js';
import { ensureLocalFontsLoaded } from '../kit/typography.js';
import { SCENE_MODULES } from '../scenes/index.js';

// 只在主画面完成后采样日期背板，避免被镜头变换或场景裁切影响。
function dateOverlay(ctx, clock) {
  const {sceneIndex:i, localBar:b, dateLabel, bar} = clock;
  const d = subtitles.timelineLabels;
  let label=dateLabel, opacity=1;
  if(i===0 && b>=3.78)label=d.s01_shinkansen;
  if(i===5){
    if(b>=2.81) label=d.s06_botanical;
    opacity=smoothstep(0,.16,Math.abs(b-2.81));
  }
  if(i===16) opacity=1-smoothstep(3.55,3.95,b);
  if(i===17){
    if(b<1 || (b>5.45 && b<6.75))return;
    label=b>=6.75?d.s16_shekou2026:d.s16_shekou2022+(b>=2.95?' · '+d.s16_shekou2024:'');
    opacity=(b<6?smoothstep(1,1.2,b)*(1-smoothstep(5.25,5.45,b)):smoothstep(6.75,7,b)*(1-smoothstep(10.68,11,b)));
  }
  if(i===18)opacity=smoothstep(.76,1,b)*(1-smoothstep(88,89,bar));
  if(!label||opacity<=0)return;
  ctx.save();
  ctx.globalAlpha=opacity;
  ctx.font='24px "JetBrains Mono",monospace';
  const w=Math.ceil(ctx.measureText(label).width)+46,x=1864-w;
  ctx.beginPath();ctx.roundRect(x,36,w,52,26);ctx.clip();
  ctx.filter='blur(4px)';
  ctx.drawImage(ctx.canvas,x-12,24,w+24,76,x-12,24,w+24,76);
  ctx.filter='none';ctx.fillStyle='rgba(15,20,30,.62)';ctx.fill();
  ctx.globalAlpha=opacity;ctx.fillStyle='#fffaf0';ctx.textBaseline='middle';
  ctx.fillText(label,x+23,62);ctx.restore();
}
export class FilmDirector {
  constructor(canvas, { windowRadius = 1 } = {}) {
    this.canvas = canvas;
    this.ctx = canvas.getContext('2d', { alpha: false, willReadFrequently: true });
    this.ctx.lineCap = 'round';
    this.ctx.lineJoin = 'round';
    this.ctx.imageSmoothingEnabled = true;
    this.ctx.imageSmoothingQuality = 'high';
    this.cache = new SceneCacheManager({ windowRadius });
    this.porthole = null;
    this.paper = makePaper();
    this.ready = false;
  }

  async init() {
    await ensureLocalFontsLoaded();
    // 预烘焙开场首幕，确保第 0 帧立即可画
    this.ensureSceneBaked(0);
    this.ready = true;
    return this;
  }

  ensureSceneBaked(sceneIndex) {
    if (sceneIndex < 0 || sceneIndex >= SCENE_MODULES.length) return null;
    const mod = SCENE_MODULES[sceneIndex];
    return this.cache.ensure(sceneIndex, () => mod.initScene(subtitles));
  }

  /**
   * 渲染指定全局秒数 t 的确定性画面，并返回实时调度与显存遥测状态
   */
  renderAt(t) {
    const clock = resolveClock(t);
    const idx = clock.sceneIndex;
    const layers = this.ensureSceneBaked(idx);

    // 临近幕尾 0.55 小节时提前静默预烘焙下一幕，并做柔和跨幕叠化衔接
    const remainingBars = clock.endBar - clock.bar;
    const needNext = remainingBars < 0.55 && idx + 1 < SCENE_MODULES.length;
    let nextLayers = null;
    if (needNext) {
      nextLayers = this.ensureSceneBaked(idx + 1);
    }

    // 立即回收滑出活跃窗口 (idx ± 1) 的所有旧场景离屏缓存
    this.cache.pruneAround(idx);

    const mod = SCENE_MODULES[idx];
    this.ctx.save();
    this.ctx.clearRect(0, 0, WIDTH, HEIGHT);
    // 轻推镜头时以人物面部为支点，日期始终在恢复画布坐标后绘制。
    const shot = {0:[.13,490], 3:[.053,620], 4:[.041,500], 8:[.038,535],
      9:[.055,610],10:[.044,518],11:[.036,520],16:[.025,570],18:[.027,630]}[idx];
    if(shot){
      const amount=idx===0?smoothstep(0,.54,clock.localBar)*(1-smoothstep(2.7,3.3,clock.localBar)):smoothstep(0,1,clock.progress);
      const z=1+shot[0]*amount;
      this.ctx.translate(960*(1-z),shot[1]*(1-z));this.ctx.scale(z,z);
    }
    mod.renderAt(this.ctx, clock, layers, subtitles);
    this.ctx.restore();

    const transition=aperture(clock);
    if(transition && nextLayers){
      this.porthole ??= bake2DLayer(WIDTH,HEIGHT,()=>{});
      const other=this.porthole.getContext('2d');
      other.save();other.clearRect(0,0,WIDTH,HEIGHT);
      const incoming=resolveClock(barToTime(clock.endBar,clock.bpm));
      SCENE_MODULES[idx+1].renderAt(other,incoming,nextLayers,subtitles);
      other.restore();
      reveal(this.ctx,this.porthole,transition);
    }
    if(!(idx===17 && clock.localBar<1) && !(idx===18 && (clock.localBar<1.05 || clock.localBar>5.15))){
      this.ctx.drawImage(this.paper,0,0);
    }
    veil(this.ctx,clock.bar);
    dateOverlay(this.ctx,clock);
    return {
      clock,
      sceneMeta: subtitles.uiCatalog.scenes[idx],
      chapterMeta: subtitles.uiCatalog.chapters.find((c) => c.id === clock.chapter),
      telemetry: this.cache.getTelemetry(),
    };
  }
}
