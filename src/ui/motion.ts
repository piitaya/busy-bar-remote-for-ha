import type { Entity } from "../domain/entity";

export type Motion = { path: string; section: string };

const COVER_PREFIX: Record<string, string> = {
  shade: "shade_",
  garage: "garage_",
  curtain: "curtain_",
  gate: "gate_",
  door: "door_",
  window: "window_",
  awning: "awning_",
};

export const ALERT_CLASSES = ["smoke", "gas", "carbon_monoxide", "problem", "safety"];
const PRESENCE_CLASSES = ["motion", "occupancy", "presence"];

const motion = (name: string, section = "default"): Motion => ({ path: `animations/${name}.anim`, section });

const isMoving = (e: Entity): boolean => e.state === "opening" || e.state === "closing";

function fanSpeed(level: number | null): string {
  if (level === null) return "medium";
  return level < 34 ? "low" : level < 67 ? "medium" : "high";
}

function climateMotion(activity: string): Motion | null {
  switch (activity) {
    case "heating":
      return motion("heat");
    case "cooling":
      return motion("cool");
    case "fan":
      return motion("fan", "medium");
    case "drying":
      return motion("humidifier");
    default:
      return null;
  }
}

function binaryMotion(e: Entity): Motion | null {
  if (e.state !== "on") return null;
  if (ALERT_CLASSES.includes(e.deviceClass)) return motion("alert");
  if (PRESENCE_CLASSES.includes(e.deviceClass)) return motion("presence");
  if (e.deviceClass === "moisture") return motion("leak");
  return null;
}

export function motionOf(e: Entity): Motion | null {
  switch (e.domain) {
    case "fan":
      return e.state === "on" ? motion("fan", fanSpeed(e.level)) : null;
    case "media_player":
      return e.state === "playing" ? motion("media") : null;
    case "climate":
      return climateMotion(e.activity);
    case "humidifier":
      return e.activity === "humidifying" || e.activity === "drying" ? motion("humidifier") : null;
    case "cover":
      return isMoving(e) ? motion("cover", (COVER_PREFIX[e.deviceClass] ?? "") + e.state) : null;
    case "valve":
      return isMoving(e) ? motion("valve") : null;
    case "script":
      return e.state === "on" ? motion("script") : null;
    case "binary_sensor":
      return binaryMotion(e);
    default:
      return null;
  }
}

export const LOADING = motion("loading");
