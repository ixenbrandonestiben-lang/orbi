# Instala Orbi en Windows: dependencias + accesos directos en el Escritorio y en el menú Inicio.
# Uso:  npm run instalar:windows   (o)   powershell -ExecutionPolicy Bypass -File scripts\instalar-windows.ps1
$ErrorActionPreference = 'Stop'

$raiz = Split-Path -Parent (Split-Path -Parent $MyInvocation.MyCommand.Path)
$icono = Join-Path $raiz 'instalador\orbi.ico'
$lanzador = Join-Path $raiz 'iniciar.ps1'
$psExe = Join-Path $env:SystemRoot 'System32\WindowsPowerShell\v1.0\powershell.exe'

Set-Location $raiz
if (-not (Test-Path (Join-Path $raiz 'node_modules\electron\dist\electron.exe'))) {
  Write-Host 'Instalando dependencias...'
  & npm.cmd install
}

if (-not (Test-Path $icono)) {
  & node.exe (Join-Path $raiz 'scripts\generar-icono.mjs')
}

$destinos = @(
  [Environment]::GetFolderPath('Desktop'),
  (Join-Path $env:APPDATA 'Microsoft\Windows\Start Menu\Programs')
)

$shell = New-Object -ComObject WScript.Shell
foreach ($dir in $destinos) {
  # Quita el acceso de la versión anterior (Burbujas Semáforo) si existe
  Get-ChildItem -Path $dir -Filter 'Burbujas Sem*foro.lnk' -ErrorAction SilentlyContinue | Remove-Item -Force

  $lnk = Join-Path $dir 'Orbi.lnk'
  $s = $shell.CreateShortcut($lnk)
  $s.TargetPath = $psExe
  $s.Arguments = "-NoProfile -WindowStyle Hidden -ExecutionPolicy Bypass -File `"$lanzador`""
  $s.WorkingDirectory = $raiz
  $s.IconLocation = $icono
  $s.Description = 'Orbi: tus prioridades en órbita'
  $s.Save()
  Write-Host "Acceso creado: $lnk"
}

Write-Host 'Orbi quedó instalado. Haz doble clic en el ícono de tu Escritorio.'
