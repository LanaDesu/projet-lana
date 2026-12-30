// HoYoLAB account link (desktop app only): official login window, session cookie kept by Electron, never the password.
const api = () => window.gachadesk?.hoyolab;
export const hoyolabAvailable = () => !!api();

export async function hoyolabStatus() { return api() ? api().status() : false; }
export async function hoyolabLogout() { return api()?.logout(); }
export async function hoyolabLogin() {
  if (!api()) throw new Error("Connexion HoYoLAB disponible uniquement dans l'application Windows");
  return api().login();
}

// fills nickname / UID / level of Genshin, HSR and ZZZ from the HoYoLAB game record card
export async function applyHoyolabRoles(update, onlyGame) {
  const roles = (await api().roles()).filter((r) => !onlyGame || r.game === onlyGame);
  const at = new Date().toISOString();
  update((s) => {
    for (const r of roles) {
      const g = s.games[r.game];
      if (!g) continue;
      if (g.account?.uid && g.account.uid !== r.uid && roles.filter((x) => x.game === r.game).length > 1) continue;
      g.account = { ...(g.account || {}), uid: r.uid, nickname: r.nickname, level: r.level, region: r.region, server: r.server, source: "HoYoLAB", at };
    }
    s.settings.hoyolab = { linked: true, at };
  });
  return roles;
}

// owned characters (level, constellation/eidolon, weapon) from the HoYoLAB battle chronicle; errors are kept to show the limitation
export async function fetchRoster(update, game, uid, server) {
  const at = new Date().toISOString();
  try {
    const list = await api().characters(game, uid, server);
    update((s) => { s.games[game].roster = { source: "HoYoLAB", at, uid, list }; });
    return list.length;
  } catch (e) {
    update((s) => { s.games[game].roster = { ...(s.games[game].roster || {}), error: e.message, errorAt: at }; });
    throw e;
  }
}
