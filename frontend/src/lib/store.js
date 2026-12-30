import { createContext, useContext, useEffect, useState, useCallback, createElement } from "react";
import { GAMES, GAME_IDS } from "@/lib/games";
import { toast } from "sonner";
import { cycleKey } from "@/lib/reset";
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
    bannerDb: null,
    owned: {},
    wishes: [],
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
    settings: { communityArt: true, artV: 1, favorites: [], notifications: true, reminderMinutes: 60, theme: "dark", accentIntensity: 1, enabledGames: [...GAME_IDS], gamesV: 2, gamesV2: 3 },
    games: Object.fromEntries(GAME_IDS.map((id) => [id, defaultGame(GAMES[id])])),
    reminders: [],
  };
}

function migrateGame(g, id) {
  if (id) {
    const def = GAMES[id].banners;
    for (const b of def) if (!g.bannerRules.some((r) => r.key === b.key)) g.bannerRules.push({ ...b });
    for (const r of g.bannerRules) if (!g.pity[r.key]) g.pity[r.key] = { count: 0, guaranteed: false };
    for (const p of Object.values(g.pity)) if (p.count4 == null) p.count4 = 0;
  }
  g.playtime = g.playtime || "";
  if (id && g.dailyDefaultsV !== 2) {
    for (const d of GAMES[id].dailies) {
      const t = g.dailyTasks.find((x) => x.id === d.id);
      if (t) { t.income = t.income ?? d.income; t.optional = t.optional ?? d.optional; } else if (d.optional) g.dailyTasks.push({ ...d });
    }
    g.dailyDefaultsV = 2;
  }
  g.banners = g.banners.map((b) => (Array.isArray(b.items) ? b : {
    ...b, status: b.status || "officiel", source: "manuel",
    items: b.featured ? [{ id: b.featured, name: b.featured, rarity: 5, kind: b.type === "weapon" || b.type === "lc" ? "weapon" : "char" }] : [],
  }));
  g.goals = g.goals.map((x) => ({ priority: "important", owned: false, kind: x.bannerKey === "char" ? "char" : "weapon", ...x }));
  return g;
}

function load() {
  try {
    const raw = localStorage.getItem(KEY);
    if (!raw) return defaultState();
    const s = JSON.parse(raw);
    const d = defaultState();
    for (const id of GAME_IDS) s.games[id] = migrateGame({ ...d.games[id], ...(s.games[id] || {}) }, id);
    const artOld = s.settings?.artV !== 1;
    const gamesOld = s.settings?.gamesV !== 2;
    s.settings = { ...d.settings, ...s.settings };
    s.settings.enabledGames = s.settings.enabledGames.filter((g) => GAME_IDS.includes(g));
    if (artOld) { s.settings.communityArt = true; s.settings.artV = 1; }
    if (gamesOld) { s.settings.enabledGames = [...new Set([...s.settings.enabledGames, "zzz", "wuwa"])]; s.settings.gamesV = 2; }
    if (s.settings.gamesV2 !== 3) { s.settings.enabledGames = [...new Set([...s.settings.enabledGames, "tlw"])]; s.settings.gamesV2 = 3; }
    s.settings.favorites = Array.isArray(s.settings.favorites) ? s.settings.favorites : [];
    return s;
  } catch {
    return defaultState();
  }
}

// optional tasks (subscriptions) only show when their income source is enabled
export const visibleTasks = (gs) => gs.dailyTasks.filter((t) => !t.optional || gs.income.find((i) => i.id === t.income)?.enabled);

export function dailyReward(gs, t) {
  const inc = gs.income.find((i) => i.id === t.income && i.enabled && i.period === "day");
  if (!inc || !(inc.amount > 0)) return null;
  const def = gs.resourceDefs.find((d) => d.kind === (inc.unit === "ticket" ? "ticket" : "currency"));
  return def ? { key: def.key, amount: inc.amount, label: def.label } : null;
}

export function toggleDaily(s, gameId, taskId, value) {
  const g = s.games[gameId];
  const key = cycleKey(g.resetTime);
  if (g.dailies.cycle !== key) g.dailies = { cycle: key, done: {} };
  const was = !!g.dailies.done[taskId];
  g.dailies.done[taskId] = value;
  if (was === !!value) return;
  const credited = (g.dailies.credited ||= {});
  const t = g.dailyTasks.find((x) => x.id === taskId);
  if (value) {
    const r = t && dailyReward(g, t);
    if (!r) return;
    g.resources[r.key] = (g.resources[r.key] || 0) + r.amount;
    credited[taskId] = { key: r.key, amount: r.amount };
    g.lastSync = { method: "missions du jour", at: new Date().toISOString() };
  } else if (credited[taskId]) {
    const c = credited[taskId];
    g.resources[c.key] = Math.max(0, (g.resources[c.key] || 0) - c.amount);
    delete credited[taskId];
  }
  recordHistory(g);
}

// one history point per day (the last value of the day wins)
export function recordHistory(g) {
  const snap = snapshot(g);
  const last = g.history[g.history.length - 1];
  if (last && new Date(last.at).toDateString() === new Date(snap.at).toDateString()) g.history[g.history.length - 1] = snap;
  else g.history.push(snap);
}

export function snapshot(gs, game) {
  const pool = currentPool(gs, "char");
  return { at: new Date().toISOString(), currency: pool.currency, pulls: pullsFrom(pool, gs.pullCost), ...gs.resources };
}

const Ctx = createContext(null);

export function StoreProvider({ children }) {
  const [state, setState] = useState(load);
  useEffect(() => {
    try { localStorage.setItem(KEY, JSON.stringify(state)); }
    catch (e) { toast.error("Échec de la sauvegarde locale", { description: "Stockage plein ou refusé : exportez vos données depuis Paramètres." }); }
  }, [state]);
  useEffect(() => {
    const onStorage = (e) => { if (e.key === KEY && e.newValue) setState(load()); };
    window.addEventListener("storage", onStorage);
    return () => window.removeEventListener("storage", onStorage);
  }, []);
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
    if (file.size > 20 * 1024 * 1024) return rej(new Error("Fichier trop volumineux (max 20 Mo)"));
    const r = new FileReader();
    r.onload = () => { try { res(JSON.parse(r.result)); } catch (e) { rej(new Error("Fichier JSON invalide")); } };
    r.onerror = rej;
    r.readAsText(file);
  });
}

export function validateBackup(obj) {
  if (!obj || obj.version !== 1 || typeof obj.games !== "object" || !obj.settings) throw new Error("Sauvegarde non reconnue");
  for (const id of GAME_IDS) {
    const g = obj.games[id];
    if (!g) throw new Error(`Sauvegarde incomplète : jeu « ${id} » manquant`);
    for (const k of ["resources", "pity", "inventory", "dailies"]) if (!g[k] || typeof g[k] !== "object") throw new Error(`Sauvegarde incomplète (${id}.${k})`);
    for (const k of ["resourceDefs", "bannerRules", "income", "dailyTasks", "banners", "goals", "plans", "history"]) if (!Array.isArray(g[k])) throw new Error(`Sauvegarde incomplète (${id}.${k})`);
  }
  if (!Array.isArray(obj.reminders) || !Array.isArray(obj.settings.enabledGames)) throw new Error("Sauvegarde incomplète (paramètres)");
  obj.settings.enabledGames = obj.settings.enabledGames.filter((g) => GAME_IDS.includes(g));
  for (const id of GAME_IDS) obj.games[id] = migrateGame({ ...defaultState().games[id], ...obj.games[id] }, id);
  return obj;
}
