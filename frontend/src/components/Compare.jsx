import { Link } from "react-router-dom";
import { Scale } from "lucide-react";
import { GAMES } from "@/lib/games";
import { project, daysUntil, fmtDate } from "@/lib/forecast";
import { goalCalc } from "@/lib/goals";
import { allBanners, phaseOf } from "@/lib/bannerData";
import { prio } from "@/lib/goalOps";
import GameLogo from "@/components/GameLogo";
import { Section, fmt, pct } from "@/components/kit";

// next target per game: most important open goal, else the next announced banner
function target(id, gs) {
  const goal = gs.goals.filter((g) => !g.done && !g.owned).sort((a, b) => prio(a.priority).rank - prio(b.priority).rank)[0];
  if (goal) { const c = goalCalc(id, gs, goal); return { name: goal.name, date: c.date, pulls: c.atDate?.normal.pulls, prob: c.atDate?.normal.prob, need: Math.round(c.stats.expected) }; }
  const list = allBanners(gs).filter((x) => !x.permanent && x.type !== "weapon" && x.type !== "lc" && x.items.some((i) => i.rarity === 5));
  const up = list.filter((x) => phaseOf(x) === "upcoming").sort((x, y) => x.start.localeCompare(y.start))[0];
  const b = up || list.filter((x) => phaseOf(x) === "current").sort((x, y) => (x.end || "9").localeCompare(y.end || "9"))[0];
  if (!b) return null;
  const date = up ? b.start : b.end;
  const d = daysUntil(date);
  return { name: b.items.filter((i) => i.rarity === 5).map((i) => i.name).join(" · "), date, pulls: d != null && d >= 0 ? project(gs, GAMES[id], d, "normal").pulls : null, banner: up ? "Prochaine bannière : " : "En cours jusqu'au : " };
}

function Row({ id, gs }) {
  const now = project(gs, GAMES[id], 0, "normal").pulls;
  const t = target(id, gs);
  return (
    <Link to={`/game/${id}`} className="grid grid-cols-12 gap-3 items-center p-3 rounded-xl hover:opacity-90" style={{ "--accent": GAMES[id].accent, background: "color-mix(in srgb, var(--text) 3%, transparent)" }} data-testid={`compare-row-${id}`}>
      <div className="col-span-3 flex items-center gap-2 min-w-0"><GameLogo id={id} size={26} /><span className="font-semibold truncate">{GAMES[id].name}</span></div>
      <div className="col-span-2"><div className="font-display text-lg font-bold accent" data-testid={`compare-pulls-${id}`}>{fmt(now)}</div><div className="text-[10px] muted">invocations · pity {gs.pity.char?.count ?? 0}</div></div>
      <div className="col-span-4 min-w-0 text-sm">{t ? <><div className="truncate font-semibold">{t.banner || "Objectif : "}{t.name}</div><div className="text-[11px] muted">{fmtDate(t.date)}</div></> : <span className="muted text-xs">Aucune bannière annoncée</span>}</div>
      <div className="col-span-3 text-right text-xs" data-testid={`compare-target-${id}`}>{t?.pulls != null ? <><b className="font-mono">{fmt(t.pulls)}</b> inv. à cette date{t.prob != null ? ` · ${pct(t.prob)}` : ""}{t.need ? <div className="muted">{fmt(t.need)} en moyenne nécessaires</div> : null}</> : <span className="muted">—</span>}</div>
    </Link>
  );
}

export function Compare({ state, ids }) {
  return (
    <Section title={<span className="flex items-center gap-2"><Scale size={18} /> Comparatif des jeux</span>} testid="dash-compare">
      <div className="space-y-2">{ids.map((id) => <Row key={id} id={id} gs={state.games[id]} />)}</div>
    </Section>
  );
}
