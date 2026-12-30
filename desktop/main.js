const { app, BrowserWindow, Tray, Menu, nativeImage, shell, ipcMain, net, session, Notification, safeStorage } = require("electron");
const { autoUpdater } = require("electron-updater");
const crypto = require("crypto");
const path = require("path");
const fs = require("fs");
const os = require("os");
const { execFile } = require("child_process");

let win, tray, quitting = false;
const hidden = process.argv.includes("--hidden");
const ICON = path.join(__dirname, "assets", "icon.png");
app.setAppUserModelId("app.gachadesk.desktop");

// Main-process fetch (no CORS) restricted to official gacha APIs and public data sources.
const ALLOWED = [/\.hoyoverse\.com$/, /\.mihoyo\.com$/, /^raw\.githubusercontent\.com$/, /^paimon\.moe$/, /^lufel\.net$/, /^p5x\.iant\.kr$/, /^enka\.network$/, /^wuwawiki\.com$/, /^touhoulostword\.wiki\.gg$/, /^gmserver-api\.aki-game2\.(net|com)$/];
ipcMain.handle("fetch-text", async (_e, url, json) => {
  const u = new URL(url);
  if (u.protocol !== "https:" || !ALLOWED.some((r) => r.test(u.hostname))) throw new Error("Domaine non autorisé");
  const signal = AbortSignal.timeout(u.hostname === "p5x.iant.kr" ? 300000 : 15000); // the P5X history service can take minutes
  const ua = u.hostname.endsWith("wiki.gg") ? { "User-Agent": "GachaDesk/1.0" } : {}; // wiki.gg challenges browser user agents
  const res = await net.fetch(url, json ? { method: "POST", headers: { "Content-Type": "application/json", ...ua }, body: JSON.stringify(json), signal } : { headers: ua, signal });
  if (!res.ok) throw new Error(`HTTP ${res.status}`);
  return res.text();
});

// ---- Wish-history link discovery (read-only, same method as paimon.moe / Star Rail Station / lufel.net) ----
const home = os.homedir();
const read = (f, enc = "utf8") => { try { return fs.readFileSync(f, enc); } catch { return ""; } };
const lastMatch = (text, re) => { let m, last = null; while ((m = re.exec(text))) last = m[0]; return last; };

function webCacheFile(dataDir) {
  const base = path.join(dataDir, "webCaches");
  let dirs = [];
  try { dirs = fs.readdirSync(base).map((d) => path.join(base, d)).filter((d) => fs.statSync(d).isDirectory()); } catch { return null; }
  dirs.sort((a, b) => fs.statSync(b).mtimeMs - fs.statSync(a).mtimeMs);
  for (const d of [...dirs, base]) {
    const f = path.join(d, "Cache", "Cache_Data", "data_2");
    if (fs.existsSync(f)) return f;
  }
  return null;
}

