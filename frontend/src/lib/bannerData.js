import { getText } from "@/lib/net";
import { extractLiteral } from "@/lib/literal";
import { parseDate, daysUntil } from "@/lib/forecast";

const SMALL = new Set(["of", "the", "a", "and", "in", "to", "for", "on", "from"]);
const titleCase = (id) => id.split(/[_-]/).map((w, i) => (i && SMALL.has(w) ? w : w.charAt(0).toUpperCase() + w.slice(1))).join(" ");
const iso = (s, utc8) => (s ? s.replace(" ", "T") + (utc8 ? "+08:00" : "") : "");

// official announcements not yet in paimon.moe (added only if paimon has no banner of that type starting that day)
const GENSHIN_OFFICIAL = [
  { type: "char", version: "7.3", name: "Version 7.3 · phase 1", start: "2026-12-16 06:00:00", tz: true, end: "2027-01-05 17:59:59", five: ["Anastasya", "Danica"] },
  { type: "weapon", version: "7.3", name: "Epitome Invocation", start: "2026-12-16 06:00:00", tz: true, end: "2027-01-05 17:59:59", five: ["Silverdawn", "Torrents of Spring"] },
  { type: "char", version: "7.3", name: "Version 7.3 · phase 2", start: "2027-01-05 18:00:00", end: "2027-01-26 14:59:59", five: ["Nicole", "Varka"] },
];
const addDays = (d, n) => { const x = parseDate(d); x.setDate(x.getDate() + n); return `${x.getFullYear()}-${String(x.getMonth() + 1).padStart(2, "0")}-${String(x.getDate()).padStart(2, "0")}`; };

// Minimal parser for samsara-web YAML (lists of {name, versions[], dates[{start,end}]})
export function parseSamsaraYaml(text) {
  const out = {};
  let key = null, cur = null, sec = null, date = null;
  for (const raw of text.split(/\r?\n/)) {
    if (!raw.trim()) continue;
    const v = (s) => s.replace(/^'(.*)'$/, "$1").replace(/^"(.*)"$/, "$1").replace(/''/g, "'");
    let m;
    if ((m = /^(\w+):\s*$/.exec(raw))) { key = m[1]; out[key] = []; continue; }
    if ((m = /^ {2}- name:\s*(.+)$/.exec(raw))) { cur = { name: v(m[1].trim()), versions: [], dates: [] }; out[key].push(cur); continue; }
    if ((m = /^ {4}(versions|dates):/.exec(raw))) { sec = m[1]; continue; }
    if (sec === "versions" && (m = /^ {6}- (.+)$/.exec(raw))) { cur.versions.push(v(m[1].trim())); continue; }
    if (sec === "dates" && (m = /^ {6}- start:\s*(.*)$/.exec(raw))) { date = { start: v(m[1].trim()), end: "" }; cur.dates.push(date); continue; }
    if (sec === "dates" && (m = /^ {8}end:\s*(.*)$/.exec(raw))) { date.end = v(m[1].trim()); continue; }
  }
  return out;
}

export const STANDARD = {
  genshin: { start: "2020-09-28", items: ["Diluc", "Jean", "Keqing", "Mona", "Qiqi", "Tighnari", "Dehya", "Yumemizuki Mizuki"] },
  hsr: { start: "2023-04-26", items: ["Bailu", "Bronya", "Clara", "Gepard", "Himeko", "Welt", "Yanqing"] },
  zzz: { start: "2024-07-04", items: ["Grace Howard", "Koleda Belobog", "Nekomiya Mana", "Soldier 11", "Von Lycaon", "Alexandrina Sebastiane"] },
  wuwa: { start: "2024-05-23", items: ["Verina", "Encore", "Calcharo", "Lingyang", "Jianxin"] },
};
const standardBanner = (game, items, start, source) => ({
  id: `${game}-standard`, name: "Bannière permanente", type: "standard", start, end: "", status: "officiel", dateEstimated: false, source, permanent: true,
  items: items.map((n) => ({ id: n.toLowerCase().replace(/\W+/g, "_"), name: n, rarity: 5, kind: "char" })),
});

