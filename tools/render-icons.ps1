# Renders marketplace/icon.svg into every PNG size that is needed:
#   marketplace/app-icon-288.png                 Elgato Marketplace app icon (288 x 288)
#   <plugin>/imgs/plugin.png, plugin@2x.png      Stream Deck plugin icon (256 / 512)
# Uses headless Microsoft Edge (installed with Windows), transparent background.
#   powershell -NoProfile -ExecutionPolicy Bypass -File tools\render-icons.ps1

$ErrorActionPreference = 'Stop'
$root = Split-Path $PSScriptRoot -Parent
$svg = Join-Path $root 'marketplace\icon.svg'
$plugin = Join-Path $root 'io.github.dominikest.agentsroom-deck.sdPlugin\imgs'

$edge = @(
    "${env:ProgramFiles(x86)}\Microsoft\Edge\Application\msedge.exe",
    "$env:ProgramFiles\Microsoft\Edge\Application\msedge.exe"
) | Where-Object { Test-Path $_ } | Select-Object -First 1
if (-not $edge) { throw 'Microsoft Edge not found' }

$work = Join-Path ([System.IO.Path]::GetTempPath()) ("ardeck-icons-" + [guid]::NewGuid())
New-Item -ItemType Directory -Path $work | Out-Null
Copy-Item $svg (Join-Path $work 'icon.svg')

function Render([int]$size, [string]$out) {
    $html = Join-Path $work "icon-$size.html"
    "<!doctype html><html><body style='margin:0;background:transparent;overflow:hidden'><img src='icon.svg' width='$size' height='$size' style='display:block'></body></html>" |
        Set-Content -Path $html -Encoding utf8
    $png = Join-Path $work "icon-$size.png"
    $profileDir = Join-Path $work 'profile'
    # Edge reports progress on stderr; run it as a separate process so Windows
    # PowerShell 5.1 does not turn that into an error.
    $edgeArgs = @('--headless=new', '--disable-gpu', '--hide-scrollbars', '--no-first-run',
        "--user-data-dir=`"$profileDir`"", '--default-background-color=00000000',
        "--window-size=$size,$size", "--screenshot=`"$png`"", ("file:///" + ($html -replace '\\', '/')))
    Start-Process -FilePath $edge -ArgumentList $edgeArgs -Wait -WindowStyle Hidden `
        -RedirectStandardError (Join-Path $work 'edge-err.txt') -RedirectStandardOutput (Join-Path $work 'edge-out.txt')
    $deadline = (Get-Date).AddSeconds(20)
    while (-not (Test-Path $png) -and (Get-Date) -lt $deadline) { Start-Sleep -Milliseconds 200 }
    if (-not (Test-Path $png)) { throw "Rendering $size px failed" }
    Add-Type -AssemblyName System.Drawing
    $img = [System.Drawing.Image]::FromFile($png)
    $w = $img.Width; $h = $img.Height; $img.Dispose()
    if ($w -ne $size -or $h -ne $size) { throw "Rendered $w x $h instead of $size x $size" }
    Copy-Item $png $out -Force
    Write-Output ("{0,4} px -> {1}" -f $size, $out.Substring($root.Length + 1))
}

try {
    Render 288 (Join-Path $root 'marketplace\app-icon-288.png')
    Render 256 (Join-Path $plugin 'plugin.png')
    Render 512 (Join-Path $plugin 'plugin@2x.png')
    Render 1024 (Join-Path $root 'marketplace\app-icon-1024.png')
} finally {
    Remove-Item $work -Recurse -Force -ErrorAction SilentlyContinue
}
