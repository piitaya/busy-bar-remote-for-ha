import type { Domain, Entity } from "../domain/entity";
import { ALERT_CLASSES } from "./motion";

export const WHITE = "#FFFFFFFF";
export const MUTED = "#FFFFFF73";
export const DIM = "#FFFFFF40";
export const TRACK = "#FFFFFF26";
export const BLACK = "#000000FF";
export const CLEAR = "#00000000";

export const AMBER = "F2A623";
export const GREEN = "8BD450";
export const TEAL = "3ED6A0";
export const BLUE = "4FA8FF";
export const RED = "FF5A4F";
export const PURPLE = "B07CFF";
export const HEAT = "FF8A3D";
export const YELLOW = "FFD24F";
export const OFF = "6E6E6E";

export const rgba = (hex: string): string => `#${hex}FF`;

const channels = (hex: string): number[] => [0, 2, 4].map((i) => parseInt(hex.slice(i, i + 2), 16));

const HEX = Array.from({ length: 256 }, (_, v) => (v < 16 ? "0" : "") + v.toString(16).toUpperCase());

const byte = (v = 0): string => HEX[Math.round(Math.max(0, Math.min(255, v)))]!;

const toHex = (values: number[]): string => byte(values[0]) + byte(values[1]) + byte(values[2]);

export const dim = (hex: string, factor: number): string => toHex(channels(hex).map((v) => v * factor));

export const light = (hex: string, factor: number): string => toHex(channels(hex).map((v) => v + (255 - v) * factor));

const HUE_CACHE_SIZE = 128;
const hueCache = new Map<string, string>();

export function hueHex(hue: number, saturation = 100): string {
  const key = `${hue}|${saturation}`;
  const cached = hueCache.get(key);
  if (cached) return cached;
  if (hueCache.size >= HUE_CACHE_SIZE) hueCache.clear();
  const hex = mixHue(hue, saturation);
  hueCache.set(key, hex);
  return hex;
}

function mixHue(hue: number, saturation: number): string {
  const h = ((hue % 360) + 360) % 360;
  const c = saturation / 100;
  const x = c * (1 - Math.abs(((h / 60) % 2) - 1));
  const m = 1 - c;
  const [r, g, b] =
    h < 60
      ? [c, x, 0]
      : h < 120
        ? [x, c, 0]
        : h < 180
          ? [0, c, x]
          : h < 240
            ? [0, x, c]
            : h < 300
              ? [x, 0, c]
              : [c, 0, x];
  return toHex([(r + m) * 255, (g + m) * 255, (b + m) * 255]);
}

const WARM = [255, 147, 41];
const COOL = [214, 228, 255];

export function kelvinHex(kelvin: number): string {
  const t = Math.max(0, Math.min(1, (kelvin - 2000) / 4500));
  return toHex(WARM.map((w, i) => w + ((COOL[i] ?? w) - w) * t));
}

const DOMAIN_HEX: Partial<Record<Domain, string>> = {
  light: AMBER,
  cover: BLUE,
  valve: BLUE,
  humidifier: TEAL,
  binary_sensor: AMBER,
  automation: PURPLE,
  scene: TEAL,
  script: TEAL,
  media_player: PURPLE,
  input_number: YELLOW,
  number: YELLOW,
  button: TEAL,
  input_button: TEAL,
  select: YELLOW,
  input_select: YELLOW,
  sensor: BLUE,
};

const CLIMATE_HEX: Record<string, string> = {
  heating: HEAT,
  cooling: BLUE,
  heat: HEAT,
  cool: BLUE,
  fan: GREEN,
  drying: TEAL,
  heat_cool: TEAL,
  auto: TEAL,
};

function lightHex(e: Entity): string {
  if (e.state !== "on") return AMBER;
  if (e.colorMode === "color" && e.hue !== null) {
    return e.saturation !== null && e.saturation < 10 ? "FFFFFF" : hueHex(e.hue, e.saturation ?? 100);
  }
  if (e.colorMode === "temp" && e.kelvin !== null) return kelvinHex(e.kelvin);
  return AMBER;
}

function binaryHex(e: Entity): string {
  if (e.state !== "on") return AMBER;
  if (ALERT_CLASSES.includes(e.deviceClass)) return RED;
  return e.deviceClass === "moisture" ? BLUE : AMBER;
}

export function hexOf(e: Entity): string {
  if (e.domain === "light") return lightHex(e);
  if (e.domain === "binary_sensor") return binaryHex(e);
  if (e.domain === "climate") return CLIMATE_HEX[e.activity] ?? CLIMATE_HEX[e.state] ?? GREEN;
  return DOMAIN_HEX[e.domain] ?? GREEN;
}
