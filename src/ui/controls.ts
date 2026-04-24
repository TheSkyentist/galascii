// Slider UI bound to the LiveState object. Mutations go straight to state;
// the rAF loop reads on the next frame.

import type { LiveState } from "../state.ts";
import { buildEmbedUrl } from "../embed.ts";

interface SliderSpec {
  key: Exclude<keyof LiveState, "paused">;
  label: string;
  min: number;
  max: number;
  step: number;
  format?: (v: number) => string;
  onAfterChange?: (state: LiveState) => void;
}

const SLIDERS: SliderSpec[] = [
  {
    key: "inclinationDeg",
    label: "inclination",
    min: 0,
    max: 88,
    step: 1,
    format: (v) => `${v}°`,
  },
  {
    key: "paDeg",
    label: "PA",
    min: 0,
    max: 180,
    step: 1,
    format: (v) => `${v}°`,
  },
  {
    key: "patternSpeedDegPerSec",
    label: "pattern Ω",
    min: -30,
    max: 30,
    step: 0.5,
    format: (v) => `${v.toFixed(1)}°/s`,
  },
  {
    key: "fov",
    label: "FoV",
    min: 1.5,
    max: 4.5,
    step: 0.05,
    format: (v) => `${v.toFixed(2)} hR`,
  },

  {
    key: "bulgeRe",
    label: "bulge re",
    min: 0.05,
    max: 0.6,
    step: 0.01,
    format: (v) => v.toFixed(2),
  },
  {
    key: "diskHR",
    label: "disk hR",
    min: 0.5,
    max: 2.0,
    step: 0.05,
    format: (v) => v.toFixed(2),
  },
  {
    key: "exposure",
    label: "exposure",
    min: 0.5,
    max: 10,
    step: 0.05,
    format: (v) => v.toFixed(2),
  },

  {
    key: "armM",
    label: "arm count",
    min: 1,
    max: 10,
    step: 1,
    format: (v) => `${v}`,
  },
  {
    key: "armA",
    label: "arm strength",
    min: 0,
    max: 1.5,
    step: 0.05,
    format: (v) => v.toFixed(2),
  },
  {
    key: "armPitch",
    label: "arm pitch",
    min: 8,
    max: 40,
    step: 1,
    format: (v) => `${v}°`,
  },

  {
    key: "hiiCount",
    label: "HII count",
    min: 0,
    max: 300,
    step: 10,
    format: (v) => `${v}`,
  },
  {
    key: "hiiLifetimeSec",
    label: "HII lifetime",
    min: 1,
    max: 25,
    step: 0.5,
    format: (v) => `${v.toFixed(1)}s`,
  },
  {
    key: "dustTauMax",
    label: "dust τ",
    min: 0,
    max: 2,
    step: 0.05,
    format: (v) => v.toFixed(2),
  },

  {
    key: "sourceOversample",
    label: "oversample",
    min: 1,
    max: 6,
    step: 1,
    format: (v) => `${v}×`,
  },
];

export function mountControls(host: HTMLElement, state: LiveState): void {
  host.innerHTML = "";
  for (const spec of SLIDERS) {
    const row = document.createElement("label");
    row.style.display = "grid";
    row.style.gridTemplateColumns = "88px 1fr 60px";
    row.style.gap = "6px";
    row.style.alignItems = "center";

    const labelEl = document.createElement("span");
    labelEl.textContent = spec.label;
    labelEl.style.color = "#9aa0ad";

    const input = document.createElement("input");
    input.type = "range";
    input.min = String(spec.min);
    input.max = String(spec.max);
    input.step = String(spec.step);
    const initial = state[spec.key] as number;
    input.value = String(initial);

    const value = document.createElement("span");
    value.style.fontVariantNumeric = "tabular-nums";
    value.style.textAlign = "right";
    value.style.color = "#cfd2d8";
    value.textContent = spec.format ? spec.format(initial) : String(initial);

    input.addEventListener("input", () => {
      const v = Number(input.value);
      (state as unknown as Record<string, number | boolean>)[spec.key] = v;
      value.textContent = spec.format ? spec.format(v) : String(v);
      spec.onAfterChange?.(state);
    });

    row.append(labelEl, input, value);
    host.append(row);
  }

  // Pause toggle
  const pauseBtn = document.createElement("button");
  pauseBtn.className = "copy-btn";
  pauseBtn.textContent = state.paused ? "▶ play" : "⏸ pause";
  pauseBtn.addEventListener("click", () => {
    state.paused = !state.paused;
    pauseBtn.textContent = state.paused ? "▶ play" : "⏸ pause";
  });
  host.append(pauseBtn);

  // Copy embed link
  const copyBtn = document.createElement("button");
  copyBtn.className = "copy-btn";
  copyBtn.textContent = "⎘ copy embed link";
  copyBtn.addEventListener("click", async () => {
    const url = buildEmbedUrl(state);
    try {
      await navigator.clipboard.writeText(url);
      copyBtn.textContent = "✓ copied";
      copyBtn.classList.add("copied");
      setTimeout(() => {
        copyBtn.textContent = "⎘ copy embed link";
        copyBtn.classList.remove("copied");
      }, 1500);
    } catch {
      // Clipboard blocked (insecure context, denied permission, etc.)
      // Fall back to a prompt so the user can copy manually.
      window.prompt("Copy this URL", url);
    }
  });
  host.append(copyBtn);
}
