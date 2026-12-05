import {
  isInactive,
  isOpenable,
  isSwitchable,
  percentOf,
  position,
  type AdjustMode,
  type Entity,
} from "../domain/entity";
import { t } from "../i18n";
import { adjustTrack, adjustView, labelOf } from "./adjust";
import { BLUE, DIM, hexOf, MUTED, OFF, RED, rgba, WHITE } from "./colors";
import { valueOf } from "./format";
import { iconOf } from "./icons";
import { LOADING, motionOf } from "./motion";
import {
  areaLabel,
  bar,
  iconElement,
  movingIcon,
  NAME_Y,
  nameLabel,
  text,
  TEXT_X,
  TITLE,
  TOP_Y,
  topLine,
  WIDTH,
  type Element,
} from "./parts";

type Align = "top_left" | "top_right";

export function entityScreen(e: Entity, notice?: string): Element[] {
  const hex = hexOf(e);
  const off = isInactive(e);
  const value = notice ?? valueOf(e);
  const at = position(e);
  const motion = off ? null : motionOf(e);
  const elements: Element[] = [
    motion ? movingIcon(motion) : iconElement(iconOf(e, at), off ? OFF : hex, !off || isOpenable(e)),
    ...(value
      ? topLine(e.area || e.domain, off ? DIM : MUTED, value, off ? DIM : rgba(hex))
      : areaLabel(e.area || e.domain, off ? DIM : MUTED)),
    nameLabel(e.name, off ? MUTED : WHITE),
  ];
  if (at !== null && (!off || isOpenable(e))) elements.push(...bar(Math.round(at), hex));
  return elements;
}

export function moveScreen(e: Entity, index: number, total: number): Element[] {
  const hex = hexOf(e);
  const value = `${index + 1}/${total}`;
  return [
    iconElement(iconOf(e, position(e)), hex, true),
    ...topLine(t.move, MUTED, value, WHITE),
    nameLabel(e.name, WHITE),
  ];
}

const ARROW_W = 6;

function arrow(id: string, glyph: string, enabled: boolean, hex: string, x: number, align: Align): Element {
  return text({ id, text: glyph, font: "small", color: enabled ? rgba(hex) : DIM, align, x, y: NAME_Y });
}

export function optionScreen(e: Entity, value: number): Element[] {
  const view = adjustView(e, "option", value);
  const x = TEXT_X + ARROW_W;
  return [
    iconElement(iconOf(e, null), view.hex, true),
    ...areaLabel(e.name, MUTED),
    arrow("prev", "<", value > 0, view.hex, TEXT_X, "top_left"),
    nameLabel(view.text, rgba(view.hex), x, WIDTH - 1 - ARROW_W - x),
    arrow("next", ">", value < e.options.length - 1, view.hex, WIDTH - 1, "top_right"),
    ...adjustTrack(e, "option", value, view.hex),
  ];
}

function isOffWhileAdjusting(e: Entity, mode: AdjustMode, value: number): boolean {
  const switchable = isSwitchable(e);
  if (mode === "level" && switchable) return value === 0;
  return !isOpenable(e) && (isInactive(e) || (switchable && e.state !== "on"));
}

export function adjustScreen(e: Entity, mode: AdjustMode, value: number): Element[] {
  const level = mode === "level" ? value : mode === "value" ? percentOf(e, value) : position(e);
  const view = adjustView(e, mode, value);
  const off = isOffWhileAdjusting(e, mode, value);
  const hex = off ? OFF : view.hex;
  return [
    iconElement(iconOf(e, level), hex, !off),
    ...areaLabel(labelOf(e, mode), MUTED),
    text({
      id: "name",
      text: off && mode === "level" ? t.off : view.text,
      font: "small",
      color: off ? MUTED : rgba(hex),
      align: "top_left",
      x: TEXT_X,
      y: NAME_Y,
    }),
    ...adjustTrack(e, mode, value, view.hex),
  ];
}

export function loadingScreen(): Element[] {
  return [...messageScreen(TITLE, t.loading), movingIcon(LOADING, "spinner", WIDTH - 13)];
}

export function messageScreen(title: string, message: string, alert = false): Element[] {
  return [
    text({ id: "area", text: title, font: "small", color: MUTED, align: "top_left", x: 1, y: TOP_Y }),
    text({
      id: "name",
      text: message,
      font: "small",
      color: alert ? rgba(RED) : WHITE,
      align: "top_left",
      x: 1,
      y: NAME_Y,
      width: WIDTH - 1,
    }),
  ];
}

export function setupScreen(): Element[] {
  return [
    text({ id: "area", text: t.notSetUp, font: "small", color: MUTED, align: "top_left", x: 1, y: TOP_Y }),
    text({ id: "name", text: t.tryDemo, font: "small", color: rgba(BLUE), align: "top_left", x: 1, y: NAME_Y }),
  ];
}