// HSR official version release dates (used only to derive ESTIMATED phase dates)
const HSR_VERSIONS = {
  "1.0": "2023-04-26", "1.1": "2023-06-07", "1.2": "2023-07-19", "1.3": "2023-08-30", "1.4": "2023-10-11", "1.5": "2023-11-15", "1.6": "2023-12-27",
  "2.0": "2024-02-06", "2.1": "2024-03-27", "2.2": "2024-05-08", "2.3": "2024-06-19", "2.4": "2024-07-31", "2.5": "2024-09-10",
};

// Whole-version / long banners and phase end dates checked against official HoYoverse announcements (samsara only lists phase 1 for them).
export const HSR_OFFICIAL = {
  checked: "2026-11-08",
  long: [
    { version: "4.3", start: "2026-06-24", end: "2026-07-15", char: [], lc: ["This Love, Forever", "Thus Burns the Dawn"], label: "phase 2", types: ["lc"] },
    { version: "4.4", start: "2026-07-15", end: "2026-08-26", char: ["Himeko • Nova"], lc: ["A Star That Lights the Night"], label: "toute la version" },
    { version: "4.4", start: "2026-07-24", end: "", char: ["Rin Tohsaka", "Gilgamesh"], lc: ["Flickering Stars", "I Am As You Behold"], label: "collaboration Fate/stay night [UBW], durée longue", no4: true },
    { version: "4.6", start: "2026-09-28", end: "2026-11-11", char: ["Pearl"], lc: ["Colors for Tomorrow"], label: "toute la version" },
    { version: "4.7", start: "2026-11-11", end: "2026-12-22", char: ["Aeon ★ Aha"], lc: ['Upon the First Echo of "Aha"'], label: "toute la version" },
  ],
  ends: { "2026-06-24": "2026-07-15", "2026-07-15": "2026-08-05", "2026-12-02": "2026-12-22" },
};

export function buildHsr(y) {
  const groups = new Map();
  const long = HSR_OFFICIAL.long;
  const inLong = (name, type, start) => long.some((l) => (type === "char" ? l.char : l.lc).some((n) => sameItem(n, name)) && start >= l.start && (!l.end || start < l.end));
  for (const [group, type, rarity] of [["fiveStarCharacters", "char", 5], ["fourStarCharacters", "char", 4], ["fiveStarWeapons", "lc", 5], ["fourStarWeapons", "lc", 4]]) {
    for (const it of y[group] || []) {
      it.dates.forEach((d, k) => {
        if (!d.start) return;
        const id = `hsr3-${type}-${d.start}`;
        if (!groups.has(id)) groups.set(id, { id, type, start: d.start, end: "", votes: {}, items: [] });
        const g = groups.get(id);
        if (d.end && !g.end) g.end = d.end;
        const ver = (it.versions[k] || "").split(".").slice(0, 2).join(".");
        if (rarity === 5 && ver && !inLong(it.name, type, d.start)) g.votes[ver] = (g.votes[ver] || 0) + 1;
        const item = { id: it.name.toLowerCase().replace(/\W+/g, "_"), name: it.name, rarity, kind: type === "lc" ? "weapon" : "char" };
        if (!g.items.some((x) => x.name === it.name)) g.items.push(item);
      });
    }
  }
  const out = [];
  for (const l of long) for (const type of l.types || ["char", "lc"]) {
    const names = type === "char" ? l.char : l.lc;
    const four = l.no4 ? [] : (groups.get(`hsr3-${type}-${l.start}`)?.items || []).filter((i) => i.rarity === 4);
    out.push({ id: `hsr3-long-${type}-${l.start}`, name: `Version ${l.version} · ${l.label}`, type, version: l.version, start: l.start, end: l.end, status: "officiel", dateEstimated: false, source: "samsara+officiel", long: true,
      items: [...names.map((n) => ({ id: n.toLowerCase().replace(/\W+/g, "_"), name: n, rarity: 5, kind: type === "lc" ? "weapon" : "char" })), ...four] });
  }
  for (const g of groups.values()) {
    g.items = g.items.filter((i) => i.rarity !== 5 || !inLong(i.name, g.type, g.start));
    if (!g.items.some((i) => i.rarity === 5)) continue;
    const version = Object.entries(g.votes).sort((a, b) => b[1] - a[1])[0]?.[0] || "";
    out.push({ id: g.id, name: version ? `Version ${version}` : "Bannière", type: g.type, version, start: g.start, end: HSR_OFFICIAL.ends[g.start] || g.end, status: "officiel", dateEstimated: false, source: "samsara+officiel", items: g.items.sort((x, z) => z.rarity - x.rarity) });
  }
  out.sort((a, b) => a.start.localeCompare(b.start));
  const phased = out.filter((b) => !b.long);
  phased.forEach((b) => { if (!b.end) { const nx = phased.find((x) => x.type === b.type && x.start > b.start); if (nx) b.end = nx.start; } });
  const starts = {};
  for (const b of phased) if (b.version) (starts[b.version] ||= new Set()).add(b.start);
  for (const b of phased) if (b.version) { const ph = [...starts[b.version]].sort().indexOf(b.start) + 1; b.phase = ph - 1; b.name = `Version ${b.version} · phase ${ph}`; }
  out.push(standardBanner("hsr", STANDARD.hsr.items, STANDARD.hsr.start, "samsara+officiel"));
  return out;
}

