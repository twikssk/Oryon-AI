# Copie le texte selectionne dans la fenetre active, et colle un texte a sa place. Reste ouvert et attend ses ordres, une ligne a la fois.
$ErrorActionPreference = 'Stop'
try { [Console]::OutputEncoding = New-Object Text.UTF8Encoding $false } catch { }
#debut-windows
Add-Type -AssemblyName System.Windows.Forms
Add-Type -TypeDefinition @'
using System; using System.Runtime.InteropServices; using System.Threading;
public static class Sel {
  [DllImport("user32.dll")] static extern IntPtr GetForegroundWindow();
  [DllImport("user32.dll")] static extern uint GetWindowThreadProcessId(IntPtr h, out uint p);
  [DllImport("user32.dll")] static extern bool SetForegroundWindow(IntPtr h);
  [DllImport("user32.dll")] static extern bool IsWindow(IntPtr h);
  [DllImport("user32.dll")] static extern short GetAsyncKeyState(int k);
  [DllImport("user32.dll")] static extern uint GetClipboardSequenceNumber();
  [DllImport("user32.dll")] static extern void keybd_event(byte k, byte s, uint f, UIntPtr e);
  static void Key(byte k, bool up, uint ext) { keybd_event(k, 0, (up ? 2u : 0u) | ext, UIntPtr.Zero); }
  static bool Free() { foreach (int k in new int[] { 0x10, 0x11, 0x12, 0x5B, 0x5C }) if ((GetAsyncKeyState(k) & 0x8000) != 0) return false; return true; }
  public static long Window() { return GetForegroundWindow().ToInt64(); }
  public static int Pid(long h) { uint p; GetWindowThreadProcessId(new IntPtr(h), out p); return (int)p; }
  static bool Release(int ms) { for (int i = 0; i < ms / 10; i++) { if (Free()) return true; Thread.Sleep(10); } return false; } // les touches du raccourci doivent etre relachees
  static void Combo(byte k, uint ext) { Key(0x11, false, 0); Key(k, false, ext); Thread.Sleep(15); Key(k, true, ext); Key(0x11, true, 0); }
  public static string Copy(bool insert) {
    if (!Release(2000)) return "touches"; uint n = GetClipboardSequenceNumber(); if (insert) Combo(0x2D, 1); else Combo(0x43, 0);
    for (int i = 0; i < 80; i++) { Thread.Sleep(10); if (GetClipboardSequenceNumber() != n) { Thread.Sleep(60); return "ok"; } } return "rien";
  }
  public static string Paste(long id, bool insert) {
    IntPtr h = new IntPtr(id); if (!IsWindow(h)) return "partie";
    for (int i = 0; i < 12 && GetForegroundWindow() != h; i++) { if (i % 4 == 0) { Key(0x12, false, 0); Key(0x12, true, 0); SetForegroundWindow(h); } Thread.Sleep(50); }
    if (GetForegroundWindow() != h) return "cachee"; Thread.Sleep(90); if (!Release(1500)) return "touches";
    if (insert) { Key(0x10, false, 0); Key(0x2D, false, 1); Thread.Sleep(15); Key(0x2D, true, 1); Key(0x10, true, 0); } else Combo(0x56, 0); return "ok";
  }
}
'@
#fin-windows
function Dire($o) { [Console]::Out.WriteLine((ConvertTo-Json -Compress -InputObject $o)); [Console]::Out.Flush() }
$fichiers = $null; Dire @{ pret = $true }
while ($null -ne ($l = [Console]::In.ReadLine())) {
  $m = $l.Trim().Split(' ')
  try {
    if ($m[0] -eq 'qui') { $h = [Sel]::Window(); $n = ''; try { $n = (Get-Process -Id ([Sel]::Pid($h))).ProcessName } catch { }; Dire @{ h = [string]$h; nom = $n } }
    elseif ($m[0] -eq 'copier') { $fichiers = $null; try { if ([System.Windows.Forms.Clipboard]::ContainsFileDropList()) { $fichiers = [System.Windows.Forms.Clipboard]::GetFileDropList() } } catch { }; Dire @{ r = [Sel]::Copy($m[1] -eq 'insert') } }
    elseif ($m[0] -eq 'coller') { Dire @{ r = [Sel]::Paste([long]$m[1], $m[2] -eq 'insert') } }
    elseif ($m[0] -eq 'rendre') { if ($fichiers) { [System.Windows.Forms.Clipboard]::SetFileDropList($fichiers); $fichiers = $null; Dire @{ r = 'ok' } } else { Dire @{ r = 'rien' } } }
    else { Dire @{ r = 'inconnu' } }
  } catch { Dire @{ r = 'erreur'; e = [string]$_.Exception.Message } }
}
