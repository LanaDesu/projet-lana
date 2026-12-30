import { useState, useEffect, useRef } from "react";
import { toast } from "sonner";
import { ChevronDown, Check, Plus, RefreshCw, Trash2, Upload, X } from "lucide-react";
import { useStore, uid, readJSONFile } from "@/lib/store";
import { allBanners, phaseOf, fetchBannerDb, applyDb, SOURCES, STATUS, SCHEMA, currentVersion } from "@/lib/bannerData";
import { addGoalFromItem, removeGoal, setOwned, findGoal, prio } from "@/lib/goalOps";
import { daysUntil, fmtDate } from "@/lib/forecast";
import { TYPE_LABELS } from "@/lib/importers";
import { Field, Empty } from "@/components/kit";
import { CalendarView, Timeline, Returns } from "@/pages/game/BannerViews";
import WishHistory from "@/pages/game/WishHistory";
import { Portrait, BannerArt } from "@/components/GameLogo";

export function bannerError(b) {
  if (!b.name && !(b.items || []).length) return "Nom ou vedette requis";
  if (!b.start) return "Date de début requise";
  if (!/^\d{4}-\d{2}-\d{2}/.test(b.start) || (b.end && !/^\d{4}-\d{2}-\d{2}/.test(b.end))) return "Format de date invalide (AAAA-MM-JJ)";
  if (b.end && b.end < b.start) return "La date de fin doit être postérieure au début";
  return null;
}

export function ItemChip({ gameId, gs, item, banner }) {
  const { update } = useStore();
  const goal = findGoal(gs, item.name);
  const owned = !!gs.owned[item.name];
  const p = goal ? prio(goal.priority) : null;
  return (
    <div className={`flex items-center gap-2 pl-3 pr-1.5 py-1.5 rounded-lg border text-sm ${item.rarity === 5 ? "font-semibold" : ""}`}
      style={{ borderColor: goal ? "var(--accent)" : "var(--line)", background: item.rarity === 5 ? "color-mix(in srgb, var(--accent) 8%, transparent)" : "transparent" }} data-testid={`item-${banner?.id}-${item.id}`}>
      <Portrait game={gameId} name={item.name} img={item.img} size={26} rarity={item.rarity} fallback={<span style={{ color: item.rarity === 5 ? "var(--accent)" : "#b9a6ff" }}>{item.rarity}★</span>} />
      <span className={owned ? "opacity-60" : ""}>{item.name}</span>
      {item.kind === "weapon" && <span className="text-[10px] muted">{gameId === "hsr" ? "cône" : gameId === "zzz" ? "moteur-W" : "arme"}</span>}
      {owned && <span className="chip chip-ok !py-0">Possédé</span>}
      {p && <span className={`chip ${p.cls} !py-0`}>{p.label}</span>}
      <button className="btn btn-ghost btn-sm !px-1.5" title={owned ? "Marquer non possédé" : "Marquer possédé"} onClick={() => update((s) => setOwned(s, gameId, item.name, !owned))} data-testid={`own-toggle-${item.id}`}><Check size={13} /></button>
      {goal ? (
        <button className="btn btn-ghost btn-sm !px-1.5 btn-danger" title="Retirer des objectifs" onClick={() => { update((s) => removeGoal(s, gameId, goal.id)); toast("Objectif retiré"); }} data-testid={`goal-remove-${item.id}`}><X size={13} /></button>
      ) : (
        <button className="btn btn-ghost btn-sm !px-1.5" title="Ajouter aux objectifs" onClick={() => { update((s) => addGoalFromItem(s, gameId, item, banner)); toast.success(`${item.name} ajouté aux objectifs`, { description: item.kind === "char" ? "Plan de préparation créé ou lié automatiquement." : undefined }); }} data-testid={`goal-add-${item.id}`}><Plus size={13} /></button>
      )}
    </div>
  );
}

