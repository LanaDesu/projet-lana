import { useState, useRef } from "react";
import { toast } from "sonner";
import { Area, AreaChart, CartesianGrid, ResponsiveContainer, Tooltip, XAxis, YAxis } from "recharts";
import { Copy, FileUp, Plus, RefreshCw, Save, Trash2 } from "lucide-react";
import { useStore, recordHistory, readJSONFile, uid } from "@/lib/store";
import { GAMES } from "@/lib/games";
import { currentPool, pullsFrom } from "@/lib/forecast";
import { parseWishFile } from "@/lib/importers";
import { applyWishes, syncGame, syncError, isDesktop } from "@/lib/autoSync";
import { Section, Field, NumInput, fmt, Empty, Tip, Bar } from "@/components/kit";
import { ResIcon } from "@/components/GameLogo";

function ResourceCards({ gameId, gs }) {
  const { update } = useStore();
  const [draft, setDraft] = useState(() => ({ ...gs.resources }));
  const [dirty, setDirty] = useState({});
  const [newRes, setNewRes] = useState("");
  const save = () => {
    update((s) => {
      const g = s.games[gameId];
      g.resources = { ...g.resources, ...Object.fromEntries(Object.keys(dirty).map((k) => [k, draft[k]])) };
      g.lastSync = { method: "saisie manuelle", at: new Date().toISOString() };
      recordHistory(g);
    });
    setDirty({});
    toast.success("Ressources enregistrées");
  };
  const addRes = () => {
    if (!newRes.trim()) return;
    const key = `custom_${uid()}`;
    update((s) => { s.games[gameId].resourceDefs.push({ key, label: newRes.trim(), kind: "info", custom: true }); s.games[gameId].resources[key] = 0; });
    setDraft((d) => ({ ...d, [key]: 0 }));
    setNewRes("");
  };
  const pool = currentPool({ ...gs, resources: draft }, "char");
  return (
    <Section title="Ressources d'invocation" testid="resources-section"
      right={<button className="btn btn-primary" onClick={save} data-testid="save-resources-btn"><Save size={15} /> Enregistrer</button>}>
      <div className="grid grid-cols-1 sm:grid-cols-2 xl:grid-cols-3 gap-3">
        {gs.resourceDefs.map((d) => (
          <div key={d.key} className="rounded-xl p-4 border" style={{ borderColor: "var(--line)", background: "color-mix(in srgb, var(--text) 3%, transparent)" }}>
            <div className="flex items-center justify-between gap-2 mb-2">
              <span className="text-sm font-semibold truncate flex items-center gap-1.5"><ResIcon game={gameId} k={d.key} />{d.label}</span>
              <div className="flex items-center gap-1">
                <span className={`chip ${d.kind === "currency" ? "chip-accent" : ""}`}>{{ currency: "Monnaie", ticket: "Ticket", exchange: "Échange", info: "Info" }[d.kind]}</span>
                {d.custom && <button className="btn btn-ghost btn-sm btn-danger" onClick={() => update((s) => { s.games[gameId].resourceDefs = s.games[gameId].resourceDefs.filter((x) => x.key !== d.key); })}><Trash2 size={13} /></button>}
              </div>
            </div>
            <NumInput value={draft[d.key]} onChange={(v) => { setDraft({ ...draft, [d.key]: v }); setDirty({ ...dirty, [d.key]: true }); }} testid={`res-input-${d.key}`} />
            {d.note && <div className="text-[11px] muted mt-1.5">{d.note}</div>}
          </div>
        ))}
      </div>
      <div className="flex flex-wrap items-center justify-between gap-3 mt-4">
        <div className="text-sm">Total : <span className="font-display text-xl font-bold accent" data-testid="total-pulls">{fmt(pullsFrom(pool, gs.pullCost))}</span> <span className="muted">invocations ({gs.pullCost} par vœu)</span></div>
        <div className="flex gap-2">
          <input className="inp w-56" placeholder="Ajouter une ressource…" value={newRes} onChange={(e) => setNewRes(e.target.value)} data-testid="new-resource-input" />
          <button className="btn" onClick={addRes} data-testid="add-resource-btn"><Plus size={14} /></button>
        </div>
      </div>
    </Section>
  );
}

