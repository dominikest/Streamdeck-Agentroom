# AgentsRoom Deck - Windows input helper.
#
# Long-lived child process of the Stream Deck plugin. It is the ONLY part of the
# plugin that touches the OS input stack, and it exposes a deliberately small set
# of verbs over stdin/stdout (one line per request):
#
#   <id> ping                      -> <id> ok
#   <id> focus <exeName>           -> bring the newest top-level window of <exeName> to the front
#   <id> isfg <exeName>            -> <id> ok 1|0  (is that app in the foreground?)
#   <id> down <vk,vk,...>          -> press keys (held until "up" or "releaseall")
#   <id> up <vk,vk,...>            -> release keys
#   <id> tap <vk,vk,...>           -> press in order, release in reverse order
#   <id> type <base64-utf8>        -> type text as unicode characters (\n = Shift+Enter)
#   <id> open <agentsroom://...>   -> open an AgentsRoom app link (scheme enforced here too)
#   <id> releaseall                -> release every key this helper still holds
#
# Anything else is rejected. When stdin closes (plugin exits or crashes) every held
# key is released before the process ends, so a crash can never leave Ctrl stuck.

$ErrorActionPreference = 'Stop'

$source = @'
using System;
using System.Collections.Generic;
using System.Diagnostics;
using System.Runtime.InteropServices;
using System.Text;
using System.Threading;

public static class ArDeckInput
{
    [StructLayout(LayoutKind.Sequential)]
    struct INPUT { public uint type; public InputUnion U; }

    [StructLayout(LayoutKind.Explicit)]
    struct InputUnion
    {
        [FieldOffset(0)] public MOUSEINPUT mi;
        [FieldOffset(0)] public KEYBDINPUT ki;
    }

    [StructLayout(LayoutKind.Sequential)]
    struct MOUSEINPUT { public int dx; public int dy; public uint mouseData; public uint dwFlags; public uint time; public IntPtr dwExtraInfo; }

    [StructLayout(LayoutKind.Sequential)]
    struct KEYBDINPUT { public ushort wVk; public ushort wScan; public uint dwFlags; public uint time; public IntPtr dwExtraInfo; }

    [StructLayout(LayoutKind.Sequential)]
    struct RECT { public int Left; public int Top; public int Right; public int Bottom; }

    delegate bool EnumWindowsProc(IntPtr hWnd, IntPtr lParam);

    const uint INPUT_KEYBOARD = 1;
    const uint KEYEVENTF_EXTENDEDKEY = 0x0001;
    const uint KEYEVENTF_KEYUP = 0x0002;
    const uint KEYEVENTF_UNICODE = 0x0004;
    const int GWL_EXSTYLE = -20;
    const int WS_EX_TOOLWINDOW = 0x00000080;
    const int WS_EX_NOACTIVATE = 0x08000000;
    const uint GW_OWNER = 4;
    const int SW_RESTORE = 9;

    [DllImport("user32.dll", SetLastError = true)] static extern uint SendInput(uint nInputs, INPUT[] pInputs, int cbSize);
    [DllImport("user32.dll")] static extern uint MapVirtualKey(uint uCode, uint uMapType);
    [DllImport("user32.dll")] static extern IntPtr GetForegroundWindow();
    [DllImport("user32.dll")] static extern bool SetForegroundWindow(IntPtr hWnd);
    [DllImport("user32.dll")] static extern bool BringWindowToTop(IntPtr hWnd);
    [DllImport("user32.dll")] static extern bool ShowWindow(IntPtr hWnd, int nCmdShow);
    [DllImport("user32.dll")] static extern bool IsIconic(IntPtr hWnd);
    [DllImport("user32.dll")] static extern bool IsWindowVisible(IntPtr hWnd);
    [DllImport("user32.dll")] static extern uint GetWindowThreadProcessId(IntPtr hWnd, out uint lpdwProcessId);
    [DllImport("user32.dll")] static extern bool AttachThreadInput(uint idAttach, uint idAttachTo, bool fAttach);
    [DllImport("kernel32.dll")] static extern uint GetCurrentThreadId();
    [DllImport("user32.dll")] static extern bool EnumWindows(EnumWindowsProc lpEnumFunc, IntPtr lParam);
    [DllImport("user32.dll")] static extern IntPtr GetWindow(IntPtr hWnd, uint uCmd);
    [DllImport("user32.dll")] static extern int GetWindowLong(IntPtr hWnd, int nIndex);
    [DllImport("user32.dll")] static extern int GetWindowTextLength(IntPtr hWnd);
    [DllImport("user32.dll")] static extern bool GetWindowRect(IntPtr hWnd, out RECT lpRect);

    static readonly List<ushort> held = new List<ushort>();

