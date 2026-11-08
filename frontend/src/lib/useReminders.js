import { useEffect, useRef, useState } from "react";
import { GAMES, GAME_IDS } from "@/lib/games";
import { cycleKey, nextReset } from "@/lib/reset";
import { notify } from "@/lib/notify";
import { useStore, visibleTasks } from "@/lib/store";

function advance(at, repeat, now) {
  const d = new Date(at);
  while (d <= now) d.setDate(d.getDate() + (repeat === "daily" ? 1 : 7));
  return d.toISOString();
}

export function useReminders() {
  const { state, update } = useStore();
  const [, setNow] = useState(0);
  const ref = useRef(state);
  ref.current = state;
  useEffect(() => {
    const tick = () => {
      const s = ref.current, now = new Date();
      const cycles = {}, notified = [], fired = [], msgs = [];
      for (const id of GAME_IDS) {
        const gs = s.games[id];
        const key = cycleKey(gs.resetTime, now);
        if (gs.dailies.cycle !== key) cycles[id] = key;
        const done = cycles[id] ? {} : gs.dailies.done;
        const mins = (nextReset(gs.resetTime, now) - now) / 60000;
        const pending = visibleTasks(gs).filter((t) => !done[t.id]);
        if (s.settings.notifications && mins <= s.settings.reminderMinutes && pending.length && gs.notified !== key) {
          notified.push([id, key]);
          msgs.push([`${GAMES[id].name} — reset dans ${Math.round(mins)} min`, `Restant : ${pending.map((t) => t.label).join(", ")}`]);
        }
      }
      for (const r of s.reminders) {
        if (r.fired || new Date(r.at) > now || !s.settings.notifications) continue;
        fired.push(r.id);
        msgs.push([r.title, GAMES[r.gameId]?.name || "Rappel"]);
      }
      setNow(Date.now());
      if (!Object.keys(cycles).length && !notified.length && !fired.length) return;
      update((d) => {
        for (const [id, key] of Object.entries(cycles)) d.games[id].dailies = { cycle: key, done: {} };
        for (const [id, key] of notified) d.games[id].notified = key;
        for (const r of d.reminders) if (fired.includes(r.id)) {
          if (r.repeat === "daily" || r.repeat === "weekly") r.at = advance(r.at, r.repeat, now);
          else r.fired = true;
        }
      });
      msgs.forEach(([t, b]) => notify(t, b));
    };
    tick();
    const t = setInterval(tick, 30000);
    return () => clearInterval(t);
  }, [update]);
}
