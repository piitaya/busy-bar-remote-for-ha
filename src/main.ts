import { device } from "@shared/device";
import { loadValues } from "@shared/settings";
import manifest from "./appmeta/manifest.json";
import { callService, HttpError, loadEntities, loadLanguage, type Config, type Entity } from "./ha";
import { loadHistory } from "./history";
import { setLanguage, t } from "./i18n";
import { adjustScreen, backAdjust, backGraph, backList, entityScreen, graphScreen, messageScreen, type AdjustMode, type Elements, type GraphView } from "./ui";

const APP = manifest.id;

const REFRESH_MS = 3000;
const RETRY_MS = 15000;
const SETTLE_MS = 700;
const APPLY_MS = 400;
const LIVE_MS = 300;
const NOTICE_MS = 1200;
const IDLE_MS = 15000;
const LOADING_MS = 600;
const LEVEL_STEP = 5;
const HUE_STEP = 15;
const SATURATION_STEP = 5;
const KELVIN_STEP = 100;
const PERIOD_HOURS = [6, 24, 72];
const GRAPH_COLUMNS = 144;

const TOGGLE = ["light", "switch", "fan", "input_boolean", "cover"];

type Status = { kind: "loading" } | { kind: "ready" } | { kind: "message"; title: string; text: string; alert: boolean };
type Adjust = { mode: AdjustMode; value: number; changed: boolean };

let cfg: Config = { url: "", token: "", label: "" };
let entities: Entity[] = [];
let index = 0;
let status: Status = { kind: "loading" };
let adjust: Adjust | null = null;
let graph: GraphView | null = null;
let notice: { id: string; text: string } | null = null;
let lastTurn = 0;

let refreshTimer: ReturnType<typeof setTimeout> | undefined;
let applyTimer: ReturnType<typeof setTimeout> | undefined;
let liveTimer: ReturnType<typeof setTimeout> | undefined;
let noticeTimer: ReturnType<typeof setTimeout> | undefined;
let idleTimer: ReturnType<typeof setTimeout> | undefined;
let graphTimer: ReturnType<typeof setTimeout> | undefined;
let stopped = false;

const report = (err: unknown) => console.error(`${APP}: ${String((err as Error)?.message ?? err)}`);

const current = (): Entity | undefined => entities[index];

function cancel(timer: ReturnType<typeof setTimeout> | undefined): undefined {
  if (timer !== undefined) clearTimeout(timer);
  return undefined;
}

function screen(): Elements {
  if (status.kind === "loading") return messageScreen("Home Assistant", t.loading);
  if (status.kind === "message") return messageScreen(status.title, status.text, status.alert);
  const e = current();
  if (!e) return messageScreen("Home Assistant", t.noEntity);
  if (graph) return [...graphScreen(e, graph), ...backGraph(e, graph)];
  if (adjust) {
    return [...adjustScreen(e, adjust.mode, adjust.value), ...backAdjust(e, modesOf(e), adjust.mode, adjust.value)];
  }
  return [...entityScreen(e, notice?.id === e.id ? notice.text : undefined), ...backList(entities, index)];
}

let drawing = false;
let dirty = false;
let shown = new Map<string, string>();

function redraw(): void {
  dirty = true;
  if (!drawing) void flush();
}

async function flush(): Promise<void> {
  drawing = true;
  while (dirty && !stopped) {
    dirty = false;
    const elements = screen();
    const next = new Map(elements.map((el) => [el.id, el.type]));
    const stale = [...shown].filter(([id, type]) => next.get(id) !== type).map(([id]) => id);
    shown = next;
    try {
      if (stale.length) await device.DisplayClear({ application_name: APP, element_ids: stale }).catch(() => undefined);
      await device.DisplayDraw({ application_name: APP, priority: 50, elements });
    } catch (err) {
      report(err);
    }
  }
  drawing = false;
}

function describe(err: unknown): Status {
  if (err instanceof HttpError && err.status === 401) return { kind: "message", title: "Home Assistant", text: t.badToken, alert: true };
  if (err instanceof HttpError) return { kind: "message", title: "Home Assistant", text: err.message, alert: true };
  return { kind: "message", title: "Home Assistant", text: t.offline, alert: true };
}

