import { describe, expect, it } from "vitest";
import { adjustAction, pressAction } from "../src/domain/actions";
import { entity } from "./fixtures";

describe("pressAction", () => {
  it("toggles a light and flips its state right away", () => {
    expect(pressAction(entity({ state: "on" }))).toEqual({
      call: { domain: "light", service: "toggle", data: { entity_id: "light.desk" } },
      patch: { state: "off" },
    });
  });

  it("presses a button and shows a notice", () => {
    const action = pressAction(entity({ id: "button.gate", domain: "button" }));
    expect(action?.call).toEqual({ domain: "button", service: "press", data: { entity_id: "button.gate" } });
    expect(action?.notice).toBe("pressed");
  });

  it("starts a scene and shows a notice", () => {
    expect(pressAction(entity({ id: "scene.cosy", domain: "scene" }))?.notice).toBe("started");
  });

  it("toggles a cover without guessing its next state", () => {
    expect(pressAction(entity({ id: "cover.blind", domain: "cover" }))?.patch).toBeUndefined();
  });

  it("turns on a media player in standby", () => {
    const action = pressAction(entity({ id: "media_player.tv", domain: "media_player", state: "standby" }));
    expect(action?.call.service).toBe("turn_on");
  });

  it("pauses a playing media player", () => {
    const action = pressAction(entity({ id: "media_player.tv", domain: "media_player", state: "playing" }));
    expect(action?.call.service).toBe("media_play_pause");
    expect(action?.patch).toEqual({ state: "paused" });
  });

  it("does nothing for a sensor", () => {
    expect(pressAction(entity({ domain: "sensor" }))).toBeNull();
  });
});

describe("adjustAction", () => {
  it("sets the brightness of a light", () => {
    expect(adjustAction(entity(), "level", 40)).toEqual({
      call: { domain: "light", service: "turn_on", data: { entity_id: "light.desk", brightness_pct: 40 } },
      patch: { state: "on", level: 40 },
    });
  });

  it("keeps the saturation when changing the hue", () => {
    const action = adjustAction(entity({ saturation: 60 }), "color", 120);
    expect(action.call.data).toEqual({ entity_id: "light.desk", hs_color: [120, 60] });
  });

  it("uses full saturation when changing the hue of a white light", () => {
    const action = adjustAction(entity({ saturation: 2 }), "color", 120);
    expect(action.call.data).toEqual({ entity_id: "light.desk", hs_color: [120, 100] });
  });

  it("sets the color temperature", () => {
    expect(adjustAction(entity(), "temp", 3000).call.data).toEqual({
      entity_id: "light.desk",
      color_temp_kelvin: 3000,
    });
  });

  it("sets a cover position", () => {
    const action = adjustAction(entity({ id: "cover.blind", domain: "cover" }), "level", 30);
    expect(action.call).toEqual({
      domain: "cover",
      service: "set_cover_position",
      data: { entity_id: "cover.blind", position: 30 },
    });
  });

  it("sets a media player volume between 0 and 1", () => {
    const action = adjustAction(entity({ id: "media_player.tv", domain: "media_player" }), "level", 25);
    expect(action.call.data).toEqual({ entity_id: "media_player.tv", volume_level: 0.25 });
  });

  it("sets a fan speed", () => {
    const action = adjustAction(entity({ id: "fan.air", domain: "fan" }), "level", 67);
    expect(action.call.service).toBe("set_percentage");
  });

  it("sets a thermostat target", () => {
    const action = adjustAction(entity({ id: "climate.office", domain: "climate" }), "value", 21.5);
    expect(action.call).toEqual({
      domain: "climate",
      service: "set_temperature",
      data: { entity_id: "climate.office", temperature: 21.5 },
    });
  });

  it("sets a number value in its own domain", () => {
    const action = adjustAction(entity({ id: "number.limit", domain: "number" }), "value", 40);
    expect(action.call).toEqual({
      domain: "number",
      service: "set_value",
      data: { entity_id: "number.limit", value: 40 },
    });
  });

  it("picks the option of a select by its Home Assistant name", () => {
    const e = entity({ id: "input_select.mode", domain: "input_select", options: ["Été", "Hiver"] });
    expect(adjustAction(e, "option", 0)).toEqual({
      call: {
        domain: "input_select",
        service: "select_option",
        data: { entity_id: "input_select.mode", option: "Été" },
      },
      patch: { value: 0 },
    });
  });
});

describe("new domains", () => {
  it("toggles a valve without guessing its next state", () => {
    expect(pressAction(entity({ id: "valve.garden", domain: "valve", state: "closed" }))).toEqual({
      call: { domain: "valve", service: "toggle", data: { entity_id: "valve.garden" } },
    });
  });

  it("sets a valve position", () => {
    expect(adjustAction(entity({ id: "valve.garden", domain: "valve" }), "level", 30).call).toEqual({
      domain: "valve",
      service: "set_valve_position",
      data: { entity_id: "valve.garden", position: 30 },
    });
  });

  it("sets a humidifier target", () => {
    expect(adjustAction(entity({ id: "humidifier.room", domain: "humidifier" }), "value", 45).call).toEqual({
      domain: "humidifier",
      service: "set_humidity",
      data: { entity_id: "humidifier.room", humidity: 45 },
    });
  });

  it("toggles an automation and flips its state right away", () => {
    expect(pressAction(entity({ id: "automation.night", domain: "automation", state: "on" }))).toEqual({
      call: { domain: "automation", service: "toggle", data: { entity_id: "automation.night" } },
      patch: { state: "off" },
    });
  });

  it("does nothing for a binary sensor", () => {
    expect(pressAction(entity({ domain: "binary_sensor" }))).toBeNull();
  });
});
