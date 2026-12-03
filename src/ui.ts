import { textWidth, type DisplayDrawParams } from "@busy-app/busy-lib";
import type { Entity } from "./ha";
import { t } from "./i18n";

export type Elements = DisplayDrawParams["elements"];
type El = Elements[number];

const WIDTH = 72;
const TEXT_X = 17;
const TOP_Y = -1;
const NAME_Y = 5;

const WHITE = "#FFFFFFFF";
const MUTED = "#FFFFFF73";
const DIM = "#FFFFFF40";
const TRACK = "#FFFFFF26";

const AMBER = "F2A623";
const GREEN = "8BD450";
const TEAL = "3ED6A0";
const BLUE = "4FA8FF";
const RED = "FF5A4F";
const PURPLE = "B07CFF";
const HEAT = "FF8A3D";
const YELLOW = "FFD24F";
const OFF = "6E6E6E";

const rgba = (hex: string) => `#${hex}FF`;

const toHex = (channels: number[]) =>
  channels.map((v) => ("0" + Math.round(Math.max(0, Math.min(255, v))).toString(16)).slice(-2)).join("").toUpperCase();

export function hueHex(hue: number, saturation = 100): string {
  const h = ((hue % 360) + 360) % 360;
  const c = saturation / 100;
  const x = c * (1 - Math.abs(((h / 60) % 2) - 1));
  const m = 1 - c;
  const [r, g, b] =
    h < 60 ? [c, x, 0] : h < 120 ? [x, c, 0] : h < 180 ? [0, c, x] : h < 240 ? [0, x, c] : h < 300 ? [x, 0, c] : [c, 0, x];
  return toHex([(r + m) * 255, (g + m) * 255, (b + m) * 255]);
}

const WARM = [255, 147, 41];
const COOL = [214, 228, 255];

export function kelvinHex(kelvin: number): string {
  const t = Math.max(0, Math.min(1, (kelvin - 2000) / 4500));
  return toHex(WARM.map((w, i) => w + (COOL[i] - w) * t));
}

const colorName = (hue: number) => t.colors[Math.round((((hue % 360) + 360) % 360) / 30) % 12];

const usableSaturation = (e: Entity) => (e.saturation !== null && e.saturation >= 10 ? e.saturation : 100);

function lightHex(e: Entity): string {
  if (e.state !== "on") return AMBER;
  if (e.colorMode === "color" && e.hue !== null) return e.saturation !== null && e.saturation < 10 ? "FFFFFF" : hueHex(e.hue, e.saturation ?? 100);
  if (e.colorMode === "temp" && e.kelvin !== null) return kelvinHex(e.kelvin);
  return AMBER;
}

function xpm(rows: string[], hex: string, lit = true): string {
  return [
    "! XPM2",
    `${rows[0].length} ${rows.length} 4 1`,
    ". c none",
    `# c #${hex}`,
    `+ c ${lit ? `#${dim(hex, 0.3)}` : "none"}`,
    `* c #${lit ? light(hex, 0.6) : hex}`,
    ...rows,
  ].join("\n");
}

function light(hex: string, factor: number): string {
  return toHex([0, 2, 4].map((i) => {
    const v = parseInt(hex.slice(i, i + 2), 16);
    return v + (255 - v) * factor;
  }));
}

function thermoIcon(level: number | null): string[] {
  const filled = level === null ? 0 : Math.round((Math.max(0, Math.min(100, level)) / 100) * 5);
  return THERMO.map((row, y) => (y >= 1 && y <= 5 && y > 5 - filled ? row.replace("++", "##") : row));
}

const fit = (row: string) => (row + "............").slice(0, 12);
const mirror = (row: string) => row.split("").reverse().join("");
const slat = (i: number) => (i % 2 === 0 ? "############" : "#++++++++++#");