// Current version = version of the running phased banners (newest start wins).
export function currentVersion(gs) {
  const cur = allBanners(gs).filter((b) => b.version && !b.permanent && b.end && phaseOf(b) === "current").sort((a, b) => b.start.localeCompare(a.start) || (a.long ? 1 : 0) - (b.long ? 1 : 0))[0];
  return cur ? { version: cur.version, phase: cur.phase != null ? cur.phase + 1 : null } : null;
}

// merge + keep goal links valid when banner ids change (relink to the new banner holding the same item and start)
export function applyDb(g, db) {
  const old = new Map((g.bannerDb?.banners || []).map((b) => [b.id, b]));
  g.bannerDb = mergeDb(g.bannerDb, db);
  const ids = new Set(g.bannerDb.banners.map((b) => b.id));
  for (const goal of g.goals) {
    if (!goal.bannerId || ids.has(goal.bannerId) || !old.has(goal.bannerId)) continue;
    const prev = old.get(goal.bannerId);
    const nb = g.bannerDb.banners.find((b) => b.items.some((i) => sameItem(i.name, goal.name)) && (b.start || "").slice(0, 10) === (prev.start || "").slice(0, 10));
    goal.bannerId = nb ? nb.id : "";
    if (!nb && !goal.targetDate) goal.targetDate = (prev.start || "").slice(0, 10);
  }
}

