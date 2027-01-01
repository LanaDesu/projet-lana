import { Link } from "react-router-dom";
import { CalendarClock, CheckCircle2, Circle, Target, TrendingUp } from "lucide-react";
import { GAMES } from "@/lib/games";
import { useStore, toggleDaily, visibleTasks, dailyReward, recordHistory } from "@/lib/store";
import { Compare } from "@/components/Compare";
import { project, daysUntil, fmtDate } from "@/lib/forecast";
import { nextReset, fmtCountdown } from "@/lib/reset";
import { goalCalc } from "@/lib/goals";
import { allBanners, phaseOf } from "@/lib/bannerData";
import { prio } from "@/lib/goalOps";
import GameLogo, { ResIcon, Portrait } from "@/components/GameLogo";
import AccountBox from "@/components/AccountBox";
import { SyncBar, SyncButton } from "@/components/SyncControls";
import Countdowns from "@/components/Countdown";
import { Panel, Section, Gauge, fmt, pct, Empty, NumInput } from "@/components/kit";

// main currency + wish tickets, editable in place; daily rewards are added automatically
function Wallet({ id, gs }) {
  const { update } = useStore();
  const main = gs.resourceDefs.find((d) => d.kind === "currency");
  const defs = gs.resourceDefs.filter((d) => d === main || d.kind === "ticket" || (d.kind === "info" && !d.custom));
  const set = (key, v) => update((s) => {
    const g = s.games[id];
    g.resources[key] = v;
    g.lastSync = { method: "saisie manuelle", at: new Date().toISOString() };
    recordHistory(g);
  });

  return (
    <div className="mt-5 space-y-1.5" data-testid={`dash-wallet-${id}`}>
      <div className="label">Portefeuille</div>
      {defs.map((d) => (
        <div key={d.key} className="flex items-center justify-between gap-3 text-sm">
          <span className={`truncate flex items-center gap-1.5 ${d === main ? "font-semibold" : "muted"}`}>
            <ResIcon game={id} k={d.key} size={20} />
            {d.label}
          </span>
          <NumInput
            value={gs.resources[d.key]}
            onChange={(v) => set(d.key, v)}
            testid={`dash-wallet-${id}-${d.key}`}
            className={`inp font-mono !w-28 !py-1 text-right ${d === main ? "accent font-bold" : ""}`}
          />
        </div>
      ))}
    </div>
  );
}

