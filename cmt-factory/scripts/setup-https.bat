@echo off
setlocal EnableDelayedExpansion
rem ==================================================================
rem  Creates HTTPS certificates for the factory app with mkcert.
rem  Usage:  scripts\setup-https.bat              (uses this PC's LAN IPs)
rem          scripts\setup-https.bat 192.168.1.100 (uses the given IP(s))
rem  See DEPLOY-FACTORY.md for the full guide.
rem ==================================================================

cd /d "%~dp0.."

rem Use mkcert.exe placed next to this script, otherwise the one on PATH (e.g. from Chocolatey).
if exist "%~dp0mkcert.exe" (
    set "MKCERT=%~dp0mkcert.exe"
) else (
    where mkcert >nul 2>nul
    if errorlevel 1 (
        echo mkcert not found.
        echo Install it with:  choco install mkcert
        echo or download mkcert.exe from https://github.com/FiloSottile/mkcert/releases
        echo and place it in the cmt-factory\scripts folder.
        pause
        exit /b 1
    )
    set "MKCERT=mkcert"
)

rem Collect IP addresses: command-line arguments, or every LAN IPv4 of this PC.
set "IPS=%*"
if "%IPS%"=="" (
    for /f "usebackq delims=" %%i in (`powershell -NoProfile -ExecutionPolicy Bypass -File "%~dp0lan-ips.ps1" -IpOnly`) do (
        set "IPS=!IPS! %%i"
    )
)
if "%IPS%"=="" (
    echo No LAN IP address found. Connect this PC to the factory Wi-Fi, or pass the IP:
    echo   scripts\setup-https.bat 192.168.1.100
    pause
    exit /b 1
)

echo Installing the mkcert local certificate authority on this PC (one-time)...
"%MKCERT%" -install
if errorlevel 1 (
    echo mkcert -install failed.
    pause
    exit /b 1
)

if not exist certs mkdir certs
echo Creating certificate for: localhost 127.0.0.1 ::1%IPS%
"%MKCERT%" -cert-file certs\cert.pem -key-file certs\key.pem localhost 127.0.0.1 ::1%IPS%
if errorlevel 1 (
    echo Certificate creation failed.
    pause
    exit /b 1
)

rem Copy the PUBLIC root certificate (never rootCA-key.pem) so it is easy to send to tablets.
for /f "usebackq delims=" %%c in (`call "%MKCERT%" -CAROOT`) do set "CAROOT=%%c"
copy /y "%CAROOT%\rootCA.pem" certs\factory-rootCA.crt >nul

echo.
echo ========================================================
echo  HTTPS certificates created in cmt-factory\certs\
echo    cert.pem, key.pem         - used by the app server
echo    factory-rootCA.crt        - install this on every tablet
echo  Next steps:
echo    1. Update .env.local (see DEPLOY-FACTORY.md):
for %%i in (%IPS%) do (
    echo         BETTER_AUTH_URL="https://%%i:3000"
    goto :printed
)
:printed
echo    2. Install factory-rootCA.crt on each tablet.
echo    3. Restart the app with Start-Factory-App.bat.
echo ========================================================
pause
