$d = "C:\Users\Giovanni\Desktop\Claude Code\Assistant\notes-app-design"
$s = "$d\full-preview-src"
$r = { param($f) [IO.File]::ReadAllText("$s\$f") }
$nv = ($env:NOVENDOR -eq "1")
$css = (& $r 'shell.css') + "`n" + (& $r 'web.css') + "`n" + (& $r 'phone.css') + "`n" + (& $r 'extra.css') + "`n" + (& $r 'eink.css') + "`n" + $(if($nv){""}else{& $r 'vendor\katex.inline.css'}) + "`n" + (& $r 'extra2.css') + "`n" + (& $r 'extra3.css')
$mm = if($env:NOMM -eq "1" -or $nv){ "" } else { & $r 'vendor\mermaid.min.js' }
$vendor = ($(if($nv){""}else{& $r 'vendor\katex.min.js'}) + "`n" + $mm)
$gzb64 = ""
if($vendor.Trim().Length -gt 0){ $bytes=[Text.Encoding]::UTF8.GetBytes($vendor); $ms=New-Object IO.MemoryStream; $gz=New-Object IO.Compression.GZipStream($ms,[IO.Compression.CompressionLevel]::Optimal); $gz.Write($bytes,0,$bytes.Length); $gz.Close(); $gzb64=[Convert]::ToBase64String($ms.ToArray()) }
$h = & $r 'shell.html'
$h = $h.Replace('/*CSS*/', $css).Replace('/*SPRITE*/', (& $r 'sprite.svg'))
$h = $h.Replace('/*VENDORGZ*/', $gzb64)
$h = $h.Replace('/*CORE*/', (& $r 'core.js')).Replace('/*RUNTIME*/', (& $r 'runtime.js')).Replace('/*EDITOR*/', (& $r 'editor.js')).Replace('/*SEM*/', (& $r 'semapp.js')).Replace('/*EINK*/', (& $r 'eink.js')).Replace('/*MAIN*/', (& $r 'main.js'))
[IO.File]::WriteAllText($(if($nv){"$d\test-novendor.html"}elseif($env:NOMM -eq "1"){"$d\test-lite.html"}else{"$d\notes-app-full-preview.html"}), $h, (New-Object Text.UTF8Encoding($false)))
"built " + [int]((Get-Item "$d\notes-app-full-preview.html").Length/1KB) + " KB"