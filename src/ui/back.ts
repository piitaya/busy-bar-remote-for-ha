import type { TextElement } from "@busy-app/busy-lib";
import type { AdjustMode, Entity } from "../domain/entity";
import { t } from "../i18n";
import { adjustView, labelOf, modeText } from "./adjust";
import { BLUE, DIM, MUTED, rgba, WHITE } from "./colors";
import { optionText, valueOf } from "./format";
import { rect, scrollIfLong, smallWidth, TITLE, text, type Element } from "./parts";

const WIDTH = 148;
const ROWS = 4;
const ROW_Y = 14;
const ROW_H = 12;
const RULE_Y = 61;
const HELP_Y = 63;
const LINE_H = 9;
const ROW_X = 6;
const ROW_RIGHT = WIDTH - 3;
const VALUE_GAP = 4;
const MAX_VALUE_W = Math.floor((ROW_RIGHT - ROW_X - VALUE_GAP) / 2);

type Align = "top_left" | "top_right";
type Row = { label: string; value: string };
type Help = readonly [string, string];

function backText(
  id: string,
  content: string,
  color: string,
  x: number,
  y: number,
  align: Align = "top_left",
  width?: number,
  scroll = false,
): TextElement {
  return text({
    id,
    display: "back",
    text: content || " ",
    font: "small",
    color,
    align,
    x,
    y,
    z_index: 1,
    ...(width ? { width } : {}),
    ...(width && scroll ? scrollIfLong(content, width) : {}),
  });
}

function footer(help: Help): Element[] {
  return [
    rect({
      id: "b_rule",
      display: "back",
      x: 0,
      y: RULE_Y,
      width: WIDTH,
      height: 1,
      fill: "solid",
      fill_colors: [DIM],
    }),
    backText("b_help0", help[0], MUTED, 2, HELP_Y),
    backText("b_help1", help[1], MUTED, 2, HELP_Y + LINE_H),
  ];
}

function listScreen(title: string, count: number, rowAt: (i: number) => Row, selected: number, help: Help): Element[] {
  const start = Math.max(0, Math.min(selected - 1, count - ROWS));
  const elements: Element[] = [
    backText("b_title", title, MUTED, 2, 1, "top_left", WIDTH - 34),
    backText("b_count", `${selected + 1}/${count}`, MUTED, WIDTH - 2, 1, "top_right"),
    rect({
      id: "b_sel",
      display: "back",
      x: 0,
      y: ROW_Y + (selected - start) * ROW_H,
      width: 2,
      height: LINE_H,
      fill: "solid",
      fill_colors: [WHITE],
    }),
  ];
  for (let i = 0; i < ROWS && start + i < count; i++) {
    const row = rowAt(start + i);
    const active = start + i === selected;
    const color = active ? WHITE : MUTED;
    const y = ROW_Y + i * ROW_H;
    const valueW = Math.min(smallWidth(row.value), MAX_VALUE_W);
    const labelW = ROW_RIGHT - ROW_X - (valueW ? valueW + VALUE_GAP : 0);
    elements.push(
      backText(`b_row${i}`, row.label, color, ROW_X, y, "top_left", labelW, active),
      backText(`b_val${i}`, row.value, color, ROW_RIGHT, y, "top_right", valueW, active),
    );
  }
  return [...elements, ...footer(help)];
}

export function backList(entities: Entity[], index: number, help: Help): Element[] {
  const title = entities[index]?.area || TITLE;
  const rowAt = (i: number): Row => {
    const e = entities[i]!;
    return { label: e.name, value: valueOf(e) ?? "" };
  };
  return listScreen(title, entities.length, rowAt, index, help);
}

export function backSetup(): Element[] {
  return [
    backText("b_title", TITLE, MUTED, 2, 1),
    backText("b_row0", t.setupInfo[0], WHITE, 2, ROW_Y, "top_left", WIDTH - 4),
    backText("b_row1", t.setupInfo[1], WHITE, 2, ROW_Y + LINE_H, "top_left", WIDTH - 4),
    ...footer(t.setupHelp),
  ];
}

export function demoBadge(): Element {
  return backText("b_demo", t.demo, rgba(BLUE), WIDTH - 2, HELP_Y + LINE_H, "top_right");
}

export function backMove(entities: Entity[], index: number): Element[] {
  const rowAt = (i: number): Row => ({ label: entities[i]!.name, value: entities[i]!.area });
  return listScreen(t.move, entities.length, rowAt, index, t.moveHelp);
}

export function backOptions(e: Entity, value: number): Element[] {
  const rowAt = (i: number): Row => ({ label: optionText(e, i), value: "" });
  return listScreen(e.name, e.options.length, rowAt, value, t.optionHelp);
}

export function backAdjust(e: Entity, modes: AdjustMode[], mode: AdjustMode, value: number): Element[] {
  const selected = modes.indexOf(mode);
  const rows = modes.map((m) => ({
    label: labelOf(e, m),
    value: m === mode ? adjustView(e, m, value).text : modeText(e, m),
  }));
  const help = selected === modes.length - 1 ? t.adjustDoneHelp : t.adjustHelp;
  return listScreen(e.name, rows.length, (i) => rows[i]!, selected, help);
}
