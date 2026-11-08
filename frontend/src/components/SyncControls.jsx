import { useEffect, useState } from "react";
import { toast } from "sonner";
import { Link2, LogOut, RefreshCw } from "lucide-react";
import { GAMES } from "@/lib/games";
import { useStore } from "@/lib/store";
import { refreshProfile } from "@/lib/autoSync";
import { canFetchProfile, LEVEL_LABEL } from "@/lib/profile";
import { Dialog, DialogContent, DialogHeader, DialogTitle } from "@/components/ui/dialog";
import { hoyolabAvailable, hoyolabStatus, hoyolabLogin, hoyolabLogout, applyHoyolabRoles } from "@/lib/hoyolab";

// dashboard sync = account name + UID (+ level) only; pity sync lives in each game's Ressources tab
export async function syncProfileOne(id, state, update) {
  const uid = state.games[id].account?.uid;
  if (!uid) { const e = new Error("UID à renseigner"); e.needsUid = true; throw e; }
  if (!canFetchProfile(id)) return state.games[id].account;
  const p = await refreshProfile(id, () => state, update, uid);
  update((s) => { s.games[id].profileSync = { at: new Date().toISOString(), ok: true }; });
  return p;
}

const fail = (update, id, e) => update((s) => { s.games[id].profileSync = { at: new Date().toISOString(), ok: false, msg: e.message }; });

export function SyncButton({ id }) {
  const { state, update } = useStore();
  const [busy, setBusy] = useState(false);
  const [ask, setAsk] = useState(false);
  const ps = state.games[id].profileSync;
  const run = async () => {
    setBusy(true);
    try { const p = await syncProfileOne(id, state, update); toast.success(`${GAMES[id].name} : compte à jour`, { description: `${p.nickname || "?"} · UID ${p.uid}${p.level ? ` · ${LEVEL_LABEL[id]} ${p.level}` : ""}` }); }
    catch (e) { if (e.needsUid) setAsk(true); else { fail(update, id, e); toast.error(`${GAMES[id].name} : profil indisponible`, { description: e.message }); } }
    setBusy(false);
  };
  const label = busy ? "Sync…" : !state.games[id].account?.uid ? "Ajouter le compte" : ps?.ok ? `Compte ${new Date(ps.at).toLocaleDateString("fr-FR")}` : ps ? "Échec · réessayer" : "Actualiser le compte";
  return (
    <>
      <button className="chip hover:opacity-80" onClick={run} disabled={busy} title={ps ? `${new Date(ps.at).toLocaleString("fr-FR")}${ps.msg ? ` · ${ps.msg}` : ""}` : "Pseudo et UID du compte"} data-testid={`dash-sync-${id}`}>
        <RefreshCw size={11} className={busy ? "animate-spin" : ""} /> {label}
      </button>
      <UidDialog id={id} open={ask} onOpenChange={setAsk} />
    </>
  );
}

