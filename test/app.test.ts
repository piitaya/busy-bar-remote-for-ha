import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import {
  APPLY_MS,
  BACK_LAG_MS,
  createApp,
  HOLD_MS,
  IDLE_MS,
  PULSE_MS,
  REFRESH_MS,
  SETTLE_MS,
  TURNING_MS,
  type App,
  type Ha,
} from "../src/app";
import type { Entity } from "../src/domain/entity";
import { entity } from "./fixtures";

type Deferred<T> = { promise: Promise<T>; resolve: (value: T) => void };

function deferred<T>(): Deferred<T> {
  let resolve: (value: T) => void = () => undefined;
  const promise = new Promise<T>((done) => {
    resolve = done;
  });
  return { promise, resolve };
}

function setup(loads: Promise<Entity[]>[], saved: string[] = []) {
  const order = { load: vi.fn(() => saved), save: vi.fn() };
  let answers = 0;
  const ha: Ha = {
    loadEntities: vi.fn(async () => ({
      key: String(++answers),
      entities: await (loads.shift() ?? Promise.resolve([])),
    })),
    callService: vi.fn(async () => undefined),
  };
  const app = createApp(ha, { label: "busy_bar", order, redraw: vi.fn(), report: vi.fn() });
  return { ha, app, order };
}

const short = (key: "ok" | "start" | "back"): BusyInputEvent => ({ key, action: "short" });
const wheel = (delta: 1 | -1): BusyInputEvent => ({
  key: "encoder",
  action: delta > 0 ? "clockwise" : "counterclockwise",
  delta,
});

const textOf = (app: App, id: string) => {
  const el = app.render().find((e) => e.id === id);
  return el && "text" in el ? el.text : undefined;
};

const wait = (ms: number) => vi.advanceTimersByTimeAsync(ms);

beforeEach(() => {
  vi.useFakeTimers();
});

afterEach(() => {
  vi.useRealTimers();
});

