// Continuous source-field model of the galaxy in the disk plane.
//
// At M2 the model is just bulge + disk; later milestones add the spiral
// perturbation (M3), HII regions, dust, and stars (M6), and an AGN (M8).
// Geometry (inclination, PA) lives in src/geometry/projection.ts and
// transforms screen → disk-plane coords before sample() is called.

import { bulgeIntensity, type BulgeParams } from './bulge.ts';
import { diskIntensity, type DiskParams } from './disk.ts';
import { armEnhancement, DEFAULT_ARM_PARAMS, type ArmParams } from './arms.ts';
import { dustOpacity, DEFAULT_DUST_PARAMS, type DustParams } from './dust.ts';
import { hiiContribution, hiiContributionFromGrid, type HiiRegion, type HiiGrid } from './hii.ts';

export interface ColorTriplet { r: number; g: number; b: number; }

export interface SourceFieldParams {
  bulge: BulgeParams;
  bulgeColor: ColorTriplet;     // warm yellow/orange for the old stellar pop
  disk: DiskParams;
  diskColor: ColorTriplet;      // blue-white for the young disk pop
  arms: ArmParams;
  showArms: boolean;
  dust: DustParams;
  showDust: boolean;
  hiiRegions: HiiRegion[];      // [] disables HII
  hiiColor: ColorTriplet;
  exposure: number;             // multiplicative gain into 0..255 RGB
}

export const DEFAULT_PARAMS: SourceFieldParams = {
  bulge: { Ie: 1.0, re: 0.18, n: 1.5 },
  bulgeColor: { r: 255, g: 188, b: 95 },
  disk: { I0: 0.7, hR: 1.15 },
  diskColor: { r: 110, g: 165, b: 255 },
  arms: DEFAULT_ARM_PARAMS,
  showArms: true,
  dust: DEFAULT_DUST_PARAMS,
  showDust: true,
  hiiRegions: [],
  hiiColor: { r: 255, g: 95, b: 155 },
  exposure: 1.85,
};

/**
 * Sample the colour at a point (x, y) in disk-plane units.
 * The pattern rotation is now applied UPSTREAM in the screen-to-disk
 * projection (see makePixelToDiskMapper) — this function just samples.
 *
 * The highlight roll-off is applied to the *peak* channel and all three are
 * scaled by the same ratio — that preserves hue, so a saturated orange bulge
 * stays orange instead of bleaching to white as it brightens.
 */
export function sampleSourceField(
  x: number,
  y: number,
  p: SourceFieldParams = DEFAULT_PARAMS,
  hiiGrid: HiiGrid | null = null,
): ColorTriplet {
  const r = Math.hypot(x, y);
  const Ib = bulgeIntensity(r, p.bulge);
  let Id = diskIntensity(r, p.disk);

  if (p.showArms) Id *= armEnhancement(x, y, p.arms);

  // Stellar continuum (bulge + disk).
  let cr = Ib * p.bulgeColor.r + Id * p.diskColor.r;
  let cg = Ib * p.bulgeColor.g + Id * p.diskColor.g;
  let cb = Ib * p.bulgeColor.b + Id * p.diskColor.b;

  // Dust attenuation: foreground screen across the stellar light.
  if (p.showDust) {
    const tau = dustOpacity(x, y, p.dust, p.arms);
    if (tau > 0) {
      const t = Math.exp(-tau);
      cr *= t;
      cg *= t;
      cb *= t;
    }
  }

  // HII emission added on top — pink Hα where star formation is.
  if (hiiGrid !== null) {
    const h = hiiContributionFromGrid(x, y, hiiGrid, p.hiiColor);
    cr += h.r;
    cg += h.g;
    cb += h.b;
  } else if (p.hiiRegions.length > 0) {
    const h = hiiContribution(x, y, p.hiiRegions, p.hiiColor);
    cr += h.r;
    cg += h.g;
    cb += h.b;
  }

  cr *= p.exposure;
  cg *= p.exposure;
  cb *= p.exposure;

  const peak = Math.max(cr, cg, cb);
  if (peak > 0) {
    const compressed = (255 * peak) / (peak + 255);
    const k = compressed / peak;
    cr *= k;
    cg *= k;
    cb *= k;
  }

  return { r: cr, g: cg, b: cb };
}

/**
 * Render the source field into an ImageData buffer.
 * `pixelToDisk(px, py, out)` writes the disk-plane coordinate that the
 * given pixel samples — supplied by src/geometry/projection.ts so this
 * module knows nothing about inclination or PA.
 */
export function renderSourceField(
  imageData: ImageData,
  pixelToDisk: (px: number, py: number, out: { x: number; y: number }) => void,
  params: SourceFieldParams = DEFAULT_PARAMS,
  hiiGrid: HiiGrid | null = null,
): void {
  const { width, height, data } = imageData;
  const out = { x: 0, y: 0 };
  let i = 0;
  for (let py = 0; py < height; py++) {
    for (let px = 0; px < width; px++) {
      pixelToDisk(px, py, out);
      const c = sampleSourceField(out.x, out.y, params, hiiGrid);
      data[i++] = c.r;
      data[i++] = c.g;
      data[i++] = c.b;
      data[i++] = 255;
    }
  }
}
