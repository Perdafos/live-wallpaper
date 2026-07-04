const { contextBridge, ipcRenderer } = require("electron");

contextBridge.exposeInMainWorld("wallpaperAPI", {
  onLoadMedia: (callback) => {
    ipcRenderer.on("load-media", (_event, data) => callback(data));
  },
  onPauseMedia: (callback) => {
    ipcRenderer.on("pause-media", () => callback());
  },
  onResumeMedia: (callback) => {
    ipcRenderer.on("resume-media", () => callback());
  },
});
