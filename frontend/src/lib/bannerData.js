import { extractLiteral } from "@/lib/literal";
import { parseDate, daysUntil } from "@/lib/forecast";

const SMALL = new Set(["of", "the", "a", "and", "in", "to", "for", "on", "from"]);
const titleCase = (id) => id.split(/[_-]/).map((w, i) => (i && SMALL.has(w) ? w : w.charAt(0).toUpperCase() + w.slice(1))).join(" ");
const iso = (s) => (s ? s.replace(" ", "T") : "");
const addDays = (d, n) => { const x = parseDate(d); x.setDate(x.getDate() + n); return `${x.getFullYear()}-${String(x.getMonth() + 1).padStart(2, "0")}-${String(x.getDate()).padStart(2, "0")}`; };

// HSR official version release dates (used only to derive ESTIMATED phase dates)
const HSR_VERSIONS = {
  "1.0": "2023-04-26", "1.1": "2023-06-07", "1.2": "2023-07-19", "1.3": "2023-08-30", "1.4": "2023-10-11", "1.5": "2023-11-15", "1.6": "2023-12-27",
  "2.0": "2024-02-06", "2.1": "2024-03-27", "2.2": "2024-05-08", "2.3": "2024-06-19", "2.4": "2024-07-31", "2.5": "2024-09-10",
};

export const SOURCES = {
  genshin: {
    label: "paimon.moe (communautaire, GitHub MadeBaruna/paimon-moe)",
    urls: { banners: "https://raw.githubusercontent.com/MadeBaruna/paimon-moe/main/src/data/banners.js" },
    async load(fetchText) {
      const raw = extractLiteral(await fetchText(this.urls.banners), "banners");
      const charIds = new Set(raw.characters.flatMap((b) => [...(b.featured || []), ...(b.featuredRare || [])]));
      const out = [];
      for (const [group, type] of [["characters", "char"], ["weapons", "weapon"], ["chronicled", "chronicled"]]) {
        for (const b of raw[group] || []) {
          const kindOf = (id) => (type === "weapon" ? "weapon" : type === "char" ? "char" : charIds.has(id) ? "char" : "weapon");
          out.push({
            id: `gi-${type}-${b.start}-${b.shortName || b.name}`, name: b.name, short: b.shortName, type, version: b.version,
            start: iso(b.start), end: iso(b.end), status: "officiel", dateEstimated: false, source: "paimon.moe", image: b.image,
            items: [...(b.featured || []).map((id) => ({ id, name: titleCase(id), rarity: 5, kind: kindOf(id) })),
              ...(b.featuredRare || []).map((id) => ({ id, name: titleCase(id), rarity: 4, kind: kindOf(id) }))],
          });
        }
      }
      return out;
    },
  },
  hsr: {
    label: "hsr-banner-history (communautaire, GitHub Colibri-Vert) — dates de phase estimées d'après la version",
    urls: {
      banners: "https://raw.githubusercontent.com/Colibri-Vert/hsr-banner-history/main/src/lib/banners.ts",
      characters: "https://raw.githubusercontent.com/Colibri-Vert/hsr-banner-history/main/src/lib/characters.ts",
      lightCones: "https://raw.githubusercontent.com/Colibri-Vert/hsr-banner-history/main/src/lib/light-cones.ts",
    },
    async load(fetchText) {
      const [b, c, l] = await Promise.all([fetchText(this.urls.banners), fetchText(this.urls.characters), fetchText(this.urls.lightCones)]);
      const raw = extractLiteral(b, "let banners");
      const names = Object.fromEntries([...extractLiteral(c, "let characters"), ...extractLiteral(l, "let lightCones")].map((x) => [x.id, x]));
      const out = [];
      for (const [group, type, kind] of [["characters", "char", "char"], ["lightCones", "lc", "weapon"]]) {
        for (const x of raw[group] || []) {
          const vs = HSR_VERSIONS[x.version];
          const start = vs ? addDays(vs, x.phase ? 21 : 0) : "";
          const end = vs ? addDays(vs, x.phase ? 41 : 20) : "";
          out.push({
            id: `hsr-${type}-${x.version}-${x.phase}-${x.featured.join("+")}`, name: `Version ${x.version} · phase ${x.phase + 1}`, type, version: x.version, phase: x.phase,
            start, end, status: "officiel", dateEstimated: !!vs, source: "hsr-banner-history",
            items: [...x.featured.map((id) => ({ id, name: names[id]?.name || titleCase(id), rarity: names[id]?.rarity || 5, kind })),
              ...x.rare.map((id) => ({ id, name: names[id]?.name || titleCase(id), rarity: names[id]?.rarity || 4, kind }))],
          });
        }
      }
      return out;
    },
  },
};

