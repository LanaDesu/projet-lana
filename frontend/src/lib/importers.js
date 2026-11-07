const STANDARD_5 = {
  genshin: ["Diluc", "Jean", "Keqing", "Mona", "Qiqi", "Tighnari", "Dehya", "Yumemizuki Mizuki"],
  hsr: ["Bailu", "Bronya", "Clara", "Gepard", "Himeko", "Welt", "Yanqing"],
};
const TYPES = {
  genshin: { char: ["301", "400"], weapon: ["302"] },
  hsr: { char: ["11"], lc: ["12"] },
};

const byId = (a, b) => (a.id.length - b.id.length) || (a.id < b.id ? -1 : a.id > b.id ? 1 : 0);

function extractList(json, gameId) {
  if (gameId === "genshin" && Array.isArray(json.hk4e)) return json.hk4e[0]?.list || [];
  if (gameId === "hsr" && Array.isArray(json.hkrpg)) return json.hkrpg[0]?.list || [];
  return json.list || [];
}

// Parses UIGF v3/v4 or SRGF exports and returns pity per banner type.
export function parseWishHistory(json, gameId) {
  const types = TYPES[gameId];
  if (!types) throw new Error("Import non supporté pour ce jeu");
  const list = extractList(json, gameId);
  if (!list.length) throw new Error("Aucun historique trouvé dans le fichier");
  const result = { total: list.length, banners: {}, fiveStars: [] };
  for (const [key, codes] of Object.entries(types)) {
    const items = list.filter((x) => codes.includes(String(x.gacha_type))).sort(byId);
    let count = 0, last5 = null;
    for (const it of items) {
      count++;
      if (String(it.rank_type) === "5") { result.fiveStars.push({ name: it.name, pity: count, time: it.time, banner: key }); last5 = it; count = 0; }
    }
    const guaranteed = key === "char" && last5 ? STANDARD_5[gameId].includes(last5.name) : false;
    result.banners[key] = { pity: count, guaranteed, last5: last5?.name || null, pulls: items.length };
  }
  return result;
}
