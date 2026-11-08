import { useState } from "react";
import { toast } from "sonner";
import { Bell, CheckCircle2, Circle, Plus, Trash2 } from "lucide-react";
import { useStore, uid, toggleDaily, visibleTasks, dailyReward } from "@/lib/store";
import { nextReset, fmtCountdown } from "@/lib/reset";
import { requestNotifPermission, notify } from "@/lib/notify";
import { Section, Field, NumInput, Empty, fmt } from "@/components/kit";

function Tasks({ gameId, gs }) {
  const { update } = useStore();
  const [label, setLabel] = useState("");
  const tasks = visibleTasks(gs);
  const left = tasks.filter((t) => !gs.dailies.done[t.id]).length;
  return (
    <Section title="Missions quotidiennes" testid="dailies-section"
      right={<span className={`chip ${left ? "chip-warn" : "chip-ok"}`} data-testid="dailies-remaining">{left ? `${left} restante(s)` : "Terminé"}</span>}>
      <div className="space-y-1.5">
        {tasks.map((t) => {
          const done = !!gs.dailies.done[t.id];
          const r = dailyReward(gs, t);
          return (
            <div key={t.id} className="flex items-center gap-3 p-2.5 rounded-lg hover:bg-white/5">
              <button onClick={() => update((s) => toggleDaily(s, gameId, t.id, !done))} className="flex items-center gap-3 flex-1 text-left" data-testid={`daily-toggle-${t.id}`}>
                {done ? <CheckCircle2 size={18} className="accent" /> : <Circle size={18} className="muted" />}
                <span className={done ? "line-through muted" : "font-medium"}>{t.label}</span>
                {r && <span className={`chip ${done ? "chip-ok" : ""}`} data-testid={`daily-reward-${t.id}`}>+{fmt(r.amount)} {r.label}</span>}
              </button>
              <button className="btn btn-ghost btn-sm btn-danger" onClick={() => update((s) => { s.games[gameId].dailyTasks = s.games[gameId].dailyTasks.filter((x) => x.id !== t.id); })}><Trash2 size={13} /></button>
            </div>
          );
        })}
      </div>
      <div className="flex gap-2 mt-3">
        <input className="inp" placeholder="Ajouter une tâche quotidienne…" value={label} onChange={(e) => setLabel(e.target.value)} data-testid="new-task-input" />
        <button className="btn" data-testid="add-task-btn" onClick={() => { if (!label.trim()) return; update((s) => { s.games[gameId].dailyTasks.push({ id: uid(), label: label.trim() }); }); setLabel(""); }}><Plus size={14} /></button>
      </div>
      <p className="text-[11px] muted mt-3">Les cases se réinitialisent automatiquement au reset. Les missions sont validées manuellement (aucune lecture du jeu). Cocher une mission ajoute sa récompense à votre solde (montant réglable dans Prévisions › revenus) ; la décocher la retire. Cocher une mission ajoute sa récompense à votre solde (montant réglable dans Prévisions › revenus) ; la décocher la retire.</p>
    </Section>
  );
}

function ResetConfig({ gameId, game, gs }) {
  const { state, update } = useStore();
  return (
    <Section title="Reset & énergie" testid="reset-section">
      <div className="grid grid-cols-2 gap-3">
        <Field label="Heure du reset (heure locale)" hint={`Prochain reset dans ${fmtCountdown(nextReset(gs.resetTime) - new Date())}`}>
          <input type="time" className="inp" value={gs.resetTime} onChange={(e) => { if (/^\d{2}:\d{2}$/.test(e.target.value)) update((s) => { s.games[gameId].resetTime = e.target.value; }); }} data-testid="reset-time-input" />
        </Field>
        <Field label="Rappel avant reset (min)" hint="Commun à tous les jeux">
          <NumInput value={state.settings.reminderMinutes} onChange={(v) => update((s) => { s.settings.reminderMinutes = v; })} testid="reminder-minutes-input" />
        </Field>
        <Field label={`${gs.energy.label} actuelle`} hint={`Max ${gs.energy.max} · +${gs.energy.perDay}/jour${gs.energy.unverified ? " (à vérifier)" : ""}`}>
          <NumInput value={gs.energy.current} onChange={(v) => update((s) => { s.games[gameId].energy.current = v; })} testid="energy-input" />
        </Field>
        <Field label="Régénération / jour">
          <NumInput value={gs.energy.perDay} onChange={(v) => update((s) => { s.games[gameId].energy.perDay = v; })} testid="energy-perday-input" />
        </Field>
      </div>
    </Section>
  );
}