// any URL carrying both authkey and the game's game_biz, whatever the query order
function hoyoLink(logs, dataRe, biz) {
  for (const log of logs) {
    const txt = read(path.join(home, "AppData", "LocalLow", log));
    const m = lastMatch(txt, dataRe);
    if (!m) continue;
    const dataDir = m.replace(dataRe, "$1").replace(/\//g, path.sep);
    const cache = webCacheFile(dataDir);
    if (!cache) continue;
    // cache is binary: copy then scan entries separated by "1/0/"
    const tmp = path.join(os.tmpdir(), `gachadesk_${Date.now()}`);
    try { fs.copyFileSync(cache, tmp); } catch { continue; }
    const raw = read(tmp, "latin1");
    fs.rmSync(tmp, { force: true });
    const parts = raw.split("1/0/");
    for (let i = parts.length - 1; i >= 0; i--) {
      const u = (parts[i].match(/https:\/\/[^\s\0"]+/g) || []).find((x) => /[?&]authkey=/.test(x) && new RegExp(`[?&]game_biz=${biz}`).test(x));
      if (u) return u;
    }
  }
  return null;
}

const P5X_REGIONS = [
  ["SEGA/p5x_en", "euweb.p5xjpupd.com"], ["perfect/p5x_sea", "web.p5x-sea.com"], ["SEGA/p5x_jp", "web.p5xjpupd.com"],
  ["perfect/p5x_kr", "nsywl-krcard.wmupd.com"], ["perfect/p5x_tw", "wwwidcweb.p5x.com.tw"], ["perfect/p5x", "nsywl-gfcard.wmupd.com"],
];
function p5xLink() {
  for (const [folder, domain] of P5X_REGIONS) {
    const dir = path.join(home, "AppData", "LocalLow", ...folder.split("/"));
    let files = [];
    try { files = fs.readdirSync(dir).filter((f) => /^log_.*\.log$/.test(f)).map((f) => path.join(dir, f)); } catch { continue; }
    files.sort((a, b) => fs.statSync(b).mtimeMs - fs.statSync(a).mtimeMs);
    const re = new RegExp(`https://${domain.replace(/\./g, "\\.")}[^\\s"'<>]*`, "gi");
    for (const f of files.slice(0, 3)) { const u = lastMatch(read(f), re); if (u) return u; }
  }
  return null;
}

// WuWa: convene page link written in Client.log (same method as wuwatracker); install folder from MuiCache or usual paths
const WUWA_RE = /https:\/\/aki-gm-resources(?:-oversea)?\.aki-game\.(?:net|com)\/aki\/gacha\/index\.html#\/record[^\s"'<>]*/g;
const muiRoots = () => new Promise((resolve) => execFile("reg", ["query", "HKCU\\Software\\Classes\\Local Settings\\Software\\Microsoft\\Windows\\Shell\\MuiCache"], { windowsHide: true }, (err, out) => {
  if (err) return resolve([]);
  resolve([...new Set((out.match(/[A-Za-z]:\\[^\r\n]*?\\Wuthering Waves[^\r\n]*?\.exe/gi) || []).map((p) => p.replace(/\\(Client\\Binaries\\Win64\\)?[^\\]+\.exe$/i, "").replace(/\\Wuthering Waves Game$/i, "")))]);
}));
async function wuwaLink() {
  const drives = "CDEFGH".split("").map((d) => `${d}:\\`);
  const roots = [...(await muiRoots()), ...drives.flatMap((d) => [`${d}Wuthering Waves`, `${d}Program Files\\Wuthering Waves`, `${d}Program Files\\Epic Games\\WutheringWavesj3oFh`, `${d}SteamLibrary\\steamapps\\common\\Wuthering Waves`, `${d}Program Files (x86)\\Steam\\steamapps\\common\\Wuthering Waves`, `${d}Games\\Wuthering Waves`])];
  for (const r of roots) for (const base of [path.join(r, "Wuthering Waves Game"), r]) {
    for (const f of [path.join(base, "Client", "Saved", "Logs", "Client.log"), path.join(base, "Client", "Binaries", "Win64", "ThirdParty", "KrPcSdk_Global", "KRSDKRes", "KRSDKWebView", "debug.log")]) {
      const u = lastMatch(read(f), WUWA_RE);
      if (u) return u;
    }
  }
  return null;
}

ipcMain.handle("find-history-url", async (_e, game) => {
  if (process.platform !== "win32") throw new Error("Recherche automatique disponible uniquement sous Windows");
  if (game === "genshin") return hoyoLink(["miHoYo/Genshin Impact/output_log.txt", "miHoYo/Genshin Impact/Player.log", "miHoYo/原神/output_log.txt"],
    /([A-Za-z]:\/[^\n\r]*?(?:GenshinImpact_Data|YuanShen_Data))/g, "hk4e_");
  if (game === "hsr") return hoyoLink(["Cognosphere/Star Rail/Player.log", "miHoYo/崩坏：星穹铁道/Player.log"],
    /Loading player data from ([^\n\r]+?)\/data\.unity3d/g, "hkrpg_");
  if (game === "zzz") return hoyoLink(["miHoYo/ZenlessZoneZero/Player.log", "miHoYo/绝区零/Player.log"], /([A-Za-z]:\/[^\n\r]*?ZenlessZoneZero_Data)/g, "nap_");
  if (game === "p5x") return p5xLink();
  if (game === "wuwa") return wuwaLink();
  return null;
});

// ---- Game process watcher: notify the UI when a game is closed (triggers a sync) ----
const PROCS = { genshin: /^(GenshinImpact|YuanShen)\.exe$/i, hsr: /^StarRail\.exe$/i, p5x: /^(P5X|p5x_\w+)\.exe$/i, zzz: /^ZenlessZoneZero\.exe$/i, wuwa: /^(Client-Win64-Shipping|Wuthering Waves)\.exe$/i };
const running = {};
function pollGames() {
  if (process.platform !== "win32") return;
  execFile("tasklist", ["/FO", "CSV", "/NH"], { windowsHide: true }, (err, out) => {
    if (err) return;
    const names = out.split(/\r?\n/).map((l) => l.split('","')[0].replace(/^"/, ""));
    for (const [id, re] of Object.entries(PROCS)) {
      const now = names.some((n) => re.test(n));
      if (running[id] && !now) win?.webContents.send("game-closed", id);
      running[id] = now;
    }
  });
}

// taskbar/window icon follows the open game (official icons bundled in web/official)
ipcMain.on("set-icon", (_e, id) => {
  if (!["genshin", "hsr", "p5x", "zzz", "wuwa", "tlw"].includes(id) || !win) return;
  const img = nativeImage.createFromPath(path.join(__dirname, "web", "official", `${id}-icon.png`));
  if (img.isEmpty()) return;
  win.setIcon(img);
  tray?.setImage(img.resize({ width: 16, height: 16 }));
});

// ---- Start with Windows (hidden in the tray) ----
ipcMain.handle("set-autostart", (_e, on) => { app.setLoginItemSettings({ openAtLogin: !!on, args: ["--hidden"] }); return app.getLoginItemSettings().openAtLogin; });
ipcMain.handle("get-autostart", () => app.getLoginItemSettings().openAtLogin);

// ---- HoYoLAB login: official page in an isolated window; only the session cookie is kept (never the password) ----
const HOYO = "persist:hoyolab";
const hoyoCookie = async () => (await session.fromPartition(HOYO).cookies.get({ name: "ltuid_v2" }))[0]?.value || null;
ipcMain.handle("hoyolab-status", async () => !!(await hoyoCookie()));
ipcMain.handle("hoyolab-logout", async () => { await session.fromPartition(HOYO).clearStorageData(); return true; });
ipcMain.handle("hoyolab-login", () => new Promise((resolve) => {
  const w = new BrowserWindow({ width: 520, height: 780, parent: win, modal: true, title: "Connexion HoYoLAB", autoHideMenuBar: true, icon: ICON, webPreferences: { partition: HOYO, contextIsolation: true, sandbox: true } });
  w.loadURL("https://www.hoyolab.com/home");
  let done = false;
  const t = setInterval(async () => { if (await hoyoCookie() && !done) { done = true; clearInterval(t); w.close(); resolve(true); } }, 1500);
  w.on("closed", () => { clearInterval(t); if (!done) resolve(false); });
}));
ipcMain.handle("hoyolab-roles", async () => {
  const uid = await hoyoCookie();
  if (!uid) throw new Error("Non connecté à HoYoLAB");
  const res = await session.fromPartition(HOYO).fetch(`https://bbs-api-os.hoyolab.com/game_record/card/wapi/getGameRecordCard?uid=${encodeURIComponent(uid)}`, {
    headers: { "x-rpc-language": "fr-fr", Referer: "https://www.hoyolab.com/", Origin: "https://www.hoyolab.com" }, signal: AbortSignal.timeout(15000) });
  const j = await res.json();
  if (j.retcode !== 0) throw new Error(`HoYoLAB : ${j.message}`);
  // HoYoLAB's game_record card uses numeric game_id values, while some
  // account-role responses expose game_biz instead. Accept both formats so
  // ZZZ (nap_global) is not silently discarded when its card shape differs.
  const gameForRole = (role) => {
    const id = Number(role.game_id);
    const biz = String(role.game_biz || role.game_biz_type || "").toLowerCase();
    if (id === 2 || biz.startsWith("hk4e_")) return "genshin";
    if (id === 6 || biz.startsWith("hkrpg_")) return "hsr";
    if (id === 8 || biz.startsWith("nap_")) return "zzz";
    return null;
  };
  return (j.data?.list || [])
    .filter((x) => x.has_role !== false && (x.game_role_id || x.game_uid))
    .map((x) => ({
      game: gameForRole(x),
      uid: String(x.game_role_id || x.game_uid),
      nickname: x.nickname,
      level: x.level,
      region: x.region_name || x.region,
      server: x.region,
    }))
    .filter((x) => x.game && x.uid);
});

// owned characters from the HoYoLAB battle chronicle (same session cookie; needs "show characters" public in HoYoLAB privacy)
const dsOs = () => { const t = Math.floor(Date.now() / 1000), r = Math.random().toString(36).slice(2, 8); return `${t},${r},${crypto.createHash("md5").update(`salt=6s25p5ox5y14umn1p61aqyyvbvvl3lrt&t=${t}&r=${r}`).digest("hex")}`; };
ipcMain.handle("hoyolab-characters", async (_e, game, uid, server) => {
  if (!(await hoyoCookie())) throw new Error("Non connecté à HoYoLAB");
  if (!/^\d{6,12}$/.test(String(uid)) || !/^[\w-]+$/.test(String(server || ""))) throw new Error("UID ou serveur inconnu : resynchronisez le compte");
  const headers = { "x-rpc-language": "fr-fr", "x-rpc-lang": "fr-fr", "x-rpc-app_version": "1.5.0", "x-rpc-client_type": "5", DS: dsOs(), Referer: "https://act.hoyolab.com/", Origin: "https://act.hoyolab.com", "Content-Type": "application/json" };
  const base = "https://bbs-api-os.hoyolab.com/game_record";
  if (game === "zzz") {
    const r = await session.fromPartition(HOYO).fetch(`https://sg-act-nap-api.hoyolab.com/event/game_record_zzz/api/zzz/avatar/basic?server=${server}&role_id=${uid}`, { headers, signal: AbortSignal.timeout(20000) });
    const z = await r.json();
    if (z.retcode === 10102) throw new Error("Agents privés : activez l'affichage dans HoYoLAB › Confidentialité");
    if (z.retcode !== 0) throw new Error(`HoYoLAB : ${z.message}`);
    return (z.data?.avatar_list || []).map((c) => ({ name: c.name_mi18n || c.full_name_mi18n, rarity: c.rarity === "S" ? 5 : 4, level: c.level, cons: c.rank, img: c.role_square_url || c.hollow_icon_path, weapon: null }));
  }
  const res = game === "genshin"
    ? await session.fromPartition(HOYO).fetch(`${base}/genshin/api/character/list`, { method: "POST", headers, body: JSON.stringify({ role_id: String(uid), server, sort_type: 1 }), signal: AbortSignal.timeout(20000) })
    : await session.fromPartition(HOYO).fetch(`${base}/hkrpg/api/avatar/info?server=${server}&role_id=${uid}&need_wiki=false`, { headers, signal: AbortSignal.timeout(20000) });
  const j = await res.json();
  if (j.retcode === 10102) throw new Error("Personnages privés : activez « Afficher mes personnages » dans HoYoLAB › Confidentialité");
  if (j.retcode !== 0) throw new Error(`HoYoLAB : ${j.message}`);
  if (game === "genshin") return (j.data?.list || []).map((c) => ({ name: c.name, rarity: c.rarity, level: c.level, cons: c.actived_constellation_num, friendship: c.fetter, element: c.element, img: c.icon, weapon: c.weapon ? { name: c.weapon.name, level: c.weapon.level, rank: c.weapon.affix_level } : null }));
  return (j.data?.avatar_list || []).map((c) => ({ name: c.name, rarity: c.rarity, level: c.level, cons: c.rank, element: c.element, img: c.icon, weapon: c.equip ? { name: c.equip.name, level: c.equip.level, rank: c.equip.rank } : null }));
});


// ---- Kuro Games account (WuWa global): same SDK calls as the launcher (community-documented, kuro.py).
// The password is only sent to Kuro and never stored; only the encrypted auto-login token is kept.
const KURO = { sdk: "https://sdkapi.kurogame-service.com/sdkcom/v2", launcher: "https://pc-launcher-sdk-api.kurogame.net/game", key: "32gh5r0p35ullmxrzzwk40ly", client: "7rxmydkibzzsf12om5asjnoo", captcha: "1f4565ff7acc97b1a2fc97b921743aa4" };
const kuroFile = () => path.join(app.getPath("userData"), "kuro.bin");
const kuroDevice = () => { const f = path.join(app.getPath("userData"), "kuro-device.txt"); let d = read(f).trim(); if (!d) { d = crypto.randomUUID().toUpperCase(); fs.writeFileSync(f, d); } return d; };
const kuroSave = (t) => fs.writeFileSync(kuroFile(), safeStorage.isEncryptionAvailable() ? safeStorage.encryptString(t) : Buffer.from(t));
const kuroToken = () => { try { const b = fs.readFileSync(kuroFile()); return safeStorage.isEncryptionAvailable() ? safeStorage.decryptString(b) : b.toString(); } catch { return null; } };
function kuroSign(m) {
  const str = Object.keys(m).sort().filter((k) => k !== "sign" && m[k] != null).map((k) => `${k}=${m[k]}&`).join("") + KURO.key;
  const b = crypto.createHash("md5").update(str).digest("hex").split("");
  [[1, 13], [5, 17], [7, 23]].forEach(([i, j]) => { [b[i], b[j]] = [b[j], b[i]]; });
  return b.join("");
}
function kuroPwd(pw) {
  const p = Buffer.from(pw, "utf8").toString("base64").split("");
  for (const start of [0, 1]) for (let i = start; i < p.length; i += 4) { if (i + 2 < p.length) [p[i], p[i + 2]] = [p[i + 2], p[i]]; if (i + 6 >= p.length) break; }
  return p.join("");
}
async function kuroPost(url, data, sign = true) {
  if (sign) data.sign = kuroSign(data);
  const res = await net.fetch(url, { method: "POST", headers: { "Content-Type": "application/x-www-form-urlencoded" }, body: new URLSearchParams(data).toString(), signal: AbortSignal.timeout(20000) });
  return res.json();
}
const kuroErr = (r) => new Error(`Kuro : ${r.error_description || r.msg || r.message || r.codes || r.code}`);
// Geetest v4 captcha shown in a window when Kuro asks for it (code 41000)
const kuroCaptcha = () => new Promise((resolve) => {
  const w = new BrowserWindow({ width: 420, height: 560, parent: win, modal: true, title: "Vérification Kuro", autoHideMenuBar: true, icon: ICON, webPreferences: { contextIsolation: true, sandbox: true } });
  const html = `<!doctype html><meta name="referrer" content="no-referrer"><body style="background:#111;color:#ddd;font-family:sans-serif"><p>Vérification demandée par Kuro Games…</p><script src="https://static.geetest.com/v4/gt4.js"></script><script>initGeetest4({captchaId:"${KURO.captcha}",product:"bind",language:"fra"},(c)=>{c.onReady(()=>c.showCaptcha());c.onSuccess(()=>{document.title="OK:"+JSON.stringify(c.getValidate())});c.onClose(()=>{document.title="CANCEL"})})</script>`;
  let done = false;
  w.on("page-title-updated", (_e, t) => { if (t.startsWith("OK:") || t === "CANCEL") { done = true; w.close(); resolve(t === "CANCEL" ? null : JSON.parse(t.slice(3))); } });
  w.on("closed", () => { if (!done) resolve(null); });
  w.loadURL(`data:text/html;charset=utf-8,${encodeURIComponent(html)}`, { baseURLForDataURL: "https://localhost/" });
});
async function kuroCodeToProfile(code) {
  const device = kuroDevice();
  const tok = await kuroPost(`${KURO.sdk}/auth/getToken.lg`, { client_id: KURO.client, deviceNum: device, client_secret: KURO.key, code, productId: "A1725", projectId: "G153", redirect_uri: 1, grant_type: "authorization_code" });
  if (!tok.access_token) throw kuroErr(tok);
  const oa = await kuroPost(`${KURO.sdk}/user/oauth/code/generate.lg`, { client_id: KURO.client, deviceNum: device, client_secret: KURO.key, access_token: tok.access_token, productId: "A1725", projectId: "G153", redirect_uri: 1, scope: "launcher" }, false);
  if (!oa.oauthCode) throw kuroErr(oa);
  for (let k = 0; k < 3; k++) {
    const r = await (await net.fetch(`${KURO.launcher}/queryPlayerInfo`, { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ oauthCode: oa.oauthCode }), signal: AbortSignal.timeout(20000) })).json();
    if (r.code === 1005) continue;
    if (r.code !== 0) throw kuroErr(r);
    return Object.entries(r.data || {}).map(([region, v]) => { const p = typeof v === "string" ? JSON.parse(v) : v; return { uid: String(p.roleId), nickname: p.roleName, level: p.level, region }; });
  }
  throw new Error("Kuro : serveur occupé, réessayez");
}
function kuroLoginResult(r) {
  if (r.codes !== 0 && r.codes != null) throw kuroErr(r);
  const auto = r.autoToken || r.auto_token;
  if (auto) kuroSave(auto);
  return r.code;
}
ipcMain.handle("kuro-status", () => !!kuroToken());
ipcMain.handle("kuro-logout", () => { fs.rmSync(kuroFile(), { force: true }); return true; });
ipcMain.handle("kuro-login", async (_e, email, password) => {
  if (!email || !password) throw new Error("E-mail et mot de passe requis");
  const data = () => ({ __e__: 1, email, client_id: KURO.client, deviceNum: kuroDevice(), password: kuroPwd(password), platform: "PC", productId: "A1730", productKey: "5c063821193f41e09f1c4fdd7567dda3", projectId: "G153", redirect_uri: 1, response_type: "code", sdkVersion: "2.6.0h", channelId: "240" });
  let r = await kuroPost(`${KURO.sdk}/login/emailPwd.lg`, data());
  if (r.codes === 41000) {
    const v = await kuroCaptcha();
    if (!v) throw new Error("Vérification annulée");
    const d = data(); d.sign = kuroSign(d);
    Object.assign(d, { geetestCaptchaOutput: v.captcha_output, geetestGenTime: v.gen_time, geetestLotNumber: v.lot_number, geetestPassToken: v.pass_token });
    r = await kuroPost(`${KURO.sdk}/login/emailPwd.lg`, d, false);
  }
  return kuroCodeToProfile(kuroLoginResult(r));
});
ipcMain.handle("kuro-profile", async () => {
  const t = kuroToken();
  if (!t) throw new Error("Compte Kuro non lié");
  const r = await kuroPost(`${KURO.sdk}/login/auto.lg`, { token: t, client_id: KURO.client, deviceNum: kuroDevice(), sdkVersion: "2.6.0h", productId: "A1730", projectId: "G153", redirect_uri: 1, response_type: "code", channelId: "171" });
  if (r.codes !== 0 && r.codes != null) { fs.rmSync(kuroFile(), { force: true }); throw new Error("Session Kuro expirée : reconnectez-vous"); }
  return kuroCodeToProfile(kuroLoginResult(r));
});

// ---- Steam: official OpenID sign-in (SteamID only) + public profile; P5X UID/level are not exposed by Steam ----
const STEAM_RETURN = "https://gachadesk.local/steam-return";
const steamProfile = async (id) => {
  const res = await net.fetch(`https://steamcommunity.com/profiles/${id}/?xml=1`, { signal: AbortSignal.timeout(15000) });
  if (!res.ok) throw new Error(`Steam indisponible (${res.status})`);
  const xml = await res.text();
  const tag = (t, s = xml) => (s.match(new RegExp(`<${t}>(?:<!\\[CDATA\\[)?([\\s\\S]*?)(?:\\]\\]>)?</${t}>`)) || [])[1]?.trim() || null;
  if (!tag("steamID64") || tag("steamID64") !== id) throw new Error("Profil Steam illisible ou introuvable");
  if (tag("privacyState") !== "public") throw new Error("Profil Steam privé : rendez-le public (Paramètres de confidentialité Steam) pour lire le pseudo et le temps de jeu");
  const games = [...xml.matchAll(/<mostPlayedGame>([\s\S]*?)<\/mostPlayedGame>/g)].map((m) => m[1]);
  const p5x = games.find((g) => /Phantom X/i.test(tag("gameName", g) || ""));
  return { steamid: id, name: tag("steamID"), privacy: tag("privacyState"), p5xHours: p5x ? tag("hoursOnRecord", p5x) : null };
};
ipcMain.handle("steam-profile", (_e, id) => (/^\d{17}$/.test(String(id)) ? steamProfile(String(id)) : Promise.reject(new Error("SteamID invalide"))));
ipcMain.handle("steam-login", () => new Promise((resolve, reject) => {
  const q = new URLSearchParams({ "openid.ns": "http://specs.openid.net/auth/2.0", "openid.mode": "checkid_setup", "openid.return_to": STEAM_RETURN, "openid.realm": "https://gachadesk.local", "openid.identity": "http://specs.openid.net/auth/2.0/identifier_select", "openid.claimed_id": "http://specs.openid.net/auth/2.0/identifier_select" });
  const w = new BrowserWindow({ width: 520, height: 760, parent: win, modal: true, title: "Connexion Steam", autoHideMenuBar: true, icon: ICON, webPreferences: { partition: "steam-login", contextIsolation: true, sandbox: true } });
  let done = false;
  const onNav = async (e, url) => {
    if (!url.startsWith(STEAM_RETURN)) return;
    e.preventDefault(); done = true; w.close();
    try {
      const p = new URL(url).searchParams;
      // verify the assertion with Steam before trusting the SteamID
      const check = new URLSearchParams(p); check.set("openid.mode", "check_authentication");
      const ok = await (await net.fetch("https://steamcommunity.com/openid/login", { method: "POST", body: check.toString(), headers: { "Content-Type": "application/x-www-form-urlencoded" } })).text();
      const id = (p.get("openid.claimed_id") || "").match(/\/openid\/id\/(\d{17})$/)?.[1];
      if (!/is_valid:true/.test(ok) || !id) throw new Error("Réponse Steam non vérifiée");
      resolve(await steamProfile(id).catch((err) => ({ steamid: id, name: null, p5xHours: null, error: err.message })));
    } catch (err) { reject(err); }
  };
  w.webContents.on("will-redirect", onNav);
  w.webContents.on("will-navigate", onNav);
  w.on("closed", () => { if (!done) resolve(null); });
  w.loadURL(`https://steamcommunity.com/openid/login?${q}`);
}));

// ---- Auto-update from GitHub releases (electron-updater checks the sha512 of latest.yml before installing) ----
const sendUpd = (p) => win?.webContents.send("update-status", p);
const skipFile = () => path.join(app.getPath("userData"), "update-skip.json");
const skipped = () => { try { return JSON.parse(fs.readFileSync(skipFile(), "utf8")).version; } catch { return null; } };
let updState = { state: "idle", version: app.getVersion() };
function setUpd(p) { updState = { ...updState, ...p }; sendUpd(updState); }
function setupUpdates() {
  if (!app.isPackaged) return setUpd({ state: "dev" });
  autoUpdater.autoDownload = false;
  autoUpdater.autoInstallOnAppQuit = true;
  autoUpdater.on("checking-for-update", () => setUpd({ state: "checking" }));
  autoUpdater.on("update-not-available", () => setUpd({ state: "uptodate" }));
  autoUpdater.on("update-available", (i) => {
    if (!autoUpdater.allowDowngrade && i.version === skipped()) return setUpd({ state: "uptodate", note: `v${i.version} ignorée (retour arrière)` });
    setUpd({ state: "downloading", next: i.version, percent: 0 });
    autoUpdater.downloadUpdate().catch((e) => setUpd({ state: "error", error: e.message }));
  });
  autoUpdater.on("download-progress", (p) => setUpd({ percent: Math.round(p.percent) }));
  autoUpdater.on("update-downloaded", (i) => {
    setUpd({ state: "ready", next: i.version });
    if (Notification.isSupported()) new Notification({ title: "GachaDesk : mise à jour prête", body: `Version ${i.version} téléchargée et vérifiée. Elle s'installera au redémarrage.`, icon: ICON }).show();
  });
  autoUpdater.on("error", (e) => setUpd({ state: "error", error: e.message }));
  const check = () => autoUpdater.checkForUpdates().catch(() => {});
  check(); setInterval(check, 4 * 3600 * 1000);
}
ipcMain.handle("update-get", () => updState);
ipcMain.handle("update-check", () => { if (!app.isPackaged) return updState; autoUpdater.allowDowngrade = false; autoUpdater.checkForUpdates().catch((e) => setUpd({ state: "error", error: e.message })); return updState; });
ipcMain.handle("update-install", () => { quitting = true; autoUpdater.quitAndInstall(true, true); });
// rollback: installs the previous GitHub release (same sha512 check), then ignores the faulty version
ipcMain.handle("update-rollback", async () => {
  if (!app.isPackaged) throw new Error("Disponible dans l'application installée");
  const cfg = fs.readFileSync(path.join(process.resourcesPath, "app-update.yml"), "utf8");
  const owner = cfg.match(/owner:\s*(\S+)/)?.[1], repo = cfg.match(/repo:\s*(\S+)/)?.[1];
  const res = await net.fetch(`https://api.github.com/repos/${owner}/${repo}/releases?per_page=20`, { headers: { Accept: "application/vnd.github+json" }, signal: AbortSignal.timeout(15000) });
  if (!res.ok) throw new Error(`GitHub ${res.status}`);
  const cur = app.getVersion(), num = (v) => v.replace(/^v/, "").split(".").map(Number);
  const older = (a, b) => { const x = num(a), y = num(b); for (let k = 0; k < 3; k++) if (x[k] !== y[k]) return x[k] < y[k]; return false; };
  const prev = (await res.json()).filter((r) => !r.draft && !r.prerelease && older(r.tag_name, cur)).sort((a, b) => (older(a.tag_name, b.tag_name) ? 1 : -1))[0];
  if (!prev) throw new Error("Aucune version précédente publiée");
  fs.writeFileSync(skipFile(), JSON.stringify({ version: cur }));
  autoUpdater.allowDowngrade = true;
  autoUpdater.setFeedURL({ provider: "generic", url: `https://github.com/${owner}/${repo}/releases/download/${prev.tag_name}` });
  await autoUpdater.checkForUpdates();
  return prev.tag_name;
});

function createWindow() {
  win = new BrowserWindow({
    width: 1440, height: 900, minWidth: 1100, minHeight: 700,
    backgroundColor: "#07080c", title: "GachaDesk", autoHideMenuBar: true, show: !hidden, icon: ICON,
    webPreferences: { contextIsolation: true, sandbox: true, preload: path.join(__dirname, "preload.js") },
  });
  win.loadFile(path.join(__dirname, "web", "index.html"));
  win.webContents.setWindowOpenHandler(({ url }) => { shell.openExternal(url); return { action: "deny" }; });
  win.on("close", (e) => { if (!quitting) { e.preventDefault(); win.hide(); } });
}

function createTray() {
  tray = new Tray(nativeImage.createFromPath(path.join(__dirname, "assets", "tray.png")));
  tray.setToolTip("GachaDesk — rappels actifs");
  tray.setContextMenu(Menu.buildFromTemplate([
    { label: "Ouvrir GachaDesk", click: () => win.show() },
    { label: "Quitter", click: () => { quitting = true; app.quit(); } },
  ]));
  tray.on("click", () => win.show());
}

if (!app.requestSingleInstanceLock()) app.quit();
else {
  app.on("second-instance", () => { win?.show(); win?.focus(); });
  app.whenReady().then(() => {
    if (app.isPackaged && !require("fs").existsSync(path.join(app.getPath("userData"), ".autostart-set"))) {
      app.setLoginItemSettings({ openAtLogin: true, args: ["--hidden"] });
      fs.writeFileSync(path.join(app.getPath("userData"), ".autostart-set"), "1");
    }
    createWindow(); createTray(); setupUpdates(); pollGames(); setInterval(pollGames, 20000);
  });
  app.on("before-quit", () => { quitting = true; });
}
