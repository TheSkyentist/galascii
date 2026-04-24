// M4 verification scene: 6×3 contact sheet of (inclination, PA) combinations.
// Each cell renders the same source field through a different projection so
// foreshortening + on-sky rotation can be eyeballed all at once.

import { DEFAULT_PARAMS, renderSourceField } from '../galaxy/sourceField.ts';
import { makePixelToDiskMapper } from '../geometry/projection.ts';

const INCLINATIONS = [0, 15, 30, 45, 60, 75];
const POSITION_ANGLES = [0, 45, 90];

export function renderProjectionsScene(
  canvas: HTMLCanvasElement,
  ctx: CanvasRenderingContext2D,
): void {
  ctx.fillStyle = '#000';
  ctx.fillRect(0, 0, canvas.width, canvas.height);

  const headerH = 28;
  const labelH = 16;
  const cols = INCLINATIONS.length;
  const rows = POSITION_ANGLES.length;
  const cellW = Math.floor(canvas.width / cols);
  const cellH = Math.floor((canvas.height - headerH) / rows);
  const renderH = cellH - labelH;
  const renderW = cellW - 4;

  // The source field's disk extends to ~4 units; pick units-per-pixel so the
  // *face-on* disk just fits inside the cell with margin.
  const fitRadius = Math.min(renderW, renderH) / 2 - 4;
  const unitsPerPixel = 4 / fitRadius;

  // header
  ctx.fillStyle = '#cfd2d8';
  ctx.font = '12px ui-monospace, monospace';
  ctx.textBaseline = 'top';
  ctx.textAlign = 'left';
  ctx.fillText('M4 — projection contact sheet (cols: inclination, rows: PA)', 8, 8);

  for (let row = 0; row < rows; row++) {
    for (let col = 0; col < cols; col++) {
      const i = INCLINATIONS[col]!;
      const pa = POSITION_ANGLES[row]!;
      const x0 = col * cellW;
      const y0 = headerH + row * cellH;

      const map = makePixelToDiskMapper(
        { inclinationDeg: i, paDeg: pa },
        renderW / 2,
        renderH / 2,
        unitsPerPixel,
      );
      const img = ctx.createImageData(renderW, renderH);
      renderSourceField(img, map, DEFAULT_PARAMS);
      ctx.putImageData(img, x0 + 2, y0);

      // cell border so the grid is readable
      ctx.strokeStyle = '#1a1d24';
      ctx.lineWidth = 1;
      ctx.strokeRect(x0 + 1.5, y0 - 0.5, renderW + 1, renderH + 1);

      // label below the cell
      ctx.fillStyle = '#9aa0ad';
      ctx.font = '11px ui-monospace, monospace';
      ctx.textBaseline = 'top';
      ctx.fillText(`i=${i}°  PA=${pa}°`, x0 + 6, y0 + renderH + 2);
    }
  }
}
