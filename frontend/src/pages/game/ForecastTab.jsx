import { Line, LineChart, CartesianGrid, ResponsiveContainer, Tooltip, XAxis, YAxis, Legend } from "recharts";
import { Plus, Trash2 } from "lucide-react";
import { useStore, uid } from "@/lib/store";
import { TIERS } from "@/lib/games";
import { project, dailyRates, daysUntil } from "@/lib/forecast";
import { allBanners } from "@/lib/bannerData";
import { Section, NumInput, fmt } from "@/components/kit";

const COLORS = { base: "#8a90a3", normal: "var(--accent)", optimistic: "var(--accent2)" };

function Horizons({ game, gs }) {
  const next = allBanners(gs).map((b) => ({ b, d: daysUntil(b.start) })).filter((x) => x.d != null && x.d > 0).sort((a, b) => a.d - b.d)[0];
  const cols = [{ d: 0, l: "Aujourd'hui" }, { d: 7, l: "Dans 7 jours" }, { d: 15, l: "Dans 15 jours" }, { d: 30, l: "Dans 30 jours" }];
  if (next) cols.push({ d: next.d, l: `Sortie : ${next.b.items?.filter((i) => i.rarity === 5).map((i) => i.name).join(" / ") || next.b.name}`, hl: true });
  return (
    <Section title="Estimation des ressources futures" testid="horizons-section">
      <div className="overflow-x-auto">
        <table className="w-full text-sm">
          <thead><tr className="text-left"><th className="label py-2">Scénario</th>{cols.map((c) => <th key={c.l} className={`label py-2 ${c.hl ? "accent" : ""}`}>{c.l}{c.d > 0 && c.hl ? ` (J-${c.d})` : ""}</th>)}</tr></thead>
          <tbody>
            {TIERS.map((t) => (
              <tr key={t.id} className="border-t" style={{ borderColor: "var(--line)" }}>
                <td className="py-3 font-semibold">{t.label}</td>
                {cols.map((c) => { const p = project(gs, game, c.d, t.id); return (
                  <td key={c.l} className="py-3" data-testid={`forecast-${t.id}-${c.d}`}>
                    <div className="font-display text-lg font-bold" style={{ color: COLORS[t.id] }}>{fmt(p.pulls)} <span className="text-xs muted font-normal">inv.</span></div>
                    <div className="text-[11px] muted font-mono">{fmt(p.currency)} + {fmt(p.tickets)} tk</div>
                  </td>
                ); })}
              </tr>
            ))}
          </tbody>
        </table>
      </div>
      {!next && <div className="text-xs muted mt-3">Ajoutez une bannière avec une date de début pour obtenir l'estimation à sa sortie.</div>}
    </Section>
  );
}

function Chart({ game, gs }) {
  const data = Array.from({ length: 61 }, (_, d) => d).filter((d) => d % 3 === 0).map((d) => ({ d: `J+${d}`, ...Object.fromEntries(TIERS.map((t) => [t.label, project(gs, game, d, t.id).pulls])) }));
  return (
    <Section title="Projection sur 60 jours" testid="forecast-chart">
      <div className="h-64">
        <ResponsiveContainer>
          <LineChart data={data}>
            <CartesianGrid stroke="rgba(255,255,255,.05)" vertical={false} />
            <XAxis dataKey="d" tick={{ fill: "#8a90a3", fontSize: 11 }} axisLine={false} tickLine={false} interval={3} />
            <YAxis tick={{ fill: "#8a90a3", fontSize: 11 }} axisLine={false} tickLine={false} width={40} />
            <Tooltip contentStyle={{ background: "#141721", border: "1px solid rgba(255,255,255,.1)", borderRadius: 10 }} />
            <Legend wrapperStyle={{ fontSize: 12 }} />
            {TIERS.map((t) => <Line key={t.id} type="monotone" dataKey={t.label} stroke={COLORS[t.id]} strokeWidth={2} dot={false} strokeDasharray={t.id === "base" ? "4 4" : undefined} />)}
          </LineChart>
        </ResponsiveContainer>
      </div>
    </Section>
  );
}

function Income({ gameId, game, gs }) {
  const { update } = useStore();
  const set = (i, patch) => update((s) => { Object.assign(s.games[gameId].income[i], patch); });
  return (
    <Section title="Sources de revenus" testid="income-section"
      right={<button className="btn btn-sm" data-testid="add-income-btn" onClick={() => update((s) => { s.games[gameId].income.push({ id: uid(), label: "Nouvelle source", amount: 0, unit: "currency", period: "day", tier: "normal", enabled: true }); })}><Plus size={13} /> Source</button>}>
      <p className="text-xs muted mb-3">Valeurs indicatives et modifiables. « Ponctuel » ajoute le montant une seule fois à la date indiquée. « Prudent » = sources prudentes ; « Normal » ajoute les sources normales ; « Optimiste » ajoute tout.</p>
      <div className="space-y-2">
        {gs.income.map((s, i) => (
          <div key={s.id} className="grid grid-cols-[auto_minmax(140px,1fr)_90px_100px_150px_110px_auto] gap-2 items-center" data-testid={`income-row-${s.id}`}>
            <input type="checkbox" checked={s.enabled} onChange={(e) => set(i, { enabled: e.target.checked })} data-testid={`income-toggle-${s.id}`} />
            <input className="inp" value={s.label} onChange={(e) => set(i, { label: e.target.value })} />
            <NumInput value={s.amount} onChange={(v) => set(i, { amount: v })} testid={`income-amount-${s.id}`} />
            <select className="inp" value={s.unit} onChange={(e) => set(i, { unit: e.target.value })}><option value="currency">Monnaie</option><option value="ticket">Tickets</option></select>
            <div className="flex gap-1"><select className="inp" value={s.period} onChange={(e) => set(i, { period: e.target.value })} data-testid={`income-period-${s.id}`}><option value="day">/ jour</option><option value="week">/ semaine</option><option value="month">/ mois</option><option value="patch">/ version ({game.patchDays} j)</option><option value="once">Ponctuel (date)</option></select>
              {s.period === "once" && <input type="date" className="inp" value={s.date || ""} onChange={(e) => set(i, { date: e.target.value })} data-testid={`income-date-${s.id}`} />}</div>
            <select className="inp" value={s.tier} onChange={(e) => set(i, { tier: e.target.value })}>{TIERS.map((t) => <option key={t.id} value={t.id}>{t.label}</option>)}</select>
            <button className="btn btn-ghost btn-sm btn-danger" onClick={() => update((st) => { st.games[gameId].income.splice(i, 1); })}><Trash2 size={13} /></button>
          </div>
        ))}
      </div>
      <div className="text-sm mt-4">Revenu moyen (normal) : <b className="accent">{fmt(dailyRates(gs, game, "normal").currency)}</b> monnaie / jour</div>
    </Section>
  );
}

export default function ForecastTab(props) {
  return (
    <div className="space-y-5">
      <Horizons {...props} />
      <div className="grid grid-cols-1 2xl:grid-cols-2 gap-5"><Chart {...props} /><Income {...props} /></div>
    </div>
  );
}
