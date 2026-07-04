const {
  app,
  BrowserWindow,
  Tray,
  Menu,
  ipcMain,
  dialog,
  powerMonitor,
  Notification,
} = require("electron");
let screen;
const path = require("path");
const fs = require("fs");
const url = require("url");
const { execFile } = require("child_process");
const { loadConfig, saveConfig } = require("./config");

// --- Single instance lock: re-opening the app just focuses Settings. ---
const gotLock = app.requestSingleInstanceLock();
if (!gotLock) {
  app.quit();
}

let config = loadConfig();
let tray = null;
let settingsWindow = null;
/** @type {BrowserWindow[]} */
let wallpaperWindows = [];
let displayChangeTimer = null;
let resumeTimer = null;
let monitorProcess = null;
let isPaused = false;

const VIDEO_EXTENSIONS = new Set([".mp4", ".webm", ".ogg", ".mov"]);

function isGifFile(filePath) {
  return path.extname(filePath).toLowerCase() === ".gif";
}

function isSupportedFile(filePath) {
  const ext = path.extname(filePath).toLowerCase();
  return ext === ".gif" || VIDEO_EXTENSIONS.has(ext);
}

function getScriptPath() {
  if (app.isPackaged) {
    // process.resourcesPath selalu menunjuk ke folder `resources/` yang benar,
    // baik saat berjalan sebagai installer, portable, maupun ZIP.
    return path.join(process.resourcesPath, "app.asar.unpacked", "scripts", "attach-wallpaper.ps1");
  }
  return path.join(__dirname, "..", "scripts", "attach-wallpaper.ps1");
}

function getAssetPath(name) {
  return path.join(__dirname, "..", "assets", name);
}

function notifyError(message) {
  console.error("[live-wallpaper]", message);
  if (Notification.isSupported()) {
    new Notification({ title: "Live Wallpaper", body: message }).show();
  }
}

// --- The WorkerW technique -------------------------------------------------

function attachToDesktop(win) {
  return new Promise((resolve, reject) => {
    let hwnd;
    try {
      const buf = win.getNativeWindowHandle();
      hwnd = buf.length >= 8 ? buf.readBigUInt64LE(0).toString() : buf.readUInt32LE(0).toString();
    } catch (err) {
      reject(err);
      return;
    }

    execFile(
      "powershell.exe",
      [
        "-NoProfile",
        "-NonInteractive",
        "-ExecutionPolicy",
        "Bypass",
        "-File",
        getScriptPath(),
        "-Hwnd",
        hwnd,
      ],
      { windowsHide: true, timeout: 10000 },
      (error, stdout, stderr) => {
        const out = (stdout || "").toString().trim();
        if (error) {
          reject(new Error(stderr?.toString().trim() || error.message));
          return;
        }
        if (out.startsWith("OK")) {
          resolve();
        } else {
          reject(new Error(out || "Unknown error attaching window to the desktop."));
        }
      }
    );
  });
}

// --- Wallpaper windows -------------------------------------------------

function destroyWallpaperWindows() {
  for (const win of wallpaperWindows) {
    if (!win.isDestroyed()) win.destroy();
  }
  wallpaperWindows = [];
  isPaused = false;
}

async function createWallpaperWindow(display, mediaUrl, isGif) {
  const { x, y, width, height } = display.bounds;

  const win = new BrowserWindow({
    x,
    y,
    width,
    height,
    frame: false,
    resizable: false,
    movable: false,
    minimizable: false,
    maximizable: false,
    closable: false,
    focusable: false,
    skipTaskbar: true,
    hasShadow: false,
    show: false,
    backgroundColor: "#000000",
    webPreferences: {
      preload: path.join(__dirname, "preload.js"),
      contextIsolation: true,
      nodeIntegration: false,
      backgroundThrottling: false,
    },
  });

  win.setMenuBarVisibility(false);
  win.setIgnoreMouseEvents(true, { forward: true });

  await win.loadFile(path.join(__dirname, "wallpaper.html"));

  win.webContents.send("load-media", {
    url: mediaUrl,
    isGif,
    loop: config.loop,
    muted: config.muted,
    volume: config.volume,
  });

  win.showInactive();
  await attachToDesktop(win);
  return win;
}

