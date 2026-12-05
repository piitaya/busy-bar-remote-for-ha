import type { Entity } from "../src/domain/entity";

export function entity(overrides: Partial<Entity> = {}): Entity {
  return {
    id: "light.desk",
    domain: "light",
    area: "Office",
    name: "Desk",
    state: "on",
    level: 50,
    supportsLevel: true,
    supportsColor: false,
    supportsTemp: false,
    colorMode: null,
    hue: null,
    saturation: null,
    kelvin: null,
    minKelvin: 2000,
    maxKelvin: 6500,
    value: null,
    supportsValue: false,
    min: 0,
    max: 100,
    step: 1,
    unit: "",
    deviceClass: "",
    options: [],
    activity: "",
    ...overrides,
  };
}
