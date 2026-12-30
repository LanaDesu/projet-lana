const { contextBridge, ipcRenderer } = require("electron");

contextBridge.exposeInMainWorld("gachadesk", {
  fetchText: (url, json) => ipcRenderer.invoke("fetch-text", url, json),
  setIcon: (id) => ipcRenderer.send("set-icon", id),
  findHistoryUrl: (game) => ipcRenderer.invoke("find-history-url", game),
  setAutostart: (on) => ipcRenderer.invoke("set-autostart", on),
  getAutostart: () => ipcRenderer.invoke("get-autostart"),
  hoyolab: {
    login: () => ipcRenderer.invoke("hoyolab-login"),
    logout: () => ipcRenderer.invoke("hoyolab-logout"),
    status: () => ipcRenderer.invoke("hoyolab-status"),
    roles: () => ipcRenderer.invoke("hoyolab-roles"),
    characters: (game, uid, server) => ipcRenderer.invoke("hoyolab-characters", game, uid, server),
  },
  kuro: {
    status: () => ipcRenderer.invoke("kuro-status"),
    login: (email, password) => ipcRenderer.invoke("kuro-login", email, password),
    profile: () => ipcRenderer.invoke("kuro-profile"),
    logout: () => ipcRenderer.invoke("kuro-logout"),
  },
  steam: {
    login: () => ipcRenderer.invoke("steam-login"),
    profile: (id) => ipcRenderer.invoke("steam-profile", id),
  },
  updates: {
    get: () => ipcRenderer.invoke("update-get"),
    check: () => ipcRenderer.invoke("update-check"),
    install: () => ipcRenderer.invoke("update-install"),
    rollback: () => ipcRenderer.invoke("update-rollback"),
    onStatus: (cb) => { const h = (_e, p) => cb(p); ipcRenderer.on("update-status", h); return () => ipcRenderer.removeListener("update-status", h); },
  },
  onGameClosed: (cb) => { const h = (_e, id) => cb(id); ipcRenderer.on("game-closed", h); return () => ipcRenderer.removeListener("game-closed", h); },
});