function coverIcon(kind: string, level: number | null): string[] {
  const open = Math.max(0, Math.min(100, level ?? 0)) / 100;
  const closed = 1 - open;
  const rows: string[] = [];
  if (kind === "curtain") {
    const width = Math.max(1, Math.round(closed * 6));
    const side = "+".repeat(width - 1) + "#";
    rows.push("############");
    for (let y = 1; y < 11; y++) rows.push(side + ".".repeat(12 - 2 * width) + mirror(side));
    return rows;
  }
  if (kind === "garage") {
    const covered = Math.round(closed * 8);
    rows.push(".....##.....", "...##..##...", ".##......##.");
    for (let i = 0; i < 8; i++) rows.push(i < covered ? slat(i) : "#..........#");
    return rows;
  }
  if (kind === "gate") {
    const width = Math.round(closed * 10);
    for (let y = 0; y < 11; y++) {
      let row = "#";
      for (let x = 1; x <= 10; x++) row += x <= width && (y === 2 || y === 8 || (y > 2 && y < 8 && x % 2 === 0)) ? "#" : ".";
      rows.push(row + "#");
    }
    return rows;
  }
  if (kind === "door") {
    const width = Math.max(2, Math.round(closed * 10));
    rows.push("############");
    for (let y = 1; y < 11; y++) {
      const panel = y === 6 && width > 3 ? "+".repeat(width - 2) + "#+" : "+".repeat(width);
      rows.push(fit("#" + panel + ".".repeat(10 - width) + "#"));
    }
    return rows;
  }
  if (kind === "window") {
    const covered = Math.round(closed * 9);
    for (let y = 0; y < 11; y++) {
      if (y === 0 || y === 5 || y === 10) rows.push("############");
      else rows.push(y - 1 < covered ? "#++++##++++#" : "#....##....#");
    }
    return rows;
  }
  if (kind === "awning") {
    const length = Math.max(1, Math.round(open * 10));
    for (let y = 0; y < 11; y++) {
      const body = y === 1 ? "#".repeat(length) : y === 2 ? "+".repeat(length) : y === 3 ? "#.".repeat(5).slice(0, length) : "";
      rows.push(fit("#" + body));
    }
    return rows;
  }
  const covered = Math.round(closed * 9);
  rows.push("############");
  for (let i = 0; i < 9; i++) {
    if (i >= covered) rows.push("#..........#");
    else if (kind === "shade") rows.push(i === covered - 1 ? "############" : "#++++++++++#");
    else rows.push(slat(i));
  }
  rows.push("############");
  return rows;
}

function speakerIcon(level: number | null): string[] {
  const from = !level ? 7 : level < 50 ? 9 : 12;
  return SPEAKER.map((row) => row.slice(0, from) + ".".repeat(12 - from));
}

function iconOf(e: Entity, level: number | null): string[] {
  if (e.domain === "climate") return thermoIcon(level);
  if (e.domain === "cover") return coverIcon(e.deviceClass, level ?? (e.state === "open" || e.state === "opening" ? 100 : 0));
  if (e.domain === "media_player") return speakerIcon(level);
  return styleOf(e.domain).icon;
}

function glow(hex: string): El {
  return { id: "glow", type: "rectangle", x: 0, y: 0, width: 26, height: 16, fill: "gradient_h", fill_colors: [rgba(dim(hex, 0.22)), "#00000000"], border_width: 0 } as El;
}

const BULB = [
  "...######...",
  "..#*+++++#..",
  ".#*+++++++#.",
  ".#*+++++++#.",
  ".#++++++++#.",
  ".#++++++++#.",
  "..#++++++#..",
  "...#++++#...",
  "...######...",
  "...######...",
  "....####....",
];

const PLAY = [
  "..#.........",
  "..###.......",
  "..#####.....",
  "..#######...",
  "..#########.",
  "..#######...",
  "..#####.....",
  "..###.......",
  "..#.........",
];


const POWER = [
  ".....##.....",
  "..#..##..#..",
  ".#...##...#.",
  "#....##....#",
  "#..........#",
  "#..........#",
  "#..........#",
  ".#........#.",
  "..#......#..",
  "...######...",
];

const SPEAKER = [
  "....##......",
  "...###...#..",
  "..####....#.",
  "######.#..#.",
  "######..#..#",
  "######..#..#",
  "######..#..#",
  "######.#..#.",
  "..####....#.",
  "...###...#..",
  "....##......",
];

