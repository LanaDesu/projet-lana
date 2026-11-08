import { Trash2 } from "lucide-react";
import { useStore } from "@/lib/store";
import { setOwned } from "@/lib/goalOps";
import { getHsrPack } from "@/lib/hsrPack";
import { Portrait } from "@/components/GameLogo";
import { putMedia, mediaKey } from "@/lib/media";
import { toast } from "sonner";
import { planItems, planProgress } from "@/lib/planner";
import { LEVELS } from "@/data/genshin";
import { Section, Avatar, Gauge, Field, NumInput } from "@/components/kit";
import { Checklist, Farming, Recommendations, ForecastLink } from "@/pages/game/PlanParts";

function PortraitButton({ gameId, name }) {
  return (
    <label className="text-[10px] muted cursor-pointer hover:underline" data-testid="portrait-upload">
      Portrait officiel
      <input type="file" accept="image/*" hidden onChange={async (e) => { const f = e.target.files?.[0]; e.target.value = ""; if (!f || !name) return; try { await putMedia(mediaKey(gameId, "char", name), f); toast.success("Portrait enregistré"); } catch (err) { toast.error(err.message); } }} />
    </label>
  );
}

function Targets({ gameId, plan, set }) {
  const g = gameId === "genshin" && !plan.customChar;
  const hc = gameId === "hsr" ? getHsrPack()?.chars[plan.charId] : null;
  const talentNames = g ? ["Attaque normale", "Compétence", "Déchaînement"] : hc ? hc.trees.filter((t) => t.max > 1).map((t, k) => `${t.name || ['Attaque normale', 'Compétence', 'Ultime', 'Talent'][k] || 'Compétence ' + (k + 1)} (max ${t.max})`) : ["Compétence 1", "Compétence 2", "Compétence 3"];
  const lvl = (side) => g ? (
    <select className="inp" value={plan[side].level} onChange={(e) => set((p) => { p[side].level = e.target.value; })} data-testid={`plan-${side}-level`}>
      {LEVELS.map((l) => <option key={l.id} value={l.id}>Niv. {l.lv}{l.id.endsWith("+") ? " (élevé)" : ""}</option>)}
    </select>
  ) : hc ? (
    <select className="inp" value={plan[side].level} onChange={(e) => set((p) => { p[side].level = Number(e.target.value); })} data-testid={`plan-${side}-level`}>
      {[0, 1, 2, 3, 4, 5, 6].map((i) => <option key={i} value={i}>Élévation {i} (niv. max {20 + 10 * i})</option>)}
    </select>
  ) : <NumInput value={plan[side].level} onChange={(v) => set((p) => { p[side].level = v; })} testid={`plan-${side}-level`} />;
  return (
    <Section title="Objectifs de progression" testid="plan-targets">
      <div className="grid grid-cols-[140px_1fr_1fr] gap-x-3 gap-y-2 items-center text-sm">
        <span /><span className="label">Actuel</span><span className="label">Cible</span>
        <span className="font-semibold">Niveau</span>{lvl("current")}{lvl("target")}
        {talentNames.map((n, i) => (
          <div key={n} className="contents">
            <span className="font-semibold">{n}</span>
            <NumInput min={1} max={10} value={plan.current.talents[i] ?? 1} testid={`plan-cur-talent-${i}`} onChange={(v) => set((p) => { p.current.talents[i] = Math.max(1, Math.min(10, v)); if ((p.target.talents[i] ?? 10) < p.current.talents[i]) p.target.talents[i] = p.current.talents[i]; })} />
            <NumInput min={1} max={10} value={plan.target.talents[i] ?? 10} testid={`plan-tgt-talent-${i}`} onChange={(v) => set((p) => { p.target.talents[i] = Math.max(p.current.talents[i] ?? 1, Math.min(10, v)); })} />
          </div>
        ))}
        {hc && <><span className="font-semibold">Traces mineures</span>
          <label className="text-sm flex items-center gap-2"><input type="checkbox" checked={!!plan.current.minor} onChange={(e) => set((p) => { p.current.minor = e.target.checked; })} /> Déjà débloquées</label>
          <label className="text-sm flex items-center gap-2"><input type="checkbox" checked={!!plan.target.minor} onChange={(e) => set((p) => { p.target.minor = e.target.checked; })} data-testid="plan-minor" /> Toutes</label></>}
        <span className="font-semibold">{gameId === "hsr" ? "Cône de lumière" : "Arme"}</span>
        <input className="inp" value={plan.current.weapon} placeholder="Actuelle" onChange={(e) => set((p) => { p.current.weapon = e.target.value; })} data-testid="plan-cur-weapon" />
        <input className="inp" value={plan.target.weapon} placeholder="Visée" onChange={(e) => set((p) => { p.target.weapon = e.target.value; })} data-testid="plan-tgt-weapon" />
        <span className="font-semibold">Niv. arme</span>
        <NumInput value={plan.current.weaponLevel} onChange={(v) => set((p) => { p.current.weaponLevel = v; })} />
        <NumInput value={plan.target.weaponLevel} onChange={(v) => set((p) => { p.target.weaponLevel = v; })} />
        <span className="font-semibold">Équipements</span>
        <input className="inp col-span-2" value={plan.target.gear} placeholder="Set et statistiques recherchés" onChange={(e) => set((p) => { p.target.gear = e.target.value; })} data-testid="plan-gear" />
      </div>
      {g && <p className="text-[11px] muted mt-3">Les coûts d'arme ne sont pas inclus dans la base vérifiée : ajoutez-les dans la checklist si besoin.</p>}
    </Section>
  );
}

export default function PlanDetail({ gameId, game, gs, plan }) {
  const { update } = useStore();
  const set = (fn) => update((s) => { fn(s.games[gameId].plans.find((p) => p.id === plan.id)); });
  const { char, items, meta } = planItems(gameId, plan);
  const prog = planProgress(items, gs.inventory, plan);
  return (
    <div className="space-y-5 min-w-0" data-testid="plan-detail">
      <div className="panel panel-accent p-5 relative overflow-hidden">
        <div className="glow-bg" />
        <div className="relative flex items-center gap-5 flex-wrap">
          <div className="flex flex-col items-center gap-1">
            <Portrait game={gameId} name={char?.name} size={76} fallback={<Avatar name={char?.name} element={char?.element} size={76} />} />
            <PortraitButton gameId={gameId} name={char?.name} />
          </div>
          <div className="flex-1 min-w-0">
            <div className="flex items-center gap-2 flex-wrap">
              <h2 className="font-display text-2xl font-bold" data-testid="plan-char-name">{char?.name}</h2>
              {char?.rarity && <span className="chip chip-accent">{"★".repeat(char.rarity)}</span>}
            </div>
            <div className="flex gap-2 flex-wrap mt-2">
              {[char?.element, char?.weapon, char?.role].filter(Boolean).map((x) => <span key={x} className="chip">{x}</span>)}
              {char?.book && <span className="chip">Livres : {char.book}</span>}
            </div>
            <div className="flex items-center gap-4 mt-3 text-sm">
              <label className="flex items-center gap-2 cursor-pointer"><input type="checkbox" checked={plan.owned} onChange={(e) => { const v = e.target.checked; if (char?.name) update((s) => setOwned(s, gameId, char.name, v)); set((p) => { p.owned = v; }); }} data-testid="plan-owned-toggle" /> Je possède ce personnage</label>
              <span className="text-[11px] muted">Données {meta.version} · {meta.updated}</span>
            </div>
          </div>
          <Gauge value={prog} size={96} sub="progression" testid="plan-progress-gauge" />
          <button className="btn btn-ghost btn-sm btn-danger" data-testid="delete-plan-btn" onClick={() => update((s) => { const g = s.games[gameId]; g.plans = g.plans.filter((p) => p.id !== plan.id); g.goals.forEach((x) => { if (x.planId === plan.id) x.planId = ""; }); })}><Trash2 size={14} /></button>
        </div>
      </div>
      <div className="grid grid-cols-1 2xl:grid-cols-2 gap-5">
        <Targets gameId={gameId} plan={plan} set={set} />
        <ForecastLink gameId={gameId} game={game} gs={gs} plan={plan} items={items} set={set} />
      </div>
      <Checklist gameId={gameId} gs={gs} plan={plan} items={items} set={set} />
      <div className="grid grid-cols-1 2xl:grid-cols-2 gap-5">
        <Farming gameId={gameId} game={game} gs={gs} plan={plan} items={items} />
        <Recommendations gameId={gameId} plan={plan} set={set} />
      </div>
    </div>
  );
}
