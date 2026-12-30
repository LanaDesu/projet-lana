import { parseWishFile, parseP5xPayload, parseWuwaRecords } from "@/lib/importers";
import { getText, postJson } from "@/lib/net";

// Official in-game gacha history endpoints (same method as paimon.moe / Star Rail Station): the game generates
// a temporary link (authkey) when the wish history is opened. Read-only, no password.
const CFG = {
  genshin: { host: "https://public-operation-hk4e-sg.hoyoverse.com/gacha_info/api/getGachaLog", types: ["100", "200", "301", "302", "500"] },
  hsr: { host: "https://public-operation-hkrpg-sg.hoyoverse.com/common/gacha_record/api/getGachaLog", types: ["1", "2", "11", "12"] },
  zzz: { host: "https://public-operation-nap-sg.hoyoverse.com/common/gacha_record/api/getGachaLog", types: ["1", "2", "3", "5", "102", "103"], typeParam: "real_gacha_type" },
};
const BIZ = { genshin: "hk4e_", hsr: "hkrpg_", zzz: "nap_" };
const GAME_NAME = { hk4e_: "Genshin Impact", hkrpg_: "Star Rail", nap_: "Zenless Zone Zero" };

// WuWa: the game's convene page link (svr_id, player_id, record_id, resources_id) is read by Kuro's official record API
const WUWA_PAGE = /^aki-gm-resources(-oversea)?\.aki-game\.(net|com)$/;
async function fetchWuwa(link, onProgress) {
  let u;
  try { u = new URL(link.trim()); } catch { throw new Error("Lien invalide"); }
  if (!WUWA_PAGE.test(u.hostname)) throw new Error("Ce lien ne provient pas de la page d'invocation officielle de Wuthering Waves");
  const q = new URLSearchParams(u.hash.split("?")[1] || u.search);
  const p = { playerId: q.get("player_id"), serverId: q.get("svr_id"), recordId: q.get("record_id"), cardPoolId: q.get("resources_id") };
  if (!p.playerId || !p.recordId || !p.serverId) throw new Error("Lien incomplet : rouvrez l'historique d'invocation dans le jeu puis recopiez le lien");
  const api = u.hostname.includes("oversea") ? "https://gmserver-api.aki-game2.net/gacha/record/query" : "https://gmserver-api.aki-game2.com/gacha/record/query";
  const list = [];
  for (let type = 1; type <= 7; type++) {
    const res = JSON.parse(await postJson(api, { ...p, cardPoolType: type, languageCode: q.get("lang") || "en" }));
    if (res.code !== 0) throw new Error(/record|expire|invalid/i.test(res.message || "") ? "Lien expiré : rouvrez l'historique d'invocation dans le jeu" : `Kuro Games : ${res.message || res.code}`);
    list.push(...(res.data || []).map((r) => ({ ...r, cardPoolType: type })));
    onProgress?.(list.length, String(type));
    await sleep(300);
  }
  if (!list.length) throw new Error("Aucun enregistrement renvoyé par Kuro : lien expiré ou historique vide (~6 mois conservés). Rouvrez l'historique d'invocation dans le jeu puis réessayez.");
  return parseWuwaRecords(list, { uid: p.playerId });
}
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
  try { json = JSON.parse(await getText(`${P5X_SERVICE}?url=${encodeURIComponent(u.href)}&translate=true`, undefined, 300000)); }
  catch (e) { throw new Error(/JSON/.test(e.message) ? "Réponse illisible : lien expiré ? Rouvrez l'historique dans le jeu" : e.message); }
  if (!json?.data && (json?.msg || json?.status)) throw new Error(`P5X : ${json.msg || "lien refusé"} — rouvrez l'historique dans le jeu puis recopiez le lien`);
  return parseP5xPayload(json);
}

export async function fetchOfficialHistory(gameId, link, onProgress) {
  if (gameId === "p5x") return fetchP5x(link);
  if (gameId === "wuwa") return fetchWuwa(link, onProgress);
  const cfg = CFG[gameId];
  if (!cfg) throw new Error("Aucune API d'historique pour ce jeu");
  let u;
  try { u = new URL(link.trim()); } catch { throw new Error("Lien invalide"); }
  const q = new URLSearchParams(u.search || u.hash.split("?")[1] || "");
  if (!q.get("authkey")) throw new Error("Le lien ne contient pas d'authkey (ouvrez l'historique des vœux dans le jeu puis réessayez)");
  const biz = q.get("game_biz");
  if (biz && !biz.startsWith(BIZ[gameId])) throw new Error(`Ce lien est celui de ${GAME_NAME[Object.keys(GAME_NAME).find((k) => biz.startsWith(k))] || "un autre jeu"}, pas de ce jeu`);
  if (!OFFICIAL_HOST.test(u.hostname)) throw new Error("Ce lien ne provient pas d'un domaine HoYoverse officiel");
  const base = u.pathname.includes("getGachaLog") && OFFICIAL_HOST.test(u.hostname) ? `${u.origin}${u.pathname}` : cfg.host;
  const list = [];
  for (const type of cfg.types) {
    let end = "0";
    for (let page = 1; page < 500; page++) {
      q.set(cfg.typeParam || "gacha_type", type); q.set("page", String(page)); q.set("size", "20"); q.set("end_id", end);
      if (gameId === "genshin") q.set("init_type", type);
      if (gameId === "zzz") { // ZZZ: pool id x001 for the base channels; rerun channels 102/103 use the base type 2/3
        const t = Number(type) > 100 ? String(Number(type) - 100) : type;
        q.set("init_log_gacha_base_type", t);
        if (Number(type) > 100) { q.delete("gacha_type"); q.delete("init_log_gacha_type"); } else { q.set("gacha_type", `${type}001`); q.set("init_log_gacha_type", `${type}001`); }
      }
      if (!q.get("game_biz")) q.set("game_biz", `${BIZ[gameId]}global`);
      const res = JSON.parse(await getText(`${base}?${q.toString()}`));
      if (res.retcode !== 0 && Number(type) > 100 && ![-100, -101].includes(res.retcode)) break; // rerun channel not available on this server
      if (res.retcode !== 0) throw new Error(res.retcode === -101 ? "Lien expiré (valable ~24 h) : rouvrez l'historique des vœux dans le jeu" : res.retcode === -100 || /base64|authkey/i.test(res.message || "") ? "Lien invalide (authkey incorrecte) : recopiez le lien complet depuis le jeu" : `API : ${res.message}`);
      const rows = (res.data?.list || []).map((r) => (cfg.typeParam ? { ...r, real_gacha_type: type } : r));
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
