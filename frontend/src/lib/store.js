import { createContext, useContext, useEffect, useState, useCallback, createElement } from "react";
import { GAMES, GAME_IDS } from "@/lib/games";
import { currentPool, pullsFrom } from "@/lib/forecast";

const KEY = "gachadesk:v1";
export const uid = () => Math.random().toString(36).slice(2, 10);

function defaultGame(g) {
  return {
    resourceDefs: g.resources.map((r) => ({ ...r })),
    resources: Object.fromEntries(g.resources.map((r) => [r.key, 0])),
    pullCost: g.pullCost,
    bannerRules: g.banners.map((b) => ({ ...b })),
    pity: Object.fromEntries(g.banners.map((b) => [b.key, { count: 0, guaranteed: false }])),
    income: g.income.map((i) => ({ ...i })),
    resetTime: g.resetTime,
    energy: { ...g.energy, current: 0 },
    dailyTasks: g.dailies.map((d) => ({ ...d })),
    dailies: { cycle: null, done: {} },
    notified: null,
    banners: [],
    goals: [],
    plans: [],
    inventory: {},
    history: [],
    lastSync: null,
  };
}

export function defaultState() {
  return {
    version: 1,
    settings: { notifications: true, reminderMinutes: 60, theme: "dark", accentIntensity: 1, enabledGames: [...GAME_IDS] },
    games: Object.fromEntries(GAME_IDS.map((id) => [id, defaultGame(GAMES[id])])),
    reminders: [],
  };
}

function load() {
  try {
    const raw = localStorage.getItem(KEY);
    if (!raw) return defaultState();
    const s = JSON.parse(raw);
    const d = defaultState();
    for (const id of GAME_IDS) s.games[id] = { ...d.games[id], ...(s.games[id] || {}) };
    s.settings = { ...d.settings, ...s.settings };
    return s;
  } catch {
    return defaultState();
  }
}

export function snapshot(gs, game) {
  const pool = currentPool(gs, "char");
  return { at: new Date().toISOString(), currency: pool.currency, pulls: pullsFrom(pool, gs.pullCost), ...gs.resources };
}

const Ctx = createContext(null);

export function StoreProvider({ children }) {
  const [state, setState] = useState(load);
  useEffect(() => { localStorage.setItem(KEY, JSON.stringify(state)); }, [state]);
  const update = useCallback((fn) => setState((prev) => { const n = structuredClone(prev); fn(n); return n; }), []);
  const replace = useCallback((s) => setState(s), []);
  return createElement(Ctx.Provider, { value: { state, update, replace } }, children);
}

export const useStore = () => useContext(Ctx);

export function exportJSON(obj, filename) {
  const blob = new Blob([JSON.stringify(obj, null, 2)], { type: "application/json" });
  const a = document.createElement("a");
  a.href = URL.createObjectURL(blob);
  a.download = filename;
  a.click();
  URL.revokeObjectURL(a.href);
}

export function readJSONFile(file) {
  return new Promise((res, rej) => {
    const r = new FileReader();
    r.onload = () => { try { res(JSON.parse(r.result)); } catch (e) { rej(new Error("Fichier JSON invalide")); } };
    r.onerror = rej;
    r.readAsText(file);
  });
}

export function validateBackup(obj) {
  if (!obj || obj.version !== 1 || !obj.games) throw new Error("Sauvegarde non reconnue");
  return obj;
}
