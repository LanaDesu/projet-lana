// Public player profile (nickname, level) by UID through Enka.Network (community, no login). Genshin, HSR, ZZZ.
import { getText } from "@/lib/net";
const URLS = {
  genshin: (uid) => `https://enka.network/api/uid/${uid}/?info`,
  hsr: (uid) => `https://enka.network/api/hsr/uid/${uid}?info`,
  zzz: (uid) => `https://enka.network/api/zzz/uid/${uid}`,
};
export const LEVEL_LABEL = { genshin: "Rang d'aventure", hsr: "Niveau de Pionnier", p5x: "Niveau", zzz: "Niveau d'Inter-Nœud", wuwa: "Niveau d'Union", tlw: "Niveau" };
export const WORLD_LABEL = { genshin: "Niveau du monde", hsr: "Niveau d'équilibre" };
export const canFetchProfile = (gameId) => !!URLS[gameId];

export async function fetchProfile(gameId, uid) {
  if (!URLS[gameId]) throw new Error("Aucune source publique de profil pour ce jeu");
  if (!/^\d{6,12}$/.test(String(uid || ""))) throw new Error("UID invalide");
  const j = JSON.parse(await getText(URLS[gameId](uid)));
  const z = j.PlayerInfo?.SocialDetail?.ProfileDetail;
  const p = gameId === "genshin" ? j.playerInfo : gameId === "zzz" ? (z && { nickname: z.Nickname, level: z.Level }) : j.detailInfo;
  if (!p || (!p.nickname && !p.level)) throw new Error("Profil introuvable (UID inexistant ou profil privé)");
  return { uid: String(uid), ...(p.nickname ? { nickname: p.nickname } : {}), ...(p.level ? { level: p.level } : {}), ...(p.worldLevel != null ? { worldLevel: p.worldLevel } : {}), source: "Enka.Network", at: new Date().toISOString() };
}
