const { app, BrowserWindow, Tray, Menu, nativeImage, shell, ipcMain, net } = require("electron");
const path = require("path");

let win, tray, quitting = false;
app.setAppUserModelId("app.gachadesk.desktop");

// Main-process fetch (no CORS) restricted to the official gacha history API and public data sources.
const ALLOWED = [/\.hoyoverse\.com$/, /\.mihoyo\.com$/, /^raw\.githubusercontent\.com$/, /^paimon\.moe$/, /^lufel\.net$/];
ipcMain.handle("fetch-text", async (_e, url) => {
  const u = new URL(url);
  if (u.protocol !== "https:" || !ALLOWED.some((r) => r.test(u.hostname))) throw new Error("Domaine non autorisé");
  const res = await net.fetch(url, { signal: AbortSignal.timeout(15000) });
  if (!res.ok) throw new Error(`HTTP ${res.status}`);
  return res.text();
});

// taskbar/window icon follows the open game (official icons bundled in web/official)
ipcMain.on("set-icon", (_e, id) => {
  if (!["genshin", "hsr", "p5x"].includes(id) || !win) return;
  const img = nativeImage.createFromPath(path.join(__dirname, "web", "official", `${id}-icon.png`));
  if (img.isEmpty()) return;
  win.setIcon(img);
  tray?.setImage(img.resize({ width: 16, height: 16 }));
});

function createWindow() {
  win = new BrowserWindow({
    width: 1440, height: 900, minWidth: 1100, minHeight: 700,
    backgroundColor: "#07080c", title: "GachaDesk", autoHideMenuBar: true,
    webPreferences: { contextIsolation: true, sandbox: true, preload: path.join(__dirname, "preload.js") },
  });
  win.loadFile(path.join(__dirname, "web", "index.html"));
  win.webContents.setWindowOpenHandler(({ url }) => { shell.openExternal(url); return { action: "deny" }; });
  win.on("close", (e) => { if (!quitting) { e.preventDefault(); win.hide(); } });
}

function createTray() {
  tray = new Tray(nativeImage.createEmpty());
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
  app.whenReady().then(() => { createWindow(); createTray(); });
  app.on("before-quit", () => { quitting = true; });
}
