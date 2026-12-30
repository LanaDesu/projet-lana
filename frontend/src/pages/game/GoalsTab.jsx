import { useState } from "react";
import { toast } from "sonner";
import { Play, Plus, Trash2, CheckCircle2, RotateCcw } from "lucide-react";
import { useStore } from "@/lib/store";
import { TIERS, GAMES } from "@/lib/games";
import { DATA } from "@/lib/planner";
import { goalCalc } from "@/lib/goals";
import { allBanners, phaseOf, itemCatalog } from "@/lib/bannerData";
import { addGoalFromItem, removeGoal, setOwned, findGoal, completeGoal, PRIORITIES, prio } from "@/lib/goalOps";
import { simulateSequence } from "@/lib/simulate";
import { ItemChip } from "@/pages/game/BannersTab";
import { fmtDate } from "@/lib/forecast";
import { Section, Field, NumInput, Gauge, Bar, Empty, pct, fmt } from "@/components/kit";
import { Portrait } from "@/components/GameLogo";

const DateTag = ({ kind }) => kind === "estimation" ? <span className="chip chip-bad !py-0">ESTIMATION</span> : kind === "leak" ? <span className="chip chip-warn !py-0">Leak</span> : kind === "officiel" ? <span className="chip chip-ok !py-0">Officiel</span> : kind === "cible" ? <span className="chip !py-0">Date cible</span> : null;

