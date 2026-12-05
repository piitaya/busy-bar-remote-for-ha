import { describe, expect, it } from "vitest";
import { createDemo, SCRIPT_MS, TRAVEL_MS } from "../src/demo";
import type { Entity } from "../src/domain/entity";
import { setupScreen } from "../src/ui/front";

async function home(clock = { now: 0 }) {
  const demo = createDemo(() => clock.now);
  const read = async (id: string): Promise<Entity> => {
    const { entities } = await demo.loadEntities(null);
    const found = entities?.find((e) => e.id === id);
    if (!found) throw new Error(`no ${id}`);
    return found;
  };
  const call = (service: string, entity_id: string, data: Record<string, unknown> = {}) =>
    demo.callService({ domain: entity_id.split(".")[0] ?? "", service, data: { entity_id, ...data } });
  return { demo, read, call, clock };
}

describe("demo home", () => {
  it("lists entities sorted by area", async () => {
    const { demo } = await home();
    const { entities } = await demo.loadEntities(null);
    expect(entities?.map((e) => e.area)).toEqual([
      "Living room",
      "Living room",
      "Living room",
      "Living room",
      "Office",
      "Office",
      "Office",
      "Kitchen",
      "Kitchen",
      "Kitchen",
      "",
      "",
    ]);
  });

  it("sends nothing new when nothing changed", async () => {
    const { demo, call } = await home();
    const first = await demo.loadEntities(null);
    expect((await demo.loadEntities(first.key)).entities).toBeNull();
    await call("toggle", "switch.coffee");
    expect((await demo.loadEntities(first.key)).entities).not.toBeNull();
  });

  it("moves a shutter over time", async () => {
    const { read, call, clock } = await home();
    await call("toggle", "cover.shutter");
    expect((await read("cover.shutter")).state).toBe("closing");
    clock.now = TRAVEL_MS / 2;
    expect((await read("cover.shutter")).level).toBe(50);
    clock.now = TRAVEL_MS;
    expect(await read("cover.shutter")).toMatchObject({ state: "closed", level: 0 });
  });

  it("colors a light and sets a select", async () => {
    const { read, call } = await home();
    await call("turn_on", "light.desk", { hs_color: [200, 80] });
    expect(await read("light.desk")).toMatchObject({ state: "on", hue: 200, saturation: 80, colorMode: "color" });
    await call("select_option", "input_select.playlist", { option: "Rock" });
    expect(await read("input_select.playlist")).toMatchObject({ state: "Rock", value: 2 });
  });

  it("stops heating when the radiator is turned off", async () => {
    const { read, call } = await home();
    await call("toggle", "climate.radiator");
    expect(await read("climate.radiator")).toMatchObject({ state: "off", activity: "" });
  });

  it("runs a script for a moment", async () => {
    const { read, call, clock } = await home();
    await call("turn_on", "script.good_morning");
    expect((await read("script.good_morning")).state).toBe("on");
    clock.now = SCRIPT_MS;
    expect((await read("script.good_morning")).state).toBe("off");
  });
});

describe("setupScreen", () => {
  it("offers the demo", () => {
    expect(setupScreen().map((e) => ("text" in e ? e.text : ""))).toEqual(["Not set up", "Try demo"]);
  });
});
