const { app, BrowserWindow, Tray, Menu, nativeImage, shell } = require("electron");
const path = require("path");

let win, tray, quitting = false;
app.setAppUserModelId("app.gachadesk.desktop");

function createWindow() {
  win = new BrowserWindow({
    width: 1440, height: 900, minWidth: 1100, minHeight: 700,
    backgroundColor: "#07080c", title: "GachaDesk", autoHideMenuBar: true,
    webPreferences: { contextIsolation: true, sandbox: true },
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
