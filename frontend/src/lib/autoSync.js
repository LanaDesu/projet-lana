import { useEffect, useRef } from "react";
import { toast } from "sonner";
import { GAMES } from "@/lib/games";
import { useStore } from "@/lib/store";
import { mergeWishes, wishStats } from "@/lib/importers";
import { fetchOfficialHistory } from "@/lib/officialApi";
import { setOwned } from "@/lib/goalOps";
import { allBanners, fetchBannerDb, applyDb, SOURCES, SCHEMA } from "@/lib/bannerData";
import { loadHsrPack } from "@/lib/hsrPack";
import { fetchProfile, canFetchProfile } from "@/lib/profile";
import { applyHoyolabRoles } from "@/lib/hoyolab";

export const isDesktop = () => !!window.gachadesk?.findHistoryUrl;
const today = () => new Date().toDateString();

// merges new wishes (never deletes history) and updates pity/guarantee for the banner types present
export function applyWishes(s, gameId, parsed, method) {
  const g = s.games[gameId];
  if (gameId === "p5x") for (const w of g.wishes || []) if (!w.id.includes(":")) w.id = `${w.id}:${w.name}`;
  const { wishes, added } = mergeWishes(g.wishes || [], parsed);
  const std = gameId === "p5x" ? (allBanners(g).find((b) => b.permanent)?.items || []).map((i) => i.name) : undefined;
  const stats = wishStats(wishes, gameId, std);
  const types = new Set(parsed.map((w) => w.type));
  g.wishes = wishes;
  for (const [k, v] of Object.entries(stats)) {
    if (!g.pity[k] || !types.has(k)) continue;
    // P5X segment pity only if the file holds the newest known wish of that type (older exports never roll back)
    const latest = wishes.filter((w) => w.type === k).pop();
    const count = parsed.pity?.[k] != null && parsed.some((w) => w.id === latest?.id) ? parsed.pity[k] : v.pity;
    g.pity[k] = { ...g.pity[k], count, count4: v.pity4, guaranteed: k === "char" ? v.guaranteed : g.pity[k].guaranteed };
  }
  for (const n of new Set(wishes.filter((w) => w.rank >= 4).map((w) => w.name))) setOwned(s, gameId, n, true);
  g.lastSync = { method, at: new Date().toISOString() };
  if (parsed.account) g.account = { ...(g.account || {}), ...parsed.account };
  return { added, total: wishes.length };
}

// finds the history link (desktop: game cache/logs; else last saved link), downloads and applies it
export async function syncGame(gameId, getState, update, link, onProgress) {
  let url = link?.trim();
  let method = "lien collé";
  if (!url && isDesktop()) { url = await window.gachadesk.findHistoryUrl(gameId); method = "synchronisation automatique"; }
  if (!url) { url = getState().games[gameId].historyLink; method = "dernier lien enregistré"; }
  if (!url) {
    const e = new Error(gameId === "p5x" && isDesktop()
      ? "Lien P5X introuvable : P5X n'écrit le lien dans son journal que si son serveur d'historique est injoignable. Lancez P5X_Gacha_Link (github.com/iantCode/P5X_Gacha_Link, méthode lufel.net), ouvrez l'historique d'invocation dans le jeu, puis relancez la synchronisation ou collez le lien."
      : isDesktop() ? "Lien introuvable : ouvrez l'historique des vœux dans le jeu, puis relancez." : "Lien d'historique à coller une première fois (ensuite la synchro le réutilise).");
    e.needsLink = true;
    throw e;
  }
  const parsed = await fetchOfficialHistory(gameId, url, onProgress);
  const known = getState().games[gameId];
  if (parsed.account?.uid && known.account?.uid && parsed.account.uid !== known.account.uid && known.wishes?.length)
    throw new Error(`Ce lien appartient à l'UID ${parsed.account.uid}, différent du compte suivi (${known.account.uid}). Changez d'abord l'UID (crayon à côté du pseudo) pour repartir sur ce compte.`);
  let res = { added: 0, total: getState().games[gameId].wishes?.length || 0 };
  update((s) => {
    const cur = s.games[gameId].account?.uid;
    if (cur !== known.account?.uid) return; // account switched meanwhile: drop this result
    if (parsed.length) res = applyWishes(s, gameId, parsed, method);
    else s.games[gameId].lastSync = { method: `${method} (historique vide)`, at: new Date().toISOString() };
    s.games[gameId].historyLink = url;
    s.games[gameId].autoSync = { at: new Date().toISOString(), ok: true, msg: parsed.length ? `${res.added} nouveau(x) vœu(x)` : "aucun vœu dans l'historique (90 derniers jours / 6 mois selon le jeu)" };
  });
  await refreshProfile(gameId, getState, update, parsed.account?.uid).catch(() => {});
  return res;
}

