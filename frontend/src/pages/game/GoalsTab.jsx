import { useState } from "react";
import { toast } from "sonner";
import { CalendarPlus, Plus, Trash2, Download, Upload } from "lucide-react";
import { useStore, uid, exportJSON, readJSONFile } from "@/lib/store";
import { daysUntil } from "@/lib/forecast";
import { goalCalc } from "@/lib/goals";
import { Section, Field, NumInput, Gauge, Bar, Empty, pct, fmt } from "@/components/kit";

function bannerError(b) {
  if (!b.name && !b.featured) return "Nom ou vedette requis";
  if (!b.start) return "Date de début requise";
  if (!/^\d{4}-\d{2}-\d{2}$/.test(b.start) || (b.end && !/^\d{4}-\d{2}-\d{2}$/.test(b.end))) return "Format de date invalide (AAAA-MM-JJ)";
  if (b.end && b.end < b.start) return "La date de fin doit être postérieure au début";
  return null;
}

function BannerForm({ gs, onAdd }) {
  const [f, setF] = useState({ name: "", featured: "", type: gs.bannerRules[0].key, start: "", end: "" });
  return (
    <div className="grid grid-cols-2 md:grid-cols-6 gap-2 items-end">
      <Field label="Nom"><input className="inp" value={f.name} onChange={(e) => setF({ ...f, name: e.target.value })} placeholder="ex. Version 6.1 — Phase 1" data-testid="banner-name-input" /></Field>
      <Field label="Vedette"><input className="inp" value={f.featured} onChange={(e) => setF({ ...f, featured: e.target.value })} placeholder="Personnage / arme" data-testid="banner-featured-input" /></Field>
      <Field label="Type"><select className="inp" value={f.type} onChange={(e) => setF({ ...f, type: e.target.value })} data-testid="banner-type-select">{gs.bannerRules.map((b) => <option key={b.key} value={b.key}>{b.label}</option>)}</select></Field>
      <Field label="Début"><input type="date" className="inp" value={f.start} onChange={(e) => setF({ ...f, start: e.target.value })} data-testid="banner-start-input" /></Field>
      <Field label="Fin"><input type="date" className="inp" value={f.end} onChange={(e) => setF({ ...f, end: e.target.value })} data-testid="banner-end-input" /></Field>
      <button className="btn btn-primary" data-testid="add-banner-btn" onClick={() => { const err = bannerError(f); if (err) return toast.error(err); onAdd({ ...f, id: uid() }); setF({ ...f, name: "", featured: "" }); }}><CalendarPlus size={15} /> Ajouter</button>
    </div>
  );
}