function Reminders({ gameId, game }) {
  const { state, update } = useStore();
  const [f, setF] = useState({ title: "", at: "", repeat: "none" });
  const list = state.reminders.filter((r) => r.gameId === gameId);
  return (
    <Section title="Rappels (événements, récompenses)" testid="reminders-section"
      right={<div className="flex gap-2">
        <button className="btn btn-sm" data-testid="notif-permission-btn" onClick={async () => { const p = await requestNotifPermission(); toast(p === "granted" ? "Notifications Windows activées" : p === "unsupported" ? "Notifications non supportées" : "Notifications refusées"); }}><Bell size={13} /> Autoriser</button>
        <button className="btn btn-sm" data-testid="test-notif-btn" onClick={() => notify(`${game.name}`, "Ceci est une notification de test")}>Tester</button>
      </div>}>
      <div className="grid grid-cols-1 md:grid-cols-[1fr_200px_130px_auto] gap-2 items-end">
        <Field label="Rappel"><input className="inp" value={f.title} onChange={(e) => setF({ ...f, title: e.target.value })} placeholder="ex. Récupérer les récompenses de l'événement" data-testid="reminder-title-input" /></Field>
        <Field label="Date & heure"><input type="datetime-local" className="inp" value={f.at} onChange={(e) => setF({ ...f, at: e.target.value })} data-testid="reminder-at-input" /></Field>
        <Field label="Répétition"><select className="inp" value={f.repeat} onChange={(e) => setF({ ...f, repeat: e.target.value })} data-testid="reminder-repeat-select"><option value="none">Une fois</option><option value="daily">Chaque jour</option><option value="weekly">Chaque semaine</option></select></Field>
        <button className="btn btn-primary" data-testid="add-reminder-btn" onClick={() => {
          if (!f.title || !f.at) return toast.error("Titre et date requis");
          update((s) => { s.reminders.push({ id: uid(), gameId, title: f.title, at: new Date(f.at).toISOString(), repeat: f.repeat, fired: false }); });
          setF({ title: "", at: "", repeat: "none" });
          toast.success("Rappel programmé");
        }}><Plus size={14} /> Ajouter</button>
      </div>
      <div className="space-y-2 mt-4">
        {list.length === 0 && <Empty>Aucun rappel programmé.</Empty>}
        {list.map((r) => (
          <div key={r.id} className="flex items-center gap-3 p-3 rounded-xl border" style={{ borderColor: "var(--line)" }} data-testid={`reminder-row-${r.id}`}>
            <Bell size={15} className={r.fired ? "muted" : "accent"} />
            <div className="flex-1"><div className={`font-semibold text-sm ${r.fired ? "line-through muted" : ""}`}>{r.title}</div><div className="text-xs muted">{new Date(r.at).toLocaleString("fr-FR")} · {{ none: "une fois", daily: "quotidien", weekly: "hebdomadaire" }[r.repeat]}</div></div>
            <button className="btn btn-ghost btn-sm btn-danger" onClick={() => update((s) => { s.reminders = s.reminders.filter((x) => x.id !== r.id); })}><Trash2 size={13} /></button>
          </div>
        ))}
      </div>
      <p className="text-[11px] muted mt-3">Les rappels fonctionnent tant que l'application est ouverte (ou réduite dans la barre système sous Windows).</p>
    </Section>
  );
}

export default function DailiesTab(props) {
  return (
    <div className="grid grid-cols-1 xl:grid-cols-2 gap-5">
      <div className="space-y-5"><Tasks {...props} /><ResetConfig {...props} /></div>
      <Reminders {...props} />
    </div>
  );
}
