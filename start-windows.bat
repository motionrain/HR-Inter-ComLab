@echo off
chcp 65001 >nul
title HR inter ComLab - Interner Netzwerk-Chat
cd /d "%~dp0"

if not exist "node_modules" goto :run_install
if not exist ".next" goto :run_install
goto :launch

:run_install
call install-and-start-windows.bat
exit /b

:launch
if "%PORT%"=="" set "PORT=3000"

echo Starte HR inter ComLab auf Port %PORT%...
start "" /min powershell -NoProfile -ExecutionPolicy Bypass -Command "Start-Sleep -Seconds 2; Start-Process 'http://localhost:%PORT%'"

set "NODE_ENV=production"
node server.js
pause