export const SCHEMA = { genshin: 2, hsr: 3, p5x: 3, zzz: 1, wuwa: 4, tlw: 2 };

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
            start: iso(b.start, !b.timezoneDependent), end: iso(b.end, true), status: "officiel", dateEstimated: false, source: "paimon.moe", image: b.image,
            items: [...(b.featured || []).map((id) => ({ id, name: titleCase(id), rarity: 5, kind: kindOf(id) })),
              ...(b.featuredRare || []).map((id) => ({ id, name: titleCase(id), rarity: 4, kind: kindOf(id) }))],
          });
        }
      }
      for (const o of GENSHIN_OFFICIAL) {
        if (out.some((b) => b.type === o.type && b.start.slice(0, 10) === o.start.slice(0, 10))) continue;
        out.push({ id: `gi-off-${o.type}-${o.start.slice(0, 10)}`, name: o.name, type: o.type, version: o.version, start: iso(o.start, !o.tz), end: iso(o.end, true), status: "officiel", dateEstimated: false, source: "annonce officielle (livestream)",
          items: o.five.map((n) => ({ id: n.toLowerCase().replace(/\W+/g, "_"), name: n, rarity: 5, kind: o.type === "weapon" ? "weapon" : "char" })) });
      }
      // phase number inside each version (same logic as HSR)
      const starts = {};
      for (const b of out) if (b.version) (starts[b.version] ||= new Set()).add(b.start.slice(0, 10));
      for (const b of out) if (b.version) b.phase = [...starts[b.version]].sort().indexOf(b.start.slice(0, 10));
      out.push(standardBanner("genshin", STANDARD.genshin.items, STANDARD.genshin.start, "paimon.moe"));
      return out;
    },
  },
  hsr: {
    label: "samsara (communautaire, GitHub benlei/samsara-web) + corrections d'après les annonces officielles HoYoverse",
    urls: { banners: "https://raw.githubusercontent.com/benlei/samsara-web/main/public/data/hsr-banners.yaml" },
    async load(fetchText) {
      const y = parseSamsaraYaml(await fetchText(this.urls.banners));
      if (!y.fiveStarCharacters?.length) throw new Error("Source HSR vide ou illisible");
      return buildHsr(y);
    },
    async loadOld(fetchText) {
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

SOURCES.p5x = {
  label: "lufel.net (communautaire, calendrier EN/JP) — dates calculées marquées ESTIMATION",
  urls: { schedule: "https://lufel.net/apps/schedule/data.js", chars: "https://lufel.net/data/character_info.js" },
  async load(fetchText) {
    const [sch, ci] = await Promise.all([fetchText(this.urls.schedule), fetchText(this.urls.chars)]);
    const data = extractLiteral(sch, "ReleaseScheduleData");
    const chars = extractLiteral(ci, "Object.assign(window.characterData,", true);
    const img = (kr) => `https://lufel.net/assets/img/character-half/${encodeURIComponent(kr)}.webp`;
    const item = (kr) => ({ id: kr, name: chars[kr]?.name_en || kr, rarity: chars[kr]?.rarity || 5, kind: "char", img: img(kr) });
    const rules = data.intervalRules || { beforeV4: 14, afterV4: 21 };
    const out = [];
    let prev = null;
    for (const r of [...(data.manualReleases || []), ...(data.autoGenerateCharacters || [])]) {
      const list = (r.characters || []).filter(Boolean);
      if (!list.length) { if (r.date) prev = { start: r.date, days: r.days }; continue; }
      const launch = r.version === "0.0";
      if (r.schedulePending) { out.push({ id: `p5x-pending-${list.join("+")}`, name: "Date non annoncée", type: "char", start: "", end: "", status: "leak", dateEstimated: true, source: "lufel.net", items: list.map(item) }); continue; }
      let start = r.date, est = false;
      if (!start && prev) { const gap = prev.days || (parseFloat(r.version) >= 4 ? rules.afterV4 : rules.beforeV4); start = addDays(prev.start, gap); est = true; }
      if (!start) continue;
      if (launch) { out.push({ ...standardBanner("p5x", [], start, "lufel.net"), items: list.filter((k) => chars[k]?.rarity === 5 || !chars[k]).map(item) }); continue; }
      const ver = String(r.version).replace(/\(.*\)/, "").trim();
      out.push({ id: `p5x-${r.version}-${list.join("+")}`, name: `Version ${ver}`, type: "char", version: ver, start, end: r.days > 0 ? addDays(start, r.days - 1) : "", status: est ? "estimation" : "officiel", dateEstimated: est, source: "lufel.net", items: list.map(item) });
      prev = { start, days: r.days };
    }
    const dated = out.filter((b) => b.start && !b.permanent).sort((a, b) => a.start.localeCompare(b.start));
    dated.forEach((b) => { const nx = dated.find((x) => x.start > b.start); if (!b.end && nx) b.end = addDays(nx.start, -1); });
    return out;
  },
};

// ZZZ: GachaPoint-Data (open dataset synced with official HoYoverse news; icons from the game wiki assets)
const GP = "https://raw.githubusercontent.com/GachaPoint/GachaPoint-Data/main";
SOURCES.zzz = {
  label: "GachaPoint-Data (communautaire, vérifié d'après les actualités officielles ZZZ)",
  urls: { chars: `${GP}/banners_schedule.json`, weapons: `${GP}/weapon_banners.json`, catalog: `${GP}/game_catalog.json` },
  async load(fetchText) {
    const [a, w, c] = (await Promise.all([fetchText(this.urls.chars), fetchText(this.urls.weapons), fetchText(this.urls.catalog)])).map((t) => JSON.parse(t));
    const pick = (j) => (j.games || []).find((x) => x.game_type === 2) || {};
    const cat = pick(c).items || [];
    const find = (n) => cat.find((i) => sameItem(i.name_en, n) || (i.aliases || []).some((x) => sameItem(x, n)));
    const item = (n, rarity, kind) => { const e = find(n); return { id: n.toLowerCase().replace(/\W+/g, "_"), name: n, rarity, kind, ...(e?.icon_path ? { img: `${GP}/${e.icon_path}` } : {}) }; };
    const out = [];
    const rows = [...(pick(a).banners || []), ...(pick(w).banners || [])];
    for (const b of rows) {
      const type = b.type === "WEAPON" ? "weapon" : "char";
      const kind = type === "weapon" ? "weapon" : "char";
      const five = b.featured_five_stars_en || [];
      if (!five.length || !b.start_date) continue;
      if (b.type === "COLLAB" && rows.some((x) => x !== b && x.type === "CHARACTER" && x.start_date === b.start_date && five.every((n) => (x.featured_five_stars_en || []).includes(n)))) continue;
      out.push({ id: `zzz-${b.id}`, name: `Version ${b.version} · phase ${b.phase || 1}`, type, version: b.version, phase: (b.phase || 1) - 1, start: b.start_date, end: b.end_date || "",
        status: b.verification_status === "verified" ? "officiel" : "leak", dateEstimated: false, source: "GachaPoint-Data",
        items: [...five.map((n) => item(n, 5, kind)), ...(b.featured_four_stars_en || []).map((n) => item(n, 4, kind))] });
    }
    out.push({ ...standardBanner("zzz", STANDARD.zzz.items, STANDARD.zzz.start, "GachaPoint-Data"), items: STANDARD.zzz.items.map((n) => item(n, 5, "char")) });
    return out;
  },
};

// Touhou LostWord: prayer names listed by the TLW Wiki (no dates, no featured units published there)
SOURCES.tlw = {
  label: "Touhou LostWord Wiki (wiki.gg, liste sans dates)",
  urls: { prayers: "https://touhoulostword.wiki.gg/api.php?action=parse&page=Prayer&prop=wikitext&format=json&origin=*" },
  async load(fetchText) {
    // wiki.gg blocks browser user agents: web build goes through the site relay, desktop through Electron
    const t = JSON.parse(await (window.gachadesk?.fetchText ? fetchText(this.urls.prayers) : getText(this.urls.prayers))).parse?.wikitext?.["*"] || "";
    const lim = t.split(/===\s*Limited Time Prayers\s*===/)[1] || "";
    const out = [];
    let cls = "";
    for (const line of lim.split("\n")) {
      const h = /^====\s*(.+?)\s*====/.exec(line);
      if (h) { cls = h[1]; continue; }
      const m = /^\*\s*\[\[([^\]|]+)(?:\|([^\]]+))?\]\]/.exec(line);
      if (!m) continue;
      const name = (m[2] || m[1]).trim();
      const id = `tlw-${cls.toLowerCase().replace(/[^a-z0-9]+/g, "-")}-${name.toLowerCase().replace(/[^a-z0-9]+/g, "-")}`;
      if (out.some((b) => b.id === id)) continue;
      out.push({ id, name, type: "char", category: cls, start: "", end: "", status: "officiel", dateEstimated: false, source: "Touhou LostWord Wiki", items: [] });
    }
    return out;
  },
};

