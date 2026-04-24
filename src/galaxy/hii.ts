// HII regions — bright Hα-emitting clumps at the sites of recent star
// formation, biased to live where the spiral perturbation is strong.
//
// At M6 they are static (positions baked at startup with a fixed seed). M8
// will add stochastic birth/death and time-varying brightness.
//
// Hα at 6563 Å + [NII] at 6548/6584 Å reads as that characteristic magenta-
// pink in true-colour astronomy images.

import { armEnhancement, type ArmParams } from './arms.ts';
import { mulberry32 } from './rng.ts';

export interface HiiRegion {
  x: number;
  y: number;
  sigma: number;        // Gaussian radius (disk-plane units)
  brightness: number;   // current effective emission (driven by temporal envelope)
  peakBrightness: number; // intrinsic max brightness during this region's life
  birthTime: number;    // simulation seconds when this region was born
  lifetime: number;     // seconds this incarnation lives
}

export interface HiiParams {
  count: number;     // target number of regions
  sigmaMin: number;
  sigmaMax: number;
  brightnessMin: number;
  brightnessMax: number;
  rMax: number;      // sample disk-plane radius up to this
  acceptScale: number;// converts (armEnhancement - 1) → acceptance probability
  color: { r: number; g: number; b: number };
  seed: number;
}

/**
 * Temporal envelope for an HII burst, in [0, 1].
 * Fast rise (rise * lifetime), long cosine decay.
 *   t = age / lifetime ∈ [0, 1]
 */
export function hiiEnvelope(t: number): number {
  if (t <= 0 || t >= 1) return 0;
  const rise = 0.08;
  if (t < rise) {
    // 0 → 1 cosine ramp
    return 0.5 - 0.5 * Math.cos((Math.PI * t) / rise);
  }
  // 1 → 0 cosine decay over the remaining (1 - rise)
  return 0.5 + 0.5 * Math.cos((Math.PI * (t - rise)) / (1 - rise));
}

export const DEFAULT_HII_PARAMS: HiiParams = {
  count: 140,
  sigmaMin: 0.025,
  sigmaMax: 0.07,
  brightnessMin: 0.35,
  brightnessMax: 0.95,
  rMax: 2.4,
  acceptScale: 0.85,
  color: { r: 255, g: 95, b: 155 },
  seed: 0xC0DE,
};

/**
 * Try to draw one arm-biased (x, y) position. Returns null if rejection
 * sampling failed within `maxAttempts`. Used both at population creation
 * and at respawn time.
 */
function pickArmPosition(
  rng: () => number,
  p: HiiParams,
  arms: ArmParams,
  maxAttempts: number,
): { x: number; y: number } | null {
  for (let i = 0; i < maxAttempts; i++) {
    const r = Math.sqrt(rng()) * p.rMax;
    const phi = rng() * Math.PI * 2;
    const x = r * Math.cos(phi);
    const y = r * Math.sin(phi);
    const enh = armEnhancement(x, y, arms);
    const acceptProb = Math.min(1, Math.max(0, (enh - 1) * p.acceptScale));
    if (rng() < acceptProb) return { x, y };
  }
  return null;
}

/**
 * Build a static population of HII regions with no temporal evolution.
 * Used by debug stills only; the live scene uses createHiiPopulation.
 */
export function generateHiiRegions(p: HiiParams, arms: ArmParams): HiiRegion[] {
  const rng = mulberry32(p.seed);
  const out: HiiRegion[] = [];
  let attempts = 0;
  const maxAttempts = p.count * 40;
  while (out.length < p.count && attempts < maxAttempts) {
    attempts++;
    const pos = pickArmPosition(rng, p, arms, 1);
    if (pos === null) continue;
    const peak = p.brightnessMin + rng() * (p.brightnessMax - p.brightnessMin);
    out.push({
      x: pos.x,
      y: pos.y,
      sigma: p.sigmaMin + rng() * (p.sigmaMax - p.sigmaMin),
      brightness: peak,
      peakBrightness: peak,
      birthTime: 0,
      lifetime: Infinity,
    });
  }
  return out;
}

