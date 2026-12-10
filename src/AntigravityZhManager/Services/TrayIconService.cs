using System;
using System.IO;
using System.Runtime.InteropServices;
using System.Windows;
using System.Windows.Controls;
using System.Windows.Controls.Primitives;
using System.Windows.Interop;
using System.Windows.Media;

namespace AntigravityZhManager.Services;

// 原生 Win32 Shell_NotifyIconW 托盘图标管理器：
// 1) 直接绑定 WPF 窗口句柄（SourceInitialized 后注册），消除 WinForms NotifyIcon 构造期静默失败；
// 2) 显式校验 Shell_NotifyIconW 返回值，失败时可重试且绝不让窗口隐藏为不可找回的幽灵进程；
// 3) 监听 TaskbarCreated 消息，Windows 资源管理器重启后自动挂回托盘；
// 4) 使用原生 WPF 浅色圆角右键菜单，彻底移除 WinForms / System.Drawing 依赖。
public sealed class TrayIconService : IDisposable
{
    private const uint NIM_ADD = 0x00000000;
    private const uint NIM_MODIFY = 0x00000001;
    private const uint NIM_DELETE = 0x00000002;

    private const uint NIF_MESSAGE = 0x00000001;
    private const uint NIF_ICON = 0x00000002;
    private const uint NIF_TIP = 0x00000004;
    private const uint NIF_INFO = 0x00000010;

    private const uint NIIF_INFO = 0x00000001;

    private const int WM_TRAYICON = 0x8000 + 0x201;
    private const int WM_LBUTTONUP = 0x0202;
    private const int WM_LBUTTONDBLCLK = 0x0203;
    private const int WM_RBUTTONUP = 0x0205;
    private const int WM_CONTEXTMENU = 0x007B;

    private const int SM_CXSMICON = 49;
    private const int SM_CYSMICON = 50;
    private const uint LR_DEFAULTCOLOR = 0x00000000;

    // 固定非 1 的 uID（"AG"），避开历史管理员版本可能残留在 Win11 托盘缓存中的 uID=1。
    private const uint TrayIconId = 0x4147;

    [StructLayout(LayoutKind.Sequential, CharSet = CharSet.Unicode)]
    private struct NOTIFYICONDATAW
    {
        public uint cbSize;
        public IntPtr hWnd;
        public uint uID;
        public uint uFlags;
        public uint uCallbackMessage;
        public IntPtr hIcon;
        [MarshalAs(UnmanagedType.ByValTStr, SizeConst = 128)]
        public string szTip;
        public uint dwState;
        public uint dwStateMask;
        [MarshalAs(UnmanagedType.ByValTStr, SizeConst = 256)]
        public string szInfo;
        public uint uTimeoutOrVersion;
        [MarshalAs(UnmanagedType.ByValTStr, SizeConst = 64)]
        public string szInfoTitle;
        public uint dwInfoFlags;
        public Guid guidItem;
        public IntPtr hBalloonIcon;
    }

    [DllImport("shell32.dll", CharSet = CharSet.Unicode, SetLastError = true)]
    private static extern bool Shell_NotifyIconW(uint dwMessage, ref NOTIFYICONDATAW lpData);

    [DllImport("user32.dll", CharSet = CharSet.Unicode, SetLastError = true)]
    private static extern uint RegisterWindowMessageW(string lpString);

    [DllImport("user32.dll")]
    private static extern int GetSystemMetrics(int nIndex);

    [DllImport("user32.dll", SetLastError = true)]
    private static extern IntPtr CreateIconFromResourceEx(
        byte[] presbits,
        uint dwResSize,
        bool fIcon,
        uint dwVer,
        int cxDesired,
        int cyDesired,
        uint flags);

    [DllImport("user32.dll", SetLastError = true)]
    private static extern bool DestroyIcon(IntPtr hIcon);

    [DllImport("user32.dll", SetLastError = true)]
    private static extern IntPtr LoadIconW(IntPtr hInstance, IntPtr lpIconName);

    [DllImport("user32.dll")]
    private static extern bool SetForegroundWindow(IntPtr hWnd);

    [DllImport("user32.dll")]
    private static extern bool PostMessageW(IntPtr hWnd, uint msg, IntPtr wParam, IntPtr lParam);

    private readonly string _tooltip;
    private readonly Action _onOpen;
    private readonly Action _onLaunchClient;
    private readonly Action _onExit;
    private readonly uint _taskbarCreatedMsg;

    private HwndSource? _hwndSource;
    private IntPtr _hwnd;
    private IntPtr _hIcon;
    private bool _ownsIcon;
    private bool _registered;
    private bool _disposed;
    private ContextMenu? _contextMenu;

    public bool IsRegistered => _registered;
    public int LastWin32Error { get; private set; }