async function refresh(): Promise<void> {
  refreshTimer = cancel(refreshTimer);
  const id = current()?.id;
  let delay = REFRESH_MS;
  try {
    entities = await loadEntities(cfg);
    const found = entities.findIndex((e) => e.id === id);
    index = found >= 0 ? found : Math.min(index, Math.max(0, entities.length - 1));
    status = entities.length
      ? { kind: "ready" }
      : { kind: "message", title: `Label ${cfg.label}`, text: t.noEntity, alert: false };
    syncAdjust(found >= 0);
  } catch (err) {
    report(err);
    status = describe(err);
    delay = RETRY_MS;
  }
  redraw();
  if (stopped) return;
  refreshTimer = setTimeout(() => {
    refreshTimer = undefined;
    void refresh();
  }, delay);
}

function syncAdjust(sameEntity: boolean): void {
  const e = current();
  if (graph && !sameEntity) closeGraph();
  if (!adjust) return;
  if (!sameEntity || !e || !modesOf(e).includes(adjust.mode)) {
    leaveAdjust();
    return;
  }
  if (!adjust.changed && applyTimer === undefined && liveTimer === undefined) adjust.value = initialValue(e, adjust.mode);
}

function refreshSoon(): void {
  refreshTimer = cancel(refreshTimer);
  refreshTimer = setTimeout(() => {
    refreshTimer = undefined;
    void refresh();
  }, SETTLE_MS);
}

function showNotice(e: Entity, text: string): void {
  noticeTimer = cancel(noticeTimer);
  notice = { id: e.id, text };
  redraw();
  noticeTimer = setTimeout(() => {
    noticeTimer = undefined;
    notice = null;
    redraw();
  }, NOTICE_MS);
}

function run(e: Entity, domain: string, service: string, data: Record<string, unknown>, undo?: () => void): void {
  callService(cfg, domain, service, { entity_id: e.id, ...data })
    .catch((err) => {
      report(err);
      undo?.();
      showNotice(e, t.error);
    })
    .finally(refreshSoon);
}

function press(e: Entity): void {
  if (e.domain === "button" || e.domain === "input_button") {
    run(e, e.domain, "press", {});
    showNotice(e, t.pressed);
    return;
  }
  if (e.domain === "scene" || e.domain === "script") {
    run(e, e.domain, "turn_on", {});
    showNotice(e, t.started);
    return;
  }
  applyTimer = cancel(applyTimer);
  if (adjust) adjust.changed = false;
  if (e.domain === "cover" || e.domain === "climate") {
    run(e, e.domain, "toggle", {});
    return;
  }
  if (e.domain === "media_player") {
    if (e.state === "off" || e.state === "standby") {
      run(e, "media_player", "turn_on", {});
      return;
    }
    const before = e.state;
    e.state = e.state === "playing" ? "paused" : "playing";
    redraw();
    run(e, "media_player", "media_play_pause", {}, () => {
      e.state = before;
    });
    return;
  }
  if (!TOGGLE.includes(e.domain)) return;
  const before = { state: e.state, level: e.level };
  const on = e.state !== "on";
  e.state = on ? "on" : "off";
  if (adjust?.mode === "level") adjust.value = on ? (e.level ?? 100) : 0;
  redraw();
  run(e, e.domain, "toggle", {}, () => {
    Object.assign(e, before);
    if (adjust?.mode === "level") adjust.value = e.state === "on" ? (e.level ?? 100) : 0;
  });
}

function modesOf(e: Entity): AdjustMode[] {
  if (e.domain === "light") {
    const modes: AdjustMode[] = [];
    if (e.supportsLevel) modes.push("level");
    if (e.supportsColor) modes.push("color", "saturation");
    if (e.supportsTemp) modes.push("temp");
    return modes;
  }
  if (e.supportsLevel) return ["level"];
  if (e.supportsValue) return ["value"];
  return [];
}

