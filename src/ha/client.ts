import type { ServiceCall } from "../domain/actions";

export type Config = { url: string; token: string; label: string; language: string };

const DEFAULT_LABEL = "busy_bar";
export const AUTO_LANGUAGE = "auto";

export function readConfig(values: Record<string, unknown>): Config {
  const read = (key: string) => String(values[key] ?? "").trim();
  return {
    url: read("url").replace(/\/+$/, ""),
    token: read("token"),
    label: read("label") || DEFAULT_LABEL,
    language: read("language") || AUTO_LANGUAGE,
  };
}

export class HttpError extends Error {
  readonly status: number;

  constructor(status: number) {
    super(`HTTP ${status}`);
    this.status = status;
  }
}

export async function request(cfg: Config, path: string, body?: unknown): Promise<Response> {
  const auth = { Authorization: `Bearer ${cfg.token}` };
  const init: RequestInit =
    body === undefined
      ? { headers: auth }
      : { method: "POST", headers: { ...auth, "Content-Type": "application/json" }, body: JSON.stringify(body) };
  const res = await fetch(cfg.url + path, init);
  if (!res.ok) throw new HttpError(res.status);
  return res;
}

export async function callService(cfg: Config, call: ServiceCall): Promise<void> {
  await request(cfg, `/api/services/${call.domain}/${call.service}`, call.data);
}

const LANGUAGE_KEY = '"language":"';

export function readLanguage(text: string): string {
  const start = text.indexOf(LANGUAGE_KEY);
  if (start < 0) return "en";
  const from = start + LANGUAGE_KEY.length;
  const end = text.indexOf('"', from);
  return end < 0 ? "en" : text.slice(from, end);
}

export async function loadLanguage(cfg: Config): Promise<string> {
  const res = await request(cfg, "/api/config");
  return readLanguage(await res.text());
}
