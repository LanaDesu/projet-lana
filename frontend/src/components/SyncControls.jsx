import { useEffect, useState } from "react";
import { toast } from "sonner";
import { Link2, LogOut, RefreshCw } from "lucide-react";
import { GAMES } from "@/lib/games";
import { useStore } from "@/lib/store";
import { syncGame, syncError, isDesktop } from "@/lib/autoSync";
import { fetchBannerDb, applyDb, SOURCES } from "@/lib/bannerData";
import { hoyolabAvailable, hoyolabStatus, hoyolabLogin, hoyolabLogout, applyHoyolabRoles } from "@/lib/hoyolab";

export async function syncOne(id, state, update) {
  const tasks = [];
  if (SOURCES[id]) tasks.push(fetchBannerDb(id).then((db) => update((s) => applyDb(s.games[id], db))).catch(() => {}));
  const r = await syncGame(id, () => state, update).catch((e) => { syncError(update, id, e); throw e; });
  await Promise.all(tasks);
  return r;
}

// per-game sync button for dashboard cards
export function SyncButton({ id }) {
  const { state, update } = useStore();
  const [busy, setBusy] = useState(false);
  const a = state.games[id].autoSync;
  const run = async () => {
    setBusy(true);
    try { const r = await syncOne(id, state, update); toast.success(`${GAMES[id].name} synchronisé`, { description: `${r.added} nouveau(x) vœu(x) · pity à jour` }); }
    catch (e) { toast.error(`${GAMES[id].name} : synchronisation impossible`, { description: e.message }); }
    setBusy(false);
  };
  return (
    <button className="chip hover:opacity-80" onClick={run} disabled={busy} title={a ? `${a.ok ? "OK" : "Échec"} · ${new Date(a.at).toLocaleString("fr-FR")} · ${a.msg}` : "Jamais synchronisé"} data-testid={`dash-sync-${id}`}>
      <RefreshCw size={11} className={busy ? "animate-spin" : ""} /> {busy ? "Sync…" : a ? `${a.ok ? "Sync." : "Échec"} ${new Date(a.at).toLocaleDateString("fr-FR")}` : "Synchroniser"}
    </button>
  );
}

// dashboard header: sync everything + HoYoLAB account link
export function SyncBar() {
  const { state, update } = useStore();
  const [busy, setBusy] = useState(false);
  const [linked, setLinked] = useState(false);
  useEffect(() => { hoyolabStatus().then(setLinked).catch(() => {}); }, []);
  const all = async () => {
    setBusy(true);
    const res = await Promise.allSettled(state.settings.enabledGames.map((id) => syncOne(id, state, update)));
    if (linked) await applyHoyolabRoles(update).catch(() => {});
    const ok = res.filter((r) => r.status === "fulfilled").length;
    (ok === res.length ? toast.success : toast.error)(`${ok}/${res.length} jeu(x) synchronisé(s)`, { description: res.map((r, k) => r.status === "rejected" ? `${GAMES[state.settings.enabledGames[k]].short} : ${r.reason.message}` : null).filter(Boolean).join(" · ") || "Pity, bannières et données à jour" });
    setBusy(false);
  };
  const connect = async () => {
    try {
      if (!(await hoyolabLogin())) return toast("Connexion annulée");
      setLinked(true);
      const roles = await applyHoyolabRoles(update);
      toast.success("Compte HoYoLAB lié", { description: roles.map((r) => `${GAMES[r.game].short} ${r.nickname} · niv. ${r.level}`).join(" · ") || "Aucun compte Genshin/HSR trouvé" });
    } catch (e) { toast.error("HoYoLAB", { description: e.message }); }
  };
  const disconnect = async () => { await hoyolabLogout(); setLinked(false); update((s) => { s.settings.hoyolab = { linked: false }; }); toast("Compte HoYoLAB délié"); };
  return (
    <div className="flex items-center gap-2 flex-wrap" data-testid="sync-bar">
      <button className="btn btn-primary" onClick={all} disabled={busy} data-testid="sync-all-btn"><RefreshCw size={15} className={busy ? "animate-spin" : ""} /> {busy ? "Synchronisation…" : "Tout synchroniser"}</button>
      {hoyolabAvailable() ? (linked
        ? <button className="btn" onClick={disconnect} data-testid="hoyolab-logout-btn"><LogOut size={15} /> HoYoLAB lié · Déconnecter</button>
        : <button className="btn" onClick={connect} data-testid="hoyolab-login-btn"><Link2 size={15} /> Se connecter à HoYoLAB</button>)
        : <span className="chip" title="La connexion HoYoLAB et la lecture automatique des liens fonctionnent dans l'application Windows" data-testid="hoyolab-desktop-only">Connexion HoYoLAB : application Windows</span>}
      {!isDesktop() && <span className="text-[11px] muted">Navigateur : la synchro utilise le dernier lien collé.</span>}
    </div>
  );
}
