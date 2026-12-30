import { GAMES } from "@/lib/games";
import { useStore } from "@/lib/store";
import { useState } from "react";
import { useMedia, mediaKey } from "@/lib/media";
import { hsrCharByName, HSR_RES } from "@/lib/hsrPack";
import { p5xKr, itemImg } from "@/lib/bannerData";
import { CHARACTERS as TLW } from "@/data/tlw";

export const officialIcon = (id) => `${process.env.PUBLIC_URL}/official/${id}-icon.png`;
export const officialBg = (id) => `${process.env.PUBLIC_URL}/official/${id}-bg.jpg`;

// User-imported logo first, then the bundled official app icon, then a plain text badge.
export default function GameLogo({ id, size = 28 }) {
  const { state } = useStore();
  const url = useMedia(mediaKey(id, "logo"));
  const [iconErr, setIconErr] = useState(false);
  const c = state.settings.accents?.[id] || GAMES[id].accent;
  return (
    <span className="inline-flex shrink-0 items-center justify-center overflow-hidden rounded-md" style={{ width: url ? size * 1.6 : size, height: size }} data-testid={`game-logo-${id}`}>
      {url ? <img src={url} alt={GAMES[id].name} className="w-full h-full object-contain" />
        : !iconErr ? <img src={officialIcon(id)} alt={GAMES[id].name} className="w-full h-full object-cover" style={{ borderRadius: Math.max(5, size / 4.5) }} onError={() => setIconErr(true)} data-testid={`game-icon-${id}`} />
        : <span className="w-full h-full flex items-center justify-center font-display font-bold" style={{ fontSize: Math.max(9, size / 3), color: c, background: `${c}1f`, border: `1px solid ${c}55`, borderRadius: 6 }}>{GAMES[id].short}</span>}
    </span>
  );
}

export function GameBackground({ id, opacity }) {
  const local = useMedia(mediaKey(id, "bg"));
  const url = local || officialBg(id);
  return (
    <div className="game-bg" data-testid={`game-bg-${id}`}>
      <img src={url} alt="" className="w-full h-full object-cover" style={{ opacity, objectPosition: "center 25%" }} onError={(e) => { e.currentTarget.style.display = "none"; }} />
    </div>
  );
}

// community-hosted official artwork (opt-in): paimon.moe for Genshin, StarRailRes for HSR
const TLW_IMG = new Map(TLW.filter((c) => c.img).map((c) => [c.name, c.img]));
export function remoteArt(game, name, kind = "characters") {
  if (game === "genshin") return `https://paimon.moe/images/${kind}/${(name || "").toLowerCase().replace(/'/g, "").replace(/\W+/g, "_")}.png`;
  if (game === "hsr") { const c = hsrCharByName(name); return c?.icon ? `${HSR_RES}/${c.icon}` : null; }
  if (game === "zzz" || game === "wuwa") return itemImg(game, name);
  if (game === "tlw") return TLW_IMG.get(name) || null;
  if (game === "p5x") { const kr = p5xKr(name); return kr ? `https://lufel.net/assets/img/character-half/${encodeURIComponent(kr)}.webp` : null; }
  return null;
}

export const RARITY_COLOR = { 5: "#e8b85a", 4: "#a98bff" };

export function Portrait({ game, name, size = 44, fallback, img, rarity }) {
  const { state } = useStore();
  const local = useMedia(mediaKey(game, "char", name));
  const [step, setStep] = useState(0);
  const remote = state.settings.communityArt ? [img, remoteArt(game, name), game === "genshin" ? remoteArt(game, name, "weapons") : null].filter(Boolean) : [];
  const url = local || remote[step];
  if (!url) return fallback;
  const c = RARITY_COLOR[rarity];
  return <img src={url} alt={name} loading="lazy" onError={() => setStep((s) => s + 1)} className="rounded-xl object-cover shrink-0" style={{ width: size, height: size, border: c ? `2px solid ${c}` : "1px solid color-mix(in srgb, var(--accent) 40%, transparent)", background: c ? `linear-gradient(160deg, ${c}55, transparent)` : "color-mix(in srgb, var(--accent) 10%, transparent)" }} />;
}

// currency / ticket icons (paimon.moe, StarRailRes, lufel.net — game assets), keyed by resource key
const SRR = "https://raw.githubusercontent.com/Mar-7th/StarRailRes/master/icon/item";
const LUF = (n) => `https://lufel.net/assets/img/pay/${encodeURIComponent(n)}.png`;
const WWA = (n) => `https://raw.githubusercontent.com/555me/Wuthering-Waves-GameAssets/main/UI/UIResources/Common/Image/IconA/T_IconA_${n}_UI.png`;
const RES_ICONS = {
  wuwa: { astrites: WWA("zcpq"), lunites: WWA("cdtq"), radiant: WWA("jzmy"), forging: WWA("jzmy_01"), lustrous: WWA("qpmy"), coral: WWA("ybsh") },
  genshin: { primogems: "https://paimon.moe/images/primogem.png", genesis: "https://paimon.moe/images/genesis_crystal.png", intertwined: "https://paimon.moe/images/intertwined_fate.png", acquaint: "https://paimon.moe/images/acquaint_fate.png", starglitter: "https://paimon.moe/images/masterless_starglitter.png", stardust: "https://paimon.moe/images/masterless_stardust.png" },
  hsr: { jades: `${SRR}/900001.png`, oneiric: `${SRR}/3.png`, special: `${SRR}/102.png`, rail: `${SRR}/101.png`, starlight: `${SRR}/252.png`, embers: `${SRR}/251.png` },
  p5x: { jewels: LUF("이계 수정"), ticket_char: LUF("정해진 운명"), ticket_weapon: LUF("정해진 코인") },
};
export const ResIcon = ({ game, k, size = 22 }) => (RES_ICONS[game]?.[k] ? <ItemIcon game={game} name={k} size={size} src={RES_ICONS[game][k]} /> : null);

export function ItemIcon({ game, name, size = 22, src }) {
  const { state } = useStore();
  const local = useMedia(mediaKey(game, "item", name));
  const url = local || (state.settings.communityArt ? src : null);
  if (!url) return null;
  return <img src={url} alt={name} loading="lazy" className="object-contain shrink-0" style={{ width: size, height: size }} onError={(e) => { e.currentTarget.style.display = "none"; }} />;
}

export function BannerArt({ b }) {
  const { state } = useStore();
  const [err, setErr] = useState(false);
  if (!state.settings.communityArt || err || b.source !== "paimon.moe" || !b.image) return null;
  return <img src={`https://paimon.moe/images/banners/${encodeURIComponent(b.name)}%20${b.image}.png`} alt={b.name} loading="lazy" onError={() => setErr(true)} className="w-full max-w-[640px] rounded-lg mb-3" style={{ aspectRatio: "1080/533", objectFit: "cover" }} data-testid="banner-art" />;
}
