import { HttpError, type Config } from "./ha";

function parseTime(text: string): number {
  return Date.UTC(+text.slice(0, 4), +text.slice(5, 7) - 1, +text.slice(8, 10), +text.slice(11, 13), +text.slice(14, 16), +text.slice(17, 19));
}

function decode(chunk: unknown): string {
  if (typeof chunk === "string") return chunk;
  const bytes = chunk as Uint8Array;
  let out = "";
  for (let i = 0; i < bytes.length; i += 512) {
    out += String.fromCharCode.apply(null, Array.prototype.slice.call(bytes, i, i + 512) as number[]);
  }
  return out;
}

const STATE = '"state":"';
const CHANGED = '"last_changed":"';

export async function loadHistory(cfg: Config, id: string, hours: number, columns: number): Promise<(number | null)[]> {
  const end = Date.now();
  const start = end - hours * 3600000;
  const query = `?filter_entity_id=${id}&end_time=${encodeURIComponent(new Date(end).toISOString())}&minimal_response&no_attributes`;
  const res = await fetch(`${cfg.url.replace(/\/+$/, "")}/api/history/period/${encodeURIComponent(new Date(start).toISOString())}${query}`, {
    headers: { Authorization: `Bearer ${cfg.token}` },
  });
  if (!res.ok) throw new HttpError(res.status);

  const sums: number[] = [];
  const counts: number[] = [];
  for (let i = 0; i < columns; i++) {
    sums.push(0);
    counts.push(0);
  }

  let buffer = "";
  const scan = () => {
    let pos = 0;
    for (;;) {
      const s = buffer.indexOf(STATE, pos);
      if (s < 0) {
        pos = Math.max(pos, buffer.length - STATE.length);
        break;
      }
      const se = buffer.indexOf('"', s + STATE.length);
      const c = se < 0 ? -1 : buffer.indexOf(CHANGED, se);
      const ce = c < 0 ? -1 : buffer.indexOf('"', c + CHANGED.length);
      if (ce < 0) {
        pos = s;
        break;
      }
      const value = parseFloat(buffer.slice(s + STATE.length, se));
      if (!isNaN(value)) {
        const time = parseTime(buffer.slice(c + CHANGED.length, ce));
        const column = Math.max(0, Math.min(columns - 1, Math.floor(((time - start) / (end - start)) * columns)));
        sums[column] += value;
        counts[column]++;
      }
      pos = ce + 1;
    }
    buffer = buffer.slice(pos);
  };

  if (res.body) {
    const reader = res.body.getReader();
    for (;;) {
      const { done, value } = await reader.read();
      if (done) {
        if (typeof value === "string") throw new Error(value);
        break;
      }
      buffer += decode(value);
      scan();
    }
  } else {
    buffer = await res.text();
    scan();
  }

  let previous: number | null = null;
  return sums.map((sum, i) => (counts[i] ? (previous = sum / counts[i]) : previous));
}
