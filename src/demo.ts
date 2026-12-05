import type { Ha } from "./app";
import type { ServiceCall } from "./domain/actions";
import type { Entity } from "./domain/entity";
import { parseEntities, type Row } from "./ha/entities";

export const TRAVEL_MS = 6000;
export const SCRIPT_MS = 4000;

const LIVING = 0;
const OFFICE = 1;
const KITCHEN = 2;
const NONE = 9999;

const ROWS: Row[] = [
  {
    i: "light.ceiling",
    a: "Living room",
    n: "Ceiling",
    s: "on",
    o: LIVING,
    l: 80,
    f: "bt",
    m: "t",
    k: 2700,
    k0: 2000,
    k1: 6500,
  },
  { i: "cover.shutter", a: "Living room", n: "Shutter", s: "open", o: LIVING, l: 100, f: "b", dc: "shutter" },
  { i: "media_player.speaker", a: "Living room", n: "Speaker", s: "playing", o: LIVING, l: 35, f: "b" },
  {
    i: "climate.radiator",
    a: "Living room",
    n: "Radiator",
    s: "heat",
    o: LIVING,
    v: 21,
    f: "n",
    v0: 7,
    v1: 30,
    st: 0.5,
    u: "C",
    ac: "heating",
  },
  { i: "light.desk", a: "Office", n: "Desk lamp", s: "off", o: OFFICE, l: 60, f: "bc", m: "c", h: 30, sa: 85 },
  { i: "fan.desk", a: "Office", n: "Fan", s: "on", o: OFFICE, l: 60, f: "b" },
  { i: "binary_sensor.motion", a: "Office", n: "Motion", s: "on", o: OFFICE, dc: "motion" },
  { i: "switch.coffee", a: "Kitchen", n: "Coffee maker", s: "off", o: KITCHEN },
  { i: "input_select.playlist", a: "Kitchen", n: "Playlist", s: "Jazz", o: KITCHEN, op: ["Jazz", "Lo-fi", "Rock"] },
  { i: "sensor.temperature", a: "Kitchen", n: "Temperature", s: "20.5", o: KITCHEN, v: 20.5, u: "°C" },
  { i: "scene.movie", a: "", n: "Movie night", s: "unknown", o: NONE },
  { i: "script.good_morning", a: "", n: "Good morning", s: "off", o: NONE },
];

type Travel = { from: number; to: number; start: number };

const SWITCHED: Record<string, [string, string]> = {
  climate: ["heat", "off"],
  media_player: ["playing", "paused"],
};

export function createDemo(now: () => number = Date.now): Ha {
  const entities = parseEntities(JSON.stringify(ROWS));
  const travels = new Map<string, Travel>();
  const scripts = new Map<string, number>();
  let version = 0;

  const find = (id: unknown): Entity | undefined => entities.find((e) => e.id === id);

  function travel(e: Entity, to: number): void {
    const from = e.level ?? 0;
    if (from === to) return;
    travels.set(e.id, { from, to, start: now() });
    e.state = to > from ? "opening" : "closing";
  }

  function settle(): void {
    const at = now();
    travels.forEach((move, id) => {
      const e = find(id);
      if (!e) return;
      const done = Math.min(1, (at - move.start) / TRAVEL_MS);
      e.level = Math.round(move.from + (move.to - move.from) * done);
      if (done === 1) {
        e.state = move.to > 0 ? "open" : "closed";
        travels.delete(id);
      }
      version++;
    });
    scripts.forEach((end, id) => {
      const e = find(id);
      if (!e || at < end) return;
      e.state = "off";
      scripts.delete(id);
      version++;
    });
  }

  function toggle(e: Entity): void {
    if (e.domain === "cover" || e.domain === "valve") {
      travel(e, e.state === "open" || e.state === "opening" ? 0 : 100);
      return;
    }
    const [on, off] = SWITCHED[e.domain] ?? ["on", "off"];
    e.state = e.state === off ? on : off;
    if (e.domain === "climate") e.activity = e.state === on ? "heating" : "";
  }

  function turnOn(e: Entity, data: Record<string, unknown>): void {
    if (e.domain === "scene") return;
    if (e.domain === "script") scripts.set(e.id, now() + SCRIPT_MS);
    e.state = e.domain === "media_player" ? "paused" : "on";
    if (typeof data.brightness_pct === "number") e.level = data.brightness_pct;
    if (Array.isArray(data.hs_color)) {
      e.hue = Number(data.hs_color[0]);
      e.saturation = Number(data.hs_color[1]);
      e.colorMode = "color";
    }
    if (typeof data.color_temp_kelvin === "number") {
      e.kelvin = data.color_temp_kelvin;
      e.colorMode = "temp";
    }
  }

  function apply({ service, data }: ServiceCall): void {
    const e = find(data.entity_id);
    if (!e) return;
    const number = (key: string): number => Number(data[key]);
    switch (service) {
      case "toggle":
        return toggle(e);
      case "turn_on":
        return turnOn(e, data);
      case "media_play_pause":
        e.state = e.state === "playing" ? "paused" : "playing";
        return;
      case "volume_set":
        e.level = Math.round(number("volume_level") * 100);
        return;
      case "set_percentage":
        e.level = number("percentage");
        e.state = e.level > 0 ? "on" : "off";
        return;
      case "set_cover_position":
      case "set_valve_position":
        return travel(e, number("position"));
      case "set_temperature":
        e.value = number("temperature");
        return;
      case "select_option": {
        const option = String(data.option);
        e.state = option;
        e.value = e.options.indexOf(option);
        return;
      }
    }
  }

  return {
    loadEntities(unless) {
      settle();
      const key = String(version);
      return Promise.resolve({ key, entities: key === unless ? null : entities.map((e) => ({ ...e })) });
    },
    callService(call) {
      apply(call);
      version++;
      return Promise.resolve();
    },
  };
}