function GoalCard({ gameId, gs, goal }) {
  const { update } = useStore();
  const c = goalCalc(gameId, gs, goal);
  const setG = (fn) => update((s) => { fn(s.games[gameId].goals.find((x) => x.id === goal.id)); });
  const p = prio(goal.priority);
  return (
    <div className="rounded-xl border p-4" style={{ borderColor: goal.priority === "absolue" ? "var(--accent)" : "var(--line)", opacity: goal.owned ? 0.7 : 1 }} data-testid={`goal-card-${goal.id}`}>
      <div className="flex gap-4 items-start flex-wrap md:flex-nowrap">
        <Portrait game={gameId} name={goal.name} size={86} rarity={5} fallback={null} />
        <Gauge value={goal.owned ? 1 : c.progress} size={86} sub={goal.owned ? "possédé" : "vers la moyenne"} testid={`goal-gauge-${goal.id}`} />
        <div className="flex-1 min-w-0">
          <div className="flex items-center gap-2 flex-wrap">
            <div className="font-display text-lg font-semibold truncate">{goal.name}</div>
            <span className={`chip ${p.cls}`}>{p.label}</span>
            {goal.owned && <span className="chip chip-ok">Possédé</span>}
            {goal.planId && <span className="chip">Plan de préparation lié</span>}
            {goal.rarity === 4 && <span className="chip chip-warn" title="Les calculs modélisent l'obtention d'un 5★ vedette">Calcul 5★ : non adapté aux 4★</span>}
            <div className="flex-1" />
            <button className="btn btn-sm btn-primary" onClick={() => { update((s) => completeGoal(s, gameId, goal.id)); toast.success(`Objectif « ${goal.name} » accompli`); }} data-testid={`complete-goal-${goal.id}`}><CheckCircle2 size={14} /> Objectif accompli</button>
            <button className="btn btn-ghost btn-sm btn-danger" onClick={() => update((s) => removeGoal(s, gameId, goal.id))} data-testid={`delete-goal-${goal.id}`}><Trash2 size={14} /></button>
          </div>
          <div className="grid grid-cols-2 md:grid-cols-5 gap-2 mt-2 items-end">
            <Field label="Priorité"><select className="inp" value={goal.priority} onChange={(e) => setG((g) => { g.priority = e.target.value; })} data-testid={`goal-priority-${goal.id}`}>{PRIORITIES.map((x) => <option key={x.id} value={x.id}>{x.label}</option>)}</select></Field>
            <Field label="Prochaine bannière (auto)"><div className="inp !h-auto text-xs truncate" title="Déterminée automatiquement d'après le nom du personnage" data-testid={`goal-banner-${goal.id}`}>{c.banner ? (c.banner.permanent ? "Bannière permanente" : `${phaseOf(c.banner) === "current" ? "En cours" : "Sortie"} · ${fmtDate(c.banner.start)}${c.banner.version ? ` · v${c.banner.version}` : ""}`) : "Aucune annoncée"}</div></Field>
            <Field label="Date cible"><input type="date" className="inp" value={goal.targetDate || ""} onChange={(e) => setG((g) => { g.targetDate = e.target.value; })} data-testid={`goal-edit-date-${goal.id}`} /></Field>
            <Field label="Exemplaires voulus"><NumInput min={1} max={7} value={goal.copies || 1} onChange={(v) => setG((g) => { g.copies = Math.max(1, v); })} testid={`goal-edit-copies-${goal.id}`} /></Field>
            <label className="flex items-center gap-2 text-sm pb-2"><input type="checkbox" checked={!!goal.owned} onChange={(e) => update((s) => setOwned(s, gameId, goal.name, e.target.checked))} data-testid={`goal-owned-${goal.id}`} /> Déjà possédé</label>
          </div>
          <div className="grid grid-cols-2 md:grid-cols-5 gap-2 mt-3 text-sm">
            <div><div className="label">Disponibles</div><div className="font-display text-xl font-bold accent" data-testid={`goal-available-${goal.id}`}>{c.available}</div></div>
            <div><div className="label">Moyenne</div><div className="font-display text-xl font-bold">{c.stats.expected}</div></div>
            <div><div className="label">90 % de chances</div><div className="font-display text-xl font-bold">{c.stats.p90}</div></div>
            <div><div className="label">Pire cas</div><div className="font-display text-xl font-bold">{c.stats.worst ?? "aucun"}</div></div>
            <div><div className="label">Date</div><div className="text-sm font-semibold">{c.date ? fmtDate(c.date) : "—"} <DateTag kind={c.dateKind} /></div><div className="text-xs muted">{c.days != null ? (c.days >= 0 ? `J-${c.days}` : `il y a ${-c.days} j`) : ""}</div></div>
          </div>
          <div className="mt-3 grid grid-cols-1 md:grid-cols-2 gap-2 text-sm" data-testid={`goal-cost-${goal.id}`}>
            <div className="rounded-lg p-2.5" style={{ background: "color-mix(in srgb, var(--accent) 8%, transparent)" }}>
              <div className="label">Coût moyen · {goal.copies || 1} ex.</div>
              <div><b className="font-display text-lg accent" data-testid={`goal-cost-avg-${goal.id}`}>{fmt(c.cost.avg)}</b> {c.currency} <span className="muted text-xs">({c.stats.expected} inv.)</span></div>
              <div className="text-xs muted">Il vous manque <b data-testid={`goal-missing-avg-${goal.id}`}>{fmt(c.cost.missingAvg)}</b> {c.currency}</div>
            </div>
            <div className="rounded-lg p-2.5" style={{ background: "color-mix(in srgb, var(--text) 4%, transparent)" }}>
              <div className="label">Pire cas (garanti)</div>
              {c.cost.worst == null ? <div className="text-xs muted" data-testid={`goal-cost-worst-${goal.id}`}>Aucune garantie sur la bannière permanente : ce personnage n'est jamais assuré (coût moyen calculé sur sa part du pool 5★).</div> : <>
              <div><b className="font-display text-lg" data-testid={`goal-cost-worst-${goal.id}`}>{fmt(c.cost.worst)}</b> {c.currency} <span className="muted text-xs">({c.stats.worst} inv.)</span></div>
              <div className="text-xs muted">Il vous manque <b>{fmt(c.cost.missingWorst)}</b> {c.currency}</div></>}
            </div>
          </div>
          <div className="mt-2 text-xs muted">
            Pity actuelle {gs.pity[c.rules.key]?.count || 0}{gs.pity[c.rules.key]?.guaranteed ? " (garanti)" : ""} · restant <b data-testid={`goal-remaining-${goal.id}`}>{c.remaining}</b> inv. · chance actuelle <b>{pct(c.probNow)}</b>
          </div>
          {c.atDate && (
            <div className="mt-3 grid grid-cols-3 gap-2">
              {TIERS.map((t) => (
                <div key={t.id} className="rounded-lg p-2" style={{ background: "color-mix(in srgb, var(--text) 4%, transparent)" }}>
                  <div className="text-[10px] muted uppercase">{t.label} · J-{c.days}</div>
                  <div className="text-sm"><b>{c.atDate[t.id].pulls}</b> inv. · <span className="accent">{pct(c.atDate[t.id].prob)}</span></div>
                  <Bar value={c.atDate[t.id].prob} />
                </div>
              ))}
            </div>
          )}
        </div>
      </div>
    </div>
  );
}