function initialValue(e: Entity, mode: AdjustMode): number {
  if (mode === "color") return e.hue ?? 0;
  if (mode === "saturation") return e.saturation ?? 100;
  if (mode === "temp") return e.kelvin ?? Math.round((e.minKelvin + e.maxKelvin) / 2 / KELVIN_STEP) * KELVIN_STEP;
  if (mode === "value") return e.value ?? e.min;
  if ((e.domain === "light" || e.domain === "fan") && e.state !== "on") return 0;
  return e.level ?? (e.state === "on" ? 100 : 0);
}

function enterMode(e: Entity, mode: AdjustMode): void {
  adjust = { mode, value: initialValue(e, mode), changed: false };
  keepAwake();
  redraw();
}

function open(e: Entity): void {
  const modes = modesOf(e);
  if (modes.length) enterMode(e, modes[0]);
  else if (e.domain === "sensor" && e.value !== null) openGraph();
  else press(e);
}

function openGraph(): void {
  graph = { period: 1, points: null, failed: false };
  loadGraph();
}

function loadGraph(): void {
  const view = graph;
  const e = current();
  if (!view || !e) return;
  const period = view.period;
  view.points = null;
  view.failed = false;
  redraw();
  graphTimer = cancel(graphTimer);
  graphTimer = setTimeout(() => {
    graphTimer = undefined;
    loadHistory(cfg, e.id, PERIOD_HOURS[period], GRAPH_COLUMNS)
      .then(
        (points) => {
          if (graph === view && view.period === period) view.points = points;
        },
        (err) => {
          report(err);
          if (graph === view && view.period === period) view.failed = true;
        },
      )
      .finally(redraw);
  }, APPLY_MS);
}

function closeGraph(): void {
  graphTimer = cancel(graphTimer);
  graph = null;
}

function nextMode(e: Entity): void {
  if (!adjust) return;
  applyAdjust();
  const modes = modesOf(e);
  enterMode(e, modes[(modes.indexOf(adjust.mode) + 1) % modes.length]);
}

function applyAdjust(): void {
  applyTimer = cancel(applyTimer);
  const e = current();
  if (!e || !adjust || !adjust.changed) return;
  adjust.changed = false;
  const value = adjust.value;
  if (adjust.mode === "color") {
    const saturation = e.saturation !== null && e.saturation >= 10 ? e.saturation : 100;
    Object.assign(e, { state: "on", colorMode: "color", hue: value, saturation });
    run(e, "light", "turn_on", { hs_color: [value, saturation] });
  } else if (adjust.mode === "saturation") {
    const hue = e.hue ?? 0;
    Object.assign(e, { state: "on", colorMode: "color", hue, saturation: value });
    run(e, "light", "turn_on", { hs_color: [hue, value] });
  } else if (adjust.mode === "temp") {
    Object.assign(e, { state: "on", colorMode: "temp", kelvin: value });
    run(e, "light", "turn_on", { color_temp_kelvin: value });
  } else if (adjust.mode === "value") {
    e.value = value;
    if (e.domain === "climate") run(e, "climate", "set_temperature", { temperature: value });
    else run(e, e.domain, "set_value", { value });
  } else if (e.domain === "cover") {
    e.level = value;
    run(e, "cover", "set_cover_position", { position: value });
  } else if (e.domain === "media_player") {
    e.level = value;
    run(e, "media_player", "volume_set", { volume_level: value / 100 });
  } else if (e.domain === "fan") {
    Object.assign(e, { state: "on", level: value });
    run(e, "fan", "set_percentage", { percentage: value });
  } else {
    Object.assign(e, { state: "on", level: value });
    run(e, "light", "turn_on", { brightness_pct: value });
  }
}

function leaveAdjust(): void {
  idleTimer = cancel(idleTimer);
  liveTimer = cancel(liveTimer);
  adjust = null;
}

function stopAdjust(): void {
  applyAdjust();
  leaveAdjust();
  redraw();
}

function keepAwake(): void {
  idleTimer = cancel(idleTimer);
  idleTimer = setTimeout(() => {
    idleTimer = undefined;
    stopAdjust();
  }, IDLE_MS);
}

