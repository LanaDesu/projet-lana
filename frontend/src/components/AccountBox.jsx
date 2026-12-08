import { useState } from "react";
import { toast } from "sonner";
import { Pencil, RefreshCw, UserRound } from "lucide-react";
import { useStore } from "@/lib/store";
import { refreshProfile } from "@/lib/autoSync";
import { LEVEL_LABEL, WORLD_LABEL, canFetchProfile } from "@/lib/profile";

function Editor({ gameId, acc, onDone }) {
  const { state, update } = useStore();
  const [f, setF] = useState({ nickname: acc.nickname || "", uid: acc.uid || "", level: acc.level || "" });
  const save = async () => {
    const uid = f.uid.trim();
    if (uid && !/^\d{6,12}$/.test(uid)) return toast.error("UID invalide (6 à 12 chiffres)");
    const lv = f.level === "" ? null : Number(f.level);
    if (lv != null && !(lv >= 1 && lv <= 999)) return toast.error("Niveau invalide");
    const g = state.games[gameId];
    const switching = uid && acc.uid && uid !== acc.uid;
    if (switching && !window.confirm(`Changer de compte (UID ${acc.uid} → ${uid}) ? L'historique (${g.wishes?.length || 0} vœux) et les compteurs de pity de l'ancien compte seront remis à zéro pour ne pas les mélanger. Exportez une sauvegarde avant si besoin.`)) return;
    update((s) => {
      const d = s.games[gameId];
      if (switching) {
        d.wishes = []; d.historyLink = ""; d.autoSync = null;
        for (const k of Object.keys(d.pity)) d.pity[k] = { ...d.pity[k], count: 0, count4: 0, guaranteed: false };
      }
      d.account = { ...(switching ? {} : d.account || {}), nickname: f.nickname.trim().slice(0, 40), uid, level: lv, source: "saisie manuelle" };
    });
    onDone();
    if (uid && canFetchProfile(gameId)) {
      try { await refreshProfile(gameId, () => state, update, uid); toast.success("Profil lu via Enka.Network"); }
      catch (e) { toast(e.message); }
    }
  };
  return (
    <div className="flex flex-wrap gap-2 items-center" data-testid={`account-editor-${gameId}`}>
      <input className="inp !w-36 !py-1 text-xs" placeholder="Pseudo" value={f.nickname} onChange={(e) => setF({ ...f, nickname: e.target.value })} data-testid={`account-nickname-${gameId}`} />
      <input className="inp !w-32 !py-1 text-xs font-mono" placeholder="UID" value={f.uid} onChange={(e) => setF({ ...f, uid: e.target.value.replace(/\D/g, "") })} data-testid={`account-uid-${gameId}`} />
      <input className="inp !w-20 !py-1 text-xs font-mono" placeholder="Niv." value={f.level} onChange={(e) => setF({ ...f, level: e.target.value.replace(/\D/g, "") })} data-testid={`account-level-${gameId}`} />
      <button className="btn btn-sm btn-primary" onClick={save} data-testid={`account-save-${gameId}`}>OK</button>
    </div>
  );
}

// nickname / UID / level, read automatically (sync + Enka.Network) or entered by hand
export default function AccountBox({ gameId, compact }) {
  const { state, update } = useStore();
  const acc = state.games[gameId].account || {};
  const [edit, setEdit] = useState(false);
  const [busy, setBusy] = useState(false);
  if (edit) return <Editor gameId={gameId} acc={acc} onDone={() => setEdit(false)} />;
  const refresh = async () => {
    setBusy(true);
    try { await refreshProfile(gameId, () => state, update); toast.success("Profil mis à jour"); } catch (e) { toast.error("Profil indisponible", { description: e.message }); }
    setBusy(false);
  };
  return (
    <div className={`flex items-center gap-2 flex-wrap ${compact ? "text-xs" : "text-sm"}`} data-testid={`account-box-${gameId}`}>
      <UserRound size={compact ? 13 : 15} className="accent" />
      <span className="font-semibold truncate max-w-[11rem]" title={acc.nickname || ""} data-testid={`account-name-${gameId}`}>{acc.nickname || "Pseudo inconnu"}</span>
      <span className="chip font-mono" data-testid={`account-uid-label-${gameId}`}>UID {acc.uid || "—"}</span>
      <span className="chip chip-accent" data-testid={`account-level-label-${gameId}`}>{LEVEL_LABEL[gameId]} {acc.level ?? "—"}</span>
      {gameId === "p5x" && state.games.p5x.steam?.steamid && <span className="chip" title={`SteamID ${state.games.p5x.steam.steamid}`} data-testid="account-steam-p5x">Steam {state.games.p5x.steam.name || state.games.p5x.steam.steamid}{state.games.p5x.steam.p5xHours ? ` · ${state.games.p5x.steam.p5xHours} h P5X` : ""}</span>}
      {gameId === "p5x" && !acc.uid && <span className="text-[10px] muted" data-testid="p5x-uid-unavailable">UID/niveau P5X non accessibles via Steam : saisissez-les (crayon)</span>}
      {!compact && acc.worldLevel != null && <span className="chip">{WORLD_LABEL[gameId]} {acc.worldLevel}</span>}
      {!compact && acc.source && <span className="text-[10px] muted">{acc.source}{acc.at ? ` · ${new Date(acc.at).toLocaleDateString("fr-FR")}` : ""}</span>}
      <button className="btn btn-ghost btn-sm !px-1.5" title="Modifier" onClick={() => setEdit(true)} data-testid={`account-edit-${gameId}`}><Pencil size={12} /></button>
      {!compact && canFetchProfile(gameId) && acc.uid && <button className="btn btn-ghost btn-sm !px-1.5" title="Relire le profil public (Enka.Network)" disabled={busy} onClick={refresh} data-testid={`account-refresh-${gameId}`}><RefreshCw size={12} className={busy ? "animate-spin" : ""} /></button>}
    </div>
  );
}
