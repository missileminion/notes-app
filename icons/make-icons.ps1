# Renders the app icon (icons/icon-*.svg) to Android launcher PNGs and web icons with headless Chrome.
# Run from the notes-app folder:  powershell -File icons\make-icons.ps1
$ErrorActionPreference = 'Continue'
$root = Split-Path -Parent $PSScriptRoot
$chrome = 'C:\Program Files\Google\Chrome\Application\chrome.exe'
$tmp = Join-Path $env:TEMP 'notes-icon-render'
New-Item -ItemType Directory -Force $tmp | Out-Null

function Render-Svg([string]$svgFile, [int]$size, [string]$out, [string]$shape) {
  $svg = [IO.File]::ReadAllText($svgFile)
  # shape: full (square, full bleed), round (circle mask), fg (transparent background, foreground only)
  if ($shape -eq 'fg') { $svg = $svg -replace '<rect id="bg"[^>]*/>', '' }
  else { $svg = $svg.Replace('viewBox="0 0 108 108"', 'viewBox="10 10 88 88"') }  # legacy and web icons: page fills more of the tile
  $clip = if ($shape -eq 'round') { 'border-radius:50%;overflow:hidden;' } elseif ($shape -eq 'full') { 'border-radius:22%;overflow:hidden;' } else { '' }
  $html = "<!doctype html><html><head><style>html,body{margin:0;background:transparent}div{width:${size}px;height:${size}px;$clip}svg{width:100%;height:100%;display:block}</style></head><body><div>$svg</div></body></html>"
  $page = Join-Path $tmp 'icon.html'
  [IO.File]::WriteAllText($page, $html)
  New-Item -ItemType Directory -Force (Split-Path $out) | Out-Null
  & $chrome --headless=new --disable-gpu --hide-scrollbars --default-background-color=00000000 --user-data-dir="$tmp\prof" --window-size="$size,$size" --screenshot="$out" ("file:///" + ($page -replace '\\','/')) 2>$null | Out-Null
  if (-not (Test-Path $out)) { throw "render failed: $out" }
}

$dens = @{ mdpi = 48; hdpi = 72; xhdpi = 96; xxhdpi = 144; xxxhdpi = 192 }
foreach ($flavor in 'main', 'boox') {
  $svg = Join-Path $PSScriptRoot ($(if ($flavor -eq 'main') { 'icon-phone.svg' } else { 'icon-boox.svg' }))
  $res = Join-Path $root "android\app\src\$flavor\res"
  foreach ($d in $dens.Keys) {
    $px = $dens[$d]; $fg = [int]($px * 108 / 48)
    Render-Svg $svg $px (Join-Path $res "mipmap-$d\ic_launcher.png") 'full'
    Render-Svg $svg $px (Join-Path $res "mipmap-$d\ic_launcher_round.png") 'round'
    Render-Svg $svg $fg (Join-Path $res "mipmap-$d\ic_launcher_foreground.png") 'fg'
  }
}
$pub = Join-Path $root 'public'
Copy-Item (Join-Path $PSScriptRoot 'icon-phone.svg') (Join-Path $pub 'icon.svg') -Force
Render-Svg (Join-Path $PSScriptRoot 'icon-phone.svg') 192 (Join-Path $pub 'icon-192.png') 'full'
Render-Svg (Join-Path $PSScriptRoot 'icon-phone.svg') 512 (Join-Path $pub 'icon-512.png') 'full'
Render-Svg (Join-Path $PSScriptRoot 'icon-phone.svg') 180 (Join-Path $pub 'apple-touch-icon.png') 'full'
'icons written'