describe("createApp", () => {
  it("holds the refresh while the wheel turns", async () => {
    const list = () => [entity({ id: "light.a" }), entity({ id: "light.b" })];
    const { ha, app } = setup([Promise.resolve(list()), Promise.resolve(list())]);
    app.start();
    await wait(0);
    expect(ha.loadEntities).toHaveBeenCalledTimes(1);
    await wait(REFRESH_MS - 100);
    app.input(wheel(1));
    await wait(TURNING_MS - 1);
    expect(ha.loadEntities).toHaveBeenCalledTimes(1);
    await wait(1);
    expect(ha.loadEntities).toHaveBeenCalledTimes(2);
  });

  it("keeps a toggled light on when an older refresh comes back", async () => {
    const off = () => [entity({ state: "off", level: null })];
    const stale = deferred<Entity[]>();
    const { app } = setup([
      Promise.resolve(off()),
      stale.promise,
      Promise.resolve([entity({ state: "on", level: 100 })]),
    ]);
    app.start();
    await wait(0);
    expect(textOf(app, "value")).toBe("Off");

    await wait(REFRESH_MS);
    app.input(short("start"));
    await wait(0);
    stale.resolve(off());
    await wait(0);
    expect(textOf(app, "value")).toBe("On");

    await wait(SETTLE_MS);
    expect(textOf(app, "value")).toBe("100%");
  });

  it("keeps a color just set while Home Assistant still reports the old one", async () => {
    const lamp = (hue: number) => [
      entity({ supportsLevel: false, supportsColor: true, colorMode: "color", hue, saturation: 100 }),
    ];
    const { app } = setup([30, 30, 30, 30, 30, 30].map((hue) => Promise.resolve(lamp(hue))));
    app.start();
    await wait(0);
    app.input(short("ok"));
    expect(textOf(app, "name")).toBe("Orange");
    for (let i = 0; i < 3; i++) app.input(wheel(1));
    await wait(APPLY_MS + TURNING_MS);
    expect(textOf(app, "name")).toBe("Yellow");

    await wait(HOLD_MS + REFRESH_MS);
    expect(textOf(app, "name")).toBe("Orange");
  });

  it("follows the position a cover reports while it moves", async () => {
    const shutter = (level: number, state: string) => [entity({ id: "cover.a", domain: "cover", level, state })];
    const { app } = setup([Promise.resolve(shutter(50, "open")), Promise.resolve(shutter(52, "opening"))]);
    app.start();
    await wait(0);
    app.input(short("ok"));
    app.input(wheel(1));
    expect(textOf(app, "name")).toBe("55%");
    await wait(APPLY_MS + TURNING_MS);
    expect(textOf(app, "name")).toBe("52%");
  });

  it("runs one refresh at a time and stops them all on quit", async () => {
    const slow = deferred<Entity[]>();
    const { ha, app } = setup([Promise.resolve([entity()]), slow.promise]);
    app.start();
    await wait(0);
    await wait(REFRESH_MS);
    expect(ha.loadEntities).toHaveBeenCalledTimes(2);

    app.input(short("start"));
    await wait(SETTLE_MS);
    expect(ha.loadEntities).toHaveBeenCalledTimes(2);

    slow.resolve([entity()]);
    await wait(SETTLE_MS);
    expect(ha.loadEntities).toHaveBeenCalledTimes(3);
    await wait(REFRESH_MS);
    expect(ha.loadEntities).toHaveBeenCalledTimes(4);

    expect(app.input(short("back"))).toBe("quit");
    app.stop();
    expect(vi.getTimerCount()).toBe(0);
  });

  it("keeps the entity picked while a refresh was running", async () => {
    const list = () => [entity({ id: "light.a", name: "A" }), entity({ id: "light.b", name: "B" })];
    const slow = deferred<Entity[]>();
    const { app } = setup([Promise.resolve(list()), slow.promise]);
    app.start();
    await wait(0);
    await wait(REFRESH_MS);
    app.input(wheel(1));
    slow.resolve(list());
    await wait(0);
    expect(textOf(app, "name")).toBe("B");
  });

  it("keeps the list through one failed refresh", async () => {
    const { ha, app } = setup([Promise.resolve([entity({ name: "Lamp" })])]);
    app.start();
    await wait(0);
    vi.mocked(ha.loadEntities).mockImplementation(() => Promise.reject(new Error("socket error")));
    await wait(REFRESH_MS);
    expect(textOf(app, "name")).toBe("Lamp");
    await wait(REFRESH_MS);
    expect(textOf(app, "name")).toBe("Offline");
  });

  it("keeps the list when Home Assistant answers the same thing", async () => {
    const { ha, app } = setup([Promise.resolve([entity({ name: "Lamp" })])]);
    app.start();
    await wait(0);
    vi.mocked(ha.loadEntities).mockImplementation(async (unless) => ({
      key: "1",
      entities: unless === "1" ? null : [],
    }));
    await wait(REFRESH_MS);
    expect(ha.loadEntities).toHaveBeenLastCalledWith("1");
    expect(textOf(app, "name")).toBe("Lamp");
  });

  it("reads the answer again after a change made on the bar", async () => {
    const { ha, app } = setup([Promise.resolve([entity({ state: "off", level: null })])]);
    app.start();
    await wait(0);
    app.input(short("start"));
    await wait(SETTLE_MS);
    expect(ha.loadEntities).toHaveBeenLastCalledWith(null);
  });

  it("shows the error and waits longer before trying again", async () => {
    const { ha, app } = setup([Promise.reject(new Error("socket error"))]);
    app.start();
    await wait(0);
    expect(textOf(app, "name")).toBe("Offline");
    await wait(REFRESH_MS);
    expect(ha.loadEntities).toHaveBeenCalledTimes(1);
  });

  it("sends the brightness once the wheel stops", async () => {
    const { ha, app } = setup([Promise.resolve([entity({ level: 50 })])]);
    app.start();
    await wait(0);
    app.input(short("ok"));
    for (let i = 0; i < 4; i++) {
      app.input(wheel(1));
      await wait(100);
    }
    expect(ha.callService).not.toHaveBeenCalled();
    await wait(APPLY_MS);
    expect(ha.callService).toHaveBeenCalledTimes(1);
    expect(vi.mocked(ha.callService).mock.calls[0]?.[0].data).toMatchObject({ brightness_pct: 70 });
  });

  it("goes through the settings with OK, then back to the list", async () => {
    const { app } = setup([Promise.resolve([entity({ level: 50, supportsTemp: true, kelvin: 3000 })])]);
    app.start();
    await wait(0);
    const list = textOf(app, "area");
    app.input(short("ok"));
    expect(textOf(app, "area")).toBe("Brightness");
    app.input(short("ok"));
    expect(textOf(app, "area")).toBe("Temperature");
    expect(textOf(app, "b_help0")).toBe("Wheel: value   OK: done");
    app.input(short("ok"));
    expect(textOf(app, "area")).toBe(list);
  });

  it("updates the back screen once the wheel stops", async () => {
    const { app } = setup([Promise.resolve([entity({ id: "light.a" }), entity({ id: "light.b" })])]);
    app.start();
    await wait(0);
    expect(textOf(app, "b_count")).toBe("1/2");
    app.input(wheel(1));
    expect(textOf(app, "b_count")).toBe("1/2");
    await wait(BACK_LAG_MS);
    expect(textOf(app, "b_count")).toBe("2/2");
  });

  it("shows a pulse when Start sends something, then takes it away", async () => {
    const { app } = setup([Promise.resolve([entity()])]);
    app.start();
    await wait(0);
    const pulses = () =>
      app
        .render()
        .filter((el) => el.id.startsWith("pulse_"))
        .map((el) => el.id);
    expect(pulses()).toEqual([]);

    app.input(short("start"));
    expect(pulses()).toEqual(["pulse_1"]);
    app.input(short("start"));
    expect(pulses()).toEqual(["pulse_0"]);

    await wait(PULSE_MS);
    expect(pulses()).toEqual([]);
  });

  it("puts the light back when the toggle fails", async () => {
    const { ha, app } = setup([Promise.resolve([entity({ state: "on", level: 50 })])]);
    vi.mocked(ha.callService).mockRejectedValueOnce(new Error("socket error"));
    app.start();
    await wait(0);
    app.input(short("start"));
    await wait(0);
    expect(textOf(app, "value")).toBe("Error");
    expect(textOf(app, "b_val0")).toBe("50%");
  });

  describe("picking an option", () => {
    const select = () =>
      entity({ id: "select.mode", domain: "select", state: "Eco", value: 0, options: ["Eco", "Comfort", "Boost"] });

    async function choose(app: App) {
      app.start();
      await wait(0);
      app.input(short("ok"));
      app.input(wheel(1));
      await wait(APPLY_MS * 2);
    }

    const loads = () => Array.from({ length: 10 }, () => Promise.resolve([select()]));

    it("sends nothing while turning, then the option on Start", async () => {
      const { ha, app } = setup(loads());
      await choose(app);
      expect(ha.callService).not.toHaveBeenCalled();
      expect(textOf(app, "name")).toBe("Comfort");

      app.input(short("start"));
      expect(ha.callService).toHaveBeenCalledWith({
        domain: "select",
        service: "select_option",
        data: { entity_id: "select.mode", option: "Comfort" },
      });
      expect(textOf(app, "value")).toBe("Comfort");
    });

    it("sends the option on Back too", async () => {
      const { ha, app } = setup(loads());
      await choose(app);
      expect(app.input(short("back"))).toBeUndefined();
      expect(vi.mocked(ha.callService).mock.calls[0]?.[0].data).toMatchObject({ option: "Comfort" });
      expect(textOf(app, "value")).toBe("Comfort");
    });

    it("sends nothing when left alone", async () => {
      const { ha, app } = setup(loads());
      await choose(app);
      await wait(IDLE_MS);
      expect(ha.callService).not.toHaveBeenCalled();
      expect(textOf(app, "value")).toBe("Eco");
    });

    it("sends nothing when the option did not change", async () => {
      const { ha, app } = setup(loads());
      await choose(app);
      app.input(wheel(-1));
      app.input(short("ok"));
      expect(ha.callService).not.toHaveBeenCalled();
    });
  });

  describe("moving an entity", () => {
    const hold: BusyInputEvent = { key: "ok", action: "long" };
    const list = () => ["a", "b", "c"].map((id) => entity({ id: `light.${id}`, name: id.toUpperCase() }));
    const names = (app: App) => [0, 1, 2].map((i) => textOf(app, `b_row${i}`));

    it("starts from the saved order", async () => {
      const { app } = setup([Promise.resolve(list())], ["light.c"]);
      app.start();
      await wait(0);
      expect(names(app)).toEqual(["C", "A", "B"]);
    });

    it("saves the new order once when dropped", async () => {
      const { app, order } = setup([Promise.resolve(list())]);
      app.start();
      await wait(0);
      app.input(hold);
      app.input(wheel(1));
      app.input(short("ok"));
      expect(order.save).toHaveBeenCalledOnce();
      expect(order.save).toHaveBeenCalledWith(["light.b", "light.a", "light.c"]);
      expect(textOf(app, "name")).toBe("A");
    });

    it("puts the list back on Back without saving", async () => {
      const { app, order } = setup([Promise.resolve(list())]);
      app.start();
      await wait(0);
      app.input(hold);
      app.input(wheel(1));
      expect(app.input(short("back"))).toBeUndefined();
      expect(order.save).not.toHaveBeenCalled();
      expect(names(app)).toEqual(["A", "B", "C"]);
      expect(textOf(app, "name")).toBe("A");
    });

    it("saves nothing when the entity did not move", async () => {
      const { app, order } = setup([Promise.resolve(list())]);
      app.start();
      await wait(0);
      app.input(hold);
      app.input(short("ok"));
      expect(order.save).not.toHaveBeenCalled();
    });

    it("keeps the new place through a refresh", async () => {
      const { app } = setup([Promise.resolve(list()), Promise.resolve(list())]);
      app.start();
      await wait(0);
      app.input(hold);
      app.input(wheel(1));
      await wait(REFRESH_MS);
      expect(names(app)).toEqual(["B", "A", "C"]);
    });
  });
});
