import { useState } from "react";
import { CalendarCheck, CheckCircle2, Clock, Gem, Hammer, Plus, Swords, Trash2, XCircle } from "lucide-react";
import { useStore, uid } from "@/lib/store";
import { DATA, DAY_NAMES, farmingPlan, ownedOf } from "@/lib/planner";
import { goalCalc } from "@/lib/goals";
import { pullStats, probWithin } from "@/lib/gachaMath";
import { daysUntil, project } from "@/lib/forecast";
import { Section, NumInput, Empty, fmt, pct, Tip } from "@/components/kit";
import { ItemIcon } from "@/components/GameLogo";

export function Checklist({ gameId, gs, plan, items, set }) {
  const { update } = useStore();
  const [f, setF] = useState({ name: "", qty: 0, category: "Arme", source: "", energyPerRun: 0, yieldPerRun: 0 });
  const tpl = DATA[gameId].TEMPLATE;
  const cats = [...new Set(items.map((i) => i.category))];
  const addCustom = (it) => set((p) => { p.custom.push({ id: uid(), ...it }); });
  return (
    <Section title="Fiche de préparation — matériaux" testid="plan-checklist"
      right={<div className="flex gap-2">{tpl && <button className="btn btn-sm" data-testid="load-template-btn" onClick={() => tpl.forEach((t) => addCustom({ ...t, qty: 0, yieldPerRun: 0, energyPerRun: t.energyPerRun || 0 }))}>Charger le modèle de catégories</button>}</div>}>
      {!["genshin", "hsr"].includes(gameId) && <p className="text-xs mb-3" style={{ color: "var(--warn)" }}>Aucune base de données fiable n'existe pour ce jeu : renseignez les quantités depuis le jeu. Rien n'est inventé.</p>}
      {gameId === "hsr" && <p className="text-xs mb-3 muted">Coûts calculés automatiquement depuis les données du jeu (StarRailRes). EXP de personnage et cône de lumière non inclus : ajoutez-les si besoin.</p>}
      {items.length === 0 && <Empty testid="checklist-empty">Aucun matériau. {gameId === "genshin" ? "Augmentez vos cibles de niveau ou d'aptitudes." : "Chargez le modèle ou ajoutez vos matériaux."}</Empty>}
      {cats.map((cat) => (
        <div key={cat} className="mb-4">
          <div className="label mb-2">{cat}</div>
          <div className="space-y-1">
            {items.filter((i) => i.category === cat).map((i) => {
              const owned = ownedOf(i, gs.inventory, plan);
              const missing = Math.max(0, i.qty - owned);
              return (
                <div key={i.id} className="grid grid-cols-[auto_1fr_100px_110px_90px_auto] gap-3 items-center py-1.5 px-2 rounded-lg hover:bg-white/5" data-testid={`mat-row-${i.id}`}>
                  <input type="checkbox" checked={i.qty > 0 && missing === 0} onChange={(e) => set((p) => { if (e.target.checked) p.checked[i.id] = i.qty; else delete p.checked[i.id]; })} data-testid={`mat-check-${i.id}`} />
                  <div className="min-w-0">
                    <div className={`text-sm font-medium truncate flex items-center gap-1.5 ${missing === 0 && i.qty > 0 ? "line-through muted" : ""}`}><ItemIcon game={gameId} name={i.name} src={i.icon} />{i.display || i.name}</div>
                    <div className="text-[11px] muted truncate">{i.src?.where || "—"} {!i.verified && <span className="chip chip-warn ml-1 !py-0">saisie manuelle</span>}</div>
                  </div>
                  {i.custom ? <NumInput value={i.qty} onChange={(v) => set((p) => { p.custom.find((c) => c.id === i.id).qty = v; })} testid={`mat-req-${i.id}`} />
                    : <div className="text-sm font-mono text-right" data-testid={`mat-req-${i.id}`}>{fmt(i.qty)}</div>}
                  <NumInput value={gs.inventory[i.invKey] || 0} testid={`mat-owned-${i.id}`} onChange={(v) => update((s) => { s.games[gameId].inventory[i.invKey] = v; })} />
                  <div className={`text-sm font-mono text-right ${missing ? "" : "muted"}`} style={{ color: missing ? "var(--bad)" : undefined }} data-testid={`mat-missing-${i.id}`}>{missing ? `-${fmt(missing)}` : "OK"}</div>
                  {i.custom ? <button className="btn btn-ghost btn-sm btn-danger" onClick={() => set((p) => { p.custom = p.custom.filter((c) => c.id !== i.id); })}><Trash2 size={13} /></button> : <span className="w-8" />}
                </div>
              );
            })}
          </div>
        </div>
      ))}
      <div className="text-[11px] muted mb-2">Colonnes : requis · possédé (inventaire partagé entre personnages) · manquant. L'inventaire Genshin n'est pas converti automatiquement entre tiers (sauf estimation du farming).</div>
      <details className="mt-2">
        <summary className="cursor-pointer text-sm font-semibold accent">Ajouter un matériau (arme, équipement…)</summary>
        <div className="grid grid-cols-2 md:grid-cols-7 gap-2 mt-3 items-end">
          <input className="inp md:col-span-2" placeholder="Nom" value={f.name} onChange={(e) => setF({ ...f, name: e.target.value })} data-testid="custom-mat-name" />
          <NumInput value={f.qty} onChange={(v) => setF({ ...f, qty: v })} placeholder="Qté" testid="custom-mat-qty" />
          <input className="inp" placeholder="Catégorie" value={f.category} onChange={(e) => setF({ ...f, category: e.target.value })} />
          <input className="inp" placeholder="Source / lieu" value={f.source} onChange={(e) => setF({ ...f, source: e.target.value })} />
          <div className="flex gap-1"><NumInput value={f.energyPerRun} onChange={(v) => setF({ ...f, energyPerRun: v })} title="Énergie par run" /><NumInput int={false} value={f.yieldPerRun} onChange={(v) => setF({ ...f, yieldPerRun: v })} title="Butin moyen par run" /></div>
          <button className="btn btn-primary" data-testid="custom-mat-add" onClick={() => { if (!f.name) return; addCustom(f); setF({ ...f, name: "", qty: 0 }); }}><Plus size={14} /> Ajouter</button>
        </div>
        <div className="text-[11px] muted mt-1">Les deux derniers champs (énergie / butin moyen par run) permettent d'estimer le temps de farming.</div>
      </details>
    </Section>
  );
}

