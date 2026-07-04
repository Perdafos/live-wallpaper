# Live Wallpaper — Panduan Instalasi

Mainkan video atau GIF sebagai wallpaper desktop Windows yang hidup dan bergerak.

---

## ⬇️ Download

Pilih salah satu dari [halaman Releases](https://github.com/YOUR_GITHUB_USERNAME/live-wallpaper/releases/latest):

| File | Keterangan |
|---|---|
| `Live Wallpaper Setup x.x.x.exe` | **Installer** — instal seperti biasa, ada shortcut di desktop & Start Menu |
| `Live Wallpaper x.x.x.exe` | **Portable** — langsung jalankan, tidak perlu instalasi |
| `Live Wallpaper-win32-x64.zip` | **ZIP** — extract lalu jalankan `.exe` di dalamnya |

---

## ⚠️ Windows Smart App Control / SmartScreen Warning

Karena app ini **belum memiliki code signing certificate berbayar**, Windows mungkin akan memblokir atau menampilkan peringatan. Ini **normal** dan aman untuk diabaikan.

### Cara Mengatasi (pilih salah satu):

---

### Metode 1 — Klik kanan → Unblock (Paling Mudah)

Sebelum menjalankan file `.exe`:

1. **Klik kanan** pada file `.exe`
2. Pilih **Properties**
3. Di bagian bawah tab **General**, centang ✅ **"Unblock"**
4. Klik **OK**
5. Jalankan file seperti biasa

![Unblock via Properties](https://i.imgur.com/example.png)

---

### Metode 2 — Gunakan file ZIP

File `.zip` lebih jarang diblokir. Langkah:

1. Download file `Live Wallpaper-win32-x64.zip`
2. **Extract** ke folder manapun
3. Jalankan `Live Wallpaper.exe` di dalamnya
4. Jika masih muncul warning SmartScreen → klik **"More info"** → **"Run anyway"**

---

### Metode 3 — Bypass SmartScreen via Dialog

Jika muncul dialog **"Windows protected your PC"**:

1. Klik **"More info"** (teks kecil di bawah pesan)
2. Tombol **"Run anyway"** akan muncul
3. Klik **"Run anyway"**

> **Catatan:** Jika yang muncul adalah dialog **Smart App Control** (bukan SmartScreen), Windows tidak menampilkan tombol "Run anyway". Gunakan **Metode 1** (Unblock via Properties) terlebih dahulu.

---

### Metode 4 — PowerShell Unblock (untuk pengguna advanced)

Buka PowerShell dan jalankan:

```powershell
# Unblock file installer
Unblock-File -Path "C:\path\ke\Live Wallpaper Setup 1.0.0.exe"

# Atau unblock semua file di satu folder sekaligus
Get-ChildItem "C:\path\ke\folder" -Recurse | Unblock-File
```

---

## 🛡️ Apakah App Ini Aman?

Ya. Source code app ini **100% open source** dan bisa dilihat di repository ini. Kamu bisa:
- Review seluruh kode sebelum menjalankan
- Build sendiri dari source dengan `npm install && npm run dist`

Pemblokiran oleh Smart App Control semata-mata karena **app belum punya digital signature berbayar**, bukan karena app berbahaya.

---

## 🔧 Persyaratan Sistem

- **OS:** Windows 10 atau Windows 11 (64-bit)
- **RAM:** Minimal 4 GB
- **Storage:** ~200 MB
- **Format yang didukung:** MP4, WebM, OGG, MOV, GIF

---

## 🚀 Cara Pakai

1. Jalankan app → ikon muncul di **System Tray** (pojok kanan bawah)
2. Klik ikon → **Open Settings**
3. Pilih file video atau GIF
4. Klik **Apply**
5. Wallpaper langsung berubah! 🎉

---

## 🐛 Laporan Bug

Buka [Issues](https://github.com/YOUR_GITHUB_USERNAME/live-wallpaper/issues) di GitHub.