async function createWallpaperWindows(filePath) {
  destroyWallpaperWindows();

  const displays = screen.getAllDisplays();
  const mediaUrl = url.pathToFileURL(filePath).href;
  const isGif = isGifFile(filePath);

  const errors = [];
  for (const display of displays) {
    try {
      const win = await createWallpaperWindow(display, mediaUrl, isGif);
      wallpaperWindows.push(win);
    } catch (err) {
      errors.push(err.message);
    }
  }
  return errors;
}

// --- Settings persistence + actions shared by tray & settings window ----

function applyAutostart(enabled) {
  app.setLoginItemSettings({
    openAtLogin: enabled,
    path: process.execPath,
    args: app.isPackaged ? [] : [path.join(__dirname, "..")],
  });
}

async function applySettings(newSettings) {
  const { filePath, loop, muted, volume, autostart } = newSettings;

  if (!filePath) throw new Error("Choose a video or GIF first.");
  if (!fs.existsSync(filePath)) throw new Error("That file no longer exists.");
  if (!isSupportedFile(filePath)) {
    throw new Error("Unsupported file type. Use .mp4, .webm, .ogg, .mov, or .gif.");
  }

  config = {
    ...config,
    filePath,
    loop: !!loop,
    muted: !!muted,
    volume: typeof volume === "number" ? volume : config.volume,
    autostart: !!autostart,
    active: true,
  };
  saveConfig(config);
  applyAutostart(config.autostart);

  const errors = await createWallpaperWindows(filePath);
  updateTrayMenu();

  if (wallpaperWindows.length === 0) {
    return { success: false, error: errors[0] || "Could not attach to the desktop." };
  }

  startWindowMonitor();

  if (errors.length > 0) {
    return { success: true, warning: `Applied, but ${errors.length} display(s) failed: ${errors[0]}` };
  }
  return { success: true };
}

function stopWallpaper() {
  stopWindowMonitor();
  destroyWallpaperWindows();
  config = { ...config, active: false };
  saveConfig(config);
  updateTrayMenu();
}

async function reapplyWallpaper() {
  if (!config.filePath) throw new Error("No wallpaper configured yet.");
  return applySettings(config);
}

function pauseWallpaper() {
  if (isPaused) return;
  isPaused = true;
  for (const win of wallpaperWindows) {
    if (!win.isDestroyed()) {
      win.webContents.send("pause-media");
    }
  }
}

function resumeWallpaper() {
  if (!isPaused) return;
  isPaused = false;
  for (const win of wallpaperWindows) {
    if (!win.isDestroyed()) {
      win.webContents.send("resume-media");
    }
  }
}

function startWindowMonitor() {
  if (monitorProcess) return;

  const scriptPath = app.isPackaged
    ? path.join(process.resourcesPath, "app.asar.unpacked", "scripts", "monitor-windows.ps1")
    : path.join(__dirname, "..", "scripts", "monitor-windows.ps1");

  monitorProcess = execFile(
    "powershell.exe",
    [
      "-NoProfile",
      "-NonInteractive",
      "-ExecutionPolicy",
      "Bypass",
      "-File",
      scriptPath,
      "-PollIntervalMs",
      "1500",
    ],
    { windowsHide: true }
  );

  monitorProcess.stdout.on("data", (data) => {
    const msg = data.toString().trim();
    if (msg.includes("REATTACH")) {
      // Win+D was pressed; re-attach live wallpaper windows
      if (config.active && config.filePath) {
        reapplyWallpaper().catch((err) => notifyError(err.message));
      }
    } else if (msg.includes("PAUSE")) {
      pauseWallpaper();
    } else if (msg.includes("RESUME")) {
      resumeWallpaper();
    }
  });

  monitorProcess.on("close", () => {
    monitorProcess = null;
    if (config.active) {
      setTimeout(startWindowMonitor, 5000);
    }
  });
}

function stopWindowMonitor() {
  if (monitorProcess) {
    monitorProcess.kill();
    monitorProcess = null;
  }
}

// --- UI: tray + settings window -----------------------------------------

function openSettingsWindow() {
  if (settingsWindow && !settingsWindow.isDestroyed()) {
    settingsWindow.show();
    settingsWindow.focus();
    return;
  }

  settingsWindow = new BrowserWindow({
    width: 460,
    height: 720,
    resizable: false,
    title: "Live Wallpaper",
    backgroundColor: "#121317",
    icon: getAssetPath("tray-icon@2x.png"),
    webPreferences: {
      preload: path.join(__dirname, "settings-preload.js"),
      contextIsolation: true,
      nodeIntegration: false,
    },
  });

  settingsWindow.setMenuBarVisibility(false);
  settingsWindow.loadFile(path.join(__dirname, "settings.html"));
  settingsWindow.on("closed", () => {
    settingsWindow = null;
  });
}