    public TrayIconService(string tooltip, Action onOpen, Action onLaunchClient, Action onExit)
    {
        _tooltip = tooltip;
        _onOpen = onOpen;
        _onLaunchClient = onLaunchClient;
        _onExit = onExit;
        _taskbarCreatedMsg = RegisterWindowMessageW("TaskbarCreated");
    }

    public bool Attach(Window window, byte[] icoBytes)
    {
        if (_disposed) return false;
        var helper = new WindowInteropHelper(window);
        _hwnd = helper.EnsureHandle();
        _hwndSource = HwndSource.FromHwnd(_hwnd);
        _hwndSource?.AddHook(WndProc);

        int cx = Math.Max(16, GetSystemMetrics(SM_CXSMICON));
        int cy = Math.Max(16, GetSystemMetrics(SM_CYSMICON));
        (_hIcon, _ownsIcon) = CreateIconHandleFromIcoBytes(icoBytes, cx, cy);
        if (_hIcon == IntPtr.Zero)
        {
            _hIcon = LoadIconW(IntPtr.Zero, (IntPtr)32512); // IDI_APPLICATION 兜底
            _ownsIcon = false;
        }

        _contextMenu = BuildContextMenu();
        return EnsureRegistered();
    }

    public bool EnsureRegistered()
    {
        if (_disposed || _hwnd == IntPtr.Zero || _hIcon == IntPtr.Zero) return false;
        if (_registered) return true;

        var data = CreateBaseData();
        data.uFlags = NIF_MESSAGE | NIF_ICON | NIF_TIP;
        if (Shell_NotifyIconW(NIM_ADD, ref data))
        {
            _registered = true;
            LastWin32Error = 0;
            return true;
        }

        LastWin32Error = Marshal.GetLastWin32Error();
        // 清理可能存在的同句柄残留后再试一次
        Shell_NotifyIconW(NIM_DELETE, ref data);
        if (Shell_NotifyIconW(NIM_ADD, ref data))
        {
            _registered = true;
            LastWin32Error = 0;
            return true;
        }

        LastWin32Error = Marshal.GetLastWin32Error();
        return false;
    }

    public void ShowBalloon(string title, string message)
    {
        if (_disposed || !_registered || _hwnd == IntPtr.Zero) return;
        var data = CreateBaseData();
        data.uFlags = NIF_INFO;
        data.szInfoTitle = Truncate(title, 63);
        data.szInfo = Truncate(message, 255);
        data.dwInfoFlags = NIIF_INFO;
        Shell_NotifyIconW(NIM_MODIFY, ref data);
    }

    private NOTIFYICONDATAW CreateBaseData() => new()
    {
        cbSize = (uint)Marshal.SizeOf<NOTIFYICONDATAW>(),
        hWnd = _hwnd,
        uID = TrayIconId,
        uCallbackMessage = WM_TRAYICON,
        hIcon = _hIcon,
        szTip = Truncate(_tooltip, 127),
        szInfo = string.Empty,
        szInfoTitle = string.Empty
    };

    private IntPtr WndProc(IntPtr hwnd, int msg, IntPtr wParam, IntPtr lParam, ref bool handled)
    {
        if (_disposed) return IntPtr.Zero;

        if (_taskbarCreatedMsg != 0 && (uint)msg == _taskbarCreatedMsg)
        {
            _registered = false;
            EnsureRegistered();
            return IntPtr.Zero;
        }

        if (msg == WM_TRAYICON)
        {
            int mouseMsg = unchecked((int)(lParam.ToInt64() & 0xFFFF));
            if (mouseMsg is WM_LBUTTONUP or WM_LBUTTONDBLCLK)
            {
                handled = true;
                _onOpen();
            }
            else if (mouseMsg is WM_RBUTTONUP or WM_CONTEXTMENU)
            {
                handled = true;
                ShowContextMenu();
            }
        }

        return IntPtr.Zero;
    }

    private void ShowContextMenu()
    {
        if (_contextMenu == null || _hwnd == IntPtr.Zero) return;
        // KB135788：先激活宿主窗口句柄，确保点击外部区域时菜单可靠收起。
        SetForegroundWindow(_hwnd);
        _contextMenu.IsOpen = false;
        _contextMenu.Placement = PlacementMode.MousePoint;
        _contextMenu.IsOpen = true;
        PostMessageW(_hwnd, 0, IntPtr.Zero, IntPtr.Zero);
    }

