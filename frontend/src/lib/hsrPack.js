import { useEffect, useState } from "react";
import { getData, putData } from "@/lib/media";

// HSR game data pack from Mar-7th/StarRailRes (datamined game data, FR locale). Cached locally (IndexedDB).
const BASE = "https://raw.githubusercontent.com/Mar-7th/StarRailRes/master";
export const HSR_RES = BASE;
let PACK = null;
const subs = new Set();

export const getHsrPack = () => PACK;

async function fetchJson(path) {
  const ext = typeof window !== "undefined" && window.gachadesk?.fetchText;
  const txt = ext ? await window.gachadesk.fetchText(`${BASE}/${path}`) : await (await fetch(`${BASE}/${path}`)).text();
  return JSON.parse(txt);
}

export async function buildHsrPack() {
  const [chars, promos, trees, items, en] = await Promise.all([...["characters", "character_promotions", "character_skill_trees", "items"].map((f) => fetchJson(`index_new/fr/${f}.json`)), fetchJson("index_new/en/characters.json")]);
  const used = new Set();
  const enNames = Object.fromEntries(Object.values(en).map((c) => [c.name.replace("{NICKNAME}", "Trailblazer").toLowerCase().replace(/\W/g, ""), c.id]));
  const out = { enNames, updatedAt: new Date().toISOString(), source: "Mar-7th/StarRailRes (données du jeu, FR)", chars: {}, items: {} };
  for (const c of Object.values(chars)) {
    if (!promos[c.id]) continue;
    const ts = (c.skill_trees || []).map((id) => trees[id]).filter(Boolean).map((t) => ({
      id: t.id, name: t.name, max: t.max_level, levels: (t.levels || []).map((l) => l.materials || []),
    }));
    const p = promos[c.id].materials || [];
    [...p.flat(), ...ts.flatMap((t) => t.levels.flat())].forEach((m) => used.add(m.id));
    const name = c.name.replace('{NICKNAME}', 'Pionnier');
    const dup = Object.values(chars).filter((x) => x.name === c.name).length > 1;
    out.chars[c.id] = { id: c.id, name: dup ? `${name} (${c.path} · ${c.element})` : name, rarity: c.rarity, path: c.path, element: c.element, icon: c.icon, promotions: p, trees: ts };
  }
  for (const id of used) { const it = items[id]; if (it) out.items[id] = { name: it.name, icon: it.icon, rarity: it.rarity, from: (it.come_from || []).slice(0, 3).join(" · ") }; }
  return out;
}

export async function loadHsrPack(force = false) {
  if (!force) {
    const cached = await getData("hsr-pack-v3").catch(() => null);
    if (cached) { PACK = cached; subs.forEach((f) => f()); if (Date.now() - new Date(cached.updatedAt) < 7 * 86400000) return PACK; }
  }
  const fresh = await buildHsrPack();
  await putData("hsr-pack-v3", fresh);
  PACK = fresh;
  subs.forEach((f) => f());
  return PACK;
}

export function useHsrPack() {
  const [, set] = useState(0);
  useEffect(() => { const f = () => set((x) => x + 1); subs.add(f); return () => subs.delete(f); }, []);
  return PACK;
}

export const hsrCharByName = (name) => {
  if (!PACK) return null;
  const n = (name || "").toLowerCase().replace(/\W/g, "");
  return Object.values(PACK.chars).find((c) => c.name.toLowerCase().replace(/\W/g, "") === n) || PACK.chars[PACK.enNames?.[n]] || null;
};

// requirements: promotions cur->tgt (0..6), main skills (trees with max>1) cur->tgt, minor traces (max==1) if wanted
export function hsrRequirements(c, cur, tgt) {
  const m = {};
  const add = (mat, category) => {
    const it = PACK.items[mat.id] || { name: `Objet ${mat.id}` };
    const k = mat.id;
    if (!m[k]) m[k] = { key: k, id: `h:${c.id}:${k}`, name: it.name, qty: 0, category, family: "hsr", invKey: `hsr:${k}`, verified: true, icon: it.icon ? `${BASE}/${it.icon}` : null, src: { type: "hsr", where: it.from || "—" } };
    m[k].qty += mat.num;
  };
  const pc = Math.max(0, Math.min(6, Math.round(cur.level || 0))), pt = Math.max(pc, Math.min(6, Math.round(tgt.level || 0)));
  for (let i = pc; i < pt; i++) (c.promotions[i] || []).forEach((x) => add(x, "Ascension"));
  const main = c.trees.filter((t) => t.max > 1);
  main.forEach((t, k) => {
    const a = Math.max(1, cur.talents[k] || 1), b = Math.min(t.max, Math.max(a, tgt.talents[k] ?? t.max));
    for (let l = a; l < b; l++) (t.levels[l] || []).forEach((x) => add(x, "Traces"));
  });
  if (tgt.minor && !cur.minor) c.trees.filter((t) => t.max === 1).forEach((t) => (t.levels[0] || []).forEach((x) => add(x, "Traces mineures")));
  return Object.values(m).map((x) => (x.key === "2" ? { ...x, category: "Crédits" } : x));
}