function updateTrayMenu() {
  if (!tray) return;

  const hasWallpaper = !!config.filePath;
  const template = [
    { label: "Open Settings…", click: () => openSettingsWindow() },
    { type: "separator" },
    {
      label: config.active ? "● Wallpaper running" : "○ Wallpaper stopped",
      enabled: false,
    },
    {
      label: "Reapply Wallpaper",
      enabled: hasWallpaper,
      click: () => reapplyWallpaper().catch((err) => notifyError(err.message)),
    },
    {
      label: "Stop Wallpaper",
      enabled: config.active,
      click: () => stopWallpaper(),
    },
    { type: "separator" },
    {
      label: "Start with Windows",
      type: "checkbox",
      checked: config.autostart,
      click: (item) => {
        config.autostart = item.checked;
        saveConfig(config);
        applyAutostart(config.autostart);
      },
    },
    { type: "separator" },
    { label: "Quit", click: () => app.quit() },
  ];

  tray.setContextMenu(Menu.buildFromTemplate(template));
  tray.setToolTip(
    config.active && config.filePath
      ? `Live Wallpaper — ${path.basename(config.filePath)}`
      : "Live Wallpaper — stopped"
  );
}

function createTray() {
  tray = new Tray(getAssetPath("tray-icon.png"));
  tray.on("click", () => openSettingsWindow());
  updateTrayMenu();
}

// --- IPC ------------------------------------------------------------------

ipcMain.handle("get-config", () => ({
  ...config,
  mediaUrl: config.filePath ? url.pathToFileURL(config.filePath).href : null,
}));

ipcMain.handle("select-file", async () => {
  const result = await dialog.showOpenDialog(settingsWindow, {
    title: "Choose a video or GIF",
    properties: ["openFile"],
    filters: [
      { name: "Videos & GIFs", extensions: ["mp4", "webm", "ogg", "mov", "gif"] },
      { name: "All Files", extensions: ["*"] },
    ],
  });
  if (result.canceled || result.filePaths.length === 0) return null;

  const filePath = result.filePaths[0];
  return { filePath, mediaUrl: url.pathToFileURL(filePath).href, isGif: isGifFile(filePath) };
});

ipcMain.handle("apply-settings", async (_event, settings) => {
  try {
    return await applySettings(settings);
  } catch (err) {
    return { success: false, error: err.message };
  }
});

ipcMain.handle("stop-wallpaper", () => {
  stopWallpaper();
  return { success: true };
});

// --- App lifecycle ----------------------------------------------------

app.on("second-instance", () => {
  openSettingsWindow();
});

app.whenReady().then(async () => {
  screen = require("electron").screen;

  // Register display event listeners now that the screen module is ready:
  screen.on("display-added", scheduleReapplyOnDisplayChange);
  screen.on("display-removed", scheduleReapplyOnDisplayChange);
  screen.on("display-metrics-changed", scheduleReapplyOnDisplayChange);

  createTray();

  // Don't pop the Settings window every time Windows boots — only show it
  // on first run (nothing configured yet) or when the user opens the app
  // directly rather than via the "Start with Windows" login item.
  const openedAtLogin = app.getLoginItemSettings().wasOpenedAtLogin;
  if (!config.filePath || !openedAtLogin) {
    openSettingsWindow();
  }

  if (config.active && config.filePath && fs.existsSync(config.filePath)) {
    try {
      await createWallpaperWindows(config.filePath);
      startWindowMonitor();
    } catch (err) {
      notifyError(err.message);
    }
    updateTrayMenu();
  }
});

app.on("window-all-closed", (event) => {
  // The app lives in the tray; closing the Settings window should not quit it.
  event.preventDefault();
});

app.on("before-quit", () => {
  stopWindowMonitor();
  destroyWallpaperWindows();
});

powerMonitor.on("resume", () => {
  if (resumeTimer) clearTimeout(resumeTimer);
  resumeTimer = setTimeout(() => {
    if (config.active) reapplyWallpaper().catch((err) => notifyError(err.message));
  }, 3000);
});

function scheduleReapplyOnDisplayChange() {
  if (!config.active) return;
  if (displayChangeTimer) clearTimeout(displayChangeTimer);
  displayChangeTimer = setTimeout(() => {
    reapplyWallpaper().catch((err) => notifyError(err.message));
  }, 1500);
}