    // Keys whose scan code needs the "extended" flag, otherwise Windows maps them
    // to their numpad twin (Home -> Numpad 7, ...).
    static bool IsExtended(ushort vk)
    {
        switch (vk)
        {
            case 0x21: case 0x22: case 0x23: case 0x24: // PgUp PgDn End Home
            case 0x25: case 0x26: case 0x27: case 0x28: // arrows
            case 0x2D: case 0x2E:                       // Insert Delete
            case 0x5B: case 0x5C: case 0x5D:            // Win Win Apps
            case 0x6F: case 0x90:                       // Numpad / , NumLock
            case 0xA3: case 0xA5:                       // RCtrl RAlt
                return true;
            default:
                return false;
        }
    }

    static INPUT KeyInput(ushort vk, bool up)
    {
        INPUT input = new INPUT();
        input.type = INPUT_KEYBOARD;
        input.U.ki.wVk = vk;
        input.U.ki.wScan = (ushort)MapVirtualKey(vk, 0);
        uint flags = 0;
        if (IsExtended(vk)) flags |= KEYEVENTF_EXTENDEDKEY;
        if (up) flags |= KEYEVENTF_KEYUP;
        input.U.ki.dwFlags = flags;
        return input;
    }

    static void Send(List<INPUT> inputs)
    {
        if (inputs.Count == 0) return;
        INPUT[] arr = inputs.ToArray();
        uint sent = SendInput((uint)arr.Length, arr, Marshal.SizeOf(typeof(INPUT)));
        if (sent != arr.Length) throw new Exception("SendInput blocked (" + Marshal.GetLastWin32Error() + ")");
    }

    static void KeysDown(ushort[] vks)
    {
        List<INPUT> list = new List<INPUT>();
        foreach (ushort vk in vks) { list.Add(KeyInput(vk, false)); }
        Send(list);
        foreach (ushort vk in vks) { if (!held.Contains(vk)) held.Add(vk); }
    }

    static void KeysUp(ushort[] vks)
    {
        List<INPUT> list = new List<INPUT>();
        foreach (ushort vk in vks) { list.Add(KeyInput(vk, true)); }
        Send(list);
        foreach (ushort vk in vks) { held.Remove(vk); }
    }

    static void Tap(ushort[] vks)
    {
        List<INPUT> list = new List<INPUT>();
        foreach (ushort vk in vks) { list.Add(KeyInput(vk, false)); }
        for (int i = vks.Length - 1; i >= 0; i--) { list.Add(KeyInput(vks[i], true)); }
        Send(list);
    }

    public static void ReleaseAll()
    {
        if (held.Count == 0) return;
        ushort[] copy = held.ToArray();
        Array.Reverse(copy);
        try { KeysUp(copy); } catch { }
        held.Clear();
    }

    static void TypeText(string text)
    {
        // Normalise line endings; a line break becomes Shift+Enter (new line in the
        // AgentsRoom composer without sending).
        text = text.Replace("\r\n", "\n").Replace('\r', '\n');
        foreach (char c in text)
        {
            if (c == '\n') { Tap(new ushort[] { 0x10, 0x0D }); continue; }
            INPUT down = new INPUT();
            down.type = INPUT_KEYBOARD;
            down.U.ki.wVk = 0;
            down.U.ki.wScan = c;
            down.U.ki.dwFlags = KEYEVENTF_UNICODE;
            INPUT up = down;
            up.U.ki.dwFlags = KEYEVENTF_UNICODE | KEYEVENTF_KEYUP;
            Send(new List<INPUT> { down, up });
            Thread.Sleep(2);
        }
    }

    static HashSet<uint> PidsOf(string exeName)
    {
        HashSet<uint> pids = new HashSet<uint>();
        foreach (Process p in Process.GetProcessesByName(exeName)) { pids.Add((uint)p.Id); }
        return pids;
    }

    // Top-most (most recently active) real window of the app: skips the floating
    // status island (tool window / no-activate / tiny), owned popups and
    // untitled helper windows. EnumWindows walks the Z-order from the top.
    static IntPtr FindAppWindow(string exeName)
    {
        HashSet<uint> pids = PidsOf(exeName);
        if (pids.Count == 0) return IntPtr.Zero;
        IntPtr found = IntPtr.Zero;
        EnumWindows(delegate (IntPtr h, IntPtr l)
        {
            uint pid;
            GetWindowThreadProcessId(h, out pid);
            if (!pids.Contains(pid)) return true;
            bool iconic = IsIconic(h);
            if (!IsWindowVisible(h)) return true;
            if (GetWindow(h, GW_OWNER) != IntPtr.Zero) return true;
            int ex = GetWindowLong(h, GWL_EXSTYLE);
            if ((ex & WS_EX_TOOLWINDOW) != 0 || (ex & WS_EX_NOACTIVATE) != 0) return true;
            if (GetWindowTextLength(h) == 0) return true;
            if (!iconic)
            {
                RECT r;
                GetWindowRect(h, out r);
                if (r.Right - r.Left < 320 || r.Bottom - r.Top < 240) return true;
            }
            found = h;
            return false;
        }, IntPtr.Zero);
        return found;
    }

