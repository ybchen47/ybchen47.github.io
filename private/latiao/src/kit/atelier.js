/**
 * 单例共享 WebGL `p5.brush` + 宣纸/水彩 Shader 预烘焙工坊 (`src/kit/atelier.js`)
 *
 * 为什么使用单例工坊？
 * - Chromium 限制单页同时活跃的 WebGL2 上下文数（约 16 个）。
 * - 18 个场景在 `initScene()` 时共用本工坊中的唯一 `p5.brush` WebGL2 画布绘制水彩晕染（fillBleed）、
 *   水墨皴擦（charcoal / 2B / marker）与手绘钢笔线条（pen / cpencil），
 *   调用 `brush.render()` 后立即快照至轻量级 2D 离屏图层，彻底杜绝 WebGL 上下文耗尽与 OOM。
 */

import * as brush from 'p5.brush/standalone';
import { WIDTH, HEIGHT } from '../beat/timeline.js';
import { bake2DLayer } from './cache.js';
import { stampPaperShader } from './shaders.js';

let sharedBrushCanvas = null;
let brushAvailable = null;

function ensureBrushCanvas(width = WIDTH, height = HEIGHT) {
  if (brushAvailable === false) return null;
  try {
    if (!sharedBrushCanvas) {
      sharedBrushCanvas = document.createElement('canvas');
      sharedBrushCanvas.width = width;
      sharedBrushCanvas.height = height;
      brush.load(sharedBrushCanvas);
      brushAvailable = true;
    } else if (sharedBrushCanvas.width !== width || sharedBrushCanvas.height !== height) {
      sharedBrushCanvas.width = width;
      sharedBrushCanvas.height = height;
      brush.load(sharedBrushCanvas);
    }
    return sharedBrushCanvas;
  } catch (err) {
    console.warn('[atelier] WebGL2 p5.brush unavailable, using 2D fallback:', err?.message || err);
    brushAvailable = false;
    return null;
  }
}

/**
 * 在共享 `p5.brush` 画布上以左上角 `(0, 0) -> (width, height)` 像素坐标系执行手绘笔触并烘焙为 2D 图层。
 *
 * @param {object} options
 * @param {number} [options.width=1920]
 * @param {number} [options.height=1080]
 * @param {number} [options.seed=202408]
 * @param {object|null} [options.paper] 若传入纸张参数，先铺设宣纸/水彩/电影底纹着色器
 * @param {(b: typeof brush, ctx2d: CanvasRenderingContext2D) => void} options.drawBrush
 *        在 WebGL `p5.brush` 上绘制笔触/水彩块面（坐标系已对齐左上角 0,0）
 * @param {(ctx2d: CanvasRenderingContext2D, w: number, h: number) => void} [options.draw2D]
 *        可选：在笔触层之上或之下补充精细 2D 几何结构
 */
export function bakeAtelierLayer({
  width = WIDTH,
  height = HEIGHT,
  seed = 202408,
  paper = null,
  brushComposite = 'multiply',
  under2D = null,
  drawBrush = null,
  over2D = null,
} = {}) {
  return bake2DLayer(width, height, (ctx) => {
    if (paper) {
      stampPaperShader(ctx, width, height, { seed, ...paper });
    }
    if (typeof under2D === 'function') {
      ctx.save();
      under2D(ctx, width, height);
      ctx.restore();
    }
    if (typeof drawBrush === 'function') {
      const bCanvas = ensureBrushCanvas(width, height);
      if (bCanvas) {
        brush.seed(seed);
        brush.noiseSeed(seed + 97);
        brush.angleMode(brush.RADIANS);
        brush.clear('#ffffff');
        brush.noField();
        brush.noFill();
        brush.noWash();
        brush.noHatch();
        brush.noStroke();
        brush.push();
        brush.translate(-width / 2, -height / 2);
        drawBrush(brush, ctx);
        brush.pop();
        brush.render();
        ctx.save();
        ctx.globalCompositeOperation = paper ? brushComposite : 'source-over';
        ctx.drawImage(bCanvas, 0, 0, width, height);
        ctx.restore();
      }
    }
    if (typeof over2D === 'function') {
      ctx.save();
      over2D(ctx, width, height);
      ctx.restore();
    }
  });
}

export { brush };
