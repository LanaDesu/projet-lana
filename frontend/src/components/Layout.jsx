import { NavLink } from "react-router-dom";
import { LayoutDashboard, Settings, Sparkles } from "lucide-react";
import { GAMES } from "@/lib/games";
import { useStore } from "@/lib/store";

const Item = ({ to, children, testid, color }) => (
  <NavLink to={to} end data-testid={testid}
    className={({ isActive }) => `flex items-center gap-3 px-3 py-2.5 rounded-xl text-sm font-semibold transition-colors ${isActive ? "bg-white/10" : "hover:bg-white/5 muted"}`}
    style={({ isActive }) => (isActive && color ? { color, boxShadow: `inset 3px 0 0 ${color}` } : {})}>
    {children}
  </NavLink>
);

export default function Layout({ children }) {
  const { state } = useStore();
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
        <div className="label px-3 pt-5 pb-2">Jeux</div>
        {state.settings.enabledGames.map((id) => (
          <Item key={id} to={`/game/${id}`} testid={`nav-game-${id}`} color={GAMES[id].accent}>
            <span className="w-7 h-7 rounded-md flex items-center justify-center text-[10px] font-display font-bold"
              style={{ background: `${GAMES[id].accent}22`, color: GAMES[id].accent, border: `1px solid ${GAMES[id].accent}55` }}>{GAMES[id].short}</span>
            <span className="truncate">{GAMES[id].name}</span>
          </Item>
        ))}
        <div className="flex-1" />
        <Item to="/settings" testid="nav-settings"><Settings size={17} /> Paramètres</Item>
        <div className="text-[10px] muted px-3 pt-3">Données stockées localement · v1.0</div>
      </aside>
      <main className="flex-1 overflow-y-auto relative z-[2]">{children}</main>
    </div>
  );
}
