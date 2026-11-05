@echo off
cd /d "%~dp0"
if not exist ".vscode" mkdir ".vscode"
copy /Y "scripts\vscode\tasks.json" ".vscode\tasks.json" >nul
copy /Y "scripts\vscode\extensions.json" ".vscode\extensions.json" >nul
if not exist ".vscode\settings.json" copy /Y "scripts\vscode\settings.json" ".vscode\settings.json" >nul
echo VS Code shortcuts installed.
echo In VS Code press Ctrl+Shift+B to start the database, API and website.
pause
