# Lit et commande le lecteur multimedia de Windows (celui des touches du clavier), partage par toutes les applis de musique.
# Une ligne recue = une commande ; une ligne JSON envoyee = un changement. S'arrete quand Oryon se ferme.
$ErrorActionPreference = 'Stop'
$utf8 = New-Object Text.UTF8Encoding($false)
[Console]::OutputEncoding = $utf8
$reader = New-Object IO.StreamReader([Console]::OpenStandardInput(), $utf8)
function Send($o) { [Console]::Out.WriteLine((ConvertTo-Json $o -Compress -Depth 4)); [Console]::Out.Flush() }
try {
    Add-Type -AssemblyName System.Runtime.WindowsRuntime
    $asTask = @([System.WindowsRuntimeSystemExtensions].GetMethods() | Where-Object { $_.Name -eq 'AsTask' -and $_.GetParameters().Count -eq 1 -and $_.GetParameters()[0].ParameterType.Name -eq 'IAsyncOperation`1' })[0]
    $Manager = [Windows.Media.Control.GlobalSystemMediaTransportControlsSessionManager, Windows.Media.Control, ContentType = WindowsRuntime]
    $Props = [Windows.Media.Control.GlobalSystemMediaTransportControlsSessionMediaProperties, Windows.Media.Control, ContentType = WindowsRuntime]
    $Stream = [Windows.Storage.Streams.IRandomAccessStreamWithContentType, Windows.Storage.Streams, ContentType = WindowsRuntime]
    function Wait-Op($op, $type) {
        $task = $asTask.MakeGenericMethod($type).Invoke($null, @($op))
        if (-not $task.Wait(4000)) { throw 'delai depasse' }
        $task.Result
    }
    $mgr = Wait-Op ($Manager::RequestAsync()) $Manager
} catch { Send @{ error = "$($_.Exception.Message)" }; exit 1 }
$music = 'spotify|deezer|apple|itunes|tidal|qobuz|amazon|soundcloud|music|vlc|foobar|winamp|musicbee'
$keys = New-Object -ComObject WScript.Shell
function Pick { try { Pick-Best } catch { $mgr.GetCurrentSession() } }
function Pick-Best {
    $all = @($mgr.GetSessions())
    $on = @($all | Where-Object { "$($_.GetPlaybackInfo().PlaybackStatus)" -eq 'Playing' })
    $best = @($on | Where-Object { $_.SourceAppUserModelId -match $music })
    if ($best.Count) { return $best[0] }
    if ($on.Count) { return $on[0] }
    $best = @($all | Where-Object { $_.SourceAppUserModelId -match $music })
    if ($best.Count) { return $best[0] }
    return $mgr.GetCurrentSession()
}
# Apple Music n'a aucune commande officielle pour lancer un titre : on passe par l'accessibilite de Windows, comme un lecteur d'ecran.
function Plain($t) { $d = "$t".Normalize([Text.NormalizationForm]::FormD); (($d -replace '\p{M}', '').ToLowerInvariant() -replace '[^\p{L}\p{Nd}]+', ' ').Trim() }
function Apple-Plays($title) {
    foreach ($s in $mgr.GetSessions()) {
        if ($s.SourceAppUserModelId -notmatch 'AppleMusic|iTunes') { continue }
        if ("$($s.GetPlaybackInfo().PlaybackStatus)" -ne 'Playing') { continue }
        $t = Plain (Wait-Op ($s.TryGetMediaPropertiesAsync()) $Props).Title
        if ($t -and ($t -eq $title -or $t.StartsWith("$title ") -or $title.StartsWith("$t "))) { return $true }
    }
    return $false
}
function Apple-Window {
    foreach ($p in @(Get-Process -Name 'AppleMusic' -ErrorAction SilentlyContinue)) { if ($p.MainWindowHandle -ne [IntPtr]::Zero) { return [Windows.Automation.AutomationElement]::FromHandle($p.MainWindowHandle) } }
}
function Find-Type($root, $names) {
    $c = @($names | ForEach-Object { New-Object Windows.Automation.PropertyCondition([Windows.Automation.AutomationElement]::ControlTypeProperty, [Windows.Automation.ControlType]::$_) })
    $cond = if ($c.Count -gt 1) { New-Object Windows.Automation.OrCondition([Windows.Automation.Condition[]]$c) } else { $c[0] }
    ,@($root.FindAll([Windows.Automation.TreeScope]::Descendants, $cond))
}
function Use-Pattern($el, $pattern, $action) { $o = $null; if ($el.TryGetCurrentPattern($pattern, [ref]$o)) { & $action $o; return $true }; return $false }
function Press-Enter($win) { # seulement si Apple Music est bien au premier plan
    Start-Sleep -Milliseconds 250; $f = [Windows.Automation.AutomationElement]::FocusedElement
    if ($f -and $f.Current.ProcessId -eq $win.Current.ProcessId) { $keys.SendKeys('{ENTER}'); return $true }; return $false
}
function Find-Row($win, $title, $artist) {
    $maybe = $null
    foreach ($r in (Find-Type $win @('ListItem', 'DataItem'))) {
        $text = "$($r.Current.Name)"; foreach ($t in (Find-Type $r @('Text', 'Hyperlink'))) { $text += " $($t.Current.Name)" }; $text = " $(Plain $text) "
        if (-not $text.Contains(" $title ")) { continue }
        if ($text.Contains(" $artist ")) { return $r }; if (-not $maybe) { $maybe = $r }
    }
    return $maybe
}
function Start-Row($win, $row) {
    [void](Use-Pattern $row ([Windows.Automation.ScrollItemPattern]::Pattern) { param($p) $p.ScrollIntoView() })
    foreach ($b in (Find-Type $row @('Button'))) { if ("$($b.Current.AutomationId) $($b.Current.Name)" -match 'play|lecture|lire|couter') { if (Use-Pattern $b ([Windows.Automation.InvokePattern]::Pattern) { param($p) $p.Invoke() }) { return } } }
    [void](Use-Pattern $row ([Windows.Automation.SelectionItemPattern]::Pattern) { param($p) $p.Select() })
    try { $row.SetFocus(); [void](Press-Enter $win) } catch { }
}
function Search-Apple($win, $query) {
    foreach ($e in (Find-Type $win @('Edit'))) {
        if ("$($e.Current.AutomationId) $($e.Current.Name)" -notmatch 'search|recherche') { continue }
        if (Use-Pattern $e ([Windows.Automation.ValuePattern]::Pattern) { param($p) $p.SetValue($query) }) { $e.SetFocus(); [void](Press-Enter $win); return $true }
    }
    return $false
}
function Play-Apple($name, $by, $log) {
    Add-Type -AssemblyName UIAutomationClient, UIAutomationTypes
    $title = Plain $name; $artist = Plain $by; $end = (Get-Date).AddSeconds(22); $asked = (Get-Date).AddSeconds(9); $searched = $false; $win = $null; $tries = 0
    while ((Get-Date) -lt $end) {
        if (Apple-Plays $title) { return $true }
        $win = Apple-Window
        if ($win) {
            $row = Find-Row $win $title $artist
            if ($row -and $tries -lt 4) { $tries++; Start-Row $win $row; for ($i = 0; $i -lt 8; $i++) { Start-Sleep -Milliseconds 500; if (Apple-Plays $title) { return $true } } }
            elseif (-not $searched -and (Get-Date) -gt $asked) { $searched = $true; [void](Search-Apple $win "$name $by"); Start-Sleep -Seconds 2 }
        }
        Start-Sleep -Milliseconds 600
    }
    try { # rapport : les elements visibles dans la fenetre, pour comprendre ce qui a change
        $out = @("Titre demande : $name / $by", "Fenetre trouvee : $([bool]$win), essais : $tries, recherche : $searched")
        if ($win) { foreach ($e in @((Find-Type $win @('ListItem', 'DataItem', 'Button', 'Edit', 'Text')) | Select-Object -First 300)) { $out += "$($e.Current.ControlType.ProgrammaticName) | $($e.Current.AutomationId) | $($e.Current.ClassName) | $($e.Current.Name)" } }
        [IO.File]::WriteAllLines($log, [string[]]$out, $utf8)
    } catch { }
    return $false
}
# Aller a un endroit du titre. Apple Music refuse la demande officielle : on deplace sa propre barre, par l'accessibilite, sans toucher a la souris ni a sa fenetre.
$bar = @{ el = $null; ready = $false }
function Find-Bar {
    if (-not $bar.ready) { Add-Type -AssemblyName UIAutomationClient, UIAutomationTypes; $bar.ready = $true }
    foreach ($p in @(Get-Process -Name 'AppleMusic' -ErrorAction SilentlyContinue)) {
        $wins = @([Windows.Automation.AutomationElement]::RootElement.FindAll([Windows.Automation.TreeScope]::Children, (New-Object Windows.Automation.PropertyCondition([Windows.Automation.AutomationElement]::ProcessIdProperty, $p.Id))))
        if ($p.MainWindowHandle -ne [IntPtr]::Zero) { $wins += [Windows.Automation.AutomationElement]::FromHandle($p.MainWindowHandle) }
        foreach ($id in @('LCDScrubber', 'Scrubber')) {
            $c = New-Object Windows.Automation.AndCondition((New-Object Windows.Automation.PropertyCondition([Windows.Automation.AutomationElement]::AutomationIdProperty, $id)), (New-Object Windows.Automation.PropertyCondition([Windows.Automation.AutomationElement]::ControlTypeProperty, [Windows.Automation.ControlType]::Slider)))
            foreach ($w in $wins) { $e = $w.FindFirst([Windows.Automation.TreeScope]::Descendants, $c); if ($e -and $e.Current.IsEnabled) { return $e } }
        }
    }
}
# La valeur de sa barre est la position en secondes entieres. [double] partout : sinon PowerShell choisit la version entiere de Min et Max, et arrondit a 0 ou 1.
function Bar-Value([double]$sec, [double]$end, [double]$lo, [double]$hi) {
    $span = $hi - $lo; if ($span -le 0) { return -1 }
    $part = if ($end -gt 0 -and [Math]::Abs($span - $end) -gt 3) { $sec / $end * $span } else { $sec }
    if ($span -gt 10) { $part = [Math]::Round($part) }
    return $lo + [Math]::Min([double]$span, [Math]::Max([double]0, [double]$part))
}
$seekAt = @{ ms = 0; wake = 0 }
# La demande part UNE seule fois : Apple Music met un moment a la suivre, et la renvoyer ferait rejouer le debut du passage.
function Move-Bar([double]$sec, [double]$end) {
    $o = $null; $to = -1; $lo = 0.0; $hi = 0.0
    for ($i = 0; $i -lt 2 -and $to -lt 0; $i++) { # on cherche la barre ; si celle qu'on connaissait a disparu, on la recherche
        try {
            if (-not $bar.el) { $bar.el = Find-Bar }
            if (-not $bar.el) { return $false }
            if ($bar.el.Current.IsEnabled -and $bar.el.TryGetCurrentPattern([Windows.Automation.RangeValuePattern]::Pattern, [ref]$o) -and -not $o.Current.IsReadOnly) { $lo = [double]$o.Current.Minimum; $hi = [double]$o.Current.Maximum; $to = Bar-Value $sec $end $lo $hi; if ($to -ge $lo) { break } }
        } catch { }
        $to = -1; $bar.el = $null
    }
    if ($to -lt 0) { return $false }
    $before = [double]$o.Current.Value; $near = [Math]::Max([double]3, ($hi - $lo) * 0.02); $seekAt.ms = [DateTimeOffset]::UtcNow.ToUnixTimeMilliseconds()
    try { $o.SetValue($to) } catch { $bar.el = $null; return $false }
    if ([Math]::Abs($before - $to) -le $near) { return $true } # tout pres : rien a comparer
    for ($i = 0; $i -lt 12; $i++) { try { if ([Math]::Abs([double]$o.Current.Value - $to) -le $near) { return $true } } catch { $bar.el = $null; return $true }; Start-Sleep -Milliseconds 150 }
    return $true # la demande est partie sans erreur ; fenetre reduite, la valeur n'est pas toujours rafraichie. Les mesures suivantes diront ou il en est
}
function Seek-To($s, [double]$sec, [double]$end) {
    $seekAt.ms = [DateTimeOffset]::UtcNow.ToUnixTimeMilliseconds(); $was = "$($s.GetPlaybackInfo().PlaybackStatus)"
    if ("$($s.SourceAppUserModelId)" -match 'AppleMusic') { # il fait semblant d'accepter la demande officielle : seulement sa barre
        if (-not (Move-Bar $sec $end)) { return $false }
        if ($was -eq 'Playing') { $seekAt.wake = $seekAt.ms + 2500 } # il reste parfois en pause apres un saut : on regardera plus tard, une fois
        return $true
    }
    return Wait-Op ($s.TryChangePlaybackPositionAsync([long]([double]$sec * 10000000))) ([bool])
}
function Text64($t) { $utf8.GetString([Convert]::FromBase64String($t)) }
# Position dans le titre, pour les paroles : envoyee telle que l'appli la donne, avec sa date. Le calcul se fait dans tempo.js
$clock = @{ key = '' }
function Send-Time($s, $song, $playing) {
    try {
        $t = $s.GetTimelineProperties(); $now = [DateTimeOffset]::UtcNow.ToUnixTimeMilliseconds(); $end = ($t.EndTime - $t.StartTime).TotalSeconds; $pos = ($t.Position - $t.StartTime).TotalSeconds
        if ($end -le 0 -and $pos -le 0) { return }
        $upd = 0; if ($t.LastUpdatedTime.Year -gt 2000) { $upd = $t.LastUpdatedTime.ToUnixTimeMilliseconds() }
        $key = "$song|$end|$pos|$upd|$playing"; if ($key -eq $clock.key) { return }
        $clock.key = $key; Send @{ raw = @{ song = "$song"; app = "$($s.SourceAppUserModelId)"; pos = [Math]::Round($pos, 3); end = [Math]::Round($end, 2); upd = $upd; now = $now; playing = [bool]$playing } }
    } catch { }
}
$last = ''; $lastArt = ''; $tryArt = 0; $forArt = ''
$next = $reader.ReadLineAsync()
while ($true) {
    try {
        if ($next.Wait(450)) {
            $line = $next.Result
            if ($null -eq $line) { break }
            $next = $reader.ReadLineAsync()
            $s = Pick; $done = $false; if ($line -notmatch '^seek') { $seekAt.wake = 0 }
            switch -Regex ($line.Trim()) {
                '^volume (-?\d+)$' { $n = [int]$Matches[1]; $k = if ($n -gt 0) { [char]175 } else { [char]174 }; for ($i = 0; $i -lt [Math]::Min(50, [Math]::Abs($n)); $i++) { $keys.SendKeys($k) }; $done = $true }
                '^mute$' { $keys.SendKeys([char]173); $done = $true }
                '^play$' { if ($s) { $done = Wait-Op ($s.TryPlayAsync()) ([bool]) } }
                '^pause$' { if ($s) { $done = Wait-Op ($s.TryPauseAsync()) ([bool]) } }
                '^apple (\S+) (\S+) (\S+)$' { $done = Play-Apple (Text64 $Matches[1]) (Text64 $Matches[2]) (Text64 $Matches[3]) }
                '^seek ([\d.]+) ([\d.]+)$' { if ($s) { $inv = [Globalization.CultureInfo]::InvariantCulture; $done = Seek-To $s ([double]::Parse($Matches[1], $inv)) ([double]::Parse($Matches[2], $inv)) } }
                '^toggle$' { if ($s) { $done = Wait-Op ($s.TryTogglePlayPauseAsync()) ([bool]) } }
                '^next$' { if ($s) { $done = Wait-Op ($s.TrySkipNextAsync()) ([bool]) } }
                '^prev$' { if ($s) { $done = Wait-Op ($s.TrySkipPreviousAsync()) ([bool]) } }
            }
            Send @{ done = [bool](@($done)[-1]); at = $seekAt.ms; command = ($line.Trim() -split ' ')[0] }
            Start-Sleep -Milliseconds 250
        }
        $s = Pick
        if (-not $s) { if ($last -ne 'rien') { $last = 'rien'; $lastArt = ''; Send @{ now = $null } }; continue }
        $p = Wait-Op ($s.TryGetMediaPropertiesAsync()) $Props
        $state = "$($s.GetPlaybackInfo().PlaybackStatus)"
        $song = "$($p.Title)|$($p.Artist)|$($s.SourceAppUserModelId)"
        $playing = $state -eq 'Playing'
        if ($seekAt.wake -and [DateTimeOffset]::UtcNow.ToUnixTimeMilliseconds() -gt $seekAt.wake) { $seekAt.wake = 0; if ($state -eq 'Paused' -and $song -match 'AppleMusic') { [void](Wait-Op ($s.TryPlayAsync()) ([bool])) } }
        if ("$song|$state" -eq $last) { Send-Time $s $song $playing }
        if ($song -ne $forArt) { $forArt = $song; $tryArt = 0 }
        # la pochette arrive souvent apres le titre : on la redemande quelques fois
        $again = ($song -ne $lastArt) -and $tryArt -lt 6
        if ("$song|$state" -eq $last -and -not $again) { continue }
        $same = "$song|$state" -eq $last
        $last = "$song|$state"
        $now = @{ title = "$($p.Title)"; artist = "$($p.Artist)"; album = "$($p.AlbumTitle)"; app = "$($s.SourceAppUserModelId)"; playing = ($state -eq 'Playing') }
        if ($again) {
            $tryArt++
            try {
                if ($p.Thumbnail) {
                    $open = Wait-Op ($p.Thumbnail.OpenReadAsync()) $Stream
                    $net = [System.IO.WindowsRuntimeStreamExtensions]::AsStreamForRead($open)
                    $mem = New-Object IO.MemoryStream; $net.CopyTo($mem); $net.Dispose()
                    if ($mem.Length -lt 3000000) { $now.art = [Convert]::ToBase64String($mem.ToArray()); $lastArt = $song }
                }
            } catch { }
        }
        if (-not $same -or $now.art) { Send @{ now = $now } }
        if (-not $same) { Send-Time $s $song $playing }
    } catch { Start-Sleep -Milliseconds 700 }
}
