import { isSwitchable, type AdjustMode, type Entity } from "./entity";

const LEVEL_STEP = 5;
const HUE_STEP = 10;
const SATURATION_STEP = 5;
const KELVIN_STEP = 100;

const clamp = (value: number, min: number, max: number) => Math.max(min, Math.min(max, value));

const floorPercent = (value: number) => Math.floor(value + 1e-9);

function decimalsOf(step: number): number {
  const text = String(step);
  const dot = text.indexOf(".");
  return dot < 0 ? 0 : Math.min(6, text.length - dot - 1);
}

export function modesOf(e: Entity): AdjustMode[] {
  if (e.domain === "light") {
    const modes: AdjustMode[] = [];
    if (e.supportsLevel) modes.push("level");
    if (e.supportsColor) modes.push("color", "saturation");
    if (e.supportsTemp) modes.push("temp");
    return modes;
  }
  if (e.options.length > 1) return ["option"];
  if (e.supportsLevel) return ["level"];
  if (e.supportsValue) return ["value"];
  return [];
}

export function initialValue(e: Entity, mode: AdjustMode): number {
  switch (mode) {
    case "color":
      return e.hue ?? 0;
    case "saturation":
      return e.saturation ?? 100;
    case "temp":
      return e.kelvin ?? Math.round((e.minKelvin + e.maxKelvin) / 2 / KELVIN_STEP) * KELVIN_STEP;
    case "value":
      return e.value ?? e.min;
    case "option":
      return e.value ?? 0;
    case "level":
      if (isSwitchable(e) && e.state !== "on") return 0;
      return e.level ?? (e.state === "on" ? 100 : 0);
  }
}

export const needsConfirm = (mode: AdjustMode): boolean => mode === "option";

export function step(e: Entity, mode: AdjustMode, value: number, delta: number): number {
  switch (mode) {
    case "color":
      return clamp(value + delta * HUE_STEP, 0, 360);
    case "saturation":
      return clamp(value + delta * SATURATION_STEP, 0, 100);
    case "temp":
      return clamp(value + delta * KELVIN_STEP, e.minKelvin, e.maxKelvin);
    case "value": {
      const next = e.min + Math.round((value + delta * e.step - e.min) / e.step) * e.step;
      return clamp(Number(next.toFixed(decimalsOf(e.step))), e.min, e.max);
    }
    case "option":
      return clamp(value + Math.sign(delta), 0, e.options.length - 1);
    case "level": {
      const size = e.domain === "fan" && e.step >= LEVEL_STEP ? e.step : LEVEL_STEP;
      const min = e.domain === "light" ? 1 : e.domain === "fan" ? floorPercent(size) : 0;
      if (value === 0 && min > 0 && delta < 0) return 0;
      const from = delta > 0 ? Math.floor(value / size + 0.05) : Math.ceil(value / size - 0.05);
      return clamp(floorPercent((from + delta) * size), min, 100);
    }
  }
}
