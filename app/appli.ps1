# Appuie sur un bouton d'une appli ouverte, par l'accessibilite de Windows : sans souris, sans la mettre devant.
# -Do micro | son : bouton a deux etats de Discord, amene a l'etat voulu (-Vers on = coupe, off = remis). -Do clic : un bouton par son nom.
param([string]$Do, [string]$Pids = '', [string]$Noms = '', [string]$Vers = '', [int]$Attente = 4500)
$ErrorActionPreference = 'Stop'
try { [Console]::OutputEncoding = New-Object Text.UTF8Encoding $false } catch { }
#debut-windows
Add-Type -AssemblyName UIAutomationClient, UIAutomationTypes
Add-Type -TypeDefinition @'
using System; using System.Collections.Generic; using System.Runtime.InteropServices; using System.Text;
public static class App {
  delegate bool Cb(IntPtr h, IntPtr p);
  [DllImport("user32.dll")] static extern bool EnumWindows(Cb c, IntPtr p);
  [DllImport("user32.dll")] static extern bool IsWindowVisible(IntPtr h);
  [DllImport("user32.dll")] static extern uint GetWindowThreadProcessId(IntPtr h, out uint p);
  [DllImport("user32.dll", CharSet = CharSet.Unicode)] static extern int GetWindowText(IntPtr h, StringBuilder s, int n);
  public static long[] Windows(int[] pids) {
    List<long> seen = new List<long>(), hid = new List<long>(); HashSet<uint> mine = new HashSet<uint>(); foreach (int i in pids) mine.Add((uint)i);
    EnumWindows(delegate(IntPtr h, IntPtr p) { uint id; GetWindowThreadProcessId(h, out id); if (!mine.Contains(id)) return true; StringBuilder s = new StringBuilder(200); GetWindowText(h, s, 200); if (s.Length == 0) return true; (IsWindowVisible(h) ? seen : hid).Add(h.ToInt64()); return true; }, IntPtr.Zero);
    seen.AddRange(hid); return seen.ToArray();
  }
}
'@
#fin-windows
$AE = [System.Windows.Automation.AutomationElement]; $Bas = [System.Windows.Automation.TreeScope]::Descendants
$TP = [System.Windows.Automation.TogglePattern]::Pattern; $IP = [System.Windows.Automation.InvokePattern]::Pattern; $SP = [System.Windows.Automation.SelectionItemPattern]::Pattern
function Net([string]$t) { $d = $t.Normalize([Text.NormalizationForm]::FormD) -replace '\p{M}', ''; ($d.ToLowerInvariant() -replace '[^a-z0-9]+', ' ').Trim() }
function Dire($how, $nom = '', $autres = @()) { ConvertTo-Json -Compress -InputObject @{ how = $how; nom = [string]$nom; autres = @($autres | Select-Object -First 12) }; exit 0 }
function Motif($e, $p) { $o = $null; if ($e.TryGetCurrentPattern($p, [ref]$o)) { return $o }; return $null }
function Racines { foreach ($h in $script:fen) { try { $r = $AE::FromHandle([IntPtr]$h); if ($r) { $r } } catch { } } }

if ($Pids) { $ids = @($Pids.Split('_') | ForEach-Object { [int]$_ }) } else { $ids = @(Get-Process -Name Discord, DiscordPTB, DiscordCanary -ErrorAction SilentlyContinue | ForEach-Object { $_.Id }) }
if (-not $ids.Count) { Dire 'absent' }
$script:fen = @([App]::Windows([int[]]$ids)); if (-not $fen.Count) { Dire 'cachee' }
$veut = @(); if ($Noms) { $veut = @(([Text.Encoding]::UTF8.GetString([Convert]::FromBase64String($Noms))).Split("`n") | ForEach-Object { Net $_ } | Where-Object { $_ }) }
$fin = [DateTime]::UtcNow.AddMilliseconds($Attente); $vus = @()

# En plein ecran, Discord cache une partie de ses boutons : on en sort le temps d'appuyer, puis on y retourne.
$Genre = $AE::ControlTypeProperty; $BoutonT = New-Object System.Windows.Automation.PropertyCondition($Genre, [System.Windows.Automation.ControlType]::Button)
function Bouton($noms) { foreach ($r in Racines) { try { foreach ($e in $r.FindAll($Bas, $BoutonT)) { if (($noms -contains (Net $e.Current.Name)) -and $e.Current.IsEnabled) { return $e } } } catch { } }; return $null }
function Appuyer($e) { $o = Motif $e $IP; if ($o) { $o.Invoke(); return $true }; return $false }
$script:sorti = $false
function Sortir { if ($Pids -or $script:sorti) { return $false }; $e = Bouton @('quitter le mode plein ecran', 'exit full screen'); if ($e -and (Appuyer $e)) { $script:sorti = $true; Start-Sleep -Milliseconds 700; return $true }; return $false }
function Rentrer { if ($script:sorti) { try { $e = Bouton @('plein ecran', 'full screen'); if ($e) { [void](Appuyer $e) } } catch { } } }

