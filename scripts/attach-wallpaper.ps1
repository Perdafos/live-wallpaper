<#
  attach-wallpaper.ps1

  Reparents a window (given its handle) so it sits behind the desktop icons,
  in the same place the real Windows wallpaper would be drawn.

  This relies on an undocumented but very long-standing Windows behavior:
  sending message 0x052C to the "Progman" window causes Explorer to spawn a
  "WorkerW" window behind the desktop icon layer. We find that WorkerW and
  make it the parent of our own window. This is the same technique used by
  most open-source "live wallpaper" tools. Microsoft has never documented or
  guaranteed it, so a future Windows update could change this behavior.

  Usage:
    powershell.exe -NoProfile -ExecutionPolicy Bypass -File attach-wallpaper.ps1 -Hwnd <decimal HWND>

  Prints "OK <workerw handle>" on success, or "ERROR <message>" on failure.
#>

param(
    [Parameter(Mandatory = $true)]
    [long]$Hwnd
)

$ErrorActionPreference = "Stop"

Add-Type @"
using System;
using System.Runtime.InteropServices;

public struct RECT
{
    public int Left;
    public int Top;
    public int Right;
    public int Bottom;
}

public class LiveWallpaperNative
{
    [DllImport("user32.dll", SetLastError = true)]
    public static extern IntPtr FindWindow(string lpClassName, string lpWindowName);

    [DllImport("user32.dll", SetLastError = true)]
    public static extern bool GetWindowRect(IntPtr hWnd, out RECT lpRect);

    [DllImport("user32.dll", SetLastError = true)]
    public static extern bool MoveWindow(IntPtr hWnd, int X, int Y, int nWidth, int nHeight, bool bRepaint);

    [DllImport("user32.dll", SetLastError = true)]
    public static extern IntPtr SendMessageTimeout(
        IntPtr hWnd, uint Msg, IntPtr wParam, IntPtr lParam,
        uint fuFlags, uint uTimeout, out IntPtr lpdwResult);

    public delegate bool EnumWindowsProc(IntPtr hWnd, IntPtr lParam);

    [DllImport("user32.dll", SetLastError = true)]
    public static extern bool EnumWindows(EnumWindowsProc lpEnumFunc, IntPtr lParam);

    [DllImport("user32.dll", SetLastError = true)]
    public static extern IntPtr FindWindowEx(IntPtr hwndParent, IntPtr hwndChildAfter, string lpszClass, string lpszWindow);

    [DllImport("user32.dll", SetLastError = true)]
    public static extern IntPtr SetParent(IntPtr hWndChild, IntPtr hWndNewParent);

    public static IntPtr workerW = IntPtr.Zero;

    public static IntPtr FindWorkerW()
    {
        IntPtr progman = FindWindow("Progman", null);
        IntPtr result;
        // Undocumented message that tells Explorer to create the WorkerW behind the icons.
        SendMessageTimeout(progman, 0x052C, IntPtr.Zero, IntPtr.Zero, 0x0000, 1000, out result);

        workerW = IntPtr.Zero;
        EnumWindows(new EnumWindowsProc(EnumWindowsCallback), IntPtr.Zero);
        return workerW;
    }

    private static bool EnumWindowsCallback(IntPtr topHandle, IntPtr topParamHandle)
    {
        IntPtr shellView = FindWindowEx(topHandle, IntPtr.Zero, "SHELLDLL_DefView", null);
        if (shellView != IntPtr.Zero)
        {
            // The WorkerW we want is the *next* one in Z-order after the one
            // that owns the desktop icon view (SHELLDLL_DefView).
            workerW = FindWindowEx(IntPtr.Zero, topHandle, "WorkerW", null);
        }
        return true;
    }
}
"@

try {
    $target = [IntPtr]$Hwnd
    $worker = [LiveWallpaperNative]::FindWorkerW()

    if ($worker -eq [IntPtr]::Zero) {
        Write-Output "ERROR Could not find WorkerW behind the desktop icons. Try again, or restart Explorer."
        exit 1
    }

    $targetRect = New-Object RECT
    $workerRect = New-Object RECT
    [LiveWallpaperNative]::GetWindowRect($target, [ref]$targetRect) | Out-Null
    [LiveWallpaperNative]::GetWindowRect($worker, [ref]$workerRect) | Out-Null

    $null = [LiveWallpaperNative]::SetParent($target, $worker)

    # SetParent does not translate coordinates for us, and on multi-monitor
    # setups WorkerW's own origin is not always (0,0), so recompute the
    # window's position relative to its new parent explicitly.
    $relX = $targetRect.Left - $workerRect.Left
    $relY = $targetRect.Top - $workerRect.Top
    $w = $targetRect.Right - $targetRect.Left
    $h = $targetRect.Bottom - $targetRect.Top
    [LiveWallpaperNative]::MoveWindow($target, $relX, $relY, $w, $h, $true) | Out-Null

    Write-Output "OK $worker"
    exit 0
}
catch {
    Write-Output "ERROR $($_.Exception.Message)"
    exit 1
}
