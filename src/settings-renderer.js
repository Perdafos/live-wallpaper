const state = {
  filePath: null,
  mediaUrl: null,
  isGif: false,
  loop: true,
  muted: true,
  volume: 0.5,
  autostart: false,
  active: false,
};

const els = {
  fileLabel: document.getElementById("fileLabel"),
  browseBtn: document.getElementById("browseBtn"),
  loopToggle: document.getElementById("loopToggle"),
  muteToggle: document.getElementById("muteToggle"),
  volumeSlider: document.getElementById("volumeSlider"),
  autostartToggle: document.getElementById("autostartToggle"),
  applyBtn: document.getElementById("applyBtn"),
  stopBtn: document.getElementById("stopBtn"),
  status: document.getElementById("status"),
  previewVideo: document.getElementById("previewVideo"),
  previewGif: document.getElementById("previewGif"),
  previewEmpty: document.getElementById("previewEmpty"),
};

function basename(filePath) {
  return filePath.split(/[\\/]/).pop();
}

function isGifPath(filePath) {
  return filePath.toLowerCase().endsWith(".gif");
}

function setStatus(message, kind) {
  els.status.textContent = message;
  els.status.className = message ? `visible ${kind || ""}` : "";
}

function renderPreview() {
  if (!state.mediaUrl) {
    els.previewEmpty.style.display = "flex";
    els.previewVideo.style.display = "none";
    els.previewGif.style.display = "none";
    return;
  }

  els.previewEmpty.style.display = "none";

  if (state.isGif) {
    els.previewVideo.style.display = "none";
    els.previewVideo.removeAttribute("src");
    els.previewGif.src = state.mediaUrl;
    els.previewGif.style.display = "block";
  } else {
    els.previewGif.style.display = "none";
    els.previewGif.removeAttribute("src");
    els.previewVideo.src = state.mediaUrl;
    els.previewVideo.style.display = "block";
    els.previewVideo.play().catch(() => {});
  }
}

function renderForm() {
  els.fileLabel.textContent = state.filePath ? basename(state.filePath) : "None selected";
  els.loopToggle.checked = state.loop;
  els.muteToggle.checked = state.muted;
  els.volumeSlider.value = state.volume;
  els.volumeSlider.disabled = state.muted;
  els.autostartToggle.checked = state.autostart;
  els.applyBtn.disabled = !state.filePath;
  els.stopBtn.disabled = !state.active;
}

async function init() {
  const config = await window.settingsAPI.getConfig();
  Object.assign(state, {
    filePath: config.filePath,
    mediaUrl: config.mediaUrl,
    isGif: config.filePath ? isGifPath(config.filePath) : false,
    loop: config.loop,
    muted: config.muted,
    volume: config.volume,
    autostart: config.autostart,
    active: config.active,
  });
  renderForm();
  renderPreview();
}

els.browseBtn.addEventListener("click", async () => {
  const result = await window.settingsAPI.selectFile();
  if (!result) return;
  state.filePath = result.filePath;
  state.mediaUrl = result.mediaUrl;
  state.isGif = result.isGif;
  setStatus("", null);
  renderForm();
  renderPreview();
});

els.loopToggle.addEventListener("change", () => {
  state.loop = els.loopToggle.checked;
});

els.muteToggle.addEventListener("change", () => {
  state.muted = els.muteToggle.checked;
  renderForm();
});

els.volumeSlider.addEventListener("input", () => {
  state.volume = parseFloat(els.volumeSlider.value);
});

els.autostartToggle.addEventListener("change", () => {
  state.autostart = els.autostartToggle.checked;
});

els.applyBtn.addEventListener("click", async () => {
  els.applyBtn.disabled = true;
  setStatus("Applying…", null);

  const result = await window.settingsAPI.applySettings({
    filePath: state.filePath,
    loop: state.loop,
    muted: state.muted,
    volume: state.volume,
    autostart: state.autostart,
  });

  if (result.success) {
    state.active = true;
    setStatus(result.warning || "Applied to your desktop.", result.warning ? "err" : "ok");
  } else {
    setStatus(result.error || "Something went wrong.", "err");
  }
  renderForm();
});

els.stopBtn.addEventListener("click", async () => {
  els.stopBtn.disabled = true;
  await window.settingsAPI.stopWallpaper();
  state.active = false;
  setStatus("Wallpaper stopped.", null);
  renderForm();
});

init();
