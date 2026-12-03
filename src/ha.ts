export type Config = { url: string; token: string; label: string };

export type Entity = {
  id: string;
  domain: string;
  area: string;
  name: string;
  state: string;
  level: number | null;
  supportsLevel: boolean;
  supportsColor: boolean;
  supportsTemp: boolean;
  colorMode: "color" | "temp" | null;
  hue: number | null;
  saturation: number | null;
  kelvin: number | null;
  minKelvin: number;
  maxKelvin: number;
  value: number | null;
  supportsValue: boolean;
  min: number;
  max: number;
  step: number;
  unit: string;
  deviceClass: string;
};

export class HttpError extends Error {
  readonly status: number;

  constructor(status: number) {
    super(`HTTP ${status}`);
    this.status = status;
  }
}

const TEMPLATE = `{%- set ns = namespace(out=[]) -%}
{%- set order = areas() -%}
{%- for e in label_entities(LABEL) | select('match', '(light|switch|fan|input_boolean|cover|scene|script|media_player|climate|input_number|number|button|input_button|sensor)\\.') -%}
{%- set s = states[e] -%}
{%- if s -%}
{%- set area = area_name(e) or '' -%}
{%- set aid = area_id(e) -%}
{%- set name = s.name -%}
{%- if area and name.startswith(area ~ ' ') -%}{%- set name = name[area | length + 1:] -%}{%- endif -%}
{%- set a = s.attributes -%}
{%- set d = s.domain -%}
{%- set f = (a.get('supported_features') or 0) | int -%}
{%- set row = {'i': e, 'a': area, 'n': name, 's': s.state, 'o': order.index(aid) if aid in order else 9999} -%}
{%- if d == 'light' -%}
{%- set b = a.get('brightness') -%}
{%- set modes = a.get('supported_color_modes') or [] -%}
{%- set hs = a.get('hs_color') -%}
{%- set row = dict(row, l=(b / 2.55) | round | int if b is not none else none, f=('b' if modes | reject('eq', 'onoff') | list else '') ~ ('c' if modes | select('in', ['hs', 'xy', 'rgb', 'rgbw', 'rgbww']) | list else '') ~ ('t' if 'color_temp' in modes else ''), m='t' if a.get('color_mode') == 'color_temp' else ('c' if hs else ''), h=(hs[0] | round | int) if hs else none, sa=(hs[1] | round | int) if hs else none, k=a.get('color_temp_kelvin'), k0=a.get('min_color_temp_kelvin'), k1=a.get('max_color_temp_kelvin')) -%}
{%- elif d == 'cover' -%}
{%- set p = a.get('current_position') -%}
{%- set row = dict(row, l=p, f='b' if p is not none else '', dc=a.get('device_class') or '') -%}
{%- elif d == 'fan' -%}
{%- set row = dict(row, l=a.get('percentage'), f='b' if f | bitwise_and(1) else '', st=a.get('percentage_step')) -%}
{%- elif d == 'media_player' -%}
{%- set v = a.get('volume_level') -%}
{%- set row = dict(row, l=(v * 100) | round | int if v is not none else none, f='b' if f | bitwise_and(4) else '') -%}
{%- elif d == 'climate' -%}
{%- set t = a.get('temperature') -%}
{%- set row = dict(row, v=t, f='n' if t is not none else '', v0=a.get('min_temp'), v1=a.get('max_temp'), st=a.get('target_temp_step'), u='F' if (a.get('max_temp') or 0) > 50 else 'C') -%}
{%- elif d in ['input_number', 'number'] -%}
{%- set row = dict(row, v=s.state | float(none), f='n', v0=a.get('min'), v1=a.get('max'), st=a.get('step'), u=a.get('unit_of_measurement') or '') -%}
{%- elif d == 'sensor' -%}
{%- set row = dict(row, v=s.state | float(none), u=a.get('unit_of_measurement') or '') -%}
{%- endif -%}
{%- set ns.out = ns.out + [row] -%}
{%- endif -%}
{%- endfor -%}
{{ ns.out | tojson }}`;

const ACCENTS: Record<string, string> = {
  "à": "a", "â": "a", "ä": "a", "á": "a", "ã": "a",
  "é": "e", "è": "e", "ê": "e", "ë": "e",
  "î": "i", "ï": "i", "í": "i",
  "ô": "o", "ö": "o", "ó": "o", "õ": "o",
  "ù": "u", "û": "u", "ü": "u", "ú": "u",
  "ç": "c", "ñ": "n", "ÿ": "y", "œ": "oe", "æ": "ae",
  "’": "'", "‘": "'", "–": "-", "—": "-",
  "°": "", "µ": "u", "²": "2", "³": "3",
};

export function ascii(text: string): string {
  let out = "";
  for (let i = 0; i < text.length; i++) {
    const ch = text.charAt(i);
    if (ch >= " " && ch <= "~") {
      out += ch;
      continue;
    }
    const lower = ch.toLowerCase();
    const mapped = ACCENTS[lower];
    out += mapped === undefined ? "?" : ch === lower ? mapped : mapped.toUpperCase();
  }
  return out;
}

function post(cfg: Config, path: string, body: unknown): Promise<Response> {
  return fetch(cfg.url.replace(/\/+$/, "") + path, {
    method: "POST",
    headers: { Authorization: `Bearer ${cfg.token}`, "Content-Type": "application/json" },
    body: JSON.stringify(body),
  });
}

export async function loadLanguage(cfg: Config): Promise<string> {
  const res = await fetch(cfg.url.replace(/\/+$/, "") + "/api/config", { headers: { Authorization: `Bearer ${cfg.token}` } });
  if (!res.ok) throw new HttpError(res.status);
  const text = await res.text();
  const key = '"language":"';
  const start = text.indexOf(key);
  return start < 0 ? "en" : text.slice(start + key.length, text.indexOf('"', start + key.length));
}

type Row = {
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
};

export async function loadEntities(cfg: Config): Promise<Entity[]> {
  const res = await post(cfg, "/api/template", { template: TEMPLATE.replace("LABEL", JSON.stringify(cfg.label)) });
  if (!res.ok) throw new HttpError(res.status);
  const rows = JSON.parse(await res.text()) as Row[];
  return rows
    .sort((a, b) => a.o - b.o || (a.n.toLowerCase() < b.n.toLowerCase() ? -1 : 1))
    .map((r) => {
      const flags = r.f ?? "";
      const max = r.v1 ?? 100;
      return {
        id: r.i,
        domain: r.i.slice(0, r.i.indexOf(".")),
        area: ascii(r.a),
        name: ascii(r.n),
        state: ascii(r.s),
        level: r.l ?? null,
        supportsLevel: flags.includes("b"),
        supportsColor: flags.includes("c"),
        supportsTemp: flags.includes("t"),
        colorMode: r.m === "c" ? ("color" as const) : r.m === "t" ? ("temp" as const) : null,
        hue: r.h ?? null,
        saturation: r.sa ?? null,
        kelvin: r.k ?? null,
        minKelvin: r.k0 ?? 2000,
        maxKelvin: r.k1 ?? 6500,
        value: r.v ?? null,
        supportsValue: flags.includes("n"),
        min: r.v0 ?? 0,
        max,
        step: r.st || (r.u === "C" ? 0.5 : 1),
        unit: ascii(r.u ?? ""),
        deviceClass: r.dc ?? "",
      };
    });
}

export async function callService(cfg: Config, domain: string, service: string, data: Record<string, unknown>): Promise<void> {
  const res = await post(cfg, `/api/services/${domain}/${service}`, data);
  if (!res.ok) throw new HttpError(res.status);
}
