// Project a thin galactic disk onto the sky.
//
// Conventions:
//   - The disk lies in its own (x_disk, y_disk) plane.
//   - Inclination i is the angle between the disk normal and the line of
//     sight: i = 0° → face-on, i = 90° → edge-on.
//   - Position angle PA is the on-sky orientation of the projected major
//     axis, measured CCW from screen +x. With PA = 0 the major axis is
//     horizontal; PA = 90° puts it vertical.
//
// Forward (disk → screen, before centring/scaling):
//   sx =  x_disk·cos(PA) − y_disk·cos(i)·sin(PA)
//   sy =  x_disk·sin(PA) + y_disk·cos(i)·cos(PA)
//
// We need the inverse for rendering — given a screen pixel, what's the
// disk-plane coordinate to sample? Inverting the above:
//   x_disk =  sx·cos(PA) + sy·sin(PA)
//   y_disk = (−sx·sin(PA) + sy·cos(PA)) / cos(i)
//
// At i = 90° cos(i) = 0 — edge-on is degenerate (the whole disk projects
// onto a line). We clamp i below π/2 so we don't divide by zero.

export interface ProjectionParams {
  inclinationDeg: number;  // 0 = face-on, 90 = edge-on
  paDeg: number;           // position angle, deg CCW from screen +x
  patternAngleRad?: number;// extra in-disk rotation (spiral pattern advance)
}

/** Returns a closure (px, py) → (x_disk, y_disk) for the given screen origin and scale. */
export function makePixelToDiskMapper(
  proj: ProjectionParams,
  cx: number,
  cy: number,
  unitsPerPixel: number,
): (px: number, py: number, out: { x: number; y: number }) => void {
  const iRad = Math.min(proj.inclinationDeg, 89.5) * (Math.PI / 180);
  const paRad = proj.paDeg * (Math.PI / 180);
  const cosI = Math.cos(iRad);
  const cosPA = Math.cos(paRad);
  const sinPA = Math.sin(paRad);
  const invCosI = 1 / cosI;

  // Compose the pattern rotation into the projection: instead of rotating
  // every per-pixel sample inside the source field, precompute the combined
  // 2×2 affine. (bulge/disk are axisymmetric so rotating the input doesn't
  // affect them; only arms / dust / HII care.)
  const psi = -(proj.patternAngleRad ?? 0);     // sign matches sampleSourceField's old convention
  const cosP = Math.cos(psi);
  const sinP = Math.sin(psi);
  // Final mapping: screen → de-rotate PA → de-foreshorten Y → de-rotate by patternAngle.
  // a, b, c, d encode the combined 2×2.
  const a = cosPA * cosP - sinPA * invCosI * -sinP; // x_disk = a*sx + b*sy
  const b = sinPA * cosP - cosPA * invCosI * -sinP;
  // Wait: re-derive cleanly to avoid sign mistakes — see below.
  void a; void b;

  // Step 1: x_proj =  sx*cosPA + sy*sinPA
  //         y_proj = (-sx*sinPA + sy*cosPA) / cosI
  // Step 2: rotate by psi:
  //         x_disk = x_proj*cosP - y_proj*sinP
  //         y_disk = x_proj*sinP + y_proj*cosP
  // Substitute:
  const ax =  cosPA * cosP - (-sinPA * invCosI) * sinP;
  const bx =  sinPA * cosP - ( cosPA * invCosI) * sinP;
  const ay =  cosPA * sinP + (-sinPA * invCosI) * cosP;
  const by =  sinPA * sinP + ( cosPA * invCosI) * cosP;

  return (px, py, out) => {
    const sx = (px - cx) * unitsPerPixel;
    const sy = (py - cy) * unitsPerPixel;
    out.x = ax * sx + bx * sy;
    out.y = ay * sx + by * sy;
  };
}
