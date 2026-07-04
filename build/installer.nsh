; Custom NSIS script untuk Live Wallpaper installer
; Menambahkan pesan informasi tentang Smart App Control

!macro preInit
  ; Tidak ada pre-init khusus
!macroend

!macro customHeader
  !system "echo '' > /dev/null"
!macroend

!macro customInit
  ; Tampilkan info jika Windows mendeteksi app ini
!macroend

!macro customInstall
  ; Unblock semua file yang diinstall dari Mark of the Web (MOTW)
  ; Ini membantu mengurangi warning SmartScreen setelah instalasi
  nsExec::ExecToLog 'powershell.exe -NoProfile -NonInteractive -ExecutionPolicy Bypass -Command "Get-ChildItem \"$INSTDIR\" -Recurse | Unblock-File"'
!macroend

!macro customUnInstall
!macroend
