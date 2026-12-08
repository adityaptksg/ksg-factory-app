@echo off
setlocal
title Factory App
rem ==================================================================
rem  1-click launcher for the CMT factory app on the factory PC.
rem  Double-click this file. Keep the window open while the app is in use;
rem  closing it stops the app. See DEPLOY-FACTORY.md for setup.
rem ==================================================================

cd /d "%~dp0cmt-factory"
if errorlevel 1 (
    echo Cannot find the cmt-factory folder next to this file.
    pause
    exit /b 1
)

rem --- 1. Node.js: portable copy in NodeJs\ first, otherwise an installed Node.js ---
IF EXIST "%~dp0NodeJs\node.exe" (
    SET "PATH=%~dp0NodeJs;%PATH%"
) ELSE (
    WHERE node >nul 2>nul
    IF ERRORLEVEL 1 (
        echo Node.js not found. Please install Node.js or place a portable version in the NodeJs\ folder.
        pause
        exit /b 1
    )
)

rem --- Dependencies (first run only). Dev tools are needed for build and backup. ---
IF NOT EXIST "node_modules\" (
    echo Installing dependencies - first run only, this needs internet access...
    call npm ci --include=dev
    IF ERRORLEVEL 1 (
        echo Dependency installation failed.
        pause
        exit /b 1
    )
)

rem --- Database must exist: create it once with npm run db:reset-prod ---
IF NOT EXIST "data\cmt.db" (
    echo No database found at cmt-factory\data\cmt.db.
    echo Create it first: open a terminal in the cmt-factory folder and run:  npm run db:reset-prod
    pause
    exit /b 1
)

rem --- 2. Environment ---
SET "NODE_ENV=production"

rem --- 3. Daily backup before the server starts ---
echo Backing up the database...
call npm run --silent db:backup
IF ERRORLEVEL 1 echo WARNING: Backup failed. The app will still start - please tell the administrator.

rem --- 4. Build once (delete the .next folder to force a rebuild after an update) ---
IF NOT EXIST ".next\BUILD_ID" (
    echo Building the app - first run only, this takes a few minutes...
    call npm run build
    IF ERRORLEVEL 1 (
        echo Build failed.
        pause
        exit /b 1
    )
)

rem --- 6. LAN URLs for tablets and phones ---
SET "SCHEME=http"
IF EXIST "certs\key.pem" IF EXIST "certs\cert.pem" SET "SCHEME=https"
echo.
echo ========================================================
echo FACTORY APP STARTING
echo.
echo On this PC:  %SCHEME%://localhost:3000
for /f "usebackq tokens=1,* delims=	" %%a in (`powershell -NoProfile -ExecutionPolicy Bypass -File "scripts\lan-ips.ps1"`) do (
    echo ACCESS URL: %SCHEME%://%%a:3000    [%%b]
)
echo.
echo Open the ACCESS URL on tablets connected to the factory Wi-Fi.
echo Keep this window open. Closing it stops the app.
echo ========================================================
echo.

rem --- 5. Start the server (server.js: HTTPS when certs\ exists, otherwise HTTP; 0.0.0.0:3000) ---
node server.js
echo.
echo The factory app has stopped.
pause
