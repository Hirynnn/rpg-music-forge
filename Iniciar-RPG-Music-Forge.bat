@echo off
setlocal

set "APP_EXE=%~dp0release\win-unpacked\RPG Music Forge.exe"
if exist "%APP_EXE%" goto start

set "APP_EXE=%~dp0release\RPG Music Forge-1.0.0-Portable-x64.exe"
if exist "%APP_EXE%" goto start

echo RPG Music Forge nao foi encontrado.
echo Instale release\RPG Music Forge-1.0.0-Setup-x64.exe
echo ou gere os pacotes com: npm run package:win
pause
exit /b 1

:start
start "" "%APP_EXE%"
exit /b 0