export function UidDialog({ id, open, onOpenChange }) {
  const { state, update } = useStore();
  const acc = state.games[id].account || {};
  const auto = canFetchProfile(id);
  const [f, setF] = useState({ uid: acc.uid || "", nickname: acc.nickname || "", level: acc.level || "" });
  useEffect(() => { if (open) setF({ uid: acc.uid || "", nickname: acc.nickname || "", level: acc.level || "" }); }, [open]); // eslint-disable-line react-hooks/exhaustive-deps
  const save = async () => {
    const uid = String(f.uid).trim();
    if (!/^\d{6,12}$/.test(uid)) return toast.error("UID invalide (6 à 12 chiffres)");
    if (acc.uid && uid !== acc.uid && !window.confirm(`Changer de compte (UID ${acc.uid} → ${uid}) ? L'historique et la pity de l'ancien compte seront remis à zéro.`)) return;
    update((s) => {
      const d = s.games[id];
      if (acc.uid && uid !== acc.uid) { d.wishes = []; d.historyLink = ""; d.autoSync = null; for (const k of Object.keys(d.pity)) d.pity[k] = { ...d.pity[k], count: 0, count4: 0, guaranteed: false }; }
      d.account = { ...(acc.uid === uid ? d.account : {}), uid, ...(!auto ? { nickname: f.nickname.trim().slice(0, 40), level: Number(f.level) || null, source: "saisie manuelle" } : {}) };
      d.profileSync = { at: new Date().toISOString(), ok: !auto };
    });
    onOpenChange(false);
    if (auto) {
      try { const p = await refreshProfile(id, () => state, update, uid); update((s) => { s.games[id].profileSync = { at: new Date().toISOString(), ok: true }; }); toast.success(`${p.nickname || "Compte"} · UID ${uid}`); }
      catch (e) { fail(update, id, e); toast.error("Profil indisponible", { description: e.message }); }
    } else toast.success("Compte enregistré");
  };
  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent className="max-w-md border" style={{ background: "var(--bg)", borderColor: "var(--line)", color: "var(--text)" }} data-testid={`uid-dialog-${id}`}>
        <DialogHeader><DialogTitle>{GAMES[id].name} : compte</DialogTitle></DialogHeader>
        <p className="text-xs muted">{auto ? "Indiquez votre UID : le pseudo et le niveau sont lus sur votre profil public (Enka.Network). Il est aussi repris automatiquement de vos vœux synchronisés." : "Pas de profil public pour P5X : indiquez UID, pseudo et niveau (repris automatiquement s'ils figurent dans l'historique)."}</p>
        <div className="grid gap-2">
          <input className="inp font-mono" placeholder="UID" value={f.uid} onChange={(e) => setF({ ...f, uid: e.target.value.replace(/\D/g, "") })} data-testid={`uid-dialog-input-${id}`} />
          {!auto && <input className="inp" placeholder="Pseudo" value={f.nickname} onChange={(e) => setF({ ...f, nickname: e.target.value })} data-testid={`uid-dialog-nickname-${id}`} />}
          {!auto && <input className="inp font-mono" placeholder="Niveau" value={f.level} onChange={(e) => setF({ ...f, level: e.target.value.replace(/\D/g, "") })} data-testid={`uid-dialog-level-${id}`} />}
          <button className="btn btn-primary" onClick={save} data-testid={`uid-dialog-save-${id}`}>Enregistrer</button>
        </div>
      </DialogContent>
    </Dialog>
  );
}

// dashboard header: refresh all accounts (name / UID / level) + HoYoLAB link
export function SyncBar() {
  const { state, update } = useStore();
  const [busy, setBusy] = useState(false);
  const [linked, setLinked] = useState(false);
  const [ask, setAsk] = useState(null);
  useEffect(() => { hoyolabStatus().then(setLinked).catch(() => {}); }, []);
  const all = async () => {
    setBusy(true);
    if (linked) await applyHoyolabRoles(update).catch(() => {});
    const ids = state.settings.enabledGames;
    const res = await Promise.allSettled(ids.map((id) => syncProfileOne(id, state, update)));
    const ok = res.filter((r) => r.status === "fulfilled").length;
    const need = ids.filter((_, k) => res[k].status === "rejected" && res[k].reason.needsUid && !state.games[ids[k]].account?.uid);
    const failed = ids.map((id, k) => res[k].status === "rejected" && !res[k].reason.needsUid ? (fail(update, id, res[k].reason), `${GAMES[id].short} : ${res[k].reason.message}`) : null).filter(Boolean);
    if (failed.length) toast.error(`${ok} compte(s) actualisé(s)`, { description: failed.join(" · ") });
    else toast.success(`${ok} compte(s) actualisé(s)`, { description: need.length ? `UID à renseigner : ${need.map((i) => GAMES[i].short).join(", ")}` : "Pseudos et UID à jour" });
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
      <button className="btn btn-primary" onClick={all} disabled={busy} data-testid="sync-all-btn"><RefreshCw size={15} className={busy ? "animate-spin" : ""} /> {busy ? "Actualisation…" : "Actualiser les comptes"}</button>
      {hoyolabAvailable() ? (linked
        ? <button className="btn" onClick={disconnect} data-testid="hoyolab-logout-btn"><LogOut size={15} /> HoYoLAB lié · Déconnecter</button>
        : <button className="btn" onClick={connect} data-testid="hoyolab-login-btn"><Link2 size={15} /> Se connecter à HoYoLAB</button>)
        : <span className="chip" title="La connexion HoYoLAB fonctionne dans l'application Windows" data-testid="hoyolab-desktop-only">Connexion HoYoLAB : application Windows</span>}
      <span className="text-[11px] muted">Pseudo et UID de chaque compte · la pity se synchronise dans l'onglet Ressources de chaque jeu.</span>
      {ask && <UidDialog id={ask} open onOpenChange={(o) => !o && setAsk(null)} />}
    </div>
  );
}
