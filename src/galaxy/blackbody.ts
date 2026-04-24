// Blackbody temperature → sRGB approximation (Tanner Helland's piecewise
// fit to Planck radiation, widely used in astronomy visualisation).
// Accurate enough for visual storytelling across stellar temperatures.

export function temperatureToRgb(kelvin: number): { r: number; g: number; b: number } {
  const K = kelvin / 100;
  let r: number, g: number, b: number;

  if (K <= 66) {
    r = 255;
    g = 99.4708025861 * Math.log(K) - 161.1195681661;
    b = K <= 19 ? 0 : 138.5177312231 * Math.log(K - 10) - 305.0447927307;
  } else {
    r = 329.698727446 * Math.pow(K - 60, -0.1332047592);
    g = 288.1221695283 * Math.pow(K - 60, -0.0755148492);
    b = 255;
  }

  return {
    r: Math.max(0, Math.min(255, r)),
    g: Math.max(0, Math.min(255, g)),
    b: Math.max(0, Math.min(255, b)),
  };
}
