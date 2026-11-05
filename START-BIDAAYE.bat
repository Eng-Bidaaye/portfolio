@echo off
title BIDAAYE launcher
cd /d "%~dp0"
if not exist "node_modules" (
  echo Setup has not been run yet. Double-click SETUP-WINDOWS.bat first.
  pause
  exit /b 1
)

rem --- Database: start the project PostgreSQL if it is not already running ---
if exist ".local\pgsql\bin\postgres.exe" (
  netstat -an | find ":5544 " | find "LISTENING" >nul
  if errorlevel 1 (
    echo Starting the database...
    start "BIDAAYE Database (close to stop)" /min ".local\pgsql\bin\postgres.exe" -D "%~dp0.local\pgdata" -p 5544 -c listen_addresses=localhost
    timeout /t 5 /nobreak >nul
  ) else (
    echo Database is already running.
  )
)

echo Starting the BIDAAYE API and website in two windows...
start "BIDAAYE API (close to stop)" cmd /k "npm run dev:server"
timeout /t 4 /nobreak >nul
start "BIDAAYE Website (close to stop)" cmd /k "npm run dev:client"
timeout /t 6 /nobreak >nul
start "" "http://localhost:5173"
echo.
echo The site is opening in your browser: http://localhost:5173
echo Admin: http://localhost:5173/admin
echo To stop everything, close the black BIDAAYE windows.
timeout /t 10