function Banners({ gameId, gs }) {
  const { update } = useStore();
  const imp = async (e) => {
    const file = e.target.files?.[0]; e.target.value = "";
    if (!file) return;
    try {
      const list = await readJSONFile(file);
      if (!Array.isArray(list)) throw new Error("Format attendu : liste de bannières");
      const bad = list.findIndex((b) => bannerError(b || {}));
      if (bad >= 0) throw new Error(`Bannière n°${bad + 1} : ${bannerError(list[bad] || {})}`);
      update((s) => { s.games[gameId].banners.push(...list.map((b) => ({ id: uid(), name: b.name || "", featured: b.featured || "", type: b.type || "char", start: b.start || "", end: b.end || "" }))); });
      toast.success(`${list.length} bannières importées`);
    } catch (err) { toast.error(err.message); }
  };
  const sorted = [...gs.banners].sort((a, b) => (a.start || "9").localeCompare(b.start || "9"));
  return (
    <Section title="Bannières connues" testid="banners-section"
      right={<div className="flex gap-2">
        <label className="btn btn-sm cursor-pointer"><Upload size={13} /> Importer<input type="file" accept=".json" hidden onChange={imp} data-testid="import-banners-input" /></label>
        <button className="btn btn-sm" onClick={() => exportJSON(gs.banners.map(({ id, ...b }) => b), `banners-${gameId}.json`)} data-testid="export-banners-btn"><Download size={13} /> Exporter</button>
      </div>}>
      <p className="text-xs muted mb-4">Aucune source officielle exploitable : saisissez les bannières annoncées (ou importez une liste JSON <span className="font-mono">[{"{name, featured, type, start, end}"}]</span>). Aucune date n'est inventée.</p>
      <BannerForm gs={gs} onAdd={(b) => update((s) => { s.games[gameId].banners.push(b); })} />
      <div className="mt-4 space-y-2">
        {sorted.length === 0 && <Empty testid="banners-empty">Aucune bannière enregistrée.</Empty>}
        {sorted.map((b) => {
          const d = daysUntil(b.start), e = daysUntil(b.end);
          const status = e != null && e < 0 ? ["Terminée", ""] : d != null && d <= 0 ? ["En cours", "chip-ok"] : d != null ? [`Dans ${d} j`, "chip-accent"] : ["Date inconnue", "chip-warn"];
          return (
            <div key={b.id} className="flex items-center gap-3 p-3 rounded-xl border" style={{ borderColor: "var(--line)" }} data-testid={`banner-row-${b.id}`}>
              <div className="flex-1 min-w-0">
                <div className="font-semibold truncate">{b.featured || b.name}</div>
                <div className="text-xs muted">{b.name} · {gs.bannerRules.find((r) => r.key === b.type)?.label} · {b.start || "?"} → {b.end || "?"}</div>
              </div>
              <span className={`chip ${status[1]}`}>{status[0]}</span>
              <button className="btn btn-ghost btn-sm btn-danger" onClick={() => update((s) => { const g = s.games[gameId]; g.goals.forEach((x) => { if (x.bannerId === b.id) { x.bannerId = ""; if (!x.targetDate) x.targetDate = b.start; } }); g.banners = g.banners.filter((x) => x.id !== b.id); })} data-testid={`delete-banner-${b.id}`}><Trash2 size={14} /></button>
            </div>
          );
        })}
      </div>
    </Section>
  );
}

function GoalCard({ gameId, gs, goal }) {
  const { update } = useStore();
  const c = goalCalc(gameId, gs, goal);
  const setG = (fn) => update((s) => { fn(s.games[gameId].goals.find((x) => x.id === goal.id)); });
  return (
    <div className="rounded-xl border p-4" style={{ borderColor: "var(--line)" }} data-testid={`goal-card-${goal.id}`}>
      <div className="flex gap-4 items-start">
        <Gauge value={c.progress} size={86} sub="vers la moyenne" testid={`goal-gauge-${goal.id}`} />
        <div className="flex-1 min-w-0">
          <div className="flex items-center justify-between gap-2">
            <div className="font-display text-lg font-semibold truncate">{goal.name}</div>
            <button className="btn btn-ghost btn-sm btn-danger" onClick={() => update((s) => { s.games[gameId].goals = s.games[gameId].goals.filter((x) => x.id !== goal.id); })} data-testid={`delete-goal-${goal.id}`}><Trash2 size={14} /></button>
          </div>
          <div className="flex gap-2 items-center mt-1 mb-1 flex-wrap">
            <span className="text-[11px] muted">Exemplaires</span>
            <div className="w-20"><NumInput min={1} max={7} value={goal.copies} onChange={(v) => setG((g) => { g.copies = v; })} testid={`goal-edit-copies-${goal.id}`} /></div>
            <span className="text-[11px] muted">Date cible</span>
            <input type="date" className="inp !w-40" value={goal.targetDate || ""} onChange={(e) => setG((g) => { g.targetDate = e.target.value; })} data-testid={`goal-edit-date-${goal.id}`} />
          </div>
          <div className="text-xs muted">{c.rules.label} · {goal.copies} exemplaire(s) · pity {gs.pity[c.rules.key]?.count || 0}{gs.pity[c.rules.key]?.guaranteed ? " · garanti" : ""}</div>
          <div className="grid grid-cols-2 md:grid-cols-4 gap-2 mt-3 text-sm">
            <div><div className="label">Disponibles</div><div className="font-display text-xl font-bold accent" data-testid={`goal-available-${goal.id}`}>{c.available}</div></div>
            <div><div className="label">Moyenne</div><div className="font-display text-xl font-bold">{c.stats.expected}</div></div>
            <div><div className="label">90 % de chances</div><div className="font-display text-xl font-bold">{c.stats.p90}</div></div>
            <div><div className="label">Pire cas</div><div className="font-display text-xl font-bold">{c.stats.worst}</div></div>
          </div>
          <div className="mt-3 text-sm">
            Restant : <b data-testid={`goal-remaining-${goal.id}`}>{c.remaining}</b> inv. (moyenne) · <b>{c.remainingWorst}</b> (garanti) · chance actuelle <b>{pct(c.probNow)}</b>
          </div>
          {c.atDate ? (
            <div className="mt-3 grid grid-cols-3 gap-2">
              {[["base", "Prudent"], ["normal", "Normal"], ["optimistic", "Optimiste"]].map(([k, l]) => (
                <div key={k} className="rounded-lg p-2" style={{ background: "color-mix(in srgb, var(--text) 4%, transparent)" }}>
                  <div className="text-[10px] muted uppercase">{l} · J-{c.days}</div>
                  <div className="text-sm"><b>{c.atDate[k].pulls}</b> inv. · <span className="accent">{pct(c.atDate[k].prob)}</span></div>
                  <Bar value={c.atDate[k].prob} />
                </div>
              ))}
            </div>
          ) : (
            <div className="text-xs muted mt-2">{c.daysToExpected == null ? "Configurez vos revenus pour estimer un délai." : c.daysToExpected === 0 ? "Vous avez déjà la moyenne nécessaire." : `Moyenne atteinte dans ~${c.daysToExpected} jours (scénario normal).`} Ajoutez une date pour une estimation à la sortie.</div>
          )}
        </div>
      </div>
    </div>
  );
}