    private ContextMenu BuildContextMenu()
    {
        var menu = new ContextMenu
        {
            Background = new SolidColorBrush(Color.FromRgb(0xFF, 0xFF, 0xFF)),
            BorderBrush = new SolidColorBrush(Color.FromRgb(0xD8, 0xE2, 0xF0)),
            BorderThickness = new Thickness(1),
            Padding = new Thickness(4),
            StaysOpen = false,
            FontFamily = new FontFamily("Microsoft YaHei UI, Segoe UI, sans-serif"),
            FontSize = 12.5
        };

        var itemOpen = new MenuItem { Header = "打开汉化管理器", FontWeight = FontWeights.SemiBold };
        itemOpen.Click += (_, _) => _onOpen();

        var itemLaunch = new MenuItem { Header = "启动 Antigravity" };
        itemLaunch.Click += (_, _) => _onLaunchClient();

        var itemExit = new MenuItem
        {
            Header = "退出管理器",
            Foreground = new SolidColorBrush(Color.FromRgb(0xB9, 0x1C, 0x1C))
        };
        itemExit.Click += (_, _) => _onExit();

        menu.Items.Add(itemOpen);
        menu.Items.Add(itemLaunch);
        menu.Items.Add(new Separator());
        menu.Items.Add(itemExit);
        return menu;
    }

    // 从标准 .ico 字节数组挑选最接近目标尺寸的图像帧并创建原生 HICON（支持 DIB 与 PNG 帧）。
    public static (IntPtr Handle, bool OwnsHandle) CreateIconHandleFromIcoBytes(byte[] icoBytes, int desiredWidth, int desiredHeight)
    {
        if (icoBytes == null || icoBytes.Length < 22) return (IntPtr.Zero, false);
        ushort reserved = BitConverter.ToUInt16(icoBytes, 0);
        ushort type = BitConverter.ToUInt16(icoBytes, 2);
        ushort count = BitConverter.ToUInt16(icoBytes, 4);
        if (reserved != 0 || type != 1 || count == 0) return (IntPtr.Zero, false);

        int bestOffset = -1;
        int bestLength = 0;
        int bestScore = int.MaxValue;
        int bestBpp = -1;

        for (int i = 0; i < count; i++)
        {
            int entryPos = 6 + i * 16;
            if (entryPos + 16 > icoBytes.Length) break;

            int w = icoBytes[entryPos] == 0 ? 256 : icoBytes[entryPos];
            int h = icoBytes[entryPos + 1] == 0 ? 256 : icoBytes[entryPos + 1];
            int bpp = BitConverter.ToUInt16(icoBytes, entryPos + 6);
            int bytesInRes = BitConverter.ToInt32(icoBytes, entryPos + 8);
            int imageOffset = BitConverter.ToInt32(icoBytes, entryPos + 12);

            if (bytesInRes <= 0 || imageOffset < 0 || imageOffset + bytesInRes > icoBytes.Length) continue;

            // 优先匹配 >= 目标尺寸的最小帧，其次选最接近尺寸、色深更高的帧
            int diff = Math.Abs(w - desiredWidth) + Math.Abs(h - desiredHeight);
            int penalty = (w < desiredWidth || h < desiredHeight) ? 1000 : 0;
            int score = diff + penalty;

            if (score < bestScore || (score == bestScore && bpp > bestBpp))
            {
                bestScore = score;
                bestBpp = bpp;
                bestOffset = imageOffset;
                bestLength = bytesInRes;
            }
        }

        if (bestOffset < 0 || bestLength <= 0) return (IntPtr.Zero, false);

        byte[] frame = new byte[bestLength];
        Buffer.BlockCopy(icoBytes, bestOffset, frame, 0, bestLength);
        IntPtr handle = CreateIconFromResourceEx(frame, (uint)frame.Length, true, 0x00030000, desiredWidth, desiredHeight, LR_DEFAULTCOLOR);
        return handle != IntPtr.Zero ? (handle, true) : (IntPtr.Zero, false);
    }

    public static bool ReleaseIconHandle(IntPtr handle) => handle != IntPtr.Zero && DestroyIcon(handle);

    private static string Truncate(string text, int maxLen) =>
        string.IsNullOrEmpty(text) ? string.Empty : (text.Length <= maxLen ? text : text[..maxLen]);

    public void Dispose()
    {
        if (_disposed) return;
        _disposed = true;

        if (_contextMenu != null)
        {
            _contextMenu.IsOpen = false;
            _contextMenu = null;
        }

        if (_registered && _hwnd != IntPtr.Zero)
        {
            var data = CreateBaseData();
            Shell_NotifyIconW(NIM_DELETE, ref data);
            _registered = false;
        }

        if (_hwndSource != null)
        {
            _hwndSource.RemoveHook(WndProc);
            _hwndSource = null;
        }

        if (_ownsIcon && _hIcon != IntPtr.Zero)
        {
            DestroyIcon(_hIcon);
            _hIcon = IntPtr.Zero;
            _ownsIcon = false;
        }
    }
}
