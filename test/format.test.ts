import { describe, expect, it } from "vitest";
import { formatValue, valueOf } from "../src/ui/format";
import { entity } from "./fixtures";

describe("valueOf", () => {
  it("shows the brightness of an on light", () => {
    expect(valueOf(entity({ level: 40 }))).toBe("40%");
  });

  it("shows Off for an off light", () => {
    expect(valueOf(entity({ state: "off", level: null }))).toBe("Off");
  });

  it("shows Closed for a cover at 0", () => {
    expect(valueOf(entity({ domain: "cover", state: "closed", level: 0 }))).toBe("Closed");
  });

  it("shows the position of an open cover", () => {
    expect(valueOf(entity({ domain: "cover", state: "open", level: 60 }))).toBe("60%");
  });

  it("shows a sensor with its unit", () => {
    expect(valueOf(entity({ domain: "sensor", state: "21.4", value: 21.4, unit: "C" }))).toBe("21.4C");
    expect(valueOf(entity({ domain: "sensor", state: "40", value: 40, unit: "lx" }))).toBe("40 lx");
  });

  it("shows nothing for a scene", () => {
    expect(valueOf(entity({ domain: "scene" }))).toBeUndefined();
  });

  it("shows the current option of a select", () => {
    expect(valueOf(entity({ domain: "select", state: "Ete", value: 0, options: ["Été", "Hiver"] }))).toBe("Ete");
  });

  it("names the state of a binary sensor after its device class", () => {
    expect(valueOf(entity({ domain: "binary_sensor", state: "on", deviceClass: "door" }))).toBe("Open");
    expect(valueOf(entity({ domain: "binary_sensor", state: "off", deviceClass: "moisture" }))).toBe("Dry");
    expect(valueOf(entity({ domain: "binary_sensor", state: "on", deviceClass: "" }))).toBe("On");
  });

  it("shows the target of a humidifier that is on", () => {
    const humidifier = { domain: "humidifier" as const, level: null, value: 45, unit: "%", min: 30, max: 80 };
    expect(valueOf(entity({ ...humidifier, state: "on" }))).toBe("45%");
    expect(valueOf(entity({ ...humidifier, state: "off" }))).toBe("Off");
  });

  it("shows Closed for a valve at 0", () => {
    expect(valueOf(entity({ domain: "valve", state: "closed", level: 0 }))).toBe("Closed");
  });

  it("shows nothing for a button never pressed", () => {
    expect(valueOf(entity({ domain: "button", state: "unknown" }))).toBeUndefined();
    expect(valueOf(entity({ domain: "button", state: "unavailable" }))).toBe("N/A");
  });

  it("shows N/A for an unavailable entity", () => {
    expect(valueOf(entity({ state: "unavailable" }))).toBe("N/A");
  });

  it("shows the target of a heating thermostat", () => {
    expect(valueOf(entity({ domain: "climate", state: "heat", value: 21.5, step: 0.5, unit: "C" }))).toBe("21.5C");
  });
});

describe("formatValue", () => {
  it("shows as many decimals as the step needs", () => {
    expect(formatValue(entity({ domain: "input_number", step: 1 }), 40)).toBe("40");
    expect(formatValue(entity({ domain: "input_number", step: 0.5 }), 40)).toBe("40.0");
    expect(formatValue(entity({ domain: "input_number", step: 0.05 }), 40)).toBe("40.00");
  });
});