    static bool IsAppForeground(string exeName)
    {
        IntPtr fg = GetForegroundWindow();
        if (fg == IntPtr.Zero) return false;
        uint pid;
        GetWindowThreadProcessId(fg, out pid);
        return PidsOf(exeName).Contains(pid);
    }

    static bool WaitForeground(IntPtr h, int ms)
    {
        int waited = 0;
        while (waited < ms)
        {
            if (GetForegroundWindow() == h) return true;
            Thread.Sleep(20);
            waited += 20;
        }
        return GetForegroundWindow() == h;
    }

    static string Focus(string exeName)
    {
        if (IsAppForeground(exeName)) return "ok already";
        IntPtr h = FindAppWindow(exeName);
        if (h == IntPtr.Zero) return "err window_not_found";
        if (IsIconic(h)) ShowWindow(h, SW_RESTORE);

        // 1) Attach to the foreground thread's input queue: the usual way a
        //    background process is allowed to hand the foreground over.
        IntPtr fg = GetForegroundWindow();
        uint ignored;
        uint fgThread = fg == IntPtr.Zero ? 0 : GetWindowThreadProcessId(fg, out ignored);
        uint me = GetCurrentThreadId();
        bool attached = false;
        if (fgThread != 0 && fgThread != me) attached = AttachThreadInput(me, fgThread, true);
        try
        {
            BringWindowToTop(h);
            SetForegroundWindow(h);
        }
        finally
        {
            if (attached) AttachThreadInput(me, fgThread, false);
        }
        if (WaitForeground(h, 300)) return "ok";

        // 2) Fallback: a synthetic Alt tap makes this process the last input
        //    source, which lifts the foreground lock (same trick AutoHotkey uses).
        Tap(new ushort[] { 0x12 });
        SetForegroundWindow(h);
        if (WaitForeground(h, 600)) return "ok";
        return "err focus_refused";
    }

    static ushort[] ParseKeys(string csv)
    {
        string[] parts = csv.Split(',');
        if (parts.Length == 0 || parts.Length > 6) throw new Exception("bad_keys");
        ushort[] vks = new ushort[parts.Length];
        for (int i = 0; i < parts.Length; i++)
        {
            int v = int.Parse(parts[i].Trim());
            if (v <= 0 || v > 0xFE) throw new Exception("bad_key");
            vks[i] = (ushort)v;
        }
        return vks;
    }

    static string Handle(string verb, string arg)
    {
        switch (verb)
        {
            case "ping": return "ok";
            case "focus": return Focus(arg);
            case "isfg": return IsAppForeground(arg) ? "ok 1" : "ok 0";
            case "down": KeysDown(ParseKeys(arg)); return "ok";
            case "up": KeysUp(ParseKeys(arg)); return "ok";
            case "tap": Tap(ParseKeys(arg)); return "ok";
            case "releaseall": ReleaseAll(); return "ok";
            case "type":
            {
                string text = Encoding.UTF8.GetString(Convert.FromBase64String(arg));
                if (text.Length > 4000) return "err text_too_long";
                TypeText(text);
                return "ok";
            }
            case "open":
            {
                // Only AgentsRoom app links, never an arbitrary URL or program.
                if (!arg.StartsWith("agentsroom://", StringComparison.Ordinal) || arg.IndexOfAny(new char[] { ' ', '"', '\'', '&', '|', '<', '>', '^' }) >= 0)
                    return "err bad_url";
                ProcessStartInfo psi = new ProcessStartInfo(arg);
                psi.UseShellExecute = true;
                Process.Start(psi);
                return "ok";
            }
            default:
                return "err unknown_verb";
        }
    }

    public static void Run()
    {
        Console.Out.WriteLine("ready");
        Console.Out.Flush();
        string line;
        try
        {
            while ((line = Console.In.ReadLine()) != null)
            {
                line = line.Trim();
                if (line.Length == 0) continue;
                string[] parts = line.Split(new char[] { ' ' }, 3);
                string id = parts[0];
                string verb = parts.Length > 1 ? parts[1] : "";
                string arg = parts.Length > 2 ? parts[2] : "";
                string reply;
                try { reply = Handle(verb, arg); }
                catch (Exception e) { reply = "err " + e.Message.Replace('\n', ' ').Replace('\r', ' '); }
                Console.Out.WriteLine(id + " " + reply);
                Console.Out.Flush();
            }
        }
        finally
        {
            ReleaseAll();
        }
    }
}
'@

Add-Type -TypeDefinition $source -Language CSharp
try {
    [ArDeckInput]::Run()
} finally {
    [ArDeckInput]::ReleaseAll()
}
