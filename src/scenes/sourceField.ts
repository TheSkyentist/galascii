// Single-view source field render. Reads inclination/PA from URL params:
//   #source           → face-on
//   #source;i=45;pa=30

import { DEFAULT_PARAMS, renderSourceField } from '../galaxy/sourceField.ts';
import { makePixelToDiskMapper } from '../geometry/projection.ts';

function parseParams(): { inclinationDeg: number; paDeg: number } {
  const tokens = location.hash.replace('#', '').split(';').slice(1);
  const out = { inclinationDeg: 0, paDeg: 0 };
  for (const tok of tokens) {
    const [k, v] = tok.split('=');
    if (k === 'i' && v != null) out.inclinationDeg = Number(v);
    if (k === 'pa' && v != null) out.paDeg = Number(v);
  }
  return out;
}

export function renderSourceFieldScene(
  canvas: HTMLCanvasElement,
  ctx: CanvasRenderingContext2D,
): void {
  const { width, height } = canvas;
  const fitRadius = Math.min(width, height) / 2 - 16;
  const unitsPerPixel = 4 / fitRadius;
  const proj = parseParams();

  const map = makePixelToDiskMapper(proj, width / 2, height / 2, unitsPerPixel);
  const img = ctx.createImageData(width, height);
  renderSourceField(img, map, DEFAULT_PARAMS);
  ctx.putImageData(img, 0, 0);

  ctx.fillStyle = 'rgba(0,0,0,0.55)';
  ctx.fillRect(8, 8, 360, 24);
  ctx.fillStyle = '#cfd2d8';
  ctx.font = '12px ui-monospace, monospace';
  ctx.textBaseline = 'top';
  ctx.textAlign = 'left';
  ctx.fillText(
    `M3/M4 — source field   i=${proj.inclinationDeg}°  PA=${proj.paDeg}°`,
    16,
    14,
  );
}