function AddGoal({ gameId, gs }) {
  const { update } = useStore();
  const catalog = [...itemCatalog(gs).filter((i) => i.rarity === 5), ...(GAMES[gameId].noHistory ? DATA[gameId].CHARACTERS : [])];
  const [name, setName] = useState("");
  const [kind, setKind] = useState("char");
  const add = () => {
    const n = name.trim();
    if (!n) return toast.error("Indiquez un nom");
    const item = catalog.find((i) => i.name.toLowerCase() === n.toLowerCase()) || { id: n.toLowerCase().replace(/\W+/g, "-"), name: n, rarity: 5, kind };
    const upcoming = allBanners(gs).find((b) => ["current", "upcoming"].includes(phaseOf(b)) && b.items.some((i) => i.name === item.name))
      || allBanners(gs).find((b) => b.permanent && b.items.some((i) => i.name === item.name));
    if (findGoal(gs, item.name)) return toast.error("Cet objectif existe déjà");
    update((s) => { addGoalFromItem(s, gameId, item, upcoming); });
    toast.success("Objectif enregistré");
    setName("");
  };
  return (
    <div className="flex gap-2 flex-wrap items-end">
      <Field label="Personnage ou arme"><input className="inp !w-72" list={`catalog-${gameId}`} value={name} onChange={(e) => setName(e.target.value)} placeholder="Nom (suggestions depuis les bannières)" data-testid="goal-name-input" /></Field>
      <datalist id={`catalog-${gameId}`}>{catalog.map((i) => <option key={i.id + i.name} value={i.name} />)}</datalist>
      <Field label="Type"><select className="inp !w-36" value={kind} onChange={(e) => setKind(e.target.value)} data-testid="goal-kind-select"><option value="char">Personnage</option><option value="weapon">{gameId === "hsr" ? "Cône" : "Arme"}</option></select></Field>
      <button className="btn btn-primary" onClick={add} data-testid="add-goal-btn"><Plus size={15} /> Ajouter</button>
      <span className="text-xs muted pb-2">Astuce : ajoutez-les aussi directement depuis l'onglet Bannières.</span>
    </div>
  );
}

function Comparison({ gameId, gs, goals }) {
  const rows = goals.map((g) => ({ g, c: goalCalc(gameId, gs, g) }));
  return (
    <Section title="Comparaison des objectifs" testid="goals-comparison">
      <div className="overflow-x-auto">
        <table className="w-full text-sm">
          <thead><tr className="text-left">{["Objectif", "Priorité", "Date de bannière", "Dernière apparition", "Nécessaire (moy. / 90 %) · coût moy. / pire cas", "Disponible", "Chances à la date"].map((h) => <th key={h} className="label py-2 pr-3">{h}</th>)}</tr></thead>
          <tbody>{rows.map(({ g, c }) => (
            <tr key={g.id} className="border-t" style={{ borderColor: "var(--line)" }} data-testid={`compare-row-${g.id}`}>
              <td className="py-2.5 font-semibold">{g.name}{g.owned && <span className="chip chip-ok !py-0 ml-1">Possédé</span>}</td>
              <td><span className={`chip ${prio(g.priority).cls}`}>{prio(g.priority).label}</span></td>
              <td>{c.date ? fmtDate(c.date) : "—"} <DateTag kind={c.dateKind} /></td>
              <td className="text-xs">{c.hist ? `${fmtDate(c.hist.last.end || c.hist.last.start)}${c.hist.sinceLast != null ? ` (${c.hist.sinceLast} j)` : ""}` : "—"}</td>
              <td className="font-mono">{c.stats.expected} / {c.stats.p90} inv.<div className="text-[11px] muted">{fmt(c.cost.avg)} / {fmt(c.cost.worst)} {c.currency}</div></td>
              <td className="font-mono">{c.available}</td>
              <td>{c.atDate ? <span className="accent font-semibold">{pct(c.atDate.normal.prob)}</span> : <span className="muted text-xs">date requise</span>}</td>
            </tr>
          ))}</tbody>
        </table>
      </div>
    </Section>
  );
}

function Simulation({ gameId, game, gs, goals }) {
  const [tier, setTier] = useState("normal");
  const [run, setRun] = useState(null);
  const dated = goals.filter((g) => !g.owned).map((g) => { const c = goalCalc(gameId, gs, g); return { ...g, date: c.date, rules: c.rules }; }).filter((g) => g.date);
  const sig = JSON.stringify([tier, dated, gs.resources, gs.pity, gs.income, gs.bannerRules]);
  const res = run && run.sig === sig ? run.res : null;
  const setRes = (r) => setRun(r ? { sig, res: r } : null);
  return (
    <Section title="Simulation sur plusieurs bannières successives" testid="goals-simulation"
      right={<div className="flex gap-2"><select className="inp !w-36" value={tier} onChange={(e) => { setTier(e.target.value); setRes(null); }} data-testid="sim-tier">{TIERS.map((t) => <option key={t.id} value={t.id}>{t.label}</option>)}</select>
        <button className="btn btn-primary" disabled={dated.length === 0} onClick={() => setRes(simulateSequence(gs, game, dated, tier))} data-testid="run-sim-btn"><Play size={14} /> Simuler</button></div>}>
      <p className="text-xs muted mb-3">2 000 tirages simulés selon les règles du jeu (pity, soft pity, 50/50 et garantie conservés d'une bannière à l'autre). Les invocations utilisées pour un objectif ne sont plus disponibles pour les suivants. Objectifs datés et non possédés : {dated.length}.</p>
      {!res ? <Empty>Lancez la simulation pour voir vos chances d'obtenir chaque objectif dans l'ordre chronologique.</Empty> : (
        <div className="space-y-2" data-testid="sim-results">
          {res.rows.map((r, k) => (
            <div key={r.goal.id} className="grid grid-cols-[24px_1fr_120px_140px_160px] gap-3 items-center text-sm">
              <span className="font-display font-bold accent">{k + 1}</span>
              <span className="font-semibold truncate">{r.goal.name} <span className="text-xs muted">· {fmtDate(r.goal.date)}</span></span>
              <span className="text-xs muted">{r.budget} inv. cumulées</span>
              <span className="text-xs muted">~{r.avgSpent} utilisées en moy.</span>
              <div><div className="flex justify-between text-xs"><span>Chance</span><b className="accent">{pct(r.prob)}</b></div><Bar value={r.prob} /></div>
            </div>
          ))}
          <div className="text-sm pt-2 border-t" style={{ borderColor: "var(--line)" }}>Probabilité de <b>tout</b> obtenir : <b className="accent" data-testid="sim-all">{pct(res.all)}</b></div>
        </div>
      )}
    </Section>
  );
}

