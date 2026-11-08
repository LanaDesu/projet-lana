import { GAMES } from "@/lib/games";
import { allBanners, itemHistory, phaseOf, sameItem } from "@/lib/bannerData";
import { bannerKeyFor } from "@/lib/goalOps";
import { pullStats, probWithin } from "@/lib/gachaMath";
import { currentPool, pullsFrom, project, daysUntil, daysToReach } from "@/lib/forecast";

// the goal follows the character, not a banner: next current/upcoming banner featuring it
export function nextBannerFor(gs, name) {
  return allBanners(gs).filter((b) => !b.permanent && ["current", "upcoming"].includes(phaseOf(b)) && b.items.some((i) => sameItem(i.name, name)))
    .sort((a, b) => (a.start || "9999").localeCompare(b.start || "9999"))[0] || null;
}

export function goalCalc(gameId, gs, goal) {
  const game = GAMES[gameId];
  const linked = allBanners(gs).find((b) => b.id === goal.bannerId);
  const banner = linked && phaseOf(linked) !== "past" && !linked.permanent ? linked : nextBannerFor(gs, goal.name) || (linked?.permanent ? linked : null);
  const key = banner ? bannerKeyFor(gameId, banner.type, goal.kind) : goal.bannerKey;
  let rules = gs.bannerRules.find((b) => b.key === key) || gs.bannerRules[0];
  const pity = gs.pity[rules.key] || { count: 0, guaranteed: false };
  let guaranteed = pity.guaranteed;
  if (rules.key === "standard") {
    // a named standard item is one of several possible 5★: share of the pool, no guarantee
    const std = allBanners(gs).find((b) => b.permanent);
    const n = Math.max(1, (std?.items || []).filter((i) => i.rarity === 5).length);
    const split = gameId === "p5x" ? 1 : 0.5;
    rules = { ...rules, winRate: split / n, noGuarantee: true };
    guaranteed = false;
  }
  const count = Math.max(0, Math.min(rules.hard - 1, Math.round(pity.count || 0)));
  const copies = Math.max(1, Math.min(7, Math.round(goal.copies || 1)));
  const stats = pullStats(rules, count, guaranteed, copies);
  if (rules.noGuarantee) {
    // exact mean: copies / share 5★ needed; the first one starts from the current pity
    const any = { ...rules, winRate: 1, noGuarantee: false };
    const e0 = pullStats(any, 0, false, 1).expectedRaw, ep = pullStats(any, count, false, 1).expectedRaw;
    stats.expectedRaw = ep + (copies / rules.winRate - 1) * e0;
    stats.expected = Math.round(stats.expectedRaw);
  }
  const available = pullsFrom(currentPool(gs, rules.key), gs.pullCost);
  const hist = itemHistory(gs, goal.name);
  const estDate = !goal.targetDate && !banner && hist?.upcoming ? hist.upcoming.start : null;
  const est = !goal.targetDate && !banner && !estDate && hist?.estimate && !hist.estimate.overdue ? hist.estimate.date : null;
  const bannerDate = banner && !banner.permanent ? (phaseOf(banner) === "current" ? banner.end : banner.start) : null;
  const date = goal.targetDate || bannerDate || estDate || (est ? `${est.getFullYear()}-${String(est.getMonth() + 1).padStart(2, "0")}-${String(est.getDate()).padStart(2, "0")}` : null);
  const kindOf = (b) => (b.dateEstimated || b.status === "estimation" ? "estimation" : b.status);
  const dateKind = goal.targetDate ? "cible" : banner ? kindOf(banner) : estDate ? kindOf(hist.upcoming) : est ? "estimation" : null;
  const days = daysUntil(date);
  const atDate = days != null && days >= 0
    ? Object.fromEntries(["base", "normal", "optimistic"].map((t) => {
        const pulls = project(gs, game, days, t, rules.key).pulls;
        return [t, { pulls, prob: probWithin(stats.cdf, pulls) }];
      }))
    : null;
  const currency = gs.resourceDefs.find((d) => d.kind === "currency")?.label || "monnaie";
  const pool = currentPool(gs, rules.key);
  const wallet = pool.currency + pool.tickets * gs.pullCost;
  return {
    rules, stats, available, banner, date, dateKind, hist, days, atDate, currency,
    cost: { avg: Math.round(stats.expectedRaw * gs.pullCost), worst: stats.worst == null ? null : stats.worst * gs.pullCost, missingAvg: Math.max(0, Math.round(stats.expectedRaw * gs.pullCost - wallet)), missingWorst: stats.worst == null ? null : Math.max(0, stats.worst * gs.pullCost - wallet) },
    remaining: Math.max(0, stats.expected - available),
    remainingWorst: stats.worst == null ? null : Math.max(0, stats.worst - available),
    probNow: probWithin(stats.cdf, available),
    progress: Math.min(1, available / Math.max(1, stats.expected)),
    daysToExpected: daysToReach(gs, game, stats.expected, "normal", rules.key),
  };
}