function PityEditor({ gameId, gs }) {
  const { update } = useStore();
  return (
    <Section title="Pity & garanties" testid="pity-section">
      <div className="space-y-4">
        {gs.bannerRules.map((b) => {
          const p = gs.pity[b.key] || { count: 0, guaranteed: false };
          const gLabel = b.key === "standard" ? null : gameId === "genshin" && (b.key === "weapon" || b.key === "chronicled") ? "Point de destin" : "Garanti";
          return (
            <div key={b.key} className="grid grid-cols-[1fr_90px_80px_auto] gap-3 items-end">
              <div>
                <div className="font-semibold text-sm">{b.label} {!b.verified && <span className="chip chip-warn ml-1">non vérifié</span>}</div>
                <div className="text-[11px] muted">Pity max {b.hard}{b.softStart ? ` · soft pity ${b.softStart}` : ""} · {Math.round(b.winRate * 100)} % vedette {b.note && <Tip text={b.note} />}</div>
              </div>
              <Field label="Pity"><NumInput value={p.count} max={b.hard - 1} testid={`pity-${b.key}`} onChange={(v) => update((s) => { s.games[gameId].pity[b.key] = { ...p, count: Math.min(b.hard - 1, v) }; })} /></Field>
              <Field label="Pity 4★"><NumInput value={p.count4 || 0} max={9} testid={`pity4-${b.key}`} onChange={(v) => update((s) => { s.games[gameId].pity[b.key] = { ...p, count4: v }; })} /></Field>
              {gLabel ? <label className="flex items-center gap-2 text-sm pb-2 cursor-pointer">
                <input type="checkbox" checked={p.guaranteed} data-testid={`guarantee-${b.key}`} onChange={(e) => update((s) => { s.games[gameId].pity[b.key] = { ...p, guaranteed: e.target.checked }; })} /> {gLabel}
              </label> : <span />}
              <div className="col-span-4 -mt-1"><div className="flex justify-between text-[10px] muted"><span>{p.count}/{b.hard} · soft pity {b.softStart ? (p.count >= b.softStart ? "atteint" : `dans ${b.softStart - p.count}`) : "—"}</span><span>4★ garanti dans {10 - (p.count4 || 0)}</span></div><Bar value={p.count / b.hard} /></div>
            </div>
          );
        })}
      </div>
    </Section>
  );
}

const PS = {
  genshin: "iex ((New-Object System.Net.WebClient).DownloadString('https://gist.githubusercontent.com/MadeBaruna/1d75c1d37d19eca71591ec8a31178235/raw/getlink.ps1'))",
  hsr: "[Net.ServicePointManager]::SecurityProtocol = [Net.SecurityProtocolType]::Tls12; Invoke-Expression (New-Object Net.WebClient).DownloadString(\"https://gist.githubusercontent.com/Star-Rail-Station/2512df54c4f35d399cc9abbde665e8f0/raw/get_warp_link_os.ps1?cachebust=srs\")",
};

