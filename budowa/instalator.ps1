# Sklada maly instalator do wyslania innym. Silnik Electron i model mowy pobiera dopiero on, z przypietych adresow. -Podglad zapisuje tylko obrazki okien.
param([string]$Wynik = "$PSScriptRoot\..\instalator", [string]$Podglad)
$ErrorActionPreference = 'Stop'
$net = "$env:WINDIR\Microsoft.NET\Framework64\v4.0.30319"
$src = "$PSScriptRoot\instalator"
function Invoke-Csc([string]$Out, [string[]]$More) {
  $refs = 'System.dll', 'System.Core.dll', 'Microsoft.CSharp.dll', 'System.Xaml.dll', 'System.IO.Compression.dll', 'WPF\WindowsBase.dll', 'WPF\PresentationCore.dll', 'WPF\PresentationFramework.dll' | ForEach-Object { "/r:$net\$_" }
  & "$net\csc.exe" /nologo /codepage:65001 /target:winexe /platform:x64 /optimize+ "/out:$Out" "/win32icon:$PSScriptRoot\..\ikona.ico" "/win32manifest:$src\app.manifest" "/resource:$src\okno.xaml,okno.xaml" "/resource:$src\scena.png,scena.png" "/resource:$src\scena-szara.png,scena-szara.png" $refs $More "$tmp\Silnik.cs" "$src\Zasoby.cs" "$src\Zadania.cs" "$src\Okno.cs" "$src\WybierzFolder.cs" "$src\Podglad.cs"
  if ($LASTEXITCODE) { throw 'Kompilacja sie nie udala' }
}
$tmp = Join-Path $env:TEMP "zwierzak-budowa-$PID"
New-Item -ItemType Directory $tmp | Out-Null
try {
  # Ta sama wersja i suma kontrolna, ktorej uzywa projekt.
  $ver = (Get-Content "$PSScriptRoot\..\node_modules\electron\dist\version" -Raw).Trim()
  $zip = "electron-v$ver-win32-x64.zip"
  $sha = (Get-Content "$PSScriptRoot\..\node_modules\electron\checksums.json" -Raw | ConvertFrom-Json).$zip
  if ($sha -notmatch '^[0-9a-f]{64}$') { throw "Brak sumy kontrolnej dla $zip" }
  $wersja = (Get-Content "$PSScriptRoot\..\package.json" -Raw | ConvertFrom-Json).version
  "[assembly: System.Reflection.AssemblyVersion(`"$wersja.0`")] public static class Silnik { public const string Wersja = `"$wersja`", Url = `"https://github.com/electron/electron/releases/download/v$ver/$zip`", Sha = `"$sha`"; }" | Set-Content "$tmp\Silnik.cs" -Encoding utf8
  if ($Podglad) {
    Invoke-Csc "$tmp\podglad.exe" '/define:PODGLAD'
    Start-Process "$tmp\podglad.exe" -ArgumentList "`"$Podglad`"" -Wait
    return
  }
  $app = "$tmp\p\resources\app"
  New-Item -ItemType Directory "$app\speech\program\Release" | Out-Null
  foreach ($n in 'main.js', 'preload.js', 'package.json', 'ikona.ico', 'src', 'ui') { Copy-Item "$PSScriptRoot\..\$n" $app -Recurse }
  Get-ChildItem "$PSScriptRoot\..\speech\program\Release" -File | Where-Object { $_.Name -match '^(whisper-cli\.exe|whisper\.dll|ggml.*\.dll)$' } | Copy-Item -Destination "$app\speech\program\Release"
  . "$PSScriptRoot\glos.ps1"
  Copy-SilnikGlosu "$PSScriptRoot\.." $app
  Copy-Item "$src\LICENCJE.txt" "$tmp\p"
  Invoke-Csc "$tmp\p\Odinstaluj.exe" @()
  Add-Type -AssemblyName System.IO.Compression.FileSystem
  [IO.Compression.ZipFile]::CreateFromDirectory("$tmp\p", "$tmp\paczka.zip", 'Optimal', $false)
  New-Item -ItemType Directory -Force $Wynik | Out-Null
  $exe = Join-Path (Resolve-Path $Wynik) 'Zwierzak-Claude-Instalator.exe'
  Invoke-Csc $exe "/resource:$tmp\paczka.zip,paczka.zip"
  '{0} ({1} MB)' -f $exe, [math]::Round((Get-Item $exe).Length / 1MB, 1)
} finally { Remove-Item $tmp -Recurse -Force }