function isLive(e: Entity, mode: AdjustMode): boolean {
  return e.domain === "light" || (e.domain === "media_player" && mode === "level");
}

function sendLive(): void {
  applyAdjust();
  liveTimer = setTimeout(() => {
    liveTimer = undefined;
    if (adjust?.changed) sendLive();
  }, LIVE_MS);
}

function speed(): number {
  const now = Date.now();
  const gap = now - lastTurn;
  lastTurn = now;
  return gap < 40 ? 4 : gap < 90 ? 2 : 1;
}

function step(e: Entity, mode: AdjustMode, value: number, delta: number): number {
  if (mode === "color") return (((value + delta * HUE_STEP) % 360) + 360) % 360;
  if (mode === "saturation") return Math.max(0, Math.min(100, value + delta * SATURATION_STEP));
  if (mode === "temp") return Math.max(e.minKelvin, Math.min(e.maxKelvin, value + delta * KELVIN_STEP));
  if (mode === "value") {
    const next = Math.round((value + delta * e.step) / e.step) * e.step;
    return Math.max(e.min, Math.min(e.max, Number(next.toFixed(2))));
  }
  const size = e.domain === "fan" && e.step >= LEVEL_STEP ? e.step : LEVEL_STEP;
  const min = e.domain === "light" ? 1 : e.domain === "fan" ? Math.round(size) : 0;
  if (value === 0 && min > 0 && delta < 0) return 0;
  const from = delta > 0 ? Math.floor(value / size + 0.05) : Math.ceil(value / size - 0.05);
  return Math.max(min, Math.min(100, Math.round((from + delta) * size)));
}

function turn(delta: number): void {
  const e = current();
  if (graph) {
    const period = Math.max(0, Math.min(PERIOD_HOURS.length - 1, graph.period + delta));
    if (period === graph.period) return;
    graph.period = period;
    loadGraph();
    return;
  }
  if (adjust && e) {
    keepAwake();
    const next = step(e, adjust.mode, adjust.value, delta * speed());
    if (next === adjust.value) return;
    adjust.value = next;
    adjust.changed = true;
    redraw();
    applyTimer = cancel(applyTimer);
    if (isLive(e, adjust.mode)) {
      if (liveTimer === undefined) sendLive();
      return;
    }
    applyTimer = setTimeout(() => {
      applyTimer = undefined;
      applyAdjust();
    }, APPLY_MS);
    return;
  }
  if (!entities.length) return;
  index = (index + delta + entities.length) % entities.length;
  notice = null;
  redraw();
}

async function main(): Promise<void> {
  const values = (await loadValues()) ?? {};
  cfg = {
    url: String(values.url ?? "").trim(),
    token: String(values.token ?? "").trim(),
    label: String(values.label ?? "").trim() || "busy_bar",
  };

  if (!cfg.url || !cfg.token) {
    status = { kind: "message", title: t.setup, text: cfg.url ? t.addToken : t.addUrl, alert: false };
    redraw();
  } else {
    setTimeout(() => {
      if (status.kind === "loading") redraw();
    }, LOADING_MS);
    void loadLanguage(cfg)
      .then(setLanguage, report)
      .finally(() => void refresh());
  }

  const quit = () => {
    stopped = true;
    refreshTimer = cancel(refreshTimer);
    applyTimer = cancel(applyTimer);
    noticeTimer = cancel(noticeTimer);
    leaveAdjust();
    closeGraph();
    setTimeout(unbind, 0);
  };

  const unbind = listen("input", (event) => {
    if (event.key === "encoder") {
      turn(event.delta);
      return;
    }
    if (event.action !== "short") return;
    const e = current();
    const ready = e !== undefined && status.kind === "ready";
    if (event.key === "back") {
      if (adjust) stopAdjust();
      else if (graph) {
        closeGraph();
        redraw();
      } else quit();
    } else if (!ready || graph) {
      return;
    } else if (event.key === "ok") {
      if (adjust) nextMode(e);
      else open(e);
    } else if (event.key === "start") {
      if (adjust) keepAwake();
      press(e);
    }
  });
}

void main().catch(report);
