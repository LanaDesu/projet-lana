import { useRef, useState, useEffect } from "react";
import { toast } from "sonner";
import { Download, RotateCcw, Upload } from "lucide-react";
import { GAMES, GAME_IDS } from "@/lib/games";
import { useStore, exportJSON, readJSONFile, validateBackup, defaultState } from "@/lib/store";
import { Section, Field, NumInput } from "@/components/kit";
import GameLogo from "@/components/GameLogo";
import MediaLibrary from "@/pages/MediaLibrary";

// Windows: launch hidden in the tray at login
function AutostartToggle() {
  const [on, setOn] = useState(false);
  useEffect(() => { window.gachadesk.getAutostart().then(setOn).catch(() => {}); }, []);
  return <label className="flex items-center gap-2 text-sm pt-5"><input type="checkbox" checked={on} onChange={async (e) => setOn(await window.gachadesk.setAutostart(e.target.checked))} data-testid="autostart-toggle" /> Lancer au démarrage de Windows (barre système)</label>;
}

function Rules({ id }) {
  const { state, update } = useStore();
  const gs = state.games[id];
  const set = (i, k, v) => update((s) => { s.games[id].bannerRules[i][k] = v; });
  return (
    <div className="p-4 rounded-xl border" style={{ borderColor: "var(--line)", "--accent": GAMES[id].accent }}>
      <div className="flex items-center justify-between mb-3">
        <div className="font-display font-semibold accent">{GAMES[id].name}</div>
        <Field label="Coût / invocation"><NumInput value={gs.pullCost} onChange={(v) => update((s) => { s.games[id].pullCost = Math.max(1, v); })} testid={`pullcost-${id}`} /></Field>
      </div>
      {gs.bannerRules.map((b, i) => (
        <div key={b.key} className="grid grid-cols-2 md:grid-cols-6 gap-2 items-end mb-2">
          <div className="text-sm font-semibold md:col-span-1">{b.label}</div>
          <Field label="Taux base %"><NumInput int={false} step="0.1" value={+(b.base * 100).toFixed(2)} onChange={(v) => set(i, "base", v / 100)} /></Field>
          <Field label="Soft pity"><NumInput value={b.softStart} onChange={(v) => set(i, "softStart", v)} /></Field>
          <Field label="Pity max"><NumInput value={b.hard} onChange={(v) => set(i, "hard", Math.max(1, v))} testid={`hard-${id}-${b.key}`} /></Field>
          <Field label="% vedette"><NumInput int={false} value={Math.round(b.winRate * 1000) / 10} onChange={(v) => set(i, "winRate", Math.min(100, v) / 100)} /></Field>
          <label className="text-xs flex items-center gap-2 pb-2"><input type="checkbox" checked={b.verified} onChange={(e) => set(i, "verified", e.target.checked)} /> Vérifié</label>
        </div>
      ))}
    </div>
  );
}

function GameTheme({ id }) {
  const { state, update } = useStore();
  return (
    <div className="p-3 rounded-xl border flex items-center gap-3" style={{ borderColor: "var(--line)" }} data-testid={`theme-card-${id}`}>
      <GameLogo id={id} size={40} />
      <div className="flex-1 min-w-0">
        <div className="text-sm font-semibold truncate">{GAMES[id].name}</div>
        <div className="flex items-center gap-2 mt-1.5">
          <input type="color" value={state.settings.accents?.[id] || GAMES[id].accent} onChange={(e) => update((s) => { s.settings.accents = { ...(s.settings.accents || {}), [id]: e.target.value }; })} className="w-7 h-7 rounded bg-transparent" title="Couleur d'accent" data-testid={`accent-${id}`} />
          {state.settings.accents?.[id] && <button className="btn btn-sm btn-ghost" onClick={() => update((s) => { delete s.settings.accents[id]; })}>Couleur par défaut</button>}
        </div>
      </div>
    </div>
  );
}