function BannerRow({ gameId, gs, b, open, onToggle }) {
  const { update } = useStore();
  const ph = phaseOf(b), d = daysUntil(b.start), e = daysUntil(b.end);
  const five = b.items.filter((i) => i.rarity === 5);
  return (
    <div className="rounded-xl border overflow-hidden" style={{ borderColor: ph === "current" ? "var(--accent)" : "var(--line)" }} data-testid={`banner-row-${b.id}`}>
      <button className="w-full flex items-center gap-3 p-3 text-left hover:bg-white/5" onClick={onToggle} data-testid={`banner-toggle-${b.id}`}>
        <span className="w-1.5 h-9 rounded-full" style={{ background: b.type === "char" ? "var(--accent)" : "var(--accent2)" }} />
        <div className="flex-1 min-w-0">
          <div className="font-semibold truncate">{five.map((i) => i.name).join(" · ") || b.name}</div>
          <div className="text-xs muted truncate">{b.name}{b.version ? ` · v${b.version}` : ""} · {TYPE_LABELS[b.type] || b.type} · {fmtDate(b.start)} → {fmtDate(b.end)}</div>
        </div>
        {b.dateEstimated && b.status !== "estimation" && <span className="chip chip-bad" title="Dates calculées, non confirmées">ESTIMATION</span>}
        <span className={`chip ${STATUS[b.status]?.cls}`}>{STATUS[b.status]?.label}</span>
        <span className={`chip ${ph === "current" || ph === "permanent" ? "chip-ok" : ph === "upcoming" ? "chip-accent" : ""}`}>{ph === "permanent" ? "Toujours disponible" : ph === "current" ? (e != null ? `En cours · ${e} j restants` : "En cours") : ph === "upcoming" ? `Dans ${d} j` : ph === "past" ? "Terminée" : "Date inconnue"}</span>
        <ChevronDown size={16} className="muted" style={{ transform: open ? "rotate(180deg)" : "none", transition: "transform .2s" }} />
      </button>
      {open && (
        <div className="p-3 pt-0 rise">
          <BannerArt b={b} />
          <div className="flex flex-wrap gap-2">{b.items.map((i) => <ItemChip key={i.id + i.name} gameId={gameId} gs={gs} item={i} banner={b} />)}</div>
          <div className="flex items-center justify-between mt-3 text-[11px] muted">
            <span>Source : {b.source}</span>
            {b.source === "manuel" && <button className="btn btn-ghost btn-sm btn-danger" onClick={() => update((s) => { const g = s.games[gameId]; g.goals.forEach((x) => { if (x.bannerId === b.id) { x.bannerId = ""; if (!x.targetDate) x.targetDate = (b.start || "").slice(0, 10); } }); g.banners = g.banners.filter((x) => x.id !== b.id); })} data-testid={`delete-banner-${b.id}`}><Trash2 size={13} /> Supprimer</button>}
          </div>
        </div>
      )}
    </div>
  );
}

function BannerList({ gameId, gs }) {
  const [open, setOpen] = useState({});
  const [q, setQ] = useState("");
  const [type, setType] = useState("all");
  const [pastN, setPastN] = useState(12);
  const list = allBanners(gs).filter((b) => (type === "all" || b.type === type) && (!q || b.items.some((i) => i.name.toLowerCase().includes(q.toLowerCase())) || b.name.toLowerCase().includes(q.toLowerCase())));
  const groups = [["current", "Bannières actuelles"], ["upcoming", "Prochaines bannières annoncées"], ["unknown", "Dates inconnues"], ["permanent", "Bannière permanente (standard)"], ["past", "Anciennes bannières"]];
  const types = [...new Set(allBanners(gs).map((b) => b.type))];
  return (
    <div className="space-y-5">
      <div className="flex gap-2 flex-wrap">
        <input className="inp !w-64" placeholder="Rechercher un personnage, une arme…" value={q} onChange={(e) => setQ(e.target.value)} data-testid="banner-search" />
        <select className="inp !w-48" value={type} onChange={(e) => setType(e.target.value)} data-testid="banner-type-filter"><option value="all">Tous les types</option>{types.map((t) => <option key={t} value={t}>{TYPE_LABELS[t] || t}</option>)}</select>
      </div>
      {groups.map(([ph, label]) => {
        let items = list.filter((b) => phaseOf(b) === ph);
        if (ph === "past") items = items.reverse();
        if (ph === "current") items = [...items].sort((a, b) => (a.end || "9999").localeCompare(b.end || "9999") || b.start.localeCompare(a.start));
        if (!items.length && ph !== "current" && ph !== "upcoming") return null;
        return (
          <div key={ph} data-testid={`banner-group-${ph}`}>
            <div className="label mb-2">{label} · {items.length}</div>
            {items.length === 0 ? <Empty>Aucune bannière {ph === "current" ? "en cours connue" : "annoncée"}. Seules les dates officielles ou les leaks sérieux saisis apparaissent ici.</Empty> : (
              <div className="space-y-2">
                {(ph === "past" ? items.slice(0, pastN) : items).map((b) => <BannerRow key={b.id} gameId={gameId} gs={gs} b={b} open={!!open[b.id] || (ph === "current" && open[b.id] === undefined)} onToggle={() => setOpen((o) => ({ ...o, [b.id]: !(o[b.id] ?? ph === "current") }))} />)}
                {ph === "past" && items.length > pastN && <button className="btn btn-sm" onClick={() => setPastN(pastN + 24)} data-testid="more-past-btn">Afficher plus ({items.length - pastN})</button>}
              </div>
            )}
          </div>
        );
      })}
    </div>
  );
}

