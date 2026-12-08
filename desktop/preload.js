const { contextBridge, ipcRenderer } = require("electron");

contextBridge.exposeInMainWorld("gachadesk", {
  fetchText: (url) => ipcRenderer.invoke("fetch-text", url),
  setIcon: (id) => ipcRenderer.send("set-icon", id),
  findHistoryUrl: (game) => ipcRenderer.invoke("find-history-url", game),
  setAutostart: (on) => ipcRenderer.invoke("set-autostart", on),
  getAutostart: () => ipcRenderer.invoke("get-autostart"),
  hoyolab: {
    login: () => ipcRenderer.invoke("hoyolab-login"),
    logout: () => ipcRenderer.invoke("hoyolab-logout"),
    status: () => ipcRenderer.invoke("hoyolab-status"),
    roles: () => ipcRenderer.invoke("hoyolab-roles"),
  },
  steam: {
    login: () => ipcRenderer.invoke("steam-login"),
    profile: (id) => ipcRenderer.invoke("steam-profile", id),
  },
  onGameClosed: (cb) => { const h = (_e, id) => cb(id); ipcRenderer.on("game-closed", h); return () => ipcRenderer.removeListener("game-closed", h); },
});