function Goals({ gameId, gs }) {
  const { update } = useStore();
  const [f, setF] = useState({ name: "", bannerKey: gs.bannerRules[0].key, copies: 1, bannerId: "", targetDate: "" });
  const add = () => {
    const b = gs.banners.find((x) => x.id === f.bannerId);
    const name = f.name || b?.featured || b?.name;
    if (!name) return toast.error("Indiquez un nom ou une bannière");
    if (gs.goals.some((g) => g.name === name && g.bannerKey === (b?.type || f.bannerKey))) return toast.error("Cet objectif existe déjà");
    update((s) => { s.games[gameId].goals.push({ ...f, name, bannerKey: b?.type || f.bannerKey, id: uid() }); });
    setF({ ...f, name: "" });
    toast.success("Objectif enregistré");
  };
  return (
    <Section title="Mes objectifs" testid="goals-section">
      <div className="grid grid-cols-2 md:grid-cols-6 gap-2 items-end mb-4">
        <Field label="Objectif"><input className="inp" value={f.name} onChange={(e) => setF({ ...f, name: e.target.value })} placeholder="Nom" data-testid="goal-name-input" /></Field>
        <Field label="Bannière liée"><select className="inp" value={f.bannerId} onChange={(e) => setF({ ...f, bannerId: e.target.value })} data-testid="goal-banner-select"><option value="">—</option>{gs.banners.map((b) => <option key={b.id} value={b.id}>{b.featured || b.name}</option>)}</select></Field>
        <Field label="Type"><select className="inp" value={f.bannerKey} onChange={(e) => setF({ ...f, bannerKey: e.target.value })} data-testid="goal-type-select">{gs.bannerRules.map((b) => <option key={b.key} value={b.key}>{b.label}</option>)}</select></Field>
        <Field label="Exemplaires"><NumInput min={1} max={7} value={f.copies} onChange={(v) => setF({ ...f, copies: Math.max(1, Math.min(7, v)) })} testid="goal-copies-input" /></Field>
        <Field label="Date cible"><input type="date" className="inp" value={f.targetDate} onChange={(e) => setF({ ...f, targetDate: e.target.value })} data-testid="goal-date-input" /></Field>
        <button className="btn btn-primary" onClick={add} data-testid="add-goal-btn"><Plus size={15} /> Ajouter</button>
      </div>
      <div className="space-y-3">
        {gs.goals.length === 0 && <Empty testid="goals-empty">Aucun objectif. Les calculs tiennent compte du pity, de la garantie et des règles de la bannière.</Empty>}
        {gs.goals.map((g) => <GoalCard key={g.id} gameId={gameId} gs={gs} goal={g} />)}
      </div>
    </Section>
  );
}

export default function GoalsTab(props) {
  return <div className="space-y-5"><Goals {...props} /><Banners {...props} /></div>;
}