export function Farming({ gameId, game, gs, plan, items }) {
  const today = new Date().getDay();
  const fp = farmingPlan(gameId, items, gs.inventory, plan, gs.energy.perDay, today, gs.energy.current);
  const week = Array.from({ length: 7 }, (_, k) => (today + k) % 7);
  return (
    <Section title="Guide de farming" testid="plan-farming"
      right={<span className="chip chip-accent" data-testid="farming-days">{items.length === 0 ? "Aucun matériau renseigné" : fp.tasks.length === 0 ? "Rien à farmer" : fp.days == null ? "Délai inconnu" : `~${fp.days} jour(s)`}</span>}>
      {items.length === 0 ? <Empty>Aucun matériau renseigné pour ce personnage.</Empty> : fp.tasks.length === 0 ? <Empty>Tous les matériaux sont réunis.</Empty> : (
        <>
          <div className="text-sm mb-3">{gs.energy.label} nécessaire : <b className="accent">{fmt(fp.energy)}</b> · disponible {fmt(gs.energy.current)} · +{gs.energy.perDay}/jour <Tip text="Rendements moyens = estimations communautaires (domaine niv. IV, boss niv. du monde 8). Ajustez via des matériaux personnalisés." /></div>
          <div className="space-y-2">
            {fp.tasks.map((t, k) => (
              <div key={k} className="flex items-start gap-3 p-3 rounded-xl border" style={{ borderColor: t.availableToday ? "var(--line)" : "color-mix(in srgb, var(--warn) 30%, transparent)" }} data-testid={`farm-task-${k}`}>
                <span className="font-display font-bold accent w-5">{k + 1}</span>
                <div className="flex-1 min-w-0">
                  <div className="text-sm font-semibold">{t.label} {t.miss ? <span className="muted font-normal">· {fmt(t.miss)} manquant(s)</span> : null}</div>
                  <div className="text-xs muted">{t.where}{t.runs ? ` · ~${t.runs} run(s)${t.energy ? ` · ${fmt(t.energy)} énergie` : ""}` : ""}{t.weeks ? ` · ${t.weeks} semaine(s) (1 récompense/boss/sem.)` : ""}{t.minDays ? ` · ≥ ${t.minDays} jour(s) selon la rotation` : ""}{t.unknown ? " · rendement inconnu" : ""}</div>
                  {t.days && <div className="flex gap-1 mt-1.5">{DAY_NAMES.map((d, i) => <span key={d} className={`chip !py-0 ${t.days.includes(i) ? "chip-accent" : ""}`} style={{ opacity: t.days.includes(i) ? 1 : 0.35 }}>{d}</span>)}</div>}
                </div>
                {t.warn ? <span className="chip chip-warn">Quantité limitée</span> : t.availableToday ? <span className="chip chip-ok">Aujourd'hui</span> : <span className="chip chip-warn" data-testid={`farm-unavailable-${k}`}>Pas aujourd'hui</span>}
              </div>
            ))}
          </div>
          <div className="label mt-5 mb-2">Planning des 7 prochains jours</div>
          <div className="grid grid-cols-7 gap-1.5">
            {week.map((d, k) => {
              const list = fp.tasks.filter((t) => !t.days || t.days.includes(d));
              return (
                <div key={k} className="rounded-lg p-2 text-[11px]" style={{ background: "color-mix(in srgb, var(--text) 4%, transparent)", outline: k === 0 ? "1px solid var(--accent)" : "none" }}>
                  <div className="font-semibold mb-1">{k === 0 ? "Auj." : DAY_NAMES[d]}</div>
                  {list.filter((t) => t.days).map((t) => <div key={t.label} className="accent truncate">Livres</div>)}
                  <div className="muted">{list.filter((t) => !t.days && t.energy).length} activité(s)</div>
                </div>
              );
            })}
          </div>
        </>
      )}
    </Section>
  );
}