export async function fetchBannerDb(gameId) {
  const src = SOURCES[gameId];
  if (!src) throw new Error("Aucune source de données compatible pour ce jeu");
  const fetchText = async (u) => {
    const ctl = new AbortController();
    const t = setTimeout(() => ctl.abort(), 15000);
    try {
      const r = await fetch(u, { cache: "no-store", signal: ctl.signal });
      if (!r.ok) throw new Error(`Source indisponible (${r.status})`);
      return await r.text();
    } catch (e) { throw new Error(e.name === "AbortError" ? "Délai dépassé (15 s)" : e.message); }
    finally { clearTimeout(t); }
  };
  const banners = await src.load(fetchText);
  if (!banners.length) throw new Error("Source vide");
  return { banners, updatedAt: new Date().toISOString(), source: src.label };
}

// merge keeps every previously known banner (history is never deleted)
export function mergeDb(prev, next) {
  const map = new Map((prev?.banners || []).map((b) => [b.id, b]));
  for (const b of next.banners) map.set(b.id, b);
  return { ...next, banners: [...map.values()] };
}

export const STATUS = {
  officiel: { label: "Officiel", cls: "chip-ok" },
  leak: { label: "Leak sérieux", cls: "chip-warn" },
  estimation: { label: "ESTIMATION", cls: "chip-bad" },
};

export function allBanners(gs) {
  return [...(gs.bannerDb?.banners || []), ...gs.banners].sort((a, b) => (a.start || "9999").localeCompare(b.start || "9999"));
}

export function phaseOf(b) {
  const s = daysUntil(b.start), e = daysUntil(b.end);
  if (s == null) return "unknown";
  if (s > 0) return "upcoming";
  if (e != null && e < 0) return "past";
  return "current";
}

const norm = (s) => (s || "").toLowerCase().replace(/[^a-z0-9]/g, "");
export const sameItem = (a, b) => norm(a) === norm(b);

export function itemHistory(gs, name) {
  const all = allBanners(gs).filter((b) => b.start && b.status !== "estimation" && b.items.some((i) => sameItem(i.name, name)));
  if (!all.length) return null;
  const apps = all.filter((b) => phaseOf(b) !== "upcoming");
  const upcoming = all.find((b) => phaseOf(b) === "upcoming");
  if (!apps.length) return { apps: [], first: upcoming, last: upcoming, current: null, upcoming, reruns: 0, sinceLast: null, avgGap: null, estimate: null, rarity: upcoming.items.find((i) => sameItem(i.name, name))?.rarity || 0, all };
  const first = apps[0], last = apps[apps.length - 1];
  const current = apps.find((b) => phaseOf(b) === "current");
  const past = apps.filter((b) => phaseOf(b) === "past");
  const lastPast = past[past.length - 1];
  const sinceLast = lastPast ? -daysUntil(lastPast.end || lastPast.start) : null;
  const gaps = [];
  for (let k = 1; k < apps.length; k++) gaps.push((parseDate(apps[k].start) - parseDate(apps[k - 1].end || apps[k - 1].start)) / 86400000);
  const avgGap = gaps.length ? Math.round(gaps.reduce((a, b) => a + b, 0) / gaps.length) : null;
  let estimate = null;
  if (!current && phaseOf(last) === "past" && avgGap != null) {
    const base = parseDate(last.end || last.start);
    base.setDate(base.getDate() + avgGap);
    const overdue = Math.round((Date.now() - base) / 86400000);
    estimate = { date: base, reliability: gaps.length >= 3 ? "moyenne" : "faible", overdue: overdue > 0 ? overdue : 0 };
  }
  if (upcoming) estimate = null;
  return { apps, all, first, last, current, upcoming, reruns: apps.length - 1, sinceLast, avgGap, estimate, rarity: Math.max(...apps.map((b) => b.items.find((i) => sameItem(i.name, name))?.rarity || 0)) };
}

export function itemCatalog(gs) {
  const map = new Map();
  for (const b of allBanners(gs)) for (const i of b.items) if (!map.has(norm(i.name))) map.set(norm(i.name), i);
  return [...map.values()];
}

export function bannerDateLabel(b) {
  return b.dateEstimated || b.status === "estimation" ? "ESTIMATION" : null;
}
