import { useState } from "react";
import { ChevronLeft, ChevronRight, ChevronDown } from "lucide-react";
import { allBanners, phaseOf, itemHistory, itemCatalog, STATUS } from "@/lib/bannerData";
import { parseDate, fmtDate } from "@/lib/forecast";
import { TYPE_LABELS } from "@/lib/importers";
import { Section, Empty } from "@/components/kit";
import { ItemChip } from "@/pages/game/BannersTab";

const MONTHS = ["Janvier", "Février", "Mars", "Avril", "Mai", "Juin", "Juillet", "Août", "Septembre", "Octobre", "Novembre", "Décembre"];
const DOW = ["Lun", "Mar", "Mer", "Jeu", "Ven", "Sam", "Dim"];
const dayStart = (d) => { const x = parseDate(d); x.setHours(0, 0, 0, 0); return x; };

export function CalendarView({ gs, banners: given }) {
  const now = new Date();
  const [m, setM] = useState({ y: now.getFullYear(), mo: now.getMonth() });
  const [sel, setSel] = useState(null);
  const first = new Date(m.y, m.mo, 1);
  const offset = (first.getDay() + 6) % 7;
  const nDays = new Date(m.y, m.mo + 1, 0).getDate();
  const banners = given || allBanners(gs).filter((b) => b.start && !b.permanent);
  const active = (day) => banners.filter((b) => dayStart(b.start) <= day && (!b.end || dayStart(b.end) >= day));
  const move = (k) => setM(({ y, mo }) => { const d = new Date(y, mo + k, 1); return { y: d.getFullYear(), mo: d.getMonth() }; });
  const cells = [...Array(offset).fill(null), ...Array.from({ length: nDays }, (_, i) => new Date(m.y, m.mo, i + 1))];
  return (
    <Section title={`${MONTHS[m.mo]} ${m.y}`} testid="calendar-view"
      right={<div className="flex gap-1"><button className="btn btn-sm" onClick={() => move(-1)} data-testid="cal-prev"><ChevronLeft size={14} /></button><button className="btn btn-sm" onClick={() => setM({ y: now.getFullYear(), mo: now.getMonth() })}>Aujourd'hui</button><button className="btn btn-sm" onClick={() => move(1)} data-testid="cal-next"><ChevronRight size={14} /></button></div>}>
      <div className="grid grid-cols-7 gap-1.5">
        {DOW.map((d) => <div key={d} className="label text-center pb-1">{d}</div>)}
        {cells.map((day, k) => {
          if (!day) return <div key={k} />;
          const list = active(day);
          const today = day.toDateString() === now.toDateString();
          return (
            <div key={k} onClick={() => setSel(day)} className="min-h-[92px] rounded-lg p-1.5 text-[11px] cursor-pointer hover:brightness-125" style={{ background: "color-mix(in srgb, var(--text) 3%, transparent)", outline: today ? "1px solid var(--accent)" : "none" }} data-testid={today ? "cal-today" : undefined}>
              <div className={`font-semibold mb-1 ${today ? "accent" : "muted"}`}>{day.getDate()}</div>
              {list.slice(0, 4).map((b) => (
                <div key={b.id} className="truncate rounded px-1 mb-0.5" title={`${b.name} — ${b.items.filter((i) => i.rarity === 5).map((i) => i.name).join(", ")}`}
                  style={{ background: b.color ? `${b.color}33` : b.type === "char" ? "color-mix(in srgb, var(--accent) 22%, transparent)" : "color-mix(in srgb, var(--accent2) 20%, transparent)", borderLeft: b.color ? `3px solid ${b.color}` : undefined, border: b.status !== "officiel" || b.dateEstimated ? "1px dashed var(--warn)" : undefined }}>
                  {b.gameShort ? `${b.gameShort} · ` : ""}{b.items.filter((i) => i.rarity === 5).map((i) => i.name).join(" / ") || b.name}
                </div>
              ))}
              {list.length > 4 && <div className="muted">+{list.length - 4}</div>}
            </div>
          );
        })}
      </div>
      {sel && (
        <div className="mt-4 p-3 rounded-xl border rise" style={{ borderColor: "var(--line)" }} data-testid="cal-day-detail">
          <div className="font-semibold mb-2">{sel.toLocaleDateString("fr-FR", { weekday: "long", day: "numeric", month: "long", year: "numeric" })}</div>
          {active(sel).length === 0 ? <div className="text-sm muted">Aucune bannière connue ce jour.</div> : active(sel).map((b) => (
            <div key={b.id} className="text-sm py-1.5 border-b last:border-0" style={{ borderColor: "var(--line)" }}>
              <b>{b.gameShort ? `${b.gameShort} · ` : ""}{b.name}</b> <span className="text-xs muted">· {TYPE_LABELS[b.type] || b.type} · {fmtDate(b.start)} → {fmtDate(b.end)}</span>
              {(b.dateEstimated || b.status === "estimation") && <span className="chip chip-bad !py-0 ml-1">ESTIMATION</span>}
              <div className="text-xs">{b.items.map((i) => `${i.rarity}★ ${i.name}`).join(" · ")}</div>
            </div>
          ))}
        </div>
      )}
      <div className="text-[11px] muted mt-3">Bordure pointillée = leak, estimation ou dates dérivées (ESTIMATION). Couleur principale = personnages, secondaire = armes / cônes.</div>
    </Section>
  );
}

export function Timeline({ gs }) {
  const list = allBanners(gs).filter((b) => b.start && !b.permanent).reverse();
  const [n, setN] = useState(30);
  if (!list.length) return <Empty>Aucune bannière datée. Mettez à jour les données ou ajoutez-en manuellement.</Empty>;
  return (
    <Section title="Chronologie" testid="timeline-view">
      <div className="relative pl-6">
        <div className="absolute left-2 top-0 bottom-0 w-px" style={{ background: "var(--line)" }} />
        {list.slice(0, n).map((b) => {
          const ph = phaseOf(b);
          return (
            <div key={b.id} className="relative pb-4">
              <span className="absolute -left-[19px] top-1.5 w-2.5 h-2.5 rounded-full" style={{ background: ph === "current" ? "var(--ok)" : ph === "upcoming" ? "var(--accent)" : "var(--muted)" }} />
              <div className="text-xs muted">{fmtDate(b.start)} → {fmtDate(b.end)} {b.version && `· v${b.version}`} · {TYPE_LABELS[b.type] || b.type}</div>
              <div className="flex items-center gap-2 flex-wrap mt-0.5">
                <span className="font-semibold">{b.items.filter((i) => i.rarity === 5).map((i) => i.name).join(" · ") || b.name}</span>
                {(b.dateEstimated || b.status === "estimation") && <span className="chip chip-bad !py-0">ESTIMATION</span>}
                {b.status === "leak" && <span className="chip chip-warn !py-0">Leak sérieux</span>}
                {ph === "current" && <span className="chip chip-ok !py-0">En cours</span>}
                {ph === "upcoming" && <span className="chip chip-accent !py-0">À venir</span>}
              </div>
              <div className="text-[11px] muted">{b.items.filter((i) => i.rarity === 4).map((i) => i.name).slice(0, 8).join(", ")}</div>
            </div>
          );
        })}
      </div>
      {list.length > n && <button className="btn btn-sm" onClick={() => setN(n + 40)}>Afficher plus</button>}
    </Section>
  );
}

function ReturnRow({ gameId, gs, item }) {
  const [open, setOpen] = useState(false);
  const h = itemHistory(gs, item.name);
  if (!h) return null;
  return (
    <>
      <tr className="border-t cursor-pointer hover:bg-white/5" style={{ borderColor: "var(--line)" }} onClick={() => setOpen(!open)} data-testid={`return-row-${item.id}`}>
        <td className="py-2.5 font-semibold"><ChevronDown size={13} className="inline mr-1 muted" style={{ transform: open ? "rotate(180deg)" : "none" }} />{item.name} <span className="text-[10px] muted">{h.rarity}★</span></td>
        <td>{h.apps.length ? fmtDate(h.first.start) : "—"}</td>
        <td>{h.current ? <span className="chip chip-ok">En cours</span> : h.upcoming ? <span className="chip chip-accent">Annoncé {fmtDate(h.upcoming.start)}</span> : fmtDate(h.last.end || h.last.start)}</td>
        <td className="font-mono">{h.current || h.upcoming ? "—" : h.sinceLast != null ? `${h.sinceLast} j` : "—"}</td>
        <td className="font-mono">{h.reruns}</td>
        <td className="font-mono">{h.avgGap != null ? `${h.avgGap} j` : "—"}</td>
        <td>{h.estimate ? <span title="Calcul basé sur l'intervalle moyen entre apparitions — jamais certain"><span className="chip chip-bad !py-0 mr-1">ESTIMATION</span>{h.estimate.overdue ? <span className="text-xs">Intervalle moyen dépassé de {h.estimate.overdue} j : retour possible, non garanti</span> : h.estimate.date.toLocaleDateString("fr-FR", { month: "short", year: "numeric" })} <span className="text-[10px] muted">(fiabilité {h.estimate.reliability})</span></span> : <span className="muted text-xs">{h.reruns === 0 && !h.current && !h.upcoming ? "Pas assez d'historique" : "—"}</span>}</td>
      </tr>
      {open && (
        <tr><td colSpan={7} className="pb-3">
          <div className="flex flex-wrap gap-1.5 mb-2">{h.all.map((b) => <span key={b.id} className="chip">{fmtDate(b.start)} → {fmtDate(b.end)}{b.version ? ` · v${b.version}` : ""}{b.dateEstimated ? " · ESTIMATION" : ""}</span>)}</div>
          <ItemChip gameId={gameId} gs={gs} item={item} banner={h.current || h.upcoming || null} />
        </td></tr>
      )}
    </>
  );
}

export function Returns({ gameId, gs }) {
  const [rarity, setRarity] = useState(5);
  const [kind, setKind] = useState("char");
  const [q, setQ] = useState("");
  const items = itemCatalog(gs).filter((i) => i.rarity === rarity && i.kind === kind && (!q || i.name.toLowerCase().includes(q.toLowerCase())))
    .map((i) => ({ i, h: itemHistory(gs, i.name) })).filter((x) => x.h)
    .sort((a, b) => (b.h.sinceLast ?? -1) - (a.h.sinceLast ?? -1));
  return (
    <Section title="Historique de retour" testid="returns-view"
      right={<div className="flex gap-2">
        <input className="inp !w-48" placeholder="Rechercher…" value={q} onChange={(e) => setQ(e.target.value)} data-testid="returns-search" />
        <select className="inp !w-32" value={kind} onChange={(e) => setKind(e.target.value)} data-testid="returns-kind"><option value="char">Personnages</option><option value="weapon">{gameId === "hsr" ? "Cônes" : "Armes"}</option></select>
        <select className="inp !w-20" value={rarity} onChange={(e) => setRarity(Number(e.target.value))} data-testid="returns-rarity"><option value={5}>5★</option><option value={4}>4★</option></select>
      </div>}>
      <p className="text-xs muted mb-3">Les estimations de retour reposent uniquement sur l'intervalle moyen entre les apparitions passées. Elles ne sont <b>jamais</b> certaines et ne remplacent pas une annonce officielle.</p>
      {items.length === 0 ? <Empty>Aucun historique disponible. Mettez à jour les données de bannières.</Empty> : (
        <div className="overflow-x-auto">
          <table className="w-full text-sm">
            <thead><tr className="text-left">{["Nom", "1ʳᵉ apparition", "Dernière apparition", "Depuis", "Retours", "Intervalle moyen", "Prochain retour"].map((h) => <th key={h} className="label py-2 pr-3">{h}</th>)}</tr></thead>
            <tbody>{items.map(({ i }) => <ReturnRow key={i.id + i.name} gameId={gameId} gs={gs} item={i} />)}</tbody>
          </table>
        </div>
      )}
    </Section>
  );
}

export { STATUS };
