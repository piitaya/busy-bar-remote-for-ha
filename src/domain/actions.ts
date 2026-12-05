import { usableSaturation, type AdjustMode, type Entity } from "./entity";

export type ServiceCall = { domain: string; service: string; data: Record<string, unknown> };

export type Action = {
  call: ServiceCall;
  patch?: Partial<Entity>;
  notice?: "pressed" | "started";
};

const call = (e: Entity, domain: string, service: string, data: Record<string, unknown> = {}): ServiceCall => ({
  domain,
  service,
  data: { entity_id: e.id, ...data },
});

export function pressAction(e: Entity): Action | null {
  switch (e.domain) {
    case "button":
    case "input_button":
      return { call: call(e, e.domain, "press"), notice: "pressed" };
    case "scene":
    case "script":
      return { call: call(e, e.domain, "turn_on"), notice: "started" };
    case "cover":
    case "valve":
    case "climate":
      return { call: call(e, e.domain, "toggle") };
    case "media_player":
      if (e.state === "off" || e.state === "standby") return { call: call(e, "media_player", "turn_on") };
      return {
        call: call(e, "media_player", "media_play_pause"),
        patch: { state: e.state === "playing" ? "paused" : "playing" },
      };
    case "light":
    case "switch":
    case "fan":
    case "humidifier":
    case "automation":
    case "input_boolean":
      return { call: call(e, e.domain, "toggle"), patch: { state: e.state === "on" ? "off" : "on" } };
    default:
      return null;
  }
}

export function adjustAction(e: Entity, mode: AdjustMode, value: number): Action {
  switch (mode) {
    case "color": {
      const saturation = usableSaturation(e);
      return {
        call: call(e, "light", "turn_on", { hs_color: [value, saturation] }),
        patch: { state: "on", colorMode: "color", hue: value, saturation },
      };
    }
    case "saturation": {
      const hue = e.hue ?? 0;
      return {
        call: call(e, "light", "turn_on", { hs_color: [hue, value] }),
        patch: { state: "on", colorMode: "color", hue, saturation: value },
      };
    }
    case "temp":
      return {
        call: call(e, "light", "turn_on", { color_temp_kelvin: value }),
        patch: { state: "on", colorMode: "temp", kelvin: value },
      };
    case "value":
      switch (e.domain) {
        case "climate":
          return { call: call(e, "climate", "set_temperature", { temperature: value }), patch: { value } };
        case "humidifier":
          return { call: call(e, "humidifier", "set_humidity", { humidity: value }), patch: { value } };
        default:
          return { call: call(e, e.domain, "set_value", { value }), patch: { value } };
      }
    case "option":
      return { call: call(e, e.domain, "select_option", { option: e.options[value] }), patch: { value } };
    case "level":
      switch (e.domain) {
        case "cover":
          return { call: call(e, "cover", "set_cover_position", { position: value }), patch: { level: value } };
        case "valve":
          return { call: call(e, "valve", "set_valve_position", { position: value }), patch: { level: value } };
        case "media_player":
          return {
            call: call(e, "media_player", "volume_set", { volume_level: value / 100 }),
            patch: { level: value },
          };
        case "fan":
          return {
            call: call(e, "fan", "set_percentage", { percentage: value }),
            patch: { state: "on", level: value },
          };
        default:
          return { call: call(e, "light", "turn_on", { brightness_pct: value }), patch: { state: "on", level: value } };
      }
  }
}