const THERMO = [
  "....##......",
  "...#++#.....",
  "...#++#.##..",
  "...#++#.....",
  "...#++#.##..",
  "...#++#.....",
  "..#.##.#....",
  ".#.####.#...",
  ".#.####.#...",
  "..#....#....",
  "...####.....",
];

const SLIDER = [
  "....##......",
  "....##......",
  "############",
  "....##......",
  "....##......",
  "............",
  "........##..",
  "........##..",
  "############",
  "........##..",
  "........##..",
];

const BUTTON = [
  "...######...",
  "..#++++++#..",
  ".#++++++++#.",
  "#+++####+++#",
  "#++######++#",
  "#++######++#",
  "#++######++#",
  "#+++####+++#",
  ".#++++++++#.",
  "..#++++++#..",
  "...######...",
];

const CHART = [
  "#...........",
  "#.........#.",
  "#........#+.",
  "#...#...#++.",
  "#..#+#.#+++.",
  "#.#+++#++++.",
  "##+++++++++.",
  "#++++++++++.",
  "############",
];

const STYLE: Record<string, { icon: string[]; hex: string }> = {
  light: { icon: BULB, hex: AMBER },
  cover: { icon: coverIcon("", 0), hex: BLUE },
  scene: { icon: PLAY, hex: TEAL },
  script: { icon: PLAY, hex: TEAL },
  media_player: { icon: SPEAKER, hex: PURPLE },
  climate: { icon: THERMO, hex: GREEN },
  input_number: { icon: SLIDER, hex: YELLOW },
  number: { icon: SLIDER, hex: YELLOW },
  button: { icon: BUTTON, hex: TEAL },
  input_button: { icon: BUTTON, hex: TEAL },
  sensor: { icon: CHART, hex: BLUE },
};
const DEFAULT_STYLE = { icon: POWER, hex: GREEN };

const INACTIVE = ["off", "closed", "standby", "unavailable", "unknown"];

export const styleOf = (domain: string) => STYLE[domain] ?? DEFAULT_STYLE;

function bar(level: number, hex: string, y: number, height: number, x = 0, width = WIDTH, radius = 0): Elements {
  const track = { id: "track", type: "rectangle", x, y, width, height, radius, fill: "solid", fill_colors: [TRACK], border_width: 0 };
  if (level <= 0) return [track] as Elements;
  const fill = {
    id: "bar",
    type: "rectangle",
    x,
    y,
    width: Math.max(1, radius * 2, Math.round((width * level) / 100)),
    height,
    radius,
    fill: "gradient_h",
    fill_colors: [rgba(dim(hex, 0.25)), rgba(hex)],
    border_width: 0,
  };
  return [track, fill] as Elements;
}

function scrollIfLong(text: string, font: "tiny" | "small", width: number) {
  return textWidth(text, font) > width
    ? { scroll_rate: 600, scroll_start_delay: 1500, scroll_repeat_delay: 2000 }
    : {};
}

function areaLabel(area: string, color: string, value?: string, x = TEXT_X): El {
  const width = WIDTH - 1 - x - (value ? textWidth(value, "small") + 3 : 0);
  return { id: "area", type: "text", text: area, font: "small", color, align: "top_left", x, y: TOP_Y, width, ...scrollIfLong(area, "small", width) } as El;
}

function nameLabel(name: string, color: string): El {
  const width = WIDTH - 1 - TEXT_X;
  return { id: "name", type: "text", text: name, font: "small", color, align: "top_left", x: TEXT_X, y: NAME_Y, width, ...scrollIfLong(name, "small", width) } as El;
}

const ICON_TOP = 2;
const ICON_ROWS = 11;

const iconY = (icon: string[]) => ICON_TOP + Math.floor((ICON_ROWS - icon.length) / 2);

const ACTIONS = ["scene", "script", "button", "input_button"];
const NUMBERS = ["climate", "input_number", "number"];

