import { renderFrame } from './scenes/asciiGalaxy.ts';
import { mountControls } from './ui/controls.ts';
import { applyHashOverrides, DEFAULT_STATE } from './state.ts';
import { advancePattern } from './geometry/kinematics.ts';
import { isEmbedMode } from './embed.ts';

const canvas = document.getElementById('galaxy') as HTMLCanvasElement;
const hud = document.getElementById('hud') as HTMLDivElement;
const controlsHost = document.getElementById('controls') as HTMLDivElement;
const stage = canvas.parentElement as HTMLElement;

const ctx = canvas.getContext('2d');
if (!ctx) throw new Error('2D canvas context unavailable');

// Embed mode: hide chrome, let the canvas fill the viewport. Toggled via
// ?embed=1 — the hash still drives state.
const embed = isEmbedMode();
if (embed) document.body.classList.add('embed');

function sizeCanvasToStage(): void {
  const rect = stage.getBoundingClientRect();
  const dpr = window.devicePixelRatio || 1;
  const cssW = Math.max(120, Math.floor(rect.width));
  const cssH = Math.max(120, Math.floor(rect.height));
  canvas.width = Math.round(cssW * dpr);
  canvas.height = Math.round(cssH * dpr);
  canvas.style.width = `${cssW}px`;
  canvas.style.height = `${cssH}px`;
}
sizeCanvasToStage();
window.addEventListener('resize', sizeCanvasToStage);

const state = { ...DEFAULT_STATE };
applyHashOverrides(state);
if (!embed) mountControls(controlsHost, state);

const kin = { patternAngle: 0 };
let simTimeSec = 0;
let lastTime = performance.now();
let smoothedRenderMs = 0;
let smoothedFrameMs = 0;

function tick(now: number): void {
  const dtSec = Math.min(0.1, (now - lastTime) / 1000);
  lastTime = now;
  if (!state.paused) {
    advancePattern(kin, state.patternSpeedDegPerSec, dtSec);
    simTimeSec += dtSec;
  }
  const info = renderFrame({ canvas, ctx: ctx!, hud }, state, kin.patternAngle, simTimeSec);
  if (!embed) {
    smoothedRenderMs = smoothedRenderMs === 0 ? info.renderMs : smoothedRenderMs * 0.9 + info.renderMs * 0.1;
    smoothedFrameMs = smoothedFrameMs === 0 ? dtSec * 1000 : smoothedFrameMs * 0.9 + dtSec * 1000 * 0.1;
    hud.textContent =
      `${info.cells.cols}×${info.cells.rows}   ` +
      `render ${smoothedRenderMs.toFixed(1)}ms   ` +
      `frame ${smoothedFrameMs.toFixed(1)}ms (${(1000 / Math.max(0.1, smoothedFrameMs)).toFixed(0)} fps)   ` +
      `pattern ${(kin.patternAngle * 180 / Math.PI).toFixed(0)}°`;
  }
  requestAnimationFrame(tick);
}
requestAnimationFrame(tick);

window.addEventListener('hashchange', () => location.reload());
