import { GAMES } from "@/lib/games";
import { useStore } from "@/lib/store";
import { hoyolabAvailable } from "@/lib/hoyolab";
import { allBanners } from "@/lib/bannerData";
import { Section, Empty } from "@/components/kit";
import GameLogo, { Portrait, RARITY_COLOR } from "@/components/GameLogo";
import { SyncButton } from "@/components/SyncControls";

const CONS = { genshin: "C", hsr: "E", zzz: "M", wuwa: "S" };

// owned characters without level: pulled in the wish history or ticked "possédé"
function fromHistory(g) {
  const map = new Map();
  for (const w of g.wishes || []) if (w.kind === "char" && w.rank >= 4) map.set(w.name, { name: w.name, rarity: w.rank, copies: (map.get(w.name)?.copies || 0) + 1 });
  for (const n of Object.keys(g.owned || {})) if (!map.has(n)) map.set(n, { name: n });
  return [...map.values()];
}

function limitation(id, roster) {
  if (roster?.error) return `Dernière lecture HoYoLAB échouée : ${roster.error}. ${roster.list ? "Liste précédente affichée." : "Affichage basé sur l'historique de vœux, sans niveau."}`;
  if (roster) return null;
  if (id === "wuwa") return "Kuro Games ne fournit aucune API de liste de personnages : seuls les résonateurs de l'historique d'invocation et ceux cochés « possédé » sont affichés, sans niveau.";
  if (id === "p5x") return "Aucune source officielle ne donne la liste des personnages P5X (Steam ne la fournit pas) : seuls les personnages de l'historique importé et ceux cochés « possédé » sont affichés, sans niveau.";
  return hoyolabAvailable()
    ? "Liez HoYoLAB puis synchronisez le compte pour obtenir tous vos personnages avec leur niveau. En attendant : historique de vœux, sans niveau."
    : "Liste complète avec niveaux disponible dans l'application Windows (connexion HoYoLAB). Ici : personnages de l'historique de vœux, sans niveau.";
}

function Card({ id, c }) {
  const col = RARITY_COLOR[c.rarity];
  const slug = c.name.replace(/\W+/g, "-");
  return (
    <div className="rounded-xl border p-3 flex gap-3 items-center" style={{ borderColor: col ? `${col}66` : "var(--line)" }} data-testid={`owned-${id}-${slug}`}>
      <Portrait game={id} name={c.name} img={c.img} rarity={c.rarity} size={52} fallback={<div className="w-[52px] h-[52px] rounded-xl bg-white/5 shrink-0" />} />
      <div className="min-w-0 text-xs">
        <div className="font-semibold text-sm truncate">{c.name}</div>
        <div className="muted">{c.rarity ? `${c.rarity}★` : ""}{c.level != null ? ` · Niv. ${c.level}` : ""}{c.cons != null ? ` · ${CONS[id] || "R"}${c.cons}` : ""}{c.copies ? ` · ${c.copies} obtention(s)` : ""}</div>
        {c.weapon && <div className="muted truncate">{c.weapon.name} · niv. {c.weapon.level}{c.weapon.rank ? ` · R/S${c.weapon.rank}` : ""}</div>}
      </div>
    </div>
  );
}

function GameRoster({ id, g }) {
  allBanners(g); // registers banner portraits (ZZZ / WuWa / P5X) for names coming from the history
  const roster = g.roster?.list ? g.roster : null;
  const list = (roster ? roster.list : fromHistory(g)).slice().sort((a, b) => (b.rarity || 0) - (a.rarity || 0) || (b.level || 0) - (a.level || 0));
  const note = limitation(id, g.roster);
  return (
    <Section testid={`roster-${id}`} title={<span className="flex items-center gap-2"><GameLogo id={id} size={24} /> {GAMES[id].name} · {list.length}</span>} right={<SyncButton id={id} />}>
      {roster && <div className="text-[11px] muted mb-3" data-testid={`roster-source-${id}`}>Source : {roster.source} · UID {roster.uid} · {new Date(roster.at).toLocaleString("fr-FR")}</div>}
      {note && <div className="text-xs rounded-lg border px-3 py-2 mb-3" style={{ borderColor: "var(--line)" }} data-testid={`roster-limit-${id}`}>{note}</div>}
      {list.length
        ? <div className="grid gap-2" style={{ gridTemplateColumns: "repeat(auto-fill, minmax(230px, 1fr))" }}>{list.map((c) => <Card key={c.name} id={id} c={c} />)}</div>
        : <Empty testid={`roster-empty-${id}`}>Aucun personnage connu pour ce compte.</Empty>}
    </Section>
  );
}

export default function Characters() {
  const { state } = useStore();
  return (
    <div className="p-8 space-y-6" data-testid="characters-page">
      <div>
        <h1 className="font-display text-4xl font-bold">Mes personnages</h1>
        <p className="muted text-sm mt-1">Uniquement les personnages réellement possédés, actualisés à chaque synchronisation du compte.</p>
      </div>
      {state.settings.enabledGames.map((id) => <GameRoster key={id} id={id} g={state.games[id]} />)}
    </div>
  );
}
