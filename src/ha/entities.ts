import { DOMAINS, isDomain, type Domain, type Entity } from "../domain/entity";
import { ascii } from "./ascii";
import { request, type Config } from "./client";

const DEFAULT_MIN_KELVIN = 2000;
const DEFAULT_MAX_KELVIN = 6500;
const MAX_OPTIONS = 40;
const MAX_ENTITIES = 50;

function entitiesTemplate(label: string): string {
  return `{%- set ns = namespace(out=[]) -%}
{%- set order = areas() -%}
{%- for e in (label_entities(${JSON.stringify(label)}) | select('match', '(${DOMAINS.join("|")})\\.') | list)[:${MAX_ENTITIES}] -%}
{%- set s = states[e] -%}
{%- if s -%}
{%- set area = area_name(e) or '' -%}
{%- set aid = area_id(e) -%}
{%- set a = s.attributes -%}
{%- set d = s.domain -%}
{%- set f = (a.get('supported_features') or 0) | int -%}
{%- set row = {'i': e, 'a': area, 'n': s.name, 's': s.state, 'o': order.index(aid) if aid in order else 9999} -%}
{%- if d == 'light' -%}
{%- set b = a.get('brightness') -%}
{%- set modes = a.get('supported_color_modes') or [] -%}
{%- set hs = a.get('hs_color') -%}
{%- set row = dict(row, l=(b / 2.55) | round | int if b is not none else none, f=('b' if modes | reject('eq', 'onoff') | list else '') ~ ('c' if modes | select('in', ['hs', 'xy', 'rgb', 'rgbw', 'rgbww']) | list else '') ~ ('t' if 'color_temp' in modes else ''), m='t' if a.get('color_mode') == 'color_temp' else ('c' if hs else ''), h=(hs[0] | round | int) if hs else none, sa=(hs[1] | round | int) if hs else none, k=a.get('color_temp_kelvin'), k0=a.get('min_color_temp_kelvin'), k1=a.get('max_color_temp_kelvin')) -%}
{%- elif d in ['cover', 'valve'] -%}
{%- set p = a.get('current_position') -%}
{%- set row = dict(row, l=p, f='b' if p is not none and f | bitwise_and(4) else '', dc=a.get('device_class') or '') -%}
{%- elif d == 'fan' -%}
{%- set row = dict(row, l=a.get('percentage'), f='b' if f | bitwise_and(1) else '', st=a.get('percentage_step')) -%}
{%- elif d == 'media_player' -%}
{%- set v = a.get('volume_level') -%}
{%- set row = dict(row, l=(v * 100) | round | int if v is not none else none, f='b' if f | bitwise_and(4) else '') -%}
{%- elif d == 'climate' -%}
{%- set t = a.get('temperature') -%}
{%- set row = dict(row, v=t, f='n' if t is not none else '', v0=a.get('min_temp'), v1=a.get('max_temp'), st=a.get('target_temp_step'), u='F' if (a.get('max_temp') or 0) > 50 else 'C', ac=a.get('hvac_action') or '') -%}
{%- elif d == 'humidifier' -%}
{%- set h = a.get('humidity') -%}
{%- set row = dict(row, v=h, f='n' if h is not none else '', v0=a.get('min_humidity'), v1=a.get('max_humidity'), st=1, u='%', ac=a.get('action') or '') -%}
{%- elif d in ['input_number', 'number'] -%}
{%- set row = dict(row, v=s.state | float(none), f='n', v0=a.get('min'), v1=a.get('max'), st=a.get('step'), u=a.get('unit_of_measurement') or '') -%}
{%- elif d in ['select', 'input_select'] -%}
{%- set row = dict(row, op=(a.get('options') or [])[:${MAX_OPTIONS}]) -%}
{%- elif d == 'binary_sensor' -%}
{%- set row = dict(row, dc=a.get('device_class') or '') -%}
{%- elif d == 'sensor' -%}
{%- set row = dict(row, v=s.state | float(none), u=a.get('unit_of_measurement') or '') -%}
{%- endif -%}
{%- set ns.out = ns.out + [row] -%}
{%- endif -%}
{%- endfor -%}
{{ ns.out | tojson }}`;
}

export type Row = {
  i: string;
  a: string;
  n: string;
  s: string;
  o: number;
  l?: number | null;
  f?: string;
  m?: string;
  h?: number | null;
  sa?: number | null;
  k?: number | null;
  k0?: number | null;
  k1?: number | null;
  v?: number | null;
  v0?: number | null;
  v1?: number | null;
  st?: number | null;
  u?: string;
  dc?: string;
  op?: string[];
  ac?: string;
};

function compareText(a: string, b: string): number {
  const x = a.toLowerCase();
  const y = b.toLowerCase();
  return x < y ? -1 : x > y ? 1 : 0;
}

function toEntity(r: Row, domain: Domain): Entity {
  const flags = r.f ?? "";
  const state = ascii(r.s);
  const options = (r.op ?? []).map(String);
  const option = options.findIndex((o) => ascii(o) === state);
  return {
    id: r.i,
    domain,
    area: ascii(r.a),
    name: ascii(r.n),
    state,
    level: r.l ?? null,
    supportsLevel: flags.includes("b"),
    supportsColor: flags.includes("c"),
    supportsTemp: flags.includes("t"),
    colorMode: r.m === "c" ? "color" : r.m === "t" ? "temp" : null,
    hue: r.h ?? null,
    saturation: r.sa ?? null,
    kelvin: r.k ?? null,
    minKelvin: r.k0 ?? DEFAULT_MIN_KELVIN,
    maxKelvin: r.k1 ?? DEFAULT_MAX_KELVIN,
    value: option >= 0 ? option : (r.v ?? null),
    supportsValue: flags.includes("n"),
    min: r.v0 ?? 0,
    max: r.v1 ?? 100,
    step: r.st || (r.u === "C" ? 0.5 : 1),
    unit: ascii(r.u ?? ""),
    deviceClass: r.dc ?? "",
    options,
    activity: r.ac ?? "",
  };
}

export function parseEntities(text: string): Entity[] {
  const rows = JSON.parse(text) as Row[];
  rows.sort((a, b) => a.o - b.o || compareText(ascii(a.n), ascii(b.n)));
  const entities: Entity[] = [];
  for (const r of rows) {
    const domain = r.i.slice(0, r.i.indexOf("."));
    if (isDomain(domain)) entities.push(toEntity(r, domain));
  }
  return entities;
}

export function keyOf(text: string): string {
  let hash = 0x811c9dc5;
  for (let i = 0; i < text.length; i++) hash = Math.imul(hash ^ text.charCodeAt(i), 0x01000193);
  return `${text.length}:${hash >>> 0}`;
}

export type Loaded = { key: string; entities: Entity[] | null };

export async function loadEntities(cfg: Config, unless: string | null): Promise<Loaded> {
  const res = await request(cfg, "/api/template", { template: entitiesTemplate(cfg.label) });
  const text = await res.text();
  const key = keyOf(text);
  return { key, entities: key === unless ? null : parseEntities(text) };
}