// WuWa Wiki "Banner History" page: every limited banner since 1.0 (dates without time, server clock)
const MONTHS = { Jan: 1, Feb: 2, Mar: 3, Apr: 4, May: 5, Jun: 6, Jul: 7, Aug: 8, Sep: 9, Oct: 10, Nov: 11, Dec: 12 };
function wwRange(txt) {
  const [a, b] = (txt || "").replace(/&#8211;|&ndash;/g, "–").split(/\s+[–-]\s+/);
  const p = (x) => { const m = /([A-Z][a-z]{2})\s+(\d+)(?:,\s*(\d{4}))?/.exec(x || ""); return m ? { m: MONTHS[m[1]], d: +m[2], y: m[3] ? +m[3] : null } : null; };
  const s = p(a), e = p(b);
  if (!s || !e || !e.y) return null;
  const sy = s.y || (s.m > e.m ? e.y - 1 : e.y);
  const f = (y, m, d) => `${y}-${String(m).padStart(2, "0")}-${String(d).padStart(2, "0")}`;
  return [f(sy, s.m, s.d), f(e.y, e.m, e.d)];
}
const unesc = (x) => x.replace(/&#39;/g, "'").replace(/&amp;/g, "&").replace(/&quot;/g, '"').trim();
export function parseWuwaHistory(html) {
  const out = [];
  for (const v of html.split('<details class="bh-v"').slice(1)) {
    const ver = (/class="bh-vn">([^<]+)</.exec(v) || [])[1];
    v.split('<div class="bh-p">').slice(1).forEach((p, k) => {
      const range = wwRange((/class="bh-pdates">([^<]+)</.exec(p) || [])[1]);
      if (!ver) return;
      const [head, list = ""] = p.split('<ul class="bh-banners">');
      const four = [...head.matchAll(/href="\/characters\/([^/]+)\/" data-tip="([^"]+)"/g)].map((m) => ({ id: m[1], name: unesc(m[2]), rarity: 4, kind: "char", img: `${WW}/assets/characters/${m[1]}/circle-sm.webp` }));
      for (const b of list.split('<li class="bh-b"').slice(1)) {
        const c = /class="bh-bnm" href="\/characters\/([^/]+)\/">([^<]+)</.exec(b);
        const own = wwRange((/class="bh-bdates">([^<]+)</.exec(b) || [])[1]) || range;
        if (!c || !own) continue;
        const title = unesc((/class="bh-btitle">([^<]+)</.exec(b) || [])[1] || c[2]);
        const base = { version: ver, phase: k, start: own[0], end: own[1], status: "officiel", dateEstimated: false, source: "WuWa Wiki" };
        out.push({ ...base, id: `ww-h-${ver}-${k}-${c[1]}`, name: title, type: "char", items: [{ id: c[1], name: unesc(c[2]), rarity: 5, kind: "char", img: `${WW}/assets/characters/${c[1]}/circle-sm.webp` }, ...four] });
        const w = /\/assets\/game\/weapon\/(\d+)-sm\.webp[\s\S]*?Rate-up weapon<\/span>([^<]+)</.exec(b);
        if (w) out.push({ ...base, id: `ww-hw-${ver}-${k}-${c[1]}`, name: `${unesc(w[2])} (arme)`, type: "weapon", items: [{ id: w[1], name: unesc(w[2]), rarity: 5, kind: "weapon", img: `${WW}/assets/game/weapon/${w[1]}-sm.webp` }] });
      }
    });
  }
  return out;
}

// WuWa: WuWa Wiki open API (current + announced banners, times from official notices; kept forever once seen)
const WW = "https://wuwawiki.com";
SOURCES.wuwa = {
  label: "WuWa Wiki (communautaire, horaires des annonces officielles Kuro Games)",
  urls: { banners: `${WW}/api/v1/banners.json`, history: `${WW}/banners/history/` },
  async load(fetchText) {
    const [j, hist] = await Promise.all([fetchText(this.urls.banners).then(JSON.parse), fetchText(this.urls.history).then(parseWuwaHistory).catch(() => [])]);
    const wimg = Object.fromEntries(hist.flatMap((b) => b.items.filter((i) => i.kind === "weapon" && i.img).map((i) => [norm(i.name), i.img])));
    const img = (slug) => (slug ? `${WW}/assets/characters/${slug}/circle-sm.webp` : undefined);
    const ch = (x, rarity) => ({ id: x.slug || x.name.toLowerCase().replace(/\W+/g, "_"), name: x.name, rarity, kind: "char", ...(x.slug ? { img: img(x.slug) } : {}) });
    const out = [];
    // new weapons not yet on the history page: icon id from the featured Resonator's page data
    await Promise.all((j.banners || []).filter((b) => b.featured_weapon_5star?.name && !wimg[norm(b.featured_weapon_5star.name)] && b.featured_5star?.[0]?.slug).map(async (b) => {
      try {
        const c = JSON.parse(await fetchText(`${WW}/api/v1/characters/${b.featured_5star[0].slug}.json`));
        const w = [c.weapons?.best, ...(c.weapons?.other_5star || [])].find((x) => x && sameItem(x.name, b.featured_weapon_5star.name));
        if (w?.id) wimg[norm(w.name)] = `${WW}/assets/game/weapon/${w.id}-sm.webp`;
      } catch { /* icon stays a text placeholder */ }
    }));
    for (const b of j.banners || []) {
      if (!b.start_utc || !(b.featured_5star || []).length) continue;
      const base = { version: b.version, phase: (b.phase || 1) - 1, start: b.start_utc, end: b.end_utc || "", status: "officiel", dateEstimated: false, source: "WuWa Wiki" };
      out.push({ ...base, id: `ww-${b.id}`, name: b.name || `Version ${b.version}`, type: "char", items: [...b.featured_5star.map((x) => ch(x, 5)), ...(b.featured_4star || []).map((x) => ch(x, 4))] });
      const wn = b.featured_weapon_5star?.name;
      if (wn) out.push({ ...base, id: `ww-w-${b.id}`, name: `${wn} (arme)`, type: "weapon", items: [{ id: wn.toLowerCase().replace(/\W+/g, "_"), name: wn, rarity: 5, kind: "weapon", ...(wimg[norm(wn)] ? { img: wimg[norm(wn)] } : {}) }] });
    }
    // past banners (history page): kept unless the API already has the same banner
    for (const h of hist) if (!out.some((b) => b.type === h.type && b.start.slice(0, 10) === h.start && b.items.some((i) => sameItem(i.name, h.items[0].name)))) out.push(h);
    const std = j.standard_banner?.five_star || [];
    if (std.length) out.push({ ...standardBanner("wuwa", [], STANDARD.wuwa.start, "WuWa Wiki"), items: std.map((x) => ch(x, 5)) });
    if (!out.length) throw new Error("Source WuWa vide ou illisible");
    return out;
  },
};

export async function fetchBannerDb(gameId) {
  const src = SOURCES[gameId];
  if (!src) throw new Error("Aucune source de données compatible pour ce jeu");
  const fetchText = async (u) => {
    if (window.gachadesk?.fetchText) return window.gachadesk.fetchText(u);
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
  return { banners, updatedAt: new Date().toISOString(), source: src.label, schema: SCHEMA[gameId] };
}

// merge keeps every previously known banner (history is never deleted)
export function mergeDb(prev, next) {
  const srcs = new Set(next.banners.map((b) => b.source));
  const map = new Map((prev?.banners || []).filter((b) => srcs.has(b.source)).map((b) => [b.id, b]));
  for (const b of next.banners) map.set(b.id, b);
  return { ...next, banners: [...map.values()] };
}

export const STATUS = {
  officiel: { label: "Officiel", cls: "chip-ok" },
  leak: { label: "Leak sérieux", cls: "chip-warn" },
  estimation: { label: "ESTIMATION", cls: "chip-bad" },
};

const IMG_SRC = { "GachaPoint-Data": "zzz", "WuWa Wiki": "wuwa" };
const ITEM_IMG = {};
export const itemImg = (game, name) => ITEM_IMG[`${game}:${norm(name)}`] || null;

export function allBanners(gs) {
  const src = gs.bannerDb?.banners?.[0]?.source;
  if (src === "lufel.net") registerP5x(gs.bannerDb.banners);
  if (IMG_SRC[src]) { for (const b of gs.bannerDb.banners) for (const i of b.items) if (i.img) ITEM_IMG[`${IMG_SRC[src]}:${norm(i.name)}`] = i.img; }
  return [...(gs.bannerDb?.banners || []), ...gs.banners].sort((a, b) => (a.start || "9999").localeCompare(b.start || "9999"));
}

export function phaseOf(b) {
  if (b.permanent) return "permanent";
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

let P5X_NAMES = {};
export function registerP5x(banners) { for (const b of banners || []) for (const i of b.items) if (i.img) P5X_NAMES[i.name.toLowerCase()] = i.id; }
export const p5xKr = (name) => P5X_NAMES[(name || "").toLowerCase()] || null;