export function AutoSync({ gameId, gs, onDone }) {
  const { state, update } = useStore();
  const [link, setLink] = useState("");
  const [busy, setBusy] = useState("");
  const desktop = isDesktop();
  const run = async (manual) => {
    setBusy("Recherche du lien…");
    try {
      const r = await syncGame(gameId, () => state, update, manual ? link : "", (n) => setBusy(`${n} vœux récupérés…`));
      toast.success(`Pity synchronisée · ${r.added} nouveau(x) vœu(x)`, { description: `${r.total} vœux conservés. Compteurs mis à jour.` });
      setLink("");
      onDone?.();
    } catch (e) { syncError(update, gameId, e); toast.error("Synchronisation impossible", { description: e.message }); }
    setBusy("");
  };
  const a = gs.autoSync;
  return (
    <div className="p-3 rounded-xl border space-y-2" style={{ borderColor: "var(--line)" }} data-testid="auto-sync">
      <div className="flex items-center gap-2 flex-wrap"><RefreshCw size={16} className="accent" /><span className="font-semibold">Récupération automatique de la pity</span>
        <span className={`chip ${desktop ? "chip-ok" : "chip-warn"}`} data-testid="auto-sync-mode">{desktop ? "Application Windows : automatique" : "Navigateur : lien à coller"}</span></div>
      <div className="text-xs muted">
        {gameId === "wuwa"
          ? "Ouvrez l'historique d'invocation dans Wuthering Waves (PC) : l'application lit le lien dans le journal du jeu (Client.log), puis interroge l'API officielle de Kuro Games en lecture seule. Le lien donne aussi votre UID. Kuro ne propose ni connexion de compte ni profil public."
          : gameId === "p5x"
          ? "Ouvrez l'historique des invocations dans P5X (PC) : l'application lit le lien dans le journal du jeu (méthode lufel.net / P5X_Gacha_Link), puis l'envoie au service communautaire p5x.iant.kr utilisé par lufel.net pour lire l'historique."
          : "Ouvrez l'historique des vœux dans le jeu : l'application lit le lien temporaire (authkey, ~24 h) dans le cache du jeu, comme paimon.moe, puis interroge l'API officielle en lecture seule."}
        {" "}Synchronisation au lancement, chaque jour et à la fermeture du jeu. Aucun mot de passe.
        {gameId === "p5x" && <span className="block mt-1" data-testid="p5x-steam-note">Connexion Steam : non disponible. Steam ne donne accès ni à l'historique d'invocations ni au profil de P5X (ces données sont sur les serveurs du jeu) ; le lien d'historique reste la seule méthode.</span>}
      </div>
      <button className="btn btn-primary btn-sm w-full" disabled={!!busy || (!desktop && !gs.historyLink)} onClick={() => run(false)} data-testid="auto-sync-btn">{busy || (desktop ? "Synchroniser maintenant" : "Resynchroniser avec le dernier lien")}</button>
      <div className="flex gap-2"><input className="inp text-xs" placeholder={gameId === "p5x" ? "https://euweb.p5xjpupd.com/… (lien d'historique)" : gameId === "wuwa" ? "https://aki-gm-resources-oversea.aki-game.net/aki/gacha/index.html#/record?…" : "https://…getGachaLog?authkey=…"} value={link} onChange={(e) => setLink(e.target.value)} data-testid="official-api-link" />
        <button className="btn btn-sm" disabled={!link || !!busy} onClick={() => run(true)} data-testid="official-api-btn">Utiliser ce lien</button></div>
      {PS[gameId] && !desktop && (
        <details className="text-xs"><summary className="cursor-pointer accent" data-testid="powershell-toggle">Obtenir le lien via PowerShell (Windows)</summary>
          <p className="muted mt-1">Script communautaire ({gameId === "genshin" ? "paimon.moe" : "Star Rail Station"}) : il lit le cache du jeu et copie le lien. Ouvrez l'historique dans le jeu, puis collez ceci dans PowerShell :</p>
          <div className="flex gap-2 mt-1"><code className="inp text-[10px] break-all !h-auto">{PS[gameId]}</code><button className="btn btn-sm" onClick={() => { navigator.clipboard?.writeText(PS[gameId]); toast("Commande copiée"); }} data-testid="copy-powershell"><Copy size={13} /></button></div>
        </details>
      )}
      <div className="text-[11px]" data-testid="auto-sync-status">{a ? <span style={{ color: a.ok ? "var(--ok)" : "var(--warn)" }}>{a.ok ? "✓" : "!"} {new Date(a.at).toLocaleString("fr-FR")} · {a.msg}</span> : <span className="muted">Jamais synchronisé automatiquement</span>}</div>
    </div>
  );
}

function SyncPanel({ gameId, gs }) {
  const { update } = useStore();
  const ref = useRef();
  const onFile = async (e) => {
    const f = e.target.files?.[0];
    e.target.value = "";
    if (!f) return;
    try {
      const parsed = parseWishFile(await readJSONFile(f), gameId);
      const acc = gs.account?.uid;
      if (parsed.account?.uid && acc && parsed.account.uid !== acc && gs.wishes?.length) throw new Error(`Ce fichier appartient à l'UID ${parsed.account.uid}, différent du compte suivi (${acc}). Changez d'abord l'UID (crayon à côté du pseudo).`);
      update((s) => { applyWishes(s, gameId, parsed, "import de fichier"); });
      toast.success("Historique importé", { description: "Pity mise à jour pour les bannières présentes dans le fichier. Historique conservé (fusion sans doublons)." });
    } catch (err) { toast.error(err.message); }
  };
  return (
    <Section title="Synchronisation" testid="sync-section">
      <div className="space-y-3 text-sm">
        <AutoSync gameId={gameId} gs={gs} />
        <div className="flex items-start gap-3 p-3 rounded-xl border" style={{ borderColor: "var(--line)" }}>
          <FileUp size={18} className="accent mt-0.5" />
          <div className="flex-1">
            <div className="font-semibold">Import d'un fichier d'historique</div>
            <div className="text-xs muted">{gameId === "p5x" ? "Export JSON de lufel.net (Pull Tracker › Exporter)." : gameId === "wuwa" ? "Fichier JSON d'enregistrements d'invocation (format de l'API Kuro : cardPoolType, name, qualityLevel, time)." : gameId === "zzz" ? "UIGF v4 (ZZZ Signal Search Export, Starward, rng.moe…)." : "UIGF v3/v4 ou SRGF (paimon.moe, Star Rail Station, Starward…)."} Fusion sans doublons.</div>
          </div>
          <button className="btn btn-sm" onClick={() => ref.current.click()} data-testid="import-wish-btn">Importer</button>
          <input ref={ref} type="file" accept=".json" hidden onChange={onFile} data-testid="import-wish-input" />
        </div>
        {gs.wishes?.length > 0 && <div className="text-xs" data-testid="wish-import-summary">Historique conservé : <b>{gs.wishes.length}</b> vœux (consultable dans Bannières › Mes vœux).</div>}
        <div className="text-xs muted">Dernière synchronisation : <span className="font-mono">{gs.lastSync ? `${new Date(gs.lastSync.at).toLocaleString("fr-FR")} · ${gs.lastSync.method}` : "jamais"}</span>.</div>
      </div>
    </Section>
  );
}

function HistoryChart({ data, dataKey, name, id, testid }) {
  return (
    <div className="h-60" data-testid={testid}>
      <ResponsiveContainer>
        <AreaChart data={data}>
          <defs><linearGradient id={id} x1="0" y1="0" x2="0" y2="1"><stop offset="0" stopColor="var(--accent)" stopOpacity={0.4} /><stop offset="1" stopColor="var(--accent)" stopOpacity={0} /></linearGradient></defs>
          <CartesianGrid stroke="rgba(255,255,255,.05)" vertical={false} />
          <XAxis dataKey="d" tick={{ fill: "#8a90a3", fontSize: 11 }} axisLine={false} tickLine={false} />
          <YAxis tick={{ fill: "#8a90a3", fontSize: 11 }} axisLine={false} tickLine={false} width={48} />
          <Tooltip contentStyle={{ background: "#141721", border: "1px solid rgba(255,255,255,.1)", borderRadius: 10 }} />
          <Area type="monotone" dataKey={dataKey} name={name} stroke="var(--accent)" fill={`url(#${id})`} strokeWidth={2} connectNulls />
        </AreaChart>
      </ResponsiveContainer>
    </div>
  );
}

// main currency only (primo-gemmes, jades, polychromes, astrites…)
function CurrencyHistory({ gameId, gs }) {
  const key = GAMES[gameId].currencyKey;
  const label = gs.resourceDefs.find((d) => d.key === key)?.label || "Monnaie";
  const data = gs.history.filter((h) => h[key] != null).map((h) => ({ v: h[key], d: new Date(h.at).toLocaleDateString("fr-FR", { day: "2-digit", month: "2-digit" }) }));
  return (
    <Section title={<span className="flex items-center gap-2"><ResIcon game={gameId} k={key} size={20} /> Évolution des {label.toLowerCase()}</span>} testid="currency-history-section">
      {data.length < 2 ? <Empty testid="currency-history-empty">La courbe apparaît après deux jours d'enregistrement de vos {label.toLowerCase()} ({data.length} point{data.length > 1 ? "s" : ""}).</Empty>
        : <HistoryChart data={data} dataKey="v" name={label} id={`gc-${gameId}`} testid="currency-history-chart" />}
    </Section>
  );
}

function History({ gs }) {
  const data = gs.history.map((h) => ({ ...h, d: new Date(h.at).toLocaleDateString("fr-FR", { day: "2-digit", month: "2-digit" }) }));
  return (
    <Section title="Historique & évolution" testid="history-section">
      {data.length < 2 ? <Empty>L'historique se construit à chaque enregistrement de vos ressources ({data.length} point{data.length > 1 ? "s" : ""}).</Empty> : (
        <div className="h-60">
          <ResponsiveContainer>
            <AreaChart data={data}>
              <defs><linearGradient id="ga" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stopColor="var(--accent)" stopOpacity={0.4} /><stop offset="1" stopColor="var(--accent)" stopOpacity={0} /></linearGradient></defs>
              <CartesianGrid stroke="rgba(255,255,255,.05)" vertical={false} />
              <XAxis dataKey="d" tick={{ fill: "#8a90a3", fontSize: 11 }} axisLine={false} tickLine={false} />
              <YAxis tick={{ fill: "#8a90a3", fontSize: 11 }} axisLine={false} tickLine={false} width={40} />
              <Tooltip contentStyle={{ background: "#141721", border: "1px solid rgba(255,255,255,.1)", borderRadius: 10 }} />
              <Area type="monotone" dataKey="pulls" name="Invocations" stroke="var(--accent)" fill="url(#ga)" strokeWidth={2} />
            </AreaChart>
          </ResponsiveContainer>
        </div>
      )}
    </Section>
  );
}

export default function ResourcesTab(props) {
  return (
    <div className="grid grid-cols-1 xl:grid-cols-3 gap-5">
      <div className="xl:col-span-2 space-y-5"><ResourceCards {...props} /><History {...props} /><CurrencyHistory {...props} /></div>
      <div className="space-y-5">{GAMES[props.gameId].noHistory
        ? <Section title="Invocations" testid="no-history-section"><Empty testid="no-history-note">Touhou LostWord ne propose aucune API ni export d'historique de prières : le suivi automatique des tirages et de la pity n'est pas disponible. Les objectifs se calculent sur l'échange garanti (150 prières en Festival).</Empty></Section>
        : <><PityEditor {...props} /><SyncPanel {...props} /></>}</div>
    </div>
  );
}
