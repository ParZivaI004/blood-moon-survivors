# Adds one inbound firewall rule for the LAN server (run once). Triggers a UAC prompt.
# Usage: powershell -ExecutionPolicy Bypass -File tools\lan-firewall.ps1 -Port 8765
# Remove: netsh advfirewall firewall delete rule name="Blood Moon Survivors LAN 8765"
# IMPORTANT: keep this file ASCII-only (see serve-lan.ps1).
param([int]$Port = 8765)
$name = "Blood Moon Survivors LAN $Port"
$show = & netsh advfirewall firewall show rule name="$name" 2>$null
if ($show -and ($show -match $name)) {
  Write-Host "Firewall rule already exists: $name" -ForegroundColor Green
  exit 0
}
Write-Host 'Windows will ask for administrator approval so phones on your Wi-Fi can connect.' -ForegroundColor Yellow
try {
  Start-Process -FilePath 'netsh' -ArgumentList "advfirewall firewall add rule name=`"$name`" dir=in action=allow protocol=TCP localport=$Port" -Verb RunAs -Wait -WindowStyle Hidden
} catch {
  Write-Host 'Skipped: approval was not given. Other devices may be unable to connect.' -ForegroundColor Red
  exit 1
}
$show = & netsh advfirewall firewall show rule name="$name" 2>$null
if ($show -and ($show -match $name)) { Write-Host "Firewall rule added: $name" -ForegroundColor Green } else { Write-Host 'The rule was not added.' -ForegroundColor Red }
