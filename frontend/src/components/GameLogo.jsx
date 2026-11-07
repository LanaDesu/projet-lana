import { useStore } from "@/lib/store";
import { GAMES } from "@/lib/games";

const Emblem = {
  genshin: (c) => (
    <svg viewBox="0 0 40 40" className="w-full h-full">
      <circle cx="20" cy="20" r="17" fill="none" stroke={c} strokeWidth="1.2" opacity=".6" />
      <path d="M20 3 L23 17 L37 20 L23 23 L20 37 L17 23 L3 20 L17 17 Z" fill={c} />
      <circle cx="20" cy="20" r="3.2" fill="#0a0b10" stroke={c} strokeWidth="1.2" />
    </svg>
  ),
  hsr: (c) => (
    <svg viewBox="0 0 40 40" className="w-full h-full">
      <ellipse cx="20" cy="20" rx="17" ry="7" fill="none" stroke={c} strokeWidth="1.3" transform="rotate(-25 20 20)" />
      <circle cx="20" cy="20" r="7" fill="none" stroke={c} strokeWidth="1.6" />
      <path d="M20 9 L21.5 18.5 L31 20 L21.5 21.5 L20 31 L18.5 21.5 L9 20 L18.5 18.5 Z" fill={c} />
    </svg>
  ),
  p5x: (c) => (
    <svg viewBox="0 0 40 40" className="w-full h-full">
      <path d="M4 8 L36 4 L32 34 L6 36 Z" fill={c} />
      <path d="M11 14 Q20 10 29 13 L27 20 Q20 24 13 21 Z" fill="#0a0b10" />
      <circle cx="16" cy="17" r="1.8" fill="#fff" /><circle cx="24" cy="16.5" r="1.8" fill="#fff" />
      <path d="M12 28 L28 26" stroke="#0a0b10" strokeWidth="2.4" />
    </svg>
  ),
};

export default function GameLogo({ id, size = 28 }) {
  const { state } = useStore();
  const custom = state.settings.logos?.[id];
  const c = state.settings.accents?.[id] || GAMES[id].accent;
  return (
    <span className="inline-flex shrink-0 items-center justify-center overflow-hidden" style={{ width: size, height: size }} data-testid={`game-logo-${id}`}>
      {custom ? <img src={custom} alt={GAMES[id].name} className="w-full h-full object-contain" /> : (Emblem[id] || Emblem.genshin)(c)}
    </span>
  );
}
