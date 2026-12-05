import type { Domain, Entity } from "../domain/entity";
import { dim, light } from "./colors";

export type Icon = string[];

const XPM_CACHE_SIZE = 24;
const xpmCache = new Map<string, string>();

export function xpm(rows: Icon, hex: string, lit: boolean): string {
  const key = `${hex}${lit ? "+" : "-"}${rows.join("")}`;
  const cached = xpmCache.get(key);
  if (cached) return cached;
  if (xpmCache.size >= XPM_CACHE_SIZE) xpmCache.clear();
  const data = draw(rows, hex, lit);
  xpmCache.set(key, data);
  return data;
}

function draw(rows: Icon, hex: string, lit: boolean): string {
  return [
    "! XPM2",
    `${rows[0]?.length ?? 0} ${rows.length} 4 1`,
    ". c none",
    `# c #${hex}`,
    `+ c ${lit ? `#${dim(hex, 0.3)}` : "none"}`,
    `* c #${lit ? light(hex, 0.6) : hex}`,
    ...rows,
  ].join("\n");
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

const FAN = [
  "..#..####...",
  ".##.######..",
  ".##.##......",
  ".##..*.##...",
  ".###***###..",
  "..##.*..##..",
  ".....##.##..",
  ".######.##..",
  "..####..#...",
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

const LIST = [
  "............",
  "##..########",
  "##..########",
  "............",
  "##..########",
  "##..########",
  "............",
  "##..########",
  "##..########",
];

const VALVE = [
  "..########..",
  ".....##.....",
  ".....##.....",
  "....####....",
  "############",
  "#+++####+++#",
  "#+++####+++#",
  "#+++####+++#",
  "############",
];

const DROP = [
  ".....##.....",
  "....####....",
  "....#++#....",
  "...#++++#...",
  "..#++++++#..",
  ".#*+++++++#.",
  ".#*+++++++#.",
  ".#++++++++#.",
  "..#++++++#..",
  "...######...",
];

const ROBOT = [
  ".....##.....",
  "..########..",
  ".#++++++++#.",
  ".#+##++##+#.",
  ".#+##++##+#.",
  ".#++++++++#.",
  ".#++####++#.",
  "..########..",
  "....#..#....",
  "..########..",
];

const PERSON = [
  "....####....",
  "...#++++#...",
  "...#++++#...",
  "....####....",
  "............",
  "..########..",
  ".#++++++++#.",
  "#++++++++++#",
  "#++++++++++#",
  "#++++++++++#",
];

const ALERT = [
  ".....##.....",
  ".....##.....",
  "....#..#....",
  "....#..#....",
  "...#.##.#...",
  "...#.##.#...",
  "..#..##..#..",
  "..#......#..",
  ".#...##...#.",
  "############",
];

const LOCK_BODY = ["############", "#++++++++++#", "#++++##++++#", "#++++##++++#", "#++++++++++#", "############"];

const LOCKED = ["...######...", "..#......#..", "..#......#..", "..#......#..", ...LOCK_BODY];

const UNLOCKED = ["...######...", "..#......#..", "..#.........", "..#.........", ...LOCK_BODY];

const BATTERY = [
  "....####....",
  "..########..",
  "..#......#..",
  "..#......#..",
  "..#......#..",
  "..#......#..",
  "..#++++++#..",
  "..#++++++#..",
  "..#++++++#..",
  "..########..",
];

const WIFI = [
  "..########..",
  ".#........#.",
  "#..######..#",
  "..#......#..",
  ".#..####..#.",
  "...#....#...",
  "............",
  ".....##.....",
  ".....##.....",
];

const DOT = [
  "....####....",
  "..##....##..",
  ".#..####..#.",
  "#..#++++#..#",
  "#.#++++++#.#",
  "#.#++++++#.#",
  "#..#++++#..#",
  ".#..####..#.",
  "..##....##..",
  "....####....",
];

const DOMAIN_ICON: Partial<Record<Domain, Icon>> = {
  light: BULB,
  fan: FAN,
  valve: VALVE,
  humidifier: DROP,
  automation: ROBOT,
  scene: PLAY,
  script: PLAY,
  input_number: SLIDER,
  number: SLIDER,
  button: BUTTON,
  input_button: BUTTON,
  select: LIST,
  input_select: LIST,
  sensor: CHART,
};

const clampPercent = (level: number) => Math.max(0, Math.min(100, level));

function thermoIcon(level: number | null): Icon {
  const filled = level === null ? 0 : Math.round((clampPercent(level) / 100) * 5);
  return THERMO.map((row, y) => (y >= 1 && y <= 5 && y > 5 - filled ? row.replace("++", "##") : row));
}

function speakerIcon(level: number | null): Icon {
  const width = !level ? 7 : level < 50 ? 9 : 12;
  return SPEAKER.map((row) => row.slice(0, width) + ".".repeat(12 - width));
}

const fit = (row: string) => (row + "............").slice(0, 12);
const mirror = (row: string) => row.split("").reverse().join("");
const slat = (i: number) => (i % 2 === 0 ? "############" : "#++++++++++#");

function curtain(closed: number): Icon {
  const width = Math.max(1, Math.round(closed * 6));
  const side = "+".repeat(width - 1) + "#";
  const rows = ["############"];
  for (let y = 1; y < 11; y++) rows.push(side + ".".repeat(12 - 2 * width) + mirror(side));
  return rows;
}

function garage(closed: number): Icon {
  const covered = Math.round(closed * 8);
  const rows = [".....##.....", "...##..##...", ".##......##."];
  for (let i = 0; i < 8; i++) rows.push(i < covered ? slat(i) : "#..........#");
  return rows;
}

function gate(closed: number): Icon {
  const width = Math.round(closed * 10);
  const rows: Icon = [];
  for (let y = 0; y < 11; y++) {
    let row = "#";
    for (let x = 1; x <= 10; x++)
      row += x <= width && (y === 2 || y === 8 || (y > 2 && y < 8 && x % 2 === 0)) ? "#" : ".";
    rows.push(row + "#");
  }
  return rows;
}

function door(closed: number): Icon {
  const width = Math.max(2, Math.round(closed * 10));
  const rows = ["############"];
  for (let y = 1; y < 11; y++) {
    const panel = y === 6 && width > 3 ? "+".repeat(width - 2) + "#+" : "+".repeat(width);
    rows.push(fit("#" + panel + ".".repeat(10 - width) + "#"));
  }
  return rows;
}

function windowFrame(closed: number): Icon {
  const covered = Math.round(closed * 9);
  const rows: Icon = [];
  for (let y = 0; y < 11; y++) {
    if (y === 0 || y === 5 || y === 10) rows.push("############");
    else rows.push(y - 1 < covered ? "#++++##++++#" : "#....##....#");
  }
  return rows;
}

function awning(open: number): Icon {
  const length = Math.max(1, Math.round(open * 10));
  const rows: Icon = [];
  for (let y = 0; y < 11; y++) {
    const body =
      y === 1 ? "#".repeat(length) : y === 2 ? "+".repeat(length) : y === 3 ? "#.".repeat(5).slice(0, length) : "";
    rows.push(fit("#" + body));
  }
  return rows;
}

function blind(closed: number, shade: boolean): Icon {
  const covered = Math.round(closed * 9);
  const rows = ["############"];
  for (let i = 0; i < 9; i++) {
    if (i >= covered) rows.push("#..........#");
    else if (shade) rows.push(i === covered - 1 ? "############" : "#++++++++++#");
    else rows.push(slat(i));
  }
  rows.push("############");
  return rows;
}

function coverIcon(deviceClass: string, level: number): Icon {
  const open = clampPercent(level) / 100;
  const closed = 1 - open;
  switch (deviceClass) {
    case "curtain":
      return curtain(closed);
    case "garage":
      return garage(closed);
    case "gate":
      return gate(closed);
    case "door":
      return door(closed);
    case "window":
      return windowFrame(closed);
    case "awning":
      return awning(open);
    default:
      return blind(closed, deviceClass === "shade");
  }
}

function binaryIcon(deviceClass: string, on: boolean): Icon {
  const closed = on ? 0 : 1;
  switch (deviceClass) {
    case "door":
    case "opening":
      return door(closed);
    case "window":
      return windowFrame(closed);
    case "garage_door":
      return garage(closed);
    case "motion":
    case "occupancy":
    case "presence":
      return PERSON;
    case "moisture":
      return DROP;
    case "smoke":
    case "gas":
    case "carbon_monoxide":
    case "problem":
    case "safety":
      return ALERT;
    case "lock":
      return on ? UNLOCKED : LOCKED;
    case "battery":
      return BATTERY;
    case "connectivity":
      return WIFI;
    case "plug":
    case "power":
      return POWER;
    default:
      return DOT;
  }
}

export function iconOf(e: Entity, level: number | null): Icon {
  if (e.domain === "binary_sensor") return binaryIcon(e.deviceClass, e.state === "on");
  if (e.domain === "climate") return thermoIcon(level);
  if (e.domain === "cover")
    return coverIcon(e.deviceClass, level ?? (e.state === "open" || e.state === "opening" ? 100 : 0));
  if (e.domain === "media_player") return speakerIcon(level);
  return DOMAIN_ICON[e.domain] ?? POWER;
}
