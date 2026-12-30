import { useEffect, useState } from "react";
import { toast } from "sonner";
import { Link2, LogOut, RefreshCw, Gamepad2, KeyRound } from "lucide-react";
import { Dialog, DialogContent, DialogHeader, DialogTitle, DialogDescription } from "@/components/ui/dialog";
import { GAMES } from "@/lib/games";
import { useStore } from "@/lib/store";
import { refreshProfile } from "@/lib/autoSync";
import { hoyolabAvailable, hoyolabStatus, hoyolabLogin, hoyolabLogout, applyHoyolabRoles, fetchRoster } from "@/lib/hoyolab";

const steamApi = () => window.gachadesk?.steam;
const kuroApi = () => window.gachadesk?.kuro;
// WuWa account from the Kuro login (one role per region; keeps the UID already known if present)
function saveKuro(update, roles) {
  update((s) => {
    const g = s.games.wuwa;
    const r = roles.find((x) => x.uid === g.account?.uid) || roles[0];
    if (r) g.account = { ...(g.account || {}), uid: r.uid, nickname: r.nickname, level: r.level, region: r.region, source: "Kuro", at: new Date().toISOString() };
    s.settings.kuro = { linked: true, at: new Date().toISOString() };
  });
  return roles;
}
const saveSteam = (update, p) => update((s) => { s.games.p5x.steam = { ...p, at: new Date().toISOString() }; });

// dashboard sync = account info only (pity is synced from the Vœux / Ressources tab)
export async function syncAccount(id, state, update) {
  if (id === "p5x") {
    const st = state.games.p5x.steam;
    if (!steamApi()) throw new Error("Connexion Steam disponible dans l'application Windows");
    if (!st?.steamid) throw new Error("Steam non lié : cliquez sur « Se connecter à Steam »");
    saveSteam(update, await steamApi().profile(st.steamid));
    return "Profil Steam relu (UID et niveau P5X non fournis par Steam)";
  }
  if (id === "tlw") {
    if (state.games.tlw.account?.uid) return "Saisie manuelle (aucune API de compte Touhou LostWord)";
    throw new Error("Aucune API de compte : saisissez pseudo, ID et niveau (crayon)");
  }
  if (id === "wuwa") {
    if (kuroApi() && (await kuroApi().status())) {
      const roles = saveKuro(update, await kuroApi().profile());
      if (!roles.length) throw new Error("Aucun personnage WuWa sur ce compte Kuro");
      return "Compte relu via Kuro";
    }
    if (state.games.wuwa.account?.uid) return "UID lu depuis le lien d'historique (Kuro ne fournit pas de profil public)";
    throw new Error("Pas de connexion de compte Kuro : synchronisez l'historique (Ressources) pour lire l'UID, ou saisissez-le (crayon)");
  }
  if (state.settings.hoyolab?.linked && hoyolabAvailable() && (await hoyolabStatus().catch(() => false))) {
    const roles = await applyHoyolabRoles(update, id).catch(() => null);
    const r = roles?.find((x) => x.game === id && (!state.games[id].account?.uid || x.uid === state.games[id].account.uid)) || roles?.find((x) => x.game === id);
    if (r) {
      const n = await fetchRoster(update, id, r.uid, r.server).then((k) => `${k} personnage(s)`, (e) => `personnages non lus : ${e.message}`);
      return `Compte relu via HoYoLAB · ${n}`;
    }
  }
  if (!(await refreshProfile(id, () => state, update))) throw new Error("UID inconnu : liez HoYoLAB ou saisissez l'UID (crayon)");
  return "Profil public relu (Enka.Network)";
}

export function SyncButton({ id }) {
  const { state, update } = useStore();
  const [busy, setBusy] = useState(false);
  const run = async () => {
    setBusy(true);
    try { toast.success(`${GAMES[id].name} : ${await syncAccount(id, state, update)}`); }
    catch (e) { toast.error(`${GAMES[id].name} : compte non synchronisé`, { description: e.message }); }
    setBusy(false);
  };
  return (
    <button className="chip hover:opacity-80" onClick={run} disabled={busy} title="Relire pseudo, UID et niveau" data-testid={`dash-sync-${id}`}>
      <RefreshCw size={11} className={busy ? "animate-spin" : ""} /> {busy ? "Sync…" : "Compte"}
    </button>
  );
}

