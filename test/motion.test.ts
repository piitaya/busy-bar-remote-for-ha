import { describe, expect, it } from "vitest";
import { entityScreen, loadingScreen } from "../src/ui/front";
import { AMBER, BLUE, hexOf, RED } from "../src/ui/colors";
import { motionOf } from "../src/ui/motion";
import { entity } from "./fixtures";

describe("motionOf", () => {
  it("turns a fan faster as its speed goes up", () => {
    const fan = (level: number | null) => motionOf(entity({ id: "fan.desk", domain: "fan", level }))?.section;
    expect([fan(20), fan(50), fan(90), fan(null)]).toEqual(["low", "medium", "high", "medium"]);
  });

  it("moves only while the device works", () => {
    expect(motionOf(entity({ domain: "fan", state: "off" }))).toBeNull();
    expect(motionOf(entity({ domain: "media_player", state: "playing" }))?.path).toBe("animations/media.anim");
    expect(motionOf(entity({ domain: "media_player", state: "paused" }))).toBeNull();
    expect(motionOf(entity({ domain: "climate", state: "heat", activity: "heating" }))?.path).toBe(
      "animations/heat.anim",
    );
    expect(motionOf(entity({ domain: "climate", state: "auto", activity: "cooling" }))?.path).toBe(
      "animations/cool.anim",
    );
    expect(motionOf(entity({ domain: "climate", state: "heat", activity: "idle" }))).toBeNull();
    expect(motionOf(entity({ domain: "humidifier", activity: "humidifying" }))?.path).toBe(
      "animations/humidifier.anim",
    );
  });

  it("moves each kind of cover its own way while it opens or closes", () => {
    const cover = (deviceClass: string, state: string) =>
      motionOf(entity({ domain: "cover", deviceClass, state }))?.section;
    expect(cover("", "opening")).toBe("opening");
    expect(cover("shutter", "closing")).toBe("closing");
    expect(cover("shade", "closing")).toBe("shade_closing");
    expect(cover("garage", "opening")).toBe("garage_opening");
    expect(cover("", "open")).toBeUndefined();
  });

  it("runs water through a valve while it moves", () => {
    expect(motionOf(entity({ domain: "valve", state: "opening" }))?.path).toBe("animations/valve.anim");
    expect(motionOf(entity({ domain: "valve", state: "open" }))).toBeNull();
  });

  it("spins while a script runs", () => {
    expect(motionOf(entity({ domain: "script", state: "on" }))?.path).toBe("animations/script.anim");
    expect(motionOf(entity({ domain: "script", state: "off" }))).toBeNull();
  });

  it("reuses the fan and the drop for a thermostat that ventilates or dries", () => {
    expect(motionOf(entity({ domain: "climate", activity: "fan" }))?.path).toBe("animations/fan.anim");
    expect(motionOf(entity({ domain: "climate", activity: "drying" }))?.path).toBe("animations/humidifier.anim");
  });

  it("animates a binary sensor only when it reports something", () => {
    const binary = (deviceClass: string, state = "on") =>
      motionOf(entity({ domain: "binary_sensor", deviceClass, state }))?.path;
    expect(binary("smoke")).toBe("animations/alert.anim");
    expect(binary("motion")).toBe("animations/presence.anim");
    expect(binary("moisture")).toBe("animations/leak.anim");
    expect(binary("smoke", "off")).toBeUndefined();
    expect(binary("door")).toBeUndefined();
  });
});

describe("entityScreen", () => {
  it("plays the animation in place of the icon", () => {
    const ids = (e: Parameters<typeof entityScreen>[0]) => entityScreen(e, 0, 1).map((el) => el.id);
    expect(ids(entity({ domain: "fan", state: "on" }))).toContain("motion");
    expect(ids(entity({ domain: "fan", state: "on" }))).not.toContain("icon");
    expect(ids(entity({ domain: "fan", state: "off" }))).toContain("icon");
  });

  it("shows where the entity is in the list", () => {
    const glow = (index: number, total: number) =>
      entityScreen(entity({ domain: "light", state: "on", level: 80 }), index, total).filter((el) =>
        el.id.startsWith("bar"),
      );
    expect(glow(3, 12)).toMatchObject([
      { id: "bar", x: 16, width: 6 },
      { id: "bar_end", x: 22, width: 6 },
    ]);
    expect(glow(0, 12)).toMatchObject([{ x: 0 }, { x: 6 }]);
    expect(glow(49, 50)).toMatchObject([{ x: 64 }, { x: 68, width: 4 }]);
    expect(glow(0, 1)).toEqual([]);
  });
});

describe("loadingScreen", () => {
  it("spins beside the loading text", () => {
    expect(loadingScreen().find((el) => el.id === "spinner")?.type).toBe("animation");
  });
});

describe("hexOf", () => {
  it("turns an alert red and a leak blue while they report something", () => {
    const hex = (deviceClass: string, state = "on") => hexOf(entity({ domain: "binary_sensor", deviceClass, state }));
    expect([hex("smoke"), hex("moisture"), hex("motion"), hex("smoke", "off")]).toEqual([RED, BLUE, AMBER, AMBER]);
  });
});
