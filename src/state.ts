// LiveState — the single mutable object that drives every frame.
// Sliders and URL params write into it; the rAF loop reads from it.

export interface LiveState {
  // geometry / camera
  inclinationDeg: number;
  paDeg: number;
  fov: number; // half-FoV in disk units along the smaller canvas axis

  // animation
  patternSpeedDegPerSec: number;
  paused: boolean;

  // bulge
  bulgeRe: number;
  bulgeN: number;

  // disk
  diskHR: number;

  // arms
  armM: number;                 // number of arms
  armA: number;
  armPitch: number;

  // dust
  dustTauMax: number;

  // HII
  hiiCount: number;
  hiiLifetimeSec: number; // mean lifetime per region (±30% jitter applied internally)

  // tone
  exposure: number;

  // performance
  sourceOversample: number; // source pixels per ASCII cell along each axis
}

export const DEFAULT_STATE: LiveState = {
  inclinationDeg: 55,
  paDeg: 23,
  fov: 2.6,
  patternSpeedDegPerSec: -8,
  paused: false,
  bulgeRe: 0.18,
  bulgeN: 1.5,
  diskHR: 1.15,
  armM: 5,
  armA: 0.85,
  armPitch: 22,
  dustTauMax: 0.9,
  hiiCount: 140,
  hiiLifetimeSec: 4,
  exposure: 1.85,
  sourceOversample: 2,
};

const URL_KEYS: Record<string, keyof LiveState> = {
  i: "inclinationDeg",
  pa: "paDeg",
  fov: "fov",
  omega: "patternSpeedDegPerSec",
  re: "bulgeRe",
  hR: "diskHR",
  arms: "armM",
  armA: "armA",
  pitch: "armPitch",
  dust: "dustTauMax",
  hii: "hiiCount",
  hiiLife: "hiiLifetimeSec",
  exposure: "exposure",
  oversample: "sourceOversample",
};

export function applyHashOverrides(state: LiveState): void {
  // Accept any token of the form key=value; the optional leading scene name
  // (e.g. "#main;i=55") is ignored because it has no '='.
  const tokens = location.hash.replace("#", "").split(";");
  for (const tok of tokens) {
    if (!tok.includes("=")) continue;
    const [k, v] = tok.split("=");
    if (v == null || k == null) continue;
    const stateKey = URL_KEYS[k];
    if (!stateKey) continue;
    const num = Number(v);
    if (Number.isFinite(num)) {
      (state as unknown as Record<string, number | boolean>)[stateKey] = num;
    }
  }
}
