import { useEffect, useState } from "react";
import { toast } from "sonner";
import { Link2, LogOut, RefreshCw } from "lucide-react";
import { GAMES } from "@/lib/games";
import { useStore } from "@/lib/store";
import { syncGame, syncError, isDesktop } from "@/lib/autoSync";
import { fetchBannerDb, applyDb, SOURCES } from "@/lib/bannerData";
import { Dialog, DialogContent, DialogHeader, DialogTitle } from "@/components/ui/dialog";
import { AutoSync } from "@/pages/game/ResourcesTab";
import { hoyolabAvailable, hoyolabStatus, hoyolabLogin, hoyolabLogout, applyHoyolabRoles } from "@/lib/hoyolab";

// banners refresh (result reported separately) + pity sync
export async function syncOne(id, state, update) {
  const banners = SOURCES[id] ? fetchBannerDb(id).then((db) => { update((s) => { applyDb(s.games[id], db); delete s.games[id].bannerError; }); return true; })
    .catch((e) => { update((s) => { s.games[id].bannerError = { at: new Date().toISOString(), msg: e.message }; }); return false; }) : Promise.resolve(true);
  try { const r = await syncGame(id, () => state, update); r.bannersOk = await banners; return r; }
  catch (e) { syncError(update, id, e); e.bannersOk = await banners; throw e; }
}

// per-game sync button for dashboard cards
export function SyncButton({ id }) {
  const { state, update } = useStore();
  const [busy, setBusy] = useState(false);
  const [ask, setAsk] = useState(false);
  const a = state.games[id].autoSync;
  const run = async () => {
    setBusy(true);
    try {
      const r = await syncOne(id, state, update);
      toast.success(`${GAMES[id].name} synchronisé`, { description: `${r.added} nouveau(x) vœu(x) · pity à jour` });
      if (r.bannersOk === false) toast.error(`${GAMES[id].name} : bannières non mises à jour`, { description: "Source indisponible, données précédentes conservées." });
    }
    catch (e) { if (e.needsLink) setAsk(true); else toast.error(`${GAMES[id].name} : synchronisation impossible`, { description: e.message }); }
    setBusy(false);
  };
  const label = busy ? "Sync…" : !a ? "Synchroniser" : a.ok ? `Sync. ${new Date(a.at).toLocaleDateString("fr-FR")}` : a.needsLink ? "Lien requis" : "Échec · réessayer";
  return (
    <>
      <button className="chip hover:opacity-80" onClick={run} disabled={busy} title={a ? `${new Date(a.at).toLocaleString("fr-FR")} · ${a.msg}` : "Jamais synchronisé"} data-testid={`dash-sync-${id}`}>
        <RefreshCw size={11} className={busy ? "animate-spin" : ""} /> {label}
      </button>
      <LinkDialog id={id} open={ask} onOpenChange={setAsk} />
    </>
  );
}

export function LinkDialog({ id, open, onOpenChange }) {
  const { state } = useStore();
  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent className="max-w-lg border" style={{ background: "var(--bg)", borderColor: "var(--line)", color: "var(--text)" }} data-testid={`link-dialog-${id}`}>
        <DialogHeader><DialogTitle>{GAMES[id].name} : lien d'historique</DialogTitle></DialogHeader>
        <p className="text-xs muted">À faire une seule fois par jour au plus : le lien reste valable ~24 h et est réutilisé par la synchro automatique.</p>
        <AutoSync gameId={id} gs={state.games[id]} onDone={() => onOpenChange(false)} />
      </DialogContent>
    </Dialog>
  );
}

// dashboard header: sync everything + HoYoLAB account link
export function SyncBar() {
  const { state, update } = useStore();
  const [busy, setBusy] = useState(false);
  const [linked, setLinked] = useState(false);
  const [ask, setAsk] = useState(null);
  useEffect(() => { hoyolabStatus().then(setLinked).catch(() => {}); }, []);
  const all = async () => {
    setBusy(true);
    const res = await Promise.allSettled(state.settings.enabledGames.map((id) => syncOne(id, state, update)));
    if (linked) await applyHoyolabRoles(update).catch(() => {});
    const ids = state.settings.enabledGames;
    const ok = res.filter((r) => r.status === "fulfilled").length;
    const need = ids.filter((_, k) => res[k].status === "rejected" && res[k].reason.needsLink);
    const failed = res.map((r, k) => r.status === "rejected" && !r.reason.needsLink ? `${GAMES[ids[k]].short} : ${r.reason.message}` : null).filter(Boolean);
    if (failed.length) toast.error(`${ok}/${res.length} jeu(x) synchronisé(s)`, { description: failed.join(" · ") });
    const bannerKo = ids.filter((_, k) => (res[k].value || res[k].reason)?.bannersOk === false).map((i) => GAMES[i].short);
    if (bannerKo.length) toast.error(`Bannières non mises à jour : ${bannerKo.join(", ")}`, { description: "Source indisponible, les données précédentes sont conservées." });
    if (!failed.length) toast.success(`${ok} pity synchronisée(s)${bannerKo.length ? "" : " · bannières à jour"}`, { description: need.length ? `Lien d'historique à fournir : ${need.map((i) => GAMES[i].short).join(", ")}` : "Tout est à jour" });
    if (need.length) setAsk(need[0]);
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
      {!isDesktop() && <span className="text-[11px] muted">Navigateur : collez le lien d'historique une fois, la synchro le réutilise ensuite.</span>}
      {ask && <LinkDialog id={ask} open onOpenChange={(o) => !o && setAsk(null)} />}
    </div>
  );
}