function GameCard({ id }) {
  const { state, update } = useStore();
  const game = GAMES[id], gs = state.games[id];
  const tasks = visibleTasks(gs);
  const pending = tasks.filter((t) => !gs.dailies.done[t.id]);
  const pity = gs.pity.char || { count: 0 };

  return (
    <div
      className={`panel p-5 relative overflow-hidden theme-${id}`}
      style={{ "--accent": game.accent, "--accent2": game.accent2 }}
      data-testid={`dash-card-${id}`}
    >
      <div className="glow-bg" />
      <div className="relative">
        <div className="flex items-start justify-between gap-2">
          <div>
            <div className="flex items-center gap-2">
              <GameLogo id={id} size={22} />
              <span className="label accent">{game.tagline}</span>
            </div>
            <Link to={`/game/${id}`} className="font-display text-xl font-bold hover:underline">
              {game.name}
            </Link>
            <div className="mt-1.5"><AccountBox gameId={id} compact /></div>
          </div>
          <SyncButton id={id} />
        </div>

        <Wallet id={id} gs={gs} />

        <div className="text-xs mt-2">
          <span className="muted">Pity</span>
          <span className="font-mono">{pity.count}</span>
          {pity.guaranteed && <span className="chip chip-accent ml-2">Garanti</span>}
        </div>

        <div className="grid grid-cols-3 gap-2 mt-5">
          {[7, 15, 30].map((d) => (
            <div
              key={d}
              className="rounded-lg p-2.5"
              style={{ background: "color-mix(in srgb, var(--text) 4%, transparent)" }}
            >
              <div className="text-[10px] muted uppercase tracking-wider">J+{d}</div>
              <div className="font-display font-semibold">
                {fmt(project(gs, game, d, "normal").pulls)}
                <span className="text-xs muted"> inv.</span>
              </div>
            </div>
          ))}
        </div>

        <div className="mt-5">
          <div className="flex items-center justify-between mb-2">
            <span className="label">Missions du jour</span>
            <span className="text-[11px] muted">
              Reset dans {fmtCountdown(nextReset(gs.resetTime) - new Date())}
            </span>
          </div>

          <div className="space-y-1">
            {tasks.map((t) => {
              const done = !!gs.dailies.done[t.id];
              const r = dailyReward(gs, t);

              return (
                <button
                  key={t.id}
                  className="flex items-center gap-2 text-sm w-full text-left hover:opacity-80"
                  data-testid={`dash-daily-${id}-${t.id}`}
                  onClick={() => update((s) => toggleDaily(s, id, t.id, !done))}
                >
                  {done
                    ? <CheckCircle2 size={15} className="accent" />
                    : <Circle size={15} className="muted" />}
                  <span className={`flex-1 ${done ? "line-through muted" : ""}`}>
                    {t.label}
                  </span>
                  {r && (
                    <span
                      className={`text-[11px] font-mono ${done ? "accent" : "muted"}`}
                      data-testid={`dash-reward-${id}-${t.id}`}
                    >
                      +{fmt(r.amount)}
                    </span>
                  )}
                </button>
              );
            })}
          </div>

          {pending.length === 0
            ? <div className="text-xs mt-2" style={{ color: "var(--ok)" }}>
                Tout est terminé pour aujourd'hui.
              </div>
            : (
              <button
                className="btn btn-sm btn-primary mt-3 w-full"
                onClick={() => update((s) => tasks.forEach((t) => toggleDaily(s, id, t.id, true)))}
                data-testid={`dash-validate-${id}`}
              >
                <CheckCircle2 size={14} /> Valider les missions du jour
              </button>
            )}

          <div
            className="mt-4 pt-3 border-t flex items-center justify-between gap-2 text-xs"
            style={{ borderColor: "var(--line)" }}
            data-testid={`dash-playtime-${id}`}
          >
            <span className="muted">
              Temps de jeu total{" "}
              <span title="Aucune API officielle n'expose le temps de jeu : saisie manuelle (visible dans le jeu ou sur HoYoLAB).">
                ⓘ
              </span>
            </span>
            <input
              className="inp !w-28 !py-1 text-xs text-right"
              placeholder="ex. 1 250 h"
              value={gs.playtime || ""}
              onChange={(e) => update((s) => {
                s.games[id].playtime = e.target.value.slice(0, 30);
              })}
              data-testid={`dash-playtime-input-${id}`}
            />
          </div>
        </div>
      </div>
    </div>
  );
}

