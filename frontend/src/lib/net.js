// GET text from an external API: Electron main process (desktop) or the site's relay (browser CORS).
export async function getText(url, body) {
  if (window.gachadesk?.fetchText) return window.gachadesk.fetchText(url, body);
  let r;
  try {
    r = await fetch(`${process.env.REACT_APP_BACKEND_URL}/api/relay`, { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify(body ? { url, json: body } : { url }), signal: AbortSignal.timeout(45000) });
  } catch { throw new Error("Serveur de synchronisation injoignable : vérifiez votre connexion."); }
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
