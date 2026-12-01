# Builds the Chrome Web Store upload: dist/badnet-tts-<version>.zip
# The Store assigns its own extension ID, so the development "key" is removed from manifest.json.
#
#   powershell -ExecutionPolicy Bypass -File tools\build-store-zip.ps1
$ErrorActionPreference = 'Stop'
$repo  = Split-Path $PSScriptRoot -Parent
$src   = Join-Path $repo 'extension'
$dist  = Join-Path $repo 'dist'
$stage = Join-Path $dist 'stage'

if (Test-Path $stage) { Remove-Item -Recurse -Force $stage }
New-Item -ItemType Directory -Force -Path $stage | Out-Null
Copy-Item -Recurse -Path (Join-Path $src '*') -Destination $stage

$manifestPath = Join-Path $stage 'manifest.json'
$utf8 = New-Object Text.UTF8Encoding($false)
$json = [IO.File]::ReadAllText($manifestPath, $utf8)
# remove the "key" line (development-only fixed ID)
$json = [Text.RegularExpressions.Regex]::Replace($json, '(?m)^\s*"key"\s*:\s*"[^"]*",\r?\n', '')
[IO.File]::WriteAllText($manifestPath, $json, $utf8)
$version = ([regex]::Match($json, '"version"\s*:\s*"([^"]+)"')).Groups[1].Value

$zip = Join-Path $dist "badnet-tts-$version.zip"
if (Test-Path $zip) { Remove-Item -Force $zip }
Compress-Archive -Path (Join-Path $stage '*') -DestinationPath $zip
Remove-Item -Recurse -Force $stage

$mb = [math]::Round((Get-Item $zip).Length / 1MB, 1)
Write-Host "Created $zip ($mb MB)"
