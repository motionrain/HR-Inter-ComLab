@echo off
chcp 65001 >nul
title HR inter ComLab v5 - Interner Netzwerk-Chat
cd /d "%~dp0"

if not exist "node_modules" goto :run_install
if not exist ".next" goto :run_install
goto :launch

:run_install
call install-and-start-windows.bat
exit /b

:launch
if "%HTTPS_PORT%"=="" set "HTTPS_PORT=3443"
if "%HTTP_PORT%"=="" set "HTTP_PORT=3000"

echo Starte HR inter ComLab v5 auf https://localhost:%HTTPS_PORT% ...
start "" /min powershell -NoProfile -ExecutionPolicy Bypass -Command "Start-Sleep -Seconds 2; Start-Process 'https://localhost:%HTTPS_PORT%'"

set "NODE_ENV=production"
node server.js
pause