function ManualBanner({ gameId, gs }) {
  const { update } = useStore();
  const [f, setF] = useState({ name: "", type: gs.bannerRules[0].key, start: "", end: "", status: "officiel", five: "", four: "" });
  const kind = (t) => (t === "weapon" || t === "lc" ? "weapon" : "char");
  const build = (x) => ({
    id: `m-${uid()}`, name: x.name, type: x.type, start: x.start, end: x.end, status: x.status || "officiel", source: "manuel", dateEstimated: false,
    items: [...(x.five || "").split(",").map((n) => ({ name: n.trim(), rarity: 5 })), ...(x.four || "").split(",").map((n) => ({ name: n.trim(), rarity: 4 }))]
      .filter((i) => i.name).map((i) => ({ ...i, id: i.name.toLowerCase().replace(/\W+/g, "-"), kind: kind(x.type) })),
  });
  const imp = async (e) => {
    const file = e.target.files?.[0]; e.target.value = "";
    if (!file) return;
    try {
      const list = await readJSONFile(file);
      if (!Array.isArray(list)) throw new Error("Format attendu : liste de bannières");
      const okItem = (i) => i && typeof i.name === "string" && i.name.trim() && [3, 4, 5].includes(Number(i.rarity));
      const built = list.map((x) => {
        if (!x || typeof x !== "object") return { bad: true };
        if (Array.isArray(x.items)) return x.items.every(okItem) ? build({ ...x, five: x.items.filter((i) => Number(i.rarity) === 5).map((i) => i.name).join(","), four: x.items.filter((i) => Number(i.rarity) !== 5).map((i) => i.name).join(",") }) : { bad: true };
        return build({ ...x, five: String(x.five || x.featured || ""), four: String(x.four || "") });
      });
      if (built.some((b) => b.bad)) throw new Error("Personnages/objets invalides (nom et rareté 3-5 requis)");
      if (built.some((b) => !STATUS[b.status])) throw new Error("Statut invalide (officiel, leak ou estimation)");
      const exists = new Set(allBanners(gs).map((b) => `${b.type}|${(b.start || "").slice(0, 10)}|${b.items.map((i) => i.name).sort().join(",")}`));
      const fresh = built.filter((b) => !exists.has(`${b.type}|${(b.start || "").slice(0, 10)}|${b.items.map((i) => i.name).sort().join(",")}`));
      const bad = fresh.findIndex((b) => bannerError(b));
      if (bad >= 0) throw new Error(`Bannière n°${bad + 1} : ${bannerError(fresh[bad])}`);
      update((s) => { s.games[gameId].banners.push(...fresh); });
      toast.success(`${fresh.length} bannière(s) importée(s)${built.length - fresh.length ? ` · ${built.length - fresh.length} doublon(s) ignoré(s)` : ""}`);
    } catch (err) { toast.error(err.message); }
  };
  return (
    <details className="panel p-4">
      <summary className="cursor-pointer font-semibold text-sm accent" data-testid="manual-banner-toggle">Ajouter une bannière manuellement (officielle, leak sérieux ou estimation)</summary>
      <div className="grid grid-cols-2 md:grid-cols-4 gap-2 mt-3 items-end">
        <Field label="Nom"><input className="inp" value={f.name} onChange={(e) => setF({ ...f, name: e.target.value })} data-testid="banner-name-input" /></Field>
        <Field label="Type"><select className="inp" value={f.type} onChange={(e) => setF({ ...f, type: e.target.value })} data-testid="banner-type-select">{gs.bannerRules.map((b) => <option key={b.key} value={b.key}>{b.label}</option>)}</select></Field>
        <Field label="Début"><input type="date" className="inp" value={f.start} onChange={(e) => setF({ ...f, start: e.target.value })} data-testid="banner-start-input" /></Field>
        <Field label="Fin"><input type="date" className="inp" value={f.end} onChange={(e) => setF({ ...f, end: e.target.value })} data-testid="banner-end-input" /></Field>
        <Field label="5★ (séparés par des virgules)"><input className="inp" value={f.five} onChange={(e) => setF({ ...f, five: e.target.value })} data-testid="banner-five-input" /></Field>
        <Field label="4★"><input className="inp" value={f.four} onChange={(e) => setF({ ...f, four: e.target.value })} data-testid="banner-four-input" /></Field>
        <Field label="Fiabilité"><select className="inp" value={f.status} onChange={(e) => setF({ ...f, status: e.target.value })} data-testid="banner-status-select">{Object.entries(STATUS).map(([k, v]) => <option key={k} value={k}>{v.label}</option>)}</select></Field>
        <div className="flex gap-2">
          <button className="btn btn-primary flex-1" data-testid="add-banner-btn" onClick={() => { const b = build(f); const err = bannerError(b); if (err) return toast.error(err); update((s) => { s.games[gameId].banners.push(b); }); setF({ ...f, name: "", five: "", four: "" }); toast.success("Bannière ajoutée"); }}><Plus size={14} /> Ajouter</button>
          <label className="btn cursor-pointer" title="Importer une liste JSON"><Upload size={14} /><input type="file" accept=".json" hidden onChange={imp} data-testid="import-banners-input" /></label>
        </div>
      </div>
      <p className="text-[11px] muted mt-2">Import JSON : <span className="font-mono">[{"{name, type, start, end, status, five, four}"}]</span>. Les estimations restent marquées ESTIMATION.</p>
    </details>
  );
}