export function valueOf(e: Entity): string | undefined {
  if (e.state === "unavailable" || e.state === "unknown") return t.unavailable;
  if (ACTIONS.includes(e.domain)) return undefined;
  if (e.domain === "sensor") return e.value !== null ? withUnit(e, e.state) : e.state;
  if (e.domain === "cover" && e.level === 0) return stateText("closed");
  if (e.domain !== "media_player" && e.level !== null && (e.domain === "cover" || e.state === "on")) return `${e.level}%`;
  if (NUMBERS.includes(e.domain) && e.state !== "off" && e.value !== null) return formatValue(e, e.value);
  return stateText(e.state);
}

function stateText(state: string): string {
  return t.states[state] ?? state.charAt(0).toUpperCase() + state.slice(1);
}

function withUnit(e: Entity, text: string): string {
  if (!e.unit) return text;
  return e.unit === "%" || e.unit === "C" || e.unit === "F" ? text + e.unit : `${text} ${e.unit}`;
}

export function formatValue(e: Entity, value: number): string {
  const decimals = e.domain === "sensor" ? (value % 1 ? 1 : 0) : e.step < 0.1 ? 2 : e.step < 1 ? 1 : 0;
  return withUnit(e, value.toFixed(decimals));
}

function position(e: Entity): number | null {
  if (e.domain === "sensor") return null;
  if (e.value !== null && NUMBERS.includes(e.domain)) return ((e.value - e.min) / Math.max(1e-6, e.max - e.min)) * 100;
  return e.level;
}

const CLIMATE_HEX: Record<string, string> = { heat: HEAT, cool: BLUE, heat_cool: TEAL, auto: TEAL };

function hexOf(e: Entity): string {
  if (e.domain === "light") return lightHex(e);
  if (e.domain === "climate") return CLIMATE_HEX[e.state] ?? GREEN;
  return styleOf(e.domain).hex;
}

export function entityScreen(e: Entity, notice?: string): Elements {
  const hex = hexOf(e);
  const off = INACTIVE.includes(e.state) && !ACTIONS.includes(e.domain);
  const value = notice ?? valueOf(e);
  const level = off && e.domain !== "cover" ? null : position(e);
  const icon = iconOf(e, position(e));
  const elements = [
    off ? { ...glow(OFF), fill_colors: ["#00000000", "#00000000"] } : glow(hex),
    { id: "icon", type: "xpmbitmap", data: xpm(icon, off ? OFF : hex, !off || e.domain === "cover"), x: 1, y: iconY(icon) },
    areaLabel(e.area || e.domain, off ? DIM : MUTED, value),
    nameLabel(e.name, off ? MUTED : WHITE),
  ] as Elements;
  if (value) {
    elements.push({ id: "value", type: "text", text: value, font: "small", color: off ? DIM : rgba(hex), align: "top_right", x: 71, y: TOP_Y } as El);
  }
  if (level !== null) elements.push(...bar(Math.round(level), hex, 14, 2));
  return elements;
}

export type AdjustMode = "level" | "color" | "saturation" | "temp" | "value";

const BAR_Y = 14;
const BAR_H = 2;

function marker(position: number): Elements {
  const x = Math.max(1, Math.min(WIDTH - 2, Math.round(position * (WIDTH - 1))));
  return [
    { id: "mark_gap", type: "rectangle", x: x - 1, y: BAR_Y, width: 3, height: BAR_H, fill: "solid", fill_colors: ["#000000FF"], border_width: 0 },
    { id: "mark", type: "rectangle", x, y: BAR_Y, width: 1, height: BAR_H, fill: "solid", fill_colors: [WHITE], border_width: 0 },
  ] as Elements;
}

const CENTER = WIDTH / 2;
const HUE_PER_PX = 360 / WIDTH;
const HUE_SEGMENTS = 7;

