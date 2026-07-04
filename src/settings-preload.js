const { contextBridge, ipcRenderer } = require("electron");

contextBridge.exposeInMainWorld("settingsAPI", {
  getConfig: () => ipcRenderer.invoke("get-config"),
  selectFile: () => ipcRenderer.invoke("select-file"),
  applySettings: (settings) => ipcRenderer.invoke("apply-settings", settings),
  stopWallpaper: () => ipcRenderer.invoke("stop-wallpaper"),
});
