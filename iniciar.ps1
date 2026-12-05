$ErrorActionPreference = 'Stop'
$raiz = Split-Path -Parent $MyInvocation.MyCommand.Path
$electron = Join-Path $raiz 'node_modules\electron\dist\electron.exe'

if (-not (Test-Path $electron)) {
  Set-Location $raiz
  & npm.cmd install
}

if (Test-Path $electron) {
  Start-Process -FilePath $electron -ArgumentList "`"$raiz`"" -WorkingDirectory $raiz
}
