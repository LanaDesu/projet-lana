// Public player profile (nickname, level) by UID through Enka.Network (community, no login). Genshin + HSR only.
const URLS = {
  genshin: (uid) => `https://enka.network/api/uid/${uid}/?info`,
  hsr: (uid) => `https://enka.network/api/hsr/uid/${uid}?info`,
};
export const LEVEL_LABEL = { genshin: "Rang d'aventure", hsr: "Niveau de Pionnier", p5x: "Niveau" };
export const WORLD_LABEL = { genshin: "Niveau du monde", hsr: "Niveau d'équilibre" };
export const canFetchProfile = (gameId) => !!URLS[gameId];

export async function fetchProfile(gameId, uid) {
  if (!URLS[gameId]) throw new Error("Aucune source publique de profil pour ce jeu");
  if (!/^\d{6,12}$/.test(String(uid || ""))) throw new Error("UID invalide");
  let text;
  if (window.gachadesk?.fetchText) text = await window.gachadesk.fetchText(URLS[gameId](uid));
  else {
    try { const r = await fetch(URLS[gameId](uid)); if (!r.ok) throw new Error(`Enka.Network : ${r.status}`); text = await r.text(); }
    catch (e) { throw new Error(/Enka/.test(e.message) ? e.message : "Le navigateur bloque Enka.Network : lecture du profil disponible dans l'application Windows."); }
  }
  const j = JSON.parse(text);
  const p = gameId === "genshin" ? j.playerInfo : j.detailInfo;
  if (!p) throw new Error("Profil introuvable (UID inexistant ou profil privé)");
  return { uid: String(uid), nickname: p.nickname || "", level: p.level || null, worldLevel: p.worldLevel ?? null, source: "Enka.Network", at: new Date().toISOString() };
}
