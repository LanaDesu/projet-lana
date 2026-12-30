import { GAMES } from "@/lib/games";
import { useState } from "react";
import { toast } from "sonner";
import { useStore } from "@/lib/store";
import { setOwned } from "@/lib/goalOps";
import { DATA } from "@/lib/planner";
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
  if (id === "tlw") return "Aucune API Touhou LostWord : ajoutez vos unités à la main (liste du wiki ou nom libre) avec leur niveau, percées et éveil.";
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

// TLW: no account API, owned units entered by hand (wiki list or free name) with level / limit breaks / awakening
function ManualRoster({ id, g }) {
  const { update } = useStore();
  const [name, setName] = useState("");
  const add = () => {
    const n = name.trim();
    if (!n) return;
    if (g.owned[n]) return toast("Déjà dans la liste");
    update((s) => { setOwned(s, id, n, true); s.games[id].progress = { ...(s.games[id].progress || {}), [n]: { level: 1, lb: 0, aw: 0 } }; });
    setName("");
  };
  const set = (n, k, v) => update((s) => { s.games[id].progress = { ...(s.games[id].progress || {}) }; s.games[id].progress[n] = { ...(s.games[id].progress[n] || {}), [k]: Math.max(0, Number(v) || 0) }; });
  const remove = (n) => update((s) => { setOwned(s, id, n, false); delete s.games[id].progress?.[n]; });
  const list = Object.keys(g.owned).sort();
  return (
    <div className="space-y-3">
      <div className="flex gap-2">
        <input className="inp flex-1" list={`chars-${id}`} placeholder="Ajouter une unité possédée (liste du wiki ou nom libre)…" value={name} onChange={(e) => setName(e.target.value)} onKeyDown={(e) => e.key === "Enter" && add()} data-testid={`manual-char-input-${id}`} />
        <datalist id={`chars-${id}`}>{DATA[id].CHARACTERS.map((c) => <option key={c.id} value={c.name}>{c.element} · {c.role}</option>)}</datalist>
        <button className="btn btn-primary btn-sm" onClick={add} data-testid={`manual-char-add-${id}`}>Ajouter</button>
      </div>
      {list.length ? <div className="grid gap-2" style={{ gridTemplateColumns: "repeat(auto-fill, minmax(260px, 1fr))" }}>{list.map((n) => {
        const c = DATA[id].CHARACTERS.find((x) => x.name === n);
        const p = g.progress?.[n] || {};
        const slug = n.replace(/\W+/g, "-");
        return (
          <div key={n} className="rounded-xl border p-3 flex gap-3 items-center" style={{ borderColor: "var(--line)" }} data-testid={`owned-${id}-${slug}`}>
            <Portrait game={id} name={n} size={52} fallback={<div className="w-[52px] h-[52px] rounded-xl bg-white/5 shrink-0" />} />
            <div className="min-w-0 text-xs flex-1">
              <div className="font-semibold text-sm truncate">{n}</div>
              <div className="muted truncate">{c ? `${c.element} · ${c.role}` : "Ajout manuel (absent du wiki)"}</div>
              <div className="flex gap-1 mt-1">
                {[["level", "Niv.", 100], ["lb", "Percées", 10], ["aw", "Éveil ★", 5]].map(([k, l, max]) => (
                  <label key={k} className="flex items-center gap-1">{l}<input type="number" min={0} max={max} className="inp w-12 px-1 py-0.5 text-xs" value={p[k] ?? 0} onChange={(e) => set(n, k, Math.min(max, e.target.value))} data-testid={`manual-${k}-${slug}`} /></label>
                ))}
              </div>
            </div>
            <button className="btn btn-sm" onClick={() => remove(n)} title="Retirer" data-testid={`manual-remove-${slug}`}>✕</button>
          </div>
        );
      })}</div> : <Empty testid={`roster-empty-${id}`}>Aucune unité ajoutée.</Empty>}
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
      {GAMES[id].noHistory ? <ManualRoster id={id} g={g} /> : list.length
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
