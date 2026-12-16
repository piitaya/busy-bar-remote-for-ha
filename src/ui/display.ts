import type { BusyBar } from "@busy-app/busy-lib";
import { CLEAR } from "./colors";
import type { Element } from "./parts";

export type Device = {
  DisplayDraw(params: Parameters<BusyBar["DisplayDraw"]>[0]): Promise<unknown>;
  DisplayClear(params: NonNullable<Parameters<BusyBar["DisplayClear"]>[0]>): Promise<unknown>;
};
type Shown = { type: Element["type"]; json: string; el?: Element; hidden?: boolean };
type Display = { update(): void; stop(): void };

export const CHECK_MS = 2000;
const NOTHING_SHOWN = 400;

const EMPTY_XPM = "! XPM2\n1 1 1 1\n. c none\n.";

function hidden(el: Element): Element | null {
  const { id, display } = el;
  const place = { id, x: 0, y: 0, z_index: 0, ...(display ? { display } : {}) };
  switch (el.type) {
    case "text":
      return { ...place, type: "text", text: " ", font: "small", color: CLEAR };
    case "rectangle":
      return { ...place, type: "rectangle", width: 1, height: 1, fill: "solid", fill_colors: [CLEAR], border_width: 0 };
    case "xpmbitmap":
      return { ...place, type: "xpmbitmap", data: EMPTY_XPM };
    default:
      return null;
  }
}

export function createDisplay(
  device: Device,
  app: string,
  render: () => Element[],
  report: (err: unknown) => void,
): Display {
  let shown = new Map<string, Shown>();
  let drawing = false;
  let dirty = false;
  let stopped = false;
  let check: ReturnType<typeof setInterval> | null = null;

  async function restoreIfTaken(): Promise<void> {
    try {
      await device.DisplayClear({ application_name: app, element_ids: [] });
    } catch (err) {
      if ((err as { status?: number } | null)?.status === NOTHING_SHOWN) {
        shown = new Map();
        dirty = true;
      }
    }
    await flush();
  }

  function run(work: () => Promise<void>): void {
    drawing = true;
    work()
      .catch(report)
      .finally(() => {
        drawing = false;
      });
  }

  async function flush(): Promise<void> {
    while (dirty && !stopped) {
      dirty = false;
      const elements = render();
      const next = new Map<string, Shown>();
      const changed: Element[] = [];
      for (const el of elements) {
        const was = shown.get(el.id);
        if (was?.el === el) {
          next.set(el.id, was);
          continue;
        }
        const json = JSON.stringify(el);
        next.set(el.id, { type: el.type, json, el });
        if (was?.json !== json) changed.push(el);
      }
      const removed: [string, Shown][] = [];
      shown.forEach((was, id) => {
        const now = next.get(id);
        if (now) {
          if (now.type !== was.type) removed.push([id, was]);
          return;
        }
        if (was.hidden) {
          next.set(id, was);
          return;
        }
        const blank = was.el ? hidden(was.el) : null;
        if (!blank) {
          removed.push([id, was]);
          return;
        }
        const json = JSON.stringify(blank);
        next.set(id, { type: blank.type, json, el: blank, hidden: true });
        if (was.json !== json) changed.push(blank);
      });
      shown = next;
      if (removed.length) {
        try {
          await device.DisplayClear({ application_name: app, element_ids: removed.map(([id]) => id) });
        } catch (err) {
          report(err);
          for (const [id, was] of removed) if (!shown.has(id)) shown.set(id, { type: was.type, json: "" });
        }
      }
      if (!changed.length) continue;
      try {
        await device.DisplayDraw({ application_name: app, priority: 50, elements: changed });
      } catch (err) {
        report(err);
        for (const el of changed) shown.delete(el.id);
      }
    }
  }

  function update(): void {
    if (stopped) return;
    dirty = true;
    check ??= setInterval(() => {
      if (!drawing) run(restoreIfTaken);
    }, CHECK_MS);
    if (!drawing) run(flush);
  }

  return {
    update,
    stop() {
      stopped = true;
      if (check !== null) clearInterval(check);
    },
  };
}
