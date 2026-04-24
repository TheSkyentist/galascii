// At v1 we only model the *spiral pattern speed* — a single angular
// velocity Ω_p that rotates the arms (and the HII clumps that ride on
// them) as a rigid body. This sidesteps the well-known winding problem
// you'd hit by using material velocities (v_c flat → ω ∝ 1/r → arms
// wind up after a couple of rotations).
//
// The bulge and exponential disk are axisymmetric so they don't need
// to be advanced; only the non-axisymmetric components rotate.

export interface KinematicState {
  /** Cumulative pattern angle, radians. */
  patternAngle: number;
}

export function advancePattern(
  state: KinematicState,
  patternSpeedDegPerSec: number,
  dtSec: number,
): void {
  state.patternAngle += (patternSpeedDegPerSec * Math.PI / 180) * dtSec;
  // Wrap to keep numbers small; arms have m-fold symmetry so 2π is fine.
  const TWO_PI = Math.PI * 2;
  if (state.patternAngle > TWO_PI) state.patternAngle -= TWO_PI;
  else if (state.patternAngle < -TWO_PI) state.patternAngle += TWO_PI;
}
