# Silnik glosu bez plikow dla innych systemow i bez DirectML, ktorego zwierzak nie uzywa.
# robocopy, bo zwykle kopiowanie w PowerShell 5.1 nie widzi sciezek dluzszych niz 260 znakow.
function Copy-SilnikGlosu([string]$Zrodlo, [string]$App) {
  $modul = Join-Path (Resolve-Path $Zrodlo).ProviderPath 'node_modules'
  $zestaw = @(
    @('onnxruntime-node', @('package.json')), @('onnxruntime-node\dist', @('*.js')),
    @('onnxruntime-node\bin\napi-v6\win32\x64', @('onnxruntime.dll', 'onnxruntime_binding.node')),
    @('onnxruntime-common', @('package.json')), @('onnxruntime-common\dist\cjs', @('*.js', 'package.json'))
  )
  foreach ($z in $zestaw) {
    robocopy "$modul\$($z[0])" "$App\node_modules\$($z[0])" $z[1] /R:1 /W:1 /NJH /NJS /NFL /NDL | Out-Null
    if ($LASTEXITCODE -ge 8) { throw "Nie skopiowano $($z[0])" }
  }
  foreach ($p in 'onnxruntime-node\dist\index.js', 'onnxruntime-node\bin\napi-v6\win32\x64\onnxruntime.dll', 'onnxruntime-node\bin\napi-v6\win32\x64\onnxruntime_binding.node', 'onnxruntime-common\dist\cjs\index.js') {
    if (-not (Test-Path "$App\node_modules\$p")) { throw "Brak $p. Uruchom npm install" }
  }
  $global:LASTEXITCODE = 0
}
