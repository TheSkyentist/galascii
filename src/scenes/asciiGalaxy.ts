// Live ASCII galaxy renderer. Reads from a shared LiveState object; called
// once per animation frame from main.ts.
//
// Pipeline per frame:
//   1. Build a SourceFieldParams from the current state.
//   2. Render the source field into a small offscreen ImageData
//      (cells × oversample, much smaller than the canvas backing store).
//   3. Pipe through aalib → main canvas.
//   4. Stamp star overlay glyphs.
//   5. Draw HUD text.

import aalib from 'aalib.js';
import {
  DEFAULT_PARAMS,
  renderSourceField,
  type SourceFieldParams,
} from '../galaxy/sourceField.ts';
import { makePixelToDiskMapper } from '../geometry/projection.ts';
import {
  createHiiPopulation,
  stepHiiPopulation,
  DEFAULT_HII_PARAMS,
  type HiiPopulation,
  type HiiRegion,
} from '../galaxy/hii.ts';
import { generateStars, drawStars, DEFAULT_STAR_PARAMS, type Star } from '../galaxy/stars.ts';
import type { LiveState } from '../state.ts';

export interface RenderContext {
  canvas: HTMLCanvasElement;
  ctx: CanvasRenderingContext2D;
  hud: HTMLDivElement;
}

/** Cached objects rebuilt only when their dependencies change. */
class RenderCache {
  hiiPop: HiiPopulation | null = null;
  hiiKey = '';

  stars: Star[] = [];
  starsKey = '';

  offscreen: HTMLCanvasElement = document.createElement('canvas');
  offCtx: CanvasRenderingContext2D = (() => {
    const c = document.createElement('canvas');
    return c.getContext('2d')!;
  })();
  offW = 0;
  offH = 0;
  offImg: ImageData | null = null;
}

const cache = new RenderCache();

function resolveHii(state: LiveState, simTimeSec: number): HiiPopulation | null {
  // Rebuild only on structural changes (count, arm geometry, lifetime).
  // Tweaks to other knobs leave the existing population & ages intact.
  const key =
    `${state.hiiCount}|${state.armM}|${state.armA.toFixed(2)}|${state.armPitch}|${state.hiiLifetimeSec}`;
  if (key !== cache.hiiKey) {
    cache.hiiPop = createHiiPopulation(
      { ...DEFAULT_HII_PARAMS, count: state.hiiCount },
      { ...DEFAULT_PARAMS.arms, m: state.armM, A: state.armA, pitchDeg: state.armPitch },
      state.hiiLifetimeSec,
      simTimeSec,
    );
    cache.hiiKey = key;
  }
  if (cache.hiiPop !== null) stepHiiPopulation(cache.hiiPop, simTimeSec);
  return cache.hiiPop;
}

function resolveStars(width: number, height: number): Star[] {
  const key = `${width}|${height}`;
  if (key !== cache.starsKey) {
    cache.stars = generateStars(width, height, DEFAULT_STAR_PARAMS);
    cache.starsKey = key;
  }
  return cache.stars;
}

function paramsFromState(state: LiveState, hii: HiiRegion[]): SourceFieldParams {
  return {
    ...DEFAULT_PARAMS,
    bulge: { ...DEFAULT_PARAMS.bulge, re: state.bulgeRe, n: state.bulgeN },
    disk: { ...DEFAULT_PARAMS.disk, hR: state.diskHR },
    arms: { ...DEFAULT_PARAMS.arms, m: state.armM, A: state.armA, pitchDeg: state.armPitch },
    dust: { ...DEFAULT_PARAMS.dust, tauMax: state.dustTauMax },
    hiiRegions: hii,
    exposure: state.exposure,
  };
}

export interface FrameInfo {
  renderMs: number;
  cells: { cols: number; rows: number };
}

export function renderFrame(
  rctx: RenderContext,
  state: LiveState,
  patternAngle: number,
  simTimeSec: number,
): FrameInfo {
  const { canvas, ctx } = rctx;
  const { width, height } = canvas;
  const dpr = window.devicePixelRatio || 1;

  // Glyph cell metrics in device pixels.
  const fontSize = 12 * dpr;
  const lineHeight = 14 * dpr;
  const charWidth = 7 * dpr;
  const cols = Math.floor(width / charWidth);
  const rows = Math.floor(height / lineHeight);

  // Source-field grid: cells × oversample. aalib downsamples
  // (oversample × oversample) source pixels per ASCII cell.
  const ov = Math.max(1, Math.round(state.sourceOversample));
  const srcW = cols * ov;
  const srcH = rows * ov;
  if (cache.offW !== srcW || cache.offH !== srcH) {
    cache.offscreen.width = srcW;
    cache.offscreen.height = srcH;
    cache.offCtx = cache.offscreen.getContext('2d')!;
    cache.offW = srcW;
    cache.offH = srcH;
    cache.offImg = cache.offCtx.createImageData(srcW, srcH);
  }

  // Project: pixel → disk plane (with pattern rotation baked into the
  // affine so the per-pixel sampler doesn't repeat trig).
  const fitRadius = Math.min(width, height) / 2 - 8;
  const unitsPerPixel = state.fov / fitRadius;
  const scaleX = width / srcW;
  const scaleY = height / srcH;
  const srcUnitsPerPixel = unitsPerPixel * (scaleX + scaleY) / 2;
  const map = makePixelToDiskMapper(
    { inclinationDeg: state.inclinationDeg, paDeg: state.paDeg, patternAngleRad: patternAngle },
    srcW / 2,
    srcH / 2,
    srcUnitsPerPixel,
  );

  const hii = resolveHii(state, simTimeSec);
  const params = paramsFromState(state, hii?.regions ?? []);

  const t0 = performance.now();
  const img = cache.offImg!;
  renderSourceField(img, map, params, hii?.grid ?? null);

  // Pipeline.
  aalib.read.imageData.fromImageData(img)
    .map(aalib.aa({ width: cols, height: rows, colored: true }))
    .map(aalib.filter.contrast(0.18))
    .map(
      aalib.render.canvas({
        el: canvas,
        width,
        height,
        fontSize,
        lineHeight,
        charWidth,
        fontFamily: 'ui-monospace, monospace',
        background: '#000',
        color: '#fff',
      }),
    )
    .subscribe();

  // Stars overlay (logical → device pixels).
  const stars = resolveStars(width / dpr, height / dpr);
  ctx.save();
  ctx.scale(dpr, dpr);
  drawStars(ctx, stars, 1);
  ctx.restore();

  const renderMs = performance.now() - t0;
  return { renderMs, cells: { cols, rows } };
}
