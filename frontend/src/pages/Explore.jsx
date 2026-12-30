import { useMemo, useState } from "react";
import { Link } from "react-router-dom";
import { toast } from "sonner";
import { Search, Star, Plus } from "lucide-react";
import { GAMES } from "@/lib/games";
import { useStore } from "@/lib/store";
import { DATA } from "@/lib/planner";
import { allBanners, phaseOf, sameItem } from "@/lib/bannerData";
import { addGoalFromItem, findGoal } from "@/lib/goalOps";
import { fmtDate } from "@/lib/forecast";
import { Section } from "@/components/kit";
import { Portrait, RARITY_COLOR } from "@/components/GameLogo";
import { CalendarView } from "@/pages/game/BannerViews";

const favKey = (g, n) => `${g}:${n}`;

// every character / weapon known from banners, per game, with its next appearance
function useCatalog(state) {
  return useMemo(() => {
    const out = [];
    for (const g of state.settings.enabledGames) {
      const seen = new Map();
      for (const b of allBanners(state.games[g])) for (const i of b.items) {
        const cur = seen.get(i.name) || { game: g, name: i.name, rarity: i.rarity, kind: i.kind, img: i.img, next: null };
        const ph = phaseOf(b);
        if (!b.permanent && (ph === "current" || ph === "upcoming") && (!cur.next || b.start < cur.next.start)) cur.next = b;
        seen.set(i.name, cur);
      }
      if (GAMES[g].noHistory) for (const c of DATA[g].CHARACTERS) if (!seen.has(c.name)) seen.set(c.name, { game: g, name: c.name, rarity: c.rarity, kind: "char", img: c.img, next: null });
      out.push(...seen.values());
    }
    return out;
  }, [state.games, state.settings.enabledGames]);
}

function ItemCard({ it }) {
  const { state, update } = useStore();
  const favs = state.settings.favorites || [];
  const fav = favs.includes(favKey(it.game, it.name));
  const goal = findGoal(state.games[it.game], it.name);
  const owned = state.games[it.game].goals.some((g) => g.owned && sameItem(g.name, it.name));
  const toggleFav = () => update((s) => { const k = favKey(it.game, it.name); const cur = s.settings.favorites || []; s.settings.favorites = fav ? cur.filter((x) => x !== k) : [...cur, k]; });
  // no upcoming event banner: link the permanent banner so the goal uses standard rules (no false guarantee)
  const banner = it.next || allBanners(state.games[it.game]).find((b) => b.permanent && b.items.some((i) => sameItem(i.name, it.name))) || null;
  return (
    <div className="rounded-xl border p-2.5 flex gap-2.5 items-center" style={{ borderColor: RARITY_COLOR[it.rarity] ? `${RARITY_COLOR[it.rarity]}66` : "var(--line)" }} data-testid={`search-item-${it.game}-${it.name}`}>
      <Portrait game={it.game} name={it.name} img={it.img} size={48} rarity={it.rarity} fallback={<span className="w-12 h-12 grid place-items-center rounded-xl text-xs" style={{ border: `2px solid ${RARITY_COLOR[it.rarity] || "var(--line)"}` }}>{it.rarity}★</span>} />
      <div className="min-w-0 flex-1">
        <div className="font-semibold truncate">{it.name}</div>
        <div className="text-[11px] muted truncate">{GAMES[it.game].short} · {it.rarity}★{owned ? " · possédé" : ""} · {it.next ? `${phaseOf(it.next) === "current" ? "en cours" : "sortie"} ${fmtDate(it.next.start)}` : "pas de bannière annoncée"}</div>
      </div>
      <button className="btn btn-ghost btn-sm !px-1.5" onClick={toggleFav} title="Favori" data-testid={`fav-${it.game}-${it.name}`}><Star size={15} fill={fav ? "currentColor" : "none"} className={fav ? "accent" : "muted"} /></button>
      {it.rarity === 5 && !goal && <button className="btn btn-ghost btn-sm !px-1.5" title="Ajouter aux objectifs" onClick={() => { update((s) => addGoalFromItem(s, it.game, it, banner)); toast.success(`${it.name} ajouté aux objectifs ${GAMES[it.game].short}`); }} data-testid={`goal-add-${it.game}-${it.name}`}><Plus size={15} /></button>}
    </div>
  );
}

// global search with game / rarity / favorites filters + common calendar
export default function Explore() {
  const { state } = useStore();
  const all = useCatalog(state);
  const [q, setQ] = useState("");
  const [game, setGame] = useState("all");
  const [rar, setRar] = useState(0);
  const [favOnly, setFavOnly] = useState(false);
  const list = all.filter((it) => (game === "all" || it.game === game) && (!rar || it.rarity === rar) && (!favOnly || (state.settings.favorites || []).includes(favKey(it.game, it.name))) && it.name.toLowerCase().includes(q.trim().toLowerCase()) && (it.kind === "char" || q))
    .sort((a, b) => b.rarity - a.rarity || (a.next?.start || "9999").localeCompare(b.next?.start || "9999"));
  const banners = state.settings.enabledGames.filter((g) => game === "all" || g === game)
    .flatMap((g) => allBanners(state.games[g]).filter((b) => b.start && !b.permanent).map((b) => ({ ...b, id: `${g}-${b.id}`, gameShort: GAMES[g].short, color: state.settings.accents?.[g] || GAMES[g].accent })));
  const chip = (on) => `chip cursor-pointer ${on ? "chip-accent" : ""}`;
  return (
    <div className="p-8 max-w-[1500px] mx-auto space-y-6" data-testid="explore-page">
      <h1 className="font-display text-4xl sm:text-5xl font-bold">Recherche & calendrier</h1>
      <Section title="Personnages" testid="search-section">
        <div className="flex flex-wrap gap-2 items-center mb-3">
          <div className="relative"><Search size={14} className="absolute left-2.5 top-2.5 muted" /><input className="inp !pl-8 !w-64" placeholder="Rechercher (personnage, arme…)" value={q} onChange={(e) => setQ(e.target.value)} data-testid="global-search-input" /></div>
          {["all", ...state.settings.enabledGames].map((g) => <span key={g} className={chip(game === g)} onClick={() => setGame(g)} data-testid={`filter-game-${g}`}>{g === "all" ? "Tous les jeux" : GAMES[g].short}</span>)}
          {[0, 5, 4].map((r) => <span key={r} className={chip(rar === r)} onClick={() => setRar(r)} data-testid={`filter-rarity-${r}`}>{r ? `${r}★` : "Toutes raretés"}</span>)}
          <span className={chip(favOnly)} onClick={() => setFavOnly(!favOnly)} data-testid="filter-favorites"><Star size={12} /> Favoris ({(state.settings.favorites || []).length})</span>
        </div>
        <div className="grid gap-2 sm:grid-cols-2 xl:grid-cols-4" data-testid="search-results">
          {list.slice(0, 80).map((it) => <ItemCard key={`${it.game}-${it.name}`} it={it} />)}
        </div>
        {!list.length && <div className="text-sm muted">Aucun résultat (les données viennent des bannières chargées pour chaque jeu).</div>}
        {list.length > 80 && <div className="text-xs muted mt-2">{list.length - 80} résultats de plus : affinez la recherche.</div>}
      </Section>
      <CalendarView banners={banners} />
      <p className="text-xs muted">Calendrier commun : bannières de tous les jeux suivis, couleur par jeu. Filtrez par jeu avec les pastilles ci-dessus. <Link to="/" className="accent">Retour au tableau de bord</Link></p>
    </div>
  );
}