// ────────────────────────────────────────────────────────────────────────────
// Live, time-evolving population. Regions are born, brighten, fade, die,
// respawn elsewhere on the arms.

export interface HiiPopulation {
  regions: HiiRegion[];
  grid: HiiGrid | null;
  rng: () => number;
  basis: HiiParams;
  arms: ArmParams;
  meanLifetime: number;
}

function birthRegion(
  reg: HiiRegion,
  pop: HiiPopulation,
  currentTimeSec: number,
  /** if > 0, the region's age starts at random within [0, ageOffsetMax]
   *  so initial populations don't all burst in lockstep */
  ageOffsetMax: number,
): boolean {
  const pos = pickArmPosition(pop.rng, pop.basis, pop.arms, 60);
  if (pos === null) return false;
  reg.x = pos.x;
  reg.y = pos.y;
  reg.sigma = pop.basis.sigmaMin + pop.rng() * (pop.basis.sigmaMax - pop.basis.sigmaMin);
  reg.peakBrightness =
    pop.basis.brightnessMin + pop.rng() * (pop.basis.brightnessMax - pop.basis.brightnessMin);
  reg.lifetime = pop.meanLifetime * (0.7 + 0.6 * pop.rng()); // ±30% jitter
  const ageOffset = ageOffsetMax > 0 ? pop.rng() * Math.min(ageOffsetMax, reg.lifetime) : 0;
  reg.birthTime = currentTimeSec - ageOffset;
  reg.brightness = reg.peakBrightness * hiiEnvelope(ageOffset / reg.lifetime);
  return true;
}

export function createHiiPopulation(
  basis: HiiParams,
  arms: ArmParams,
  meanLifetime: number,
  currentTimeSec: number,
): HiiPopulation {
  const pop: HiiPopulation = {
    regions: [],
    grid: null,
    rng: mulberry32(basis.seed),
    basis,
    arms,
    meanLifetime,
  };
  const blank = (): HiiRegion => ({
    x: 0, y: 0, sigma: 0, brightness: 0, peakBrightness: 0, birthTime: 0, lifetime: 0,
  });
  let attempts = 0;
  const maxAttempts = basis.count * 4;
  while (pop.regions.length < basis.count && attempts < maxAttempts) {
    attempts++;
    const reg = blank();
    if (birthRegion(reg, pop, currentTimeSec, meanLifetime)) {
      pop.regions.push(reg);
    }
  }
  pop.grid = pop.regions.length > 0 ? buildHiiGrid(pop.regions) : null;
  return pop;
}

/**
 * Advance temporal envelopes; respawn regions that have aged past their
 * lifetime. The grid is rebuilt only on frames where at least one region
 * actually moved.
 */
export function stepHiiPopulation(pop: HiiPopulation, currentTimeSec: number): void {
  let moved = false;
  for (let i = 0; i < pop.regions.length; i++) {
    const reg = pop.regions[i]!;
    const age = currentTimeSec - reg.birthTime;
    if (age >= reg.lifetime) {
      if (birthRegion(reg, pop, currentTimeSec, 0)) moved = true;
    } else {
      reg.brightness = reg.peakBrightness * hiiEnvelope(age / reg.lifetime);
    }
  }
  if (moved) pop.grid = buildHiiGrid(pop.regions);
}

/**
 * Sum of HII Gaussian contributions at disk-plane (x, y), expressed as
 * additive RGB to be folded into the source field colour.
 */
export function hiiContribution(
  x: number,
  y: number,
  regions: HiiRegion[],
  color: { r: number; g: number; b: number },
): { r: number; g: number; b: number } {
  let r = 0, g = 0, b = 0;
  for (let i = 0; i < regions.length; i++) {
    const reg = regions[i]!;
    const dx = x - reg.x;
    const dy = y - reg.y;
    const d2 = dx * dx + dy * dy;
    const s2 = reg.sigma * reg.sigma;
    if (d2 > 9 * s2) continue;          // 3σ cutoff — Gaussian is ~zero past here
    const k = reg.brightness * Math.exp(-d2 / (2 * s2));
    r += k * color.r;
    g += k * color.g;
    b += k * color.b;
  }
  return { r, g, b };
}