// nickname + level from the public profile (Enka.Network) once the UID is known
export async function refreshProfile(gameId, getState, update, uidHint) {
  const uid = uidHint || getState().games[gameId].account?.uid;
  if (!canFetchProfile(gameId) || !uid) return null;
  const p = await fetchProfile(gameId, uid);
  // apply only if the account still has this UID (no stale overwrite)
  update((s) => { const a = s.games[gameId].account || {}; if (!a.uid || a.uid === p.uid) s.games[gameId].account = { ...a, ...p }; });
  return p;
}

export function syncError(update, gameId, e) {
  update((s) => { s.games[gameId].autoSync = { at: new Date().toISOString(), ok: false, msg: e.message, needsLink: !!e.needsLink }; });
}

// daily: banner/character data refresh + pity sync at launch, every day, and when a game closes (desktop)
export function useAutoSync() {
  const { state, update } = useStore();
  const ref = useRef(state);
  ref.current = state;
  useEffect(() => {
    const busy = new Set(), again = new Set();
    const sync = (id, notifyUser) => {
      if (busy.has(id)) { if (notifyUser) again.add(id); return; }
      busy.add(id);
      syncGame(id, () => ref.current, update)
        .then((r) => notifyUser && toast.success(`${GAMES[id].name} : pity synchronisée`, { description: `${r.added} nouveau(x) vœu(x) · ${r.total} au total` }))
        .catch((e) => { syncError(update, id, e); if (notifyUser) toast.error(`${GAMES[id].name} : synchronisation impossible`, { description: e.message }); })
        .finally(() => { busy.delete(id); if (again.delete(id)) sync(id, true); });
    };
    const daily = () => {
      const s = ref.current;
      for (const id of Object.keys(SOURCES)) {
        const db = s.games[id].bannerDb;
        if (db && db.source === SOURCES[id].label && db.schema === SCHEMA[id] && new Date(db.updatedAt).toDateString() === today()) continue;
        fetchBannerDb(id).then((next) => update((d) => { applyDb(d.games[id], next); delete d.games[id].bannerError; }))
          .catch((e) => update((d) => { d.games[id].bannerError = { at: new Date().toISOString(), msg: e.message }; }));
      }
      if (s.settings.lastDataRefresh !== today()) { loadHsrPack(true).catch(() => {}); update((d) => { d.settings.lastDataRefresh = today(); }); }
      if (s.settings.autoSync === false) return;
      if (s.settings.hoyolab?.linked && new Date(s.settings.hoyolab.at || 0).toDateString() !== today()) applyHoyolabRoles(update).catch(() => {});
      for (const id of s.settings.enabledGames) {
        const acc = s.games[id].account;
        if (acc?.uid && canFetchProfile(id) && (!acc.at || new Date(acc.at).toDateString() !== today())) refreshProfile(id, () => ref.current, update).catch(() => {});
      }
      for (const id of s.settings.enabledGames) {
        if (GAMES[id].noHistory) continue;
        const a = s.games[id].autoSync;
        if (!isDesktop() && !s.games[id].historyLink) continue;
        if (!a || !a.ok || new Date(a.at).toDateString() !== today()) sync(id, false);
      }
    };
    const t0 = setTimeout(daily, 3000);
    const t = setInterval(daily, 3600000);
    const off = window.gachadesk?.onGameClosed?.((id) => { if (ref.current.settings.autoSync !== false && GAMES[id]) setTimeout(() => { if (ref.current.settings.autoSync !== false) sync(id, true); }, 5000); });
    return () => { clearTimeout(t0); clearInterval(t); off?.(); };
  }, [update]);
}
