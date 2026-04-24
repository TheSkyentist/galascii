// Background star field — point sources scattered across the SKY plane
// (i.e. screen coordinates, not the disk plane). Kept separate from the
// source-field sampler so stars don't rotate or foreshorten with the disk.
//
// Stars are drawn as overlay characters AFTER aalib rasterises the galaxy.
// At a single source-field pixel a star contributes 1/98th of a 7×14 cell
// average, which would vanish in the AA downsample — so we bypass aalib for
// stars and stamp them as crisp glyphs on top of the rendered ASCII.
//
// Brightness is sampled from u² so most stars are dim; the brightest ~1%
// dominate the visual. Temperature is sampled with an IMF-style bias toward
// the cool end (low-mass red dwarfs are most common by number) but with a
// long tail to ~25 000 K so the occasional blue O/B star is striking.

import { mulberry32 } from './rng.ts';
import { temperatureToRgb } from './blackbody.ts';

export interface Star {
  px: number;          // canvas-pixel position (already screen coords)
  py: number;
  brightness: number;  // 0..1
  color: { r: number; g: number; b: number };
}

export interface StarParams {
  count: number;
  seed: number;
  brightnessMin: number;
  brightnessMax: number;
  tempMinK: number;       // coolest possible star (M dwarf territory)
  tempMaxK: number;       // hottest possible star (early O)
  tempBias: number;       // exponent on the uniform → temperature mapping;
                          // > 1 biases hard toward the cool end
}

export const DEFAULT_STAR_PARAMS: StarParams = {
  count: 320,
  seed: 0xBEEF,
  brightnessMin: 0.10,
  brightnessMax: 0.65,    // capped well below the galaxy's brightest tones
  tempMinK: 2600,
  tempMaxK: 25000,
  tempBias: 3.2,
};

export function generateStars(width: number, height: number, p: StarParams): Star[] {
  const rng = mulberry32(p.seed);
  const out: Star[] = new Array(p.count);
  for (let i = 0; i < p.count; i++) {
    const u = rng();
    const brightness = p.brightnessMin + (p.brightnessMax - p.brightnessMin) * (u * u);
    // Cool-biased temperature: u^bias maps uniform to a distribution skewed
    // toward 0 → most stars come out near tempMinK.
    const tu = Math.pow(rng(), p.tempBias);
    const T = p.tempMinK + (p.tempMaxK - p.tempMinK) * tu;
    out[i] = {
      px: rng() * width,
      py: rng() * height,
      brightness,
      color: temperatureToRgb(T),
    };
  }
  return out;
}

/** Draw stars as overlay glyphs on top of an already-rendered canvas. */
export function drawStars(
  ctx: CanvasRenderingContext2D,
  stars: Star[],
  pixelScale = 1,
): void {
  ctx.save();
  ctx.font = `${11 * pixelScale}px ui-monospace, monospace`;
  ctx.textBaseline = 'middle';
  ctx.textAlign = 'center';
  for (let i = 0; i < stars.length; i++) {
    const s = stars[i]!;
    // Glyph by brightness: dim → '.', mid → '+', bright → '*'.
    const ch = s.brightness < 0.30 ? '.' : s.brightness < 0.55 ? '+' : '*';
    // Modulate the temperature colour by the star's brightness so dim stars
    // are dim *in their own colour*, not bleached toward white.
    const k = s.brightness;
    const r = Math.round(s.color.r * k);
    const g = Math.round(s.color.g * k);
    const b = Math.round(s.color.b * k);
    ctx.fillStyle = `rgb(${r},${g},${b})`;
    ctx.fillText(ch, s.px, s.py);
  }
  ctx.restore();
}
