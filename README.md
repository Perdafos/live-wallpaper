# Live Wallpaper

A small Windows tray app that plays a video or GIF as your desktop wallpaper —
behind your icons, like Wallpaper Engine, but free and open.

- **Platform:** Windows 10 / 11 only
- **Formats:** `.mp4`, `.webm`, `.ogg`, `.mov`, `.gif`
- **Footprint:** just Electron + a small PowerShell helper — no native modules
  to compile

## How it works

Windows doesn't officially support video wallpapers, so this app uses a
well-known (but undocumented) trick: Explorer secretly creates a window called
`WorkerW` behind your desktop icons whenever it's asked to. The app finds that
window and reparents its own borderless, click-through video window into it —
so your clip plays exactly where the wallpaper normally sits, and desktop
icons, drag-select, and right-click still work normally on top of it.

Because this relies on undocumented Explorer behavior rather than a public
API, it's the same approach real tools like Lively Wallpaper and Wallpaper
Engine use, but it **could stop working after a future Windows update**. If
that happens, the fix is usually just updating the `WorkerW`-finding logic in
`scripts/attach-wallpaper.ps1`.

## Setup

Requires [Node.js](https://nodejs.org) 18+.

```bash
npm install
npm start
```

The tray icon appears in the system tray, and the Settings window opens on
first run. Pick a video or GIF, then click **Apply to Desktop**.

## Building an installer

```bash
npm run dist            # NSIS installer + portable .exe (dist/win-unpacked etc. under release/)
npm run dist:portable   # portable .exe only
```

Output lands in `release/`. The installer adds a Start Menu shortcut; the app
runs from the tray after that.

## Using the app

- **Tray icon** → left-click opens Settings; right-click shows the menu
  (Reapply Wallpaper, Stop Wallpaper, Start with Windows, Quit).
- **Settings window:**
  - **Browse…** — choose a video or GIF file
  - **Loop playback** — restarts video when it ends (GIFs loop per their own
    embedded setting)
  - **Mute audio** / **Volume** — most people leave this muted, but you can
    unmute short ambient clips
  - **Start with Windows** — reapplies your wallpaper automatically at login
  - **Apply to Desktop** — starts (or restarts) the live wallpaper
  - **Stop Wallpaper** — removes it and reveals your normal desktop background
- The app must **keep running in the tray** for the wallpaper to keep
  playing — quitting the app removes it. Combine with **Start with Windows**
  so it comes back automatically after a reboot.
- Multiple monitors are supported — the chosen file is applied to every
  connected display independently.

## Troubleshooting

**Nothing appears after "Apply to Desktop":**
Right-click the tray icon → **Reapply Wallpaper**. Explorer occasionally
needs a moment (or a nudge) to hand back the `WorkerW` window, especially
right after Windows starts.

**The wallpaper disappeared after Explorer restarted or crashed:**
This clears the `WorkerW` handle. Use **Reapply Wallpaper** from the tray
menu to reattach.

**High CPU/GPU or battery drain on a laptop:**
Video wallpapers are inherently more demanding than a static image — this is
expected. Prefer shorter, simpler, or lower-resolution clips on battery
power, and use **Stop Wallpaper** when you don't need it.

**A file won't play:**
Only `.mp4`, `.webm`, `.ogg`, `.mov`, and `.gif` are supported (whatever
Chromium's built-in codecs can decode — heavily compressed `.mov` files in
unusual codecs may not play; re-export as `.mp4`/H.264 if so).

## Project structure

```
live-wallpaper/
├── package.json
├── scripts/
│   └── attach-wallpaper.ps1   # the WorkerW attach/reposition logic
├── assets/
│   └── tray-icon*.png
├── build/
│   └── icon.ico               # installer/exe icon
└── src/
    ├── main.js                # app lifecycle, tray, window + IPC management
    ├── config.js               # settings persisted to userData/config.json
    ├── preload.js / renderer.js / wallpaper.html      # the wallpaper surface
    └── settings-preload.js / settings-renderer.js / settings.html  # UI
```

## Limitations

- Windows only — macOS/Linux would each need an entirely different desktop
  integration technique.
- Relies on an undocumented Explorer behavior (see "How it works" above).
- No sandboxed video transcoding — playback depends on Chromium's built-in
  codec support.
