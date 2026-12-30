import * as G from "@/data/genshin";
import * as H from "@/data/hsr";
import * as P from "@/data/p5x";
import * as Z from "@/data/zzz";
import * as W from "@/data/wuwa";
import * as T from "@/data/tlw";
import { getHsrPack, hsrRequirements, hsrCharByName } from "@/lib/hsrPack";

export const DATA = { genshin: G, hsr: H, p5x: P, zzz: Z, wuwa: W, tlw: T };
const uid = () => Math.random().toString(36).slice(2, 10);

export function defaultPlan(gameId, charId, customChar) {
  const g = gameId === "genshin" && !customChar;
  return {
    id: uid(), charId, customChar: customChar || null, owned: false, goalId: "", targetDate: "",
    current: { level: g ? "1" : 0, talents: [1, 1, 1, 1, 1], weapon: "", weaponLevel: 1, minor: false },
    target: { level: g ? "90" : 6, talents: [10, 10, 10, 10, 10], weapon: "", weaponLevel: 90, gear: "", minor: true },
    custom: [], checked: {}, ownedGear: {},
  };
}

export const DAY_NAMES = ["Dim", "Lun", "Mar", "Mer", "Jeu", "Ven", "Sam"];

// community estimates (editable later) — clearly labelled in UI
export const EST = {
  talentRun: { equiv: 10.2, resin: 20 }, // domain IV avg in "tier-1 equivalent"
  bossRun: { qty: 2.5, resin: 40 },
  weeklyRun: { qty: 0.5, resin: 30 },
  expRun: { exp: 100000, resin: 20 },
  moraRun: { mora: 60000, resin: 20 },
};

function add(map, key, item) {
  if (!item.qty) return;
  if (map[key]) map[key].qty += item.qty;
  else map[key] = { ...item, key };
}

export function genshinRequirements(char, cur, tgt) {
  const m = {};
  const lvIdx = (id) => G.LEVELS.findIndex((l) => l.id === id);
  const from = G.LEVELS[Math.max(0, lvIdx(cur.level))], to = G.LEVELS[Math.max(0, lvIdx(tgt.level))];
  const gem = G.GEMS[char.element];
  const book = G.BOOKS[char.book];
  const commons = G.COMMONS[char.common];
  for (let ph = from.ph + 1; ph <= to.ph; ph++) {
    const a = G.ASCENSION[ph - 1];
    add(m, `gem${a.gem[0]}`, { name: `${G.GEM_TIERS[a.gem[0]]} d'${gem}`, qty: a.gem[1], category: "Élévation", tier: a.gem[0], family: "gem", src: { type: "boss", where: char.boss.from } });
    add(m, "boss", { name: char.boss.name, qty: a.boss, category: "Élévation", family: "boss", src: { type: "boss", where: char.boss.from } });
    add(m, "local", { name: char.local, qty: a.local, category: "Élévation", family: "local", src: { type: "world", where: "Spécialité locale (réapparition 48 h)" } });
    add(m, `common${a.common[0]}`, { name: commons[a.common[0]], qty: a.common[1], category: "Élévation", tier: a.common[0], family: "common", src: { type: "enemy", where: "Ennemis du monde" } });
    add(m, "mora", { name: "Mora", qty: a.mora, category: "Mora", family: "mora", src: { type: "mora" } });
  }
  const exp = Math.max(0, (G.EXP_CUM[to.lv] || 0) - (G.EXP_CUM[from.lv] || 0));
  if (exp) {
    add(m, "exp", { name: "EXP (Expérience du héros = 20 000)", qty: exp, category: "Niveau", family: "exp", display: `${Math.ceil(exp / 20000)} Expériences du héros`, src: { type: "exp" } });
    add(m, "mora", { name: "Mora", qty: exp / 5, category: "Mora", family: "mora", src: { type: "mora" } });
  }
  for (let t = 0; t < 3; t++) {
    const lo = Math.max(1, Math.min(10, Math.round(cur.talents[t] || 1))), hi = Math.max(1, Math.min(10, Math.round(tgt.talents[t] || 1)));
    for (let l = lo + 1; l <= hi; l++) {
      const c = G.TALENT[l - 2];
      add(m, `book${c.book[0]}`, { name: `${G.BOOK_TIERS[c.book[0]]} de la ${char.book}`.replace("de la Or", "de l'Or").replace("de la Ingéniosité", "de l'Ingéniosité").replace("de la Diligence", "de la Diligence"), qty: c.book[1], category: "Aptitudes", tier: c.book[0], family: "book", src: { type: "domain", where: `${book.domain} (${book.region})`, days: [...book.days, 0] } });
      add(m, `common${c.common[0]}`, { name: commons[c.common[0]], qty: c.common[1], category: "Aptitudes", tier: c.common[0], family: "common", src: { type: "enemy", where: "Ennemis du monde" } });
      add(m, "weekly", { name: char.weekly.name, qty: c.weekly, category: "Aptitudes", family: "weekly", src: { type: "weekly", where: `Boss hebdomadaire : ${char.weekly.from}` } });
      add(m, "crown", { name: "Couronne de la sagesse", qty: c.crown, category: "Aptitudes", family: "crown", src: { type: "limited", where: "Événements / Offrandes (quantité limitée)" } });
      add(m, "mora", { name: "Mora", qty: c.mora, category: "Mora", family: "mora", src: { type: "mora" } });
    }
  }
  return Object.values(m).map((x) => ({ ...x, qty: Math.round(x.qty), id: `g:${char.id}:${x.key}`, invKey: `${x.family}:${x.name}`, verified: true }));
}

