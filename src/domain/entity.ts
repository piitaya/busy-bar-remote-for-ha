export const DOMAINS = [
  "light",
  "switch",
  "fan",
  "input_boolean",
  "cover",
  "valve",
  "scene",
  "script",
  "media_player",
  "climate",
  "humidifier",
  "input_number",
  "number",
  "button",
  "input_button",
  "select",
  "input_select",
  "automation",
  "sensor",
  "binary_sensor",
] as const;

export type Domain = (typeof DOMAINS)[number];

export type Entity = {
  id: string;
  domain: Domain;
  area: string;
  name: string;
  state: string;
  level: number | null;
  supportsLevel: boolean;
  supportsColor: boolean;
  supportsTemp: boolean;
  colorMode: "color" | "temp" | null;
  hue: number | null;
  saturation: number | null;
  kelvin: number | null;
  minKelvin: number;
  maxKelvin: number;
  value: number | null;
  supportsValue: boolean;
  min: number;
  max: number;
  step: number;
  unit: string;
  deviceClass: string;
  options: string[];
  activity: string;
};

export type AdjustMode = "level" | "color" | "saturation" | "temp" | "value" | "option";

const ACTIONS: readonly Domain[] = ["scene", "script", "button", "input_button"];
const NUMBERS: readonly Domain[] = ["climate", "humidifier", "input_number", "number"];
const INACTIVE = ["off", "closed", "standby", "unavailable", "unknown"];

export const isDomain = (domain: string): domain is Domain => (DOMAINS as readonly string[]).includes(domain);

export const isAction = (e: Entity): boolean => ACTIONS.includes(e.domain);

export const isNumber = (e: Entity): boolean => NUMBERS.includes(e.domain);

export const isOpenable = (e: Entity): boolean => e.domain === "cover" || e.domain === "valve";

export const isSwitchable = (e: Entity): boolean => e.domain === "light" || e.domain === "fan";

export const isInactive = (e: Entity): boolean => INACTIVE.includes(e.state) && !isAction(e);

export const isUnavailable = (e: Entity): boolean => e.state === "unavailable" || e.state === "unknown";

export const usableSaturation = (e: Entity): number =>
  e.saturation !== null && e.saturation >= 10 ? e.saturation : 100;

export const percentOf = (e: Entity, value: number): number => ((value - e.min) / Math.max(1e-6, e.max - e.min)) * 100;

export function position(e: Entity): number | null {
  if (e.domain === "sensor" || e.domain === "binary_sensor") return null;
  if (e.value !== null && isNumber(e)) return percentOf(e, e.value);
  return e.level;
}
