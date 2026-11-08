import { useEffect, useState } from "react";
import { Link } from "react-router-dom";
import { GAMES } from "@/lib/games";
import { goalCalc } from "@/lib/goals";
import { prio } from "@/lib/goalOps";
import { parseDate, fmtDate } from "@/lib/forecast";
import { Avatar } from "@/components/kit";
import GameLogo, { Portrait } from "@/components/GameLogo";

// top-priority, not-owned goal with a known future (or current) date, per game
export function topGoals(state) {
  return state.settings.enabledGames.map((id) => {
    const gs = state.games[id];
    const list = gs.goals.filter((g) => !g.owned && !g.done).map((g) => ({ g, c: goalCalc(id, gs, g) })).filter((x) => x.c.date && x.c.days != null && x.c.days >= 0)
      .sort((a, b) => prio(a.g.priority).rank - prio(b.g.priority).rank || a.c.days - b.c.days);
    return list[0] ? { id, ...list[0] } : null;
  }).filter(Boolean);
}

function Unit({ v, l }) {
  return (
    <div className="cd-unit text-center">
      <div key={v} className="cd-num font-display text-3xl font-bold tabular-nums">{String(v).padStart(2, "0")}</div>
      <div className="text-[10px] uppercase tracking-widest muted">{l}</div>
    </div>
  );
}

function Countdown({ id, g, c }) {
  const [now, setNow] = useState(Date.now());
  useEffect(() => { const t = setInterval(() => setNow(Date.now()), 1000); return () => clearInterval(t); }, []);
  const current = c.banner && c.date === c.banner.end;
  const target = parseDate(c.date);
  if (!current && c.date.length <= 10) target.setHours(0, 0, 0, 0);
  const ms = Math.max(0, target - now);
  const d = Math.floor(ms / 86400000), h = Math.floor(ms / 3600000) % 24, m = Math.floor(ms / 60000) % 60, s = Math.floor(ms / 1000) % 60;
  return (
    <Link to={`/game/${id}`} className={`cd-card theme-${id} panel p-5 relative overflow-hidden block`} style={{ "--accent": GAMES[id].accent, "--accent2": GAMES[id].accent2 }} data-testid={`countdown-${id}`}>
      <div className="glow-bg" />
      <div className="relative flex items-center gap-4">
        <Portrait game={id} name={g.name} size={64} fallback={<Avatar name={g.name} size={64} />} />
        <div className="flex-1 min-w-0">
          <div className="flex items-center gap-2"><GameLogo id={id} size={18} /><span className={`chip ${prio(g.priority).cls}`}>{prio(g.priority).label}</span>{c.dateKind === "estimation" && <span className="chip chip-bad">ESTIMATION</span>}</div>
          <div className="cd-title text-xl font-bold mt-1 truncate">{g.name}</div>
          <div className="text-xs muted">{current ? "Fin de la bannière" : "Début de la bannière"} · {fmtDate(c.date)}</div>
        </div>
      </div>
      <div className="relative grid grid-cols-4 gap-2 mt-4" data-testid={`countdown-${id}-timer`}>
        <Unit v={d} l="jours" /><Unit v={h} l="heures" /><Unit v={m} l="min" /><Unit v={s} l="sec" />
      </div>
      {c.atDate && <div className="relative text-xs mt-3">{c.atDate.normal.pulls} invocations prévues · <b className="accent">{Math.round(c.atDate.normal.prob * 100)} %</b> de chances</div>}
    </Link>
  );
}

export default function Countdowns({ state }) {
  const list = topGoals(state);
  if (!list.length) return null;
  return <div className="grid grid-cols-1 lg:grid-cols-3 gap-5 stagger" data-testid="countdowns">{list.map((x) => <Countdown key={x.id} {...x} />)}</div>;
}
