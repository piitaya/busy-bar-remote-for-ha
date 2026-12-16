import { adjustAction, pressAction, type Action, type ServiceCall } from "./domain/actions";
import { initialValue, modesOf, needsConfirm, step } from "./domain/adjust";
import { isOpenable, type AdjustMode, type Entity } from "./domain/entity";
import { applyOrder, move } from "./domain/order";
import { HttpError } from "./ha/client";
import type { Loaded } from "./ha/entities";
import { t } from "./i18n";
import { Timers } from "./timers";
import { backAdjust, backList, backMove, backOptions, demoBadge } from "./ui/back";
import { adjustScreen, entityScreen, loadingScreen, messageScreen, moveScreen, optionScreen } from "./ui/front";
import { pulse, TITLE, type Element } from "./ui/parts";

export const REFRESH_MS = 3000;
export const RETRY_MS = 15000;
export const SETTLE_MS = 700;
export const APPLY_MS = 500;
export const NOTICE_MS = 1200;
export const IDLE_MS = 15000;
export const LOADING_MS = 600;
export const PULSE_MS = 600;
export const TURNING_MS = 1500;
export const BACK_LAG_MS = 250;
export const HOLD_MS = 5000;
const MAX_QUIET_FAILURES = 2;

export type Ha = {
  loadEntities(unless: string | null): Promise<Loaded>;
  callService(call: ServiceCall): Promise<void>;
};

export type OrderStore = {
  load(): string[];
  save(ids: string[]): void;
};

type AppOptions = {
  label: string;
  order: OrderStore;
  redraw: () => void;
  report: (err: unknown) => void;
  demo?: boolean;
};

export type App = {
  start(): void;
  render(): Element[];
  input(event: BusyInputEvent): "quit" | undefined;
  stop(): void;
};

type Status = { kind: "loading" } | { kind: "ready" } | { kind: "message"; text: string; alert: boolean };
type Adjust = { mode: AdjustMode; value: number; changed: boolean };
type Notice = { id: string; text: string };
type Held = { patch: Partial<Entity>; until: number };
type TimerName = "loading" | "refresh" | "apply" | "notice" | "idle" | "pulse" | "back";
type Screen = { front: Element[]; key: string; back: () => Element[] };

function pick(e: Entity, keys: string[]): Partial<Entity> {
  const out: Record<string, unknown> = {};
  for (const key of keys) out[key] = e[key as keyof Entity];
  return out as Partial<Entity>;
}

function describe(err: unknown): Status {
  if (err instanceof HttpError)
    return { kind: "message", text: err.status === 401 ? t.badToken : err.message, alert: true };
  return { kind: "message", text: t.offline, alert: true };
}

