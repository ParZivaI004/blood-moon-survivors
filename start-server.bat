@echo off
rem Blood Moon Survivors - local preview launcher
rem Starts the static server (tools\serve.ps1) in a minimized window, then opens the browser.
rem Closing that minimized window stops the server.
cd /d "%~dp0"
start "BloodMoon Server" /min powershell -NoProfile -ExecutionPolicy Bypass -File "%~dp0tools\serve.ps1" -Port 8765
rem Wait until the server actually answers (timeout.exe fails without a console, so poll instead)
powershell -NoProfile -Command "for($i=0;$i -lt 25;$i++){try{Invoke-WebRequest -UseBasicParsing http://127.0.0.1:8765/ | Out-Null; exit 0}catch{Start-Sleep -Milliseconds 200}}; exit 1"
start "" http://127.0.0.1:8765/
