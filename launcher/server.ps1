$ErrorActionPreference = 'Stop'
$root = Split-Path -Parent $MyInvocation.MyCommand.Path
$distRoot = [System.IO.Path]::GetFullPath((Join-Path $root 'dist'))

if (-not (Test-Path (Join-Path $distRoot 'index.html'))) {
  Write-Host 'ERROR: Folder dist\index.html tidak ditemukan. Pastikan ZIP telah diekstrak penuh.' -ForegroundColor Red
  exit 1
}

$port = 4173
$listener = New-Object System.Net.HttpListener
$started = $false
for ($p = 4173; $p -le 4190; $p++) {
  try {
    $listener = New-Object System.Net.HttpListener
    $listener.Prefixes.Add("http://127.0.0.1:$p/")
    $listener.Start()
    $port = $p
    $started = $true
    break
  } catch {
    $listener.Close()
  }
}

if (-not $started) {
  Write-Host 'ERROR: Tidak dapat membuka port lokal 4173-4190.' -ForegroundColor Red
  exit 1
}

$url = "http://127.0.0.1:$port/"
Write-Host "BPA Professional DAW Studio berjalan di $url" -ForegroundColor Green
Write-Host 'Biarkan jendela ini tetap terbuka selama memakai aplikasi. Tutup jendela untuk keluar.' -ForegroundColor Yellow

# Launch Edge or Chrome in true standalone desktop app window mode
$browsers = @(
  "${env:ProgramFiles(x86)}\Microsoft\Edge\Application\msedge.exe",
  "${env:ProgramFiles}\Microsoft\Edge\Application\msedge.exe",
  "${env:ProgramFiles}\Google\Chrome\Application\chrome.exe",
  "${env:ProgramFiles(x86)}\Google\Chrome\Application\chrome.exe",
  "${env:LOCALAPPDATA}\Google\Chrome\Application\chrome.exe"
)
$launched = $false
foreach ($b in $browsers) {
  if ($b -and (Test-Path $b)) {
    Start-Process -FilePath $b -ArgumentList "--app=$url", "--window-size=1440,900", "--disable-features=Translate"
    $launched = $true
    break
  }
}
if (-not $launched) {
  Start-Process $url
}

$mimeTypes = @{
  '.html' = 'text/html; charset=utf-8'
  '.js' = 'application/javascript; charset=utf-8'
  '.mjs' = 'application/javascript; charset=utf-8'
  '.css' = 'text/css; charset=utf-8'
  '.json' = 'application/json; charset=utf-8'
  '.webmanifest' = 'application/manifest+json; charset=utf-8'
  '.svg' = 'image/svg+xml'
  '.png' = 'image/png'
  '.jpg' = 'image/jpeg'
  '.jpeg' = 'image/jpeg'
  '.webp' = 'image/webp'
  '.ico' = 'image/x-icon'
  '.wav' = 'audio/wav'
  '.mp3' = 'audio/mpeg'
  '.woff2' = 'font/woff2'
  '.wasm' = 'application/wasm'
}

try {
  while ($listener.IsListening) {
    $ctx = $listener.GetContext()
    $reqPath = [System.Uri]::UnescapeDataString($ctx.Request.Url.AbsolutePath)
    if ($reqPath -eq '/' -or [string]::IsNullOrWhiteSpace($reqPath)) {
      $reqPath = '/index.html'
    }

    $relative = $reqPath.TrimStart('/').Replace('/', [System.IO.Path]::DirectorySeparatorChar)
    $candidate = [System.IO.Path]::GetFullPath((Join-Path $distRoot $relative))

    if (-not $candidate.StartsWith($distRoot, [System.StringComparison]::OrdinalIgnoreCase)) {
      $ctx.Response.StatusCode = 403
      $ctx.Response.Close()
      continue
    }

    if (-not (Test-Path $candidate -PathType Leaf)) {
      $candidate = Join-Path $distRoot 'index.html'
    }

    $ext = [System.IO.Path]::GetExtension($candidate).ToLowerInvariant()
    $ctx.Response.ContentType = if ($mimeTypes.ContainsKey($ext)) { $mimeTypes[$ext] } else { 'application/octet-stream' }
    $bytes = [System.IO.File]::ReadAllBytes($candidate)
    $ctx.Response.ContentLength64 = $bytes.Length
    $ctx.Response.OutputStream.Write($bytes, 0, $bytes.Length)
    $ctx.Response.Close()
  }
} finally {
  $listener.Stop()
  $listener.Close()
}
