import { useState, useRef } from "react";
import { toast } from "sonner";
import { Area, AreaChart, CartesianGrid, ResponsiveContainer, Tooltip, XAxis, YAxis } from "recharts";
import { CloudOff, FileUp, Plus, Save, Trash2 } from "lucide-react";
import { useStore, snapshot, readJSONFile, uid } from "@/lib/store";
import { currentPool, pullsFrom } from "@/lib/forecast";
import { parseWishFile, mergeWishes, wishStats } from "@/lib/importers";
import { setOwned } from "@/lib/goalOps";
import { Section, Field, NumInput, fmt, Empty, Tip } from "@/components/kit";

function ResourceCards({ gameId, gs }) {
  const { update } = useStore();
  const [draft, setDraft] = useState(() => ({ ...gs.resources }));
  const [newRes, setNewRes] = useState("");
  const save = () => {
    update((s) => {
      const g = s.games[gameId];
      g.resources = { ...draft };
      g.lastSync = { method: "saisie manuelle", at: new Date().toISOString() };
      g.history.push(snapshot(g));
    });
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
              <span className="text-sm font-semibold truncate">{d.label}</span>
              <div className="flex items-center gap-1">
                <span className={`chip ${d.kind === "currency" ? "chip-accent" : ""}`}>{{ currency: "Monnaie", ticket: "Ticket", exchange: "Échange", info: "Info" }[d.kind]}</span>
                {d.custom && <button className="btn btn-ghost btn-sm btn-danger" onClick={() => update((s) => { s.games[gameId].resourceDefs = s.games[gameId].resourceDefs.filter((x) => x.key !== d.key); })}><Trash2 size={13} /></button>}
              </div>
            </div>
            <NumInput value={draft[d.key]} onChange={(v) => setDraft({ ...draft, [d.key]: v })} testid={`res-input-${d.key}`} />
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
          return (
            <div key={b.key} className="grid grid-cols-[1fr_110px_auto] gap-3 items-end">
              <div>
                <div className="font-semibold text-sm">{b.label} {!b.verified && <span className="chip chip-warn ml-1">non vérifié</span>}</div>
                <div className="text-[11px] muted">Pity max {b.hard}{b.softStart ? ` · soft pity ${b.softStart}` : ""} · {Math.round(b.winRate * 100)} % vedette {b.note && <Tip text={b.note} />}</div>
              </div>
              <Field label="Pity"><NumInput value={p.count} max={b.hard - 1} testid={`pity-${b.key}`} onChange={(v) => update((s) => { s.games[gameId].pity[b.key] = { ...p, count: Math.min(b.hard - 1, v) }; })} /></Field>
              <label className="flex items-center gap-2 text-sm pb-2 cursor-pointer">
                <input type="checkbox" checked={p.guaranteed} data-testid={`guarantee-${b.key}`} onChange={(e) => update((s) => { s.games[gameId].pity[b.key] = { ...p, guaranteed: e.target.checked }; })} /> Garanti
              </label>
            </div>
          );
        })}
      </div>
    </Section>
  );
}

function SyncPanel({ gameId, game, gs }) {
  const { update } = useStore();
  const ref = useRef();
  const canImport = gameId === "genshin" || gameId === "hsr";
  const onFile = async (e) => {
    const f = e.target.files?.[0];
    e.target.value = "";
    if (!f) return;
    try {
      const parsed = parseWishFile(await readJSONFile(f), gameId);
      const { wishes, added } = mergeWishes(gs.wishes || [], parsed);
      const stats = wishStats(wishes, gameId);
      update((s) => {
        const g = s.games[gameId];
        g.wishes = wishes;
        for (const [k, v] of Object.entries(stats)) if (g.pity[k]) g.pity[k] = { count: v.pity, guaranteed: v.guaranteed };
        for (const n of new Set(wishes.filter((w) => w.rank >= 4).map((w) => w.name))) setOwned(s, gameId, n, true);
        g.lastSync = { method: "import UIGF", at: new Date().toISOString() };
        delete g.wishImport;
      });
      toast.success(`${added} nouveau(x) vœu(x) ajouté(s) · ${wishes.length} au total`, { description: "Pity mis à jour pour les bannières présentes dans le fichier. Détails : onglet Bannières › Mes vœux." });
    } catch (err) { toast.error(err.message); }
  };
  return (
    <Section title="Synchronisation" testid="sync-section">
      <div className="space-y-3 text-sm">
        <div className="flex items-start gap-3 p-3 rounded-xl border" style={{ borderColor: "var(--line)" }}>
          <CloudOff size={18} className="muted mt-0.5" />
          <div className="flex-1">
            <div className="font-semibold">API officielle</div>
            <div className="text-xs muted">{game.apiStatus}</div>
          </div>
          <span className="chip chip-warn" data-testid="api-pending">En attente d'intégration API</span>
        </div>
        <div className="flex items-start gap-3 p-3 rounded-xl border" style={{ borderColor: "var(--line)" }}>
          <FileUp size={18} className="accent mt-0.5" />
          <div className="flex-1">
            <div className="font-semibold">Import d'historique (UIGF v3/v4, SRGF)</div>
            <div className="text-xs muted">{canImport ? "Fichier exporté par un outil compatible. Met à jour le pity ; la garantie est déduite du dernier 5★ (à vérifier)." : "Aucun format d'import compatible connu pour ce jeu."}</div>
          </div>
          <button className="btn btn-sm" disabled={!canImport} style={{ opacity: canImport ? 1 : 0.4 }} onClick={() => ref.current.click()} data-testid="import-wish-btn">Importer</button>
          <input ref={ref} type="file" accept=".json" hidden onChange={onFile} data-testid="import-wish-input" />
        </div>
        {gs.wishes?.length > 0 && <div className="text-xs" data-testid="wish-import-summary">Historique conservé : <b>{gs.wishes.length}</b> vœux (consultable dans Bannières › Mes vœux).</div>}
        <div className="text-xs muted">Dernière synchronisation : <span className="font-mono">{gs.lastSync ? `${new Date(gs.lastSync.at).toLocaleString("fr-FR")} · ${gs.lastSync.method}` : "jamais"}</span>. Aucun mot de passe de compte de jeu n'est demandé ni stocké.</div>
      </div>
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
      <div className="xl:col-span-2 space-y-5"><ResourceCards {...props} /><History {...props} /></div>
      <div className="space-y-5"><PityEditor {...props} /><SyncPanel {...props} /></div>
    </div>
  );
}
