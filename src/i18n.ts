const en = {
  loading: "Loading...",
  noEntity: "No entity",
  error: "Error",
  started: "Started",
  badToken: "Bad token",
  offline: "Offline",
  setup: "HA Remote setup",
  addUrl: "Add HA URL",
  addToken: "Add a token",
  unavailable: "N/A",
  white: "White",
  level: "Brightness",
  color: "Hue",
  saturation: "Saturation",
  temp: "Temperature",
  position: "Position",
  volume: "Volume",
  target: "Target",
  speed: "Speed",
  value: "Value",
  pressed: "Pressed",
  periods: ["6h", "24h", "3d"],
  colors: ["Red", "Orange", "Yellow", "Lime", "Green", "Mint", "Cyan", "Azure", "Blue", "Violet", "Magenta", "Pink"],
  states: { heat_cool: "Heat/Cool", fan_only: "Fan" } as Record<string, string>,
  listHelp: ["Wheel: pick   OK: open", "Start: on/off   Back: quit"] as [string, string],
  adjustHelp: ["Wheel: value   OK: next", "Start: on/off   Back: list"] as [string, string],
  graphHelp: ["Wheel: period", "Back: list"] as [string, string],
};

type Strings = typeof en;

const fr: Strings = {
  loading: "Chargement...",
  noEntity: "Aucune entite",
  error: "Erreur",
  started: "Lance",
  badToken: "Token invalide",
  offline: "Hors ligne",
  setup: "Config HA Remote",
  addUrl: "Ajouter l'URL HA",
  addToken: "Ajouter un token",
  unavailable: "N/D",
  white: "Blanc",
  level: "Luminosite",
  color: "Teinte",
  saturation: "Saturation",
  temp: "Temperature",
  position: "Position",
  volume: "Volume",
  target: "Consigne",
  speed: "Vitesse",
  value: "Valeur",
  pressed: "Press",
  periods: ["6h", "24h", "3j"],
  colors: ["Rouge", "Orange", "Jaune", "Lime", "Vert", "Menthe", "Cyan", "Azur", "Bleu", "Violet", "Magenta", "Rose"],
  states: {
    open: "Ouvert",
    closed: "Ferme",
    opening: "Ouverture",
    closing: "Fermeture",
    playing: "Lecture",
    paused: "Pause",
    idle: "Inactif",
    standby: "Veille",
    buffering: "Chargement",
    heat: "Chauffe",
    cool: "Clim",
    heat_cool: "Chaud/Froid",
    dry: "Deshumid.",
    fan_only: "Ventil.",
  },
  listHelp: ["Molette: choisir   OK: ouvrir", "Start: on/off   Back: quitter"],
  adjustHelp: ["Molette: valeur   OK: suivant", "Start: on/off   Back: liste"],
  graphHelp: ["Molette: periode", "Back: liste"],
};

const TABLES: Record<string, Strings> = { en, fr };

export const t: Strings = { ...en };

export function setLanguage(code: string): void {
  Object.assign(t, TABLES[code.split("-")[0].toLowerCase()] ?? en);
}
