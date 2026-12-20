/**
 * 离屏缓存与 LRU 显存生命周期管理器（防卡顿 & 防 OOM 核心）
 *
 * 设计要点：
 * - 每个场景在 `initScene()` 阶段将静态远景、建筑立面、窗框结构及 `p5.brush` 水墨/水彩纸张肌理
 *   一次性预烘焙至离屏画布（2D Canvas 或 p5.Graphics）。
 * - 管理器仅保留 `currentSceneIndex ± windowRadius` 范围内的场景缓存；
 *   一旦场景滑出活跃窗口，立即调用 `.remove()` 并清零画布尺寸以主动释放显存。
 */

function disposeLayer(layer) {
  if (!layer) return;
  if (typeof layer.remove === 'function') {
    try {
      layer.remove();
    } catch {
      // ignore p5 cleanup edge cases
    }
  }
  const el = layer.elt || layer.canvas || (layer instanceof HTMLCanvasElement ? layer : null);
  if (el && typeof el.width === 'number') {
    el.width = 0;
    el.height = 0;
  }
}

function estimateLayerBytes(layer) {
  if (!layer) return 0;
  const w = layer.width || layer.elt?.width || 0;
  const h = layer.height || layer.elt?.height || 0;
  return w * h * 4;
}

export class SceneCacheManager {
  constructor({ windowRadius = 1 } = {}) {
    this.windowRadius = windowRadius;
    /** @type {Map<number, { layers: Record<string, any>, bytes: number, createdAt: number }>} */
    this.entries = new Map();
    this.stats = {
      bakes: 0,
      evictions: 0,
    };
  }

  has(sceneIndex) {
    return this.entries.has(sceneIndex);
  }

  get(sceneIndex) {
    return this.entries.get(sceneIndex)?.layers || null;
  }

  /**
   * 确保目标场景的静态离屏缓存已就绪；若尚未烘焙则调用 bakeFn() 一次性生成
   */
  ensure(sceneIndex, bakeFn) {
    const existing = this.entries.get(sceneIndex);
    if (existing) {
      return existing.layers;
    }
    const t0 = typeof performance !== 'undefined' ? performance.now() : Date.now();
    const layers = bakeFn() || {};
    let bytes = 0;
    for (const val of Object.values(layers)) {
      if (Array.isArray(val)) {
        for (const item of val) bytes += estimateLayerBytes(item);
      } else {
        bytes += estimateLayerBytes(val);
      }
    }
    const bakeMs = (typeof performance !== 'undefined' ? performance.now() : Date.now()) - t0;
    this.entries.set(sceneIndex, {
      layers,
      bytes,
      bakeMs,
      createdAt: Date.now(),
    });
    this.stats.bakes += 1;
    return layers;
  }

  /**
   * 释放窗口 [activeIndex - windowRadius, activeIndex + windowRadius] 之外的所有场景显存
   */
  pruneAround(activeIndex) {
    for (const [idx, entry] of this.entries.entries()) {
      if (Math.abs(idx - activeIndex) > this.windowRadius) {
        this.evict(idx, entry);
      }
    }
  }

  evict(sceneIndex, entry = this.entries.get(sceneIndex)) {
    if (!entry) return;
    for (const val of Object.values(entry.layers)) {
      if (Array.isArray(val)) {
        for (const item of val) disposeLayer(item);
      } else if (val && (val.width !== undefined || typeof val.remove === 'function')) {
        disposeLayer(val);
      }
    }
    this.entries.delete(sceneIndex);
    this.stats.evictions += 1;
  }

  clearAll() {
    for (const [idx, entry] of this.entries.entries()) {
      this.evict(idx, entry);
    }
  }

  /** 返回实时显存/离屏缓存指标，用于 HUD 与阶段性能验收 */
  getTelemetry() {
    let activeBytes = 0;
    const cachedScenes = [];
    for (const [idx, entry] of this.entries.entries()) {
      activeBytes += entry.bytes;
      cachedScenes.push({
        sceneIndex: idx,
        mb: +(entry.bytes / 1048576).toFixed(2),
        bakeMs: +entry.bakeMs.toFixed(1),
      });
    }
    return {
      activeCount: this.entries.size,
      activeMB: +(activeBytes / 1048576).toFixed(2),
      totalBakes: this.stats.bakes,
      totalEvictions: this.stats.evictions,
      cachedScenes,
    };
  }
}

/** 创建轻量级 2D 离屏图层并执行一次性烘焙回调 */
export function bake2DLayer(width, height, drawFn) {
  const canvas = document.createElement('canvas');
  canvas.width = width;
  canvas.height = height;
  const ctx = canvas.getContext('2d', { willReadFrequently: true });
  ctx.lineCap = 'round';
  ctx.lineJoin = 'round';
  drawFn(ctx, width, height);
  return canvas;
}
