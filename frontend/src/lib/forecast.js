const ORDER = { base: 0, normal: 1, optimistic: 2 };

export function periodDays(period, game) {
  return { day: 1, week: 7, month: 30, patch: game.patchDays }[period] || 1;
}

export function dailyRates(gs, game, tier = "normal") {
  let currency = 0, tickets = 0;
  for (const s of gs.income) {
    if (!s.enabled || ORDER[s.tier] > ORDER[tier]) continue;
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
  return { ...p, pulls: pullsFrom(p, gs.pullCost) };
}

export function daysUntil(date) {
  if (!date) return null;
  const d = new Date(date);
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
  const perDay = r.currency / gs.pullCost + r.tickets;
  if (perDay <= 0) return null;
  for (let d = 1; d < 3650; d++) if (project(gs, game, d, tier, bannerKey).pulls >= pulls) return d;
  return null;
}
