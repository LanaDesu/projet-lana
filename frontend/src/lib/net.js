// GET text from an external API: Electron main process (desktop) or the site's relay (browser CORS).
export async function getText(url, body, timeoutMs = 45000) {
  if (window.gachadesk?.fetchText) return window.gachadesk.fetchText(url, body);
  let r;
  try {
    r = await fetch(`${process.env.REACT_APP_BACKEND_URL}/api/relay`, { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify(body ? { url, json: body } : { url }), signal: AbortSignal.timeout(timeoutMs) });
  } catch (e) { throw new Error(e?.name === "TimeoutError" ? `Délai dépassé (${Math.round(timeoutMs / 1000)} s) : le service distant est lent, réessayez dans quelques minutes.` : "Serveur de synchronisation injoignable : vérifiez votre connexion."); }
  const text = await r.text();
  let json = null;
  try { json = JSON.parse(text); } catch { /* not JSON */ }
  if (typeof json?.detail === "string") throw new Error(json.detail);
  if (!r.ok && !json) throw new Error(`Service distant indisponible (${r.status}), réessayez plus tard`);
  if (!r.ok && json && json.retcode == null && json.data == null && !json.msg && !json.message) throw new Error(`Service distant indisponible (${r.status}), réessayez plus tard`);
  return text;
}

// POST JSON (same relays); used by APIs that only accept POST (Kuro Games convene records)
export const postJson = (url, body) => getText(url, body);