export function planItems(gameId, plan) {
  const db = DATA[gameId];
  const char = findChar(gameId, plan.charId, plan);
  const hc = gameId === "hsr" ? getHsrPack()?.chars[char?.id] : null;
  const base = gameId === "genshin" && char?.book ? genshinRequirements(char, plan.current, plan.target) : hc ? hsrRequirements(hc, plan.current, plan.target) : [];
  const custom = (plan.custom || []).map((c) => ({ ...c, invKey: `custom:${c.name}`, verified: false, custom: true, src: { type: "custom", where: c.source, energyPerRun: c.energyPerRun, yieldPerRun: c.yieldPerRun } }));
  return { char, items: [...base, ...custom], meta: db.META };
}

export function findChar(gameId, charId, plan) {
  if (gameId === "hsr" && getHsrPack()) {
    const c = getHsrPack().chars[charId] || hsrCharByName(DATA.hsr.CHARACTERS.find((x) => x.id === charId)?.name || plan?.customChar?.name);
    if (c) return { id: c.id, name: c.name, rarity: c.rarity, element: c.element, weapon: c.path, role: "" };
  }
  return DATA[gameId].CHARACTERS.find((c) => c.id === charId) || plan?.customChar || null;
}

// checked stores the quantity marked as obtained (true = legacy full)
export function rawOwned(item, inv, plan) {
  const c = plan?.checked?.[item.id];
  const marked = c === true ? item.qty : Number(c) || 0;
  return Math.max(marked, Number(inv[item.invKey]) || 0);
}

export function ownedOf(item, inv, plan) {
  return Math.min(item.qty, rawOwned(item, inv, plan));
}

export function planProgress(items, inv, plan) {
  const valid = items.filter((i) => i.qty > 0);
  if (!valid.length) return 0;
  return valid.reduce((s, i) => s + ownedOf(i, inv, plan) / i.qty, 0) / valid.length;
}

// returns farming tasks, sorted by priority, plus total energy & days
// first calendar day offset by which `runs` domain runs are done, only on allowed weekdays
function rotationDays(runs, days, runsPerDay, today) {
  if (runsPerDay <= 0) return null;
  let left = runs;
  for (let k = 0; k < 400; k++) {
    if (days.includes((today + k) % 7)) left -= runsPerDay;
    if (left <= 0) return k + 1;
  }
  return null;
}

