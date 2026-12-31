@echo off
cd /d "%~dp0..\.."
echo ETERNAL 17 - The Forgotten Armoury
echo Keep this window open while inspecting weapons. Press Ctrl+C to stop.
call npm.cmd run dev -- --host 127.0.0.1 --port 6481 --strictPort --open /phase4-preview.html
if errorlevel 1 pause