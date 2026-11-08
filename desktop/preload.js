const { contextBridge, ipcRenderer } = require("electron");

contextBridge.exposeInMainWorld("gachadesk", {
  fetchText: (url) => ipcRenderer.invoke("fetch-text", url),
  setIcon: (id) => ipcRenderer.send("set-icon", id),
  findHistoryUrl: (game) => ipcRenderer.invoke("find-history-url", game),
  onGameClosed: (cb) => { const h = (_e, id) => cb(id); ipcRenderer.on("game-closed", h); return () => ipcRenderer.removeListener("game-closed", h); },
});
