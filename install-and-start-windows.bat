@echo off
chcp 65001 >nul
setlocal EnableDelayedExpansion
title HR inter ComLab v5 - Vollinstallation und Start (Windows)

cd /d "%~dp0"

echo ============================================================
echo   HR inter ComLab v5 - Setup (HTTPS, Voice, Moderation)
echo ============================================================
echo.

REM Falls die 3 ZIP-Parts im selben Ordner oder eine Ebene darueber liegen, automatisch entpacken
for %%Z in (hr-inter-comlab-v5-part1-core.zip hr-inter-comlab-v5-part2-frontend.zip hr-inter-comlab-v5-part3-assets.zip) do (
    if exist "%%Z" (
        echo [INFO] Entpacke %%Z ...
        powershell -NoProfile -ExecutionPolicy Bypass -Command "Expand-Archive -Path '%%Z' -DestinationPath '.' -Force"
    )
    if exist "..\%%Z" (
        if not exist "src\app\page.js" (
            echo [INFO] Entpacke ..\%%Z ...
            powershell -NoProfile -ExecutionPolicy Bypass -Command "Expand-Archive -Path '..\%%Z' -DestinationPath '..' -Force"
        ) else if not exist "public\logo.svg" (
            echo [INFO] Entpacke ..\%%Z ...
            powershell -NoProfile -ExecutionPolicy Bypass -Command "Expand-Archive -Path '..\%%Z' -DestinationPath '..' -Force"
        )
    )
)

if exist "package.json" goto :found_project
if exist "hr-inter-comlab\package.json" (
    cd /d "hr-inter-comlab"
    goto :found_project
)

echo [FEHLER] package.json nicht gefunden!
echo Bitte entpacke alle 3 Parts [Part 1, Part 2, Part 3] in denselben Ordner.
pause
exit /b 1

:found_project
if not exist "src\app\page.js" (
    echo [FEHLER] Frontend-Dateien fehlen [src\app\page.js]!
    echo Bitte entpacke auch "hr-inter-comlab-v5-part2-frontend.zip" in denselben Ordner.
    pause
    exit /b 1
)

if not exist "public\logo.svg" (
    echo [HINWEIS] Logo- und Icon-Assets aus Part 3 fehlen noch [public\logo.svg].
    echo           Bitte entpacke auch "hr-inter-comlab-v5-part3-assets.zip" in denselben Ordner.
    echo.
)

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

echo.
echo [2/4] Installiere Pakete [npm install]...
call npm install
if errorlevel 1 (
    echo [FEHLER] npm install ist fehlgeschlagen. Besteht eine Internetverbindung fuer die Erstinstallation?
    pause
    exit /b 1
)

echo.
echo [3/4] Erstelle Next.js Produktions-Build [npm run build]...
call npm run build
if errorlevel 1 (
    echo [FEHLER] npm run build ist fehlgeschlagen.
    pause
    exit /b 1
)

if "%HTTPS_PORT%"=="" set "HTTPS_PORT=3443"
if "%HTTP_PORT%"=="" set "HTTP_PORT=3000"
set "FW_RULE_HTTPS=HR inter ComLab HTTPS Port %HTTPS_PORT%"
set "FW_RULE_HTTP=HR inter ComLab HTTP Redirect Port %HTTP_PORT%"

echo.
echo [4/4] Pruefe Windows-Firewall fuer Port %HTTPS_PORT% [HTTPS] und %HTTP_PORT% [Weiterleitung]...
netsh advfirewall firewall show rule name="%FW_RULE_HTTPS%" >nul 2>&1
if not errorlevel 1 (
    echo       Firewall-Regeln sind bereits aktiv.
    goto :start_server
)

echo       Damit Smartphones und PCs im WLAN chatten und sprechen koennen, werden die Ports freigegeben.
set "FW_ANS=J"
set /p "FW_ANS=       Firewall-Regeln jetzt einrichten? [J/n]: "
if /i not "!FW_ANS!"=="J" if /i not "!FW_ANS!"=="Y" goto :start_server

net session >nul 2>&1
if not errorlevel 1 goto :fw_add_direct

echo       Fordere Administratorrechte fuer Firewall-Regeln an...
powershell -NoProfile -ExecutionPolicy Bypass -Command "Start-Process -FilePath 'netsh' -ArgumentList 'advfirewall','firewall','add','rule','name=\"%FW_RULE_HTTPS%\"','dir=in','action=allow','protocol=TCP','localport=%HTTPS_PORT%','profile=private' -Verb RunAs -Wait"
powershell -NoProfile -ExecutionPolicy Bypass -Command "Start-Process -FilePath 'netsh' -ArgumentList 'advfirewall','firewall','add','rule','name=\"%FW_RULE_HTTP%\"','dir=in','action=allow','protocol=TCP','localport=%HTTP_PORT%','profile=private' -Verb RunAs -Wait"
goto :start_server

:fw_add_direct
netsh advfirewall firewall add rule name="%FW_RULE_HTTPS%" dir=in action=allow protocol=TCP localport=%HTTPS_PORT% profile=private >nul
netsh advfirewall firewall add rule name="%FW_RULE_HTTP%" dir=in action=allow protocol=TCP localport=%HTTP_PORT% profile=private >nul
echo       Firewall-Regeln wurden erfolgreich hinzugefuegt.

:start_server
echo.
echo ============================================================
echo   Installation abgeschlossen! Starte HR inter ComLab v5...
echo ============================================================
echo.

start "" /min powershell -NoProfile -ExecutionPolicy Bypass -Command "Start-Sleep -Seconds 3; Start-Process 'https://localhost:%HTTPS_PORT%'"

set "NODE_ENV=production"
node server.js
pause
