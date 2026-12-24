# Buduje instalator i publikuje go jako wydanie na GitHubie. Zwierzaki u innych same je znajda.
param([Parameter(Mandatory)][string]$Opis)
$ErrorActionPreference = 'Stop'
Set-Location "$PSScriptRoot\.."
$wersja = (Get-Content package.json -Raw | ConvertFrom-Json).version
if (git status --porcelain) { throw 'Najpierw zapisz zmiany w git.' }
node --test; if ($LASTEXITCODE) { throw 'Testy nie przeszly.' }
& "$PSScriptRoot\instalator.ps1"
git push; if ($LASTEXITCODE) { throw 'Nie wyslano kodu.' }
gh release create "v$wersja" 'instalator\Zwierzak-Claude-Instalator.exe' --title "Zwierzak Claude $wersja" --notes $Opis --target (git rev-parse HEAD)
if ($LASTEXITCODE) { throw 'Nie opublikowano wydania.' }
