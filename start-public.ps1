# Launch Sureka OS publicly with Cloudflare Tunnel + protected Admin Remote Access
$ErrorActionPreference = "Stop"
Set-Location $PSScriptRoot

$envFile = Join-Path $PSScriptRoot ".env.local"
if (-not (Test-Path $envFile) -or -not (Select-String -Path $envFile -Pattern "^SUREKA_REMOTE_TOKEN=" -Quiet)) {
  $bytes = New-Object byte[] 24
  [System.Security.Cryptography.RandomNumberGenerator]::Create().GetBytes($bytes)
  $token = [System.Convert]::ToBase64String($bytes).Replace("+", "-").Replace("/", "_").TrimEnd("=")
  Add-Content -Path $envFile -Value "`nSUREKA_REMOTE_TOKEN=$token"
  Write-Host "[Sureka OS] Generated SUREKA_REMOTE_TOKEN in .env.local (open .env.local to view your secret token)." -ForegroundColor Cyan
}

Write-Host "[Sureka OS] Building production bundle..." -ForegroundColor Green
npm run build

Write-Host "[Sureka OS] Starting production server on http://0.0.0.0:3000 ..." -ForegroundColor Green
$server = Start-Process -FilePath "npx.cmd" -ArgumentList "next", "start", "-H", "0.0.0.0", "-p", "3000" -PassThru

Start-Sleep -Seconds 3
Write-Host "[Sureka OS] Opening public Cloudflare Tunnel (Ctrl+C to stop)..." -ForegroundColor Cyan
try {
  & "C:\Program Files (x86)\cloudflared\cloudflared.exe" tunnel --url http://localhost:3000
} finally {
  if ($server -and -not $server.HasExited) {
    Stop-Process -Id $server.Id -Force -ErrorAction SilentlyContinue
  }
}