export function DataSource({ gameId, gs }) {
  const { update } = useStore();
  const [busy, setBusy] = useState(false);
  const src = SOURCES[gameId];
  const cv = currentVersion(gs);
  const auto = useRef(false);
  useEffect(() => {
    if (src && !auto.current && (!gs.bannerDb || gs.bannerDb.schema !== SCHEMA[gameId])) { auto.current = true; refresh(); }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [gameId]);
  const refresh = async () => {
    setBusy(true);
    try {
      const db = await fetchBannerDb(gameId);
      update((s) => applyDb(s.games[gameId], db));
      toast.success(`${db.banners.length} bannières synchronisées`);
    } catch (e) { toast.error("Mise à jour impossible", { description: e.message }); }
    setBusy(false);
  };
  return (
    <div className="panel p-4 flex items-center gap-4 flex-wrap" data-testid="banner-data-source">
      <div className="flex-1 min-w-[240px] text-xs">
        <div className="label mb-1">Données des bannières</div>
        {src ? <div>{src.label}</div> : <div style={{ color: "var(--warn)" }}>Aucune source fiable connue pour ce jeu : saisie manuelle uniquement.</div>}
        <div className="muted mt-0.5">Dernière actualisation : <b data-testid="banner-db-updated">{gs.bannerDb ? new Date(gs.bannerDb.updatedAt).toLocaleString("fr-FR") : "jamais"}</b> · {allBanners(gs).length} bannières · historique conservé · mise à jour automatique quotidienne</div>
        {gs.bannerError && <div className="mt-0.5" style={{ color: "var(--warn)" }} data-testid="banner-db-error">Échec de la mise à jour automatique ({new Date(gs.bannerError.at).toLocaleString("fr-FR")}) : {gs.bannerError.msg}</div>}
      </div>
      {cv && <span className="chip chip-accent" data-testid="current-version">Version actuelle : {cv.version}{cv.phase ? ` · phase ${cv.phase}` : ""}</span>}
      {src && <button className="btn btn-primary" disabled={busy} onClick={refresh} data-testid="refresh-banners-btn"><RefreshCw size={14} className={busy ? "animate-spin" : ""} /> {busy ? "Mise à jour…" : "Mettre à jour"}</button>}
    </div>
  );
}

const VIEWS = [["list", "Bannières"], ["calendar", "Calendrier"], ["timeline", "Chronologie"], ["returns", "Retours des personnages"], ["wishes", "Mes vœux"]];

export default function BannersTab(props) {
  const [view, setView] = useState("list");
  return (
    <div className="space-y-5">
      <DataSource {...props} />
      <div className="flex gap-1.5 flex-wrap">
        {VIEWS.map(([id, l]) => <button key={id} className={`btn btn-sm ${view === id ? "btn-primary" : ""}`} onClick={() => setView(id)} data-testid={`banner-view-${id}`}>{l}</button>)}
      </div>
      <div key={view} className="rise">
        {view === "list" && <><BannerList {...props} /><div className="mt-5"><ManualBanner {...props} /></div></>}
        {view === "calendar" && <CalendarView {...props} />}
        {view === "timeline" && <Timeline {...props} />}
        {view === "returns" && <Returns {...props} />}
        {view === "wishes" && <WishHistory {...props} />}
      </div>
    </div>
  );
}