export function farmingPlan(gameId, items, inv, plan, energyPerDay, today = new Date().getDay(), currentEnergy = 0) {
  const missing = (i) => Math.max(0, i.qty - ownedOf(i, inv, plan));
  const tasks = [];
  const books = items.filter((i) => i.family === "book");
  if (books.length) {
    const req = books.reduce((s, i) => s + i.qty * 3 ** i.tier, 0);
    const own = books.reduce((s, i) => s + rawOwned(i, inv, plan) * 3 ** i.tier, 0);
    const miss = Math.max(0, req - own);
    if (miss) {
      const runs = Math.ceil(miss / EST.talentRun.equiv);
      const days = books[0].src.days;
      const rd = rotationDays(runs, days, Math.floor(energyPerDay / EST.talentRun.resin), today);
      tasks.push({ prio: 2, label: `Livres d'aptitude (${books[0].name.split(" ").slice(2).join(" ")})`, where: books[0].src.where, days, availableToday: days.includes(today), runs, energy: runs * EST.talentRun.resin, est: true, minDays: rd });
    }
  }
  for (const i of items) {
    const miss = missing(i);
    if (!miss || i.family === "book") continue;
    const t = i.src.type;
    if (t === "weekly") { const runs = Math.ceil(miss / EST.weeklyRun.qty); tasks.push({ prio: 1, label: i.name, where: i.src.where, runs, energy: runs * EST.weeklyRun.resin, weeks: runs, availableToday: true, est: true, miss }); }
    else if (t === "boss" && i.family === "boss") { const runs = Math.ceil(miss / EST.bossRun.qty); tasks.push({ prio: 3, label: i.name, where: i.src.where, runs, energy: runs * EST.bossRun.resin, availableToday: true, est: true, miss }); }
    else if (t === "boss") tasks.push({ prio: 3, label: i.name, where: `${i.src.where} (butin secondaire)`, availableToday: true, miss });
    else if (t === "world") tasks.push({ prio: 4, label: i.name, where: i.src.where, availableToday: true, miss });
    else if (t === "enemy") tasks.push({ prio: 5, label: i.name, where: i.src.where, availableToday: true, miss });
    else if (t === "limited") tasks.push({ prio: 1, label: i.name, where: i.src.where, availableToday: true, miss, warn: true });
    else if (t === "exp") { const runs = Math.ceil(miss / EST.expRun.exp); tasks.push({ prio: 6, label: "EXP de personnage", where: "Fleur de la révélation (ligne de ley)", runs, energy: runs * EST.expRun.resin, availableToday: true, est: true }); }
    else if (t === "mora") { const runs = Math.ceil(miss / EST.moraRun.mora); tasks.push({ prio: 7, label: "Mora", where: "Fleur de la richesse (ligne de ley)", runs, energy: runs * EST.moraRun.resin, availableToday: true, est: true }); }
    else if (t === "hsr") tasks.push({ prio: 3, label: i.name, where: i.src.where, availableToday: true, miss, unknown: true });
    else if (t === "custom") {
      const y = Number(i.src.yieldPerRun), e = Number(i.src.energyPerRun);
      const runs = y > 0 ? Math.ceil(miss / y) : null;
      tasks.push({ prio: 3, label: i.name, where: i.src.where || "Source à compléter", runs, energy: runs && e ? runs * e : 0, availableToday: true, miss, est: !!runs, unknown: !runs || !e });
    }
  }
  tasks.sort((a, b) => a.prio - b.prio || (b.availableToday - a.availableToday));
  const energy = tasks.reduce((s, t) => s + (t.energy || 0), 0);
  const maxWeeks = Math.max(0, ...tasks.map((t) => t.weeks || 0));
  const minDays = Math.max(0, ...tasks.map((t) => t.minDays || 0));
  const unknown = tasks.some((t) => t.unknown || (t.minDays === null));
  const needed = Math.max(0, energy - (Number(currentEnergy) || 0));
  const days = energyPerDay > 0 && !unknown ? Math.max(Math.ceil(needed / energyPerDay), maxWeeks ? (maxWeeks - 1) * 7 + 1 : 0, minDays) : null;
  return { tasks, energy, days, unknown };
}
