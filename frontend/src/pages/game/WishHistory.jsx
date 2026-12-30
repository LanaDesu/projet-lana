import { useState } from "react";
import { allBanners, sameItem } from "@/lib/bannerData";
import { wishStats, TYPE_LABELS } from "@/lib/importers";
import { parseDate } from "@/lib/forecast";
import { Section, Empty, fmt } from "@/components/kit";

function perBanner(gs, wishes) {
  const banners = allBanners(gs).filter((b) => b.start && b.end);
  const rows = new Map();
  for (const w of wishes) {
    const t = w.time ? parseDate(w.time.replace(" ", "T")) : null;
    const cands = t ? banners.filter((x) => x.type === w.type && parseDate(x.start) <= t && parseDate(x.end) >= t) : [];
    const b = cands.length > 1 && w.code === "400" ? cands[1] : cands[0];
    const key = b ? b.id : `${w.type}-inconnu`;
    if (!rows.has(key)) rows.set(key, { b, type: w.type, n: 0, five: [], four: 0 });
    const r = rows.get(key);
    r.n++;
    if (w.rank === 5) r.five.push(w.name);
    if (w.rank === 4) r.four++;
  }
  return [...rows.values()].sort((a, b) => (b.b?.start || "").localeCompare(a.b?.start || ""));
}

export default function WishHistory({ gameId, gs }) {
  const wishes = gs.wishes || [];
  const [type, setType] = useState("all");
  const [shown, setShown] = useState(40);
  if (!wishes.length) return <Empty testid="wishes-empty">Aucun vœu enregistré. {gameId === "p5x" ? "Synchronisez via le lien d'historique ou importez l'export JSON de lufel.net" : "Synchronisez ou importez votre historique"} depuis l'onglet Ressources › Synchronisation.</Empty>;
  const stats = wishStats(wishes, gameId);
  const rows = perBanner(gs, wishes).filter((r) => type === "all" || r.type === type);
  const recentAll = [...wishes].reverse().filter((w) => type === "all" || w.type === type);
  const recent = recentAll.slice(0, shown);
  return (
    <div className="space-y-5" data-testid="wish-history">
      <div className="grid grid-cols-1 md:grid-cols-2 xl:grid-cols-4 gap-3">
        {Object.entries(stats).map(([k, v]) => (
          <div key={k} className="panel p-4" data-testid={`wish-stat-${k}`}>
            <div className="label">{TYPE_LABELS[k]}</div>
            <div className="font-display text-2xl font-bold accent mt-1">{fmt(v.total)} <span className="text-xs muted font-normal">vœux</span></div>
            <div className="text-xs mt-1">Pity actuel <b>{v.pity}</b>{v.guaranteed ? " · garanti" : ""} · {v.five.length} 5★ · moyenne {v.avg ?? "—"}</div>
            <div className="text-[11px] muted mt-1 truncate">{v.five.slice(-5).reverse().map((f) => `${f.name} (${f.pity})`).join(" · ")}</div>
          </div>
        ))}
      </div>
      <div className="flex gap-2"><select className="inp !w-56" value={type} onChange={(e) => setType(e.target.value)} data-testid="wish-type-filter"><option value="all">Toutes les bannières</option>{Object.keys(stats).map((k) => <option key={k} value={k}>{TYPE_LABELS[k]}</option>)}</select></div>
      <Section title="Par bannière" testid="wish-per-banner">
        <div className="overflow-x-auto">
          <table className="w-full text-sm">
            <thead><tr className="text-left">{["Bannière", "Période", "Vœux", "4★", "5★ obtenus"].map((h) => <th key={h} className="label py-2 pr-3">{h}</th>)}</tr></thead>
            <tbody>{rows.map((r, k) => (
              <tr key={k} className="border-t" style={{ borderColor: "var(--line)" }}>
                <td className="py-2 font-semibold">{r.b ? (r.b.items.filter((i) => i.rarity === 5).map((i) => i.name).join(" · ") || r.b.name) : `${TYPE_LABELS[r.type]} (bannière non identifiée)`}</td>
                <td className="text-xs muted">{r.b ? `${r.b.start.slice(0, 10)} → ${r.b.end.slice(0, 10)}` : "—"}</td>
                <td className="font-mono">{r.n}</td><td className="font-mono">{r.four}</td>
                <td>{r.five.map((n, i) => <span key={i} className={`chip !py-0 mr-1 ${r.b && r.b.items.some((it) => it.rarity === 5 && sameItem(it.name, n)) ? "chip-ok" : "chip-warn"}`}>{n}</span>)}</td>
              </tr>
            ))}</tbody>
          </table>
        </div>
        <p className="text-[11px] muted mt-2">Vert = 5★ vedette de la bannière, orange = 5★ perdu au 50/50 (ou nom non reconnu). Les vœux sont associés aux bannières par date.</p>
      </Section>
      <Section title="Derniers vœux" testid="wish-recent">
        <div className="grid grid-cols-1 md:grid-cols-2 gap-x-6">
          {recent.map((w) => (
            <div key={w.id} className="flex items-center justify-between text-sm py-1 border-b" style={{ borderColor: "var(--line)" }}>
              <span style={{ color: w.rank === 5 ? "var(--accent)" : w.rank === 4 ? "#b9a6ff" : undefined }}>{w.rank}★ {w.name}</span>
              <span className="text-[11px] muted">{TYPE_LABELS[w.type]} · {w.time}</span>
            </div>
          ))}
        </div>
        {recentAll.length > shown && <button className="btn btn-sm mt-3" onClick={() => setShown(shown + 200)} data-testid="more-wishes-btn">Afficher plus ({recentAll.length - shown})</button>}
      </Section>
    </div>
  );
}
