// GET text from an external API: Electron main process (desktop) or the site's relay (browser CORS).
export async function getText(url) {
  if (window.gachadesk?.fetchText) return window.gachadesk.fetchText(url);
  let r;
  try {
    r = await fetch(`${process.env.REACT_APP_BACKEND_URL}/api/relay`, { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ url }) });
  } catch { throw new Error("Serveur de synchronisation injoignable : vérifiez votre connexion."); }
  const text = await r.text();
  let detail = null;
  try { detail = JSON.parse(text).detail; } catch { /* upstream body */ }
  if (typeof detail === "string") throw new Error(detail);
  if (!r.ok && !text) throw new Error(`Service indisponible (${r.status})`);
  return text;
}
