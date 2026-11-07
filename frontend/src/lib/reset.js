export function resetAt(timeStr, base) {
  const [h, m] = (timeStr || "05:00").split(":").map(Number);
  const d = new Date(base);
  d.setHours(h, m || 0, 0, 0);
  return d;
}

export function lastReset(timeStr, now = new Date()) {
  const d = resetAt(timeStr, now);
  if (d > now) d.setDate(d.getDate() - 1);
  return d;
}

export function nextReset(timeStr, now = new Date()) {
  const d = resetAt(timeStr, now);
  if (d <= now) d.setDate(d.getDate() + 1);
  return d;
}

export function cycleKey(timeStr, now = new Date()) {
  const d = lastReset(timeStr, now);
  return `${d.getFullYear()}-${d.getMonth() + 1}-${d.getDate()}`;
}

export function fmtCountdown(ms) {
  const t = Math.max(0, Math.floor(ms / 60000));
  const h = Math.floor(t / 60), m = t % 60;
  return `${h} h ${String(m).padStart(2, "0")}`;
}
