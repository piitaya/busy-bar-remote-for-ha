import { device } from "@shared/device";
import { loadValues } from "@shared/settings";
import { createApp, type App, type Ha, type OrderStore } from "./app";
import manifest from "./appmeta/manifest.json";
import { createDemo } from "./demo";
import { readOrder } from "./domain/order";
import { AUTO_LANGUAGE, callService, loadLanguage, readConfig, type Config } from "./ha/client";
import { loadEntities } from "./ha/entities";
import { setLanguage } from "./i18n";
import { backSetup } from "./ui/back";
import { createDisplay } from "./ui/display";
import { setupScreen } from "./ui/front";

const APP = manifest.id;
const ORDER_KEY = "order";

const report = (err: unknown) => console.error(`${APP}: ${String((err as Error)?.message ?? err)}`);

function savedOrder(): OrderStore {
  return {
    load: () => readOrder(localStorage.getItem(ORDER_KEY)),
    save: (ids) => localStorage.setItem(ORDER_KEY, JSON.stringify(ids)),
  };
}

function memoryOrder(): OrderStore {
  let ids: string[] = [];
  return {
    load: () => ids,
    save: (next) => {
      ids = next;
    },
  };
}

function showRemote(cfg: Config): void {
  const ha: Ha = {
    loadEntities: (unless) => loadEntities(cfg, unless),
    callService: (call) => callService(cfg, call),
  };
  const app = createApp(ha, { label: cfg.label, order: savedOrder(), redraw: () => display.update(), report });
  const display = createDisplay(device, APP, app.render, report);
  const unbind = listen("input", (event) => {
    if (app.input(event) !== "quit") return;
    app.stop();
    display.stop();
    setTimeout(unbind, 0);
  });
  const language = cfg.language === AUTO_LANGUAGE ? loadLanguage(cfg).then(setLanguage, report) : Promise.resolve();
  void language.finally(() => app.start());
}

function showSetup(): void {
  let demo: App | null = null;
  const setup = () => [...setupScreen(), ...backSetup()];
  const display = createDisplay(device, APP, () => (demo ? demo.render() : setup()), report);
  const order = memoryOrder();

  function quit(): void {
    display.stop();
    setTimeout(unbind, 0);
  }

  const unbind = listen("input", (event) => {
    if (demo) {
      if (demo.input(event) !== "quit") return;
      demo.stop();
      demo = null;
      display.update();
      return;
    }
    if (event.action !== "short") return;
    if (event.key === "back") quit();
    else {
      demo = createApp(createDemo(), { label: "", order, redraw: () => display.update(), report, demo: true });
      demo.start();
    }
  });
  display.update();
}

async function main(): Promise<void> {
  const cfg = readConfig((await loadValues()) ?? {});
  if (cfg.language !== AUTO_LANGUAGE) setLanguage(cfg.language);
  if (cfg.url && cfg.token) showRemote(cfg);
  else showSetup();
}

main().catch(report);
