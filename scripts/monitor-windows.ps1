param(
    [int]$PollIntervalMs = 1000
)

$code = @"
using System;
using System.Runtime.InteropServices;
using System.Text;

public class Win32 {
    [DllImport("user32.dll")]
    public static extern IntPtr GetForegroundWindow();

    [DllImport("user32.dll")]
    public static extern bool GetWindowRect(IntPtr hWnd, out RECT lpRect);

    [DllImport("user32.dll")]
    public static extern int GetClassName(IntPtr hWnd, StringBuilder lpClassName, int nMaxCount);

    [DllImport("user32.dll")]
    public static extern bool GetWindowPlacement(IntPtr hWnd, ref WINDOWPLACEMENT lpwndpl);

    [DllImport("user32.dll")]
    public static extern int GetSystemMetrics(int nIndex);

    [DllImport("user32.dll")]
    public static extern IntPtr GetShellWindow();

    [DllImport("user32.dll")]
    public static extern IntPtr FindWindow(string lpClassName, string lpWindowName);

    [DllImport("user32.dll")]
    public static extern IntPtr FindWindowEx(IntPtr hwndParent, IntPtr hwndChildAfter, string lpszClass, string lpszWindow);

    public delegate bool EnumWindowsProc(IntPtr hWnd, IntPtr lParam);

    [DllImport("user32.dll")]
    public static extern bool EnumWindows(EnumWindowsProc lpEnumFunc, IntPtr lParam);

    [DllImport("user32.dll")]
    public static extern bool IsWindowVisible(IntPtr hWnd);

    [DllImport("user32.dll")]
    public static extern bool ShowWindow(IntPtr hWnd, int nCmdShow);

    [DllImport("user32.dll", SetLastError = true)]
    public static extern IntPtr SendMessageTimeout(
        IntPtr hWnd, uint Msg, IntPtr wParam, IntPtr lParam,
        uint fuFlags, uint uTimeout, out IntPtr lpdwResult);

    public struct RECT {
        public int Left;
        public int Top;
        public int Right;
        public int Bottom;
    }

    public struct POINT {
        public int X;
        public int Y;
    }

    public struct WINDOWPLACEMENT {
        public int length;
        public int flags;
        public int showCmd;
        public POINT ptMinPosition;
        public POINT ptMaxPosition;
        public RECT rcNormalPosition;
    }

    public static IntPtr workerW = IntPtr.Zero;

    // Same technique as attach-wallpaper.ps1: send 0x052C to Progman first
    // so Explorer spawns/reveals the WorkerW, then enumerate to find it.
    public static IntPtr FindWorkerW()
    {
        IntPtr progman = FindWindow("Progman", null);
        if (progman != IntPtr.Zero) {
            IntPtr dummy;
            SendMessageTimeout(progman, 0x052C, IntPtr.Zero, IntPtr.Zero, 0, 500, out dummy);
        }
        workerW = IntPtr.Zero;
        EnumWindows(new EnumWindowsProc(EnumWindowsCallback), IntPtr.Zero);
        return workerW;
    }

    private static bool EnumWindowsCallback(IntPtr topHandle, IntPtr topParamHandle)
    {
        IntPtr shellView = FindWindowEx(topHandle, IntPtr.Zero, "SHELLDLL_DefView", null);
        if (shellView != IntPtr.Zero)
        {
            workerW = FindWindowEx(IntPtr.Zero, topHandle, "WorkerW", null);
        }
        return true;
    }
}
"@

Add-Type -TypeDefinition $code

$shellWindow = [Win32]::GetShellWindow()
$lastState = ""

while ($true) {
    Start-Sleep -Milliseconds $PollIntervalMs

    # 1. Win+D workaround: detect if WorkerW (wallpaper layer) was hidden by Win+D.
    #    FindWorkerW() sends 0x052C to Progman so Explorer exposes the WorkerW,
    #    then we check visibility. If it was hidden, emit REATTACH so Electron
    #    can call reapplyWallpaper() to re-embed the window under the new WorkerW.
    $worker = [Win32]::FindWorkerW()
    if ($worker -ne [IntPtr]::Zero) {
        if (-not [Win32]::IsWindowVisible($worker)) {
            # SW_SHOWNA = 8 (show without activating/focusing)
            [Win32]::ShowWindow($worker, 8) | Out-Null
            # Signal Electron to re-attach its wallpaper windows
            Write-Output "REATTACH"
            [Console]::Out.Flush()
        }
    }

    # 2. Window monitoring for pausing/resuming
    $fg = [Win32]::GetForegroundWindow()
    if ($fg -eq [IntPtr]::Zero -or $fg -eq $shellWindow) {
        $state = "RESUME"
    } else {
        $classNameBuilder = New-Object System.Text.StringBuilder(256)
        [Win32]::GetClassName($fg, $classNameBuilder, 256) | Out-Null
        $className = $classNameBuilder.ToString()

        if ($className -eq "Progman" -or $className -eq "WorkerW" -or $className -eq "Shell_TrayWnd") {
            $state = "RESUME"
        } else {
            $placement = New-Object Win32+WINDOWPLACEMENT
            $placement.length = [System.Runtime.InteropServices.Marshal]::SizeOf($placement)
            if ([Win32]::GetWindowPlacement($fg, [ref]$placement)) {
                # showCmd: 3 = SW_MAXIMIZE
                if ($placement.showCmd -eq 3) {
                    $state = "PAUSE"
                } else {
                    $rect = New-Object Win32+RECT
                    if ([Win32]::GetWindowRect($fg, [ref]$rect)) {
                        $w = $rect.Right - $rect.Left
                        $h = $rect.Bottom - $rect.Top
                        $screenWidth = [Win32]::GetSystemMetrics(0) # SM_CXSCREEN
                        $screenHeight = [Win32]::GetSystemMetrics(1) # SM_CYSCREEN
                        if ($w -ge $screenWidth -and $h -ge $screenHeight) {
                            $state = "PAUSE"
                        } else {
                            $state = "RESUME"
                        }
                    } else {
                        $state = "RESUME"
                    }
                }
            } else {
                $state = "RESUME"
            }
        }
    }

    if ($state -ne $lastState) {
        Write-Output $state
        $lastState = $state
    }
}
