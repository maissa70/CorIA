# =============================================================================
#  CorIA : démonstration publique en un clic (tunnel Cloudflare, sans compte)
#
#  Usage :  clic droit > « Exécuter avec PowerShell »
#           ou, dans un terminal PowerShell :  .\lancer-demo.ps1
#
#  Ce script :
#   1. construit le frontend (version optimisée) ;
#   2. lance le backend de démonstration (port 8010, base séparée coria_demo.db) ;
#   3. lance le serveur web (port 4173) qui relaie /api vers le backend ;
#   4. ouvre un tunnel HTTPS Cloudflare et affiche l'adresse à partager.
#
#  Laissez cette fenêtre ouverte et le PC allumé (et branché) pendant la démo.
#  Ctrl+C arrête tout proprement. L'adresse change à chaque lancement.
# =============================================================================
$ErrorActionPreference = 'Stop'
$racine = $PSScriptRoot
$logs = Join-Path $racine 'demo-logs'
New-Item -ItemType Directory -Force $logs | Out-Null

function Trouver-Cloudflared {
  $cmd = Get-Command cloudflared -ErrorAction SilentlyContinue
  if ($cmd) { return $cmd.Source }
  foreach ($p in @("$env:LOCALAPPDATA\cloudflared\cloudflared.exe", "${env:ProgramFiles(x86)}\cloudflared\cloudflared.exe", "$env:ProgramFiles\cloudflared\cloudflared.exe")) {
    if (Test-Path $p) { return $p }
  }
  return $null
}

function Attendre-Url($url, $secondes) {
  $fin = (Get-Date).AddSeconds($secondes)
  while ((Get-Date) -lt $fin) {
    try { Invoke-WebRequest -UseBasicParsing -Uri $url -TimeoutSec 3 | Out-Null; return $true } catch { Start-Sleep -Seconds 2 }
  }
  return $false
}

$cloudflared = Trouver-Cloudflared
if (-not $cloudflared) {
  Write-Host "cloudflared est introuvable. Installez-le une fois avec :" -ForegroundColor Red
  Write-Host "    winget install --id Cloudflare.cloudflared" -ForegroundColor Yellow
  Write-Host "puis fermez et rouvrez PowerShell, et relancez ce script."
  exit 1
}

$processus = @()
try {
  # --- 1. Frontend ---------------------------------------------------------
  Write-Host "1/4  Construction du frontend..." -ForegroundColor Cyan
  # Windows PowerShell 5.1 transforme tout texte écrit sur stderr par un programme externe en erreur :
  # avec « Stop », un simple avertissement de Vite arrêterait le script. On le tolère le temps de l'appel.
  Push-Location (Join-Path $racine 'frontend')
  $ErrorActionPreference = 'Continue'
  try { & npm.cmd run build *> (Join-Path $logs 'build.log'); $code = $LASTEXITCODE }
  finally { $ErrorActionPreference = 'Stop'; Pop-Location }
  if ($code -ne 0) { throw "La construction du frontend a échoué (voir demo-logs\build.log)." }

  # --- 2. Backend de démonstration ------------------------------------------
  Write-Host "2/4  Démarrage du backend (chargement des modèles, ~30 s)..." -ForegroundColor Cyan
  $env:PYTHONUTF8 = '1'
  $env:CORIA_DATABASE_URL = 'sqlite:///coria_demo.db'          # base séparée de vos données de développement
  $env:CORIA_STORAGE_DIR = 'storage_demo'
  $env:CORIA_COOKIE_SECURE = '1'                                # le tunnel est en HTTPS
  # Derrière le tunnel, tous les visiteurs ont la même adresse locale : la limite « 5 inscriptions
  # par minute et par IP » bloquerait toute la classe. Elle est donc coupée pour la démonstration.
  $env:CORIA_RATE_LIMIT_ENABLED = '0'
  $env:CORIA_SECRET_KEY = -join ((48..57) + (97..122) | Get-Random -Count 48 | ForEach-Object { [char]$_ })
  $backend = Join-Path $racine 'backend'
  $processus += Start-Process -PassThru -WindowStyle Hidden -WorkingDirectory $backend `
    -FilePath (Join-Path $backend '.venv\Scripts\python.exe') `
    -ArgumentList '-m', 'uvicorn', 'app.main:app', '--host', '127.0.0.1', '--port', '8010' `
    -RedirectStandardOutput (Join-Path $logs 'backend.log') -RedirectStandardError (Join-Path $logs 'backend-err.log')
  if (-not (Attendre-Url 'http://127.0.0.1:8010/docs' 180)) { throw "Le backend ne répond pas (voir demo-logs\backend-err.log)." }

  # --- 3. Serveur web ---------------------------------------------------------
  Write-Host "3/4  Démarrage du serveur web..." -ForegroundColor Cyan
  $env:CORIA_API = 'http://127.0.0.1:8010'
  $processus += Start-Process -PassThru -WindowStyle Hidden -WorkingDirectory (Join-Path $racine 'frontend') `
    -FilePath 'npx.cmd' -ArgumentList 'vite', 'preview', '--host', '127.0.0.1', '--port', '4173', '--strictPort' `
    -RedirectStandardOutput (Join-Path $logs 'web.log') -RedirectStandardError (Join-Path $logs 'web-err.log')
  if (-not (Attendre-Url 'http://127.0.0.1:4173/' 60)) { throw "Le serveur web ne répond pas (voir demo-logs\web-err.log)." }

  # --- 4. Tunnel public -------------------------------------------------------
  Write-Host "4/4  Ouverture du tunnel HTTPS..." -ForegroundColor Cyan
  $tunnelLog = Join-Path $logs 'tunnel.log'
  Remove-Item $tunnelLog -ErrorAction SilentlyContinue
  $processus += Start-Process -PassThru -WindowStyle Hidden -FilePath $cloudflared `
    -ArgumentList 'tunnel', '--no-autoupdate', '--url', 'http://127.0.0.1:4173' `
    -RedirectStandardOutput (Join-Path $logs 'tunnel-out.log') -RedirectStandardError $tunnelLog
  $adresse = $null
  $fin = (Get-Date).AddSeconds(60)
  while (-not $adresse -and (Get-Date) -lt $fin) {
    Start-Sleep -Seconds 1
    if (Test-Path $tunnelLog) {
      $m = Select-String -Path $tunnelLog -Pattern 'https://[a-z0-9-]+\.trycloudflare\.com' -AllMatches | Select-Object -First 1
      if ($m) { $adresse = $m.Matches[0].Value }
    }
  }
  if (-not $adresse) { throw "Pas d'adresse de tunnel (voir demo-logs\tunnel.log)." }

  Set-Clipboard -Value $adresse -ErrorAction SilentlyContinue
  Write-Host ""
  Write-Host "  CorIA est en ligne :  $adresse" -ForegroundColor Green
  Write-Host "  (adresse copiée dans le presse-papiers ; elle peut mettre 10 à 30 s à répondre la première fois)"
  Write-Host ""
  Write-Host "  Laissez cette fenêtre ouverte. Ctrl+C pour tout arrêter." -ForegroundColor Yellow
  while ($true) {
    Start-Sleep -Seconds 5
    foreach ($p in $processus) { if ($p.HasExited) { throw "Un service s'est arrêté (voir le dossier demo-logs)." } }
  }
}
finally {
  $ErrorActionPreference = 'Continue'
  Write-Host "Arrêt des services..." -ForegroundColor Cyan
  foreach ($p in $processus) { if ($p -and -not $p.HasExited) { & taskkill.exe /PID $p.Id /T /F *> $null } }
}
