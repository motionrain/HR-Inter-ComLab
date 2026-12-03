@echo off
chcp 65001 >nul
setlocal EnableDelayedExpansion
title HR inter ComLab - Vollinstallation und Start (Windows)

cd /d "%~dp0"

echo ============================================================
echo   HR inter ComLab - Interner Netzwerk-Chat (Windows Setup)
echo ============================================================
echo.

REM Projektordner pruefen oder ZIP automatisch entpacken
if exist "package.json" goto :found_project
if exist "hr-inter-comlab\package.json" (
    cd /d "hr-inter-comlab"
    goto :found_project
)
if exist "hr-inter-comlab.zip" (
    echo [INFO] Entpacke hr-inter-comlab.zip ...
    powershell -NoProfile -ExecutionPolicy Bypass -Command "Expand-Archive -Path 'hr-inter-comlab.zip' -DestinationPath '.' -Force"
    if exist "hr-inter-comlab\package.json" cd /d "hr-inter-comlab"
    if exist "package.json" goto :found_project
)

echo [FEHLER] package.json nicht gefunden!
echo Bitte starte diese Datei im entpackten "hr-inter-comlab"-Ordner.
pause
exit /b 1

:found_project
REM 1. Node.js pruefen
where node >nul 2>&1
if not errorlevel 1 goto :node_ok

echo [1/4] Node.js wurde nicht gefunden. Starte automatische Installation...
where winget >nul 2>&1
if not errorlevel 1 goto :install_winget

echo       Lade Node.js LTS Installer herunter...
powershell -NoProfile -ExecutionPolicy Bypass -Command "Invoke-WebRequest -Uri 'https://nodejs.org/dist/v20.18.1/node-v20.18.1-x64.msi' -OutFile '%TEMP%\nodejs-lts.msi'"
echo       Starte Node.js Setup...
msiexec /i "%TEMP%\nodejs-lts.msi" /passive
goto :check_node_after_install

:install_winget
echo       Installiere Node.js LTS ueber winget...
winget install -e --id OpenJS.NodeJS.LTS --accept-package-agreements --accept-source-agreements

:check_node_after_install
set "PATH=%ProgramFiles%\nodejs;%LocalAppData%\Programs\nodejs;%PATH%"
where node >nul 2>&1
if not errorlevel 1 goto :node_ok

echo.
echo [HINWEIS] Node.js wurde installiert.
echo Bitte schliesse dieses Fenster und starte diese Datei noch einmal,
echo damit Windows den neuen PATH uebernimmt.
pause
exit /b 0

:node_ok
for /f "tokens=*" %%v in ('node -v') do set "NODE_VER=%%v"
echo [1/4] Node.js gefunden: !NODE_VER!

REM 2. Pakete installieren
echo.
echo [2/4] Installiere Pakete [npm install]...
call npm install
if errorlevel 1 (
    echo [FEHLER] npm install ist fehlgeschlagen. Besteht eine Internetverbindung fuer die Erstinstallation?
    pause
    exit /b 1
)

REM 3. Produktions-Build erstellen
echo.
echo [3/4] Erstelle Next.js Produktions-Build [npm run build]...
call npm run build
if errorlevel 1 (
    echo [FEHLER] npm run build ist fehlgeschlagen.
    pause
    exit /b 1
)

REM 4. Windows-Firewall fuer LAN-Zugriff pruefen
if "%PORT%"=="" set "PORT=3000"
set "FW_RULE=HR inter ComLab LAN Chat Port %PORT%"

echo.
echo [4/4] Pruefe Windows-Firewall fuer Port %PORT%...
netsh advfirewall firewall show rule name="%FW_RULE%" >nul 2>&1
if not errorlevel 1 (
    echo       Firewall-Regel ist bereits aktiv.
    goto :start_server
)

echo       Damit Smartphones und andere PCs im WLAN zugreifen koennen, muss Port %PORT% freigegeben werden.
set "FW_ANS=J"
set /p "FW_ANS=       Firewall-Regel jetzt einrichten? [J/n]: "
if /i not "!FW_ANS!"=="J" if /i not "!FW_ANS!"=="Y" goto :start_server

REM Pruefen, ob Skript bereits als Administrator laeuft
net session >nul 2>&1
if not errorlevel 1 goto :fw_add_direct

echo       Fordere Administratorrechte fuer Firewall-Regel an...
powershell -NoProfile -ExecutionPolicy Bypass -Command "Start-Process -FilePath 'netsh' -ArgumentList 'advfirewall','firewall','add','rule','name=\"%FW_RULE%\"','dir=in','action=allow','protocol=TCP','localport=%PORT%','profile=private' -Verb RunAs -Wait"
goto :start_server

:fw_add_direct
netsh advfirewall firewall add rule name="%FW_RULE%" dir=in action=allow protocol=TCP localport=%PORT% profile=private >nul
echo       Firewall-Regel wurde erfolgreich hinzugefuegt.

:start_server
echo.
echo ============================================================
echo   Installation abgeschlossen! Starte HR inter ComLab...
echo ============================================================
echo.

REM Browser nach 3 Sekunden im Hintergrund oeffnen
start "" /min powershell -NoProfile -ExecutionPolicy Bypass -Command "Start-Sleep -Seconds 3; Start-Process 'http://localhost:%PORT%'"

set "NODE_ENV=production"
node server.js
pause
