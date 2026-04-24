// Exponential disk surface brightness.
//   I(r) = I0 * exp(-r / hR)

export interface DiskParams {
  I0: number;        // central intensity (linear)
  hR: number;        // radial scale length in disk-plane units
}

export function diskIntensity(r: number, p: DiskParams): number {
  return p.I0 * Math.exp(-r / p.hR);
}
