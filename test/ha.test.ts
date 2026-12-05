import { describe, expect, it } from "vitest";
import { ascii } from "../src/ha/ascii";
import { readConfig, readLanguage } from "../src/ha/client";
import { keyOf, parseEntities, type Row } from "../src/ha/entities";

const row = (overrides: Partial<Row> & Pick<Row, "i">): Row => ({ a: "", n: "", s: "on", o: 0, ...overrides });

describe("parseEntities", () => {
  it("orders by Home Assistant area order, then by name", () => {
    const rows = [
      row({ i: "light.b", n: "lamp", o: 1 }),
      row({ i: "light.a", n: "Ceiling", o: 0 }),
      row({ i: "light.c", n: "Desk", o: 1 }),
      row({ i: "light.d", n: "Garden", o: 9999 }),
      row({ i: "light.e", n: "Bulb", o: 0 }),
    ];
    expect(parseEntities(JSON.stringify(rows)).map((e) => e.id)).toEqual([
      "light.e",
      "light.a",
      "light.c",
      "light.b",
      "light.d",
    ]);
  });

  it("drops domains the app does not handle", () => {
    expect(parseEntities(JSON.stringify([row({ i: "camera.door" })]))).toEqual([]);
  });

  it("reads the light flags and color", () => {
    const [e] = parseEntities(JSON.stringify([row({ i: "light.a", f: "bct", m: "c", h: 120, sa: 80 })]));
    expect(e).toMatchObject({
      supportsLevel: true,
      supportsColor: true,
      supportsTemp: true,
      colorMode: "color",
      hue: 120,
      saturation: 80,
    });
  });

  it("gives a Celsius thermostat a 0.5 step when Home Assistant has none", () => {
    const [e] = parseEntities(JSON.stringify([row({ i: "climate.office", f: "n", v: 21, u: "C", st: null })]));
    expect(e?.step).toBe(0.5);
  });

  it("keeps the options of a select and finds the current one", () => {
    const [e] = parseEntities(JSON.stringify([row({ i: "select.mode", s: "Hiver", op: ["Été", "Hiver"] })]));
    expect(e).toMatchObject({ options: ["Été", "Hiver"], value: 1 });
  });

  it("matches a current option with accents", () => {
    const [e] = parseEntities(JSON.stringify([row({ i: "select.mode", s: "Été", op: ["Été", "Hiver"] })]));
    expect(e?.value).toBe(0);
  });

  it("reads what a thermostat or a humidifier is doing", () => {
    const [heater, humidifier] = parseEntities(
      JSON.stringify([
        row({ i: "climate.office", ac: "heating" }),
        row({ i: "humidifier.room", o: 1, ac: "humidifying" }),
      ]),
    );
    expect(heater?.activity).toBe("heating");
    expect(humidifier?.activity).toBe("humidifying");
  });

  it("reads the target and range of a humidifier", () => {
    const [e] = parseEntities(
      JSON.stringify([row({ i: "humidifier.room", v: 45, f: "n", v0: 30, v1: 80, st: 1, u: "%" })]),
    );
    expect(e).toMatchObject({ domain: "humidifier", value: 45, supportsValue: true, min: 30, max: 80, unit: "%" });
  });

  it("makes names printable on the bar", () => {
    const [e] = parseEntities(JSON.stringify([row({ i: "sensor.t", a: "Entrée", n: "Température", u: "°C" })]));
    expect(e).toMatchObject({ area: "Entree", name: "Temperature", unit: "C" });
  });
});

describe("ascii", () => {
  it("keeps the case of replaced letters", () => {
    expect(ascii("Été")).toBe("Ete");
  });

  it("marks letters it cannot replace", () => {
    expect(ascii("北")).toBe("?");
  });
});

describe("readConfig", () => {
  it("trims values and drops the URL's trailing slash", () => {
    expect(readConfig({ url: " http://ha.local:8123/ ", token: " abc ", label: "" })).toEqual({
      url: "http://ha.local:8123",
      token: "abc",
      label: "busy_bar",
      language: "auto",
    });
  });
});

describe("readLanguage", () => {
  it("finds the language in the config", () => {
    expect(readLanguage('{"components":["light"],"language":"fr","version":"2026.12.0"}')).toBe("fr");
  });

  it("falls back to English", () => {
    expect(readLanguage('{"version":"2026.12.0"}')).toBe("en");
  });
});

describe("keyOf", () => {
  it("gives the same answer the same key and a changed answer another", () => {
    expect(keyOf('[{"s":"on"}]')).toBe(keyOf('[{"s":"on"}]'));
    expect(keyOf('[{"s":"on"}]')).not.toBe(keyOf('[{"s":"of"}]'));
  });
});
