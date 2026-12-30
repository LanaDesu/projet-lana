import { useState } from "react";
import { useParams, Navigate } from "react-router-dom";
import { GAMES } from "@/lib/games";
import { useStore } from "@/lib/store";
import GameLogo, { GameBackground } from "@/components/GameLogo";
import AccountBox from "@/components/AccountBox";
import { Link } from "react-router-dom";
import { ImagePlus, Wallet, Flag, Target, TrendingUp, Users, ListChecks } from "lucide-react";
import ResourcesTab from "@/pages/game/ResourcesTab";
import GoalsTab from "@/pages/game/GoalsTab";
import BannersTab from "@/pages/game/BannersTab";
import ForecastTab from "@/pages/game/ForecastTab";
import DailiesTab from "@/pages/game/DailiesTab";
import PlannerTab from "@/pages/game/PlannerTab";

const TABS = [
  { id: "resources", label: "Ressources", C: ResourcesTab, I: Wallet },
  { id: "banners", label: "Bannières", C: BannersTab, I: Flag },
  { id: "goals", label: "Objectifs", C: GoalsTab, I: Target },
  { id: "forecast", label: "Prévisions", C: ForecastTab, I: TrendingUp },
  { id: "planner", label: "Personnages & farming", C: PlannerTab, I: Users },
  { id: "dailies", label: "Missions & rappels", C: DailiesTab, I: ListChecks },
];

const CREDIT = { genshin: "© HoYoverse — genshin.hoyoverse.com", hsr: "© HoYoverse — hsr.hoyoverse.com", zzz: "© HoYoverse — zenless.hoyoverse.com (App Store / annonces officielles)", wuwa: "© Kuro Games — wutheringwaves.kurogames.com (Steam / App Store)", p5x: "© SEGA / ATLUS / Perfect World — persona5x.com", tlw: "© Team Shanghai Alice / GOOD SMILE COMPANY / NextNinja — touhoulostword.com (App Store) · unités : touhoulostword.wiki.gg" };

export default function GamePage() {
  const { gameId } = useParams();
  const { state } = useStore();
  const [tab, setTab] = useState("resources");
  // tab kept across games; subtree remounts per game via key
  const game = GAMES[gameId];
  if (!game) return <Navigate to="/" />;
  const gs = state.games[gameId];
  const T = TABS.find((t) => t.id === tab).C;
  return (
    <div className={`relative min-h-full theme-${gameId}`} style={{ "--accent": state.settings.accents?.[gameId] || game.accent, "--accent2": game.accent2 }} data-testid={`game-page-${gameId}`}>
      <GameBackground id={gameId} opacity={state.settings.bgOpacity ?? 0.55} />
      <div className="game-fx" />
      <div className="glow-bg" />
      <div className="relative p-8 max-w-[1500px] mx-auto">
        <header className="flex items-end justify-between gap-4 flex-wrap rise">
          <div className="flex items-center gap-5">
            <GameLogo id={gameId} size={64} />
            <div>
            <div className="label accent">{game.tagline}</div>
            <h1 className="game-title text-4xl font-bold mt-1">{game.name}</h1>
            <p className="text-sm muted mt-1">
              {gs.lastSync ? `Dernière mise à jour : ${new Date(gs.lastSync.at).toLocaleString("fr-FR")} (${gs.lastSync.method})` : "Aucune donnée saisie pour l'instant"}
            </p>
            <div className="mt-2"><AccountBox gameId={gameId} /></div>
            </div>
          </div>
          <div className="flex items-center gap-2 flex-wrap">
            {game.unverified && <span className="chip chip-warn" data-testid="unverified-badge">Règles et données du jeu non vérifiées : modifiables</span>}
            <Link to="/settings#media" className="btn btn-sm" data-testid="open-media-library"><ImagePlus size={13} /> Visuels officiels</Link>
          </div>
        </header>
        <nav className="game-tabs flex gap-1 mt-6 border-b overflow-x-auto" style={{ borderColor: "var(--line)" }}>
          {TABS.map((t) => (
            <button key={t.id} className={`tab ${tab === t.id ? "tab-active" : ""}`} onClick={() => setTab(t.id)} data-testid={`tab-${t.id}`}><span className="inline-flex items-center gap-1.5"><t.I size={14} />{t.label}</span></button>
          ))}
        </nav>
        <div className="mt-6 rise" key={`${gameId}-${tab}`}><T gameId={gameId} game={game} gs={gs} /></div>
        <p className="text-[10px] muted mt-8" data-testid="official-art-credit">Visuels : illustration et icône officielles ({CREDIT[gameId]}). Remplaçables dans Paramètres › Visuels officiels.</p>
      </div>
    </div>
  );
}
