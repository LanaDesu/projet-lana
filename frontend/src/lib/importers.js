const STANDARD_5 = {
  genshin: ["Diluc", "Jean", "Keqing", "Mona", "Qiqi", "Tighnari", "Dehya", "Yumemizuki Mizuki"],
  hsr: ["Bailu", "Bronya", "Clara", "Gepard", "Himeko", "Welt", "Yanqing"],
};
const TYPES = {
  genshin: { char: ["301", "400"], weapon: ["302"], chronicled: ["500"], standard: ["200"], beginner: ["100"] },
  hsr: { char: ["11"], lc: ["12"], standard: ["1"], beginner: ["2"] },
};
export const TYPE_LABELS = { char: "Personnage", weapon: "Arme", lc: "Cône de lumière", chronicled: "Chroniques", standard: "Permanente", beginner: "Débutant" };

const byId = (a, b) => (a.id.length - b.id.length) || (a.id < b.id ? -1 : a.id > b.id ? 1 : 0);

function extractList(json, gameId) {
  if (gameId === "genshin" && Array.isArray(json.hk4e)) return json.hk4e[0]?.list || [];
  if (gameId === "hsr" && Array.isArray(json.hkrpg)) return json.hkrpg[0]?.list || [];
  return json.list || [];
}

// Normalizes UIGF v3/v4 or SRGF records to {id, name, rank, kind, type, time}
export function parseWishFile(json, gameId) {
  const types = TYPES[gameId];
  if (!types) throw new Error("Import non supporté pour ce jeu");
  const list = extractList(json, gameId);
  if (!list.length) throw new Error("Aucun historique trouvé dans le fichier");
  const typeOf = (code) => Object.keys(types).find((k) => types[k].includes(String(code)));
  return list.filter((x) => x.id && typeOf(x.gacha_type)).map((x) => ({
    id: String(x.id), name: x.name, rank: Number(x.rank_type), kind: /arme|weapon|cône|light cone/i.test(x.item_type || "") ? "weapon" : "char",
    type: typeOf(x.gacha_type), code: String(x.gacha_type), time: x.time,
  }));
}

export function mergeWishes(prev, next) {
  const map = new Map(prev.map((w) => [w.id, w]));
  let added = 0;
  for (const w of next) if (!map.has(w.id)) { map.set(w.id, w); added++; }
  return { wishes: [...map.values()].sort(byId), added };
}

// per banner type: pity, guarantee, list of 5★ with their pity
export function wishStats(wishes, gameId) {
  const out = {};
  for (const type of Object.keys(TYPES[gameId] || {})) {
    const items = wishes.filter((w) => w.type === type);
    if (!items.length) continue;
    let count = 0, count4 = 0, last5 = null;
    const five = [];
    for (const w of items) { count++; count4++; if (w.rank >= 4) count4 = 0; if (w.rank === 5) { five.push({ name: w.name, pity: count, time: w.time }); last5 = w; count = 0; } }
    out[type] = {
      total: items.length, pity: count, pity4: count4, five,
      guaranteed: type === "char" && last5 ? STANDARD_5[gameId].includes(last5.name) : false,
      avg: five.length ? Math.round(five.reduce((a, f) => a + f.pity, 0) / five.length) : null,
    };
  }
  return out;
}
