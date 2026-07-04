const fs = require("fs");
const path = require("path");
const { app } = require("electron");

const DEFAULTS = {
  filePath: null, // absolute path to the chosen video/gif
  loop: true,
  muted: true,
  volume: 0.5,
  autostart: false,
  active: false, // whether the wallpaper should be (re)applied on launch
};

function getConfigPath() {
  return path.join(app.getPath("userData"), "config.json");
}

function loadConfig() {
  try {
    const raw = fs.readFileSync(getConfigPath(), "utf-8");
    return { ...DEFAULTS, ...JSON.parse(raw) };
  } catch {
    return { ...DEFAULTS };
  }
}

function saveConfig(config) {
  fs.writeFileSync(getConfigPath(), JSON.stringify(config, null, 2), "utf-8");
}

module.exports = { loadConfig, saveConfig, DEFAULTS };
