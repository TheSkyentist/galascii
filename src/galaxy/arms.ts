// Spiral-arm perturbation as a multiplicative enhancement on the disk.
//
// The density-wave term is:
//   wave = cos(m·φ - m·ln(r/r0)/tan(p))
// where m is the arm count, p the pitch angle and r0 a reference radius.
// On its own this draws unnaturally clean log-spirals; M33 is *flocculent*,
// so we modulate the wave amplitude with an fBm envelope and add an
// independent fBm fluctuation to break arm continuity.

import { fbm } from "./noise.ts";

export interface ArmParams {
  m: number; // number of arms (2 is canonical)
  pitchDeg: number; // pitch angle of the spiral
  r0: number; // reference radius for the log term
  A: number; // density-wave amplitude
  noiseScale: number; // spatial frequency of fBm modulation (disk-plane units)
  envAmp: number; // contribution of fBm to wave-amplitude envelope (0..1)
  fluctAmp: number; // contribution of independent fBm clouds (0..1)
  innerCutoff: number; // no arm enhancement inside this radius (avoids the
  // log-singularity at r=0 and keeps the bulge clean)
}

export const DEFAULT_ARM_PARAMS: ArmParams = {
  m: 5,
  pitchDeg: 22,
  r0: 0.5,
  A: 0.85,
  noiseScale: 1.6,
  envAmp: 0.85,
  fluctAmp: 0.45,
  innerCutoff: 0.12,
};

/**
 * Multiplicative arm enhancement at disk-plane (x, y).
 * Returns ≥ 0; 1.0 means "no enhancement". Apply only to the disk component
 * — the bulge is dynamically hot and shouldn't show arms.
 */
export function armEnhancement(x: number, y: number, p: ArmParams): number {
  const r = Math.hypot(x, y);
  if (r < p.innerCutoff) return 1;

  const phi = Math.atan2(y, x);
  const pitchRad = (p.pitchDeg * Math.PI) / 180;
  const phaseArg = p.m * phi - (p.m * Math.log(r / p.r0)) / Math.tan(pitchRad);
  const wave = Math.cos(phaseArg);

  // Envelope: an fBm field that modulates the wave amplitude. Where the
  // envelope is low the arms vanish; where it's high they pop. Centred on 1
  // so on average the wave still has its nominal amplitude.
  const env = 1 + p.envAmp * fbm(x * p.noiseScale, y * p.noiseScale, 4);

  // Independent puffy clouds layered on top. These create arm spurs and
  // bright knots that don't sit on the regular wave phase.
  const fluct =
    p.fluctAmp *
    fbm(x * p.noiseScale * 1.7 + 100, y * p.noiseScale * 1.7 + 100, 3);

  const enhancement = 1 + p.A * wave * env + fluct;
  return enhancement < 0 ? 0 : enhancement;
}
