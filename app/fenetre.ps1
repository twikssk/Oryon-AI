# Place la fenetre d'une appli : ecran, moitie, agrandie, reduite. Coordonnees en pixels reels.
param([string]$Do, [long]$H, [string]$Zone = 'z0_0_0_0') # z : un ecran a gauche a des coordonnees negatives
$ErrorActionPreference = 'Stop'
Add-Type -TypeDefinition @'
using System; using System.Runtime.InteropServices;
public static class Fen {
  [StructLayout(LayoutKind.Sequential)] public struct R { public int L, T, D, B; }
  [DllImport("user32.dll")] public static extern IntPtr SetThreadDpiAwarenessContext(IntPtr c);
  [DllImport("user32.dll")] public static extern bool ShowWindow(IntPtr h, int c);
  [DllImport("user32.dll")] public static extern bool IsIconic(IntPtr h);
  [DllImport("user32.dll")] public static extern bool IsZoomed(IntPtr h);
  [DllImport("user32.dll")] public static extern bool GetWindowRect(IntPtr h, out R r);
  [DllImport("user32.dll")] public static extern bool SetWindowPos(IntPtr h, IntPtr a, int x, int y, int w, int t, uint f);
  [DllImport("user32.dll")] public static extern bool SetForegroundWindow(IntPtr h);
  [DllImport("user32.dll")] public static extern void keybd_event(byte k, byte s, uint f, UIntPtr e);
  public static void Front(IntPtr h) { keybd_event(0x12, 0, 0, UIntPtr.Zero); keybd_event(0x12, 0, 2, UIntPtr.Zero); SetForegroundWindow(h); }
  public static string Go(string act, long id, int x, int y, int w, int t) {
    try { SetThreadDpiAwarenessContext(new IntPtr(-4)); } catch (EntryPointNotFoundException) { }
    IntPtr h = new IntPtr(id); R r;
    if (act == "min") { ShowWindow(h, 6); return IsIconic(h) ? "ok" : "non"; }
    bool big = IsZoomed(h); if (IsIconic(h)) { ShowWindow(h, 9); big = IsZoomed(h); }
    if (act == "ou") { GetWindowRect(h, out r); return ((r.L + r.D) / 2) + " " + ((r.T + r.B) / 2); }
    if (act == "devant") { Front(h); return "ok"; }
    if (big) ShowWindow(h, 9);
    GetWindowRect(h, out r); int nw = r.D - r.L, nt = r.B - r.T, nx = x, ny = y;
    if (act == "moitie") { nw = w; nt = t; } else { nw = Math.Min(nw, w); nt = Math.Min(nt, t); nx = x + (w - nw) / 2; ny = y + (t - nt) / 2; }
    bool ok = SetWindowPos(h, IntPtr.Zero, nx, ny, nw, nt, 0x0004 | 0x0040); SetWindowPos(h, IntPtr.Zero, nx, ny, nw, nt, 0x0004 | 0x0040);
    if (act == "max" || (act == "ecran" && big)) ShowWindow(h, 3);
    Front(h); GetWindowRect(h, out r); int cx = (r.L + r.D) / 2, cy = (r.T + r.B) / 2;
    return ok && cx >= x && cx <= x + w && cy >= y && cy <= y + t ? "ok" : "non";
  }
}
'@
$p = $Zone.Substring(1).Split('_')
[Fen]::Go($Do, $H, [int]$p[0], [int]$p[1], [int]$p[2], [int]$p[3])
