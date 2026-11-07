const ORDER = { base: 0, normal: 1, optimistic: 2 };

export function periodDays(period, game) {
  return { day: 1, week: 7, month: 30, patch: game.patchDays }[period] || 1;
}

export function dailyRates(gs, game, tier = "normal") {
  let currency = 0, tickets = 0;
  for (const s of gs.income) {
    if (!s.enabled || s.period === "once" || ORDER[s.tier] > ORDER[tier]) continue;
    const v = (Number(s.amount) || 0) / periodDays(s.period, game);
    if (s.unit === "ticket") tickets += v;
    else currency += v;
  }
  return { currency, tickets };
}

export function currentPool(gs, bannerKey = "char") {
  let currency = 0, tickets = 0;
  for (const d of gs.resourceDefs) {
    const q = Number(gs.resources[d.key]) || 0;
    if (d.kind === "currency") currency += q;
    else if (d.kind === "ticket" && (d.for || []).includes(bannerKey)) tickets += q;
    else if (d.kind === "exchange" && (d.for || []).includes(bannerKey)) tickets += Math.floor(q / d.rate);
  }
  return { currency, tickets };
}

export function pullsFrom(pool, pullCost) {
  return Math.floor(pool.currency / pullCost) + Math.floor(pool.tickets);
}

export function project(gs, game, days, tier = "normal", bannerKey = "char") {
  const pool = currentPool(gs, bannerKey);
  const r = dailyRates(gs, game, tier);
  const p = { currency: pool.currency + r.currency * days, tickets: pool.tickets + r.tickets * days };
  for (const s of gs.income) {
    if (!s.enabled || s.period !== "once" || ORDER[s.tier] > ORDER[tier]) continue;
    const d = daysUntil(s.date);
    if (d != null && d >= 0 && d <= days) p[s.unit === "ticket" ? "tickets" : "currency"] += Number(s.amount) || 0;
  }
  return { ...p, pulls: pullsFrom(p, gs.pullCost) };
}

export function parseDate(date) {
  if (!date) return null;
  const m = /^(\d{4})-(\d{2})-(\d{2})$/.exec(date);
  return m ? new Date(+m[1], +m[2] - 1, +m[3]) : new Date(date);
}

export const fmtDate = (date) => (date ? parseDate(date).toLocaleDateString("fr-FR") : "date inconnue");

export function daysUntil(date) {
  if (!date) return null;
  const d = parseDate(date);
  const now = new Date();
  d.setHours(0, 0, 0, 0);
  now.setHours(0, 0, 0, 0);
  return Math.round((d - now) / 86400000);
}

// days needed to accumulate `pulls` pulls under a tier (null if never)
export function daysToReach(gs, game, pulls, tier = "normal", bannerKey = "char") {
  const pool = currentPool(gs, bannerKey);
  if (pullsFrom(pool, gs.pullCost) >= pulls) return 0;
  const r = dailyRates(gs, game, tier);
  for (let d = 1; d < 3650; d++) if (project(gs, game, d, tier, bannerKey).pulls >= pulls) return d;
  return null;
}