function Upcoming({ gameId, gs }) {
  const seen = new Set();
  const rows = allBanners(gs).filter((b) => ["current", "upcoming", "unknown", "permanent"].includes(phaseOf(b)))
    .flatMap((b) => b.items.filter((i) => i.rarity === 5).map((i) => ({ i, b }))).filter(({ i }) => !seen.has(i.name) && seen.add(i.name));
  if (!rows.length) return null;
  const label = (b) => (phaseOf(b) === "permanent" ? "Permanent" : phaseOf(b) === "current" ? "En cours" : b.start ? `${fmtDate(b.start)}${b.dateEstimated || b.status === "estimation" ? " · ESTIMATION" : ""}` : "Date inconnue");
  return (
    <Section title="Personnages et objets disponibles ou à venir" testid="goals-upcoming">
      <p className="text-xs muted mb-3">Bannières en cours, annoncées et permanente : cliquez sur + pour suivre un personnage, ✓ s'il est déjà possédé.</p>
      <div className="flex flex-wrap gap-2">{rows.map(({ i, b }) => (
        <div key={i.name} className="flex flex-col gap-1"><ItemChip gameId={gameId} gs={gs} item={i} banner={b} /><span className="text-[10px] muted pl-1">{label(b)}</span></div>
      ))}</div>
    </Section>
  );
}

export default function GoalsTab(props) {
  const { gs } = props;
  const { update } = useStore();
  const done = gs.goals.filter((g) => g.done).sort((a, b) => (b.doneAt || "").localeCompare(a.doneAt || ""));
  const goals = gs.goals.filter((g) => !g.done).sort((a, b) => prio(a.priority).rank - prio(b.priority).rank || (a.owned - b.owned));
  return (
    <div className="space-y-5">
      <Upcoming {...props} />
      <Section title="Mes objectifs" testid="goals-section">
        <AddGoal {...props} />
        <div className="space-y-3 mt-4">
          {goals.length === 0 && <Empty testid="goals-empty">Aucun objectif. Sélectionnez des personnages depuis l'onglet Bannières ou ajoutez-les ici.</Empty>}
          {goals.map((g) => <GoalCard key={g.id} {...props} goal={g} />)}
        </div>
      </Section>
      {done.length > 0 && (
        <Section title={`Objectifs accomplis · ${done.length}`} testid="goals-done">
          <div className="space-y-1.5">{done.map((g) => (
            <div key={g.id} className="flex items-center gap-3 text-sm py-1.5 border-b last:border-0" style={{ borderColor: "var(--line)" }} data-testid={`done-goal-${g.id}`}>
              <CheckCircle2 size={15} style={{ color: "var(--ok)" }} /><span className="flex-1 font-semibold">{g.name}</span>
              <span className="text-xs muted">{g.doneAt ? new Date(g.doneAt).toLocaleDateString("fr-FR") : ""}</span>
              <button className="btn btn-ghost btn-sm" onClick={() => update((s) => completeGoal(s, props.gameId, g.id, false))} data-testid={`restore-goal-${g.id}`}><RotateCcw size={13} /> Réactiver</button>
              <button className="btn btn-ghost btn-sm btn-danger" onClick={() => update((s) => removeGoal(s, props.gameId, g.id))}><Trash2 size={13} /></button>
            </div>
          ))}</div>
        </Section>
      )}
      {goals.length > 1 && <Comparison {...props} goals={goals} />}
      {goals.length > 0 && <Simulation {...props} goals={goals} />}
    </div>
  );
}
