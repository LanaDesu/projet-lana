const { contextBridge, ipcRenderer } = require("electron");

contextBridge.exposeInMainWorld("gachadesk", {
  fetchText: (url) => ipcRenderer.invoke("fetch-text", url),
  setIcon: (id) => ipcRenderer.send("set-icon", id),
});
