@echo off
setlocal
cd /d "%~dp0"
title ETERNAL 17 - local game server
if not exist "node_modules\vite\bin\vite.js" (
    echo Please install dependencies with npm.cmd ci in the project folder.
    pause
    exit /b 1
)
echo ETERNAL 17 will open in your default browser.
echo Keep this window open while playing. Close it to stop the local server.
call npm.cmd run dev -- --host localhost --open
if errorlevel 1 pause
