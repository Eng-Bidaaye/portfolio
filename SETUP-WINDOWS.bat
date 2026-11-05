@echo off
title BIDAAYE setup
cd /d "%~dp0"
echo Starting BIDAAYE setup. Keep this window open until it says SETUP COMPLETE.
echo.
powershell -NoProfile -ExecutionPolicy Bypass -File "%~dp0scripts\windows\setup.ps1"
echo.
pause
