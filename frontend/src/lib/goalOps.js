import { uid } from "@/lib/store";
import { DATA, defaultPlan } from "@/lib/planner";
import { allBanners, phaseOf, sameItem } from "@/lib/bannerData";
import { hsrCharByName } from "@/lib/hsrPack";

export const PRIORITIES = [
  { id: "absolue", label: "Priorité absolue", cls: "chip-bad", rank: 0 },
  { id: "important", label: "Important", cls: "chip-accent", rank: 1 },
  { id: "secondaire", label: "Secondaire", cls: "", rank: 2 },
];
export const prio = (id) => PRIORITIES.find((p) => p.id === id) || PRIORITIES[1];

export function bannerKeyFor(gameId, type, kind) {
  if (type === "chronicled" && gameId === "genshin") return "chronicled";
  if (type === "standard") return "standard";
  if (type === "weapon" || type === "lc" || kind === "weapon") return gameId === "hsr" ? "lc" : "weapon";
  return "char";
}

export function findGoal(gs, name) {
  return gs.goals.find((g) => !g.done && sameItem(g.name, name));
}

export function addGoalFromItem(s, gameId, item, banner, priority = "important") {
  const g = s.games[gameId];
  if (findGoal(g, item.name)) return null;
  const ph = banner ? phaseOf(banner) : null;
  const goal = {
    id: uid(), name: item.name, itemId: item.id || "", kind: item.kind || "char", rarity: item.rarity || null,
    bannerKey: bannerKeyFor(gameId, banner?.type, item.kind), copies: 1, priority,
    bannerId: banner && ph !== "past" ? banner.id : "", targetDate: "", owned: !!g.owned[item.name], planId: "",
  };
  if (goal.kind === "char") {
    const hc = gameId === "hsr" ? hsrCharByName(item.name) : null;
    const dbChar = hc ? { id: hc.id, name: hc.name } : DATA[gameId].CHARACTERS.find((c) => sameItem(c.name, item.name));
    let plan = g.plans.find((p) => (dbChar && p.charId === dbChar.id) || sameItem(p.customChar?.name, item.name));
    if (!plan) {
      const id = dbChar ? dbChar.id : `custom-${uid()}`;
      plan = defaultPlan(gameId, id, dbChar ? null : { id, name: item.name, rarity: item.rarity, element: "", role: "", weapon: "—" });
      plan.owned = goal.owned;
      g.plans.push(plan);
    }
    plan.goalId = goal.id;
    goal.planId = plan.id;
  }
  g.goals.push(goal);
  return goal;
}

export function removeGoal(s, gameId, goalId) {
  const g = s.games[gameId];
  g.goals = g.goals.filter((x) => x.id !== goalId);
  for (const p of g.plans) if (p.goalId === goalId) p.goalId = "";
}

export function completeGoal(s, gameId, goalId, done = true) {
  const g = s.games[gameId].goals.find((x) => x.id === goalId);
  if (!g) return;
  g.done = done;
  g.doneAt = done ? new Date().toISOString() : null;
  if (done) setOwned(s, gameId, g.name, true);
}

export function setOwned(s, gameId, name, value) {
  const g = s.games[gameId];
  if (value) g.owned[name] = true; else delete g.owned[name];
  for (const x of g.goals) if (sameItem(x.name, name)) x.owned = value;
  for (const p of g.plans) if (sameItem(p.customChar?.name, name) || sameItem(DATA[gameId].CHARACTERS.find((c) => c.id === p.charId)?.name, name)) p.owned = value;
}

export function goalBanner(gs, goal) {
  return allBanners(gs).find((b) => b.id === goal.bannerId) || null;
}