export function Recommendations({ gameId, plan, set }) {
  const b = gameId === "genshin" ? DATA.genshin.BUILDS[plan.charId] : null;
  if (!b) return (
    <Section title="Recommandations" testid="plan-recos">
      <Empty>Aucune recommandation vérifiée disponible pour ce personnage. Utilisez le champ « Équipements » pour noter votre configuration.</Empty>
    </Section>
  );
  const bestOwned = b.weapons.find((w) => plan.ownedGear[w.name]);
  return (
    <Section title="Recommandations" testid="plan-recos" right={<span className="chip">Communautaires · v{DATA.genshin.META.version}</span>}>
      <div className="space-y-2">
        {b.weapons.map((w) => (
          <div key={w.name} className="p-3 rounded-xl border flex items-start gap-3" style={{ borderColor: bestOwned?.name === w.name ? "var(--accent)" : "var(--line)" }}>
            <Swords size={16} className="accent mt-0.5" />
            <div className="flex-1">
              <div className="text-sm font-semibold">{w.name} <span className="chip ml-1 !py-0">{w.tier}</span> {bestOwned?.name === w.name && <span className="chip chip-ok !py-0">Meilleure option possédée</span>}</div>
              <div className="text-xs muted mt-0.5">{w.why}</div>
            </div>
            <label className="text-xs flex items-center gap-1.5 cursor-pointer"><input type="checkbox" checked={!!plan.ownedGear[w.name]} onChange={(e) => set((p) => { p.ownedGear[w.name] = e.target.checked; })} data-testid={`own-gear-${w.tier}`} /> Possédée</label>
          </div>
        ))}
      </div>
      <div className="p-3 rounded-xl mt-3 text-sm space-y-1" style={{ background: "color-mix(in srgb, var(--text) 4%, transparent)" }}>
        <div className="flex items-center gap-2 font-semibold"><Gem size={15} className="accent" /> {b.artifacts.set}</div>
        <div className="text-xs"><span className="muted">Stats principales :</span> {b.artifacts.main}</div>
        <div className="text-xs"><span className="muted">Stats secondaires :</span> {b.artifacts.subs}</div>
      </div>
    </Section>
  );
}

const Check = ({ ok, children, testid }) => (
  <div className="flex items-start gap-2.5 text-sm" data-testid={testid}>
    {ok == null ? <Clock size={16} className="muted mt-0.5" /> : ok ? <CheckCircle2 size={16} style={{ color: "var(--ok)" }} className="mt-0.5" /> : <XCircle size={16} style={{ color: "var(--bad)" }} className="mt-0.5" />}
    <div>{children}</div>
  </div>
);

