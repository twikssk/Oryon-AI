# Lit et commande la page ouverte dans le navigateur, par l'accessibilite de Windows. Reste ouvert et attend ses ordres, une ligne a la fois.
$ErrorActionPreference = 'Stop'
try { [Console]::OutputEncoding = New-Object Text.UTF8Encoding $false } catch { }
#debut-windows
Add-Type -AssemblyName UIAutomationClient, UIAutomationTypes, WindowsBase
$refs = @([System.Windows.Automation.AutomationElement].Assembly.Location, [System.Windows.Automation.ControlType].Assembly.Location, [System.Windows.Rect].Assembly.Location)
Add-Type -ReferencedAssemblies $refs -TypeDefinition @'
using System; using System.Collections.Generic; using System.Runtime.InteropServices; using System.Text; using System.Threading; using System.Windows.Automation;
public static class Nav {
  delegate bool Cb(IntPtr h, IntPtr p);
  [StructLayout(LayoutKind.Sequential)] struct R { public int L, T, D, B; }
  [StructLayout(LayoutKind.Sequential)] struct P { public int X, Y; }
  [DllImport("user32.dll")] static extern bool EnumWindows(Cb c, IntPtr p);
  [DllImport("user32.dll")] static extern bool IsWindowVisible(IntPtr h);
  [DllImport("user32.dll")] static extern bool IsIconic(IntPtr h);
  [DllImport("user32.dll")] static extern bool IsWindow(IntPtr h);
  [DllImport("user32.dll")] static extern bool ShowWindow(IntPtr h, int c);
  [DllImport("user32.dll")] static extern bool GetWindowRect(IntPtr h, out R r);
  [DllImport("user32.dll")] static extern uint GetWindowThreadProcessId(IntPtr h, out uint p);
  [DllImport("user32.dll", CharSet = CharSet.Unicode)] static extern int GetWindowText(IntPtr h, StringBuilder s, int n);
  [DllImport("user32.dll")] static extern IntPtr GetForegroundWindow();
  [DllImport("user32.dll")] static extern bool SetForegroundWindow(IntPtr h);
  [DllImport("user32.dll")] static extern IntPtr WindowFromPoint(P p);
  [DllImport("user32.dll")] static extern IntPtr GetAncestor(IntPtr h, uint f);
  [DllImport("user32.dll")] static extern bool GetCursorPos(out P p);
  [DllImport("user32.dll")] static extern bool SetCursorPos(int x, int y);
  [DllImport("user32.dll")] static extern void mouse_event(uint f, uint x, uint y, uint d, UIntPtr e);
  [DllImport("user32.dll")] static extern void keybd_event(byte k, byte s, uint f, UIntPtr e);
  [DllImport("user32.dll")] static extern IntPtr SetThreadDpiAwarenessContext(IntPtr c);
  [DllImport("dwmapi.dll")] static extern int DwmGetWindowAttribute(IntPtr h, int a, out int v, int n);
  static IntPtr win = IntPtr.Zero; static AutomationElement doc = null; static List<AutomationElement> seen = new List<AutomationElement>(), tabs = new List<AutomationElement>(); static List<string> named = new List<string>();
  static string Q(string s) { StringBuilder b = new StringBuilder("\""); foreach (char c in s ?? "") { if (c == '"' || c == '\\') b.Append('\\').Append(c); else if (c < 32 || char.IsSurrogate(c) || c > 126) b.Append("\\u").Append(((int)c).ToString("x4")); else b.Append(c); } return b.Append('"').ToString(); }
  static string Cut(string s, int n) { s = s ?? ""; return s.Length > n ? s.Substring(0, n) : s; }
  static string Title() { StringBuilder s = new StringBuilder(400); GetWindowText(win, s, 400); return s.ToString(); }
  // La fenetre de navigateur la plus en avant ; reduite seulement s'il n'y a qu'elle
  static bool Pick(string[] names, out string app) {
    try { SetThreadDpiAwarenessContext(new IntPtr(-4)); } catch (EntryPointNotFoundException) { }
    Dictionary<uint, string> mine = new Dictionary<uint, string>(); foreach (string n in names) foreach (System.Diagnostics.Process p in System.Diagnostics.Process.GetProcessesByName(n)) mine[(uint)p.Id] = n;
    IntPtr top = IntPtr.Zero, low = IntPtr.Zero; string a = "", b = "";
    EnumWindows(delegate(IntPtr h, IntPtr x) {
      uint id; GetWindowThreadProcessId(h, out id); string n; if (!mine.TryGetValue(id, out n) || !IsWindowVisible(h)) return true; StringBuilder s = new StringBuilder(8); if (GetWindowText(h, s, 8) == 0) return true;
      int c = 0; try { DwmGetWindowAttribute(h, 14, out c, 4); } catch (Exception) { } if (c != 0) return true; if (IsIconic(h)) { if (low == IntPtr.Zero) { low = h; b = n; } return true; }
      R r; GetWindowRect(h, out r); if (r.D - r.L < 400 || r.B - r.T < 300) return true; top = h; a = n; return false;
    }, IntPtr.Zero);
    if (top != IntPtr.Zero) { win = top; app = a; return true; } app = b; if (low == IntPtr.Zero) return false; win = low; ShowWindow(low, 9); Thread.Sleep(500); return true;
  }
  static double Area(AutomationElement e) { System.Windows.Rect r = e.Current.BoundingRectangle; return r.IsEmpty ? 0 : r.Width * r.Height; }
  static AutomationElement Page() {
    AutomationElement root = AutomationElement.FromHandle(win); Condition d = new PropertyCondition(AutomationElement.ControlTypeProperty, ControlType.Document);
    AutomationElement f = root.FindFirst(TreeScope.Descendants, new AndCondition(d, new PropertyCondition(AutomationElement.IsOffscreenProperty, false))); if (f != null && Area(f) > Area(root) * 0.35) return f;
    double best = 0; AutomationElement g = f; foreach (AutomationElement e in root.FindAll(TreeScope.Descendants, d)) { double k = Area(e); if (k > best) { best = k; g = e; } } return g;
  }
  static string Url() { object o; try { if (doc != null && doc.TryGetCurrentPattern(ValuePattern.Pattern, out o)) return ((ValuePattern)o).Current.Value; } catch (Exception) { } return ""; }
  static readonly ControlType[] Kinds = { ControlType.Hyperlink, ControlType.Button, ControlType.TabItem, ControlType.MenuItem, ControlType.CheckBox, ControlType.RadioButton, ControlType.SplitButton, ControlType.ListItem };
  public static string See(string[] names, int wait) {
    string app; if (!Pick(names, out app)) return "{\"how\":\"absent\"}";
    DateTime end = DateTime.UtcNow.AddMilliseconds(wait); AutomationElementCollection l = null; int before = -1;
    List<Condition> c = new List<Condition>(); foreach (ControlType k in Kinds) c.Add(new PropertyCondition(AutomationElement.ControlTypeProperty, k)); Condition any = new OrCondition(c.ToArray());
    CacheRequest q = new CacheRequest(); q.Add(AutomationElement.NameProperty); q.Add(AutomationElement.ControlTypeProperty); q.Add(AutomationElement.BoundingRectangleProperty); q.Add(AutomationElement.IsOffscreenProperty); q.Add(AutomationElement.IsEnabledProperty); q.Add(ValuePattern.ValueProperty); q.Add(TogglePattern.ToggleStateProperty);
    while (true) { // au premier regard, le navigateur met un instant a decrire sa page
      try { doc = Page(); if (doc != null) { using (q.Activate()) l = doc.FindAll(TreeScope.Descendants, any); } } catch (ElementNotAvailableException) { l = null; }
      int n = l == null ? 0 : l.Count; if ((n > 2 && n == before) || DateTime.UtcNow > end) break; before = n; Thread.Sleep(n > 2 ? 200 : 350);
    }
    seen.Clear(); named.Clear(); if (doc == null || l == null) return "{\"how\":\"vide\",\"app\":" + Q(app) + "}";
    StringBuilder o = new StringBuilder("{\"how\":\"ok\",\"app\":" + Q(app) + ",\"titre\":" + Q(Title()) + ",\"url\":" + Q(Url()) + ",\"l\":["); bool first = true;
    foreach (AutomationElement e in l) {
      if (seen.Count >= 1500) break; string n = "", u = "", k; double x = 0, y = 0; bool on; int s = -1;
      try { if (!e.Cached.IsEnabled) continue; n = e.Cached.Name ?? ""; ControlType t = e.Cached.ControlType; k = t == ControlType.Hyperlink ? "lien" : t == ControlType.TabItem ? "onglet" : t == ControlType.ListItem ? "ligne" : "bouton"; if (k == "lien") u = e.GetCachedPropertyValue(ValuePattern.ValueProperty) as string ?? ""; System.Windows.Rect r = e.Cached.BoundingRectangle; on = !e.Cached.IsOffscreen && !r.IsEmpty; if (!r.IsEmpty) { x = r.X; y = r.Y; } object ts = e.GetCachedPropertyValue(TogglePattern.ToggleStateProperty, true); if (ts is ToggleState) s = (ToggleState)ts == ToggleState.On ? 1 : 0; } catch (Exception) { continue; }
      n = Cut(n.Trim(), 220); if (n.Length == 0 && u.Length == 0) continue;
      o.Append(first ? "" : ",").Append("[").Append(seen.Count).Append(",").Append(Q(k)).Append(",").Append(Q(n)).Append(",").Append(Q(Cut(u, 400))).Append(",").Append(on ? 1 : 0).Append(",").Append((int)x).Append(",").Append((int)y).Append(",").Append(s).Append("]"); first = false; seen.Add(e); named.Add(n);
    }
    return o.Append("]}").ToString();
  }
  public static string Text(int max) { object o; if (doc != null && doc.TryGetCurrentPattern(TextPattern.Pattern, out o)) return "{\"how\":\"ok\",\"t\":" + Q(((TextPattern)o).DocumentRange.GetText(max)) + "}"; return "{\"how\":\"vide\"}"; }
  static bool Front() {
    if (!IsWindow(win)) return false; if (IsIconic(win)) ShowWindow(win, 9);
    for (int i = 0; i < 12 && GetForegroundWindow() != win; i++) { if (i % 4 == 0) { keybd_event(0x12, 0, 0, UIntPtr.Zero); keybd_event(0x12, 0, 2, UIntPtr.Zero); SetForegroundWindow(win); } Thread.Sleep(50); }
    return GetForegroundWindow() == win;
  }
  static bool Press(AutomationElement e) {
    object o; if (e.TryGetCurrentPattern(InvokePattern.Pattern, out o)) { ((InvokePattern)o).Invoke(); return true; } if (e.TryGetCurrentPattern(TogglePattern.Pattern, out o)) { ((TogglePattern)o).Toggle(); return true; } if (e.TryGetCurrentPattern(SelectionItemPattern.Pattern, out o)) { ((SelectionItemPattern)o).Select(); return true; } if (e.TryGetCurrentPattern(ExpandCollapsePattern.Pattern, out o)) { ((ExpandCollapsePattern)o).Expand(); return true; } return false;
  }
  static bool Mouse(AutomationElement e) { // dernier recours : un vrai clic, seulement si c'est bien le navigateur qui est sous la souris
    object o; if (e.TryGetCurrentPattern(ScrollItemPattern.Pattern, out o)) { ((ScrollItemPattern)o).ScrollIntoView(); Thread.Sleep(350); } System.Windows.Rect r = e.Current.BoundingRectangle; if (r.IsEmpty || r.Width < 2 || r.Height < 2) return false;
    P p = new P(), old; p.X = (int)(r.X + r.Width / 2); p.Y = (int)(r.Y + r.Height / 2); if (GetAncestor(WindowFromPoint(p), 2) != win) return false;
    GetCursorPos(out old); SetCursorPos(p.X, p.Y); Thread.Sleep(60); mouse_event(2, 0, 0, 0, UIntPtr.Zero); Thread.Sleep(30); mouse_event(4, 0, 0, 0, UIntPtr.Zero); Thread.Sleep(60); SetCursorPos(old.X, old.Y); return true;
  }
  public static string Click(int i, bool stay) {
    if (i < 0 || i >= seen.Count) return "partie"; AutomationElement e = seen[i]; bool front = stay || Front();
    try { if (Cut((e.Current.Name ?? "").Trim(), 220) != named[i]) return "partie"; try { if (Press(e)) return "ok"; } catch (InvalidOperationException) { } return front && !stay && Mouse(e) ? "ok" : "non"; } catch (ElementNotAvailableException) { return "partie"; }
  }
  static void Key(byte k, bool up) { bool ext = k >= 0x21 && k <= 0x28; keybd_event(k, 0, (up ? 2u : 0u) | (ext ? 1u : 0u), UIntPtr.Zero); }
  public static string Keys(string[] names, bool page, byte[] keys) { // page : la touche s'adresse a la page, pas a la barre d'adresse
    string app; if (!Pick(names, out app)) return "absent"; if (!Front()) return "cachee"; if (page) { try { AutomationElement d = Page(); if (d == null) return "vide"; d.SetFocus(); } catch (Exception) { return "vide"; } Thread.Sleep(80); if (GetForegroundWindow() != win) return "cachee"; }
    foreach (byte k in keys) Key(k, false); Thread.Sleep(30); for (int i = keys.Length - 1; i >= 0; i--) Key(keys[i], true); return "ok";
  }
  public static string Scroll(string[] names, string to) {
    string app; if (!Pick(names, out app)) return "absent"; doc = Page(); if (doc == null) return "vide"; object o;
    if (doc.TryGetCurrentPattern(ScrollPattern.Pattern, out o)) { ScrollPattern s = (ScrollPattern)o; if (s.Current.VerticallyScrollable) { double was = s.Current.VerticalScrollPercent; if (to == "bas") s.Scroll(ScrollAmount.NoAmount, ScrollAmount.LargeIncrement); else if (to == "haut") s.Scroll(ScrollAmount.NoAmount, ScrollAmount.LargeDecrement); else s.SetScrollPercent(-1, to == "fin" ? 100 : 0); Thread.Sleep(250); if (s.Current.VerticalScrollPercent != was || was <= 0 && (to == "haut" || to == "debut") || was >= 100 && (to == "bas" || to == "fin")) return "ok"; } }
    return Keys(names, true, new byte[] { (byte)(to == "bas" ? 0x22 : to == "haut" ? 0x21 : to == "fin" ? 0x23 : 0x24) });
  }
  static void Hunt(AutomationElement e, int deep) { if (deep > 16 || tabs.Count > 150) return; foreach (AutomationElement c in e.FindAll(TreeScope.Children, Condition.TrueCondition)) { ControlType t = c.Current.ControlType; if (t == ControlType.Document) continue; if (t == ControlType.TabItem) { if (!string.IsNullOrEmpty(c.Current.Name)) tabs.Add(c); continue; } Hunt(c, deep + 1); } }
  public static string Tabs(string[] names) { string app; if (!Pick(names, out app)) return "{\"how\":\"absent\"}"; tabs.Clear(); Hunt(AutomationElement.FromHandle(win), 0); List<string> l = new List<string>(); foreach (AutomationElement t in tabs) l.Add(Q(Cut(t.Current.Name, 200))); return "{\"how\":\"ok\",\"l\":[" + string.Join(",", l.ToArray()) + "]}"; }
  public static string Tab(int i) { if (i < 0 || i >= tabs.Count) return "partie"; Front(); object o; try { if (tabs[i].TryGetCurrentPattern(SelectionItemPattern.Pattern, out o)) { ((SelectionItemPattern)o).Select(); return "ok"; } return Press(tabs[i]) ? "ok" : "non"; } catch (ElementNotAvailableException) { return "partie"; } }
}
'@
#fin-windows
function Dire([string]$t) { [Console]::Out.WriteLine($t); [Console]::Out.Flush() }
function Rep([string]$r) { Dire ('{"how":"' + $r + '"}') }
Rep 'pret'
while ($null -ne ($l = [Console]::In.ReadLine())) {
  $m = $l.Trim().Split(' ')
  try {
    if ($m[0] -eq 'voir') { Dire ([Nav]::See($m[1].Split(','), [int]$m[2])) }
    elseif ($m[0] -eq 'texte') { Dire ([Nav]::Text([int]$m[1])) }
    elseif ($m[0] -eq 'clic') { Rep ([Nav]::Click([int]$m[1], $m[2] -eq 'reste')) }
    elseif ($m[0] -eq 'touches') { Rep ([Nav]::Keys($m[1].Split(','), $m[2] -eq 'page', [byte[]]@($m[3].Split('+') | ForEach-Object { [byte][int]$_ }))) }
    elseif ($m[0] -eq 'defile') { Rep ([Nav]::Scroll($m[1].Split(','), $m[2])) }
    elseif ($m[0] -eq 'onglets') { Dire ([Nav]::Tabs($m[1].Split(','))) }
    elseif ($m[0] -eq 'onglet') { Rep ([Nav]::Tab([int]$m[1])) }
    else { Rep 'inconnu' }
  } catch { Dire (ConvertTo-Json -Compress -InputObject @{ how = 'erreur'; e = [string]$_.Exception.Message }) }
}
