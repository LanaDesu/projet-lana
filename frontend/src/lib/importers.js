const STANDARD_5 = {
  genshin: ["Diluc", "Jean", "Keqing", "Mona", "Qiqi", "Tighnari", "Dehya", "Yumemizuki Mizuki"],
  hsr: ["Bailu", "Bronya", "Clara", "Gepard", "Himeko", "Welt", "Yanqing"],
};
const TYPES = {
  genshin: { char: ["301", "400"], weapon: ["302"], chronicled: ["500"], standard: ["200"], beginner: ["100"] },
  hsr: { char: ["11"], lc: ["12"], standard: ["1"], beginner: ["2"] },
  p5x: { char: ["Fortune"], weapon: ["Weapon"], standard: ["Gold"], confirmed: ["Confirmed"], weapon_confirmed: ["Weapon_Confirmed"], beginner: ["Newcomer"] },
};

// P5X history (lufel.net export or p5x.iant.kr response): {data: {Fortune: {records: [{fivestar, record: [...]}]}}}
export function parseP5xPayload(json) {
  const data = json?.data;
  if (!data || typeof data !== "object") throw new Error("Format P5X non reconnu (export lufel.net attendu)");
  const out = [];
  out.pity = {};
  for (const [type, codes] of Object.entries(TYPES.p5x)) {
    const segs = Array.isArray(data[codes[0]]?.records) ? data[codes[0]].records : [];
    out.pity[type] = segs.filter((g) => g && g.fivestar == null).reduce((a, g) => a + (Array.isArray(g.record) ? g.record.length : 0), 0);
    const perTs = new Map();
    for (const r of segs.flatMap((g) => (Array.isArray(g?.record) ? g.record : []))) {
      if (!r || typeof r.name !== "string") continue;
      let ts = Number(r.timestamp ?? r.time ?? 0) || 0;
      if (ts && ts < 1e12) ts *= 1000;
      const ord = r.tsOrder ?? r.ts_order ?? (perTs.set(ts, (perTs.get(ts) ?? -1) + 1), perTs.get(ts));
      out.push({ id: `${String(ts).padStart(13, "0")}${String(ord).padStart(4, "0")}${codes[0]}:${r.name}`, name: r.name, rank: Number(r.grade) || 3, kind: /weapon/i.test(codes[0]) ? "weapon" : "char", type, code: codes[0], time: ts ? new Date(ts).toISOString() : "" });
    }
  }
  if (!out.length) throw new Error("Aucun historique trouvé");
  // profile fields, only if the payload carries them
  const src = { ...(json.info || {}), ...(json.user || {}), ...json };
  const uid = String(src.uid ?? src.userId ?? src.user_id ?? "").trim();
  const nick = typeof (src.nickname ?? src.name) === "string" ? (src.nickname ?? src.name).trim().slice(0, 40) : "";
  const acc = { ...(uid ? { uid } : {}), ...(nick ? { nickname: nick } : {}), ...(Number(src.level) > 0 ? { level: Number(src.level) } : {}) };
  if (Object.keys(acc).length) out.account = acc;
  return out;
}
export const TYPE_LABELS = { char: "Personnage", weapon: "Arme", lc: "Cône de lumière", chronicled: "Chroniques", standard: "Permanente", beginner: "Débutant" };

const sk = (w) => w.id.split(":")[0];
const byId = (a, b) => (sk(a).length - sk(b).length) || (sk(a) < sk(b) ? -1 : sk(a) > sk(b) ? 1 : 0);

function extractList(json, gameId) {
  if (gameId === "genshin" && Array.isArray(json.hk4e)) return json.hk4e[0]?.list || [];
  if (gameId === "hsr" && Array.isArray(json.hkrpg)) return json.hkrpg[0]?.list || [];
  return json.list || [];
}

// Normalizes UIGF v3/v4 or SRGF records to {id, name, rank, kind, type, time}
export function parseWishFile(json, gameId) {
  if (gameId === "p5x") return parseP5xPayload(json);
  const types = TYPES[gameId];
  if (!types) throw new Error("Import non supporté pour ce jeu");
  const list = extractList(json, gameId);
  if (!list.length) throw new Error("Aucun historique trouvé dans le fichier");
  const typeOf = (code) => Object.keys(types).find((k) => types[k].includes(String(code)));
  const out = list.filter((x) => x.id && typeOf(x.gacha_type) && [3, 4, 5].includes(Number(x.rank_type)) && typeof x.name === "string").map((x) => ({
    id: String(x.id), name: x.name, rank: Number(x.rank_type), kind: /arme|weapon|cône|light cone/i.test(x.item_type || "") ? "weapon" : "char",
    type: typeOf(x.gacha_type), code: String(x.gacha_type), time: x.time,
  }));
  const uid = list.find((x) => x.uid)?.uid || json.info?.uid || json.hk4e?.[0]?.uid || json.hkrpg?.[0]?.uid;
  if (uid && /^\d{6,12}$/.test(String(uid))) out.account = { uid: String(uid) };
  return out;
}

export function mergeWishes(prev, next) {
  const map = new Map(prev.map((w) => [w.id, w]));
  let added = 0;
  for (const w of next) if (!map.has(w.id)) { map.set(w.id, w); added++; }
  return { wishes: [...map.values()].sort(byId), added };
}

// per banner type: pity, guarantee, list of 5★ with their pity
export function wishStats(wishes, gameId, standard5 = STANDARD_5[gameId] || []) {
  const out = {};
  for (const type of Object.keys(TYPES[gameId] || {})) {
    const items = wishes.filter((w) => w.type === type);
    if (!items.length) continue;
    let count = 0, count4 = 0, last5 = null;
    const five = [];
    for (const w of items) { count++; count4++; if (w.rank >= 4) count4 = 0; if (w.rank === 5) { five.push({ name: w.name, pity: count, time: w.time }); last5 = w; count = 0; } }
    out[type] = {
      total: items.length, pity: count, pity4: count4, five,
      guaranteed: type === "char" && last5 ? standard5.includes(last5.name) : false,
      avg: five.length ? Math.round(five.reduce((a, f) => a + f.pity, 0) / five.length) : null,
    };
  }
  return out;
}