export function ForecastLink({ gameId, game, gs, plan, items, set }) {
  const goal = gs.goals.find((g) => g.id === plan.goalId);
  const c = goal ? goalCalc(gameId, gs, goal) : null;
  const date = plan.targetDate || c?.date;
  const days = daysUntil(date);
  const fp = farmingPlan(gameId, items, gs.inventory, plan, gs.energy.perDay, new Date().getDay(), gs.energy.current);
  const charPulls = c && days != null && days >= 0 ? project(gs, game, days, "normal", c.rules.key).pulls : null;
  const charProb = charPulls != null ? probWithin(c.stats.cdf, charPulls) : null;
  const farmable = items.filter((i) => i.qty - ownedOf(i, gs.inventory, plan) > 0);
  const wRules = gs.bannerRules[1];
  const wStats = wRules ? pullStats(wRules, gs.pity[wRules.key]?.count || 0, gs.pity[wRules.key]?.guaranteed || false, 1) : null;
  const left = c && charPulls != null ? charPulls - (plan.owned ? 0 : c.stats.expected) : null;
  const weaponItems = items.filter((i) => /arme|cône/i.test(i.category));
  const weaponMissing = weaponItems.filter((i) => i.qty - ownedOf(i, gs.inventory, plan) > 0).length;
  return (
    <Section title="Connexion aux prévisions" testid="plan-forecast-link">
      <div className="grid grid-cols-2 gap-2 mb-4">
        <select className="inp" value={plan.goalId} onChange={(e) => set((p) => { p.goalId = e.target.value; })} data-testid="plan-goal-select">
          <option value="">Lier à un objectif de bannière…</option>
          {gs.goals.map((g) => <option key={g.id} value={g.id}>{g.name}</option>)}
        </select>
        <input type="date" className="inp" value={plan.targetDate} onChange={(e) => set((p) => { p.targetDate = e.target.value; })} data-testid="plan-target-date" />
      </div>
      <div className="space-y-3">
        <Check ok={plan.owned ? true : charProb != null ? charProb >= 0.5 : null} testid="link-pulls">
          <b>Invocations</b> — {plan.owned ? "personnage déjà possédé." : !c ? "liez un objectif pour évaluer vos chances." : charProb != null ? `${charPulls} inv. prévues à J-${days} (normal) · ${pct(charProb)} de chances · moyenne ${c.stats.expected}.` : `${c.available} inv. disponibles · moyenne ${c.stats.expected} · ajoutez une date.`}
        </Check>
        <Check ok={days == null || fp.days == null ? null : fp.days <= days} testid="link-time">
          <b>Temps de préparation</b> — {items.length === 0 ? "aucun matériau renseigné." : fp.tasks.length === 0 ? "tout est réuni." : fp.days == null ? "estimation impossible (rendement ou énergie inconnus)." : `~${fp.days} jour(s) de farming${days != null ? ` pour ${days} jour(s) disponibles` : " (ajoutez une date)"}.`}
        </Check>
        <Check ok={items.length ? true : null} testid="link-farmable">
          <b>À farmer dès maintenant</b> — {farmable.length} matériau(x) manquant(s){gameId === "genshin" ? ", tous obtenables avant d'avoir le personnage." : "."}
          {farmable.length > 0 && <div className="text-xs muted mt-1">{farmable.slice(0, 5).map((i) => i.display || i.name).join(" · ")}{farmable.length > 5 ? "…" : ""}</div>}
        </Check>
        <Check ok={left == null || !wStats ? null : left >= wStats.expected} testid="link-weapon">
          <b>Invocation de l'arme vedette</b> — {left == null || !wStats ? "liez un objectif daté pour savoir s'il reste de quoi viser l'arme." : `il resterait ~${Math.max(0, left)} inv. après le personnage ; l'arme vedette demande ~${wStats.expected} en moyenne (pire cas ${wStats.worst}).`}
        </Check>
        <Check ok={weaponItems.length ? weaponMissing === 0 : null} testid="link-weapon-mats">
          <b>Matériaux d'arme</b> — {weaponItems.length ? (weaponMissing ? `${weaponMissing} matériau(x) d'arme manquant(s).` : "tous réunis.") : "ajoutez-les dans la checklist (catégorie « Arme »)."}
        </Check>
      </div>
    </Section>
  );
}
