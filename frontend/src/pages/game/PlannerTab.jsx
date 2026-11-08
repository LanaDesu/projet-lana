import { useState } from "react";
import { toast } from "sonner";
import { Plus, UserPlus } from "lucide-react";
import { useStore, uid } from "@/lib/store";
import { DATA, planItems, planProgress, defaultPlan } from "@/lib/planner";
import { Section, Avatar, Bar, Empty, Field, pct } from "@/components/kit";
import PlanDetail from "@/pages/game/PlanDetail";
import { Portrait } from "@/components/GameLogo";
import { useHsrPack, loadHsrPack } from "@/lib/hsrPack";

function AddPlan({ gameId, gs, onAdded }) {
  const { update } = useStore();
  const pack = useHsrPack();
  const db = gameId === "hsr" && pack ? { CHARACTERS: Object.values(pack.chars).sort((a, b) => a.name.localeCompare(b.name)) } : DATA[gameId];
  const [charId, setCharId] = useState(db.CHARACTERS[0]?.id || "");
  const [custom, setCustom] = useState({ name: "", element: "", role: "" });
  const free = db.CHARACTERS.filter((c) => !gs.plans.some((p) => p.charId === c.id));
  const valid = free.some((c) => c.id === charId) ? charId : free[0]?.id || "";
  const add = (plan) => { update((s) => { s.games[gameId].plans.push(plan); }); onAdded(plan.id); setCharId(free.find((c) => c.id !== plan.charId)?.id || ""); toast.success("Personnage ajouté au planificateur"); };
  return (
    <div className="space-y-3">
      <Field label="Depuis la base de données">
        <div className="flex gap-2">
          <select className="inp" value={valid} onChange={(e) => setCharId(e.target.value)} data-testid="planner-char-select">
            {db.CHARACTERS.map((c) => <option key={c.id} value={c.id} disabled={gs.plans.some((p) => p.charId === c.id)}>{c.name}{c.rarity ? ` (${c.rarity}★)` : ""}</option>)}
          </select>
          <button className="btn btn-primary" disabled={!valid} style={{ opacity: valid ? 1 : 0.4 }} onClick={() => valid && add(defaultPlan(gameId, valid))} data-testid="planner-add-btn"><Plus size={15} /></button>
        </div>
      </Field>
      <details className="text-sm">
        <summary className="cursor-pointer muted text-xs">Personnage absent de la base ? Ajouter manuellement</summary>
        <div className="grid grid-cols-3 gap-2 mt-2">
          <input className="inp" placeholder="Nom" value={custom.name} onChange={(e) => setCustom({ ...custom, name: e.target.value })} data-testid="custom-char-name" />
          <input className="inp" placeholder="Élément" value={custom.element} onChange={(e) => setCustom({ ...custom, element: e.target.value })} />
          <input className="inp" placeholder="Rôle" value={custom.role} onChange={(e) => setCustom({ ...custom, role: e.target.value })} />
        </div>
        <button className="btn btn-sm mt-2" data-testid="custom-char-add" onClick={() => { if (!custom.name) return; const id = `custom-${uid()}`; add(defaultPlan(gameId, id, { id, ...custom, rarity: null, weapon: "—" })); setCustom({ name: "", element: "", role: "" }); }}><UserPlus size={13} /> Ajouter</button>
      </details>
    </div>
  );
}

function HsrLoading() {
  const [err, setErr] = useState("");
  return (
    <div className="text-xs mb-3 p-2 rounded-lg border" style={{ borderColor: "var(--line)" }} data-testid="hsr-pack-status">
      {err ? <span style={{ color: "var(--bad)" }}>Base HSR indisponible : {err}</span> : <span className="muted">Chargement de la base de données HSR (StarRailRes)…</span>}
      <button className="btn btn-sm ml-2" onClick={() => { setErr(""); loadHsrPack(true).catch((e) => setErr(e.message)); }} data-testid="hsr-pack-retry">Réessayer</button>
    </div>
  );
}

export default function PlannerTab({ gameId, game, gs }) {
  const [sel, setSel] = useState(gs.plans[0]?.id || null);
  const plan = gs.plans.find((p) => p.id === sel) || gs.plans[0];
  const pack = useHsrPack();
  const meta = gameId === "hsr" && pack ? { version: "actuelle", updated: new Date(pack.updatedAt).toLocaleDateString("fr-FR"), source: pack.source, costsVerified: true } : DATA[gameId].META;
  return (
    <div className="grid grid-cols-1 xl:grid-cols-[320px_1fr] gap-5">
      <div className="space-y-5">
        <Section title="Mes personnages" testid="planner-list">
          {gameId === "hsr" && !pack && <HsrLoading />}
          <AddPlan gameId={gameId} gs={gs} onAdded={setSel} />
          <div className="space-y-2 mt-4">
            {gs.plans.length === 0 && <Empty>Sélectionnez un personnage pour générer son plan de développement.</Empty>}
            {gs.plans.map((p) => {
              const { char, items } = planItems(gameId, p);
              const prog = planProgress(items, gs.inventory, p);
              return (
                <button key={p.id} onClick={() => setSel(p.id)} data-testid={`plan-item-${p.id}`}
                  className={`w-full flex items-center gap-3 p-2.5 rounded-xl border text-left transition-colors ${plan?.id === p.id ? "" : "hover:bg-white/5"}`}
                  style={{ borderColor: plan?.id === p.id ? "var(--accent)" : "var(--line)" }}>
                  <Portrait game={gameId} name={char?.name} size={40} fallback={<Avatar name={char?.name} element={char?.element} size={40} />} />
                  <div className="flex-1 min-w-0">
                    <div className="flex items-center gap-2"><span className="font-semibold text-sm truncate">{char?.name}</span><span className={`chip ${p.owned ? "chip-ok" : "chip-accent"}`}>{p.owned ? "Possédé" : "Souhaité"}</span></div>
                    <div className="flex items-center gap-2 mt-1.5"><div className="flex-1"><Bar value={prog} /></div><span className="text-[11px] muted">{pct(prog)}</span></div>
                  </div>
                </button>
              );
            })}
          </div>
        </Section>
        <div className="panel p-4 text-xs muted space-y-1" data-testid="data-meta">
          <div className="label">Base de données</div>
          <div>Version du jeu : <b>{meta.version}</b> · mise à jour : <b>{meta.updated}</b></div>
          <div>{meta.source}</div>
          {meta.costsVerified === false && <div className="chip chip-warn mt-1">Coûts non inclus : saisie manuelle</div>}
        </div>
      </div>
      {plan ? <PlanDetail key={plan.id} gameId={gameId} game={game} gs={gs} plan={plan} /> : <Empty>Aucun plan sélectionné.</Empty>}
    </div>
  );
}
