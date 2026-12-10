@echo off
setlocal
cd /d "%~dp0"
powershell.exe -NoProfile -ExecutionPolicy Bypass -File "%~dp0scripts\build-installers.ps1"
set "DIETDIARY_BUILD_EXIT=%ERRORLEVEL%"
pause
exit /b %DIETDIARY_BUILD_EXIT%
