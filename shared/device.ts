import type { BusyBar } from "@busy-app/busy-lib";

const API = `http://${__BUSY_ADDR__}/api`;

async function send(method: string, path: string, body?: unknown): Promise<unknown> {
  const res = await fetch(`${API}${path}`, {
    method,
    headers: { "Content-Type": "application/json" },
    body: body === undefined ? undefined : JSON.stringify(body),
  });
  const text = await res.text();
  if (!res.ok) throw new Error(`${method} /api${path}: HTTP ${res.status} ${text}`);
  return text ? JSON.parse(text) : null;
}

type Params<K extends keyof BusyBar> = BusyBar[K] extends (params: infer P, ...rest: never[]) => unknown ? P : never;

export const device = {
  DisplayDraw: (params: Params<"DisplayDraw">) => send("POST", "/display/draw", params),
  DisplayClear: (params: NonNullable<Params<"DisplayClear">>) => send("DELETE", "/display/draw", params),
  AppsSettingsGet: ({ app_id }: Params<"AppsSettingsGet">) =>
    send("GET", `/apps/settings?app_id=${encodeURIComponent(app_id)}`),
};
