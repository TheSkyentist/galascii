// Sersic bulge surface brightness.
//   I(r) = Ie * exp(-bn * ((r / re)^(1/n) - 1))
// bn is the Sersic constant; the Capaccioli (1989) approximation is
// accurate to ~0.1% for n ∈ (0.5, 10).

export interface BulgeParams {
  Ie: number;        // intensity at the half-light radius (linear, 0..1+)
  re: number;        // half-light radius in disk-plane units
  n: number;         // Sersic index (n≈1.5 for M33's pseudobulge)
}

export function sersicBn(n: number): number {
  return 1.9992 * n - 0.3271;
}

export function bulgeIntensity(r: number, p: BulgeParams): number {
  const bn = sersicBn(p.n);
  return p.Ie * Math.exp(-bn * (Math.pow(r / p.re, 1 / p.n) - 1));
}