export default function SettingsPage() {
  const { state, update, replace } = useStore();
  const ref = useRef();
  const onImport = async (e) => {
    const f = e.target.files?.[0]; e.target.value = "";
    if (!f) return;
    try { replace(validateBackup(await readJSONFile(f))); toast.success("Sauvegarde importée"); } catch (err) { toast.error(err.message); }
  };
  return (
    <div className="p-8 max-w-[1200px] mx-auto space-y-5" data-testid="settings-page">
      <header><div className="label">Configuration</div><h1 className="font-display text-4xl font-bold mt-1">Paramètres</h1></header>
      <Section title="Apparence & notifications">
        <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
          <Field label="Thème"><select className="inp" value={state.settings.theme} onChange={(e) => update((s) => { s.settings.theme = e.target.value; })} data-testid="theme-select"><option value="dark">Sombre</option><option value="light">Clair</option></select></Field>
          <label className="flex items-center gap-2 text-sm pt-5"><input type="checkbox" checked={state.settings.notifications} onChange={(e) => update((s) => { s.settings.notifications = e.target.checked; })} data-testid="notif-toggle" /> Notifications activées</label>
          <label className="flex items-center gap-2 text-sm pt-5" title="Au lancement, une fois par jour et à la fermeture d'un jeu (application Windows)"><input type="checkbox" checked={state.settings.autoSync !== false} onChange={(e) => update((s) => { s.settings.autoSync = e.target.checked; })} data-testid="autosync-toggle" /> Synchronisation automatique de la pity</label>
          {window.gachadesk?.setAutostart && <AutostartToggle />}
          <Field label="Jeux affichés">
            <div className="flex gap-3 flex-wrap">{GAME_IDS.map((id) => (
              <label key={id} className="text-sm flex items-center gap-1.5"><input type="checkbox" checked={state.settings.enabledGames.includes(id)} data-testid={`enable-game-${id}`}
                onChange={(e) => update((s) => { s.settings.enabledGames = e.target.checked ? GAME_IDS.filter((g) => g === id || s.settings.enabledGames.includes(g)) : s.settings.enabledGames.filter((g) => g !== id); })} /> {GAMES[id].short}</label>
            ))}</div>
          </Field>
        </div>
        <div className="grid grid-cols-1 md:grid-cols-3 gap-3 mt-5">
          {GAME_IDS.map((id) => <GameTheme key={id} id={id} />)}
        </div>
        <Field label={`Intensité du fond d'écran (${Math.round((state.settings.bgOpacity ?? 0.55) * 100)} %)`}>
          <input type="range" min="0" max="1" step="0.05" value={state.settings.bgOpacity ?? 0.55} onChange={(e) => update((s) => { s.settings.bgOpacity = Number(e.target.value); })} data-testid="bg-opacity" />
        </Field>
      </Section>
      <div id="media"><MediaLibrary /></div>
      <Section title="Sauvegarde locale">
        <p className="text-sm muted mb-4">Toutes les données sont stockées sur cet appareil. Exportez-les pour les sauvegarder ou les transférer.</p>
        <div className="flex gap-2 flex-wrap">
          <button className="btn btn-primary" data-testid="export-all-btn" onClick={() => exportJSON({ ...state, games: Object.fromEntries(Object.entries(state.games).map(([k, g]) => [k, { ...g, historyLink: undefined }])) }, `gachadesk-sauvegarde-${new Date().toISOString().slice(0, 10)}.json`)}><Download size={15} /> Exporter tout</button>
          <button className="btn" data-testid="import-all-btn" onClick={() => ref.current.click()}><Upload size={15} /> Importer</button>
          <input ref={ref} type="file" accept=".json" hidden onChange={onImport} data-testid="import-all-input" />
          <button className="btn btn-danger" data-testid="reset-all-btn" onClick={() => { if (window.confirm("Effacer toutes les données locales ?")) { replace(defaultState()); toast("Données réinitialisées"); } }}><RotateCcw size={15} /> Réinitialiser</button>
        </div>
      </Section>
      <Section title="Règles d'invocation par jeu">
        <p className="text-xs muted mb-3">Utilisées pour tous les calculs de probabilité. Les valeurs Genshin/HSR correspondent aux taux publiés ; celles de P5X sont à vérifier.</p>
        <div className="space-y-3">{GAME_IDS.map((id) => <Rules key={id} id={id} />)}</div>
      </Section>
    </div>
  );
}
