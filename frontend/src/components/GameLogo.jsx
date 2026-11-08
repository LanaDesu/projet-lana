import { GAMES } from "@/lib/games";
import { useStore } from "@/lib/store";
import { useState } from "react";
import { useMedia, mediaKey } from "@/lib/media";
import { hsrCharByName, HSR_RES } from "@/lib/hsrPack";
import { p5xKr } from "@/lib/bannerData";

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
export function remoteArt(game, name, kind = "characters") {
  if (game === "genshin") return `https://paimon.moe/images/${kind}/${(name || "").toLowerCase().replace(/'/g, "").replace(/\W+/g, "_")}.png`;
  if (game === "hsr") { const c = hsrCharByName(name); return c?.icon ? `${HSR_RES}/${c.icon}` : null; }
  if (game === "p5x") { const kr = p5xKr(name); return kr ? `https://lufel.net/assets/img/character-half/${encodeURIComponent(kr)}.webp` : null; }
  return null;
}

export function Portrait({ game, name, size = 44, fallback, img }) {
  const { state } = useStore();
  const local = useMedia(mediaKey(game, "char", name));
  const [step, setStep] = useState(0);
  const remote = state.settings.communityArt ? [img, remoteArt(game, name), game === "genshin" ? remoteArt(game, name, "weapons") : null].filter(Boolean) : [];
  const url = local || remote[step];
  if (!url) return fallback;
  return <img src={url} alt={name} loading="lazy" onError={() => setStep((s) => s + 1)} className="rounded-xl object-cover shrink-0" style={{ width: size, height: size, border: "1px solid color-mix(in srgb, var(--accent) 40%, transparent)", background: "color-mix(in srgb, var(--accent) 10%, transparent)" }} />;
}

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
