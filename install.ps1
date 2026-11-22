# Installs AgentsRoom Deck into Stream Deck by linking this folder (junction),
# so an update of the files only needs a Stream Deck restart.
#   powershell -NoProfile -ExecutionPolicy Bypass -File install.ps1 [-NoRestart]

param([switch]$NoRestart)
$ErrorActionPreference = 'Stop'

$uuid = 'io.github.dominikest.agentsroom-deck'
$src = Join-Path $PSScriptRoot "$uuid.sdPlugin"
$plugins = Join-Path $env:APPDATA 'Elgato\StreamDeck\Plugins'
$dst = Join-Path $plugins "$uuid.sdPlugin"

if (-not (Test-Path (Join-Path $src 'manifest.json'))) { throw "Plugin folder not found: $src" }
if (-not (Test-Path $plugins)) { throw "Stream Deck plugin folder not found: $plugins (is Stream Deck installed?)" }

# Bundle src/ into the plugin folder (bin/plugin.js).
& node (Join-Path $PSScriptRoot 'tools/build.js')
if ($LASTEXITCODE -ne 0) { throw 'Build failed' }

if (Test-Path $dst) {
    $item = Get-Item $dst -Force
    if ($item.LinkType -eq 'Junction' -or $item.LinkType -eq 'SymbolicLink') {
        # rmdir removes the link only, never the files it points to.
        cmd /c rmdir "$dst" | Out-Null
    } else {
        throw "$dst exists as a real folder. Remove it from Stream Deck first (or run uninstall.ps1)."
    }
}

cmd /c mklink /J "$dst" "$src" | Out-Null
Write-Output "Linked $dst -> $src"

if (-not $NoRestart) {
    $installDir = (Get-ItemProperty 'HKCU:\Software\Elgato Systems GmbH\StreamDeck' -ErrorAction SilentlyContinue).InstallDir
    if (-not $installDir) { $installDir = 'C:\Program Files\Elgato\StreamDeck\' }
    $exe = Join-Path $installDir 'StreamDeck.exe'
    Get-Process StreamDeck -ErrorAction SilentlyContinue | Stop-Process -Force
    Start-Sleep -Seconds 2
    Start-Process $exe
    Write-Output 'Stream Deck restarted. The actions are in the "AgentsRoom Deck" category.'
}
