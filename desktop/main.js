const { app, BrowserWindow, Tray, Menu, nativeImage, shell, ipcMain, net, session } = require("electron");
const path = require("path");
const fs = require("fs");
const os = require("os");
const { execFile } = require("child_process");

let win, tray, quitting = false;
const hidden = process.argv.includes("--hidden");
const ICON = path.join(__dirname, "assets", "icon.png");
app.setAppUserModelId("app.gachadesk.desktop");

// Main-process fetch (no CORS) restricted to official gacha APIs and public data sources.
const ALLOWED = [/\.hoyoverse\.com$/, /\.mihoyo\.com$/, /^raw\.githubusercontent\.com$/, /^paimon\.moe$/, /^lufel\.net$/, /^p5x\.iant\.kr$/, /^enka\.network$/];
ipcMain.handle("fetch-text", async (_e, url) => {
  const u = new URL(url);
  if (u.protocol !== "https:" || !ALLOWED.some((r) => r.test(u.hostname))) throw new Error("Domaine non autorisé");
  const res = await net.fetch(url, { signal: AbortSignal.timeout(15000) });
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

ipcMain.handle("find-history-url", async (_e, game) => {
  if (process.platform !== "win32") throw new Error("Recherche automatique disponible uniquement sous Windows");
  if (game === "genshin") return hoyoLink(["miHoYo/Genshin Impact/output_log.txt", "miHoYo/Genshin Impact/Player.log", "miHoYo/原神/output_log.txt"],
    /([A-Za-z]:\/[^\n\r]*?(?:GenshinImpact_Data|YuanShen_Data))/g, "hk4e_");
  if (game === "hsr") return hoyoLink(["Cognosphere/Star Rail/Player.log", "miHoYo/崩坏：星穹铁道/Player.log"],
    /Loading player data from ([^\n\r]+?)\/data\.unity3d/g, "hkrpg_");
  if (game === "p5x") return p5xLink();
  return null;
});

// ---- Game process watcher: notify the UI when a game is closed (triggers a sync) ----
const PROCS = { genshin: /^(GenshinImpact|YuanShen)\.exe$/i, hsr: /^StarRail\.exe$/i, p5x: /^(P5X|p5x_\w+)\.exe$/i };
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
  if (!["genshin", "hsr", "p5x"].includes(id) || !win) return;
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
  const GAME = { 2: "genshin", 6: "hsr" };
  return (j.data?.list || []).filter((x) => GAME[x.game_id]).map((x) => ({ game: GAME[x.game_id], uid: String(x.game_role_id), nickname: x.nickname, level: x.level, region: x.region_name }));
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
    createWindow(); createTray(); pollGames(); setInterval(pollGames, 20000);
  });
  app.on("before-quit", () => { quitting = true; });
}
