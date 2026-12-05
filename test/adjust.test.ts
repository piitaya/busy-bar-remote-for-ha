import { describe, expect, it } from "vitest";
import { initialValue, modesOf, step } from "../src/domain/adjust";
import { entity } from "./fixtures";

describe("modesOf", () => {
  it("lists the light modes it supports", () => {
    expect(modesOf(entity({ supportsColor: true, supportsTemp: true }))).toEqual([
      "level",
      "color",
      "saturation",
      "temp",
    ]);
  });

  it("gives a number its value mode", () => {
    expect(modesOf(entity({ domain: "input_number", supportsLevel: false, supportsValue: true }))).toEqual(["value"]);
  });

  it("gives a select its option mode", () => {
    expect(modesOf(entity({ domain: "select", supportsLevel: false, options: ["Eco", "Comfort"] }))).toEqual([
      "option",
    ]);
  });

  it("gives a switch no mode", () => {
    expect(modesOf(entity({ domain: "switch", supportsLevel: false }))).toEqual([]);
  });
});

describe("step for options", () => {
  const select = entity({ domain: "select", options: ["Eco", "Comfort", "Boost"] });

  it("moves one option per turn, however fast", () => {
    expect(step(select, "option", 0, 4)).toBe(1);
  });

  it("stops at the first and last option", () => {
    expect(step(select, "option", 0, -1)).toBe(0);
    expect(step(select, "option", 2, 1)).toBe(2);
  });
});

describe("initialValue", () => {
  it("starts an off light at 0", () => {
    expect(initialValue(entity({ state: "off", level: null }), "level")).toBe(0);
  });

  it("starts an on light without brightness at 100", () => {
    expect(initialValue(entity({ level: null }), "level")).toBe(100);
  });

  it("starts the temperature mid-range, rounded to the step", () => {
    expect(initialValue(entity({ minKelvin: 2700, maxKelvin: 6500 }), "temp")).toBe(4600);
  });
});

describe("step", () => {
  const light = entity({ level: 50 });

  it("moves brightness by 5", () => {
    expect(step(light, "level", 50, 1)).toBe(55);
    expect(step(light, "level", 50, -1)).toBe(45);
  });

  it("snaps an uneven brightness to the next multiple of 5", () => {
    expect(step(light, "level", 52, 1)).toBe(55);
    expect(step(light, "level", 52, -1)).toBe(50);
  });

  it("stops a light at 1% instead of turning it off", () => {
    expect(step(light, "level", 5, -1)).toBe(1);
    expect(step(light, "level", 1, -1)).toBe(1);
  });

  it("keeps an off light off when turning down", () => {
    expect(step(light, "level", 0, -1)).toBe(0);
  });

  it("turns an off light on at 5%", () => {
    expect(step(light, "level", 0, 1)).toBe(5);
  });

  it("moves a fan by its own speed steps", () => {
    const fan = entity({ domain: "fan", step: 100 / 3 });
    expect(step(fan, "level", 0, 1)).toBe(33);
    expect(step(fan, "level", 33, 1)).toBe(66);
    expect(step(fan, "level", 66, 1)).toBe(100);
    expect(step(fan, "level", 100, -1)).toBe(66);
    expect(step(fan, "level", 33, -1)).toBe(33);
  });

  it("sends the percentage of each speed of a 6-speed fan", () => {
    const fan = entity({ domain: "fan", step: 100 / 6 });
    const speeds = [0];
    for (let i = 0; i < 6; i++) speeds.push(step(fan, "level", speeds[speeds.length - 1] ?? 0, 1));
    expect(speeds).toEqual([0, 16, 33, 50, 66, 83, 100]);
  });

  it("lets a cover reach 0", () => {
    expect(step(entity({ domain: "cover" }), "level", 5, -1)).toBe(0);
  });

  it("caps brightness at 100", () => {
    expect(step(light, "level", 100, 4)).toBe(100);
  });

  it("keeps the hue between both ends of the bar", () => {
    expect(step(light, "color", 350, 1)).toBe(360);
    expect(step(light, "color", 5, -1)).toBe(0);
  });

  it("keeps the temperature in the light's range", () => {
    const e = entity({ minKelvin: 2700, maxKelvin: 6500 });
    expect(step(e, "temp", 6450, 1)).toBe(6500);
    expect(step(e, "temp", 2700, -1)).toBe(2700);
  });

  it("moves a number by its step and keeps it in range", () => {
    const thermostat = entity({ domain: "climate", min: 7, max: 30, step: 0.5 });
    expect(step(thermostat, "value", 21, 1)).toBe(21.5);
    expect(step(thermostat, "value", 30, 1)).toBe(30);
    expect(step(thermostat, "value", 7, -1)).toBe(7);
  });

  it("does not drift on decimal steps", () => {
    const e = entity({ domain: "input_number", step: 0.1 });
    expect(step(e, "value", 0.2, 1)).toBe(0.3);
  });

  it("counts steps from the minimum", () => {
    const e = entity({ domain: "number", min: 5, max: 100, step: 10 });
    expect(step(e, "value", 5, 1)).toBe(15);
  });

  it("moves by steps smaller than a hundredth", () => {
    const e = entity({ domain: "number", min: 0, max: 1, step: 0.001 });
    expect(step(e, "value", 0, 1)).toBe(0.001);
  });
});