function hueBar(hue: number): Elements {
  const hueAt = (x: number) => hue + (x - CENTER) * HUE_PER_PX;
  const xAt = (h: number) => Math.round(CENTER + (h - hue) / HUE_PER_PX);
  const first = Math.floor(hueAt(0) / 60) * 60;
  const segments: { x: number; width: number; from: number; to: number }[] = [];
  for (let i = 0; i < HUE_SEGMENTS; i++) {
    const start = first + i * 60;
    const x0 = Math.max(0, xAt(start));
    const x1 = Math.min(WIDTH, xAt(start + 60));
    if (x1 > x0) segments.push({ x: x0, width: x1 - x0, from: x0 > 0 ? start : hueAt(0), to: x1 < WIDTH ? start + 60 : hueAt(WIDTH) });
  }
  while (segments.length < HUE_SEGMENTS) segments.push(segments[segments.length - 1]);
  const stops = segments.map((s, i) => ({
    id: `hue${i}`,
    type: "rectangle",
    x: s.x,
    y: BAR_Y,
    width: s.width,
    height: BAR_H,
    fill: "gradient_h",
    fill_colors: [rgba(hueHex(s.from)), rgba(hueHex(s.to))],
    border_width: 0,
  })) as Elements;
  return [...stops, ...marker(0.5)];
}

function tempBar(kelvin: number, min: number, max: number): Elements {
  return [
    { id: "temp", type: "rectangle", x: 0, y: BAR_Y, width: WIDTH, height: BAR_H, fill: "gradient_h", fill_colors: [rgba(kelvinHex(min)), rgba(kelvinHex(max))], border_width: 0 },
    ...marker((kelvin - min) / Math.max(1, max - min)),
  ] as Elements;
}

function saturationBar(hue: number, saturation: number): Elements {
  return [
    { id: "sat", type: "rectangle", x: 0, y: BAR_Y, width: WIDTH, height: BAR_H, fill: "gradient_h", fill_colors: [WHITE, rgba(hueHex(hue))], border_width: 0 },
    ...marker(saturation / 100),
  ] as Elements;
}

function adjustView(e: Entity, mode: AdjustMode, value: number): { hex: string; text: string; track: Elements } {
  if (mode === "color") {
    return { hex: hueHex(value, usableSaturation(e)), text: colorName(value), track: hueBar(value) };
  }
  if (mode === "saturation") {
    const hue = e.hue ?? 0;
    return { hex: hueHex(hue, value), text: value === 0 ? t.white : `${colorName(hue)} ${value}%`, track: saturationBar(hue, value) };
  }
  if (mode === "temp") {
    return { hex: kelvinHex(value), text: `${value}K`, track: tempBar(value, e.minKelvin, e.maxKelvin) };
  }
  const hex = hexOf(e);
  if (mode === "value") {
    const at = ((value - e.min) / Math.max(1e-6, e.max - e.min)) * 100;
    return { hex, text: formatValue(e, value), track: bar(Math.round(at), hex, BAR_Y, BAR_H) };
  }
  return { hex, text: e.domain === "cover" && value === 0 ? stateText("closed") : `${value}%`, track: bar(value, hex, BAR_Y, BAR_H) };
}

const LEVEL_LABELS: Record<string, "position" | "speed" | "volume"> = { cover: "position", fan: "speed", media_player: "volume" };

function labelOf(e: Entity, mode: AdjustMode): string {
  if (mode === "level") return t[LEVEL_LABELS[e.domain] ?? "level"];
  if (mode === "value") return e.domain === "climate" ? t.target : t.value;
  return t[mode];
}

export function adjustScreen(e: Entity, mode: AdjustMode, value: number): Elements {
  const level = mode === "level" ? value : mode === "value" ? ((value - e.min) / Math.max(1e-6, e.max - e.min)) * 100 : position(e);
  const icon = iconOf(e, level);
  const view = adjustView(e, mode, value);
  const switchable = e.domain === "light" || e.domain === "fan";
  const off = mode === "level" && switchable ? value === 0 : e.domain !== "cover" && (INACTIVE.includes(e.state) || (switchable && e.state !== "on"));
  const hex = off ? OFF : view.hex;
  const text = off && mode === "level" ? "Off" : view.text;
  return [
    off ? { ...glow(OFF), fill_colors: ["#00000000", "#00000000"] } : glow(hex),
    { id: "icon", type: "xpmbitmap", data: xpm(icon, hex, !off), x: 1, y: iconY(icon) },
    areaLabel(labelOf(e, mode), MUTED),
    { id: "name", type: "text", text, font: "small", color: off ? MUTED : rgba(hex), align: "top_left", x: TEXT_X, y: NAME_Y },
    ...view.track,
  ] as Elements;
}

