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
function Text64($t) { $utf8.GetString([Convert]::FromBase64String($t)) }
# Position dans le titre, pour les paroles : envoyee quand elle ne suit plus le cours normal (debut, pause, avance)
$clock = @{ song = ''; pos = 0.0; at = [DateTime]::UtcNow; playing = $false }
function Send-Time($s, $song, $playing) {
    try {
        $t = $s.GetTimelineProperties(); $end = ($t.EndTime - $t.StartTime).TotalSeconds; $pos = ($t.Position - $t.StartTime).TotalSeconds; $utc = [DateTime]::UtcNow
        if ($end -le 0 -and $pos -le 0) { return }
        if ($playing -and $t.LastUpdatedTime.Year -gt 2000) { $late = ($utc - $t.LastUpdatedTime.UtcDateTime).TotalSeconds; if ($late -gt 0 -and $late -lt 86400) { $pos += $late } }
        if ($end -gt 0 -and $pos -gt $end) { $pos = $end }
        $guess = $clock.pos; if ($clock.playing) { $guess += ($utc - $clock.at).TotalSeconds }
        if ($clock.song -eq "$song|$end" -and $clock.playing -eq $playing -and [Math]::Abs($guess - $pos) -lt 0.6) { return }
        $clock.song = "$song|$end"; $clock.pos = $pos; $clock.at = $utc; $clock.playing = $playing
        Send @{ time = @{ pos = [Math]::Round($pos, 2); end = [Math]::Round($end, 2); playing = $playing } }
    } catch { }
}
$last = ''; $lastArt = ''; $tryArt = 0; $forArt = ''
$next = $reader.ReadLineAsync()
while ($true) {
    try {
        if ($next.Wait(900)) {
            $line = $next.Result
            if ($null -eq $line) { break }
            $next = $reader.ReadLineAsync()
            $s = Pick; $done = $false
            switch -Regex ($line.Trim()) {
                '^volume (-?\d+)$' { $n = [int]$Matches[1]; $k = if ($n -gt 0) { [char]175 } else { [char]174 }; for ($i = 0; $i -lt [Math]::Min(50, [Math]::Abs($n)); $i++) { $keys.SendKeys($k) }; $done = $true }
                '^mute$' { $keys.SendKeys([char]173); $done = $true }
                '^play$' { if ($s) { $done = Wait-Op ($s.TryPlayAsync()) ([bool]) } }
                '^pause$' { if ($s) { $done = Wait-Op ($s.TryPauseAsync()) ([bool]) } }
                '^apple (\S+) (\S+) (\S+)$' { $done = Play-Apple (Text64 $Matches[1]) (Text64 $Matches[2]) (Text64 $Matches[3]) }
                '^toggle$' { if ($s) { $done = Wait-Op ($s.TryTogglePlayPauseAsync()) ([bool]) } }
                '^next$' { if ($s) { $done = Wait-Op ($s.TrySkipNextAsync()) ([bool]) } }
                '^prev$' { if ($s) { $done = Wait-Op ($s.TrySkipPreviousAsync()) ([bool]) } }
            }
            Send @{ done = [bool](@($done)[-1]); command = ($line.Trim() -split ' ')[0] }
            Start-Sleep -Milliseconds 250
        }
        $s = Pick
        if (-not $s) { if ($last -ne 'rien') { $last = 'rien'; $lastArt = ''; Send @{ now = $null } }; continue }
        $p = Wait-Op ($s.TryGetMediaPropertiesAsync()) $Props
        $state = "$($s.GetPlaybackInfo().PlaybackStatus)"
        $song = "$($p.Title)|$($p.Artist)|$($s.SourceAppUserModelId)"
        $playing = $state -eq 'Playing'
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
        if (-not $same) { $clock.song = ''; Send-Time $s $song $playing }
    } catch { Start-Sleep -Milliseconds 700 }
}
