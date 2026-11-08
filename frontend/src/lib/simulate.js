import { rateAt } from "@/lib/gachaMath";
import { project, daysUntil } from "@/lib/forecast";

// Monte Carlo: pull on successive goals in date order, sharing one budget and per-banner pity.
export function simulateSequence(gs, game, goals, tier = "normal", runs = 2000) {
  const ordered = goals.filter((g) => !g.done).map((g) => ({ g, days: Math.max(0, daysUntil(g.date) ?? 0) })).sort((a, b) => a.days - b.days);
  const budgets = ordered.map((o) => project(gs, game, o.days, tier, gs.bannerRules.find((r) => r.key === o.g.bannerKey)?.key || "char").pulls);
  const ok = ordered.map(() => 0), spent = ordered.map(() => 0);
  let all = 0;
  for (let r = 0; r < runs; r++) {
    const pity = Object.fromEntries(gs.bannerRules.map((b) => [b.key, { c: Math.min(b.hard - 1, gs.pity[b.key]?.count || 0), g: !!gs.pity[b.key]?.guaranteed }]));
    let used = 0, allOk = true;
    ordered.forEach((o, k) => {
      const rules = o.g.rules || gs.bannerRules.find((b) => b.key === o.g.bannerKey) || gs.bannerRules[0];
      const p = pity[rules.key];
      let got = 0, n = 0;
      const need = Math.max(1, o.g.copies || 1);
      while (got < need && used < budgets[k]) {
        used++; n++; p.c++;
        if (Math.random() < rateAt(rules, p.c)) {
          if (p.g || Math.random() < rules.winRate) { got++; p.g = false; } else if (!rules.noGuarantee) p.g = true;
          p.c = 0;
        }
      }
      spent[k] += n;
      if (got >= need) ok[k]++; else allOk = false;
    });
    if (allOk) all++;
  }
  return { rows: ordered.map((o, k) => ({ goal: o.g, days: o.days, budget: budgets[k], prob: ok[k] / runs, avgSpent: Math.round(spent[k] / runs) })), all: all / runs };
}