const BACK_WIDTH = 148;
const BACK_ROWS = 4;

type Row = { label: string; value: string };

function backText(id: string, text: string, color: string, x: number, y: number, align: "top_left" | "top_right", width?: number): El {
  return { id, type: "text", display: "back", text: text || " ", font: "small", color, align, x, y, z_index: 1, ...(width ? { width } : {}) } as El;
}

function backScreen(title: string, counter: string, rows: Row[], selected: number, legend: [string, string]): Elements {
  const start = Math.max(0, Math.min(selected - 1, rows.length - BACK_ROWS));
  const elements: El[] = [
    backText("b_title", title, MUTED, 2, 1, "top_left", BACK_WIDTH - 34),
    backText("b_count", counter, MUTED, BACK_WIDTH - 2, 1, "top_right"),
    { id: "b_sel", type: "rectangle", display: "back", x: 0, y: 14 + (selected - start) * 12, width: 2, height: 9, fill: "solid", fill_colors: [WHITE], border_width: 0 } as El,
  ];
  rows.slice(start, start + BACK_ROWS).forEach((row, i) => {
    const color = start + i === selected ? WHITE : MUTED;
    elements.push(backText(`b_row${i}`, row.label, color, 6, 14 + i * 12, "top_left", BACK_WIDTH - 48));
    elements.push(backText(`b_val${i}`, row.value, color, BACK_WIDTH - 3, 14 + i * 12, "top_right"));
  });
  elements.push(
    { id: "b_rule", type: "rectangle", display: "back", x: 0, y: 61, width: BACK_WIDTH, height: 1, fill: "solid", fill_colors: [DIM], border_width: 0 } as El,
    backText("b_help0", legend[0], MUTED, 2, 63, "top_left"),
    backText("b_help1", legend[1], MUTED, 2, 72, "top_left"),
  );
  return elements;
}

export function backList(entities: Entity[], index: number): Elements {
  const e = entities[index];
  const rows = entities.map((item) => ({ label: item.name, value: valueOf(item) ?? "" }));
  return backScreen(e.area || "Home Assistant", `${index + 1}/${entities.length}`, rows, index, t.listHelp);
}

function modeValue(e: Entity, mode: AdjustMode): string {
  if (mode === "level") return (e.domain === "light" || e.domain === "fan") && e.state !== "on" ? "Off" : e.level !== null ? `${e.level}%` : "-";
  if (mode === "color") return e.hue !== null ? colorName(e.hue) : "-";
  if (mode === "saturation") return e.saturation !== null ? `${e.saturation}%` : "-";
  if (mode === "value") return e.value !== null ? formatValue(e, e.value) : "-";
  return e.kelvin !== null ? `${e.kelvin}K` : "-";
}

export function backAdjust(e: Entity, modes: AdjustMode[], mode: AdjustMode, value: number): Elements {
  const selected = modes.indexOf(mode);
  const current = (m: AdjustMode) => (m === "level" && (e.domain === "light" || e.domain === "fan") && value === 0 ? "Off" : adjustView(e, m, value).text);
  const rows = modes.map((m) => ({ label: labelOf(e, m), value: m === mode ? current(m) : modeValue(e, m) }));
  return backScreen(e.name, `${selected + 1}/${modes.length}`, rows, selected, t.adjustHelp);
}

export function messageScreen(title: string, text: string, alert = false): Elements {
  return [
    { id: "area", type: "text", text: title, font: "small", color: MUTED, align: "top_left", x: 1, y: TOP_Y },
    { id: "name", type: "text", text, font: "small", color: alert ? rgba(RED) : WHITE, align: "top_left", x: 1, y: NAME_Y, width: 71 },
  ] as Elements;
}