export function createApp(ha: Ha, { label, order, redraw, report, demo = false }: AppOptions): App {
  const timers = new Timers<TimerName>();
  let entities: Entity[] = [];
  let index = 0;
  let status: Status = { kind: "loading" };
  let adjust: Adjust | null = null;
  let notice: Notice | null = null;
  let turnedAt = 0;
  let stopped = false;
  let loading = false;
  let reloadQueued = false;
  let edits = 0;
  let pendingCalls = 0;
  let failures = 0;
  let saved = order.load();
  let moving: string[] | null = null;
  let acceptedKey: string | null = null;
  let pulses = 0;
  let pulsing = false;
  let back: { key: string; elements: Element[] } | null = null;
  const held = new Map<string, Held>();
  const badge = demoBadge();

  const current = (): Entity | undefined => entities[index];

  const update = () => {
    if (!stopped) redraw();
  };

  function render(): Element[] {
    const screen = renderScreen();
    const elements = [...screen.front, ...backOf(screen)];
    if (pulsing && status.kind === "ready") elements.push(pulse(pulses));
    if (demo) elements.push(badge);
    return elements;
  }

  function backOf({ key, back: build }: Screen): Element[] {
    if (back?.key === key && Date.now() - turnedAt < BACK_LAG_MS) {
      timers.set("back", BACK_LAG_MS, update);
      return back.elements;
    }
    back = { key, elements: build() };
    return back.elements;
  }

  function renderScreen(): Screen {
    const none = () => [];
    if (status.kind === "loading") return { front: loadingScreen(), key: "", back: none };
    if (status.kind === "message")
      return { front: messageScreen(TITLE, status.text, status.alert), key: "", back: none };
    const e = current();
    if (!e) return { front: messageScreen(`${t.label} ${label}`, t.noEntity), key: "", back: none };
    if (moving)
      return { front: moveScreen(e, index, entities.length), key: "move", back: () => backMove(entities, index) };
    if (adjust?.mode === "option") {
      const value = adjust.value;
      return { front: optionScreen(e, value), key: `option ${e.id}`, back: () => backOptions(e, value) };
    }
    if (adjust) {
      const { mode, value } = adjust;
      return {
        front: adjustScreen(e, mode, value),
        key: `adjust ${e.id} ${mode}`,
        back: () => backAdjust(e, modesOf(e), mode, value),
      };
    }
    const text = notice?.id === e.id ? notice.text : undefined;
    const help = demo ? t.demoListHelp : t.listHelp;
    return {
      front: entityScreen(e, index, entities.length, text),
      key: "list",
      back: () => backList(entities, index, help),
    };
  }

  function keepHeld(): boolean {
    const now = Date.now();
    let kept = false;
    held.forEach(({ patch, until }, id) => {
      const e = entities.find((it) => it.id === id);
      const keys = Object.keys(patch) as (keyof Entity)[];
      if (!e || now >= until || keys.every((key) => e[key] === patch[key])) {
        held.delete(id);
        return;
      }
      Object.assign(e, patch);
      kept = true;
    });
    return kept;
  }

  function accept(next: Entity[]): boolean {
    const id = current()?.id;
    entities = applyOrder(next, moving ? entities.map((e) => e.id) : saved);
    const kept = keepHeld();
    const found = entities.findIndex((e) => e.id === id);
    index = found >= 0 ? found : Math.min(index, Math.max(0, entities.length - 1));
    status = { kind: "ready" };
    syncAdjust(found >= 0);
    return kept;
  }

  async function refresh(): Promise<void> {
    timers.clear("refresh");
    const turning = TURNING_MS - (Date.now() - turnedAt);
    if (turning > 0 && entities.length) {
      timers.set("refresh", turning, () => void refresh());
      return;
    }
    if (loading) {
      reloadQueued = true;
      return;
    }
    loading = true;
    const startEdits = edits;
    let delay = REFRESH_MS;
    try {
      const { key, entities: next } = await ha.loadEntities(acceptedKey);
      failures = 0;
      if (!next) status = { kind: "ready" };
      else if (edits === startEdits && pendingCalls === 0) acceptedKey = accept(next) ? null : key;
      else reloadQueued = true;
    } catch (err) {
      report(err);
      failures++;
      if (failures >= MAX_QUIET_FAILURES || !entities.length || err instanceof HttpError) {
        status = describe(err);
        delay = RETRY_MS;
      }
    } finally {
      loading = false;
    }
    if (reloadQueued) {
      reloadQueued = false;
      delay = SETTLE_MS;
    }
    timers.set("refresh", delay, () => void refresh());
    update();
  }

  function syncAdjust(sameEntity: boolean): void {
    const e = current();
    if (!adjust) return;
    if (!sameEntity || !e || !modesOf(e).includes(adjust.mode)) {
      leaveAdjust();
      return;
    }
    if (!adjust.changed && !timers.has("apply")) adjust.value = initialValue(e, adjust.mode);
  }

  function refreshSoon(): void {
    timers.set("refresh", SETTLE_MS, () => void refresh());
  }

  function showNotice(e: Entity, text: string): void {
    notice = { id: e.id, text };
    update();
    timers.set("notice", NOTICE_MS, () => {
      notice = null;
      update();
    });
  }

  function run(e: Entity, action: Action, revert: boolean): Promise<void> {
    const before = revert && action.patch ? pick(e, Object.keys(action.patch)) : null;
    if (action.patch) {
      Object.assign(e, action.patch);
      if (!isOpenable(e))
        held.set(e.id, { patch: { ...held.get(e.id)?.patch, ...action.patch }, until: Date.now() + HOLD_MS });
      acceptedKey = null;
      edits++;
    }
    pendingCalls++;
    return ha
      .callService(action.call)
      .catch((err) => {
        report(err);
        held.delete(e.id);
        if (before) {
          Object.assign(e, before);
          if (adjust?.mode === "level") adjust.value = initialValue(e, "level");
        }
        showNotice(e, t.error);
      })
      .finally(() => {
        pendingCalls--;
        edits++;
        refreshSoon();
      });
  }

  function showPulse(): void {
    pulses++;
    pulsing = true;
    timers.set("pulse", PULSE_MS, () => {
      pulsing = false;
      update();
    });
  }

  function press(e: Entity): void {
    const action = pressAction(e);
    if (!action) return;
    showPulse();
    if (action.notice) {
      void run(e, action, false);
      showNotice(e, t[action.notice]);
      return;
    }
    timers.clear("apply");
    if (adjust) adjust.changed = false;
    void run(e, action, true);
    if (action.patch && adjust?.mode === "level") adjust.value = initialValue(e, "level");
    update();
  }

  function enterMode(e: Entity, mode: AdjustMode): void {
    adjust = { mode, value: initialValue(e, mode), changed: false };
    keepAwake();
    update();
  }

  function open(e: Entity): void {
    const [first] = modesOf(e);
    if (first) enterMode(e, first);
    else press(e);
  }

  function nextMode(e: Entity): void {
    if (!adjust) return;
    applyAdjust();
    const modes = modesOf(e);
    const next = modes[modes.indexOf(adjust.mode) + 1];
    if (next) enterMode(e, next);
    else stopAdjust();
  }

  function applyAdjust(): void {
    timers.clear("apply");
    const e = current();
    if (!e || !adjust?.changed) return;
    adjust.changed = false;
    void run(e, adjustAction(e, adjust.mode, adjust.value), false);
  }

  function leaveAdjust(): void {
    timers.clear("idle");
    adjust = null;
  }

  function stopAdjust(): void {
    if (adjust && !needsConfirm(adjust.mode)) applyAdjust();
    leaveAdjust();
    update();
  }

  function confirmAdjust(e: Entity): void {
    if (adjust?.value === e.value) adjust.changed = false;
    if (adjust?.changed) showPulse();
    applyAdjust();
    leaveAdjust();
    update();
  }

  function keepAwake(): void {
    timers.set("idle", IDLE_MS, () => (moving ? dropMove() : stopAdjust()));
  }

  function startMove(): void {
    moving = entities.map((e) => e.id);
    notice = null;
    keepAwake();
    update();
  }

  function dropMove(): void {
    if (!moving) return;
    timers.clear("idle");
    const ids = entities.map((e) => e.id);
    if (ids.join("\n") !== moving.join("\n")) {
      saved = ids;
      order.save(ids);
    }
    moving = null;
    update();
  }

  function cancelMove(): void {
    if (!moving) return;
    timers.clear("idle");
    const id = current()?.id;
    entities = applyOrder(entities, moving);
    index = Math.max(
      0,
      entities.findIndex((e) => e.id === id),
    );
    moving = null;
    update();
  }

  function turn(delta: number): void {
    if (status.kind !== "ready") return;
    turnedAt = Date.now();
    if (moving) {
      keepAwake();
      const to = move(entities, index, delta);
      if (to === index) return;
      index = to;
      update();
      return;
    }
    const e = current();
    if (adjust && e) {
      keepAwake();
      const next = step(e, adjust.mode, adjust.value, delta);
      if (next === adjust.value) return;
      adjust.value = next;
      adjust.changed = true;
      update();
      if (needsConfirm(adjust.mode)) return;
      timers.set("apply", APPLY_MS, applyAdjust);
      return;
    }
    if (!entities.length) return;
    index = (index + delta + entities.length) % entities.length;
    notice = null;
    update();
  }

  function input(event: BusyInputEvent): "quit" | undefined {
    if (event.key === "encoder") {
      turn(event.delta);
      return;
    }
    if (event.key === "ok" && event.action === "long") {
      if (status.kind === "ready" && !adjust && !moving && entities.length > 1) startMove();
      return;
    }
    if (event.action !== "short") return;
    if (moving) {
      if (event.key === "ok") dropMove();
      else if (event.key === "back") cancelMove();
      return;
    }
    const e = current();
    if (event.key === "back") {
      if (!adjust) return "quit";
      if (e && needsConfirm(adjust.mode)) confirmAdjust(e);
      else stopAdjust();
      return;
    }
    if (!e || status.kind !== "ready") return;
    if (adjust && needsConfirm(adjust.mode)) {
      confirmAdjust(e);
      return;
    }
    if (event.key === "ok") {
      if (adjust) nextMode(e);
      else open(e);
      return;
    }
    if (adjust) keepAwake();
    press(e);
  }

  function start(): void {
    if (stopped) return;
    timers.set("loading", LOADING_MS, () => {
      if (status.kind === "loading") update();
    });
    refresh().catch(report);
  }

  function stop(): void {
    stopped = true;
    timers.stop();
    adjust = null;
    moving = null;
  }

  return { start, render, input, stop };
}
