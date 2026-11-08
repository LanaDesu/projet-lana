import { parseWishFile, parseP5xPayload } from "@/lib/importers";
import { getText } from "@/lib/net";

// Official in-game gacha history endpoints (same method as paimon.moe / Star Rail Station): the game generates
// a temporary link (authkey) when the wish history is opened. Read-only, no password.
const CFG = {
  genshin: { host: "https://public-operation-hk4e-sg.hoyoverse.com/gacha_info/api/getGachaLog", types: ["100", "200", "301", "302", "500"] },
  hsr: { host: "https://public-operation-hkrpg-sg.hoyoverse.com/common/gacha_record/api/getGachaLog", types: ["1", "2", "11", "12"] },
};
// P5X: the game's history page link is resolved through the community service used by lufel.net
export const P5X_DOMAINS = ["euweb.p5xjpupd.com", "web.p5x-sea.com", "web.p5xjpupd.com", "nsywl-krcard.wmupd.com", "nsywl-gfcard.wmupd.com", "wwwidcweb.p5x.com.tw"];
const P5X_SERVICE = "https://p5x.iant.kr/gacha/get_records";
const OFFICIAL_HOST = /(^|\.)(hoyoverse|mihoyo)\.com$/;
const sleep = (ms) => new Promise((r) => setTimeout(r, ms));

async function fetchP5x(link) {
  let u;
  try { u = new URL(link.trim()); } catch { throw new Error("Lien invalide"); }
  if (!P5X_DOMAINS.includes(u.hostname)) throw new Error("Ce lien ne provient pas d'un serveur P5X connu");
  let json;
  try { json = JSON.parse(await getText(`${P5X_SERVICE}?url=${encodeURIComponent(u.href)}&translate=true`)); }
  catch (e) { throw new Error(/JSON/.test(e.message) ? "Réponse illisible : lien expiré ? Rouvrez l'historique dans le jeu" : e.message); }
  if (!json?.data && (json?.msg || json?.status)) throw new Error(`P5X : ${json.msg || "lien refusé"} — rouvrez l'historique dans le jeu puis recopiez le lien`);
  return parseP5xPayload(json);
}

export async function fetchOfficialHistory(gameId, link, onProgress) {
  if (gameId === "p5x") return fetchP5x(link);
  const cfg = CFG[gameId];
  if (!cfg) throw new Error("Aucune API d'historique pour ce jeu");
  let u;
  try { u = new URL(link.trim()); } catch { throw new Error("Lien invalide"); }
  const q = new URLSearchParams(u.search || u.hash.split("?")[1] || "");
  if (!q.get("authkey")) throw new Error("Le lien ne contient pas d'authkey (ouvrez l'historique des vœux dans le jeu puis réessayez)");
  const biz = q.get("game_biz");
  if (biz && !biz.startsWith(gameId === "genshin" ? "hk4e_" : "hkrpg_")) throw new Error(`Ce lien est celui de ${gameId === "genshin" ? "Star Rail" : "Genshin Impact"}, pas de ce jeu`);
  if (!OFFICIAL_HOST.test(u.hostname)) throw new Error("Ce lien ne provient pas d'un domaine HoYoverse officiel");
  const base = u.pathname.includes("getGachaLog") && OFFICIAL_HOST.test(u.hostname) ? `${u.origin}${u.pathname}` : cfg.host;
  const list = [];
  for (const type of cfg.types) {
    let end = "0";
    for (let page = 1; page < 500; page++) {
      q.set("gacha_type", type); q.set("page", String(page)); q.set("size", "20"); q.set("end_id", end);
      if (gameId === "genshin") q.set("init_type", type);
      if (!q.get("game_biz")) q.set("game_biz", gameId === "genshin" ? "hk4e_global" : "hkrpg_global");
      const res = JSON.parse(await getText(`${base}?${q.toString()}`));
      if (res.retcode !== 0) throw new Error(res.retcode === -101 ? "Lien expiré (valable ~24 h) : rouvrez l'historique des vœux dans le jeu" : res.retcode === -100 ? "Lien invalide (authkey incorrecte) : recopiez le lien complet depuis le jeu" : `API : ${res.message}`);
      const rows = res.data?.list || [];
      list.push(...rows);
      onProgress?.(list.length, type);
      if (rows.length < 20) break;
      end = rows[rows.length - 1].id;
      await sleep(350);
    }
  }
  if (!list.length) return [];
  const parsed = parseWishFile({ list }, gameId);
  if (!parsed.account && list[0]?.uid) parsed.account = { uid: String(list[0].uid) };
  return parsed;
}
