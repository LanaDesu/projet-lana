export function rateAt(r, k) {
  if (k >= r.hard) return 1;
  if (r.softStart && k >= r.softStart) return Math.min(1, r.base + r.softInc * (k - r.softStart + 1));
  return r.base;
}

// cumulative probability out[n] of having obtained `copies` featured 5★ within n pulls
export function featuredCdf(r, pity = 0, guaranteed = false, copies = 1, maxN) {
  const H = Math.max(1, Math.round(r.hard));
  copies = Math.max(1, Math.round(copies));
  pity = Math.max(0, Math.min(H - 1, Math.round(pity)));
  const N = maxN ?? (r.noGuarantee ? Math.min(4000, copies * H * Math.ceil(4 / Math.max(0.01, r.winRate))) : copies * H * 2);
  const mk = () => Array.from({ length: copies }, () => [new Float64Array(H), new Float64Array(H)]);
  let cur = mk();
  cur[0][guaranteed ? 1 : 0][Math.min(pity, H - 1)] = 1;
  const out = [0];
  let acc = 0;
  for (let n = 1; n <= N; n++) {
    const next = mk();
    for (let c = 0; c < copies; c++)
      for (let g = 0; g < 2; g++)
        for (let p = 0; p < H; p++) {
          const pr = cur[c][g][p];
          if (!pr) continue;
          const q = rateAt(r, p + 1);
          if (q < 1) next[c][g][p + 1] += pr * (1 - q);
          const win = g ? 1 : r.winRate;
          const s = pr * q * win;
          if (c + 1 >= copies) acc += s;
          else next[c + 1][0][0] += s;
          next[c][r.noGuarantee ? 0 : 1][0] += pr * q * (1 - win);
        }
    out.push(acc);
    cur = next;
  }
  return out;
}

export function pullStats(r, pity, guaranteed, copies = 1) {
  const cdf = featuredCdf(r, pity, guaranteed, copies);
  const expectedRaw = cdf.reduce((s, v) => s + (1 - v), 0);
  const at = (x) => cdf.findIndex((v) => v >= x);
  const H = Math.max(1, Math.round(r.hard)), sure = r.winRate >= 1;
  const worst = r.noGuarantee ? null : H - Math.min(pity, r.hard - 1) + (guaranteed || sure ? 0 : H) + (copies - 1) * (sure ? 1 : 2) * H;
  return { cdf, expected: Math.round(expectedRaw), expectedRaw, p50: at(0.5), p90: at(0.9), worst };
}

export function probWithin(cdf, n) {
  if (n <= 0) return 0;
  return cdf[Math.min(n, cdf.length - 1)];
}
