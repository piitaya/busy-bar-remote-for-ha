import {
  textWidth,
  type AnimationElement,
  type RectangleElement,
  type TextElement,
  type XpmBitmapElement,
} from "@busy-app/busy-lib";
import { CLEAR, dim, rgba, TRACK, WHITE, BLACK } from "./colors";
import { xpm, type Icon } from "./icons";
import type { Motion } from "./motion";

export type Element = TextElement | RectangleElement | XpmBitmapElement | AnimationElement;

export const TITLE = "Home Assistant";

const WIDTH_CACHE_SIZE = 128;
const widths = new Map<string, number>();

export function smallWidth(content: string): number {
  const cached = widths.get(content);
  if (cached !== undefined) return cached;
  if (widths.size >= WIDTH_CACHE_SIZE) widths.clear();
  const width = textWidth(content, "small");
  widths.set(content, width);
  return width;
}

export const WIDTH = 72;
export const TEXT_X = 17;
export const TOP_Y = -1;
export const NAME_Y = 5;
export const BAR_Y = 14;
export const BAR_H = 2;

const ICON_TOP = 2;
const ICON_ROWS = 11;

const CONTENT = 1;
const OVERLAY = 2;
const PULSE = 4;

export const text = (props: Omit<TextElement, "type">): TextElement => ({ type: "text", z_index: CONTENT, ...props });

export const rect = (props: Omit<RectangleElement, "type">): RectangleElement => ({
  type: "rectangle",
  border_width: 0,
  z_index: CONTENT,
  ...props,
});

export function iconElement(icon: Icon, hex: string, lit: boolean): XpmBitmapElement {
  const y = ICON_TOP + Math.floor((ICON_ROWS - icon.length) / 2);
  return { type: "xpmbitmap", z_index: CONTENT, id: "icon", data: xpm(icon, hex, lit), x: 1, y };
}

export function movingIcon({ path, section }: Motion, id = "motion", x = 1): AnimationElement {
  return { id, type: "animation", path, section, loop: true, x, y: ICON_TOP, z_index: CONTENT };
}

export function pulse(count: number): AnimationElement {
  return { id: `pulse_${count % 2}`, type: "animation", path: "animations/pulse.anim", x: 0, y: 0, z_index: PULSE };
}

const track = () =>
  rect({ id: "track", x: 0, y: BAR_Y, width: WIDTH, height: BAR_H, fill: "solid", fill_colors: [TRACK] });

const GLOW_MIN = 4;
const GLOW_MAX = 12;

export function stepBar(index: number, count: number, hex: string): Element[] {
  const half = Math.max(GLOW_MIN, Math.min(GLOW_MAX, Math.round(WIDTH / count)));
  const mid = count > 1 ? half + Math.round(((WIDTH - 2 * half) * index) / (count - 1)) : WIDTH / 2;
  const glow = { y: BAR_Y, width: half, height: BAR_H, fill: "gradient_h" as const };
  return [
    track(),
    rect({ id: "bar", x: mid - half, ...glow, fill_colors: [`#${hex}00`, rgba(hex)] }),
    rect({ id: "bar_end", x: mid, ...glow, fill_colors: [rgba(hex), `#${hex}00`] }),
  ];
}

const LIST_GLOW = "808080";

export const listBar = (index: number, count: number): Element[] => (count > 1 ? stepBar(index, count, LIST_GLOW) : []);

export function bar(level: number, hex: string): Element[] {
  if (level <= 0) return [track()];
  const width = Math.max(1, Math.round((WIDTH * level) / 100));
  const fill = rect({
    id: "bar",
    x: 0,
    y: BAR_Y,
    width,
    height: BAR_H,
    fill: "gradient_h",
    fill_colors: [rgba(dim(hex, 0.25)), rgba(hex)],
  });
  return [track(), fill];
}

export function marker(position: number): Element[] {
  const x = Math.max(1, Math.min(WIDTH - 2, Math.round(position * (WIDTH - 1))));
  return [
    rect({
      id: "mark_gap",
      x: x - 1,
      y: BAR_Y,
      width: 3,
      height: BAR_H,
      fill: "solid",
      fill_colors: [BLACK],
      z_index: OVERLAY,
    }),
    rect({
      id: "mark",
      x,
      y: BAR_Y,
      width: 1,
      height: BAR_H,
      fill: "solid",
      fill_colors: [WHITE],
      z_index: OVERLAY + 1,
    }),
  ];
}

export const scrollIfLong = (content: string, width: number) =>
  smallWidth(content) > width ? { scroll_rate: 600, scroll_start_delay: 1500, scroll_repeat_delay: 2000 } : {};

const SPACE = WIDTH - 1 - TEXT_X;
const VALUE_GAP = 3;
const AREA_SHARE = Math.floor((SPACE - VALUE_GAP) / 2);
const FADE_W = 8;
const FADE_H = 6;

export function areaLabel(area: string, color: string, width = SPACE): Element[] {
  const label = text({ id: "area", text: area, font: "small", color, align: "top_left", x: TEXT_X, y: TOP_Y, width });
  if (smallWidth(area) <= width) return [label];
  const fade = rect({
    id: "area_fade",
    x: TEXT_X + width - FADE_W,
    y: 0,
    width: FADE_W,
    height: FADE_H,
    fill: "gradient_h",
    fill_colors: [CLEAR, BLACK],
    z_index: OVERLAY,
  });
  return [label, fade];
}

export function topLine(area: string, areaColor: string, value: string, valueColor: string): Element[] {
  const areaW = Math.min(smallWidth(area), AREA_SHARE);
  const valueW = Math.min(smallWidth(value), SPACE - VALUE_GAP - areaW);
  return [...areaLabel(area, areaColor, SPACE - VALUE_GAP - valueW), valueLabel(value, valueColor, valueW)];
}

export function nameLabel(name: string, color: string, x = TEXT_X, width = WIDTH - x): TextElement {
  return text({
    id: "name",
    text: name,
    font: "small",
    color,
    align: "top_left",
    x,
    y: NAME_Y,
    width,
    ...scrollIfLong(name, width),
  });
}

function valueLabel(value: string, color: string, width: number): TextElement {
  const scroll = scrollIfLong(value, width);
  const place =
    "scroll_rate" in scroll
      ? { align: "top_left" as const, x: WIDTH - 1 - width }
      : { align: "top_right" as const, x: WIDTH - 1 };
  return text({ id: "value", text: value, font: "small", color, y: TOP_Y, width, ...place, ...scroll });
}
