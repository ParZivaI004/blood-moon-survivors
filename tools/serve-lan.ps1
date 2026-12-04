# LAN static server: serves the game to phones / tablets / other PCs on the same Wi-Fi.
# Usage: powershell -ExecutionPolicy Bypass -File tools\serve-lan.ps1 -Port 8765
# Notes: uses TcpListener bound to all network adapters (no admin rights needed).
#        Whether other devices can connect also depends on Windows Firewall - see lan-firewall.ps1.
# IMPORTANT: keep this file ASCII-only. PowerShell 5.1 reads BOM-less files in the legacy
#            ANSI codepage, and UTF-8 comments break the parser on non-English Windows.
param(
  [int]$Port = 8765,
  [string]$Root = (Split-Path -Parent $PSScriptRoot)
)
$ErrorActionPreference = 'Stop'
$rootFull = (Get-Item -LiteralPath $Root).FullName
$enc = [System.Text.Encoding]::ASCII
$types = @{
  '.html' = 'text/html; charset=utf-8'; '.js' = 'text/javascript; charset=utf-8'
  '.css' = 'text/css; charset=utf-8'; '.json' = 'application/json; charset=utf-8'
  '.webmanifest' = 'application/manifest+json'; '.png' = 'image/png'; '.svg' = 'image/svg+xml'
  '.ico' = 'image/x-icon'; '.md' = 'text/plain; charset=utf-8'; '.txt' = 'text/plain; charset=utf-8'
}

try {
  $listener = [System.Net.Sockets.TcpListener]::new([System.Net.IPAddress]::Any, $Port)
  $listener.Start()
} catch {
  Write-Host "Could not listen on port $Port - is another copy already running?"
  exit 1
}

Write-Host ''
Write-Host '  Blood Moon Survivors - LAN server' -ForegroundColor Yellow
Write-Host "  Folder : $rootFull"
$ips = @()
try {
  $ips = [System.Net.Dns]::GetHostAddresses([System.Net.Dns]::GetHostName()) |
    Where-Object { $_.AddressFamily -eq [System.Net.Sockets.AddressFamily]::InterNetwork } |
    ForEach-Object { $_.IPAddressToString }
} catch { }
foreach ($ip in $ips) { Write-Host ("  Open on other devices : http://{0}:{1}/" -f $ip, $Port) -ForegroundColor Green }
Write-Host '  (devices must be on the SAME Wi-Fi; keep this window open; Ctrl+C to stop)'
Write-Host ''

function Send-Response($stream, [int]$code, [string]$reason, [byte[]]$body, [string]$type, [bool]$headOnly) {
  $header = "HTTP/1.1 $code $reason`r`nContent-Type: $type`r`nContent-Length: $($body.Length)`r`nCache-Control: no-store`r`nConnection: close`r`n`r`n"
  $hb = $enc.GetBytes($header)
  $stream.Write($hb, 0, $hb.Length)
  if (-not $headOnly -and $body.Length -gt 0) { $stream.Write($body, 0, $body.Length) }
  $stream.Flush()
}

while ($true) {
  $client = $listener.AcceptTcpClient()
  try {
    $client.ReceiveTimeout = 3000
    $client.SendTimeout = 10000
    $stream = $client.GetStream()
    $reader = New-Object System.IO.StreamReader($stream, $enc, $false, 8192, $true)
    $line = $reader.ReadLine()
    if (-not $line) { continue }
    $parts = $line.Split(' ')
    if ($parts.Length -lt 2) { continue }
    $method = $parts[0]
    $url = $parts[1]
    $h = ''
    while ($null -ne ($h = $reader.ReadLine()) -and $h -ne '') { } # drain request headers
    if ($method -ne 'GET' -and $method -ne 'HEAD') {
      Send-Response $stream 405 'Method Not Allowed' ($enc.GetBytes('405')) 'text/plain' ($method -eq 'HEAD')
      continue
    }
    $path = [Uri]::UnescapeDataString((($url -split '\?')[0] -split '#')[0])
    if ($path -eq '/') { $path = '/index.html' }
    $rel = $path.TrimStart('/') -replace '/', '\'
    $full = [System.IO.Path]::GetFullPath((Join-Path $rootFull $rel))
    if (-not $full.StartsWith($rootFull + [System.IO.Path]::DirectorySeparatorChar, [System.StringComparison]::OrdinalIgnoreCase)) {
      Send-Response $stream 403 'Forbidden' ($enc.GetBytes('403')) 'text/plain' ($method -eq 'HEAD')
      continue
    }
    if (Test-Path -LiteralPath $full -PathType Leaf) {
      $ext = [System.IO.Path]::GetExtension($full).ToLower()
      $type = if ($types.ContainsKey($ext)) { $types[$ext] } else { 'application/octet-stream' }
      Send-Response $stream 200 'OK' ([System.IO.File]::ReadAllBytes($full)) $type ($method -eq 'HEAD')
    } else {
      Send-Response $stream 404 'Not Found' ($enc.GetBytes('404')) 'text/plain' ($method -eq 'HEAD')
    }
  } catch {
    # a broken single connection must not stop the server
  } finally {
    $client.Close()
  }
}