export default function Dashboard() {
  const { state } = useStore();
  const ids = state.settings.enabledGames;

  const goals = ids
    .flatMap((id) =>
      state.games[id].goals
        .filter((g) => !g.done)
        .map((g) => ({ id, g, c: goalCalc(id, state.games[id], g) }))
    )
    .sort((a, b) =>
      prio(a.g.priority).rank - prio(b.g.priority).rank ||
      (a.g.owned - b.g.owned) ||
      ((a.c.days ?? 9999) - (b.c.days ?? 9999))
    );

  const banners = ids
    .flatMap((id) =>
      allBanners(state.games[id])
        .filter((b) => ["current", "upcoming"].includes(phaseOf(b)))
        .map((b) => ({ id, b, d: daysUntil(b.start), e: daysUntil(b.end) }))
    )
    .sort((a, b) => (a.d ?? 999) - (b.d ?? 999));

  const plans = ids.flatMap((id) => state.games[id].plans.length);

  return (
    <div className="p-8 max-w-[1500px] mx-auto space-y-6" data-testid="dashboard-page">
      <header className="rise">
        <div className="label">Vue d'ensemble</div>
        <h1 className="font-display text-4xl font-bold mt-1">Tableau de bord</h1>
        <p className="muted text-sm mt-1">
          {new Date().toLocaleDateString("fr-FR", {
            weekday: "long",
            day: "numeric",
            month: "long"
          })}
          {" · "}
          {ids.length} comptes suivis · {plans.reduce((a, b) => a + b, 0)} plans de personnages
        </p>

        <div className="mt-4"><SyncBar /></div>

        {state.settings.favorites?.length > 0 && (
          <div className="flex gap-2 mt-3 flex-wrap items-center" data-testid="dash-favorites">
            <span className="label">Favoris</span>
            {state.settings.favorites.map((k) => {
              const [g, ...n] = k.split(":");
              const name = n.join(":");

              return GAMES[g]
                ? (
                  <Link
                    key={k}
                    to="/explore"
                    title={`${name} · ${GAMES[g].short}`}
                  >
                    <Portrait
                      game={g}
                      name={name}
                      size={36}
                      rarity={5}
                      fallback={<span className="chip">{name}</span>}
                    />
                  </Link>
                )
                : null;
            })}
          </div>
        )}
      </header>

      <Countdowns state={state} />

      <div className="grid grid-cols-1 lg:grid-cols-3 gap-5 stagger">
        {ids.map((id) => <GameCard key={id} id={id} />)}
      </div>

      <div className="grid grid-cols-1 xl:grid-cols-5 gap-5">
        <Section
          title={<span className="flex items-center gap-2"><Target size={18} /> Objectifs actuels</span>}
          className="xl:col-span-3"
          testid="dash-goals"
        >
          {goals.length === 0
            ? <Empty>Aucun objectif. Ajoutez-en depuis l'onglet « Bannières » ou « Objectifs » d'un jeu.</Empty>
            : (
              <div className="space-y-3">
                {goals.map(({ id, g, c }) => (
                  <div
                    key={g.id}
                    className="flex items-center gap-4 p-3 rounded-xl"
                    style={{
                      "--accent": GAMES[id].accent,
                      "--accent2": GAMES[id].accent2,
                      background: "color-mix(in srgb, var(--text) 3%, transparent)"
                    }}
                    data-testid={`dash-goal-${g.id}`}
                  >
                    <Gauge value={c.progress} size={64} />
                    <div className="flex-1 min-w-0">
                      <div className="flex items-center gap-2 flex-wrap">
                        <GameLogo id={id} size={20} />
                        <span className="font-semibold truncate">{g.name}</span>
                        <span className={`chip ${prio(g.priority).cls}`}>
                          {prio(g.priority).label}
                        </span>
                        {g.owned && <span className="chip chip-ok">Possédé</span>}
                        {c.days != null && c.days >= 0 && (
                          <span className="chip">
                            J-{c.days}{c.dateKind === "estimation" ? " · ESTIMATION" : ""}
                          </span>
                        )}
                      </div>
                      <div className="text-xs muted mt-1">
                        {c.available} / ~{c.stats.expected} inv. (moyenne) · pire cas {c.stats.worst ?? "—"} · {c.remaining > 0 ? `${c.remaining} restantes` : "objectif atteignable"}
                      </div>
                      {c.atDate && (
                        <div className="text-xs mt-1">
                          <TrendingUp size={12} className="inline accent" />
                          {" "}Au {fmtDate(c.date)} : {c.atDate.normal.pulls} inv. · {pct(c.atDate.normal.prob)} de chances
                        </div>
                      )}
                    </div>
                  </div>
                ))}
              </div>
            )}
        </Section>

        <Section
          title={<span className="flex items-center gap-2"><CalendarClock size={18} /> Prochaines bannières</span>}
          className="xl:col-span-2"
          testid="dash-banners"
        >
          {banners.length === 0
            ? <Empty>Aucune bannière enregistrée. Aucune source officielle n'étant disponible, ajoutez-les manuellement ou importez-les.</Empty>
            : (
              <div className="space-y-2">
                {banners.slice(0, 10).map(({ id, b, d, e }) => (
                  <div
                    key={b.id}
                    className="flex items-center gap-3 text-sm py-2 border-b last:border-0"
                    style={{ borderColor: "var(--line)" }}
                  >
                    <span
                      className="w-1.5 h-8 rounded-full"
                      style={{ background: GAMES[id].accent }}
                    />
                    <div className="flex-1 min-w-0">
                      <div className="font-semibold truncate">
                        {b.items.filter((i) => i.rarity === 5).map((i) => i.name).join(" · ") || b.name}
                      </div>
                      <div className="text-xs muted">
                        {GAMES[id].short} · {fmtDate(b.start)} → {fmtDate(b.end)}
                        {b.dateEstimated || b.status === "estimation"
                          ? " · ESTIMATION"
                          : b.status === "leak" ? " · leak" : ""}
                      </div>
                    </div>
                    <span className="font-display font-semibold" style={{ color: GAMES[id].accent }}>
                      {d == null ? "?" : d <= 0 ? `En cours · ${e} j` : `J-${d}`}
                    </span>
                  </div>
                ))}
              </div>
            )}
        </Section>
      </div>

      <Panel className="text-xs muted">
        Prévisions calculées avec le scénario « Normal » et vos sources de revenus configurées. Les données sont saisies ou importées : aucune donnée n'est récupérée automatiquement sans source officielle.
      </Panel>

      <Compare state={state} ids={ids} />
    </div>
  );
}