export type GraphView = { period: number; points: (number | null)[] | null; failed: boolean };

function dim(hex: string, factor = 0.35): string {
  return toHex([0, 2, 4].map((i) => parseInt(hex.slice(i, i + 2), 16) * factor));
}

function range(points: (number | null)[]): [number, number] | null {
  let low = Infinity;
  let high = -Infinity;
  for (const p of points) {
    if (p === null) continue;
    low = Math.min(low, p);
    high = Math.max(high, p);
  }
  return low <= high ? [low, high] : null;
}

function chart(points: (number | null)[], width: number, height: number, hex: string, low: number, high: number): string {
  const tops = [];
  for (let x = 0; x < width; x++) {
    const from = Math.floor((x * points.length) / width);
    const to = Math.max(from + 1, Math.floor(((x + 1) * points.length) / width));
    let sum = 0;
    let count = 0;
    for (let i = from; i < to; i++) {
      const p = points[i];
      if (p !== null) {
        sum += p;
        count++;
      }
    }
    tops.push(count ? height - 1 - Math.round(((sum / count - low) / Math.max(1e-6, high - low)) * (height - 1)) : height);
  }
  const rows = [];
  const row: string[] = [];
  for (let y = 0; y < height; y++) {
    for (let x = 0; x < width; x++) row[x] = y === tops[x] ? "#" : y > tops[x] ? "+" : ".";
    rows.push(row.join(""));
  }
  return ["! XPM2", `${width} ${height} 3 1`, ". c none", `# c #${hex}`, `+ c #${dim(hex)}`, ...rows].join("\n");
}

const GRAPH_Y = 8;
const GRAPH_H = 8;

export function graphScreen(e: Entity, graph: GraphView): Elements {
  const hex = hexOf(e);
  const value = valueOf(e) ?? "";
  const elements = [
    areaLabel(t.periods[graph.period], MUTED, value, 1),
    { id: "value", type: "text", text: value, font: "small", color: rgba(hex), align: "top_right", x: 71, y: TOP_Y },
  ] as El[];
  const span = graph.points && range(graph.points);
  if (graph.points && span) {
    elements.push({ id: "graph", type: "xpmbitmap", data: chart(graph.points, WIDTH, GRAPH_H, hex, span[0], span[1]), x: 0, y: GRAPH_Y } as El);
  } else {
    elements.push({ id: "graph_note", type: "text", text: graph.failed ? t.error : graph.points ? "-" : "...", font: "small", color: MUTED, align: "top_left", x: 1, y: 6 } as El);
  }
  return elements as Elements;
}

export function backGraph(e: Entity, graph: GraphView): Elements {
  const hex = hexOf(e);
  const elements: El[] = [
    backText("b_title", e.name, MUTED, 2, 1, "top_left", BACK_WIDTH - 50),
    backText("b_count", valueOf(e) ?? "", WHITE, BACK_WIDTH - 2, 1, "top_right"),
  ];
  const span = graph.points && range(graph.points);
  if (graph.points && span) {
    elements.push(
      { id: "b_graph", type: "xpmbitmap", display: "back", data: chart(graph.points, BACK_WIDTH - 4, 36, hex, span[0], span[1]), x: 2, y: 13, z_index: 1 } as El,
      backText("b_low", `${formatValue(e, span[0])} - ${formatValue(e, span[1])}`, MUTED, 2, 51, "top_left"),
    );
  }
  elements.push(
    backText("b_period", t.periods[graph.period], WHITE, BACK_WIDTH - 2, 51, "top_right"),
    { id: "b_rule", type: "rectangle", display: "back", x: 0, y: 61, width: BACK_WIDTH, height: 1, fill: "solid", fill_colors: [DIM], border_width: 0 } as El,
    backText("b_help0", t.graphHelp[0], MUTED, 2, 63, "top_left"),
    backText("b_help1", t.graphHelp[1], MUTED, 2, 72, "top_left"),
  );
  return elements as Elements;
}
