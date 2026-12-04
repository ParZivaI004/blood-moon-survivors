@echo off
rem Blood Moon Survivors - play on phone / tablet / other PCs on the SAME Wi-Fi.
rem Keep this window open while playing. ASCII-only on purpose (see serve-lan.ps1).
cd /d "%~dp0"
echo.
echo   Blood Moon Survivors - LAN play
echo   ---------------------------------------------------------
echo   1. Connect your phone to the SAME Wi-Fi as this PC.
echo   2. Open the http address shown below in the phone browser.
echo   3. Keep this window open. Press Ctrl+C to stop.
echo.
choice /c YN /n /m "Allow other devices through Windows Firewall? (once, needs admin approval) [Y/N]: "
if errorlevel 2 goto serve
powershell -NoProfile -ExecutionPolicy Bypass -File "%~dp0tools\lan-firewall.ps1" -Port 8765
:serve
powershell -NoProfile -ExecutionPolicy Bypass -File "%~dp0tools\serve-lan.ps1" -Port 8765
pause