export function SyncBar() {
  const { state, update } = useStore();
  const [busy, setBusy] = useState(false);
  const [linked, setLinked] = useState(false);
  const steam = state.games.p5x?.steam;
  useEffect(() => { hoyolabStatus().then(setLinked).catch(() => {}); }, []);
  const all = async () => {
    setBusy(true);
    const ids = state.settings.enabledGames;
    const res = await Promise.allSettled(ids.map((id) => syncAccount(id, state, update)));
    const ko = res.map((r, k) => (r.status === "rejected" ? `${GAMES[ids[k]].short} : ${r.reason.message}` : null)).filter(Boolean);
    (ko.length ? toast.error : toast.success)(`${res.length - ko.length}/${res.length} compte(s) synchronisé(s)`, { description: ko.join(" · ") || "Pseudos, UID et niveaux à jour" });
    setBusy(false);
  };
  const connect = async () => {
    if (linked) return toast("HoYoLAB est déjà lié", { description: "Genshin, Star Rail et ZZZ sont relus avec « Tout synchroniser » (WuWa via Kuro)." });
    try {
      if (!(await hoyolabLogin())) return toast("Connexion annulée");
      setLinked(true);
      const roles = await applyHoyolabRoles(update);
      toast.success("Compte HoYoLAB lié", { description: roles.map((r) => `${GAMES[r.game].short} ${r.nickname} · niv. ${r.level}`).join(" · ") || "Aucun compte Genshin/HSR/ZZZ trouvé" });
    } catch (e) { toast.error("HoYoLAB", { description: e.message }); }
  };
  const disconnect = async () => { await hoyolabLogout(); setLinked(false); update((s) => { s.settings.hoyolab = { linked: false }; }); toast("Compte HoYoLAB délié"); };
  const steamLogin = async () => {
    if (steam?.steamid) return toast("Steam est déjà lié", { description: `${steam.name || steam.steamid}` });
    try {
      const p = await steamApi().login();
      if (!p) return toast("Connexion Steam annulée");
      saveSteam(update, p);
      if (p.error) return toast.error(`Steam lié (SteamID ${p.steamid}) mais profil non lisible`, { description: p.error });
      toast.success(`Steam lié : ${p.name || p.steamid}`, { description: `Temps P5X : ${p.p5xHours ? `${p.p5xHours} h` : "non visible (profil privé ou jeu non joué récemment)"}. UID et niveau P5X : non fournis par Steam.` });
    } catch (e) { toast.error("Steam", { description: e.message }); }
  };
  const desktop = hoyolabAvailable();
  const [kuro, setKuro] = useState(false);
  const [kuroOpen, setKuroOpen] = useState(false);
  useEffect(() => { kuroApi()?.status().then(setKuro).catch(() => {}); }, []);
  const kuroLogout = async () => { await kuroApi().logout(); setKuro(false); update((s) => { s.settings.kuro = { linked: false }; }); toast("Compte Kuro délié"); };
  return (
    <div className="flex items-center gap-2 flex-wrap" data-testid="sync-bar">
      <button className="btn btn-primary" onClick={all} disabled={busy} data-testid="sync-all-btn"><RefreshCw size={15} className={busy ? "animate-spin" : ""} /> {busy ? "Synchronisation…" : "Tout synchroniser (comptes)"}</button>
      {desktop ? (
        <>
          {linked
            ? <><span className="chip chip-ok" data-testid="hoyolab-linked">HoYoLAB lié ✓</span><button className="btn btn-sm" onClick={disconnect} data-testid="hoyolab-logout-btn"><LogOut size={14} /> Délier</button></>
            : <button className="btn" onClick={connect} data-testid="hoyolab-login-btn"><Link2 size={15} /> Se connecter à HoYoLAB</button>}
          {steam?.steamid
            ? <><span className="chip chip-ok" data-testid="steam-linked">Steam lié ✓ {steam.name || ""}</span><button className="btn btn-sm" onClick={() => update((s) => { delete s.games.p5x.steam; })} data-testid="steam-unlink-btn"><LogOut size={14} /> Délier</button></>
            : <button className="btn" onClick={steamLogin} data-testid="steam-login-btn"><Gamepad2 size={15} /> Se connecter à Steam (P5X)</button>}
          {kuro
            ? <><span className="chip chip-ok" data-testid="kuro-linked">Kuro lié ✓</span><button className="btn btn-sm" onClick={kuroLogout} data-testid="kuro-logout-btn"><LogOut size={14} /> Délier</button></>
            : <button className="btn" onClick={() => setKuroOpen(true)} data-testid="kuro-login-btn"><KeyRound size={15} /> Se connecter à Kuro (WuWa)</button>}
          <KuroDialog open={kuroOpen} onClose={() => setKuroOpen(false)} onDone={(roles) => { setKuro(true); saveKuro(update, roles); }} />
        </>
      ) : <span className="chip" data-testid="hoyolab-desktop-only">Connexions HoYoLAB / Steam / Kuro : application Windows</span>}
    </div>
  );
}

function KuroDialog({ open, onClose, onDone }) {
  const [email, setEmail] = useState("");
  const [pw, setPw] = useState("");
  const [busy, setBusy] = useState(false);
  const submit = async (e) => {
    e.preventDefault();
    setBusy(true);
    try {
      const roles = await kuroApi().login(email.trim(), pw);
      onDone(roles);
      toast.success("Compte Kuro lié", { description: roles.map((r) => `${r.region} : ${r.nickname} · UID ${r.uid} · niv. ${r.level}`).join(" · ") || "Aucun personnage WuWa trouvé" });
      onClose();
    } catch (err) { toast.error("Kuro", { description: err.message.replace(/^Error invoking remote method '[^']+': (Error: )?/, "") }); }
    setPw("");
    setBusy(false);
  };
  return (
    <Dialog open={open} onOpenChange={(o) => !o && onClose()}>
      <DialogContent data-testid="kuro-dialog">
        <DialogHeader>
          <DialogTitle>Connexion au compte Kuro Games</DialogTitle>
          <DialogDescription>Identifiants du jeu Wuthering Waves (version mondiale). Le mot de passe est envoyé uniquement à Kuro et n'est jamais enregistré ; seul un jeton de reconnexion chiffré est gardé sur ce PC. Méthode non officielle : Kuro peut demander une vérification ou la bloquer.</DialogDescription>
        </DialogHeader>
        <form onSubmit={submit} className="space-y-3">
          <input className="inp w-full" type="email" autoComplete="username" placeholder="E-mail du compte Kuro" value={email} onChange={(e) => setEmail(e.target.value)} required data-testid="kuro-email-input" />
          <input className="inp w-full" type="password" autoComplete="current-password" placeholder="Mot de passe" value={pw} onChange={(e) => setPw(e.target.value)} required data-testid="kuro-password-input" />
          <button className="btn btn-primary w-full" disabled={busy} data-testid="kuro-submit-btn">{busy ? "Connexion…" : "Se connecter"}</button>
        </form>
      </DialogContent>
    </Dialog>
  );
}
