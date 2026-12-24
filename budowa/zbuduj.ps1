# Buduje samodzielny program "Zwierzak Claude.exe" razem z rozpoznawaniem mowy.
param([string]$Cel = "$env:USERPROFILE\Zwierzak Claude")
$ErrorActionPreference = 'Stop'
$zrodlo = Split-Path $PSScriptRoot
$exe = Join-Path $Cel 'Zwierzak Claude.exe'
if (Get-Process | Where-Object { $_.Path -eq $exe }) { throw 'Najpierw zamknij zwierzaka.' }
if ((Test-Path $Cel) -and -not (Test-Path $exe)) { throw "Folder $Cel istnieje i nie jest zwierzakiem." }

New-Item -ItemType Directory -Force $Cel | Out-Null
Copy-Item "$zrodlo\node_modules\electron\dist\*" $Cel -Recurse -Force
Remove-Item "$Cel\resources\default_app.asar" -ErrorAction SilentlyContinue
if (Test-Path $exe) { Remove-Item $exe }
Rename-Item "$Cel\electron.exe" 'Zwierzak Claude.exe'
$app = "$Cel\resources\app"
New-Item -ItemType Directory -Force $app | Out-Null
foreach ($n in 'main.js', 'preload.js', 'package.json', 'ikona.ico', 'src', 'ui') { Copy-Item "$zrodlo\$n" $app -Recurse -Force }

Copy-Item "$zrodlo\speech" $app -Recurse -Force
. "$PSScriptRoot\glos.ps1"
Copy-SilnikGlosu $zrodlo $app

Add-Type -Path "$PSScriptRoot\instalator\Zasoby.cs"
[Zasoby]::Ikona($exe, "$zrodlo\ikona.ico")
if ([Zasoby]::Nazwa($exe) -lt 2) { Write-Warning 'Nie zmieniono nazwy w opisie programu.' }
"Gotowe: $exe"