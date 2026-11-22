# Builds the installable package dist\io.github.dominikest.agentsroom-deck.streamDeckPlugin
# with Elgato's official CLI (validates the manifest first). Needs Node/npm.
#   powershell -NoProfile -ExecutionPolicy Bypass -File pack.ps1 [-Version 1.2.0.0]

param([string]$Version)
$ErrorActionPreference = 'Stop'
Set-Location $PSScriptRoot

node tools/build.js
if ($LASTEXITCODE -ne 0) { throw 'Build failed' }

$cli = '@elgato/cli@1.10.5'
npx -y $cli validate io.github.dominikest.agentsroom-deck.sdPlugin
if ($LASTEXITCODE -ne 0) { throw 'Validation failed' }

$packArgs = @('-y', $cli, 'pack', 'io.github.dominikest.agentsroom-deck.sdPlugin', '-o', 'dist', '-f', '--no-file-list')
if ($Version) { $packArgs += @('--version', $Version) }
npx @packArgs
if ($LASTEXITCODE -ne 0) { throw 'Packing failed' }
Write-Output "Package: $(Join-Path $PSScriptRoot 'dist\io.github.dominikest.agentsroom-deck.streamDeckPlugin')"