// ────────────────────────────────────────────────────────────────────────────
// Spatial grid for HII lookup. With ~140 clumps in a ±2.5 disk-unit area,
// a 0.25-unit bin gives ~20×20 = 400 cells with avg ~0.4 clumps/cell. Per
// sample we check the 9 cells around (x, y) → ~3-5 clumps inspected, vs
// scanning all 140. Dramatic speed-up at the cost of a one-time build.

export interface HiiGrid {
  bins: HiiRegion[][];   // length = nx * ny
  nx: number;
  ny: number;
  binSize: number;       // disk-plane units per bin
  originX: number;       // disk-plane coord of bin (0,0)'s lower edge
  originY: number;
  searchRadiusBins: number; // how many bin layers to inspect (3σ extent)
}

export function buildHiiGrid(
  regions: HiiRegion[],
  binSize = 0.25,
): HiiGrid {
  let xMin = Infinity, xMax = -Infinity, yMin = Infinity, yMax = -Infinity;
  let maxSigma = 0;
  for (const r of regions) {
    if (r.x < xMin) xMin = r.x;
    if (r.x > xMax) xMax = r.x;
    if (r.y < yMin) yMin = r.y;
    if (r.y > yMax) yMax = r.y;
    if (r.sigma > maxSigma) maxSigma = r.sigma;
  }
  if (regions.length === 0) {
    xMin = yMin = 0; xMax = yMax = 1; maxSigma = 0;
  }
  // Pad by 3σ so 3σ contributions from edge clumps still land in bins.
  const pad = 3 * maxSigma + binSize;
  const originX = xMin - pad;
  const originY = yMin - pad;
  const nx = Math.max(1, Math.ceil((xMax - xMin + 2 * pad) / binSize));
  const ny = Math.max(1, Math.ceil((yMax - yMin + 2 * pad) / binSize));
  const bins: HiiRegion[][] = new Array(nx * ny);
  for (let i = 0; i < bins.length; i++) bins[i] = [];

  for (const r of regions) {
    const ix = Math.floor((r.x - originX) / binSize);
    const iy = Math.floor((r.y - originY) / binSize);
    if (ix < 0 || ix >= nx || iy < 0 || iy >= ny) continue;
    bins[iy * nx + ix]!.push(r);
  }
  const searchRadiusBins = Math.max(1, Math.ceil(3 * maxSigma / binSize));
  return { bins, nx, ny, binSize, originX, originY, searchRadiusBins };
}

const _hiiOut = { r: 0, g: 0, b: 0 };
export function hiiContributionFromGrid(
  x: number,
  y: number,
  grid: HiiGrid,
  color: { r: number; g: number; b: number },
): { r: number; g: number; b: number } {
  let r = 0, g = 0, b = 0;
  const ix = Math.floor((x - grid.originX) / grid.binSize);
  const iy = Math.floor((y - grid.originY) / grid.binSize);
  const span = grid.searchRadiusBins;
  const ix0 = Math.max(0, ix - span);
  const ix1 = Math.min(grid.nx - 1, ix + span);
  const iy0 = Math.max(0, iy - span);
  const iy1 = Math.min(grid.ny - 1, iy + span);

  for (let by = iy0; by <= iy1; by++) {
    const rowOff = by * grid.nx;
    for (let bx = ix0; bx <= ix1; bx++) {
      const cell = grid.bins[rowOff + bx]!;
      for (let i = 0; i < cell.length; i++) {
        const reg = cell[i]!;
        const dx = x - reg.x;
        const dy = y - reg.y;
        const d2 = dx * dx + dy * dy;
        const s2 = reg.sigma * reg.sigma;
        if (d2 > 9 * s2) continue;
        const k = reg.brightness * Math.exp(-d2 / (2 * s2));
        r += k * color.r;
        g += k * color.g;
        b += k * color.b;
      }
    }
  }
  _hiiOut.r = r; _hiiOut.g = g; _hiiOut.b = b;
  return _hiiOut;
}
