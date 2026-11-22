# Removes the AgentsRoom Deck link from Stream Deck (the source files stay).
#   powershell -NoProfile -ExecutionPolicy Bypass -File uninstall.ps1

$ErrorActionPreference = 'Stop'
$dst = Join-Path $env:APPDATA 'Elgato\StreamDeck\Plugins\io.github.dominikest.agentsroom-deck.sdPlugin'
if (Test-Path $dst) {
    $item = Get-Item $dst -Force
    if ($item.LinkType) {
        cmd /c rmdir "$dst" | Out-Null
        Write-Output "Removed link $dst"
    } else {
        Write-Output "$dst is a real folder (installed from a package): remove the plugin in Stream Deck > Preferences > Plugins."
    }
} else {
    Write-Output 'Not installed.'
}