if ($Do -eq 'micro' -or $Do -eq 'son') {
  # Coupe : ces noms disent "remettre". Certains boutons gardent leur nom et sont coches, d'autres changent de nom.
  $rendre = @('ne plus rendre muet', 'unmute', 'activer le micro', 'reactiver le micro', 'retablir le micro', 'retablir le son', 'undeafen', 'desactiver la sourdine', 'activer le casque')
  $c2 = New-Object System.Windows.Automation.OrCondition([System.Windows.Automation.Condition[]]@($BoutonT, (New-Object System.Windows.Automation.PropertyCondition($AE::IsTogglePatternAvailableProperty, $true))))
  function Trouver {
    $l = @(); foreach ($r in Racines) { try { foreach ($e in $r.FindAll($Bas, $c2)) { $q = $e.Current.BoundingRectangle; $l += New-Object PSObject -Property @{ e = $e; n = [string]$e.Current.Name; k = (Net $e.Current.Name); t = (Motif $e $TP); x = $q.X; y = $q.Y; vide = $q.IsEmpty } } } catch { } }
    $script:vus = @($l | ForEach-Object { $_.n } | Where-Object { $_ -and $_.Length -lt 60 } | Select-Object -Unique)
    $b = $l | Where-Object { $veut -contains $_.k } | Sort-Object { if ($_.t) { 0 } else { 1 } } | Select-Object -First 1
    if (-not $b) { # dans une autre langue : tout en bas a gauche, le premier est le micro, le deuxieme le casque
      $p = @($l | Where-Object { $_.t -and -not $_.vide } | Sort-Object y -Descending); if ($p.Count -ge 2) { $rang = @($p | Where-Object { $p[0].y - $_.y -lt 14 } | Sort-Object x); if ($rang.Count -eq 2 -and $rang[1].x - $rang[0].x -lt 160) { if ($Do -eq 'micro') { $b = $rang[0] } else { $b = $rang[1] } } }
    }
    return $b
  }
  function Coupe($b) { if ($b.t) { return ([string]$b.t.Current.ToggleState -eq 'On') }; return ($rendre -contains (Net $b.e.Current.Name)) }
  while ($true) { # la premiere fois, Discord met un instant a decrire son contenu
    $b = Trouver; if (-not $b -and (Sortir)) { $b = Trouver }
    if ($b -or [DateTime]::UtcNow -gt $fin) { break }; Start-Sleep -Milliseconds 300
  }
  if (-not $b) { Rentrer; Dire 'introuvable' '' $script:vus }
  $but = $Vers -eq 'on'; $nom = $b.n
  if ((Coupe $b) -eq $but) { Rentrer; Dire 'deja' $nom }
  if ($b.t) { $b.t.Toggle() } elseif (-not (Appuyer $b.e)) { Rentrer; Dire 'non' $nom }
  for ($i = 0; $i -lt 8; $i++) { # le bouton peut etre recree : on le recherche
    Start-Sleep -Milliseconds 250; $n2 = $null; try { $n2 = Trouver; if ($n2 -and (Coupe $n2) -eq $but) { Rentrer; Dire 'ok' $nom } } catch { }
  }
  Rentrer; Dire 'non' $nom
}

$sortes = @('Button', 'CheckBox', 'MenuItem', 'TabItem', 'Hyperlink', 'ListItem', 'RadioButton', 'TreeItem', 'SplitButton') | ForEach-Object { New-Object System.Windows.Automation.PropertyCondition($AE::ControlTypeProperty, ([System.Windows.Automation.ControlType]::$_)) }
$cond = New-Object System.Windows.Automation.OrCondition([System.Windows.Automation.Condition[]]$sortes)
while ($true) {
  $l = @(); foreach ($r in Racines) { try { foreach ($e in $r.FindAll($Bas, $cond)) { $n = [string]$e.Current.Name; $k = Net $n; if (-not $k -or -not $e.Current.IsEnabled) { continue }; $s = 9; foreach ($v in $veut) { $c = 9; if ($k -eq $v) { $c = 0 } elseif ($k.StartsWith("$v ")) { $c = 1 } elseif ($v.Length -gt 2 -and " $k ".Contains(" $v ")) { $c = 2 }; if ($c -lt $s) { $s = $c } }; $l += New-Object PSObject -Property @{ e = $e; n = $n; s = $s } } } catch { } }
  $vus = @($l | ForEach-Object { $_.n } | Where-Object { $_.Length -lt 60 } | Select-Object -Unique)
  $m = @($l | Where-Object { $_.s -lt 9 } | Sort-Object s); if (-not $m.Count -and $l.Count -and (Sortir)) { continue }; if ($m.Count -or [DateTime]::UtcNow -gt $fin) { break }; Start-Sleep -Milliseconds 300
}
if (-not $m.Count) { Dire 'introuvable' '' $vus }
$bon = @($m | Where-Object { $_.s -eq $m[0].s }); $noms2 = @($bon | ForEach-Object { $_.n } | Select-Object -Unique)
if ($m[0].s -gt 0 -and $noms2.Count -gt 1) { Dire 'plusieurs' '' $noms2 }
foreach ($x in $bon) {
  $o = Motif $x.e $IP; if ($o) { $o.Invoke(); Dire 'ok' $x.n }
  $o = Motif $x.e $TP; if ($o) { $o.Toggle(); Dire 'ok' $x.n }
  $o = Motif $x.e $SP; if ($o) { $o.Select(); Dire 'ok' $x.n }
}
Dire 'non' $bon[0].n
