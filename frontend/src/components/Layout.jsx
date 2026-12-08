import { useEffect } from "react";
import { NavLink, useLocation } from "react-router-dom";
import { LayoutDashboard, Settings, Sparkles, Search, Users } from "lucide-react";
import { UpdatePanel } from "@/components/Updates";
import { GAMES } from "@/lib/games";
import { useStore } from "@/lib/store";
import GameLogo, { officialIcon } from "@/components/GameLogo";

// window title, favicon and (Electron) taskbar icon follow the open game
function useGameIcon() {
  const { pathname } = useLocation();
  useEffect(() => {
    const id = /^\/game\/(\w+)/.exec(pathname)?.[1];
    const game = GAMES[id];
    document.title = game ? `${game.name} · GachaDesk` : "GachaDesk";
    let link = document.querySelector("link[rel='icon']");
    if (!link) { link = document.createElement("link"); link.rel = "icon"; document.head.appendChild(link); }
    link.href = game ? officialIcon(id) : `${process.env.PUBLIC_URL}/favicon.ico`;
    if (game) window.gachadesk?.setIcon?.(id);
  }, [pathname]);
}

const Item = ({ to, children, testid, color }) => (
  <NavLink to={to} end data-testid={testid}
    className={({ isActive }) => `flex items-center gap-3 px-3 py-2.5 rounded-xl text-sm font-semibold transition-colors ${isActive ? "bg-white/10" : "hover:bg-white/5 muted"}`}
    style={({ isActive }) => (isActive && color ? { color, boxShadow: `inset 3px 0 0 ${color}` } : {})}>
    {children}
  </NavLink>
);

export default function Layout({ children }) {
  const { state } = useStore();
  useGameIcon();
  return (
    <div className={`grain flex h-full ${state.settings.theme === "light" ? "light" : ""}`} style={{ background: "var(--bg)", color: "var(--text)" }}>
      <aside className="w-[232px] shrink-0 border-r flex flex-col p-4 gap-1" style={{ borderColor: "var(--line)", background: "var(--bg2)" }} data-testid="sidebar">
        <div className="flex items-center gap-2.5 px-2 pb-6 pt-2">
          <div className="w-9 h-9 rounded-lg flex items-center justify-center" style={{ background: "linear-gradient(135deg,#E8C07D,#8FD3FF 55%,#FF2D3D)" }}>
            <Sparkles size={18} color="#0a0b10" />
          </div>
          <div>
            <div className="font-display font-bold text-lg leading-none">GachaDesk</div>
            <div className="text-[10px] muted tracking-widest uppercase mt-1">Planificateur</div>
          </div>
        </div>
        <Item to="/" testid="nav-dashboard"><LayoutDashboard size={17} /> Tableau de bord</Item>
        <Item to="/explore" testid="nav-explore"><Search size={17} /> Recherche & calendrier</Item>
        <Item to="/characters" testid="nav-characters"><Users size={17} /> Mes personnages</Item>
        <div className="label px-3 pt-5 pb-2">Jeux</div>
        {state.settings.enabledGames.map((id) => (
          <Item key={id} to={`/game/${id}`} testid={`nav-game-${id}`} color={GAMES[id].accent}>
            <GameLogo id={id} size={26} />
            <span className="truncate">{GAMES[id].name}</span>
          </Item>
        ))}
        <div className="flex-1" />
        <Item to="/settings" testid="nav-settings"><Settings size={17} /> Paramètres</Item>
        <UpdatePanel />
      </aside>
      <main className="flex-1 overflow-y-auto relative z-[2]">{children}</main>
    </div>
  );
}
