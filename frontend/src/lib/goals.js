import { GAMES } from "@/lib/games";
import { pullStats, probWithin } from "@/lib/gachaMath";
import { currentPool, pullsFrom, project, daysUntil, daysToReach } from "@/lib/forecast";

export function goalCalc(gameId, gs, goal) {
  const game = GAMES[gameId];
  const rules = gs.bannerRules.find((b) => b.key === goal.bannerKey) || gs.bannerRules[0];
  const pity = gs.pity[rules.key] || { count: 0, guaranteed: false };
  const count = Math.max(0, Math.min(rules.hard - 1, Math.round(pity.count || 0)));
  const stats = pullStats(rules, count, pity.guaranteed, Math.max(1, Math.min(7, Math.round(goal.copies || 1))));
  const available = pullsFrom(currentPool(gs, rules.key), gs.pullCost);
  const banner = gs.banners.find((b) => b.id === goal.bannerId);
  const date = goal.targetDate || banner?.start || null;
  const days = daysUntil(date);
  const atDate = days != null && days >= 0
    ? Object.fromEntries(["base", "normal", "optimistic"].map((t) => {
        const pulls = project(gs, game, days, t, rules.key).pulls;
        return [t, { pulls, prob: probWithin(stats.cdf, pulls) }];
      }))
    : null;
  return {
    rules, stats, available, banner, date, days, atDate,
    remaining: Math.max(0, stats.expected - available),
    remainingWorst: Math.max(0, stats.worst - available),
    probNow: probWithin(stats.cdf, available),
    progress: Math.min(1, available / Math.max(1, stats.expected)),
    daysToExpected: daysToReach(gs, game, stats.expected, "normal", rules.key),
  };
}
