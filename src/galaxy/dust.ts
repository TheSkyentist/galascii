// Dust lanes — multiplicative optical-depth attenuation.
//
// Dust in spiral galaxies lives in the cold ISM and traces the spiral
// pattern, but in trailing-spiral convention the dust lanes sit on the
// *inner* edge of arms. We reuse the spiral phase from arms.ts but offset
// it azimuthally so the dust lane leads the bright arm slightly.
// fBm modulates the dust amplitude so the lanes look broken, not painted.

import { fbm } from './noise.ts';
import type { ArmParams } from './arms.ts';

export interface DustParams {
  tauMax: number;        // peak optical depth at the centre of a dust lane
  phaseOffset: number;   // radians — shift dust phase relative to the arms
  noiseScale: number;    // fBm spatial frequency (disk-plane units)
  noiseAmp: number;      // 0..1 — how much fBm modulates the lane amplitude
  innerCutoff: number;   // disk units — no dust inside this radius
  outerFalloff: number;  // disk units — dust optical depth e-folds at this scale
}

export const DEFAULT_DUST_PARAMS: DustParams = {
  tauMax: 0.9,
  phaseOffset: Math.PI / 6,
  noiseScale: 1.4,
  noiseAmp: 0.7,
  innerCutoff: 0.18,
  outerFalloff: 1.6,
};

/** Optical depth τ(x, y) ≥ 0. Apply as I_observed = I_intrinsic · exp(−τ). */
export function dustOpacity(x: number, y: number, p: DustParams, arms: ArmParams): number {
  const r = Math.hypot(x, y);
  if (r < p.innerCutoff) return 0;
  const phi = Math.atan2(y, x);
  const pitchRad = (arms.pitchDeg * Math.PI) / 180;
  const phaseArg = arms.m * phi - (arms.m * Math.log(r / arms.r0)) / Math.tan(pitchRad) + p.phaseOffset;
  // Half-rectified cosine: only the positive lobe makes a lane.
  const lane = Math.max(0, Math.cos(phaseArg));
  // fBm modulation centred on 1 — amplitude is broken up but never negative.
  const env = 1 + p.noiseAmp * fbm(x * p.noiseScale + 7, y * p.noiseScale + 7, 3);
  // Radial fade so dust doesn't extend forever.
  const radial = Math.exp(-(r - p.innerCutoff) / p.outerFalloff);
  const tau = p.tauMax * lane * Math.max(0, env) * radial;
  return tau < 0 ? 0 : tau;
}
