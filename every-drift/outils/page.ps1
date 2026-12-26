# Ouvre une page du clip dans un Chrome à part (sans fenêtre, profil jetable), attend la ligne « FIN », puis le referme.
#   page.ps1 -Url "essai.html?t=22.8" -Fin "FIN essai" [-Max 100]
param([string]$Url, [string]$Fin = 'FIN', [int]$Max = 100, [string]$Nom = 'a')
$Racine = Split-Path $PSScriptRoot -Parent; $Journal = Join-Path $Racine 'sortie\journal.log'; $Profil = "$env:TEMP\claude\afterglow-drift-$Nom"
$avant = if (Test-Path $Journal) { @(Get-Content $Journal -Encoding utf8).Count } else { 0 }
$arg = @('--headless=new', "--user-data-dir=`"$Profil`"", '--no-first-run', '--no-default-browser-check', '--window-size=1080,1920', '--force-high-performance-gpu', '--disable-background-timer-throttling', '--disable-renderer-backgrounding', '--enable-unsafe-webgpu', '--js-flags=--max-old-space-size=8192', "`"http://127.0.0.1:8771/$Url`"")
$p = Start-Process 'C:\Program Files\Google\Chrome\Application\chrome.exe' -ArgumentList $arg -PassThru
$t = Get-Date
while (((Get-Date) - $t).TotalSeconds -lt $Max) {
  Start-Sleep -Milliseconds 400
  $l = @(Get-Content $Journal -Encoding utf8 -ErrorAction SilentlyContinue | Select-Object -Skip $avant)
  if ($l -match [regex]::Escape($Fin) -or $l -match 'ERREUR') { Start-Sleep -Milliseconds 300; break }
}
@(Get-Content $Journal -Encoding utf8 -ErrorAction SilentlyContinue | Select-Object -Skip $avant)
"durée totale : " + [math]::Round(((Get-Date) - $t).TotalSeconds, 1) + " s"
if (-not $p.HasExited) { taskkill /PID $p.Id /T /F | Out-Null }
