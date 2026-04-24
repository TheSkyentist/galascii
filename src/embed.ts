// Build a shareable embed URL from the current LiveState.
//
// Output: <origin><pathname>?embed=1#k1=v1;k2=v2;…
// Uses the same hash schema as applyHashOverrides so the embed page can
// hydrate state directly from the URL.

import type { LiveState } from './state.ts';

// Inverse of state.ts's URL_KEYS — kept here so the embed encoder owns the
// "what's serialised into a sharable link" decision.
const STATE_TO_URL: Array<[keyof LiveState, string]> = [
  ['inclinationDeg', 'i'],
  ['paDeg', 'pa'],
  ['fov', 'fov'],
  ['patternSpeedDegPerSec', 'omega'],
  ['bulgeRe', 're'],
  ['diskHR', 'hR'],
  ['armM', 'arms'],
  ['armA', 'armA'],
  ['armPitch', 'pitch'],
  ['dustTauMax', 'dust'],
  ['hiiCount', 'hii'],
  ['hiiLifetimeSec', 'hiiLife'],
  ['exposure', 'exposure'],
  ['sourceOversample', 'oversample'],
];

function fmt(n: number): string {
  // 4 sig figs is enough; trim trailing zeros.
  if (Number.isInteger(n)) return String(n);
  return n.toFixed(4).replace(/0+$/, '').replace(/\.$/, '');
}

export function buildEmbedUrl(state: LiveState): string {
  const url = new URL(location.href);
  url.search = '?embed=1';
  const parts: string[] = [];
  for (const [stateKey, urlKey] of STATE_TO_URL) {
    const v = state[stateKey];
    if (typeof v === 'number' && Number.isFinite(v)) {
      parts.push(`${urlKey}=${fmt(v)}`);
    }
  }
  url.hash = parts.length ? '#' + parts.join(';') : '';
  return url.toString();
}

export function isEmbedMode(): boolean {
  return new URLSearchParams(location.search).get('embed') === '1';
}
