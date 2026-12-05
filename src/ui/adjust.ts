import {
  isOpenable,
  isSwitchable,
  percentOf,
  usableSaturation,
  type AdjustMode,
  type Domain,
  type Entity,
} from "../domain/entity";
import { t } from "../i18n";
import { hexOf, hueHex, kelvinHex, rgba, WHITE } from "./colors";
import { colorName, formatValue, optionText, stateText } from "./format";
import { bar, BAR_H, BAR_Y, marker, rect, stepBar, WIDTH, type Element } from "./parts";

const HUE_SEGMENTS = 6;

let hueStops: Element[] | null = null;

function hueBar(hue: number): Element[] {
  hueStops ??= Array.from({ length: HUE_SEGMENTS }, (_, i) => {
    const x = Math.round((WIDTH * i) / HUE_SEGMENTS);
    return rect({
      id: `hue${i}`,
      x,
      y: BAR_Y,
      width: Math.round((WIDTH * (i + 1)) / HUE_SEGMENTS) - x,
      height: BAR_H,
      fill: "gradient_h",
      fill_colors: [rgba(hueHex((360 * i) / HUE_SEGMENTS)), rgba(hueHex((360 * (i + 1)) / HUE_SEGMENTS))],
    });
  });
  return [...hueStops, ...marker(hue / 360)];
}

let tempTrack: { min: number; max: number; el: Element } | null = null;

function tempBar(kelvin: number, min: number, max: number): Element[] {
  if (tempTrack?.min !== min || tempTrack.max !== max) {
    const el = rect({
      id: "temp",
      x: 0,
      y: BAR_Y,
      width: WIDTH,
      height: BAR_H,
      fill: "gradient_h",
      fill_colors: [rgba(kelvinHex(min)), rgba(kelvinHex(max))],
    });
    tempTrack = { min, max, el };
  }
  return [tempTrack.el, ...marker((kelvin - min) / Math.max(1, max - min))];
}

function saturationBar(hue: number, saturation: number): Element[] {
  return [
    rect({
      id: "sat",
      x: 0,
      y: BAR_Y,
      width: WIDTH,
      height: BAR_H,
      fill: "gradient_h",
      fill_colors: [WHITE, rgba(hueHex(hue))],
    }),
    ...marker(saturation / 100),
  ];
}

type AdjustView = { hex: string; text: string };

export function adjustView(e: Entity, mode: AdjustMode, value: number): AdjustView {
  switch (mode) {
    case "color":
      return { hex: hueHex(value, usableSaturation(e)), text: colorName(value) };
    case "saturation": {
      const hue = e.hue ?? 0;
      return { hex: hueHex(hue, value), text: value === 0 ? t.white : `${colorName(hue)} ${value}%` };
    }
    case "temp":
      return { hex: kelvinHex(value), text: `${value}K` };
    case "value":
      return { hex: hexOf(e), text: formatValue(e, value) };
    case "level":
      return { hex: hexOf(e), text: levelText(e, value) };
    case "option":
      return { hex: hexOf(e), text: optionText(e, value) };
  }
}

export function adjustTrack(e: Entity, mode: AdjustMode, value: number, hex: string): Element[] {
  switch (mode) {
    case "color":
      return hueBar(value);
    case "saturation":
      return saturationBar(e.hue ?? 0, value);
    case "temp":
      return tempBar(value, e.minKelvin, e.maxKelvin);
    case "value":
      return bar(Math.round(percentOf(e, value)), hex);
    case "level":
      return bar(value, hex);
    case "option":
      return stepBar(value, e.options.length, hex);
  }
}

function levelText(e: Entity, value: number): string {
  if (value === 0 && isSwitchable(e)) return t.off;
  if (value === 0 && isOpenable(e)) return stateText("closed");
  return `${value}%`;
}

const LEVEL_LABELS: Partial<Record<Domain, "position" | "speed" | "volume">> = {
  cover: "position",
  valve: "position",
  fan: "speed",
  media_player: "volume",
};

export function labelOf(e: Entity, mode: AdjustMode): string {
  if (mode === "level") return t[LEVEL_LABELS[e.domain] ?? "level"];
  if (mode === "value") return e.domain === "climate" || e.domain === "humidifier" ? t.target : t.value;
  if (mode === "option") return e.name;
  return t[mode];
}

export function modeText(e: Entity, mode: AdjustMode): string {
  switch (mode) {
    case "level":
      if (isSwitchable(e) && e.state !== "on") return t.off;
      return e.level !== null ? `${e.level}%` : "-";
    case "color":
      return e.hue !== null ? colorName(e.hue) : "-";
    case "saturation":
      return e.saturation !== null ? `${e.saturation}%` : "-";
    case "temp":
      return e.kelvin !== null ? `${e.kelvin}K` : "-";
    case "value":
      return e.value !== null ? formatValue(e, e.value) : "-";
    case "option":
      return e.value !== null ? optionText(e, e.value) : "-";
  }
}
