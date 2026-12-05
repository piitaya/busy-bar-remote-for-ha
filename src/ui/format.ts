import { isAction, isNumber, isOpenable, isUnavailable, type Entity } from "../domain/entity";
import { ascii } from "../ha/ascii";
import { t } from "../i18n";

export const optionText = (e: Entity, index: number): string => ascii(e.options[index] ?? "");

export const stateText = (state: string): string => t.states[state] ?? state.charAt(0).toUpperCase() + state.slice(1);

export const colorName = (hue: number): string => t.colors[Math.round((((hue % 360) + 360) % 360) / 30) % 12] ?? "";

const TIGHT_UNITS = ["%", "C", "F"];

function withUnit(e: Entity, text: string): string {
  if (!e.unit) return text;
  return TIGHT_UNITS.includes(e.unit) ? text + e.unit : `${text} ${e.unit}`;
}

export function formatValue(e: Entity, value: number): string {
  const decimals = e.domain === "sensor" ? (value % 1 ? 1 : 0) : e.step < 0.1 ? 2 : e.step < 1 ? 1 : 0;
  return withUnit(e, value.toFixed(decimals));
}

function binaryText(e: Entity): string {
  const pair = t.binary[e.deviceClass];
  if (!pair || (e.state !== "on" && e.state !== "off")) return stateText(e.state);
  return e.state === "on" ? pair[0] : pair[1];
}

export function valueOf(e: Entity): string | undefined {
  if (isAction(e)) return e.state === "unavailable" ? t.unavailable : undefined;
  if (isUnavailable(e)) return t.unavailable;
  if (e.domain === "binary_sensor") return binaryText(e);
  if (e.domain === "sensor") return e.value !== null ? withUnit(e, e.state) : e.state;
  if (e.options.length) return e.value !== null ? optionText(e, e.value) : e.state;
  if (isOpenable(e) && e.level === 0) return stateText("closed");
  if (e.domain !== "media_player" && e.level !== null && (isOpenable(e) || e.state === "on")) return `${e.level}%`;
  if (isNumber(e) && e.state !== "off" && e.value !== null) return formatValue(e, e.value);
  return stateText(e.state);
}
